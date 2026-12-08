import { Audience } from '@prisma/client';
import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Mật khẩu phải có tối thiểu 8 ký tự.')
  .max(100, 'Mật khẩu tối đa 100 ký tự.')
  .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
    message: 'Mật khẩu phải có ít nhất 1 chữ cái và 1 chữ số.',
  });

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Họ và tên phải có từ 2 đến 50 ký tự.')
      .max(50, 'Họ và tên phải có từ 2 đến 50 ký tự.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Địa chỉ email không đúng định dạng.')
      .max(120, 'Email tối đa 120 ký tự.'),
    username: z
      .string()
      .trim()
      .regex(
        /^[a-z0-9_]{4,20}$/,
        'Tên tài khoản phải dài 4–20 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch dưới (_).'
      ),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu.'),
    audience: z.nativeEnum(Audience, {
      errorMap: () => ({ message: 'Vui lòng chọn đối tượng hợp lệ.' }),
    }),
    school: z
      .string()
      .trim()
      .max(100, 'Tên trường học tối đa 100 ký tự.')
      .optional()
      .or(z.literal('')),
    acceptedRules: z.literal(true, {
      errorMap: () => ({ message: 'Bạn cần đồng ý với Quy tắc cộng đồng để đăng ký.' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp.',
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Vui lòng nhập email hoặc tên tài khoản.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Địa chỉ email không đúng định dạng.'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, 'Liên kết đặt lại mật khẩu không hợp lệ.'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp.',
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
