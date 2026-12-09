import { z } from 'zod';

export const roomIdSchema = z.object({
  roomId: z.string().min(1, 'Thiếu mã phòng học.'),
});

export const boardUpdateSchema = z.object({
  roomId: z.string().min(1, 'Thiếu mã phòng học.'),
  elements: z
    .array(
      z
        .object({
          id: z.string().min(1),
          version: z.number().int().nonnegative(),
          versionNonce: z.number().int(),
        })
        .passthrough()
    )
    .max(5000),
  files: z
    .record(
      z.string(),
      z.object({
        id: z.string().min(1),
        mimeType: z.string().min(1),
        dataURL: z.string().min(1),
        created: z.number(),
      })
    )
    .optional(),
});

export const boardPointerSchema = z.object({
  roomId: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  tool: z.enum(['pointer', 'laser']).default('pointer'),
  button: z.enum(['up', 'down']).optional(),
});

export const chatSendSchema = z.object({
  roomId: z.string().min(1, 'Thiếu mã phòng học.'),
  content: z
    .string()
    .trim()
    .min(1, 'Tin nhắn không được để trống.')
    .max(1000, 'Tin nhắn tối đa 1000 ký tự.'),
});
