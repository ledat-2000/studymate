import { ReportReason } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

export async function blockUser(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) {
    throw new AppError(400, 'CANNOT_BLOCK_SELF', 'Bạn không thể tự chặn chính mình.');
  }
  const target = await prisma.user.findUnique({ where: { id: blockedId } });
  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng.');
  }

  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    create: { blockerId, blockedId },
    update: {},
  });

  return { message: `Đã chặn ${target.fullName}. Hai bạn sẽ không được ghép chung nữa.` };
}

export async function unblockUser(blockerId: string, blockedId: string) {
  await prisma.block.deleteMany({
    where: { blockerId, blockedId },
  });
  return { message: 'Đã bỏ chặn người dùng.' };
}

export async function getBlockedPairSet(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const blocks = await prisma.block.findMany({
    where: {
      OR: [{ blockerId: { in: userIds } }, { blockedId: { in: userIds } }],
    },
    select: { blockerId: true, blockedId: true },
  });

  const pairSet = new Set<string>();
  for (const b of blocks) {
    pairSet.add(`${b.blockerId}:${b.blockedId}`);
    pairSet.add(`${b.blockedId}:${b.blockerId}`);
  }
  return pairSet;
}

export async function createReport(
  reporterId: string,
  input: {
    reportedUserId: string;
    roomId?: string;
    reason: ReportReason;
    detail?: string;
  }
) {
  if (reporterId === input.reportedUserId) {
    throw new AppError(400, 'CANNOT_REPORT_SELF', 'Bạn không thể tự báo cáo chính mình.');
  }

  const target = await prisma.user.findUnique({
    where: { id: input.reportedUserId },
    select: { id: true, fullName: true },
  });

  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng được báo cáo.');
  }

  if (input.roomId) {
    const room = await prisma.room.findUnique({
      where: { id: input.roomId },
      include: { members: { select: { userId: true } } },
    });
    if (!room) {
      throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
    }
    const isReporterMember = room.members.some((m) => m.userId === reporterId);
    const isTargetMember = room.members.some((m) => m.userId === input.reportedUserId);
    if (!isReporterMember || !isTargetMember) {
      throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn chỉ có thể báo cáo thành viên cùng phòng học.');
    }
  }

  const report = await prisma.report.create({
    data: {
      reporterId,
      reportedUserId: input.reportedUserId,
      roomId: input.roomId ?? null,
      reason: input.reason,
      detail: input.detail && input.detail.length > 0 ? input.detail : null,
    },
    select: {
      id: true,
      reportedUserId: true,
      roomId: true,
      reason: true,
      status: true,
      createdAt: true,
    },
  });

  return {
    report,
    message: `Đã gửi báo cáo vi phạm đối với ${target.fullName}. Quản trị viên sẽ xem xét và xử lý.`,
  };
}
