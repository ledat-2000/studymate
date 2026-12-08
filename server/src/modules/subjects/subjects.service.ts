import { AttemptStatus, QuestionLevel, QuestionStatus } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { normalizeVietnamese } from '../../utils/normalize.js';
import { finalizeExpiredAttemptsForUser } from '../tests/tests.service.js';

const ALL_LEVELS: QuestionLevel[] = [
  QuestionLevel.BASIC,
  QuestionLevel.INTERMEDIATE,
  QuestionLevel.GOOD,
  QuestionLevel.ADVANCED,
];

export async function isSubjectReadyForTest(subject: {
  id: string;
  isActive: boolean;
  questionsPerLevel: number;
}): Promise<boolean> {
  if (!subject.isActive) return false;

  const grouped = await prisma.question.groupBy({
    by: ['level'],
    where: {
      subjectId: subject.id,
      status: QuestionStatus.PUBLISHED,
    },
    _count: { _all: true },
  });

  const counts = new Map<QuestionLevel, number>();
  for (const row of grouped) {
    counts.set(row.level, row._count._all);
  }

  return ALL_LEVELS.every((lvl) => (counts.get(lvl) ?? 0) >= subject.questionsPerLevel);
}

export async function listAvailableSubjectsForUser(userId: string, searchQuery?: string) {
  // Tự động chốt các bài kiểm tra đã quá hạn của người dùng để hiển thị điểm chính xác
  await finalizeExpiredAttemptsForUser(userId);

  const [subjects, publishedCounts, userSubjects, attempts] = await Promise.all([
    prisma.subject.findMany({
      where: { isActive: true },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    }),
    prisma.question.groupBy({
      by: ['subjectId', 'level'],
      where: { status: QuestionStatus.PUBLISHED },
      _count: { _all: true },
    }),
    prisma.userSubject.findMany({
      where: { userId },
      select: { subjectId: true, createdAt: true },
    }),
    prisma.testAttempt.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      select: {
        id: true,
        subjectId: true,
        status: true,
        score: true,
        level: true,
        correctCount: true,
        wrongCount: true,
        blankCount: true,
        completionRate: true,
        submittedAt: true,
        expiresAt: true,
      },
    }),
  ]);

  const countMap = new Map<string, Map<QuestionLevel, number>>();
  for (const row of publishedCounts) {
    let inner = countMap.get(row.subjectId);
    if (!inner) {
      inner = new Map<QuestionLevel, number>();
      countMap.set(row.subjectId, inner);
    }
    inner.set(row.level, row._count._all);
  }

  const selectedSet = new Set(userSubjects.map((us) => us.subjectId));

  const latestSubmittedMap = new Map<string, (typeof attempts)[number]>();
  const submittedCountMap = new Map<string, number>();
  const inProgressMap = new Map<string, (typeof attempts)[number]>();

  const now = Date.now();
  for (const attempt of attempts) {
    if (attempt.status === AttemptStatus.IN_PROGRESS && attempt.expiresAt.getTime() > now) {
      if (!inProgressMap.has(attempt.subjectId)) {
        inProgressMap.set(attempt.subjectId, attempt);
      }
    } else if (attempt.status === AttemptStatus.SUBMITTED && attempt.submittedAt) {
      submittedCountMap.set(attempt.subjectId, (submittedCountMap.get(attempt.subjectId) ?? 0) + 1);
      const currentLatest = latestSubmittedMap.get(attempt.subjectId);
      if (
        !currentLatest ||
        (currentLatest.submittedAt &&
          attempt.submittedAt.getTime() > currentLatest.submittedAt.getTime())
      ) {
        latestSubmittedMap.set(attempt.subjectId, attempt);
      }
    }
  }

  const normalizedSearch = searchQuery ? normalizeVietnamese(searchQuery) : '';

  return subjects
    .filter((subject) => {
      const levelCounts = countMap.get(subject.id);
      const hasEnoughQuestions = ALL_LEVELS.every(
        (lvl) => (levelCounts?.get(lvl) ?? 0) >= subject.questionsPerLevel
      );
      if (!hasEnoughQuestions) return false;

      if (!normalizedSearch) return true;
      const haystack = normalizeVietnamese(`${subject.name} ${subject.code} ${subject.group} ${subject.description}`);
      return haystack.includes(normalizedSearch);
    })
    .map((subject) => {
      const latest = latestSubmittedMap.get(subject.id);
      const inProgress = inProgressMap.get(subject.id);
      let cooldownEndsAt: string | null = null;
      if (latest?.submittedAt) {
        const endsMs = latest.submittedAt.getTime() + subject.retakeCooldownMinutes * 60 * 1000;
        if (endsMs > now) {
          cooldownEndsAt = new Date(endsMs).toISOString();
        }
      }

      return {
        id: subject.id,
        code: subject.code,
        name: subject.name,
        category: subject.category,
        group: subject.group,
        description: subject.description,
        icon: subject.icon,
        order: subject.order,
        questionsPerLevel: subject.questionsPerLevel,
        totalQuestions: subject.questionsPerLevel * ALL_LEVELS.length,
        durationMinutes: subject.durationMinutes,
        retakeCooldownMinutes: subject.retakeCooldownMinutes,
        isSelected: selectedSet.has(subject.id),
        attemptCount: submittedCountMap.get(subject.id) ?? 0,
        inProgressAttemptId: inProgress?.id ?? null,
        cooldownEndsAt,
        latestAttempt: latest
          ? {
              id: latest.id,
              score: latest.score,
              level: latest.level,
              correctCount: latest.correctCount,
              wrongCount: latest.wrongCount,
              blankCount: latest.blankCount,
              completionRate: latest.completionRate,
              submittedAt: latest.submittedAt,
            }
          : null,
      };
    });
}

export async function selectUserSubject(userId: string, subjectId: string) {
  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject || !(await isSubjectReadyForTest(subject))) {
    throw new AppError(404, 'SUBJECT_UNAVAILABLE', 'Môn học không tồn tại hoặc chưa sẵn sàng.');
  }

  await prisma.userSubject.upsert({
    where: { userId_subjectId: { userId, subjectId } },
    create: { userId, subjectId },
    update: {},
  });

  return { message: `Đã chọn môn ${subject.name}.`, subjectId };
}

export async function unselectUserSubject(userId: string, subjectId: string) {
  await prisma.userSubject.deleteMany({
    where: { userId, subjectId },
  });
  return { message: 'Đã bỏ chọn môn học.', subjectId };
}
