import { api } from './client';
import { UserProfile } from '../stores/useAuthStore';
import { AudienceType } from '../utils/format';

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
  const res = await api.get<{
    attempts: Array<{
      id: string;
      score: number;
      level: 'BASIC' | 'INTERMEDIATE' | 'GOOD' | 'ADVANCED';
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
    }>;
  }>('/users/me/attempts', { params: subjectCode ? { subject: subjectCode } : undefined });
  return res.data.attempts;
}
