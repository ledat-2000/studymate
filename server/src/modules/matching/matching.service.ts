import crypto from 'node:crypto';
import { Audience, QuestionLevel, RoomMode, RoomStatus } from '@prisma/client';
import { Server } from 'socket.io';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { shuffleArray } from '../../utils/normalize.js';
import { getBlockedPairSet } from '../safety/safety.service.js';
import { MatchStartInput } from './matching.schema.js';
import {
  getUserStatus,
  isUserOnline,
  scheduleMatchedTimeout,
  transitionUserStatus,
} from './presence.service.js';

export interface QueueEntry {
  userId: string;
  fullName: string;
  username: string;
  school: string | null;
  audience: Audience;
  avatarUrl: string | null;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  mode: RoomMode;
  score: number;
  level: QuestionLevel;
  joinedAt: number;
}

export interface MatchFoundPayload {
  roomId: string;
  roomCode: string;
  mode: RoomMode;
  subject: {
    id: string;
    code: string;
    name: string;
  };
  members: Array<{
    id: string;
    fullName: string;
    username: string;
    school: string | null;
    audience: Audience;
    avatarUrl: string | null;
    scoreAtMatch: number;
    levelAtMatch: QuestionLevel;
  }>;
}

// Hàng đợi ghép bạn học trong bộ nhớ, phân tách theo (subjectId, mode)
const queues = new Map<string, QueueEntry[]>();
const userQueueKey = new Map<string, string>();
const pendingMatches = new Map<string, MatchFoundPayload>();

let ioRef: Server | null = null;
let groupScanTimer: NodeJS.Timeout | null = null;

// Khóa tuần tự (mutex) trong tiến trình để tránh điều kiện tranh chấp khi nhiều người tìm cùng lúc
let lockTail: Promise<void> = Promise.resolve();

function runWithQueueLock<T>(task: () => Promise<T>): Promise<T> {
  const result = lockTail.then(task, task);
  lockTail = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

function makeQueueKey(subjectId: string, mode: RoomMode): string {
  return `${subjectId}:${mode}`;
}

function isAudienceCompatible(a: Audience, b: Audience): boolean {
  // An toàn cho học sinh: Học sinh THPT chỉ ghép với Học sinh THPT (Mục VIII.3)
  const aIsHs = a === Audience.HIGH_SCHOOL;
  const bIsHs = b === Audience.HIGH_SCHOOL;
  return aIsHs === bIsHs;
}

function isPairCompatible(a: QueueEntry, b: QueueEntry, blockedPairs: Set<string>): boolean {
  if (a.userId === b.userId) return false;
  if (getUserStatus(a.userId) !== 'SEARCHING' || getUserStatus(b.userId) !== 'SEARCHING') {
    return false;
  }
  if (!isAudienceCompatible(a.audience, b.audience)) return false;
  if (blockedPairs.has(`${a.userId}:${b.userId}`)) return false;
  // Chênh lệch tối đa 10 điểm (bao gồm đúng 10 điểm)
  if (Math.abs(a.score - b.score) > 10 + 1e-9) return false;
  return true;
}

function isGroupCompatible(entries: QueueEntry[], blockedPairs: Set<string>): boolean {
  if (entries.length < 2) return false;
  let minScore = Infinity;
  let maxScore = -Infinity;

  for (let i = 0; i < entries.length; i += 1) {
    const cur = entries[i];
    if (getUserStatus(cur.userId) !== 'SEARCHING') return false;
    minScore = Math.min(minScore, cur.score);
    maxScore = Math.max(maxScore, cur.score);

    for (let j = i + 1; j < entries.length; j += 1) {
      const other = entries[j];
      if (!isAudienceCompatible(cur.audience, other.audience)) return false;
      if (blockedPairs.has(`${cur.userId}:${other.userId}`)) return false;
    }
  }

  return maxScore - minScore <= 10 + 1e-9;
}

function countSearchingForSubject(subjectId: string): number {
  let total = 0;
  for (const mode of [RoomMode.ONE_ON_ONE, RoomMode.GROUP]) {
    const list = queues.get(makeQueueKey(subjectId, mode));
    if (list) total += list.length;
  }
  return total;
}

function emitSearchingStatusForSubject(subjectId: string): void {
  if (!ioRef) return;
  const searchingCount = countSearchingForSubject(subjectId);
  const now = Date.now();

  for (const mode of [RoomMode.ONE_ON_ONE, RoomMode.GROUP]) {
    const list = queues.get(makeQueueKey(subjectId, mode)) ?? [];
    for (const entry of list) {
      ioRef.to(`user:${entry.userId}`).emit('match:searching', {
        subject: {
          id: entry.subjectId,
          code: entry.subjectCode,
          name: entry.subjectName,
        },
        mode: entry.mode,
        score: entry.score,
        level: entry.level,
        startedAt: entry.joinedAt,
        waitedSeconds: Math.max(0, Math.floor((now - entry.joinedAt) / 1000)),
        searchingCount,
      });
    }
  }
}

export function getActiveSearchInfo(userId: string) {
  const key = userQueueKey.get(userId);
  if (!key) return null;
  const list = queues.get(key);
  const entry = list?.find((item) => item.userId === userId);
  if (!entry) return null;

  return {
    subject: {
      id: entry.subjectId,
      code: entry.subjectCode,
      name: entry.subjectName,
    },
    mode: entry.mode,
    score: entry.score,
    level: entry.level,
    startedAt: entry.joinedAt,
    waitedSeconds: Math.max(0, Math.floor((Date.now() - entry.joinedAt) / 1000)),
    searchingCount: countSearchingForSubject(entry.subjectId),
  };
}

export function getPendingMatchForUser(userId: string): MatchFoundPayload | null {
  return pendingMatches.get(userId) ?? null;
}

export function clearPendingMatchForUser(userId: string): void {
  pendingMatches.delete(userId);
}

function removeFromQueue(userId: string): QueueEntry | null {
  const key = userQueueKey.get(userId);
  if (!key) return null;
  userQueueKey.delete(userId);

  const list = queues.get(key);
  if (!list) return null;

  const idx = list.findIndex((item) => item.userId === userId);
  if (idx === -1) return null;

  const [removed] = list.splice(idx, 1);
  if (list.length === 0) {
    queues.delete(key);
  }
  return removed;
}

async function generateUniqueRoomCode(): Promise<string> {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    const exists = await prisma.room.findUnique({ where: { code }, select: { id: true } });
    if (!exists) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

async function createMatchedRoom(entries: QueueEntry[]): Promise<void> {
  if (entries.length < 2) return;
  const lead = entries[0];

  // Xóa toàn bộ thành viên đã ghép khỏi hàng đợi trước khi ghi DB để không thể ghép trùng
  for (const item of entries) {
    removeFromQueue(item.userId);
  }

  try {
    const roomCode = await generateUniqueRoomCode();
    const room = await prisma.$transaction(async (tx) => {
      return tx.room.create({
        data: {
          code: roomCode,
          subjectId: lead.subjectId,
          mode: lead.mode,
          status: RoomStatus.ACTIVE,
          boardScene: [],
          members: {
            create: entries.map((m) => ({
              userId: m.userId,
              scoreAtMatch: m.score,
              levelAtMatch: m.level,
            })),
          },
        },
      });
    });

    const payload: MatchFoundPayload = {
      roomId: room.id,
      roomCode: room.code,
      mode: room.mode,
      subject: {
        id: lead.subjectId,
        code: lead.subjectCode,
        name: lead.subjectName,
      },
      // Tuyệt đối không gửi email của thành viên cho người khác (Mục VIII.6 & XII.1)
      members: entries.map((m) => ({
        id: m.userId,
        fullName: m.fullName,
        username: m.username,
        school: m.school,
        audience: m.audience,
        avatarUrl: m.avatarUrl,
        scoreAtMatch: m.score,
        levelAtMatch: m.level,
      })),
    };

    for (const m of entries) {
      pendingMatches.set(m.userId, payload);
      transitionUserStatus(m.userId, 'MATCHED', room.id);
      scheduleMatchedTimeout(m.userId, room.id);
      ioRef?.to(`user:${m.userId}`).emit('match:found', payload);
    }

    emitSearchingStatusForSubject(lead.subjectId);
  } catch (err) {
    // Khôi phục hàng đợi nếu thao tác DB gặp lỗi
    for (const item of entries) {
      const key = makeQueueKey(item.subjectId, item.mode);
      const list = queues.get(key) ?? [];
      list.push(item);
      queues.set(key, list);
      userQueueKey.set(item.userId, key);
    }
    throw err;
  }
}

async function tryMatchEntry(entry: QueueEntry): Promise<boolean> {
  const key = makeQueueKey(entry.subjectId, entry.mode);
  const list = queues.get(key);
  if (!list || list.length < 2) return false;

  const blockedPairs = await getBlockedPairSet(list.map((e) => e.userId));

  if (entry.mode === RoomMode.ONE_ON_ONE) {
    const candidates = list.filter((other) => isPairCompatible(entry, other, blockedPairs));
    if (candidates.length === 0) return false;

    const chosen = shuffleArray(candidates)[0];
    await createMatchedRoom([entry, chosen]);
    return true;
  }

  // Hình thức nhóm: ưu tiên ghép đủ 3 người thỏa mãn toàn bộ điều kiện
  const others = list.filter((other) => other.userId !== entry.userId);
  const validTriplets: Array<[QueueEntry, QueueEntry, QueueEntry]> = [];

  for (let i = 0; i < others.length; i += 1) {
    for (let j = i + 1; j < others.length; j += 1) {
      const triplet: [QueueEntry, QueueEntry, QueueEntry] = [entry, others[i], others[j]];
      if (isGroupCompatible(triplet, blockedPairs)) {
        validTriplets.push(triplet);
      }
    }
  }

  if (validTriplets.length > 0) {
    const chosenTriplet = shuffleArray(validTriplets)[0];
    await createMatchedRoom(chosenTriplet);
    return true;
  }

  // Nếu chưa đủ 3 nhưng có người phù hợp đã chờ >= GROUP_WAIT_SECONDS -> ghép phòng 2 người
  const waitLimitMs = env.GROUP_WAIT_SECONDS * 1000;
  const now = Date.now();
  const veteranCandidates = others.filter(
    (other) => now - other.joinedAt >= waitLimitMs && isPairCompatible(entry, other, blockedPairs)
  );

  if (veteranCandidates.length > 0) {
    const chosen = shuffleArray(veteranCandidates)[0];
    await createMatchedRoom([entry, chosen]);
    return true;
  }

  return false;
}

async function scanGroupQueues(): Promise<void> {
  await runWithQueueLock(async () => {
    const now = Date.now();
    const waitLimitMs = env.GROUP_WAIT_SECONDS * 1000;
    const touchedSubjects = new Set<string>();

    for (const [key, list] of queues.entries()) {
      if (!key.endsWith(`:${RoomMode.GROUP}`)) {
        if (list.length > 0) touchedSubjects.add(list[0].subjectId);
        continue;
      }

      if (list.length > 0) touchedSubjects.add(list[0].subjectId);
      if (list.length < 2) continue;

      const blockedPairs = await getBlockedPairSet(list.map((e) => e.userId));

      // Kiểm tra lại khả năng ghép 3 người trước
      let matched = true;
      while (matched && (queues.get(key)?.length ?? 0) >= 3) {
        matched = false;
        const currentList = queues.get(key) ?? [];
        const triplets: Array<[QueueEntry, QueueEntry, QueueEntry]> = [];
        for (let i = 0; i < currentList.length; i += 1) {
          for (let j = i + 1; j < currentList.length; j += 1) {
            for (let k = j + 1; k < currentList.length; k += 1) {
              const t: [QueueEntry, QueueEntry, QueueEntry] = [
                currentList[i],
                currentList[j],
                currentList[k],
              ];
              if (isGroupCompatible(t, blockedPairs)) triplets.push(t);
            }
          }
        }
        if (triplets.length > 0) {
          await createMatchedRoom(shuffleArray(triplets)[0]);
          matched = true;
        }
      }

      // Kiểm tra người đã chờ >= GROUP_WAIT_SECONDS để ghép phòng 2 người
      let pairMatched = true;
      while (pairMatched && (queues.get(key)?.length ?? 0) >= 2) {
        pairMatched = false;
        const currentList = queues.get(key) ?? [];
        const veteran = currentList.find((item) => now - item.joinedAt >= waitLimitMs);
        if (!veteran) break;

        const partners = currentList.filter((other) =>
          isPairCompatible(veteran, other, blockedPairs)
        );
        if (partners.length > 0) {
          const chosen = shuffleArray(partners)[0];
          await createMatchedRoom([veteran, chosen]);
          pairMatched = true;
        } else {
          // Thử các người chờ lâu khác nếu veteran đầu chưa có cặp tương thích
          for (const candidate of currentList) {
            if (candidate.userId === veteran.userId) continue;
            if (now - candidate.joinedAt < waitLimitMs) continue;
            const cPartners = currentList.filter((other) =>
              isPairCompatible(candidate, other, blockedPairs)
            );
            if (cPartners.length > 0) {
              await createMatchedRoom([candidate, shuffleArray(cPartners)[0]]);
              pairMatched = true;
              break;
            }
          }
        }
      }
    }

    for (const subjectId of touchedSubjects) {
      emitSearchingStatusForSubject(subjectId);
    }
  });
}

export function initMatchingEngine(io: Server): void {
  ioRef = io;
  if (!groupScanTimer) {
    // Vòng quét định kỳ mỗi 5 giây (Mục VIII.4)
    groupScanTimer = setInterval(() => {
      void scanGroupQueues();
    }, 5000);
  }
}

export async function startSearching(userId: string, input: MatchStartInput): Promise<void> {
  await runWithQueueLock(async () => {
    const currentStatus = getUserStatus(userId);
    if (currentStatus === 'SEARCHING') {
      throw new Error('Bạn đang trong hàng đợi tìm bạn học.');
    }
    if (currentStatus === 'MATCHED' || currentStatus === 'IN_ROOM') {
      throw new Error('Bạn đang ở trong phòng học, không thể bắt đầu tìm kiếm mới.');
    }
    if (currentStatus !== 'IDLE') {
      throw new Error('Trạng thái kết nối hiện chưa sẵn sàng để tìm bạn học.');
    }

    const [user, activeMembership, subject, userSubject, latestAttempt] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.roomMember.findFirst({
        where: {
          userId,
          leftAt: null,
          room: { status: RoomStatus.ACTIVE },
        },
        select: { roomId: true },
      }),
      prisma.subject.findUnique({ where: { id: input.subjectId } }),
      prisma.userSubject.findUnique({
        where: { userId_subjectId: { userId, subjectId: input.subjectId } },
      }),
      prisma.testAttempt.findFirst({
        where: {
          userId,
          subjectId: input.subjectId,
          status: 'SUBMITTED',
          score: { not: null },
          level: { not: null },
        },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    if (!user || user.isLocked) {
      throw new Error('Tài khoản không hợp lệ hoặc đã bị khóa.');
    }
    if (activeMembership) {
      transitionUserStatus(userId, 'IN_ROOM', activeMembership.roomId);
      throw new Error('Bạn đang ở trong một phòng học khác.');
    }
    if (!subject || !subject.isActive) {
      throw new Error('Môn học không tồn tại hoặc đang tạm khóa.');
    }
    if (!userSubject) {
      throw new Error('Bạn cần chọn môn học này trước khi tìm bạn học.');
    }
    if (!latestAttempt || latestAttempt.score === null || latestAttempt.level === null) {
      throw new Error('Bạn cần hoàn thành bài kiểm tra đầu vào của môn này trước.');
    }

    // Kiểm tra lại trạng thái sau khi await DB
    if (getUserStatus(userId) !== 'IDLE') {
      throw new Error('Không thể bắt đầu tìm kiếm ở trạng thái hiện tại.');
    }

    const entry: QueueEntry = {
      userId: user.id,
      fullName: user.fullName,
      username: user.username,
      school: user.school,
      audience: user.audience,
      avatarUrl: user.avatarUrl,
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      mode: input.mode,
      score: latestAttempt.score,
      level: latestAttempt.level,
      joinedAt: Date.now(),
    };

    const key = makeQueueKey(subject.id, input.mode);
    const list = queues.get(key) ?? [];
    list.push(entry);
    queues.set(key, list);
    userQueueKey.set(userId, key);

    transitionUserStatus(userId, 'SEARCHING');

    const didMatch = await tryMatchEntry(entry);
    if (!didMatch) {
      emitSearchingStatusForSubject(subject.id);
    }
  });
}

export async function cancelSearching(userId: string): Promise<void> {
  await runWithQueueLock(async () => {
    const removed = removeFromQueue(userId);
    if (getUserStatus(userId) === 'SEARCHING') {
      transitionUserStatus(userId, 'IDLE');
    }
    ioRef?.to(`user:${userId}`).emit('match:cancelled', {
      message: 'Đã hủy tìm kiếm bạn học.',
    });
    if (removed) {
      emitSearchingStatusForSubject(removed.subjectId);
    }
  });
}

export async function evictDisconnectedSearcher(userId: string): Promise<void> {
  await runWithQueueLock(async () => {
    // Nếu người dùng vừa kết nối lại đúng thời điểm khóa được mở thì giữ nguyên vị trí trong hàng đợi
    if (isUserOnline(userId)) return;
    const removed = removeFromQueue(userId);
    if (getUserStatus(userId) === 'SEARCHING') {
      transitionUserStatus(userId, 'OFFLINE');
    }
    if (removed) {
      emitSearchingStatusForSubject(removed.subjectId);
    }
  });
}

export async function removeUserFromQueueIfSearching(userId: string): Promise<void> {
  await runWithQueueLock(async () => {
    const removed = removeFromQueue(userId);
    if (removed) {
      emitSearchingStatusForSubject(removed.subjectId);
    }
  });
}

export function getSearchingStatsBySubject(): Array<{
  subjectId: string;
  code: string;
  name: string;
  count: number;
}> {
  const map = new Map<string, { subjectId: string; code: string; name: string; count: number }>();
  for (const list of queues.values()) {
    for (const entry of list) {
      if (getUserStatus(entry.userId) !== 'SEARCHING') continue;
      const prev = map.get(entry.subjectId);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(entry.subjectId, {
          subjectId: entry.subjectId,
          code: entry.subjectCode,
          name: entry.subjectName,
          count: 1,
        });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}
