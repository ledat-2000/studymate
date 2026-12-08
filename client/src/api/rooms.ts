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
  myMembership: {
    leftAt: string | null;
    scoreAtMatch: number;
    levelAtMatch: QuestionLevelType;
  } | null;
  members: RoomMemberState[];
}

export async function getRoomApi(roomId: string) {
  const res = await api.get<{ room: RoomStatePayload }>(`/rooms/${roomId}`);
  return res.data.room;
}
