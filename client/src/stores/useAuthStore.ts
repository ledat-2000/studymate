import { create } from 'zustand';
import { api } from '../api/client';
import { AudienceType, RoleType } from '../utils/format';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  username: string;
  school: string | null;
  audience: AudienceType;
  avatarUrl: string | null;
  role: RoleType;
  isLocked: boolean;
  createdAt: string;
}

interface AuthState {
  user: UserProfile | null;
  initialized: boolean;
  loading: boolean;
  fetchMe: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initialized: false,
  loading: false,
  fetchMe: async () => {
    set({ loading: true });
    try {
      const res = await api.get<{ user: UserProfile }>('/auth/me');
      set({ user: res.data.user, initialized: true, loading: false });
    } catch {
      set({ user: null, initialized: true, loading: false });
    }
  },
  setUser: (user) => set({ user, initialized: true }),
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      set({ user: null });
    }
  },
}));
