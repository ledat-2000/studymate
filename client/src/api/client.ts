import axios from 'axios';

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getApiErrorMessage(err: unknown, fallback = 'Đã có lỗi xảy ra.'): string {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    return err.response?.data?.error?.message || err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function getApiErrorDetails<T = Record<string, string>>(err: unknown): T | null {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    return (err.response?.data?.error?.details as T) ?? null;
  }
  return null;
}
