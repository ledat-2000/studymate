import { ReportReason } from '@prisma/client';
import { z } from 'zod';

export const blockUserSchema = z.object({
  userId: z.string().min(1, 'Thiếu ID người dùng cần chặn.'),
});

export const createReportSchema = z.object({
  reportedUserId: z.string().min(1, 'Thiếu người dùng bị báo cáo.'),
  roomId: z.string().min(1).optional(),
  reason: z.nativeEnum(ReportReason, {
    errorMap: () => ({ message: 'Lý do báo cáo không hợp lệ.' }),
  }),
  detail: z
    .string()
    .trim()
    .max(500, 'Mô tả chi tiết tối đa 500 ký tự.')
    .optional(),
});
