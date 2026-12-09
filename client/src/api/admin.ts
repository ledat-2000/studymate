import { api } from './client';
import {
  AudienceType,
  QuestionLevelType,
  QuestionStatusType,
  QuestionTypeEnum,
  SubjectCategoryType,
} from '../utils/format';
import { ReportReasonType } from './rooms';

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

export interface AdminStatsPayload {
  totalUsers: number;
  lockedUsers: number;
  onlineUsersCount: number;
  searchingCount: number;
  searchingBySubject: Array<{
    subjectId: string;
    code: string;
    name: string;
    count: number;
  }>;
  activeRoomsCount: number;
  testsTodayCount: number;
  openReportsCount: number;
}

export interface AdminUserListItem {
  id: string;
  fullName: string;
  username: string;
  email: string;
  school: string | null;
  audience: AudienceType;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  isLocked: boolean;
  createdAt: string;
  _count: {
    testAttempts: number;
    roomMemberships: number;
    reportsReceived: number;
  };
}

export interface AdminUserDetailPayload {
  id: string;
  fullName: string;
  username: string;
  email: string;
  school: string | null;
  audience: AudienceType;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  isLocked: boolean;
  createdAt: string;
  userSubjects: Array<{
    subject: { id: string; code: string; name: string };
  }>;
  testAttempts: Array<{
    id: string;
    score: number;
    level: QuestionLevelType;
    submittedAt: string;
    subject: { code: string; name: string };
  }>;
  _count: {
    roomMemberships: number;
    reportsReceived: number;
  };
}

export interface AdminReportListItem {
  id: string;
  reason: ReportReasonType;
  detail: string | null;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  reporter: { id: string; fullName: string; username: string };
  reportedUser: { id: string; fullName: string; username: string; isLocked: boolean };
  resolvedBy: { id: string; fullName: string } | null;
  room: {
    id: string;
    code: string;
    subject: { code: string; name: string };
  } | null;
}

export interface AdminReportDetailPayload extends AdminReportListItem {
  reportedUser: {
    id: string;
    fullName: string;
    username: string;
    email: string;
    isLocked: boolean;
  };
  room: {
    id: string;
    code: string;
    subject: { code: string; name: string };
    messages: Array<{
      id: string;
      type: 'USER' | 'SYSTEM';
      content: string;
      createdAt: string;
      user: { id: string; fullName: string; username: string } | null;
    }>;
  } | null;
}

export async function getAdminStatsApi() {
  const res = await api.get<{ stats: AdminStatsPayload }>('/admin/stats');
  return res.data.stats;
}

export async function listAdminUsersApi(params: {
  q?: string;
  isLocked?: 'true' | 'false' | '';
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, string | number> = {};
  if (params.q) cleanParams.q = params.q;
  if (params.isLocked) cleanParams.isLocked = params.isLocked;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const res = await api.get<{
    users: AdminUserListItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>('/admin/users', { params: cleanParams });
  return res.data;
}

export async function getAdminUserDetailApi(id: string) {
  const res = await api.get<{ user: AdminUserDetailPayload }>(`/admin/users/${id}`);
  return res.data.user;
}

export async function toggleAdminUserLockApi(id: string, isLocked: boolean) {
  const res = await api.patch<{
    user: { id: string; isLocked: boolean };
    message: string;
  }>(`/admin/users/${id}/lock`, { isLocked });
  return res.data;
}

export async function listAdminReportsApi(params: {
  status?: 'OPEN' | 'RESOLVED' | '';
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, string | number> = {};
  if (params.status) cleanParams.status = params.status;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const res = await api.get<{
    reports: AdminReportListItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>('/admin/reports', { params: cleanParams });
  return res.data;
}

export async function getAdminReportDetailApi(id: string) {
  const res = await api.get<{ report: AdminReportDetailPayload }>(`/admin/reports/${id}`);
  return res.data.report;
}

export async function resolveAdminReportApi(id: string, lockReportedUser = false) {
  const res = await api.patch<{ message: string }>(`/admin/reports/${id}/resolve`, {
    lockReportedUser,
  });
  return res.data;
}
