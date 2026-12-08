import { Role } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { roomIdSchema } from '../modules/rooms/rooms.schema.js';
import * as roomsService from '../modules/rooms/rooms.service.js';

export function registerRoomHandlers(io: Server, socket: Socket): void {
  const user = socket.data.user as { id: string; fullName: string; role: Role };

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
      socket.emit('room:state', roomState);

      io.to(`room:${roomId}`).emit('room:presence', {
        userId: user.id,
        status: 'ONLINE',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể vào phòng học.';
      socket.emit('room:error', { message });
    }
  });

  socket.on('room:leave', async (rawPayload) => {
    try {
      const parsed = roomIdSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { roomId } = parsed.data;
      const { roomEnded } = await roomsService.leaveRoomMember(roomId, user.id);

      await socket.leave(`room:${roomId}`);
      io.to(`room:${roomId}`).emit('room:member-left', {
        userId: user.id,
        fullName: user.fullName,
      });

      if (roomEnded) {
        io.to(`room:${roomId}`).emit('room:ended', {
          roomId,
          endedBy: { id: user.id, fullName: user.fullName },
          reason: 'ALL_LEFT',
        });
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
      const result = await roomsService.endRoomSession(roomId, user.id);

      io.to(`room:${roomId}`).emit('room:ended', {
        roomId,
        endedBy: { id: user.id, fullName: user.fullName },
        endedAt: result.endedAt,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể kết thúc buổi học.';
      socket.emit('room:error', { message });
    }
  });
}
