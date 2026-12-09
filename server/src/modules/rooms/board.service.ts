import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Prisma, RoomStatus } from '@prisma/client';
import sharp from 'sharp';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

export interface StoredBoardElement {
  id: string;
  version: number;
  versionNonce: number;
  isDeleted?: boolean;
  index?: string | null;
  [key: string]: unknown;
}

export interface StoredBinaryFile {
  id: string;
  mimeType: string;
  dataURL: string;
  created: number;
}

export interface BoardSnapshot {
  elements: StoredBoardElement[];
  files: Record<string, StoredBinaryFile>;
}

interface RoomBoardMemory {
  roomId: string;
  elementsMap: Map<string, StoredBoardElement>;
  elementOrder: string[];
  files: Record<string, StoredBinaryFile>;
  dirty: boolean;
  boardUpdatedAt: Date | null;
  revision: number;
}

const roomBoards = new Map<string, RoomBoardMemory>();
const persistLocks = new Map<string, Promise<void>>();
let persistInterval: NodeJS.Timeout | null = null;

function normalizeBoardScene(raw: unknown): BoardSnapshot {
  if (Array.isArray(raw)) {
    return {
      elements: raw.filter(
        (item): item is StoredBoardElement =>
          Boolean(item && typeof item === 'object' && typeof (item as StoredBoardElement).id === 'string')
      ),
      files: {},
    };
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as { elements?: unknown; files?: unknown };
    const elements = Array.isArray(obj.elements)
      ? obj.elements.filter(
          (item): item is StoredBoardElement =>
            Boolean(item && typeof item === 'object' && typeof (item as StoredBoardElement).id === 'string')
        )
      : [];
    const files: Record<string, StoredBinaryFile> = {};
    if (obj.files && typeof obj.files === 'object') {
      for (const [k, v] of Object.entries(obj.files as Record<string, unknown>)) {
        if (
          v &&
          typeof v === 'object' &&
          typeof (v as StoredBinaryFile).id === 'string' &&
          typeof (v as StoredBinaryFile).dataURL === 'string'
        ) {
          files[k] = v as StoredBinaryFile;
        }
      }
    }
    return { elements, files };
  }

  return { elements: [], files: {} };
}

function buildSnapshotFromMemory(mem: RoomBoardMemory): BoardSnapshot {
  const elements: StoredBoardElement[] = [];
  for (const id of mem.elementOrder) {
    const el = mem.elementsMap.get(id);
    if (el) elements.push(el);
  }
  return {
    elements,
    files: { ...mem.files },
  };
}

/**
 * Nạp trạng thái bảng trắng từ bộ nhớ hoặc khôi phục từ PostgreSQL nếu chưa nạp (Mục IX.3).
 */
export async function getOrLoadRoomBoard(roomId: string): Promise<BoardSnapshot & { updatedAt: string | null; revision: number }> {
  let mem = roomBoards.get(roomId);
  if (!mem) {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        boardScene: true,
        boardUpdatedAt: true,
        files: {
          select: {
            fileId: true,
            url: true,
            mimeType: true,
            createdAt: true,
          },
        },
      },
    });

    if (!room) {
      throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
    }

    const parsed = normalizeBoardScene(room.boardScene);
    const elementsMap = new Map<string, StoredBoardElement>();
    const elementOrder: string[] = [];

    for (const el of parsed.elements) {
      if (!elementsMap.has(el.id)) {
        elementOrder.push(el.id);
      }
      elementsMap.set(el.id, el);
    }

    const files = { ...parsed.files };
    for (const bf of room.files) {
      files[bf.fileId] = {
        id: bf.fileId,
        mimeType: bf.mimeType,
        dataURL: bf.url,
        created: bf.createdAt.getTime(),
      };
    }

    mem = {
      roomId,
      elementsMap,
      elementOrder,
      files,
      dirty: false,
      boardUpdatedAt: room.boardUpdatedAt,
      revision: parsed.elements.length > 0 ? 1 : 0,
    };
    roomBoards.set(roomId, mem);
  }

  return {
    ...buildSnapshotFromMemory(mem),
    updatedAt: mem.boardUpdatedAt ? mem.boardUpdatedAt.toISOString() : null,
    revision: mem.revision,
  };
}

/**
 * Hợp nhất chỉ các phần tử thay đổi theo quy tắc version/versionNonce của Excalidraw.
 */
export async function applyBoardDelta(
  roomId: string,
  incomingElements: StoredBoardElement[],
  incomingFiles?: Record<string, StoredBinaryFile>
): Promise<{
  acceptedElements: StoredBoardElement[];
  acceptedFiles: Record<string, StoredBinaryFile>;
}> {
  await getOrLoadRoomBoard(roomId);
  const mem = roomBoards.get(roomId);
  if (!mem) {
    return { acceptedElements: [], acceptedFiles: {} };
  }

  const acceptedElements: StoredBoardElement[] = [];
  for (const remote of incomingElements) {
    if (!remote || typeof remote.id !== 'string') continue;
    const local = mem.elementsMap.get(remote.id);
    const remoteVer = Number(remote.version ?? 0);
    const localVer = Number(local?.version ?? -1);
    const remoteNonce = Number(remote.versionNonce ?? 0);
    const localNonce = Number(local?.versionNonce ?? 0);

    // Chấp nhận nếu phần tử mới hoặc có version cao hơn (nếu bằng nhau chọn nonce nhỏ hơn)
    const shouldAccept =
      !local ||
      remoteVer > localVer ||
      (remoteVer === localVer && remoteNonce < localNonce);

    if (shouldAccept) {
      if (!mem.elementsMap.has(remote.id)) {
        mem.elementOrder.push(remote.id);
      }
      mem.elementsMap.set(remote.id, remote);
      acceptedElements.push(remote);
    }
  }

  const acceptedFiles: Record<string, StoredBinaryFile> = {};
  if (incomingFiles) {
    for (const [fileId, file] of Object.entries(incomingFiles)) {
      if (!file || typeof file.dataURL !== 'string') continue;
      // Chỉ cho phép URL nội bộ /uploads/ hoặc SVG công thức MathJax (giới hạn <= 350KB)
      const isAllowedUploadUrl = file.dataURL.startsWith('/uploads/boards/');
      const isAllowedMathSvg =
        file.dataURL.startsWith('data:image/svg+xml') && file.dataURL.length <= 350_000;
      if ((isAllowedUploadUrl || isAllowedMathSvg) && !mem.files[fileId]) {
        mem.files[fileId] = file;
        acceptedFiles[fileId] = file;
      }
    }
  }

  if (acceptedElements.length > 0 || Object.keys(acceptedFiles).length > 0) {
    mem.dirty = true;
    mem.boardUpdatedAt = new Date();
    mem.revision += 1;
  }

  return { acceptedElements, acceptedFiles };
}

/**
 * Xóa toàn bộ phần tử bảng trắng trong bộ nhớ và lưu ngay xuống DB.
 */
export async function clearRoomBoard(roomId: string): Promise<void> {
  await getOrLoadRoomBoard(roomId);
  const mem = roomBoards.get(roomId);
  const now = new Date();

  if (mem) {
    mem.elementsMap.clear();
    mem.elementOrder = [];
    mem.files = {};
    mem.dirty = false;
    mem.boardUpdatedAt = now;
    mem.revision += 1;
  }

  await prisma.room.update({
    where: { id: roomId },
    data: {
      boardScene: { elements: [], files: {} } as Prisma.InputJsonValue,
      boardUpdatedAt: now,
    },
  });
}

/**
 * Lưu trạng thái bảng trắng của phòng xuống PostgreSQL (có serialize tránh ghi đè chéo).
 */
export async function flushRoomBoardToDb(roomId: string, force = false): Promise<void> {
  const mem = roomBoards.get(roomId);
  if (!mem) return;
  if (!mem.dirty && !force) return;

  const snapshot = buildSnapshotFromMemory(mem);
  const now = new Date();
  mem.dirty = false;
  mem.boardUpdatedAt = now;

  const prev = persistLocks.get(roomId) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      await prisma.room.update({
        where: { id: roomId },
        data: {
          boardScene: snapshot as unknown as Prisma.InputJsonValue,
          boardUpdatedAt: now,
        },
      });
    });

  persistLocks.set(roomId, next);
  try {
    await next;
  } finally {
    if (persistLocks.get(roomId) === next) {
      persistLocks.delete(roomId);
    }
  }
}

export function releaseRoomBoardMemory(roomId: string): void {
  roomBoards.delete(roomId);
}

/**
 * Khởi động vòng lưu tự động mỗi 10 giây cho các bảng có thay đổi (Mục IX.3).
 */
export function startBoardPersistenceScheduler(): void {
  if (persistInterval) return;

  persistInterval = setInterval(() => {
    for (const [roomId, mem] of roomBoards.entries()) {
      if (mem.dirty) {
        void flushRoomBoardToDb(roomId).catch((err) => {
          console.error(`Lỗi lưu bảng trắng phòng ${roomId}:`, err);
        });
      }
    }
  }, 10_000);
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Xử lý ảnh chèn lên bảng trắng (JPG/PNG/WEBP, tối đa 5MB), tối ưu bằng Sharp và lưu BoardFile.
 */
export async function saveUploadedBoardFile(
  roomId: string,
  userId: string,
  fileBuffer: Buffer,
  mimetype: string
) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: { members: true },
  });

  if (!room) {
    throw new AppError(404, 'ROOM_NOT_FOUND', 'Phòng học không tồn tại.');
  }

  const member = room.members.find((m) => m.userId === userId);
  if (!member || member.leftAt !== null || room.status !== RoomStatus.ACTIVE) {
    throw new AppError(403, 'ROOM_FORBIDDEN', 'Bạn không có quyền tải ảnh lên phòng này.');
  }

  const ext = MIME_TO_EXT[mimetype.toLowerCase()];
  if (!ext) {
    throw new AppError(400, 'INVALID_IMAGE_TYPE', 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WEBP.');
  }

  let outputBuffer: Buffer;
  let finalMime = mimetype.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimetype.toLowerCase();
  let width = 600;
  let height = 400;

  try {
    const pipeline = sharp(fileBuffer, { failOn: 'truncated' }).rotate();
    const meta = await pipeline.metadata();
    const resized = pipeline.resize({
      width: 1920,
      height: 1920,
      fit: 'inside',
      withoutEnlargement: true,
    });

    if (ext === 'png') {
      outputBuffer = await resized.png({ compressionLevel: 8 }).toBuffer();
      finalMime = 'image/png';
    } else if (ext === 'webp') {
      outputBuffer = await resized.webp({ quality: 86 }).toBuffer();
      finalMime = 'image/webp';
    } else {
      outputBuffer = await resized.jpeg({ quality: 85, mozjpeg: true }).toBuffer();
      finalMime = 'image/jpeg';
    }

    const finalMeta = await sharp(outputBuffer).metadata();
    width = finalMeta.width ?? meta.width ?? 600;
    height = finalMeta.height ?? meta.height ?? 400;
  } catch {
    throw new AppError(400, 'CORRUPT_IMAGE', 'Tệp ảnh không hợp lệ hoặc bị hỏng.');
  }

  const fileId = crypto.randomBytes(12).toString('hex');
  const fileName = `${fileId}.${ext}`;
  const relativeDir = path.join('uploads', 'boards', roomId);
  const absoluteDir = path.resolve(process.cwd(), relativeDir);
  await fs.mkdir(absoluteDir, { recursive: true });
  await fs.writeFile(path.join(absoluteDir, fileName), outputBuffer);

  const url = `/uploads/boards/${roomId}/${fileName}`;

  await prisma.boardFile.create({
    data: {
      roomId,
      fileId,
      url,
      mimeType: finalMime,
    },
  });

  // Đồng bộ vào cache in-memory của bảng trắng nếu đang nạp
  const mem = roomBoards.get(roomId);
  if (mem) {
    mem.files[fileId] = {
      id: fileId,
      mimeType: finalMime,
      dataURL: url,
      created: Date.now(),
    };
  }

  return {
    fileId,
    url,
    mimeType: finalMime,
    width,
    height,
  };
}
