import { api } from './client';
import { QuestionLevelType, SubjectCategoryType } from '../utils/format';

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
  category: SubjectCategoryType;
  group: string;
  description: string;
  icon: string;
  order: number;
  questionsPerLevel: number;
  totalQuestions: number;
  durationMinutes: number;
  retakeCooldownMinutes: number;
  isSelected: boolean;
  attemptCount: number;
  inProgressAttemptId: string | null;
  cooldownEndsAt: string | null;
  latestAttempt: {
    id: string;
    score: number;
    level: QuestionLevelType;
    correctCount: number;
    wrongCount: number;
    blankCount: number;
    completionRate: number;
    submittedAt: string;
  } | null;
}

export async function listSubjectsApi(q?: string) {
  const res = await api.get<{ subjects: SubjectItem[] }>('/subjects', {
    params: q ? { q } : undefined,
  });
  return res.data.subjects;
}

export async function selectSubjectApi(subjectId: string) {
  const res = await api.post<{ message: string; subjectId: string }>('/users/me/subjects', {
    subjectId,
  });
  return res.data;
}

export async function unselectSubjectApi(subjectId: string) {
  const res = await api.delete<{ message: string; subjectId: string }>(
    `/users/me/subjects/${subjectId}`
  );
  return res.data;
}
