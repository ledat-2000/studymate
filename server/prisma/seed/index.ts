import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Audience,
  Prisma,
  PrismaClient,
  QuestionLevel,
  QuestionStatus,
  QuestionType,
  Role,
} from '@prisma/client';
import { z } from 'zod';
import { INITIAL_SUBJECTS } from './subjects-data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();

const seedQuestionSchema = z.object({
  level: z.nativeEnum(QuestionLevel),
  type: z.nativeEnum(QuestionType),
  content: z.string().min(3),
  imageUrl: z.string().optional().nullable(),
  options: z.array(z.object({ key: z.string(), text: z.string() })).default([]),
  correctAnswer: z.unknown(),
  tolerance: z.number().optional().nullable(),
  explanation: z.string().optional().nullable(),
  topic: z.string().optional().nullable(),
  status: z.nativeEnum(QuestionStatus).default(QuestionStatus.PUBLISHED),
  source: z.string().optional().nullable(),
});

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@studymate.vn').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@StudyMate2026';

  console.log('🌱 Bắt đầu nạp dữ liệu nền tảng StudyMate...');

  // 1. Tạo hoặc cập nhật tài khoản Quản trị viên từ biến môi trường
  const adminHash = await bcrypt.hash(adminPassword, 12);
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: Role.ADMIN,
      isLocked: false,
    },
    create: {
      fullName: 'Quản trị viên StudyMate',
      email: adminEmail,
      username: 'admin',
      passwordHash: adminHash,
      audience: Audience.OTHER,
      school: 'StudyMate',
      role: Role.ADMIN,
    },
  });
  console.log(`✅ Tài khoản ADMIN sẵn sàng: ${adminUser.email}`);

  // 2. Tạo hoặc cập nhật toàn bộ 26 môn học
  const subjectByCode = new Map<string, string>();
  for (const subj of INITIAL_SUBJECTS) {
    const saved = await prisma.subject.upsert({
      where: { code: subj.code },
      update: {
        name: subj.name,
        category: subj.category,
        group: subj.group,
        description: subj.description,
        icon: subj.icon,
        order: subj.order,
      },
      create: {
        code: subj.code,
        name: subj.name,
        category: subj.category,
        group: subj.group,
        description: subj.description,
        icon: subj.icon,
        order: subj.order,
      },
    });
    subjectByCode.set(saved.code, saved.id);
  }
  console.log(`✅ Đã đồng bộ ${INITIAL_SUBJECTS.length} môn học.`);

  // 3. Nạp ngân hàng câu hỏi từ server/prisma/seed/questions/*.json
  const questionsDir = path.join(__dirname, 'questions');
  if (!fs.existsSync(questionsDir)) {
    console.log('⚠️ Chưa có thư mục questions/, bỏ qua nạp câu hỏi.');
    return;
  }

  const files = fs.readdirSync(questionsDir).filter((f) => f.endsWith('.json')).sort();
  let insertedTotal = 0;

  for (const file of files) {
    const code = path.basename(file, '.json').toUpperCase();
    const subjectId = subjectByCode.get(code);
    if (!subjectId) {
      console.warn(`⚠️ Bỏ qua ${file}: không tìm thấy môn học mã ${code}.`);
      continue;
    }

    const rawJson = fs.readFileSync(path.join(questionsDir, file), 'utf-8');
    const parsedArray = z.array(seedQuestionSchema).parse(JSON.parse(rawJson));

    // Tránh trùng lặp khi chạy lại npm run seed
    const existingRows = await prisma.question.findMany({
      where: { subjectId },
      select: { content: true },
    });
    const existingContentSet = new Set(existingRows.map((r) => r.content.trim()));

    const newItems = parsedArray.filter((q) => !existingContentSet.has(q.content.trim()));
    if (newItems.length > 0) {
      await prisma.question.createMany({
        data: newItems.map((q) => ({
          subjectId,
          level: q.level,
          type: q.type,
          content: q.content.trim(),
          imageUrl: q.imageUrl ?? null,
          options: q.options as unknown as Prisma.InputJsonValue,
          correctAnswer: q.correctAnswer as Prisma.InputJsonValue,
          tolerance: q.tolerance ?? null,
          explanation: q.explanation ?? null,
          topic: q.topic ?? null,
          status: q.status,
          source: q.source || 'Dữ liệu mẫu do AI soạn – cần giáo viên kiểm duyệt',
          createdById: adminUser.id,
        })),
      });
      insertedTotal += newItems.length;
    }
    console.log(`   • ${code}: tổng ${parsedArray.length} câu trong JSON (thêm mới ${newItems.length} câu).`);
  }

  console.log(`🎉 Hoàn tất seed! Đã thêm mới ${insertedTotal} câu hỏi.`);
}

main()
  .catch((err) => {
    console.error('❌ Lỗi khi seed dữ liệu:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
