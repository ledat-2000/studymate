import { z } from 'zod';

export const roomIdSchema = z.object({
  roomId: z.string().min(1, 'Thiếu mã phòng học.'),
});
