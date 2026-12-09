import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  Home,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { getRoomApi, getRoomBoardApi, RoomBoardPayload, RoomStatePayload } from '../api/rooms';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { Navbar } from '../components/Navbar';
import { ReportMemberModal } from '../components/ReportMemberModal';
import { SkeletonBox } from '../components/Skeleton';
import { useAuthStore } from '../stores/useAuthStore';
import { downloadBoardAsPng } from '../utils/exportBoardPng';
import { AUDIENCE_LABELS, formatDateTimeVN, formatDurationSeconds } from '../utils/format';

export function RoomSummaryPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [board, setBoard] = useState<RoomBoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportUserId, setReportUserId] = useState<string | undefined>(undefined);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg('');

    (async () => {
      try {
        const [roomData, boardData] = await Promise.all([
          getRoomApi(roomId),
          getRoomBoardApi(roomId),
        ]);
        if (!mounted) return;
        setRoom(roomData);
        setBoard(boardData);
        document.title = `Tổng kết ${roomData.name} | StudyMate`;
      } catch (err) {
        if (!mounted) return;
        setErrorMsg(getApiErrorMessage(err, 'Bạn không có quyền xem tổng kết phòng học này.'));
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [roomId]);

  const otherMembers = useMemo(
    () => (room?.members ?? []).filter((m) => m.id !== user?.id),
    [room?.members, user?.id]
  );

  const handleDownloadBoard = async () => {
    if (!room || !board) return;
    setDownloading(true);
    try {
      await downloadBoardAsPng({
        elements: board.elements,
        files: board.files,
        filename: `studymate-bang-${room.code}.png`,
      });
      toast.success('Đã tải ảnh bảng trắng xuống máy.');
    } catch {
      toast.error('Không thể xuất ảnh bảng trắng.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-4xl px-4 py-8 space-y-4">
          <SkeletonBox className="h-32" />
          <SkeletonBox className="h-48" />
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
            <h1 className="text-xl font-bold text-[#0F172A]">Không thể xem tổng kết</h1>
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
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        {/* Khung tóm tắt buổi học */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#16A34A]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {room.status === 'ENDED' ? 'Buổi học đã hoàn thành' : 'Buổi học đang diễn ra'}
              </div>
              <h1 className="text-2xl font-bold text-[#0F172A]">Tổng kết {room.name}</h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                  Môn: <strong className="text-[#0F172A]">{room.subject.name}</strong> ({room.subject.code})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#0EA5E9]" aria-hidden="true" />
                  Thời lượng: <strong className="text-[#0F172A]">{formatDurationSeconds(durationSecs)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                  Bắt đầu: {formatDateTimeVN(room.createdAt)}
                  {room.endedAt ? ` · Kết thúc: ${formatDateTimeVN(room.endedAt)}` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 border-t border-[#E2E8F0] pt-4">
            <Button variant="outline" loading={downloading} onClick={handleDownloadBoard}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Tải ảnh bảng trắng
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/history/${room.id}`)}>
              Xem lại buổi học
            </Button>
            {otherMembers.length > 0 && (
              <Button
                variant="outline"
                className="border-red-200 text-[#DC2626] hover:bg-red-50"
                onClick={() => {
                  setReportUserId(otherMembers[0]?.id);
                  setReportOpen(true);
                }}
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                Báo cáo thành viên
              </Button>
            )}
            <Button onClick={() => navigate('/find-mate')}>
              Tìm bạn học mới
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')}>
              <Home className="h-4 w-4" aria-hidden="true" />
              Về trang chủ
            </Button>
          </div>
        </section>

        {/* Danh sách thành viên */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              Thành viên tham gia ({room.members.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {room.members.map((m) => (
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
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <LevelBadge level={m.levelAtMatch} />
                  <span className="text-xs font-semibold text-[#2563EB]">
                    {m.scoreAtMatch}/100
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <ReportMemberModal
        open={reportOpen}
        roomId={roomId}
        members={otherMembers}
        initialUserId={reportUserId}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
