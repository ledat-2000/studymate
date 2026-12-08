import { api } from './client';
import {
  QuestionLevelType,
  QuestionStatusType,
  QuestionTypeEnum,
  SubjectCategoryType,
} from '../utils/format';

export interface AdminSubjectItem {
  id: string;
  code: string;
  name: string;
  category: SubjectCategoryType;
  group: string;
  description: string;
  icon: string;
  order: number;
  isActive: boolean;
  questionsPerLevel: number;
  durationMinutes: number;
  retakeCooldownMinutes: number;
  publishedByLevel: Record<QuestionLevelType, number>;
  draftCount: number;
  archivedCount: number;
  isReadyForTest: boolean;
}

export interface AdminQuestionItem {
  id: string;
  subjectId: string;
  level: QuestionLevelType;
  type: QuestionTypeEnum;
  content: string;
  imageUrl: string | null;
  options: Array<{ key: string; text: string }>;
  correctAnswer: unknown;
  tolerance: number | null;
  explanation: string | null;
  topic: string | null;
  status: QuestionStatusType;
  source: string | null;
  createdAt: string;
  updatedAt: string;
  subject: {
    id: string;
    code: string;
    name: string;
  };
  createdBy?: {
    id: string;
    fullName: string;
    username: string;
  };
}

export async function listAdminSubjectsApi() {
  const res = await api.get<{ subjects: AdminSubjectItem[] }>('/admin/subjects');
  return res.data.subjects;
}

export async function createAdminSubjectApi(payload: {
  code: string;
  name: string;
  category: SubjectCategoryType;
  group: string;
  description: string;
  icon?: string;
  order?: number;
  isActive?: boolean;
  questionsPerLevel?: number;
  durationMinutes?: number;
  retakeCooldownMinutes?: number;
}) {
  const res = await api.post<{ subject: AdminSubjectItem }>('/admin/subjects', payload);
  return res.data.subject;
}

export async function updateAdminSubjectApi(id: string, payload: Record<string, unknown>) {
  const res = await api.patch<{ subject: AdminSubjectItem }>(`/admin/subjects/${id}`, payload);
  return res.data.subject;
}

export async function listAdminQuestionsApi(params: {
  subjectId?: string;
  level?: QuestionLevelType | '';
  type?: QuestionTypeEnum | '';
  status?: QuestionStatusType | '';
  q?: string;
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, string | number> = {};
  if (params.subjectId) cleanParams.subjectId = params.subjectId;
  if (params.level) cleanParams.level = params.level;
  if (params.type) cleanParams.type = params.type;
  if (params.status) cleanParams.status = params.status;
  if (params.q) cleanParams.q = params.q;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const res = await api.get<{
    questions: AdminQuestionItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>('/admin/questions', { params: cleanParams });
  return res.data;
}

export async function createAdminQuestionApi(payload: Record<string, unknown>) {
  const res = await api.post<{ question: AdminQuestionItem }>('/admin/questions', payload);
  return res.data.question;
}

export async function updateAdminQuestionApi(id: string, payload: Record<string, unknown>) {
  const res = await api.patch<{ question: AdminQuestionItem }>(`/admin/questions/${id}`, payload);
  return res.data.question;
}

export async function duplicateAdminQuestionApi(id: string) {
  const res = await api.post<{ question: AdminQuestionItem }>(`/admin/questions/${id}/duplicate`);
  return res.data.question;
}

export async function deleteAdminQuestionApi(id: string) {
  const res = await api.delete<{ message: string }>(`/admin/questions/${id}`);
  return res.data;
}

export async function importAdminQuestionsExcelApi(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post<{ importedCount: number; message: string }>(
    '/admin/questions/import',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    }
  );
  return res.data;
}
