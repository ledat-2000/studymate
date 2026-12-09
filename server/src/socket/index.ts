import { parseCookie } from 'cookie';
import { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { ALLOWED_CLIENT_ORIGINS, env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AUTH_COOKIE_NAME } from '../middlewares/auth.middleware.js';
import { evictDisconnectedSearchUserOrNoop } from './socket-helpers.js';
import {
  getActiveSearchInfo,
  getPendingMatchForUser,
  initMatchingEngine,
} from '../modules/matching/matching.service.js';
import {
  bindPresenceIo,
  getUserActiveRoomId,
  getUserStatus,
  registerSocketConnection,
  unregisterSocketConnection,
} from '../modules/matching/presence.service.js';
import { getActiveRoomIdForUser } from '../modules/rooms/rooms.service.js';
import { registerMatchingHandlers } from './matching.handler.js';
import {
  handleUserDisconnectedFromRoom,
  registerRoomHandlers,
} from './room.handler.js';

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: ALLOWED_CLIENT_ORIGINS,
      credentials: true,
    },
  });

  bindPresenceIo(io);
  initMatchingEngine(io);

  // Xác thực Socket.IO bằng JWT lưu trong cookie httpOnly ngay khi kết nối (Mục XII.2)
  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie;
      if (!cookieHeader) {
        return next(new Error('UNAUTHORIZED'));
      }
      const cookies = parseCookie(cookieHeader);
      const token = cookies[AUTH_COOKIE_NAME];
      if (!token) {
        return next(new Error('UNAUTHORIZED'));
      }

      const payload = jwt.verify(token, env.JWT_SECRET) as { userId?: string };
      if (!payload.userId) {
        return next(new Error('UNAUTHORIZED'));
      }

      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: {
          id: true,
          fullName: true,
          username: true,
          audience: true,
          school: true,
          avatarUrl: true,
          role: true,
          isLocked: true,
        },
      });

      if (!user || user.isLocked) {
        return next(new Error('UNAUTHORIZED'));
      }

      socket.data.user = user;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user as { id: string; fullName: string };
    const userId = user.id;

    await socket.join(`user:${userId}`);

    const dbActiveRoomId = await getActiveRoomIdForUser(userId);
    const { reconnectedWhileSearching } = registerSocketConnection(
      userId,
      socket.id,
      dbActiveRoomId
    );

    if (reconnectedWhileSearching) {
      const activeSearch = getActiveSearchInfo(userId);
      if (activeSearch) {
        socket.emit('match:searching', activeSearch);
      }
    }

    const pendingMatch = getPendingMatchForUser(userId);
    if (pendingMatch) {
      socket.emit('match:found', pendingMatch);
    }

    registerMatchingHandlers(socket);
    registerRoomHandlers(io, socket);

    socket.on('disconnect', () => {
      const currentStatus = getUserStatus(userId);
      const currentRoomId = getUserActiveRoomId(userId);
      const { allSocketsClosed } = unregisterSocketConnection(
        userId,
        socket.id,
        evictDisconnectedSearchUserOrNoop
      );

      // Nếu người dùng đang ở trong phòng học và đóng tab cuối cùng -> đặt timeout 5p/30p (Mục IX.5)
      if (allSocketsClosed && currentStatus === 'IN_ROOM' && currentRoomId) {
        handleUserDisconnectedFromRoom(io, user, currentRoomId, socket.id);
      }
    });
  });

  return io;
}
