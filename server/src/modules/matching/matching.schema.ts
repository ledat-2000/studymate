import { RoomMode } from '@prisma/client';
import { z } from 'zod';

export const matchStartSchema = z.object({
  subjectId: z.string().min(1, 'Vui lòng chọn môn học để tìm bạn.'),
  mode: z.nativeEnum(RoomMode, {
    errorMap: () => ({ message: 'Hình thức học không hợp lệ (ONE_ON_ONE hoặc GROUP).' }),
  }),
});

export type MatchStartInput = z.infer<typeof matchStartSchema>;
