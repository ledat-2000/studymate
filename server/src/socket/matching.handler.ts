import { Socket } from 'socket.io';
import { matchStartSchema } from '../modules/matching/matching.schema.js';
import * as matchingService from '../modules/matching/matching.service.js';

export function registerMatchingHandlers(socket: Socket): void {
  const userId = socket.data.user.id as string;

  socket.on('match:start', async (rawPayload) => {
    try {
      const parsed = matchStartSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit('match:error', {
          message: parsed.error.issues[0]?.message ?? 'Thông tin tìm kiếm không hợp lệ.',
        });
        return;
      }

      await matchingService.startSearching(userId, parsed.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể bắt đầu tìm kiếm.';
      socket.emit('match:error', { message });
    }
  });

  socket.on('match:cancel', async () => {
    try {
      await matchingService.cancelSearching(userId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể hủy tìm kiếm.';
      socket.emit('match:error', { message });
    }
  });
}
