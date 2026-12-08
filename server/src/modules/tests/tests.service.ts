import { AttemptStatus, Prisma, QuestionLevel, QuestionStatus, QuestionType, Role } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import {
  classifySkillLevel,
  evaluateQuestionAnswer,
  LEVEL_WEIGHTS,
  QuestionOption,
} from '../../utils/grading.js';
import { shuffleArray } from '../../utils/normalize.js';
import { SaveAnswersInput, SubmitAttemptInput } from './tests.schema.js';

const ALL_LEVELS: QuestionLevel[] = [
  QuestionLevel.BASIC,
  QuestionLevel.INTERMEDIATE,
  QuestionLevel.GOOD,
  QuestionLevel.ADVANCED,
];

const GRACE_MS = 30_000;
const startTestLocks = new Map<string, Promise<Awaited<ReturnType<typeof buildInProgressAttemptResponse>>>>();

function parseStringArray(json: Prisma.JsonValue): string[] {
  return Array.isArray(json) ? json.map((item) => String(item)) : [];
}

function parseRecord<T = unknown>(json: Prisma.JsonValue): Record<string, T> {
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    return json as Record<string, T>;
  }
  return {};
}

function parseOptions(json: Prisma.JsonValue): QuestionOption[] {
  if (!Array.isArray(json)) return [];
  return json
    .filter((item): item is { key: string; text: string } => {
      return Boolean(item && typeof item === 'object' && 'key' in item && 'text' in item);
    })
    .map((item) => ({ key: String(item.key), text: String(item.text) }));
}

function orderOptions(
  type: QuestionType,
  rawOptions: QuestionOption[],
  optionOrder?: string[]
): QuestionOption[] {
  if (type === QuestionType.NUMERIC) return [];
  if (!optionOrder || optionOrder.length === 0) return rawOptions;

  const byKey = new Map(rawOptions.map((opt) => [opt.key, opt]));
  const ordered: QuestionOption[] = [];
  for (const key of optionOrder) {
    const found = byKey.get(key);
    if (found) ordered.push(found);
  }
  for (const opt of rawOptions) {
    if (!ordered.some((o) => o.key === opt.key)) {
      ordered.push(opt);
    }
  }
  return ordered;
}

/**
 * Chấm điểm và hoàn tất một bài kiểm tra theo các đáp án đang lưu.
 */
async function gradeAndFinalizeAttempt(
  attemptId: string,
  answersToGrade: Record<string, unknown>,
  submittedAt: Date
) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: { subject: true },
  });

  if (!attempt) {
    throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Không tìm thấy lượt làm bài kiểm tra.');
  }

  if (attempt.status === AttemptStatus.SUBMITTED) {
    return attempt;
  }

  const questionIds = parseStringArray(attempt.questionIds);
  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
  });
  const questionMap = new Map(questions.map((q) => [q.id, q]));

  let maxPoints = 0;
  let earnedPoints = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;

  for (const qId of questionIds) {
    const q = questionMap.get(qId);
    if (!q) continue;

    const weight = LEVEL_WEIGHTS[q.level];
    maxPoints += weight;

    const userAnswer = answersToGrade[qId];
    const { isBlank, isCorrect } = evaluateQuestionAnswer({
      type: q.type,
      correctAnswer: q.correctAnswer,
      userAnswer,
      tolerance: q.tolerance,
    });

    if (isBlank) {
      blankCount += 1;
    } else if (isCorrect) {
      correctCount += 1;
      earnedPoints += weight;
    } else {
      wrongCount += 1;
    }
  }

  const totalQuestions = questionIds.length;
  const score =
    maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100 * 10) / 10 : 0;
  const answeredCount = correctCount + wrongCount;
  const completionRate =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100 * 10) / 10 : 0;
  const level = classifySkillLevel(score);

  return prisma.testAttempt.update({
    where: { id: attempt.id },
    data: {
      answers: answersToGrade as Prisma.InputJsonValue,
      status: AttemptStatus.SUBMITTED,
      submittedAt,
      score,
      correctCount,
      wrongCount,
      blankCount,
      completionRate,
      level,
    },
    include: { subject: true },
  });
}

/**
 * Tự động chấm các bài đang làm nhưng đã quá hạn của người dùng.
 */
export async function finalizeExpiredAttemptsForUser(userId: string): Promise<void> {
  const now = new Date();
  const expiredAttempts = await prisma.testAttempt.findMany({
    where: {
      userId,
      status: AttemptStatus.IN_PROGRESS,
      expiresAt: { lte: now },
    },
  });

  for (const attempt of expiredAttempts) {
    const savedAnswers = parseRecord(attempt.answers);
    await gradeAndFinalizeAttempt(attempt.id, savedAnswers, attempt.expiresAt);
  }
}

/**
 * Trả về dữ liệu bài đang làm đã loại bỏ toàn bộ đáp án đúng và lời giải (chống gian lận).
 */
async function buildInProgressAttemptResponse(attemptId: string) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      subject: {
        select: {
          id: true,
          code: true,
          name: true,
          durationMinutes: true,
          questionsPerLevel: true,
        },
      },
    },
  });

  if (!attempt) {
    throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Không tìm thấy bài kiểm tra.');
  }

  const questionIds = parseStringArray(attempt.questionIds);
  const optionOrders = parseRecord<string[]>(attempt.optionOrders);
  const savedAnswers = parseRecord(attempt.answers);
  const flaggedIds = parseStringArray(attempt.flaggedIds);

  // Chỉ lấy các trường hiển thị cho thí sinh, TUYỆT ĐỐI KHÔNG query correctAnswer/tolerance/explanation
  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
    select: {
      id: true,
      level: true,
      type: true,
      content: true,
      imageUrl: true,
      options: true,
      topic: true,
    },
  });

  const questionMap = new Map(questions.map((q) => [q.id, q]));

  const sanitizedQuestions = questionIds
    .map((qId) => questionMap.get(qId))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => ({
      id: q.id,
      level: q.level,
      type: q.type,
      content: q.content,
      imageUrl: q.imageUrl,
      topic: q.topic,
      options: orderOptions(q.type, parseOptions(q.options), optionOrders[q.id]),
    }));

  return {
    id: attempt.id,
    status: attempt.status,
    subject: attempt.subject,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverNow: new Date().toISOString(),
    answers: savedAnswers,
    flaggedIds,
    questions: sanitizedQuestions,
  };
}

/**
 * Trả về chi tiết kết quả + thống kê theo mức độ + phần xem lại bài làm sau khi đã nộp.
 */
async function buildSubmittedAttemptResponse(attemptId: string) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      subject: {
        select: {
          id: true,
          code: true,
          name: true,
          durationMinutes: true,
          retakeCooldownMinutes: true,
        },
      },
    },
  });

  if (!attempt || attempt.status !== AttemptStatus.SUBMITTED) {
    throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Không tìm thấy kết quả bài kiểm tra.');
  }

  const questionIds = parseStringArray(attempt.questionIds);
  const optionOrders = parseRecord<string[]>(attempt.optionOrders);
  const savedAnswers = parseRecord(attempt.answers);
  const flaggedIds = parseStringArray(attempt.flaggedIds);

  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
  });
  const questionMap = new Map(questions.map((q) => [q.id, q]));

  const levelStats: Record<QuestionLevel, { total: number; correct: number }> = {
    BASIC: { total: 0, correct: 0 },
    INTERMEDIATE: { total: 0, correct: 0 },
    GOOD: { total: 0, correct: 0 },
    ADVANCED: { total: 0, correct: 0 },
  };

  const reviewQuestions = questionIds
    .map((qId) => questionMap.get(qId))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => {
      const userAnswer = savedAnswers[q.id] ?? null;
      const { isBlank, isCorrect } = evaluateQuestionAnswer({
        type: q.type,
        correctAnswer: q.correctAnswer,
        userAnswer,
        tolerance: q.tolerance,
      });

      levelStats[q.level].total += 1;
      if (isCorrect) levelStats[q.level].correct += 1;

      return {
        id: q.id,
        level: q.level,
        type: q.type,
        content: q.content,
        imageUrl: q.imageUrl,
        topic: q.topic,
        options: orderOptions(q.type, parseOptions(q.options), optionOrders[q.id]),
        userAnswer,
        correctAnswer: q.correctAnswer,
        tolerance: q.tolerance,
        explanation: q.explanation,
        isBlank,
        isCorrect,
        isFlagged: flaggedIds.includes(q.id),
      };
    });

  const cooldownEndsAt =
    attempt.submittedAt && attempt.subject.retakeCooldownMinutes > 0
      ? new Date(
          attempt.submittedAt.getTime() + attempt.subject.retakeCooldownMinutes * 60 * 1000
        ).toISOString()
      : null;

  return {
    id: attempt.id,
    status: attempt.status,
    subject: attempt.subject,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt,
    cooldownEndsAt,
    score: attempt.score,
    level: attempt.level,
    correctCount: attempt.correctCount,
    wrongCount: attempt.wrongCount,
    blankCount: attempt.blankCount,
    completionRate: attempt.completionRate,
    totalQuestions: reviewQuestions.length,
    levelStats,
    questions: reviewQuestions,
  };
}

export async function startTestAttempt(userId: string, subjectCode: string) {
  const normalizedCode = subjectCode.trim().toUpperCase();
  const lockKey = `${userId}:${normalizedCode}`;
  const inFlight = startTestLocks.get(lockKey);
  if (inFlight) {
    return inFlight;
  }

  const run = (async () => {
    const subject = await prisma.subject.findUnique({
      where: { code: normalizedCode },
    });

    if (!subject || !subject.isActive) {
      throw new AppError(404, 'SUBJECT_NOT_FOUND', 'Môn học không tồn tại hoặc đang tạm khóa.');
    }

    // Chốt các bài hết hạn nếu có trước khi kiểm tra trạng thái
    await finalizeExpiredAttemptsForUser(userId);

    // Kiểm tra xem người dùng đã có bài đang làm chưa hết hạn cho môn này chưa
    const inProgress = await prisma.testAttempt.findFirst({
      where: {
        userId,
        subjectId: subject.id,
        status: AttemptStatus.IN_PROGRESS,
      },
      orderBy: { startedAt: 'desc' },
    });

    if (inProgress && inProgress.expiresAt.getTime() > Date.now()) {
      return buildInProgressAttemptResponse(inProgress.id);
    }

    // Kiểm tra thời gian chờ làm lại (mặc định 30 phút kể từ lần nộp gần nhất)
    const latestSubmitted = await prisma.testAttempt.findFirst({
      where: {
        userId,
        subjectId: subject.id,
        status: AttemptStatus.SUBMITTED,
      },
      orderBy: { submittedAt: 'desc' },
    });

    if (latestSubmitted?.submittedAt) {
      const cooldownEndsMs =
        latestSubmitted.submittedAt.getTime() + subject.retakeCooldownMinutes * 60 * 1000;
      const nowMs = Date.now();
      if (nowMs < cooldownEndsMs) {
        const remainingSeconds = Math.ceil((cooldownEndsMs - nowMs) / 1000);
        const remainingMinutes = Math.ceil(remainingSeconds / 60);
        throw new AppError(
          429,
          'COOLDOWN_ACTIVE',
          `Bạn vừa hoàn thành bài kiểm tra môn ${subject.name}. Vui lòng chờ thêm ${remainingMinutes} phút trước khi làm lại.`,
          {
            cooldownEndsAt: new Date(cooldownEndsMs).toISOString(),
            remainingSeconds,
          }
        );
      }
    }

    // Rút ngẫu nhiên câu hỏi đã duyệt theo từng mức độ
    const drawnQuestions: Array<{
      id: string;
      type: QuestionType;
      options: Prisma.JsonValue;
    }> = [];

    for (const level of ALL_LEVELS) {
      const pool = await prisma.question.findMany({
        where: {
          subjectId: subject.id,
          level,
          status: QuestionStatus.PUBLISHED,
        },
        select: {
          id: true,
          type: true,
          options: true,
        },
      });

      if (pool.length < subject.questionsPerLevel) {
        throw new AppError(
          400,
          'INSUFFICIENT_QUESTIONS',
          `Môn ${subject.name} chưa đủ câu hỏi đã duyệt để tạo đề kiểm tra.`
        );
      }

      const picked = shuffleArray(pool).slice(0, subject.questionsPerLevel);
      drawnQuestions.push(...picked);
    }

    const shuffledQuestions = shuffleArray(drawnQuestions);
    const questionIds = shuffledQuestions.map((q) => q.id);

    const optionOrders: Record<string, string[]> = {};
    for (const q of shuffledQuestions) {
      const opts = parseOptions(q.options);
      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.MULTIPLE_CHOICE) {
        optionOrders[q.id] = shuffleArray(opts.map((o) => o.key));
      } else if (q.type === QuestionType.TRUE_FALSE) {
        optionOrders[q.id] = ['TRUE', 'FALSE'];
      } else {
        optionOrders[q.id] = [];
      }
    }

    // Đảm bảo người dùng đã chọn môn học này
    await prisma.userSubject.upsert({
      where: { userId_subjectId: { userId, subjectId: subject.id } },
      create: { userId, subjectId: subject.id },
      update: {},
    });

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + subject.durationMinutes * 60 * 1000);

    const created = await prisma.testAttempt.create({
      data: {
        userId,
        subjectId: subject.id,
        questionIds: questionIds as Prisma.InputJsonValue,
        optionOrders: optionOrders as Prisma.InputJsonValue,
        answers: {},
        flaggedIds: [],
        startedAt,
        expiresAt,
        status: AttemptStatus.IN_PROGRESS,
      },
    });

    return buildInProgressAttemptResponse(created.id);
  })();

  startTestLocks.set(lockKey, run);
  try {
    return await run;
  } finally {
    startTestLocks.delete(lockKey);
  }
}

export async function saveAttemptAnswers(
  userId: string,
  attemptId: string,
  input: SaveAnswersInput
) {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.testAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt) {
      throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Không tìm thấy bài kiểm tra.');
    }
    if (attempt.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền chỉnh sửa bài kiểm tra này.');
    }
    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new AppError(400, 'ALREADY_SUBMITTED', 'Bài kiểm tra này đã được nộp trước đó.');
    }
    if (Date.now() > attempt.expiresAt.getTime() + GRACE_MS) {
      throw new AppError(400, 'TIME_EXPIRED', 'Đã quá thời gian làm bài.');
    }

    const questionIds = new Set(parseStringArray(attempt.questionIds));
    const currentAnswers = parseRecord(attempt.answers);
    let nextFlaggedIds = parseStringArray(attempt.flaggedIds);

    if (input.questionId) {
      if (!questionIds.has(input.questionId)) {
        throw new AppError(400, 'INVALID_QUESTION', 'Câu hỏi không thuộc bài kiểm tra này.');
      }
      if (input.answer === null || input.answer === undefined || input.answer === '') {
        delete currentAnswers[input.questionId];
      } else {
        currentAnswers[input.questionId] = input.answer;
      }
    }

    if (input.flaggedIds !== undefined) {
      nextFlaggedIds = input.flaggedIds.filter((id) => questionIds.has(id));
    }

    await tx.testAttempt.update({
      where: { id: attempt.id },
      data: {
        answers: currentAnswers as Prisma.InputJsonValue,
        flaggedIds: nextFlaggedIds as Prisma.InputJsonValue,
      },
    });

    return {
      savedAt: new Date().toISOString(),
      serverNow: new Date().toISOString(),
    };
  });
}

export async function submitTestAttempt(
  userId: string,
  attemptId: string,
  input: SubmitAttemptInput
) {
  const attempt = await prisma.testAttempt.findUnique({ where: { id: attemptId } });
  if (!attempt) {
    throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Không tìm thấy bài kiểm tra.');
  }
  if (attempt.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền nộp bài kiểm tra này.');
  }

  if (attempt.status === AttemptStatus.SUBMITTED) {
    const result = await buildSubmittedAttemptResponse(attempt.id);
    return { attempt: result, lateRejected: false };
  }

  const now = new Date();
  const isLateRejected = now.getTime() > attempt.expiresAt.getTime() + GRACE_MS;
  const savedAnswers = parseRecord(attempt.answers);

  // Nếu nộp quá hạn > 30 giây: từ chối dữ liệu gửi lên mới và chấm theo các đáp án đã lưu trước đó
  let answersToGrade = savedAnswers;
  if (!isLateRejected && input.answers) {
    const validIds = new Set(parseStringArray(attempt.questionIds));
    const merged = { ...savedAnswers };
    for (const [qId, val] of Object.entries(input.answers)) {
      if (validIds.has(qId)) {
        if (val === null || val === undefined || val === '') {
          delete merged[qId];
        } else {
          merged[qId] = val;
        }
      }
    }
    answersToGrade = merged;
  }

  await gradeAndFinalizeAttempt(
    attempt.id,
    answersToGrade,
    isLateRejected ? attempt.expiresAt : now
  );

  const result = await buildSubmittedAttemptResponse(attempt.id);
  return {
    attempt: result,
    lateRejected: isLateRejected,
    ...(isLateRejected
      ? {
          message:
            'Bài nộp sau hạn quá 30 giây đã bị từ chối cập nhật và được chấm theo các đáp án đã lưu trước đó.',
        }
      : {}),
  };
}

export async function getAttemptDetails(userId: string, userRole: Role, attemptId: string) {
  const attempt = await prisma.testAttempt.findUnique({ where: { id: attemptId } });
  if (!attempt) {
    throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'Không tìm thấy bài kiểm tra.');
  }
  if (attempt.userId !== userId && userRole !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền xem bài kiểm tra này.');
  }

  if (attempt.status === AttemptStatus.IN_PROGRESS && Date.now() > attempt.expiresAt.getTime()) {
    await gradeAndFinalizeAttempt(attempt.id, parseRecord(attempt.answers), attempt.expiresAt);
    return buildSubmittedAttemptResponse(attempt.id);
  }

  if (attempt.status === AttemptStatus.IN_PROGRESS) {
    return buildInProgressAttemptResponse(attempt.id);
  }

  return buildSubmittedAttemptResponse(attempt.id);
}
