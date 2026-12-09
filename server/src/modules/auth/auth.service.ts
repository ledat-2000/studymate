import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { env, PRIMARY_CLIENT_URL } from '../../config/env.js';
import { sendPasswordResetEmail } from '../../config/mailer.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from './auth.schema.js';

const BCRYPT_ROUNDS = 12;

function toUserDto(user: {
  id: string;
  fullName: string;
  email: string;
  username: string;
  school: string | null;
  audience: string;
  avatarUrl: string | null;
  role: Role;
  isLocked: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    username: user.username,
    school: user.school,
    audience: user.audience,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isLocked: user.isLocked,
    createdAt: user.createdAt,
  };
}

function signAuthToken(userId: string, rememberMe: boolean): { token: string; maxAgeMs: number } {
  const days = rememberMe ? 30 : 1;
  const maxAgeMs = days * 24 * 60 * 60 * 1000;
  const token = jwt.sign({ userId }, env.JWT_SECRET, { expiresIn: `${days}d` });
  return { token, maxAgeMs };
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function registerUser(input: RegisterInput) {
  const existingEmail = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingEmail) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email này đã được sử dụng cho một tài khoản khác.', {
      email: 'Email này đã được sử dụng cho một tài khoản khác.',
    });
  }

  const existingUsername = await prisma.user.findUnique({ where: { username: input.username } });
  if (existingUsername) {
    throw new AppError(409, 'USERNAME_EXISTS', 'Tên tài khoản này đã có người sử dụng.', {
      username: 'Tên tài khoản này đã có người sử dụng.',
    });
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      username: input.username,
      passwordHash,
      audience: input.audience,
      school: input.school && input.school.length > 0 ? input.school : null,
      role: Role.USER,
    },
  });

  const { token, maxAgeMs } = signAuthToken(user.id, false);
  return { user: toUserDto(user), token, maxAgeMs };
}

export async function loginUser(input: LoginInput) {
  const normalizedIdentifier = input.identifier.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedIdentifier }, { username: normalizedIdentifier }],
    },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email/tên tài khoản hoặc mật khẩu không đúng.');
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email/tên tài khoản hoặc mật khẩu không đúng.');
  }

  if (user.isLocked) {
    throw new AppError(
      403,
      'ACCOUNT_LOCKED',
      'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.'
    );
  }

  const { token, maxAgeMs } = signAuthToken(user.id, input.rememberMe);
  return { user: toUserDto(user), token, maxAgeMs };
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<{ message: string }> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (user && !user.isLocked) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const baseUrl = PRIMARY_CLIENT_URL;
    const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;
    await sendPasswordResetEmail(user.email, user.fullName, resetUrl);
  }

  return {
    message: 'Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.',
  };
}

export async function resetPasswordWithToken(input: ResetPasswordInput): Promise<{ message: string }> {
  const tokenHash = hashResetToken(input.token);

  const tokenRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!tokenRecord || tokenRecord.usedAt !== null || tokenRecord.expiresAt.getTime() <= Date.now()) {
    throw new AppError(
      400,
      'RESET_TOKEN_INVALID',
      'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn (quá 30 phút / đã sử dụng).'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: tokenRecord.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: tokenRecord.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return {
    message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
  };
}
