import { ChatMessageType, Role, RoomStatus } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { filterProfanity, sanitizeChatContent } from '../../utils/profanityFilter.js';
import { clearPendingMatchForUser } from '../matching/matching.service.js';
import {
  getUserActiveRoomId,
  getUserStatus,
  isUserOnline,
  transitionUserStatus,
} from '../matching/presence.service.js';
import {
  flushRoomBoardToDb,
  getOrLoadRoomBoard,
} from './board.service.js';

// Giới hạn chống spam chat: tối đa 5 tin trong 3 giây (Mục IX.4)
const chatTimestamps = new Map<string, number[]>();

export async function getActiveRoomIdForUser(userId: string): Promise<string | null> {
  const membership = await prisma.roomMember.findFirst({
    where: {
      userId,
      leftAt: null,
      room: { status: RoomStatus.ACTIVE },
    },
    select: { roomId: true },
  });
  return membership?.roomId ?? null;
}

async function assertRoomAccess(roomId: string, userId: string, userRole: Role) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      members: { select: { userId: true, leftAt: true } },
    },
  });

  if (!room) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
  }

  const membership = room.members.find((m) => m.userId === userId);
  if (!membership && userRole !== Role.ADMIN) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không có quyền vào phòng này.');
  }

  return { room, membership };
}

export async function getRoomStateForUser(roomId: string, userId: string, userRole: Role) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      subject: {
        select: { id: true, code: true, name: true },
      },
      endedBy: {
        select: { id: true, fullName: true },
      },
      members: {
        orderBy: { joinedAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              username: true,
              school: true,
              audience: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });

  if (!room) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
  }

  const membership = room.members.find((m) => m.userId === userId);
  if (!membership && userRole !== Role.ADMIN) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không có quyền vào phòng này.');
  }

  return {
    id: room.id,
    code: room.code,
    name: `Phòng ${room.subject.name} #${room.code}`,
    mode: room.mode,
    status: room.status,
    subject: room.subject,
    createdAt: room.createdAt,
    endedAt: room.endedAt,
    endedBy: room.endedBy,
    myMembership: membership
      ? {
          leftAt: membership.leftAt,
          scoreAtMatch: membership.scoreAtMatch,
          levelAtMatch: membership.levelAtMatch,
        }
      : null,
    members: room.members.map((m) => {
      let presence: 'ONLINE' | 'DISCONNECTED' | 'LEFT' = 'DISCONNECTED';
      if (m.leftAt !== null) {
        presence = 'LEFT';
      } else if (isUserOnline(m.userId)) {
        presence = 'ONLINE';
      }

      return {
        id: m.user.id,
        fullName: m.user.fullName,
        username: m.user.username,
        school: m.user.school,
        audience: m.user.audience,
        avatarUrl: m.user.avatarUrl,
        scoreAtMatch: m.scoreAtMatch,
        levelAtMatch: m.levelAtMatch,
        joinedAt: m.joinedAt,
        leftAt: m.leftAt,
        presence,
      };
    }),
  };
}

export async function getRoomBoardForUser(roomId: string, userId: string, userRole: Role) {
  await assertRoomAccess(roomId, userId, userRole);
  return getOrLoadRoomBoard(roomId);
}

export async function getRoomMessagesForUser(roomId: string, userId: string, userRole: Role) {
  await assertRoomAccess(roomId, userId, userRole);
  // Tải 100 tin nhắn gần nhất theo đúng thứ tự thời gian (Mục IX.4)
  const latestDesc = await prisma.chatMessage.findMany({
    where: { roomId },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });

  return latestDesc.reverse().map((msg) => ({
    id: msg.id,
    roomId: msg.roomId,
    userId: msg.userId,
    type: msg.type,
    content: msg.content,
    createdAt: msg.createdAt.toISOString(),
    user: msg.user,
  }));
}

export async function createSystemChatMessage(roomId: string, content: string) {
  const created = await prisma.chatMessage.create({
    data: {
      roomId,
      type: ChatMessageType.SYSTEM,
      content,
    },
  });

  return {
    id: created.id,
    roomId: created.roomId,
    userId: null,
    type: created.type,
    content: created.content,
    createdAt: created.createdAt.toISOString(),
    user: null,
  };
}

export async function saveUserChatMessage(roomId: string, userId: string, rawContent: string) {
  const { room, membership } = await assertRoomAccess(roomId, userId, Role.USER);
  if (!membership || membership.leftAt !== null || room.status !== RoomStatus.ACTIVE) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không thể gửi tin nhắn trong phòng này.');
  }

  const now = Date.now();
  const key = `${roomId}:${userId}`;
  const recent = (chatTimestamps.get(key) ?? []).filter((t) => now - t < 3000);
  if (recent.length >= 5) {
    throw new AppError(429, 'CHAT_RATE_LIMITED', 'Bạn gửi tin nhắn quá nhanh (tối đa 5 tin / 3 giây).');
  }
  recent.push(now);
  chatTimestamps.set(key, recent);

  const sanitized = sanitizeChatContent(rawContent);
  if (!sanitized) {
    throw new AppError(400, 'EMPTY_MESSAGE', 'Tin nhắn không hợp lệ hoặc bị trống sau khi làm sạch.');
  }

  const cleanContent = filterProfanity(sanitized.slice(0, 1000));

  const created = await prisma.chatMessage.create({
    data: {
      roomId,
      userId,
      type: ChatMessageType.USER,
      content: cleanContent,
    },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });

  return {
    id: created.id,
    roomId: created.roomId,
    userId: created.userId,
    type: created.type,
    content: created.content,
    createdAt: created.createdAt.toISOString(),
    user: created.user,
  };
}

export async function assertActiveRoomMember(roomId: string, userId: string) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      status: true,
      members: {
        where: { userId },
        select: { leftAt: true },
      },
    },
  });

  if (!room || room.status !== RoomStatus.ACTIVE) {
    throw new AppError(403, 'ROOM_ENDED', 'Buổi học đã kết thúc.');
  }

  const member = room.members[0];
  if (!member || member.leftAt !== null) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không phải thành viên đang hoạt động của phòng này.');
  }
}

export async function joinRoomMember(roomId: string, userId: string, userRole: Role) {
  const state = await getRoomStateForUser(roomId, userId, userRole);

  if (state.myMembership?.leftAt) {
    throw new AppError(403, 'ROOM_ALREADY_LEFT', 'Bạn đã rời phòng học này nên không thể vào lại.');
  }

  if (state.status === RoomStatus.ACTIVE && state.myMembership) {
    clearPendingMatchForUser(userId);
    transitionUserStatus(userId, 'IN_ROOM', roomId);
    return getRoomStateForUser(roomId, userId, userRole);
  }

  return state;
}

export async function leaveRoomMember(roomId: string, userId: string) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: { members: true },
  });

  if (!room) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
  }

  const membership = room.members.find((m) => m.userId === userId);
  if (!membership) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không phải thành viên của phòng này.');
  }

  let didJustLeave = false;
  if (membership.leftAt === null) {
    const now = new Date();
    await prisma.roomMember.update({
      where: { roomId_userId: { roomId, userId } },
      data: { leftAt: now },
    });
    didJustLeave = true;
  }

  clearPendingMatchForUser(userId);
  if (getUserStatus(userId) !== 'OFFLINE') {
    transitionUserStatus(userId, 'IDLE', null);
  }

  // Kiểm tra xem tất cả thành viên đã rời chưa -> lưu bảng trắng và kết thúc phòng (Mục IX.5)
  const remainingCount = await prisma.roomMember.count({
    where: { roomId, leftAt: null },
  });

  let roomEnded = false;
  let endedAt: string | undefined;
  if (remainingCount === 0 && room.status === RoomStatus.ACTIVE) {
    await flushRoomBoardToDb(roomId, true);
    const now = new Date();
    await prisma.room.update({
      where: { id: roomId },
      data: {
        status: RoomStatus.ENDED,
        endedAt: now,
        endedById: userId,
      },
    });
    roomEnded = true;
    endedAt = now.toISOString();
  }

  return { roomEnded, endedAt, didJustLeave };
}

export async function endRoomSession(roomId: string, userId: string | null) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: { members: true },
  });

  if (!room) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
  }

  if (userId) {
    const membership = room.members.find((m) => m.userId === userId);
    if (!membership || membership.leftAt !== null) {
      throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không có quyền kết thúc buổi học này.');
    }
  }

  const now = new Date();
  if (room.status === RoomStatus.ACTIVE) {
    // Lưu nội dung bảng trắng mới nhất xuống DB trước khi kết thúc (Mục IX.3 & IX.5)
    await flushRoomBoardToDb(roomId, true);
    await prisma.room.update({
      where: { id: roomId },
      data: {
        status: RoomStatus.ENDED,
        endedAt: now,
        endedById: userId,
      },
    });
  }

  for (const m of room.members) {
    clearPendingMatchForUser(m.userId);
    const activeId = getUserActiveRoomId(m.userId);
    if (activeId === roomId || getUserStatus(m.userId) === 'IN_ROOM' || getUserStatus(m.userId) === 'MATCHED') {
      if (getUserStatus(m.userId) !== 'OFFLINE') {
        transitionUserStatus(m.userId, 'IDLE', null);
      }
    }
  }

  return {
    memberIds: room.members.map((m) => m.userId),
    endedAt: (room.endedAt ?? now).toISOString(),
  };
}

export async function getMySessions(userId: string) {
  const memberships = await prisma.roomMember.findMany({
    where: { userId },
    orderBy: { joinedAt: 'desc' },
    take: 50,
    include: {
      room: {
        include: {
          subject: { select: { id: true, code: true, name: true } },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  username: true,
                  avatarUrl: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return memberships.map((ms) => {
    const r = ms.room;
    const endTime = r.endedAt ?? new Date();
    const durationSeconds = Math.max(0, Math.floor((endTime.getTime() - r.createdAt.getTime()) / 1000));
    return {
      id: r.id,
      code: r.code,
      name: `Phòng ${r.subject.name} #${r.code}`,
      mode: r.mode,
      status: r.status,
      subject: r.subject,
      createdAt: r.createdAt.toISOString(),
      endedAt: r.endedAt ? r.endedAt.toISOString() : null,
      durationSeconds,
      leftAt: ms.leftAt ? ms.leftAt.toISOString() : null,
      members: r.members.map((m) => ({
        id: m.user.id,
        fullName: m.user.fullName,
        username: m.user.username,
        avatarUrl: m.user.avatarUrl,
        scoreAtMatch: m.scoreAtMatch,
        levelAtMatch: m.levelAtMatch,
      })),
    };
  });
}
