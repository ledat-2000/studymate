import { create } from 'zustand';
import toast from 'react-hot-toast';
import { connectSocket, disconnectSocket, getSocket } from '../socket/socketClient';
import { useAuthStore } from './useAuthStore';
import { AudienceType, QuestionLevelType } from '../utils/format';

export type PresenceStatus = 'OFFLINE' | 'IDLE' | 'SEARCHING' | 'MATCHED' | 'IN_ROOM';
export type RoomModeType = 'ONE_ON_ONE' | 'GROUP';

export interface ActiveSearchState {
  subject: {
    id: string;
    code: string;
    name: string;
  };
  mode: RoomModeType;
  score: number;
  level: QuestionLevelType;
  startedAt: number;
  waitedSeconds: number;
  searchingCount: number;
}

export interface MatchedMember {
  id: string;
  fullName: string;
  username: string;
  school: string | null;
  audience: AudienceType;
  avatarUrl: string | null;
  scoreAtMatch: number;
  levelAtMatch: QuestionLevelType;
}

export interface MatchFoundState {
  roomId: string;
  roomCode: string;
  mode: RoomModeType;
  subject: {
    id: string;
    code: string;
    name: string;
  };
  members: MatchedMember[];
}

interface MatchStore {
  connected: boolean;
  presenceStatus: PresenceStatus;
  activeRoomId: string | null;
  activeSearch: ActiveSearchState | null;
  matchFound: MatchFoundState | null;
  listenersBound: boolean;
  initSocket: () => void;
  teardownSocket: () => void;
  startSearch: (subjectId: string, mode: RoomModeType) => void;
  cancelSearch: () => void;
  clearMatchFound: () => void;
}

export const useMatchStore = create<MatchStore>((set, get) => ({
  connected: false,
  presenceStatus: 'OFFLINE',
  activeRoomId: null,
  activeSearch: null,
  matchFound: null,
  listenersBound: false,

  initSocket: () => {
    const socket = connectSocket();
    if (get().listenersBound) return;

    socket.on('connect', () => {
      set({ connected: true });
    });

    socket.on('disconnect', () => {
      set({ connected: false });
    });

    socket.on(
      'presence:status',
      (payload: { status: PresenceStatus; activeRoomId: string | null }) => {
        set((state) => ({
          presenceStatus: payload.status,
          activeRoomId: payload.activeRoomId,
          activeSearch: payload.status === 'SEARCHING' ? state.activeSearch : null,
        }));
      }
    );

    socket.on('match:searching', (payload: ActiveSearchState) => {
      set({
        presenceStatus: 'SEARCHING',
        activeSearch: payload,
      });
    });

    socket.on('match:found', (payload: MatchFoundState) => {
      set({
        presenceStatus: 'MATCHED',
        activeRoomId: payload.roomId,
        activeSearch: null,
        matchFound: payload,
      });
    });

    socket.on('match:cancelled', () => {
      set({
        presenceStatus: 'IDLE',
        activeSearch: null,
      });
    });

    socket.on('match:error', (payload: { message: string }) => {
      toast.error(payload.message || 'Không thể tìm bạn học.');
    });

    socket.on('auth:locked', (payload: { message?: string }) => {
      toast.error(payload.message || 'Tài khoản của bạn đã bị khóa.');
      set({
        presenceStatus: 'OFFLINE',
        activeRoomId: null,
        activeSearch: null,
        matchFound: null,
      });
      void useAuthStore.getState().logout();
    });

    set({ listenersBound: true });
  },

  teardownSocket: () => {
    const socket = getSocket();
    socket.removeAllListeners();
    disconnectSocket();
    set({
      connected: false,
      presenceStatus: 'OFFLINE',
      activeRoomId: null,
      activeSearch: null,
      matchFound: null,
      listenersBound: false,
    });
  },

  startSearch: (subjectId, mode) => {
    const socket = connectSocket();
    socket.emit('match:start', { subjectId, mode });
  },

  cancelSearch: () => {
    const socket = getSocket();
    socket.emit('match:cancel');
    set({ activeSearch: null });
  },

  clearMatchFound: () => set({ matchFound: null }),
}));
