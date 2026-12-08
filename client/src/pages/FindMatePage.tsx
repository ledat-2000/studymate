import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ClipboardCheck,
  Loader2,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/client';
import { listSubjectsApi, SubjectItem } from '../api/subjects';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { RoomModeType, useMatchStore } from '../stores/useMatchStore';
import { AUDIENCE_LABELS, formatDurationSeconds } from '../utils/format';
import { useAuthStore } from '../stores/useAuthStore';

export function FindMatePage() {
  const { user } = useAuthStore();
  const {
    presenceStatus,
    activeRoomId,
    activeSearch,
    connected,
    startSearch,
    cancelSearch,
  } = useMatchStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [mode, setMode] = useState<RoomModeType>('ONE_ON_ONE');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    document.title = 'Tìm bạn học | StudyMate';
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await listSubjectsApi();
        if (!mounted) return;
        setSubjects(data);

        const tested = data.filter((s) => s.isSelected && s.latestAttempt !== null);
        const queryCode = searchParams.get('subject')?.trim().toUpperCase();
        const fromQuery = queryCode ? tested.find((s) => s.code === queryCode) : undefined;
        if (fromQuery) {
          setSelectedSubjectId(fromQuery.id);
        } else if (tested.length > 0) {
          setSelectedSubjectId(tested[0].id);
        }
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Không thể tải danh sách môn học.'));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [searchParams]);

  useEffect(() => {
    if (presenceStatus !== 'SEARCHING' || !activeSearch) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [presenceStatus, activeSearch]);

  const testedSubjects = useMemo(
    () => subjects.filter((s) => s.isSelected && s.latestAttempt !== null),
    [subjects]
  );

  const untestedSelectedSubjects = useMemo(
    () => subjects.filter((s) => s.isSelected && s.latestAttempt === null),
    [subjects]
  );

  const chosenSubject = testedSubjects.find((s) => s.id === selectedSubjectId) ?? null;

  const isInRoomOrMatched = presenceStatus === 'IN_ROOM' || presenceStatus === 'MATCHED';
  const isSearching = presenceStatus === 'SEARCHING' && Boolean(activeSearch);

  const elapsedSecs = activeSearch
    ? Math.max(0, Math.floor((nowMs - activeSearch.startedAt) / 1000))
    : 0;

  const handleStartSearch = () => {
    if (!chosenSubject) {
      toast.error('Vui lòng chọn một môn học đã kiểm tra trình độ.');
      return;
    }
    if (isInRoomOrMatched) {
      toast.error('Bạn đang ở trong phòng học, không thể bắt đầu tìm kiếm mới.');
      return;
    }
    startSearch(chosenSubject.id, mode);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Tìm bạn học cùng trình độ</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Hệ thống tự động ghép bạn với người học cùng môn có chênh lệch không quá 10 điểm.
            {user?.audience === 'HIGH_SCHOOL' &&
              ' Để bảo vệ an toàn, học sinh THPT chỉ được ghép với học sinh THPT.'}
          </p>
        </div>

        {/* Cảnh báo nếu đang ở trong phòng */}
        {isInRoomOrMatched && activeRoomId && (
          <section
            role="alert"
            className="flex flex-col gap-3 rounded-[12px] border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#0F172A]">Bạn đang ở trong một phòng học</p>
                <p className="text-sm text-[#64748B]">
                  Hãy quay lại phòng học hiện tại hoặc rời phòng trước khi tìm bạn mới.
                </p>
              </div>
            </div>
            <Button onClick={() => navigate(`/rooms/${activeRoomId}`)}>
              Vào phòng hiện tại
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </section>
        )}

        {loading ? (
          <SkeletonBox className="h-72" />
        ) : isSearching && activeSearch ? (
          /* Trạng thái đang tìm bạn học */
          <section className="rounded-[12px] border border-blue-200 bg-white p-6 text-center shadow-sm sm:p-10 space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
              <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#0F172A]">Đang tìm bạn học…</h2>
              <p className="text-sm text-[#64748B]">
                Môn <strong>{activeSearch.subject.name}</strong> ·{' '}
                {activeSearch.mode === 'ONE_ON_ONE' ? 'Học 1-1 (2 người)' : 'Học nhóm (2–3 người)'}
              </p>
            </div>

            <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
              <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Thời gian đã chờ</p>
                <p className="mt-1 text-2xl font-bold text-[#2563EB]">
                  {formatDurationSeconds(elapsedSecs)}
                </p>
              </div>
              <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Đang tìm cùng môn</p>
                <p className="mt-1 text-2xl font-bold text-[#0F172A]">
                  {activeSearch.searchingCount}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#64748B]">
              <span>Trình độ của bạn:</span>
              <LevelBadge level={activeSearch.level} />
              <span className="font-semibold text-[#0F172A]">
                ({activeSearch.score}/100 điểm)
              </span>
            </div>

            <p className="text-xs text-[#64748B]">
              Bạn có thể chuyển sang trang khác trong lúc chờ — hệ thống vẫn giữ vị trí của bạn trong hàng đợi.
            </p>

            <div className="pt-2">
              <Button variant="danger" onClick={cancelSearch}>
                <X className="h-4 w-4" aria-hidden="true" />
                Hủy tìm kiếm
              </Button>
            </div>
          </section>
        ) : (
          /* Bộ lọc tìm bạn học */
          <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm space-y-6">
            {testedSubjects.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center space-y-3">
                <ClipboardCheck className="mx-auto h-10 w-10 text-[#64748B]" aria-hidden="true" />
                <p className="font-semibold text-[#0F172A]">
                  Bạn chưa có môn học nào đã hoàn thành bài kiểm tra đầu vào
                </p>
                <p className="text-sm text-[#64748B]">
                  Hãy chọn môn học và làm bài kiểm tra đầu vào để hệ thống xác định trình độ trước khi ghép bạn học.
                </p>
                <Button onClick={() => navigate('/subjects')}>Đến danh mục môn học</Button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <label
                    htmlFor="find-subject"
                    className="block text-sm font-semibold text-[#0F172A]"
                  >
                    1. Chọn môn học (chỉ hiển thị môn đã có kết quả kiểm tra)
                  </label>
                  <select
                    id="find-subject"
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    disabled={isInRoomOrMatched}
                    className="w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F172A] focus:border-[#2563EB]"
                  >
                    {testedSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code}) — {s.latestAttempt!.score}/100 điểm
                      </option>
                    ))}
                  </select>

                  {chosenSubject?.latestAttempt && (
                    <div className="flex flex-wrap items-center gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm">
                      <span className="text-[#64748B]">Trình độ hiện tại (tự động từ bài test):</span>
                      <LevelBadge level={chosenSubject.latestAttempt.level} />
                      <span className="font-bold text-[#2563EB]">
                        {chosenSubject.latestAttempt.score}/100 điểm
                      </span>
                      <span className="text-xs text-[#64748B]">
                        · Đối tượng: {user ? AUDIENCE_LABELS[user.audience] : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <span className="block text-sm font-semibold text-[#0F172A]">
                    2. Chọn hình thức học
                  </span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={isInRoomOrMatched}
                      onClick={() => setMode('ONE_ON_ONE')}
                      className={`flex items-start gap-3 rounded-[12px] border p-4 text-left transition-colors ${
                        mode === 'ONE_ON_ONE'
                          ? 'border-[#2563EB] bg-blue-50/70 ring-1 ring-[#2563EB]'
                          : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                      }`}
                    >
                      <User className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#0F172A]">Học 1-1 (2 người)</p>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          Ghép đôi trực tiếp với 1 bạn học cùng trình độ.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={isInRoomOrMatched}
                      onClick={() => setMode('GROUP')}
                      className={`flex items-start gap-3 rounded-[12px] border p-4 text-left transition-colors ${
                        mode === 'GROUP'
                          ? 'border-[#2563EB] bg-blue-50/70 ring-1 ring-[#2563EB]'
                          : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                      }`}
                    >
                      <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#0EA5E9]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#0F172A]">Học nhóm (2–3 người)</p>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          Ưu tiên phòng 3 người; nếu sau 60 giây chưa đủ 3 sẽ ghép phòng 2 người.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-[#64748B]">
                    {connected
                      ? 'Kết nối thời gian thực đang sẵn sàng.'
                      : 'Đang thiết lập kết nối thời gian thực…'}
                  </p>
                  <Button
                    size="lg"
                    disabled={isInRoomOrMatched || !chosenSubject}
                    onClick={handleStartSearch}
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Bắt đầu tìm kiếm
                  </Button>
                </div>
              </>
            )}

            {/* Môn đã chọn nhưng chưa kiểm tra: hiển thị mờ kèm nút Làm bài kiểm tra */}
            {untestedSelectedSubjects.length > 0 && (
              <div className="border-t border-[#E2E8F0] pt-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Môn đã chọn nhưng chưa làm bài kiểm tra đầu vào
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {untestedSelectedSubjects.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E2E8F0] bg-slate-50/70 p-3 opacity-75"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">{s.name}</p>
                        <p className="text-xs text-[#64748B]">Chưa có điểm trình độ</p>
                      </div>
                      <Link
                        to={`/tests/${s.code}`}
                        className="shrink-0 rounded-lg bg-white border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
                      >
                        Làm bài kiểm tra
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
