import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Audience, Role } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

export const AUTH_COOKIE_NAME = 'studymate_token';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  username: string;
  school: string | null;
  audience: Audience;
  avatarUrl: string | null;
  role: Role;
  isLocked: boolean;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new AppError(401, 'UNAUTHORIZED', 'Bạn cần đăng nhập để thực hiện thao tác này.');
    }

    let payload: { userId?: string };
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as { userId?: string };
    } catch {
      res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
      throw new AppError(401, 'TOKEN_INVALID', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
    }

    if (!payload.userId) {
      throw new AppError(401, 'TOKEN_INVALID', 'Phiên đăng nhập không hợp lệ.');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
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

    if (!user) {
      res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
      throw new AppError(401, 'USER_NOT_FOUND', 'Tài khoản không tồn tại hoặc đã bị xóa.');
    }

    if (user.isLocked) {
      res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
      throw new AppError(403, 'ACCOUNT_LOCKED', 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== Role.ADMIN) {
    next(new AppError(403, 'FORBIDDEN', 'Bạn không có quyền truy cập khu vực quản trị.'));
    return;
  }
  next();
}
