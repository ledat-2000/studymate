import {
  CaptureUpdateAction,
  convertToExcalidrawElements,
  Excalidraw,
  languages,
  newElementWith,
  reconcileElements,
  restoreElements,
  viewportCoordsToSceneCoords,
} from '@excalidraw/excalidraw';

// Excalidraw 0.18 lọc ẩn vi-VN khỏi danh sách ngôn ngữ mặc định vì tỷ lệ dịch dưới 85%;
// bổ sung tường minh để giao diện bảng trắng hiển thị tiếng Việt đúng yêu cầu Mục II.
if (!languages.some((lang) => lang.code === 'vi-VN')) {
  languages.push({ code: 'vi-VN', label: 'Tiếng Việt' });
}
import '@excalidraw/excalidraw/index.css';
import type {
  ExcalidrawElement,
  ExcalidrawImageElement,
  FileId,
  OrderedExcalidrawElement,
} from '@excalidraw/excalidraw/element/types';
import type { RemoteExcalidrawElement } from '@excalidraw/excalidraw/data/reconcile';
import type {
  AppState,
  BinaryFileData,
  BinaryFiles,
  Collaborator,
  DataURL,
  ExcalidrawImperativeAPI,
  SocketId,
} from '@excalidraw/excalidraw/types';
import { Download, ImagePlus, Sigma, Trash2 } from 'lucide-react';
import { ChangeEvent, MouseEvent as ReactMouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../api/client';
import { RoomBoardPayload, uploadRoomFileApi } from '../../api/rooms';
import { Button } from '../../components/Button';
import { FormulaModal } from '../../components/FormulaModal';
import { Modal } from '../../components/Modal';
import { getSocket } from '../../socket/socketClient';
import { downloadBoardAsPng } from '../../utils/exportBoardPng';
import { CompiledFormulaSvg } from '../../utils/mathjaxSvg';

interface ExcalidrawBoardProps {
  roomId: string;
  roomCode: string;
  initialBoard: RoomBoardPayload | null;
  readOnly?: boolean;
  onExposeBoardData?: (getter: () => { elements: readonly ExcalidrawElement[]; files: BinaryFiles } | null) => void;
}

const COLLAB_COLORS = [
  { background: '#DBEAFE', stroke: '#1D4ED8' },
  { background: '#DCFCE7', stroke: '#15803D' },
  { background: '#FEF3C7', stroke: '#B45309' },
  { background: '#EDE9FE', stroke: '#6D28D9' },
  { background: '#FCE7F3', stroke: '#BE185D' },
  { background: '#CFFAFE', stroke: '#0E7490' },
];

function colorForUser(userId: string) {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return COLLAB_COLORS[Math.abs(hash) % COLLAB_COLORS.length];
}

function getViewportCenter(appState: AppState) {
  const zoom = appState.zoom?.value || 1;
  return {
    x: -appState.scrollX + appState.width / 2 / zoom,
    y: -appState.scrollY + appState.height / 2 / zoom,
  };
}

export function ExcalidrawBoard({
  roomId,
  roomCode,
  initialBoard,
  readOnly = false,
  onExposeBoardData,
}: ExcalidrawBoardProps) {
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);
  const [editingFormula, setEditingFormula] = useState<{
    elementId: string;
    latex: string;
  } | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const syncedVersionsRef = useRef<Map<string, string>>(new Map());
  const sentFileIdsRef = useRef<Set<string>>(new Set());
  const uploadingLocalFileIdsRef = useRef<Set<string>>(new Set());
  const dirtyQueueRef = useRef<Map<string, OrderedExcalidrawElement>>(new Map());
  const pendingFilesRef = useRef<Record<string, BinaryFileData>>({});
  const emitTimeoutRef = useRef<number | null>(null);
  const lastPointerSentRef = useRef<number>(0);
  const collaboratorsRef = useRef<Map<SocketId, Collaborator>>(new Map());
  const hydratedRevisionRef = useRef<number>(-1);

  const recordSyncedElements = useCallback((els: readonly ExcalidrawElement[]) => {
    for (const el of els) {
      syncedVersionsRef.current.set(el.id, `${el.version}:${el.versionNonce}`);
    }
  }, []);

  // Cung cấp hàm lấy dữ liệu bảng cho trang cha nếu cần
  useEffect(() => {
    if (!onExposeBoardData) return;
    if (!excalidrawAPI) {
      onExposeBoardData(() => null);
      return;
    }
    onExposeBoardData(() => ({
      elements: excalidrawAPI.getSceneElements(),
      files: excalidrawAPI.getFiles(),
    }));
  }, [excalidrawAPI, onExposeBoardData]);

  // Nạp dữ liệu bảng trắng ban đầu từ phòng (khi mới vào hoặc F5 khôi phục)
  useEffect(() => {
    if (!excalidrawAPI || !initialBoard) return;
    if (hydratedRevisionRef.current === initialBoard.revision && initialBoard.revision > 0) {
      return;
    }
    hydratedRevisionRef.current = initialBoard.revision;

    const restored = restoreElements(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      initialBoard.elements as any,
      null
    );

    const filesToAdd: BinaryFileData[] = [];
    for (const [fId, fData] of Object.entries(initialBoard.files ?? {})) {
      sentFileIdsRef.current.add(fId);
      filesToAdd.push({
        id: fId as FileId,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mimeType: fData.mimeType as any,
        dataURL: fData.dataURL as DataURL,
        created: fData.created ?? Date.now(),
      });
    }

    if (filesToAdd.length > 0) {
      excalidrawAPI.addFiles(filesToAdd);
    }

    const currentLocal = excalidrawAPI.getSceneElementsIncludingDeleted() as readonly OrderedExcalidrawElement[];
    const mergedElements =
      currentLocal.length > 0
        ? reconcileElements(
            currentLocal,
            restored as unknown as RemoteExcalidrawElement[],
            excalidrawAPI.getAppState()
          )
        : restored;

    recordSyncedElements(mergedElements);
    excalidrawAPI.updateScene({
      elements: mergedElements,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, [excalidrawAPI, initialBoard, recordSyncedElements]);

  // Lắng nghe sự kiện đồng bộ thời gian thực từ máy chủ
  useEffect(() => {
    if (!excalidrawAPI || readOnly) return;
    const socket = getSocket();

    const onBoardUpdate = (payload: {
      roomId: string;
      elements: Record<string, unknown>[];
      files?: Record<string, BinaryFileData>;
    }) => {
      if (payload.roomId !== roomId) return;

      if (payload.files) {
        const remoteFiles = Object.values(payload.files);
        for (const f of remoteFiles) {
          sentFileIdsRef.current.add(f.id);
        }
        if (remoteFiles.length > 0) {
          excalidrawAPI.addFiles(remoteFiles);
        }
      }

      // Truyền null cho localElements để không làm tăng nhầm version của phần tử cũ hơn
      const restoredRemote = restoreElements(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payload.elements as any,
        null
      ) as unknown as RemoteExcalidrawElement[];

      const reconciled = reconcileElements(
        excalidrawAPI.getSceneElementsIncludingDeleted() as readonly OrderedExcalidrawElement[],
        restoredRemote,
        excalidrawAPI.getAppState()
      );

      recordSyncedElements(reconciled);
      excalidrawAPI.updateScene({
        elements: reconciled,
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };

    const onBoardClear = (payload: { roomId: string; clearedBy?: { fullName: string } }) => {
      if (payload.roomId !== roomId) return;
      syncedVersionsRef.current.clear();
      dirtyQueueRef.current.clear();
      pendingFilesRef.current = {};
      excalidrawAPI.resetScene();
      if (payload.clearedBy?.fullName) {
        toast(`${payload.clearedBy.fullName} đã xóa toàn bộ bảng trắng.`);
      }
    };

    const onBoardPointer = (payload: {
      roomId: string;
      userId: string;
      fullName: string;
      avatarUrl?: string | null;
      x: number;
      y: number;
      tool: 'pointer' | 'laser';
      button?: 'up' | 'down';
    }) => {
      if (payload.roomId !== roomId) return;
      const key = payload.userId as SocketId;
      collaboratorsRef.current.set(key, {
        username: payload.fullName,
        avatarUrl: payload.avatarUrl ?? undefined,
        color: colorForUser(payload.userId),
        button: payload.button ?? 'up',
        pointer: {
          x: payload.x,
          y: payload.y,
          tool: payload.tool,
          renderCursor: true,
        },
      });
      excalidrawAPI.updateScene({
        collaborators: new Map(collaboratorsRef.current),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };

    const onPresenceChange = (payload: {
      userId: string;
      status: 'ONLINE' | 'DISCONNECTED' | 'LEFT';
    }) => {
      if (payload.status !== 'ONLINE') {
        collaboratorsRef.current.delete(payload.userId as SocketId);
        excalidrawAPI.updateScene({
          collaborators: new Map(collaboratorsRef.current),
          captureUpdate: CaptureUpdateAction.NEVER,
        });
      }
    };

    const onMemberLeft = (payload: { userId: string }) => {
      collaboratorsRef.current.delete(payload.userId as SocketId);
      excalidrawAPI.updateScene({
        collaborators: new Map(collaboratorsRef.current),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };

    socket.on('board:update', onBoardUpdate);
    socket.on('board:clear', onBoardClear);
    socket.on('board:pointer', onBoardPointer);
    socket.on('room:presence', onPresenceChange);
    socket.on('room:member-left', onMemberLeft);

    return () => {
      socket.off('board:update', onBoardUpdate);
      socket.off('board:clear', onBoardClear);
      socket.off('board:pointer', onBoardPointer);
      socket.off('room:presence', onPresenceChange);
      socket.off('room:member-left', onMemberLeft);
    };
  }, [excalidrawAPI, readOnly, recordSyncedElements, roomId]);

  useEffect(() => {
    return () => {
      if (emitTimeoutRef.current) {
        window.clearTimeout(emitTimeoutRef.current);
      }
    };
  }, []);

  const flushDirtyElements = useCallback(() => {
    emitTimeoutRef.current = null;
    if (readOnly) return;

    const changed = Array.from(dirtyQueueRef.current.values());
    const filesToSend = { ...pendingFilesRef.current };
    dirtyQueueRef.current.clear();
    pendingFilesRef.current = {};

    if (changed.length === 0 && Object.keys(filesToSend).length === 0) return;

    const socket = getSocket();
    socket.emit('board:update', {
      roomId,
      elements: changed,
      ...(Object.keys(filesToSend).length > 0 ? { files: filesToSend } : {}),
    });
  }, [readOnly, roomId]);

  // Nếu người dùng kéo thả hoặc dán ảnh trực tiếp vào Excalidraw -> tự động tải lên server
  const syncUnuploadedRasterImage = useCallback(
    async (el: ExcalidrawImageElement, fileData: BinaryFileData) => {
      if (!excalidrawAPI) return;
      if (uploadingLocalFileIdsRef.current.has(fileData.id)) return;
      uploadingLocalFileIdsRef.current.add(fileData.id);

      try {
        const res = await fetch(fileData.dataURL);
        const blob = await res.blob();
        if (blob.size > 5 * 1024 * 1024) {
          toast.error('Ảnh dán vào bảng không được vượt quá 5MB.');
          return;
        }
        const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        const uploadFile = new File([blob], `pasted.${ext}`, { type: blob.type || 'image/png' });
        const uploaded = await uploadRoomFileApi(roomId, uploadFile);

        const nextFile: BinaryFileData = {
          id: uploaded.fileId as FileId,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          mimeType: uploaded.mimeType as any,
          dataURL: uploaded.url as DataURL,
          created: Date.now(),
        };
        sentFileIdsRef.current.add(uploaded.fileId);
        excalidrawAPI.addFiles([nextFile]);

        const currentElements = excalidrawAPI.getSceneElementsIncludingDeleted();
        const updatedElements = currentElements.map((item) =>
          item.id === el.id
            ? newElementWith(item as ExcalidrawImageElement, {
                fileId: uploaded.fileId as FileId,
                status: 'saved',
              })
            : item
        );
        excalidrawAPI.updateScene({
          elements: updatedElements,
          captureUpdate: CaptureUpdateAction.NEVER,
        });
      } catch {
        toast.error('Không thể đồng bộ ảnh vừa dán lên máy chủ.');
      } finally {
        uploadingLocalFileIdsRef.current.delete(fileData.id);
      }
    },
    [excalidrawAPI, roomId]
  );

  const handleBoardChange = useCallback(
    (elements: readonly OrderedExcalidrawElement[], _appState: AppState, files: BinaryFiles) => {
      if (readOnly) return;

      let hasPending = false;
      for (const el of elements) {
        const sig = `${el.version}:${el.versionNonce}`;
        if (syncedVersionsRef.current.get(el.id) !== sig) {
          syncedVersionsRef.current.set(el.id, sig);
          dirtyQueueRef.current.set(el.id, el);
          hasPending = true;

          if (el.type === 'image' && el.fileId && !el.isDeleted) {
            const fileData = files[el.fileId];
            if (fileData && !sentFileIdsRef.current.has(el.fileId)) {
              const isSvgOrServerUrl =
                fileData.dataURL.startsWith('/uploads/') ||
                fileData.dataURL.startsWith('data:image/svg+xml');
              if (isSvgOrServerUrl) {
                sentFileIdsRef.current.add(el.fileId);
                pendingFilesRef.current[el.fileId] = fileData;
              } else if (fileData.dataURL.startsWith('data:image/')) {
                void syncUnuploadedRasterImage(el, fileData);
              }
            }
          }
        }
      }

      if (hasPending && emitTimeoutRef.current === null) {
        // Gom thay đổi và gửi mỗi ~50ms để đạt độ trễ thấp mà không nghẽn mạng (Mục IX.3)
        emitTimeoutRef.current = window.setTimeout(flushDirtyElements, 50);
      }
    },
    [flushDirtyElements, readOnly, syncUnuploadedRasterImage]
  );

  const handlePointerUpdate = useCallback(
    (payload: {
      pointer: { x: number; y: number; tool: 'pointer' | 'laser' };
      button: 'up' | 'down';
    }) => {
      if (readOnly) return;
      const now = Date.now();
      if (now - lastPointerSentRef.current < 50) return;
      lastPointerSentRef.current = now;

      const socket = getSocket();
      socket.emit('board:pointer', {
        roomId,
        x: payload.pointer.x,
        y: payload.pointer.y,
        tool: payload.pointer.tool,
        button: payload.button,
      });
    },
    [readOnly, roomId]
  );

  const handleConfirmFormula = (result: CompiledFormulaSvg & { latex: string }) => {
    if (!excalidrawAPI || readOnly) return;

    const newFileId = `math_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` as FileId;
    const newFileData: BinaryFileData = {
      id: newFileId,
      mimeType: 'image/svg+xml',
      dataURL: result.dataUrl as DataURL,
      created: Date.now(),
    };

    excalidrawAPI.addFiles([newFileData]);
    const currentElements = excalidrawAPI.getSceneElementsIncludingDeleted();

    if (editingFormula) {
      const updated = currentElements.map((el) => {
        if (el.id === editingFormula.elementId && el.type === 'image') {
          return newElementWith(el as ExcalidrawImageElement, {
            fileId: newFileId,
            width: result.width,
            height: result.height,
            status: 'saved',
            customData: {
              ...(el.customData ?? {}),
              kind: 'mathjax-formula',
              mathLatex: result.latex,
            },
          });
        }
        return el;
      });
      excalidrawAPI.updateScene({
        elements: updated,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      toast.success('Đã cập nhật công thức trên bảng trắng.');
    } else {
      const center = getViewportCenter(excalidrawAPI.getAppState());
      const [formulaElement] = convertToExcalidrawElements([
        {
          type: 'image',
          fileId: newFileId,
          status: 'saved',
          x: Math.round(center.x - result.width / 2),
          y: Math.round(center.y - result.height / 2),
          width: result.width,
          height: result.height,
          customData: {
            kind: 'mathjax-formula',
            mathLatex: result.latex,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      ]);

      excalidrawAPI.updateScene({
        elements: [...currentElements, formulaElement],
        appState: {
          selectedElementIds: { [formulaElement.id]: true },
        },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      toast.success('Đã chèn công thức lên bảng trắng.');
    }

    setFormulaModalOpen(false);
    setEditingFormula(null);
  };

  // Nhấp đúp vào phần tử công thức (có customData.mathLatex) để mở hộp thoại sửa lại LaTeX
  const handleCanvasDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!excalidrawAPI || readOnly) return;

    const target = e.target as HTMLElement | null;
    if (target && target.closest('.Island, .ToolIcon, button, input, textarea')) {
      return;
    }

    const appState = excalidrawAPI.getAppState();
    const elements = excalidrawAPI.getSceneElements();
    const scenePoint = viewportCoordsToSceneCoords(
      { clientX: e.clientX, clientY: e.clientY },
      appState
    );

    const hitFormula = [...elements]
      .reverse()
      .find((el) => {
        if (el.type !== 'image' || typeof el.customData?.mathLatex !== 'string') {
          return false;
        }
        const withinBox =
          scenePoint.x >= el.x &&
          scenePoint.x <= el.x + el.width &&
          scenePoint.y >= el.y &&
          scenePoint.y <= el.y + el.height;
        return withinBox || Boolean(appState.selectedElementIds[el.id]);
      });

    if (hitFormula && typeof hitFormula.customData?.mathLatex === 'string') {
      setEditingFormula({
        elementId: hitFormula.id,
        latex: hitFormula.customData.mathLatex,
      });
      setFormulaModalOpen(true);
    }
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !excalidrawAPI || readOnly) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Chỉ hỗ trợ chèn ảnh định dạng JPG, PNG hoặc WEBP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh chèn vào bảng không được vượt quá 5MB.');
      return;
    }

    setUploadingImage(true);
    try {
      const uploaded = await uploadRoomFileApi(roomId, file);
      const scale = Math.min(1, 460 / Math.max(uploaded.width, 1));
      const displayW = Math.max(80, Math.round(uploaded.width * scale));
      const displayH = Math.max(60, Math.round(uploaded.height * scale));
      const center = getViewportCenter(excalidrawAPI.getAppState());

      const fileData: BinaryFileData = {
        id: uploaded.fileId as FileId,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mimeType: uploaded.mimeType as any,
        dataURL: uploaded.url as DataURL,
        created: Date.now(),
      };
      excalidrawAPI.addFiles([fileData]);

      const [imgElement] = convertToExcalidrawElements([
        {
          type: 'image',
          fileId: uploaded.fileId as FileId,
          status: 'saved',
          x: Math.round(center.x - displayW / 2),
          y: Math.round(center.y - displayH / 2),
          width: displayW,
          height: displayH,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      ]);

      const currentElements = excalidrawAPI.getSceneElementsIncludingDeleted();
      excalidrawAPI.updateScene({
        elements: [...currentElements, imgElement],
        appState: {
          selectedElementIds: { [imgElement.id]: true },
        },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      toast.success('Đã chèn ảnh lên bảng trắng.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải ảnh lên bảng trắng.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleConfirmClearBoard = () => {
    if (readOnly) return;
    const socket = getSocket();
    socket.emit('board:clear', { roomId });
    setClearConfirmOpen(false);
  };

  const handleDownloadPng = async () => {
    if (!excalidrawAPI) return;
    setExportingPng(true);
    try {
      await downloadBoardAsPng({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        elements: excalidrawAPI.getSceneElements() as any,
        files: excalidrawAPI.getFiles(),
        viewBackgroundColor: excalidrawAPI.getAppState().viewBackgroundColor,
        filename: `studymate-bang-${roomCode}.png`,
      });
      toast.success('Đã tải ảnh bảng trắng xuống máy.');
    } catch {
      toast.error('Không thể xuất ảnh bảng trắng.');
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Thanh công cụ mở rộng của StudyMate: Chèn công thức, Chèn ảnh, Tải PNG, Xóa bảng */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingFormula(null);
                  setFormulaModalOpen(true);
                }}
              >
                <Sigma className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                Chèn công thức
              </Button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleImageFileChange}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-4 w-4 text-[#0EA5E9]" aria-hidden="true" />
                Chèn ảnh
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-medium text-[#0F172A]">
              Chế độ chỉ đọc (đã kết thúc)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={exportingPng}
            onClick={handleDownloadPng}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Tải ảnh (PNG)
          </Button>

          {!readOnly && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-red-200 text-[#DC2626] hover:bg-red-50"
              onClick={() => setClearConfirmOpen(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Xóa toàn bộ bảng
            </Button>
          )}
        </div>
      </div>

      {/* Vùng vẽ Excalidraw */}
      <div
        className="studymate-excalidraw relative flex-1 min-h-0 touch-none"
        onDoubleClick={handleCanvasDoubleClick}
      >
        <Excalidraw
          excalidrawAPI={(api) => setExcalidrawAPI(api)}
          langCode="vi-VN"
          theme="light"
          viewModeEnabled={readOnly}
          isCollaborating={!readOnly}
          onChange={handleBoardChange}
          onPointerUpdate={handlePointerUpdate}
          UIOptions={{
            canvasActions: {
              clearCanvas: false,
              loadScene: false,
              saveToActiveFile: false,
              saveAsImage: false,
              toggleTheme: false,
              export: false,
              changeViewBackgroundColor: !readOnly,
            },
          }}
        />
      </div>

      <FormulaModal
        open={formulaModalOpen}
        initialLatex={editingFormula?.latex ?? ''}
        isEditing={Boolean(editingFormula)}
        onClose={() => {
          setFormulaModalOpen(false);
          setEditingFormula(null);
        }}
        onConfirm={handleConfirmFormula}
      />

      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="Xác nhận xóa toàn bộ bảng"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Bạn có chắc chắn muốn xóa toàn bộ nội dung trên bảng trắng? Thao tác này sẽ áp dụng cho tất cả thành viên và không thể hoàn tác.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={() => setClearConfirmOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" onClick={handleConfirmClearBoard}>
              Xác nhận xóa bảng
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
