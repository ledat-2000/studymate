import bcrypt from 'bcrypt';
import { AttemptStatus } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { ChangePasswordInput, UpdateProfileInput } from './users.schema.js';

const BCRYPT_ROUNDS = 12;

export async function updateMyProfile(userId: string, input: UpdateProfileInput) {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.audience !== undefined ? { audience: input.audience } : {}),
      ...(input.school !== undefined
        ? { school: input.school && input.school.length > 0 ? input.school : null }
        : {}),
    },
    select: {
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
    },
  });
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
