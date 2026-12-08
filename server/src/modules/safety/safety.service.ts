import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

export async function blockUser(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) {
    throw new AppError(400, 'CANNOT_BLOCK_SELF', 'Bạn không thể tự chặn chính mình.');
  }
  const target = await prisma.user.findUnique({ where: { id: blockedId } });
  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy người dùng.');
  }

  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    create: { blockerId, blockedId },
    update: {},
  });

  return { message: `Đã chặn ${target.fullName}. Hai bạn sẽ không được ghép chung nữa.` };
}

export async function unblockUser(blockerId: string, blockedId: string) {
  await prisma.block.deleteMany({
    where: { blockerId, blockedId },
  });
  return { message: 'Đã bỏ chặn người dùng.' };
}

export async function getBlockedPairSet(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const blocks = await prisma.block.findMany({
    where: {
      OR: [{ blockerId: { in: userIds } }, { blockedId: { in: userIds } }],
    },
    select: { blockerId: true, blockedId: true },
  });

  const pairSet = new Set<string>();
  for (const b of blocks) {
    pairSet.add(`${b.blockerId}:${b.blockedId}`);
    pairSet.add(`${b.blockedId}:${b.blockerId}`);
  }
  return pairSet;
}
