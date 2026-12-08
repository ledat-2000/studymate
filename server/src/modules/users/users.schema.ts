import { Audience } from '@prisma/client';
import { z } from 'zod';

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Họ và tên phải có từ 2 đến 50 ký tự.')
    .max(50, 'Họ và tên phải có từ 2 đến 50 ký tự.')
    .optional(),
  audience: z
    .nativeEnum(Audience, {
      errorMap: () => ({ message: 'Vui lòng chọn đối tượng hợp lệ.' }),
    })
    .optional(),
  school: z
    .string()
    .trim()
    .max(100, 'Tên trường học tối đa 100 ký tự.')
    .nullable()
    .optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới phải có tối thiểu 8 ký tự.')
      .max(100, 'Mật khẩu mới tối đa 100 ký tự.')
      .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
        message: 'Mật khẩu mới phải có ít nhất 1 chữ cái và 1 chữ số.',
      }),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp.',
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
