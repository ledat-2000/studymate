import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { AttemptStatus, Role } from '@prisma/client';
import sharp from 'sharp';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { getMySessions } from '../rooms/rooms.service.js';
import { ChangePasswordInput, UpdateProfileInput } from './users.schema.js';

const BCRYPT_ROUNDS = 12;

const USER_PROFILE_SELECT = {
  id: true,
  fullName: true,
  email: true,
  username: true,
  school: true,
  audience: true,
  avatarUrl: true,
  role: true,
  isLocked: true,
  createdAt: true,
} as const;

export async function updateMyProfile(userId: string, input: UpdateProfileInput) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.audience !== undefined ? { audience: input.audience } : {}),
      ...(input.school !== undefined
        ? { school: input.school && input.school.length > 0 ? input.school : null }
        : {}),
    },
    select: USER_PROFILE_SELECT,
  });
}

export async function uploadMyAvatar(userId: string, fileBuffer: Buffer) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, avatarUrl: true },
  });
  if (!existing) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
  }

  let outputBuffer: Buffer;
  try {
    // Tự động cắt vuông và nén về đúng 256x256px (Mục V.1)
    outputBuffer = await sharp(fileBuffer, { failOn: 'truncated' })
      .rotate()
      .resize(256, 256, { fit: 'cover', position: 'centre' })
      .webp({ quality: 86 })
      .toBuffer();
  } catch {
    throw new AppError(400, 'CORRUPT_IMAGE', 'Tệp ảnh đại diện không hợp lệ hoặc bị hỏng.');
  }

  const fileName = `${userId}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const relativeDir = path.join('uploads', 'avatars');
  const absoluteDir = path.resolve(process.cwd(), relativeDir);
  await fs.mkdir(absoluteDir, { recursive: true });
  await fs.writeFile(path.join(absoluteDir, fileName), outputBuffer);

  const avatarUrl = `/uploads/avatars/${fileName}`;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl },
    select: USER_PROFILE_SELECT,
  });

  // Dọn ảnh đại diện cũ nếu nằm trong uploads/avatars
  if (existing.avatarUrl && existing.avatarUrl.startsWith('/uploads/avatars/')) {
    const oldFileName = path.basename(existing.avatarUrl);
    await fs.unlink(path.join(absoluteDir, oldFileName)).catch(() => undefined);
  }

  return updated;
}

export async function changeMyPassword(
  userId: string,
  input: ChangePasswordInput
): Promise<{ message: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
  }

  const isValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!isValid) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Mật khẩu hiện tại không chính xác.', {
      currentPassword: 'Mật khẩu hiện tại không chính xác.',
    });
  }

  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  return { message: 'Đổi mật khẩu thành công.' };
}

export async function getMyAttempts(userId: string, subjectCode?: string) {
  const normalizedCode = subjectCode?.trim().toUpperCase();

  const attempts = await prisma.testAttempt.findMany({
    where: {
      userId,
      status: AttemptStatus.SUBMITTED,
      ...(normalizedCode
        ? {
            subject: {
              code: normalizedCode,
            },
          }
        : {}),
    },
    orderBy: { submittedAt: 'desc' },
    select: {
      id: true,
      score: true,
      level: true,
      correctCount: true,
      wrongCount: true,
      blankCount: true,
      completionRate: true,
      startedAt: true,
      submittedAt: true,
      subject: {
        select: {
          id: true,
          code: true,
          name: true,
          category: true,
          icon: true,
        },
      },
    },
  });

  return attempts;
}

/**
 * Tổng hợp đầy đủ dữ liệu trang Hồ sơ cá nhân (Mục X): thông tin, môn học, lịch sử kiểm tra, lịch sử buổi học và thống kê thật.
 */
export async function getMyFullProfile(userId: string) {
  const [user, userSubjects, attempts, sessions, blocks] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: USER_PROFILE_SELECT,
    }),
    prisma.userSubject.findMany({
      where: { userId },
      orderBy: { subject: { order: 'asc' } },
      include: {
        subject: {
          select: {
            id: true,
            code: true,
            name: true,
            category: true,
            group: true,
            retakeCooldownMinutes: true,
          },
        },
      },
    }),
    getMyAttempts(userId),
    getMySessions(userId),
    prisma.block.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        blocked: {
          select: {
            id: true,
            fullName: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    }),
  ]);

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản.');
  }

  // Gom thống kê số lần làm bài và lần làm gần nhất theo từng môn
  const attemptsBySubject = new Map<string, typeof attempts>();
  for (const att of attempts) {
    const list = attemptsBySubject.get(att.subject.id) ?? [];
    list.push(att);
    attemptsBySubject.set(att.subject.id, list);
  }

  const nowMs = Date.now();
  const subjects = userSubjects.map(({ subject }) => {
    const subAttempts = attemptsBySubject.get(subject.id) ?? [];
    const latest = subAttempts[0] ?? null;
    let cooldownEndsAt: string | null = null;
    if (latest?.submittedAt && subject.retakeCooldownMinutes > 0) {
      const endMs =
        new Date(latest.submittedAt).getTime() + subject.retakeCooldownMinutes * 60 * 1000;
      if (endMs > nowMs) {
        cooldownEndsAt = new Date(endMs).toISOString();
      }
    }

    return {
      id: subject.id,
      code: subject.code,
      name: subject.name,
      category: subject.category,
      group: subject.group,
      attemptCount: subAttempts.length,
      latestScore: latest?.score ?? null,
      latestLevel: latest?.level ?? null,
      latestSubmittedAt: latest?.submittedAt ? new Date(latest.submittedAt).toISOString() : null,
      cooldownEndsAt,
    };
  });

  const totalStudySeconds = sessions.reduce((acc, s) => acc + s.durationSeconds, 0);

  return {
    user,
    subjects,
    attempts,
    sessions,
    blockedUsers: blocks.map((b) => ({
      id: b.blocked.id,
      fullName: b.blocked.fullName,
      username: b.blocked.username,
      avatarUrl: b.blocked.avatarUrl,
      blockedAt: b.createdAt.toISOString(),
    })),
    stats: {
      totalSessions: sessions.length,
      totalStudySeconds,
      totalAttempts: attempts.length,
    },
  };
}

/**
 * Hồ sơ thu gọn cho thành viên cùng phòng học (Mục X): tên, ảnh, trường, môn và trình độ (tuyệt đối không lộ email hay lịch sử).
 */
export async function getPublicUserProfile(
  viewerId: string,
  viewerRole: Role,
  targetUserId: string
) {
  if (viewerId !== targetUserId && viewerRole !== Role.ADMIN) {
    // Kiểm tra người xem và mục tiêu từng ở chung ít nhất 1 phòng học
    const sharedRoom = await prisma.room.findFirst({
      where: {
        AND: [
          { members: { some: { userId: viewerId } } },
          { members: { some: { userId: targetUserId } } },
        ],
      },
      select: { id: true },
    });

    if (!sharedRoom) {
      throw new AppError(
        403,
        'PROFILE_FORBIDDEN',
        'Bạn chỉ xem được hồ sơ thu gọn của thành viên đã ghép cùng phòng học.'
      );
    }
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      fullName: true,
      username: true,
      school: true,
      audience: true,
      avatarUrl: true,
      userSubjects: {
        orderBy: { subject: { order: 'asc' } },
        include: {
          subject: {
            select: { id: true, code: true, name: true },
          },
        },
      },
    },
  });

  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng.');
  }

  const attempts = await prisma.testAttempt.findMany({
    where: {
      userId: targetUserId,
      status: AttemptStatus.SUBMITTED,
    },
    orderBy: { submittedAt: 'desc' },
    select: {
      subjectId: true,
      score: true,
      level: true,
    },
  });

  const latestBySubject = new Map<string, { score: number | null; level: string | null }>();
  for (const att of attempts) {
    if (!latestBySubject.has(att.subjectId)) {
      latestBySubject.set(att.subjectId, { score: att.score, level: att.level });
    }
  }

  return {
    id: target.id,
    fullName: target.fullName,
    username: target.username,
    school: target.school,
    audience: target.audience,
    avatarUrl: target.avatarUrl,
    subjects: target.userSubjects.map(({ subject }) => {
      const latest = latestBySubject.get(subject.id);
      return {
        id: subject.id,
        code: subject.code,
        name: subject.name,
        score: latest?.score ?? null,
        level: latest?.level ?? null,
      };
    }),
  };
}
