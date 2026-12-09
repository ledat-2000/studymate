import { api } from './client';
import { UserProfile } from '../stores/useAuthStore';
import { AudienceType, QuestionLevelType } from '../utils/format';
import { StudySessionSummary } from './rooms';

export interface RegisterPayload {
  fullName: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  audience: AudienceType;
  school?: string;
  acceptedRules: boolean;
}

export interface LoginPayload {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}

export interface AttemptHistoryRow {
  id: string;
  score: number;
  level: QuestionLevelType;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  completionRate: number;
  startedAt: string;
  submittedAt: string;
  subject: {
    id: string;
    code: string;
    name: string;
    category: string;
    icon: string;
  };
}

export interface FullProfilePayload {
  user: UserProfile;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    category: string;
    group: string;
    attemptCount: number;
    latestScore: number | null;
    latestLevel: QuestionLevelType | null;
    latestSubmittedAt: string | null;
    cooldownEndsAt: string | null;
  }>;
  attempts: AttemptHistoryRow[];
  sessions: StudySessionSummary[];
  blockedUsers: Array<{
    id: string;
    fullName: string;
    username: string;
    avatarUrl: string | null;
    blockedAt: string;
  }>;
  stats: {
    totalSessions: number;
    totalStudySeconds: number;
    totalAttempts: number;
  };
}

export interface PublicUserProfilePayload {
  id: string;
  fullName: string;
  username: string;
  school: string | null;
  audience: AudienceType;
  avatarUrl: string | null;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    score: number | null;
    level: QuestionLevelType | null;
  }>;
}

export async function registerApi(payload: RegisterPayload) {
  const res = await api.post<{ user: UserProfile }>('/auth/register', payload);
  return res.data.user;
}

export async function loginApi(payload: LoginPayload) {
  const res = await api.post<{ user: UserProfile }>('/auth/login', payload);
  return res.data.user;
}

export async function forgotPasswordApi(email: string) {
  const res = await api.post<{ message: string }>('/auth/forgot-password', { email });
  return res.data;
}

export async function resetPasswordApi(payload: {
  token: string;
  password: string;
  confirmPassword: string;
}) {
  const res = await api.post<{ message: string }>('/auth/reset-password', payload);
  return res.data;
}

export async function changePasswordApi(payload: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  const res = await api.post<{ message: string }>('/users/me/change-password', payload);
  return res.data;
}

export async function getMyAttemptsApi(subjectCode?: string) {
  const res = await api.get<{ attempts: AttemptHistoryRow[] }>('/users/me/attempts', {
    params: subjectCode ? { subject: subjectCode } : undefined,
  });
  return res.data.attempts;
}

export async function getMyFullProfileApi() {
  const res = await api.get<FullProfilePayload>('/users/me/profile');
  return res.data;
}

export async function updateMyProfileApi(payload: {
  fullName?: string;
  audience?: AudienceType;
  school?: string | null;
}) {
  const res = await api.patch<{ user: UserProfile }>('/users/me', payload);
  return res.data.user;
}

export async function uploadMyAvatarApi(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post<{ user: UserProfile }>('/users/me/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.user;
}

export async function getPublicProfileApi(userId: string) {
  const res = await api.get<{ profile: PublicUserProfilePayload }>(`/users/${userId}/public`);
  return res.data.profile;
}

export async function unblockUserApi(userId: string) {
  const res = await api.delete<{ message: string }>(`/blocks/${userId}`);
  return res.data;
}
