import { AlertTriangle, ArrowLeft, Home } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { RoomTabKey } from '../features/room/RoomSidebarPanel';
import { RoomWorkspace } from '../features/room/RoomWorkspace';
import { useAuthStore } from '../stores/useAuthStore';

export function RoomHistoryPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [board, setBoard] = useState<RoomBoardPayload | null>(null);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [activeTab, setActiveTab] = useState<RoomTabKey>('chat');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg('');

    (async () => {
      try {
        const [roomData, boardData, msgData] = await Promise.all([
          getRoomApi(roomId),
          getRoomBoardApi(roomId),
          getRoomMessagesApi(roomId),
        ]);
        if (!mounted) return;
        setRoom(roomData);
        setBoard(boardData);
        setMessages(msgData);
        document.title = `Xem lại ${roomData.name} | StudyMate`;
      } catch (err) {
        if (!mounted) return;
        setErrorMsg(getApiErrorMessage(err, 'Bạn không có quyền xem lại buổi học này.'));
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [roomId]);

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

  if (errorMsg || !room) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-lg px-4 py-12">
          <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center shadow-sm space-y-4">
            <AlertTriangle className="mx-auto h-12 w-12 text-[#DC2626]" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#0F172A]">Không thể xem lại buổi học</h1>
            <p className="text-sm text-[#64748B]">{errorMsg || 'Phòng học không tồn tại.'}</p>
            <Button onClick={() => navigate('/')}>Về trang chủ</Button>
          </section>
        </main>
      </div>
    );
  }

  const endMs = room.endedAt ? Date.parse(room.endedAt) : Date.now();
  const durationSecs = Math.max(0, Math.floor((endMs - Date.parse(room.createdAt)) / 1000));

  return (
    <RoomWorkspace
      room={room}
      initialBoard={board}
      messages={messages}
      currentUserId={user?.id ?? ''}
      readOnly={true}
      elapsedSeconds={durationSecs}
      titlePrefix="Xem lại: "
      showStartTimestamp={true}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      drawerOpen={drawerOpen}
      onDrawerOpenChange={setDrawerOpen}
      headerActions={
        <>
          <Button size="sm" variant="outline" onClick={() => navigate(`/rooms/${room.id}/summary`)}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Tổng kết
          </Button>
          <Button size="sm" onClick={() => navigate('/')}>
            <Home className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Về trang chủ</span>
          </Button>
        </>
      }
    />
  );
}
