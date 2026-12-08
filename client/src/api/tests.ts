import { api } from './client';
import { QuestionLevelType, QuestionTypeEnum } from '../utils/format';

export interface TestOption {
  key: string;
  text: string;
}

export interface InProgressQuestion {
  id: string;
  level: QuestionLevelType;
  type: QuestionTypeEnum;
  content: string;
  imageUrl: string | null;
  topic: string | null;
  options: TestOption[];
}

export interface InProgressAttempt {
  id: string;
  status: 'IN_PROGRESS';
  subject: {
    id: string;
    code: string;
    name: string;
    durationMinutes: number;
    questionsPerLevel: number;
  };
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  answers: Record<string, unknown>;
  flaggedIds: string[];
  questions: InProgressQuestion[];
}

export interface ReviewQuestion extends InProgressQuestion {
  userAnswer: unknown;
  correctAnswer: unknown;
  tolerance: number | null;
  explanation: string | null;
  isBlank: boolean;
  isCorrect: boolean;
  isFlagged: boolean;
}

export interface SubmittedAttempt {
  id: string;
  status: 'SUBMITTED';
  subject: {
    id: string;
    code: string;
    name: string;
    durationMinutes: number;
    retakeCooldownMinutes: number;
  };
  startedAt: string;
  expiresAt: string;
  submittedAt: string;
  cooldownEndsAt: string | null;
  score: number;
  level: QuestionLevelType;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  completionRate: number;
  totalQuestions: number;
  levelStats: Record<QuestionLevelType, { total: number; correct: number }>;
  questions: ReviewQuestion[];
}

export async function startTestApi(subjectCode: string) {
  const res = await api.post<{ attempt: InProgressAttempt }>(`/tests/${subjectCode}/start`);
  return res.data.attempt;
}

export async function saveAnswerApi(
  attemptId: string,
  payload: { questionId?: string; answer?: unknown; flaggedIds?: string[] }
) {
  const res = await api.patch<{ savedAt: string; serverNow: string }>(
    `/attempts/${attemptId}/answers`,
    payload
  );
  return res.data;
}

export async function submitAttemptApi(
  attemptId: string,
  answers?: Record<string, unknown>
) {
  const res = await api.post<{
    attempt: SubmittedAttempt;
    lateRejected: boolean;
    message?: string;
  }>(`/attempts/${attemptId}/submit`, answers ? { answers } : {});
  return res.data;
}

export async function getAttemptApi(attemptId: string) {
  const res = await api.get<{ attempt: InProgressAttempt | SubmittedAttempt }>(
    `/attempts/${attemptId}`
  );
  return res.data.attempt;
}
