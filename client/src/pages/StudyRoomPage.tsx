import { AlertTriangle, FileBarChart, LogOut, PowerOff } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import {
  getRoomApi,
  getRoomBoardApi,
  getRoomMessagesApi,
  RoomBoardPayload,
  RoomChatMessage,
  RoomStatePayload,
} from '../api/rooms';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { RoomTabKey } from '../features/room/RoomSidebarPanel';
import { RoomWorkspace } from '../features/room/RoomWorkspace';
import { getSocket } from '../socket/socketClient';
import { useAuthStore } from '../stores/useAuthStore';

export function StudyRoomPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [initialBoard, setInitialBoard] = useState<RoomBoardPayload | null>(null);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbiddenMsg, setForbiddenMsg] = useState('');

  const [activeTab, setActiveTab] = useState<RoomTabKey>('chat');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const typingTimeoutsRef = useRef<Map<string, number>>(new Map());
  const isLeavingIntentionallyRef = useRef(false);

  // Tải thông tin phòng ban đầu
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setForbiddenMsg('');

    (async () => {
      try {
        const roomData = await getRoomApi(roomId);
        if (!mounted) return;

        // Thành viên đã rời phòng ACTIVE trước đó không thể vào lại (Mục IX.5)
        if (roomData.status === 'ACTIVE' && roomData.myMembership?.leftAt) {
          setForbiddenMsg('Bạn đã rời phòng học này nên không thể vào lại.');
          return;
        }

        // Nếu phòng đã kết thúc -> tải sẵn bảng trắng + tin nhắn để xem ở chế độ chỉ đọc
        if (roomData.status === 'ENDED') {
          const [boardData, msgData] = await Promise.all([
            getRoomBoardApi(roomId),
            getRoomMessagesApi(roomId),
          ]);
          if (!mounted) return;
          setInitialBoard(boardData);
          setMessages(msgData);
        }

        setRoom(roomData);
        document.title = `${roomData.name} | StudyMate`;
      } catch (err) {
        if (!mounted) return;
        setForbiddenMsg(getApiErrorMessage(err, 'Bạn không có quyền vào phòng này.'));
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [roomId]);

  // Kết nối Socket.IO cho phòng đang hoạt động
  useEffect(() => {
    if (!roomId || loading || forbiddenMsg || !room || room.status !== 'ACTIVE') return;
    const socket = getSocket();

    const join = () => {
      socket.emit('room:join', { roomId });
    };

    if (socket.connected) {
      join();
    }
    socket.on('connect', join);

    const onRoomState = (payload: RoomStatePayload) => {
      if (payload.id !== roomId) return;
      setRoom(payload);
      if (payload.board) {
        setInitialBoard(payload.board);
      }
      if (Array.isArray(payload.messages)) {
        setMessages(payload.messages);
      }
    };

    const onPresence = (payload: {
      userId: string;
      status: 'ONLINE' | 'DISCONNECTED' | 'LEFT';
    }) => {
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) =>
                m.id === payload.userId ? { ...m, presence: payload.status } : m
              ),
            }
          : prev
      );
    };

    const onMemberLeft = (payload: { userId: string; fullName: string }) => {
      if (payload.userId !== user?.id) {
        toast(`${payload.fullName} đã rời phòng học.`);
      }
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) =>
                m.id === payload.userId ? { ...m, presence: 'LEFT' } : m
              ),
            }
          : prev
      );
    };

    const onRoomEnded = (payload: { roomId?: string; endedBy?: { fullName: string } }) => {
      if (payload.roomId && payload.roomId !== roomId) return;
      toast.success(
        payload.endedBy
          ? `${payload.endedBy.fullName} đã kết thúc buổi học.`
          : 'Buổi học đã kết thúc.'
      );
      setRoom((prev) => (prev ? { ...prev, status: 'ENDED' } : prev));
      if (!isLeavingIntentionallyRef.current) {
        navigate(`/rooms/${roomId}/summary`, { replace: true });
      }
    };

    const onChatMessage = (msg: RoomChatMessage) => {
      if (msg.roomId !== roomId) return;
      setMessages((prev) => {
        if (prev.some((existing) => existing.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (msg.type === 'USER' && msg.userId !== user?.id) {
        const desktopSidebarShowingChat =
          window.matchMedia('(min-width: 1024px)').matches && activeTab === 'chat';
        const mobileDrawerShowingChat = drawerOpen && activeTab === 'chat';
        if (!desktopSidebarShowingChat && !mobileDrawerShowingChat) {
          setHasUnreadChat(true);
        }
      }
    };

    const onChatTyping = (payload: { roomId: string; userId: string; fullName: string }) => {
      if (payload.roomId !== roomId || payload.userId === user?.id) return;
      setTypingUsers((prev) => ({ ...prev, [payload.userId]: payload.fullName }));

      const oldTimer = typingTimeoutsRef.current.get(payload.userId);
      if (oldTimer) window.clearTimeout(oldTimer);
      const timer = window.setTimeout(() => {
        typingTimeoutsRef.current.delete(payload.userId);
        setTypingUsers((prev) => {
          const copy = { ...prev };
          delete copy[payload.userId];
          return copy;
        });
      }, 2800);
      typingTimeoutsRef.current.set(payload.userId, timer);
    };

    const onChatError = (payload: { message: string }) => {
      toast.error(payload.message);
    };

    const onRoomError = (payload: { message: string }) => {
      toast.error(payload.message);
    };

    socket.on('room:state', onRoomState);
    socket.on('room:presence', onPresence);
    socket.on('room:member-left', onMemberLeft);
    socket.on('room:ended', onRoomEnded);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:typing', onChatTyping);
    socket.on('chat:error', onChatError);
    socket.on('room:error', onRoomError);

    return () => {
      socket.off('connect', join);
      socket.off('room:state', onRoomState);
      socket.off('room:presence', onPresence);
      socket.off('room:member-left', onMemberLeft);
      socket.off('room:ended', onRoomEnded);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:typing', onChatTyping);
      socket.off('chat:error', onChatError);
      socket.off('room:error', onRoomError);
    };
  }, [roomId, loading, forbiddenMsg, room?.status, user?.id, navigate, activeTab, drawerOpen]);

  useEffect(() => {
    const timers = typingTimeoutsRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSendMessage = useCallback(
    (content: string) => {
      const socket = getSocket();
      socket.emit('chat:send', { roomId, content });
    },
    [roomId]
  );

  const handleTyping = useCallback(() => {
    const socket = getSocket();
    socket.emit('chat:typing', { roomId });
  }, [roomId]);

  const handleLeaveConfirm = () => {
    isLeavingIntentionallyRef.current = true;
    const socket = getSocket();
    socket.emit('room:leave', { roomId });
    setLeaveOpen(false);
    toast.success('Bạn đã rời phòng học.');
    navigate('/find-mate');
  };

  const handleEndConfirm = () => {
    const socket = getSocket();
    socket.emit('room:end', { roomId });
    setEndOpen(false);
  };

  const typingUserNames = useMemo(() => Object.values(typingUsers), [typingUsers]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-8 space-y-4">
          <SkeletonBox className="h-16" />
          <SkeletonBox className="h-[65dvh]" />
        </main>
      </div>
    );
  }

  if (forbiddenMsg || !room) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-lg px-4 py-12">
          <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center shadow-sm space-y-4">
            <AlertTriangle className="mx-auto h-12 w-12 text-[#DC2626]" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#0F172A]">Không thể truy cập phòng</h1>
            <p className="text-sm text-[#64748B]">
              {forbiddenMsg || 'Bạn không có quyền vào phòng này.'}
            </p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" onClick={() => navigate('/find-mate')}>
                Tìm bạn học
              </Button>
              <Button onClick={() => navigate('/')}>Về trang chủ</Button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const endTimestamp = room.endedAt ? Date.parse(room.endedAt) : nowMs;
  const elapsedSecs = Math.max(0, Math.floor((endTimestamp - Date.parse(room.createdAt)) / 1000));
  const readOnly = room.status === 'ENDED' || Boolean(room.myMembership?.leftAt);

  return (
    <>
      <RoomWorkspace
        room={room}
        initialBoard={initialBoard}
        messages={messages}
        currentUserId={user?.id ?? ''}
        typingUserNames={typingUserNames}
        readOnly={readOnly}
        elapsedSeconds={elapsedSecs}
        hasUnreadChat={hasUnreadChat}
        onClearUnreadChat={() => setHasUnreadChat(false)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        drawerOpen={drawerOpen}
        onDrawerOpenChange={setDrawerOpen}
        onSendMessage={handleSendMessage}
        onTyping={handleTyping}
        headerActions={
          !readOnly ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setLeaveOpen(true)}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Rời phòng</span>
                <span className="sm:hidden">Rời</span>
              </Button>
              <Button size="sm" variant="danger" onClick={() => setEndOpen(true)}>
                <PowerOff className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Kết thúc buổi học</span>
                <span className="sm:hidden">Kết thúc</span>
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => navigate(`/rooms/${roomId}/summary`)}>
              <FileBarChart className="h-4 w-4" aria-hidden="true" />
              Xem tổng kết
            </Button>
          )
        }
      />

      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Xác nhận rời phòng">
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Bạn có chắc chắn muốn rời khỏi <strong>{room.name}</strong>? Sau khi rời, bạn sẽ không thể vào lại phòng này nữa.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={() => setLeaveOpen(false)}>
              Ở lại phòng
            </Button>
            <Button variant="danger" onClick={handleLeaveConfirm}>
              Xác nhận rời phòng
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={endOpen} onClose={() => setEndOpen(false)} title="Kết thúc buổi học">
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Kết thúc buổi học cho tất cả thành viên? Toàn bộ bảng trắng và lịch sử trò chuyện sẽ được lưu lại để xem lại sau buổi học.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={() => setEndOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" onClick={handleEndConfirm}>
              Kết thúc buổi học
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
