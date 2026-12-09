import { AttemptStatus, ReportStatus, RoomStatus } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { normalizeVietnamese } from '../../utils/normalize.js';
import {
  getSearchingStatsBySubject,
  removeUserFromQueueIfSearching,
} from '../matching/matching.service.js';
import {
  forceDisconnectUser,
  forceRemoveDisconnectedSearchUser,
  getOnlineUserCount,
} from '../matching/presence.service.js';

/**
 * Tính mốc 00:00:00 hôm nay theo múi giờ Asia/Ho_Chi_Minh (UTC+7).
 */
function getStartOfTodayVietnam(): Date {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(Date.now() + vnOffsetMs);
  vnNow.setUTCHours(0, 0, 0, 0);
  return new Date(vnNow.getTime() - vnOffsetMs);
}

export async function getAdminOverviewStats() {
  const startOfToday = getStartOfTodayVietnam();

  const [totalUsers, lockedUsers, activeRoomsCount, testsTodayCount, openReportsCount] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isLocked: true } }),
      prisma.room.count({ where: { status: RoomStatus.ACTIVE } }),
      prisma.testAttempt.count({
        where: {
          status: AttemptStatus.SUBMITTED,
          submittedAt: { gte: startOfToday },
        },
      }),
      prisma.report.count({ where: { status: ReportStatus.OPEN } }),
    ]);

  const searchingBySubject = getSearchingStatsBySubject();
  const searchingCount = searchingBySubject.reduce((sum, item) => sum + item.count, 0);

  return {
    totalUsers,
    lockedUsers,
    onlineUsersCount: getOnlineUserCount(),
    searchingCount,
    searchingBySubject,
    activeRoomsCount,
    testsTodayCount,
    openReportsCount,
  };
}

export async function listAdminUsers(filter: {
  q?: string;
  isLocked?: boolean;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, filter.page ?? 1);
  const limit = Math.min(100, Math.max(1, filter.limit ?? 20));

  const users = await prisma.user.findMany({
    where: {
      ...(filter.isLocked !== undefined ? { isLocked: filter.isLocked } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      fullName: true,
      username: true,
      email: true,
      school: true,
      audience: true,
      avatarUrl: true,
      role: true,
      isLocked: true,
      createdAt: true,
      _count: {
        select: {
          testAttempts: true,
          roomMemberships: true,
          reportsReceived: true,
        },
      },
    },
  });

  const normalizedQ = filter.q ? normalizeVietnamese(filter.q) : '';
  const filtered = normalizedQ
    ? users.filter((u) =>
        normalizeVietnamese(`${u.fullName} ${u.username} ${u.email} ${u.school ?? ''}`).includes(
          normalizedQ
        )
      )
    : users;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  return {
    users: filtered.slice(offset, offset + limit),
    total,
    page,
    limit,
    totalPages,
  };
}

export async function getAdminUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      username: true,
      email: true,
      school: true,
      audience: true,
      avatarUrl: true,
      role: true,
      isLocked: true,
      createdAt: true,
      userSubjects: {
        include: {
          subject: { select: { id: true, code: true, name: true } },
        },
      },
      testAttempts: {
        where: { status: AttemptStatus.SUBMITTED },
        orderBy: { submittedAt: 'desc' },
        take: 15,
        select: {
          id: true,
          score: true,
          level: true,
          submittedAt: true,
          subject: { select: { code: true, name: true } },
        },
      },
      _count: {
        select: {
          roomMemberships: true,
          reportsReceived: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng.');
  }

  return user;
}

export async function setUserLockedStatus(
  adminId: string,
  targetUserId: string,
  isLocked: boolean
) {
  if (adminId === targetUserId) {
    throw new AppError(400, 'CANNOT_LOCK_SELF', 'Bạn không thể tự khóa tài khoản của chính mình.');
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, fullName: true, role: true },
  });

  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng.');
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { isLocked },
    select: {
      id: true,
      fullName: true,
      username: true,
      isLocked: true,
    },
  });

  // Tài khoản bị khóa phải bị đẩy ra khỏi hàng đợi tìm bạn học và ngắt kết nối (Mục XI)
  if (isLocked) {
    await removeUserFromQueueIfSearching(targetUserId);
    forceRemoveDisconnectedSearchUser(targetUserId);
    await forceDisconnectUser(
      targetUserId,
      'Tài khoản của bạn đã bị quản trị viên khóa do vi phạm quy tắc.'
    );
  }

  return {
    user: updated,
    message: isLocked
      ? `Đã khóa tài khoản ${target.fullName} và đẩy khỏi hàng đợi (nếu có).`
      : `Đã mở khóa tài khoản ${target.fullName}.`,
  };
}

export async function listAdminReports(filter: {
  status?: ReportStatus;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, filter.page ?? 1);
  const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
  const where = filter.status ? { status: filter.status } : {};

  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        reporter: {
          select: { id: true, fullName: true, username: true },
        },
        reportedUser: {
          select: { id: true, fullName: true, username: true, isLocked: true },
        },
        resolvedBy: {
          select: { id: true, fullName: true },
        },
        room: {
          select: {
            id: true,
            code: true,
            subject: { select: { code: true, name: true } },
          },
        },
      },
    }),
    prisma.report.count({ where }),
  ]);

  return {
    reports,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAdminReportDetail(reportId: string) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      reporter: {
        select: { id: true, fullName: true, username: true },
      },
      reportedUser: {
        select: { id: true, fullName: true, username: true, email: true, isLocked: true },
      },
      resolvedBy: {
        select: { id: true, fullName: true },
      },
      room: {
        include: {
          subject: { select: { code: true, name: true } },
          messages: {
            orderBy: { createdAt: 'asc' },
            include: {
              user: { select: { id: true, fullName: true, username: true } },
            },
          },
        },
      },
    },
  });

  if (!report) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Không tìm thấy báo cáo vi phạm.');
  }

  return report;
}

export async function resolveAdminReport(
  adminId: string,
  reportId: string,
  lockReportedUser: boolean
) {
  const existing = await prisma.report.findUnique({
    where: { id: reportId },
    select: { id: true, reportedUserId: true },
  });

  if (!existing) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Không tìm thấy báo cáo vi phạm.');
  }

  if (lockReportedUser) {
    await setUserLockedStatus(adminId, existing.reportedUserId, true);
  }

  const report = await prisma.report.update({
    where: { id: reportId },
    data: {
      status: ReportStatus.RESOLVED,
      resolvedById: adminId,
    },
  });

  return {
    report,
    message: lockReportedUser
      ? 'Đã đánh dấu xử lý báo cáo và khóa tài khoản vi phạm.'
      : 'Đã đánh dấu báo cáo đã được xử lý.',
  };
}
