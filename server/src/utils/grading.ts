import { QuestionLevel, QuestionType } from '@prisma/client';

export interface QuestionOption {
  key: string;
  text: string;
}

export const LEVEL_WEIGHTS: Record<QuestionLevel, number> = {
  BASIC: 1,
  INTERMEDIATE: 2,
  GOOD: 3,
  ADVANCED: 4,
};

export const LEVEL_LABELS_VI: Record<QuestionLevel, string> = {
  BASIC: 'Cơ bản',
  INTERMEDIATE: 'Trung bình',
  GOOD: 'Khá',
  ADVANCED: 'Nâng cao',
};

/**
 * Xếp loại trình độ dựa trên điểm thang 100 (Mục VII.4).
 */
export function classifySkillLevel(score: number): QuestionLevel {
  if (score < 50) return QuestionLevel.BASIC;
  if (score < 70) return QuestionLevel.INTERMEDIATE;
  if (score < 85) return QuestionLevel.GOOD;
  return QuestionLevel.ADVANCED;
}

/**
 * Kiểm tra xem người dùng đã bỏ trống câu trả lời hay chưa.
 */
export function isAnswerBlank(answer: unknown): boolean {
  if (answer === null || answer === undefined) return true;
  if (typeof answer === 'string') return answer.trim() === '';
  if (Array.isArray(answer)) return answer.length === 0;
  return false;
}

/**
 * Chuẩn hóa số từ chuỗi nhập (hỗ trợ cả dấu phẩy thập phân kiểu Việt Nam và dấu chấm).
 */
export function parseNumericAnswer(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === 'string') {
    const normalized = raw.trim().replace(',', '.');
    if (!normalized) return null;
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

/**
 * Chấm điểm một câu hỏi theo đúng quy tắc từng loại (Mục VII.2).
 */
export function evaluateQuestionAnswer(params: {
  type: QuestionType;
  correctAnswer: unknown;
  userAnswer: unknown;
  tolerance?: number | null;
}): { isBlank: boolean; isCorrect: boolean } {
  const { type, correctAnswer, userAnswer, tolerance } = params;

  if (isAnswerBlank(userAnswer)) {
    return { isBlank: true, isCorrect: false };
  }

  switch (type) {
    case QuestionType.SINGLE_CHOICE:
    case QuestionType.TRUE_FALSE: {
      const expected = String(correctAnswer).trim().toUpperCase();
      const actual = String(userAnswer).trim().toUpperCase();
      return { isBlank: false, isCorrect: expected === actual };
    }
    case QuestionType.MULTIPLE_CHOICE: {
      if (!Array.isArray(correctAnswer) || !Array.isArray(userAnswer)) {
        return { isBlank: false, isCorrect: false };
      }
      const expectedSet = new Set(correctAnswer.map((v) => String(v).trim().toUpperCase()));
      const actualSet = new Set(userAnswer.map((v) => String(v).trim().toUpperCase()));
      if (expectedSet.size !== actualSet.size) {
        return { isBlank: false, isCorrect: false };
      }
      for (const item of expectedSet) {
        if (!actualSet.has(item)) {
          return { isBlank: false, isCorrect: false };
        }
      }
      return { isBlank: false, isCorrect: true };
    }
    case QuestionType.NUMERIC: {
      const expectedNum = parseNumericAnswer(correctAnswer);
      const actualNum = parseNumericAnswer(userAnswer);
      if (expectedNum === null || actualNum === null) {
        return { isBlank: false, isCorrect: false };
      }
      const allowedTolerance = tolerance !== null && tolerance !== undefined ? Math.abs(tolerance) : 0.01;
      const diff = Math.abs(actualNum - expectedNum);
      // Cộng epsilon nhỏ để tránh sai số dấu phẩy động IEEE-754 khi bằng đúng biên sai số
      return { isBlank: false, isCorrect: diff <= allowedTolerance + 1e-9 };
    }
    default:
      return { isBlank: false, isCorrect: false };
  }
}
