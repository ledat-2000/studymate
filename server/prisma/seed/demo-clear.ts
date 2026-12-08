import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();

async function main() {
  const demoEmails = Array.from({ length: 6 }, (_, i) => `demo${i + 1}@studymate.test`);
  const deleted = await prisma.user.deleteMany({
    where: {
      email: { in: demoEmails },
    },
  });
  console.log(`🧹 Đã xóa ${deleted.count} tài khoản thử nghiệm và dữ liệu liên quan.`);
}

main()
  .catch((err) => {
    console.error('❌ Lỗi seed:demo:clear:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
