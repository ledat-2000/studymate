import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AttemptStatus, Audience, PrismaClient, QuestionLevel, Role } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();

function classifyLevel(score: number): QuestionLevel {
  if (score < 50) return QuestionLevel.BASIC;
  if (score < 70) return QuestionLevel.INTERMEDIATE;
  if (score < 85) return QuestionLevel.GOOD;
  return QuestionLevel.ADVANCED;
}

const DEMO_USERS = [
  { username: 'demo1', fullName: '[Thử nghiệm] Nguyễn Văn An', score: 60, audience: Audience.UNIVERSITY, school: 'ĐH Bách khoa Hà Nội' },
  { username: 'demo2', fullName: '[Thử nghiệm] Trần Thị Bình', score: 70, audience: Audience.UNIVERSITY, school: 'ĐH Bách khoa Hà Nội' },
  { username: 'demo3', fullName: '[Thử nghiệm] Lê Minh Châu', score: 75, audience: Audience.UNIVERSITY, school: 'ĐH Công nghệ - ĐHQGHN' },
  { username: 'demo4', fullName: '[Thử nghiệm] Phạm Quốc Dũng', score: 78, audience: Audience.UNIVERSITY, school: 'ĐH Khoa học Tự nhiên' },
  { username: 'demo5', fullName: '[Thử nghiệm] Hoàng Hải Yến', score: 82, audience: Audience.UNIVERSITY, school: 'ĐH Kinh tế Quốc dân' },
  { username: 'demo6', fullName: '[Thử nghiệm] Vũ Đức Giang', score: 88, audience: Audience.UNIVERSITY, school: 'ĐH Bách khoa Hà Nội' },
];

async function main() {
  const gt1 = await prisma.subject.findUnique({ where: { code: 'GT1' } });
  if (!gt1) {
    throw new Error('Không tìm thấy môn GT1. Vui lòng chạy `npm run seed` trước.');
  }

  const passwordHash = await bcrypt.hash('Demo@1234', 12);
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  for (const item of DEMO_USERS) {
    const email = `${item.username}@studymate.test`;
    const user = await prisma.user.upsert({
      where: { username: item.username },
      update: {
        fullName: item.fullName,
        email,
        passwordHash,
        audience: item.audience,
        school: item.school,
        isLocked: false,
      },
      create: {
        fullName: item.fullName,
        email,
        username: item.username,
        passwordHash,
        audience: item.audience,
        school: item.school,
        role: Role.USER,
      },
    });

    await prisma.userSubject.upsert({
      where: { userId_subjectId: { userId: user.id, subjectId: gt1.id } },
      create: { userId: user.id, subjectId: gt1.id },
      update: {},
    });

    await prisma.testAttempt.deleteMany({
      where: { userId: user.id, subjectId: gt1.id },
    });

    await prisma.testAttempt.create({
      data: {
        userId: user.id,
        subjectId: gt1.id,
        questionIds: [],
        optionOrders: {},
        answers: {},
        startedAt: oneHourAgo,
        expiresAt: new Date(oneHourAgo.getTime() + 25 * 60 * 1000),
        submittedAt: oneHourAgo,
        status: AttemptStatus.SUBMITTED,
        score: item.score,
        correctCount: Math.round((item.score / 100) * 20),
        wrongCount: 20 - Math.round((item.score / 100) * 20),
        blankCount: 0,
        completionRate: 100,
        level: classifyLevel(item.score),
      },
    });

    console.log(`✅ Đã tạo tài khoản thử nghiệm ${item.username} (${email}) – GT1: ${item.score} điểm`);
  }

  console.log('🎉 Hoàn tất seed tài khoản thử nghiệm (mật khẩu chung: Demo@1234).');
}

main()
  .catch((err) => {
    console.error('❌ Lỗi seed:demo:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
