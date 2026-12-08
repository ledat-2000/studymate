import { Role, RoomStatus } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { clearPendingMatchForUser } from '../matching/matching.service.js';
import {
  getUserActiveRoomId,
  getUserStatus,
  isUserOnline,
  transitionUserStatus,
} from '../matching/presence.service.js';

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

export async function getRoomStateForUser(roomId: string, userId: string, userRole: Role) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      subject: {
        select: { id: true, code: true, name: true },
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

export async function joinRoomMember(roomId: string, userId: string, userRole: Role) {
  const state = await getRoomStateForUser(roomId, userId, userRole);

  if (state.myMembership?.leftAt) {
    throw new AppError(403, 'ROOM_ALREADY_LEFT', 'Bạn đã rời phòng học này nên không thể vào lại.');
  }

  if (state.status === RoomStatus.ACTIVE && state.myMembership) {
    clearPendingMatchForUser(userId);
    transitionUserStatus(userId, 'IN_ROOM', roomId);
    // Cập nhật lại presence của chính người vừa vào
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

  if (membership.leftAt === null) {
    const now = new Date();
    await prisma.roomMember.update({
      where: { roomId_userId: { roomId, userId } },
      data: { leftAt: now },
    });
  }

  clearPendingMatchForUser(userId);
  if (getUserStatus(userId) !== 'OFFLINE') {
    transitionUserStatus(userId, 'IDLE', null);
  }

  // Kiểm tra xem tất cả thành viên đã rời chưa -> tự động kết thúc phòng (Mục IX.5)
  const remainingCount = await prisma.roomMember.count({
    where: { roomId, leftAt: null },
  });

  let roomEnded = false;
  if (remainingCount === 0 && room.status === RoomStatus.ACTIVE) {
    await prisma.room.update({
      where: { id: roomId },
      data: {
        status: RoomStatus.ENDED,
        endedAt: new Date(),
        endedById: userId,
      },
    });
    roomEnded = true;
  }

  return { roomEnded };
}

export async function endRoomSession(roomId: string, userId: string) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: { members: true },
  });

  if (!room) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
  }

  const membership = room.members.find((m) => m.userId === userId);
  if (!membership || membership.leftAt !== null) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không có quyền kết thúc buổi học này.');
  }

  if (room.status === RoomStatus.ACTIVE) {
    await prisma.room.update({
      where: { id: roomId },
      data: {
        status: RoomStatus.ENDED,
        endedAt: new Date(),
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
    endedAt: new Date().toISOString(),
  };
}
