import { Server } from 'socket.io';

export type PresenceStatus = 'OFFLINE' | 'IDLE' | 'SEARCHING' | 'MATCHED' | 'IN_ROOM';

interface UserPresenceRecord {
  status: PresenceStatus;
  socketIds: Set<string>;
  activeRoomId: string | null;
  disconnectTimer: NodeJS.Timeout | null;
  matchedTimeout: NodeJS.Timeout | null;
}

const VALID_TRANSITIONS: Record<PresenceStatus, PresenceStatus[]> = {
  OFFLINE: ['IDLE', 'SEARCHING', 'MATCHED', 'IN_ROOM'],
  IDLE: ['IDLE', 'OFFLINE', 'SEARCHING'],
  SEARCHING: ['SEARCHING', 'IDLE', 'MATCHED', 'OFFLINE'],
  MATCHED: ['MATCHED', 'IN_ROOM', 'IDLE', 'OFFLINE'],
  IN_ROOM: ['IN_ROOM', 'IDLE', 'OFFLINE'],
};

const users = new Map<string, UserPresenceRecord>();
let ioInstance: Server | null = null;

export function bindPresenceIo(io: Server): void {
  ioInstance = io;
}

function getOrCreateRecord(userId: string): UserPresenceRecord {
  let rec = users.get(userId);
  if (!rec) {
    rec = {
      status: 'OFFLINE',
      socketIds: new Set(),
      activeRoomId: null,
      disconnectTimer: null,
      matchedTimeout: null,
    };
    users.set(userId, rec);
  }
  return rec;
}

export function getUserStatus(userId: string): PresenceStatus {
  return users.get(userId)?.status ?? 'OFFLINE';
}

export function getUserActiveRoomId(userId: string): string | null {
  return users.get(userId)?.activeRoomId ?? null;
}

export function isUserOnline(userId: string): boolean {
  const rec = users.get(userId);
  return Boolean(rec && rec.socketIds.size > 0);
}

export function emitPresenceStatus(userId: string): void {
  if (!ioInstance) return;
  const rec = users.get(userId);
  const status = rec?.status ?? 'OFFLINE';
  ioInstance.to(`user:${userId}`).emit('presence:status', {
    status,
    activeRoomId: rec?.activeRoomId ?? null,
  });
}

/**
 * Chuyển trạng thái người dùng theo đúng máy trạng thái hợp lệ (Mục VIII.1).
 */
export function transitionUserStatus(
  userId: string,
  nextStatus: PresenceStatus,
  activeRoomId?: string | null
): boolean {
  const rec = getOrCreateRecord(userId);
  const allowed = VALID_TRANSITIONS[rec.status];
  if (!allowed.includes(nextStatus)) {
    return false;
  }

  rec.status = nextStatus;
  if (activeRoomId !== undefined) {
    rec.activeRoomId = activeRoomId;
  } else if (nextStatus === 'IDLE' || nextStatus === 'OFFLINE' || nextStatus === 'SEARCHING') {
    rec.activeRoomId = null;
  }

  if (nextStatus !== 'MATCHED' && rec.matchedTimeout) {
    clearTimeout(rec.matchedTimeout);
    rec.matchedTimeout = null;
  }

  emitPresenceStatus(userId);
  return true;
}

export function scheduleMatchedTimeout(userId: string, roomId: string): void {
  const rec = getOrCreateRecord(userId);
  if (rec.matchedTimeout) {
    clearTimeout(rec.matchedTimeout);
  }
  // Trạng thái MATCHED kéo dài tối đa 10 giây (Mục VIII.1)
  rec.matchedTimeout = setTimeout(() => {
    rec.matchedTimeout = null;
    if (rec.status === 'MATCHED' && rec.activeRoomId === roomId) {
      if (rec.socketIds.size > 0) {
        transitionUserStatus(userId, 'IN_ROOM', roomId);
      } else {
        transitionUserStatus(userId, 'OFFLINE', roomId);
      }
    }
  }, 10_000);
}

/**
 * Ghi nhận kết nối Socket mới của người dùng (hỗ trợ nhiều tab đồng thời).
 */
export function registerSocketConnection(
  userId: string,
  socketId: string,
  dbActiveRoomId: string | null
): { reconnectedWhileSearching: boolean } {
  const rec = getOrCreateRecord(userId);
  rec.socketIds.add(socketId);

  let reconnectedWhileSearching = false;
  if (rec.disconnectTimer) {
    clearTimeout(rec.disconnectTimer);
    rec.disconnectTimer = null;
    if (rec.status === 'SEARCHING') {
      reconnectedWhileSearching = true;
    }
  }

  if (rec.status === 'SEARCHING') {
    reconnectedWhileSearching = true;
  } else if (rec.status === 'MATCHED' && rec.activeRoomId) {
    // Giữ trạng thái MATCHED để client nhận lại phòng vừa ghép
  } else if (dbActiveRoomId) {
    rec.status = 'IN_ROOM';
    rec.activeRoomId = dbActiveRoomId;
  } else if (rec.status === 'OFFLINE') {
    rec.status = 'IDLE';
    rec.activeRoomId = null;
  }

  emitPresenceStatus(userId);
  return { reconnectedWhileSearching };
}

/**
 * Xử lý ngắt kết nối Socket; nếu đóng toàn bộ tab khi đang tìm bạn thì giữ chỗ 15 giây.
 */
export function unregisterSocketConnection(
  userId: string,
  socketId: string,
  onSearchHoldExpired: (userId: string) => Promise<void>
): { allSocketsClosed: boolean } {
  const rec = users.get(userId);
  if (!rec) return { allSocketsClosed: true };

  rec.socketIds.delete(socketId);
  if (rec.socketIds.size > 0) {
    return { allSocketsClosed: false };
  }

  if (rec.status === 'SEARCHING') {
    if (rec.disconnectTimer) clearTimeout(rec.disconnectTimer);
    // Đóng toàn bộ tab khi đang tìm: giữ chỗ trong hàng đợi 15 giây (Mục VIII.5)
    rec.disconnectTimer = setTimeout(() => {
      rec.disconnectTimer = null;
      if (rec.socketIds.size === 0 && rec.status === 'SEARCHING') {
        void onSearchHoldExpired(userId);
      }
    }, 15_000);
    return { allSocketsClosed: true };
  }

  if (rec.status === 'MATCHED') {
    // Giữ activeRoomId để khi mở lại tab sẽ vào đúng phòng
    rec.status = 'OFFLINE';
    return { allSocketsClosed: true };
  }

  rec.status = 'OFFLINE';
  return { allSocketsClosed: true };
}

export function forceRemoveDisconnectedSearchUser(userId: string): void {
  const rec = users.get(userId);
  if (!rec) return;
  if (rec.disconnectTimer) {
    clearTimeout(rec.disconnectTimer);
    rec.disconnectTimer = null;
  }
  rec.status = rec.socketIds.size > 0 ? 'IDLE' : 'OFFLINE';
  rec.activeRoomId = null;
  if (rec.socketIds.size > 0) {
    emitPresenceStatus(userId);
  }
}

export function getOnlineUserCount(): number {
  let count = 0;
  for (const rec of users.values()) {
    if (rec.socketIds.size > 0) count += 1;
  }
  return count;
}

export async function forceDisconnectUser(userId: string, reasonMessage: string): Promise<void> {
  const rec = users.get(userId);
  if (rec) {
    if (rec.disconnectTimer) {
      clearTimeout(rec.disconnectTimer);
      rec.disconnectTimer = null;
    }
    if (rec.matchedTimeout) {
      clearTimeout(rec.matchedTimeout);
      rec.matchedTimeout = null;
    }
    rec.status = 'OFFLINE';
    rec.activeRoomId = null;
    rec.socketIds.clear();
  }

  if (ioInstance) {
    ioInstance.to(`user:${userId}`).emit('auth:locked', { message: reasonMessage });
    const sockets = await ioInstance.in(`user:${userId}`).fetchSockets();
    for (const sock of sockets) {
      sock.disconnect(true);
    }
  }
}
