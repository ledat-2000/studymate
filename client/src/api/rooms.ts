import { api } from './client';
import { AudienceType, QuestionLevelType } from '../utils/format';

export interface RoomMemberState {
  id: string;
  fullName: string;
  username: string;
  school: string | null;
  audience: AudienceType;
  avatarUrl: string | null;
  scoreAtMatch: number;
  levelAtMatch: QuestionLevelType;
  joinedAt: string;
  leftAt: string | null;
  presence: 'ONLINE' | 'DISCONNECTED' | 'LEFT';
}

export interface RoomChatMessage {
  id: string;
  roomId: string;
  userId: string | null;
  type: 'USER' | 'SYSTEM';
  content: string;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    username: string;
    avatarUrl: string | null;
  } | null;
}

export interface RoomBoardPayload {
  elements: Record<string, unknown>[];
  files: Record<
    string,
    {
      id: string;
      mimeType: string;
      dataURL: string;
      created: number;
    }
  >;
  updatedAt: string | null;
  revision: number;
}

export interface RoomStatePayload {
  id: string;
  code: string;
  name: string;
  mode: 'ONE_ON_ONE' | 'GROUP';
  status: 'ACTIVE' | 'ENDED';
  subject: {
    id: string;
    code: string;
    name: string;
  };
  createdAt: string;
  endedAt: string | null;
  endedBy?: {
    id: string;
    fullName: string;
  } | null;
  myMembership: {
    leftAt: string | null;
    scoreAtMatch: number;
    levelAtMatch: QuestionLevelType;
  } | null;
  members: RoomMemberState[];
  board?: RoomBoardPayload;
  messages?: RoomChatMessage[];
}

export type ReportReasonType =
  | 'INAPPROPRIATE_LANGUAGE'
  | 'HARASSMENT'
  | 'SPAM'
  | 'OFF_TOPIC'
  | 'OTHER';

export const REPORT_REASON_LABELS: Record<ReportReasonType, string> = {
  INAPPROPRIATE_LANGUAGE: 'Ngôn từ không phù hợp',
  HARASSMENT: 'Quấy rối hoặc xúc phạm',
  SPAM: 'Spam hoặc quảng cáo',
  OFF_TOPIC: 'Nội dung không liên quan đến học tập',
  OTHER: 'Lý do khác',
};

export interface StudySessionSummary {
  id: string;
  code: string;
  name: string;
  mode: 'ONE_ON_ONE' | 'GROUP';
  status: 'ACTIVE' | 'ENDED';
  subject: { id: string; code: string; name: string };
  createdAt: string;
  endedAt: string | null;
  durationSeconds: number;
  leftAt: string | null;
  members: {
    id: string;
    fullName: string;
    username: string;
    avatarUrl: string | null;
    scoreAtMatch: number;
    levelAtMatch: QuestionLevelType;
  }[];
}

export async function getRoomApi(roomId: string) {
  const res = await api.get<{ room: RoomStatePayload }>(`/rooms/${roomId}`);
  return res.data.room;
}

export async function getRoomBoardApi(roomId: string) {
  const res = await api.get<{ board: RoomBoardPayload }>(`/rooms/${roomId}/board`);
  return res.data.board;
}

export async function getRoomMessagesApi(roomId: string) {
  const res = await api.get<{ messages: RoomChatMessage[] }>(`/rooms/${roomId}/messages`);
  return res.data.messages;
}

export async function uploadRoomFileApi(roomId: string, file: File) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post<{
    file: {
      fileId: string;
      url: string;
      mimeType: string;
      width: number;
      height: number;
    };
  }>(`/rooms/${roomId}/files`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.file;
}

export async function getMySessionsApi() {
  const res = await api.get<{ sessions: StudySessionSummary[] }>('/users/me/sessions');
  return res.data.sessions;
}

export async function createReportApi(payload: {
  reportedUserId: string;
  roomId?: string;
  reason: ReportReasonType;
  detail?: string;
}) {
  const res = await api.post<{ message: string }>('/reports', payload);
  return res.data;
}

export async function blockUserApi(userId: string) {
  const res = await api.post<{ message: string }>('/blocks', { userId });
  return res.data;
}
