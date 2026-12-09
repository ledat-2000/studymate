import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

// Tải biến môi trường từ thư mục gốc monorepo (.env) hoặc thư mục hiện tại
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'Thiếu biến môi trường DATABASE_URL'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET phải có ít nhất 16 ký tự'),
  CLIENT_URL: z
    .string()
    .default(process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173'),
  SERVE_CLIENT: z.enum(['true', 'false']).optional(),
  PORT: z.coerce.number().int().positive().optional(),
  SERVER_PORT: z.coerce.number().int().positive().default(4000),
  ADMIN_EMAIL: z.string().email().default('admin@studymate.vn'),
  ADMIN_PASSWORD: z.string().min(8).default('Admin@StudyMate2026'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  MAIL_FROM: z.string().default('StudyMate <no-reply@studymate.vn>'),
  GROUP_WAIT_SECONDS: z.coerce.number().int().positive().default(60),
  ROOM_DISCONNECT_LEAVE_SECONDS: z.coerce.number().int().positive().default(300),
  ROOM_EMPTY_END_SECONDS: z.coerce.number().int().positive().default(1800),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Lỗi cấu hình biến môi trường (.env):', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const allowedOrigins = parsed.data.CLIENT_URL.split(',')
  .map((item) => item.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const ALLOWED_CLIENT_ORIGINS =
  allowedOrigins.length > 0 ? allowedOrigins : ['http://localhost:5173'];

export const PRIMARY_CLIENT_URL = ALLOWED_CLIENT_ORIGINS[0];

export const env = {
  ...parsed.data,
  // Render và các nền tảng cloud truyền biến PORT
  SERVER_PORT: parsed.data.PORT ?? parsed.data.SERVER_PORT,
};
