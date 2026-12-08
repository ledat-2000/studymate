import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Clock, LogOut, PowerOff, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/client';
import { getRoomApi, RoomStatePayload } from '../api/rooms';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { Modal } from '../components/Modal';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { getSocket } from '../socket/socketClient';
import { useAuthStore } from '../stores/useAuthStore';
import { AUDIENCE_LABELS, formatDurationSeconds } from '../utils/format';

export function StudyRoomPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenMsg, setForbiddenMsg] = useState('');
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setForbiddenMsg('');

    (async () => {
      try {
        const data = await getRoomApi(roomId);
        if (!mounted) return;
        setRoom(data);
        document.title = `${data.name} | StudyMate`;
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

  useEffect(() => {
    if (!roomId || loading || forbiddenMsg || !room) return;
    const socket = getSocket();

    const join = () => {
      socket.emit('room:join', { roomId });
    };

    if (socket.connected) {
      join();
    }
    socket.on('connect', join);

    const onRoomState = (payload: RoomStatePayload) => {
      setRoom(payload);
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
      toast(`${payload.fullName} đã rời phòng học.`);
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

    const onRoomEnded = (payload: { endedBy?: { fullName: string } }) => {
      toast.success(
        payload.endedBy
          ? `${payload.endedBy.fullName} đã kết thúc buổi học.`
          : 'Buổi học đã kết thúc.'
      );
      setRoom((prev) => (prev ? { ...prev, status: 'ENDED' } : prev));
    };

    const onRoomError = (payload: { message: string }) => {
      toast.error(payload.message);
    };

    socket.on('room:state', onRoomState);
    socket.on('room:presence', onPresence);
    socket.on('room:member-left', onMemberLeft);
    socket.on('room:ended', onRoomEnded);
    socket.on('room:error', onRoomError);

    return () => {
      socket.off('connect', join);
      socket.off('room:state', onRoomState);
      socket.off('room:presence', onPresence);
      socket.off('room:member-left', onMemberLeft);
      socket.off('room:ended', onRoomEnded);
      socket.off('room:error', onRoomError);
    };
  }, [roomId, loading, forbiddenMsg, Boolean(room)]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleLeaveConfirm = () => {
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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 space-y-4">
          <SkeletonBox className="h-20" />
          <SkeletonBox className="h-64" />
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
            <Button onClick={() => navigate('/')}>Về trang chủ</Button>
          </section>
        </main>
      </div>
    );
  }

  const elapsedSecs = Math.max(0, Math.floor((nowMs - Date.parse(room.createdAt)) / 1000));
  const canInteract = room.status === 'ACTIVE' && !room.myMembership?.leftAt;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-5">
        <section className="flex flex-col gap-4 rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                {room.subject.code}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[#64748B]">
                {room.mode === 'ONE_ON_ONE' ? 'Học 1-1' : 'Học nhóm'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-medium ${
                  room.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-[#16A34A]'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {room.status === 'ACTIVE'
                  ? `Đang học · ${formatDurationSeconds(elapsedSecs)}`
                  : 'Buổi học đã kết thúc'}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[#0F172A]">{room.name}</h1>
          </div>

          {canInteract ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setLeaveOpen(true)}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Rời phòng
              </Button>
              <Button variant="danger" onClick={() => setEndOpen(true)}>
                <PowerOff className="h-4 w-4" aria-hidden="true" />
                Kết thúc buổi học
              </Button>
            </div>
          ) : (
            <Button onClick={() => navigate('/find-mate')}>Tìm bạn học mới</Button>
          )}
        </section>

        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Thành viên trong phòng ({room.members.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {room.members.map((m) => {
              const statusDot =
                m.presence === 'ONLINE'
                  ? 'bg-[#16A34A]'
                  : m.presence === 'LEFT'
                    ? 'bg-slate-400'
                    : 'bg-[#F59E0B]';
              const statusLabel =
                m.presence === 'ONLINE'
                  ? 'Trực tuyến'
                  : m.presence === 'LEFT'
                    ? 'Đã rời phòng'
                    : 'Mất kết nối';

              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar fullName={m.fullName} avatarUrl={m.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {m.fullName} {m.id === user?.id ? '(Bạn)' : ''}
                      </p>
                      <p className="truncate text-xs text-[#64748B]">
                        {AUDIENCE_LABELS[m.audience]}
                        {m.school ? ` · ${m.school}` : ''}
                      </p>
                      <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                        <span className={`h-2 w-2 rounded-full ${statusDot}`} />
                        <span>{statusLabel}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <LevelBadge level={m.levelAtMatch} />
                    <span className="text-xs font-semibold text-[#2563EB]">
                      {m.scoreAtMatch}/100
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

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
            Kết thúc buổi học cho tất cả thành viên? Phòng học sẽ chuyển sang trạng thái đã kết thúc.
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
    </div>
  );
}
