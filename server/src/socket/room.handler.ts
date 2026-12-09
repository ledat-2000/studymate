import { Role, RoomStatus } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import * as boardService from '../modules/rooms/board.service.js';
import {
  boardPointerSchema,
  boardUpdateSchema,
  chatSendSchema,
  roomIdSchema,
} from '../modules/rooms/rooms.schema.js';
import * as roomsService from '../modules/rooms/rooms.service.js';
import { isUserOnline } from '../modules/matching/presence.service.js';

// Theo dõi thành viên đang mở socket trong từng phòng và các bộ đếm vòng đời phòng (Mục IX.5)
const roomOnlineUsers = new Map<string, Map<string, Set<string>>>();
const announcedRoomJoins = new Map<string, Set<string>>();
const disconnectLeaveTimers = new Map<string, NodeJS.Timeout>();
const emptyRoomTimers = new Map<string, NodeJS.Timeout>();

function cancelDisconnectLeaveTimer(roomId: string, userId: string): void {
  const key = `${roomId}:${userId}`;
  const timer = disconnectLeaveTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    disconnectLeaveTimers.delete(key);
  }
}

function cancelEmptyRoomTimer(roomId: string): void {
  const timer = emptyRoomTimers.get(roomId);
  if (timer) {
    clearTimeout(timer);
    emptyRoomTimers.delete(roomId);
  }
}

function addSocketToRoomTracking(roomId: string, userId: string, socketId: string): void {
  let userMap = roomOnlineUsers.get(roomId);
  if (!userMap) {
    userMap = new Map();
    roomOnlineUsers.set(roomId, userMap);
  }
  let sockets = userMap.get(userId);
  if (!sockets) {
    sockets = new Set();
    userMap.set(userId, sockets);
  }
  sockets.add(socketId);
}

function removeSocketFromRoomTracking(roomId: string, userId: string, socketId: string): number {
  const userMap = roomOnlineUsers.get(roomId);
  if (!userMap) return 0;
  const sockets = userMap.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      userMap.delete(userId);
    }
  }
  return userMap.size;
}

function scheduleEmptyRoomTimeout(io: Server, roomId: string): void {
  if (emptyRoomTimers.has(roomId)) return;
  const delayMs = env.ROOM_EMPTY_END_SECONDS * 1000;
  const timer = setTimeout(async () => {
    emptyRoomTimers.delete(roomId);
    try {
      const room = await prisma.room.findUnique({
        where: { id: roomId },
        include: { members: { where: { leftAt: null }, select: { userId: true } } },
      });
      if (!room || room.status !== RoomStatus.ACTIVE) return;

      const anyOnline = room.members.some((m) => isUserOnline(m.userId));
      if (anyOnline) return;

      const sysMsg = await roomsService.createSystemChatMessage(
        roomId,
        'Buổi học tự động kết thúc do không có thành viên trực tuyến trong 30 phút.'
      );
      const ended = await roomsService.endRoomSession(roomId, null);

      io.to(`room:${roomId}`).emit('chat:message', sysMsg);
      io.to(`room:${roomId}`).emit('room:ended', {
        roomId,
        endedAt: ended.endedAt,
        reason: 'EMPTY_TIMEOUT',
      });
      boardService.releaseRoomBoardMemory(roomId);
      roomOnlineUsers.delete(roomId);
      announcedRoomJoins.delete(roomId);
    } catch (err) {
      console.error(`Lỗi tự kết thúc phòng trống ${roomId}:`, err);
    }
  }, delayMs);

  emptyRoomTimers.set(roomId, timer);
}

/**
 * Xử lý mất kết nối cho người dùng đang thuộc phòng ACTIVE:
 * sau 5 phút mất kết nối -> tính là đã rời phòng; trống người 30 phút -> kết thúc phòng (Mục IX.5).
 */
export function handleUserDisconnectedFromRoom(
  io: Server,
  user: { id: string; fullName: string },
  roomId: string,
  socketId: string
): void {
  removeSocketFromRoomTracking(roomId, user.id, socketId);

  if (isUserOnline(user.id)) return;

  io.to(`room:${roomId}`).emit('room:presence', {
    userId: user.id,
    status: 'DISCONNECTED',
  });

  const timerKey = `${roomId}:${user.id}`;
  cancelDisconnectLeaveTimer(roomId, user.id);

  const leaveDelayMs = env.ROOM_DISCONNECT_LEAVE_SECONDS * 1000;
  const timer = setTimeout(async () => {
    disconnectLeaveTimers.delete(timerKey);
    try {
      if (isUserOnline(user.id)) return;

      const result = await roomsService.leaveRoomMember(roomId, user.id);
      if (result.didJustLeave) {
        const leaveMsg = await roomsService.createSystemChatMessage(
          roomId,
          `${user.fullName} đã rời phòng do mất kết nối quá 5 phút.`
        );
        io.to(`room:${roomId}`).emit('chat:message', leaveMsg);
        io.to(`room:${roomId}`).emit('room:member-left', {
          userId: user.id,
          fullName: user.fullName,
        });
      }

      if (result.roomEnded) {
        const endMsg = await roomsService.createSystemChatMessage(
          roomId,
          'Buổi học đã kết thúc do tất cả thành viên đã rời phòng.'
        );
        io.to(`room:${roomId}`).emit('chat:message', endMsg);
        io.to(`room:${roomId}`).emit('room:ended', {
          roomId,
          endedAt: result.endedAt,
          reason: 'ALL_LEFT',
        });
        boardService.releaseRoomBoardMemory(roomId);
        roomOnlineUsers.delete(roomId);
        announcedRoomJoins.delete(roomId);
      }
    } catch (err) {
      console.error(`Lỗi xử lý timeout mất kết nối phòng ${roomId}:`, err);
    }
  }, leaveDelayMs);

  disconnectLeaveTimers.set(timerKey, timer);

  // Kiểm tra xem cả phòng đã không còn ai trực tuyến chưa để đặt mốc 30 phút
  void prisma.room
    .findUnique({
      where: { id: roomId },
      include: { members: { where: { leftAt: null }, select: { userId: true } } },
    })
    .then((room) => {
      if (!room || room.status !== RoomStatus.ACTIVE) return;
      const anyOnline = room.members.some((m) => isUserOnline(m.userId));
      if (!anyOnline) {
        scheduleEmptyRoomTimeout(io, roomId);
      }
    })
    .catch(() => undefined);
}

export function registerRoomHandlers(io: Server, socket: Socket): void {
  const user = socket.data.user as {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    role: Role;
  };
  const joinedRooms = new Set<string>();

  socket.on('room:join', async (rawPayload) => {
    try {
      const parsed = roomIdSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit('room:error', { message: 'Mã phòng học không hợp lệ.' });
        return;
      }

      const { roomId } = parsed.data;
      const roomState = await roomsService.joinRoomMember(roomId, user.id, user.role);

      await socket.join(`room:${roomId}`);
      joinedRooms.add(roomId);
      addSocketToRoomTracking(roomId, user.id, socket.id);
      cancelDisconnectLeaveTimer(roomId, user.id);
      cancelEmptyRoomTimer(roomId);

      // Ghi tin nhắn hệ thống "X đã vào phòng" một lần cho lần tham gia đầu của thành viên
      if (roomState.status === RoomStatus.ACTIVE && roomState.myMembership) {
        let announced = announcedRoomJoins.get(roomId);
        if (!announced) {
          announced = new Set();
          announcedRoomJoins.set(roomId, announced);
        }
        if (!announced.has(user.id)) {
          announced.add(user.id);
          const joinMsg = await roomsService.createSystemChatMessage(
            roomId,
            `${user.fullName} đã vào phòng.`
          );
          socket.to(`room:${roomId}`).emit('chat:message', joinMsg);
        }
      }

      const [board, messages] = await Promise.all([
        boardService.getOrLoadRoomBoard(roomId),
        roomsService.getRoomMessagesForUser(roomId, user.id, user.role),
      ]);

      socket.emit('room:state', {
        ...roomState,
        board,
        messages,
      });

      io.to(`room:${roomId}`).emit('room:presence', {
        userId: user.id,
        status: 'ONLINE',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể vào phòng học.';
      socket.emit('room:error', { message });
    }
  });

  socket.on('board:update', async (rawPayload) => {
    try {
      const parsed = boardUpdateSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId, elements, files } = parsed.data;
      await roomsService.assertActiveRoomMember(roomId, user.id);

      const { acceptedElements, acceptedFiles } = await boardService.applyBoardDelta(
        roomId,
        elements as boardService.StoredBoardElement[],
        files
      );

      if (acceptedElements.length > 0 || Object.keys(acceptedFiles).length > 0) {
        socket.to(`room:${roomId}`).emit('board:update', {
          roomId,
          elements: acceptedElements,
          files: acceptedFiles,
          senderUserId: user.id,
        });
      }
    } catch {
      // Bỏ qua nếu người dùng không còn ở trong phòng hợp lệ
    }
  });

  socket.on('board:clear', async (rawPayload) => {
    try {
      const parsed = roomIdSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId } = parsed.data;
      await roomsService.assertActiveRoomMember(roomId, user.id);

      await boardService.clearRoomBoard(roomId);
      const sysMsg = await roomsService.createSystemChatMessage(
        roomId,
        `${user.fullName} đã xóa toàn bộ bảng`
      );

      io.to(`room:${roomId}`).emit('board:clear', {
        roomId,
        clearedBy: { id: user.id, fullName: user.fullName },
      });
      io.to(`room:${roomId}`).emit('chat:message', sysMsg);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể xóa bảng trắng.';
      socket.emit('room:error', { message });
    }
  });

  socket.on('board:pointer', async (rawPayload) => {
    try {
      const parsed = boardPointerSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId, x, y, tool, button } = parsed.data;
      if (!joinedRooms.has(roomId)) {
        await roomsService.assertActiveRoomMember(roomId, user.id);
      }

      socket.to(`room:${roomId}`).emit('board:pointer', {
        roomId,
        userId: user.id,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        x,
        y,
        tool,
        button,
      });
    } catch {
      // Bỏ qua sự kiện con trỏ không hợp lệ
    }
  });

  socket.on('chat:send', async (rawPayload) => {
    try {
      const parsed = chatSendSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit('chat:error', {
          message: parsed.error.issues[0]?.message ?? 'Tin nhắn không hợp lệ.',
        });
        return;
      }

      const { roomId, content } = parsed.data;
      const savedMessage = await roomsService.saveUserChatMessage(roomId, user.id, content);
      io.to(`room:${roomId}`).emit('chat:message', savedMessage);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể gửi tin nhắn.';
      socket.emit('chat:error', { message });
    }
  });

  socket.on('chat:typing', async (rawPayload) => {
    try {
      const parsed = roomIdSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId } = parsed.data;
      if (!joinedRooms.has(roomId)) {
        await roomsService.assertActiveRoomMember(roomId, user.id);
      }

      socket.to(`room:${roomId}`).emit('chat:typing', {
        roomId,
        userId: user.id,
        fullName: user.fullName,
      });
    } catch {
      // Bỏ qua
    }
  });

  socket.on('room:leave', async (rawPayload) => {
    try {
      const parsed = roomIdSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId } = parsed.data;
      cancelDisconnectLeaveTimer(roomId, user.id);
      const { roomEnded, didJustLeave, endedAt } = await roomsService.leaveRoomMember(roomId, user.id);

      await socket.leave(`room:${roomId}`);
      joinedRooms.delete(roomId);
      removeSocketFromRoomTracking(roomId, user.id, socket.id);

      if (didJustLeave) {
        const leaveMsg = await roomsService.createSystemChatMessage(
          roomId,
          `${user.fullName} đã rời phòng.`
        );
        io.to(`room:${roomId}`).emit('chat:message', leaveMsg);
      }

      io.to(`room:${roomId}`).emit('room:member-left', {
        userId: user.id,
        fullName: user.fullName,
      });

      if (roomEnded) {
        const endMsg = await roomsService.createSystemChatMessage(
          roomId,
          'Buổi học đã kết thúc do tất cả thành viên đã rời phòng.'
        );
        io.to(`room:${roomId}`).emit('chat:message', endMsg);
        io.to(`room:${roomId}`).emit('room:ended', {
          roomId,
          endedBy: { id: user.id, fullName: user.fullName },
          endedAt,
          reason: 'ALL_LEFT',
        });
        boardService.releaseRoomBoardMemory(roomId);
        roomOnlineUsers.delete(roomId);
        announcedRoomJoins.delete(roomId);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể rời phòng.';
      socket.emit('room:error', { message });
    }
  });

  socket.on('room:end', async (rawPayload) => {
    try {
      const parsed = roomIdSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId } = parsed.data;
      cancelEmptyRoomTimer(roomId);

      const sysMsg = await roomsService.createSystemChatMessage(
        roomId,
        `${user.fullName} đã kết thúc buổi học.`
      );
      const result = await roomsService.endRoomSession(roomId, user.id);

      for (const mId of result.memberIds) {
        cancelDisconnectLeaveTimer(roomId, mId);
      }

      io.to(`room:${roomId}`).emit('chat:message', sysMsg);
      io.to(`room:${roomId}`).emit('room:ended', {
        roomId,
        endedBy: { id: user.id, fullName: user.fullName },
        endedAt: result.endedAt,
      });
      boardService.releaseRoomBoardMemory(roomId);
      roomOnlineUsers.delete(roomId);
      announcedRoomJoins.delete(roomId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể kết thúc buổi học.';
      socket.emit('room:error', { message });
    }
  });

  socket.on('disconnect', () => {
    for (const rId of joinedRooms) {
      removeSocketFromRoomTracking(rId, user.id, socket.id);
    }
    joinedRooms.clear();
  });
}
