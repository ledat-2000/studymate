import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Eye,
  GraduationCap,
  KeyRound,
  Mail,
  School,
  ShieldOff,
  Timer,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/client';
import {
  FullProfilePayload,
  getMyFullProfileApi,
  unblockUserApi,
} from '../api/auth';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { AUDIENCE_LABELS, formatDateTimeVN, formatDurationSeconds } from '../utils/format';

export function ProfilePage() {
  const navigate = useNavigate();
  const [data, setData] = useState<FullProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadProfile = useCallback(async () => {
    try {
      const payload = await getMyFullProfileApi();
      setData(payload);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải thông tin hồ sơ.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Hồ sơ cá nhân | StudyMate';
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleUnblock = async (userId: string, fullName: string) => {
    try {
      await unblockUserApi(userId);
      toast.success(`Đã bỏ chặn ${fullName}.`);
      await loadProfile();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể bỏ chặn người dùng.'));
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
          <SkeletonBox className="h-44" />
          <SkeletonBox className="h-32" />
          <SkeletonBox className="h-64" />
        </main>
      </div>
    );
  }

  const { user, subjects, attempts, sessions, blockedUsers, stats } = data;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Thông tin cá nhân */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center min-w-0">
              <Avatar fullName={user.fullName} avatarUrl={user.avatarUrl} size="lg" />
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-[#0F172A] break-words">
                    {user.fullName}
                  </h1>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                    @{user.username}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                    {user.email}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                    {AUDIENCE_LABELS[user.audience]}
                  </span>
                  {user.school && (
                    <span className="inline-flex items-center gap-1.5">
                      <School className="h-4 w-4 text-[#0EA5E9]" aria-hidden="true" />
                      {user.school}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                    Tham gia: {formatDateTimeVN(user.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <Button variant="outline" onClick={() => navigate('/change-password')}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Đổi mật khẩu
              </Button>
              <Button onClick={() => navigate('/profile/edit')}>
                <Edit3 className="h-4 w-4" aria-hidden="true" />
                Chỉnh sửa hồ sơ
              </Button>
            </div>
          </div>
        </section>

        {/* Thống kê thật */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-blue-50 text-[#2563EB] shrink-0">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Tổng số buổi học</p>
              <p className="text-2xl font-bold text-[#0F172A]">{stats.totalSessions}</p>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-sky-50 text-[#0EA5E9] shrink-0">
              <Timer className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Tổng thời gian học</p>
              <p className="text-2xl font-bold text-[#0F172A]">
                {formatDurationSeconds(stats.totalStudySeconds)}
              </p>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-emerald-50 text-[#16A34A] shrink-0">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Bài kiểm tra đã hoàn thành</p>
              <p className="text-2xl font-bold text-[#0F172A]">{stats.totalAttempts}</p>
            </div>
          </div>
        </section>

        {/* Danh sách môn học đã chọn */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
              <BookOpen className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
              Môn học đã chọn ({subjects.length})
            </h2>
            <Link to="/subjects" className="text-sm font-medium text-[#2563EB] hover:underline">
              Quản lý môn học →
            </Link>
          </div>

          {subjects.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
              Bạn chưa chọn môn học nào.{' '}
              <Link to="/subjects" className="font-semibold text-[#2563EB] hover:underline">
                Chọn môn học ngay
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {subjects.map((sub) => {
                const cooldownSecs = sub.cooldownEndsAt
                  ? Math.max(0, Math.ceil((Date.parse(sub.cooldownEndsAt) - nowMs) / 1000))
                  : 0;
                const cooldownMins = Math.ceil(cooldownSecs / 60);

                return (
                  <article
                    key={sub.id}
                    className="flex flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#64748B]">
                          {sub.code}
                        </span>
                        {sub.latestLevel && <LevelBadge level={sub.latestLevel} />}
                      </div>
                      <h3 className="text-base font-bold text-[#0F172A]">{sub.name}</h3>
                      {sub.attemptCount > 0 ? (
                        <div className="rounded-lg bg-[#F8FAFC] p-3 text-xs space-y-1 text-[#0F172A]">
                          <p>
                            Điểm gần nhất:{' '}
                            <strong className="text-[#2563EB]">{sub.latestScore}/100</strong>
                          </p>
                          <p className="text-[#64748B]">
                            Số lần kiểm tra: <strong>{sub.attemptCount}</strong> · Gần nhất:{' '}
                            {formatDateTimeVN(sub.latestSubmittedAt)}
                          </p>
                        </div>
                      ) : (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          Chưa làm bài kiểm tra đầu vào
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {sub.latestScore !== null ? (
                        <>
                          <Button
                            size="sm"
                            className="flex-1"
                            onClick={() => navigate(`/find-mate?subject=${sub.code}`)}
                          >
                            Tìm bạn học
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            disabled={cooldownSecs > 0}
                            onClick={() => navigate(`/tests/${sub.code}`)}
                          >
                            {cooldownSecs > 0 ? `Chờ ${cooldownMins}p` : 'Kiểm tra lại'}
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => navigate(`/tests/${sub.code}`)}
                        >
                          Làm bài kiểm tra
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Lịch sử kết quả kiểm tra */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
            <ClipboardList className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
            Lịch sử kết quả kiểm tra ({attempts.length})
          </h2>

          {attempts.length === 0 ? (
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
              Bạn chưa hoàn thành bài kiểm tra đầu vào nào.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Bảng lịch sử kết quả kiểm tra"
              className="overflow-x-auto rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm"
            >
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Môn học</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Điểm</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Trình độ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Ngày nộp</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {attempts.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-[#0F172A]">
                        {att.subject.name}{' '}
                        <span className="text-xs text-[#64748B]">({att.subject.code})</span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#2563EB]">
                        {att.score}/100
                      </td>
                      <td className="px-4 py-3">
                        <LevelBadge level={att.level} />
                      </td>
                      <td className="px-4 py-3 text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDateTimeVN(att.submittedAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/results/${att.id}`}
                          className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                          Xem lại bài làm
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Lịch sử buổi học */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
            <Users className="h-5 w-5 text-[#0EA5E9]" aria-hidden="true" />
            Lịch sử buổi học ({sessions.length})
          </h2>

          {sessions.length === 0 ? (
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
              Bạn chưa tham gia buổi học nhóm nào.{' '}
              <Link to="/find-mate" className="font-semibold text-[#2563EB] hover:underline">
                Tìm bạn học ngay
              </Link>
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Bảng lịch sử buổi học"
              className="overflow-x-auto rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm"
            >
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Phòng & Môn học</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Ngày học</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Thời lượng</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Thành viên</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-right">Xem lại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {sessions.map((ses) => {
                    const isActiveJoinable = ses.status === 'ACTIVE' && !ses.leftAt;
                    return (
                      <tr key={ses.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#0F172A]">{ses.subject.name}</p>
                          <p className="text-xs text-[#64748B]">
                            #{ses.code} · {ses.mode === 'ONE_ON_ONE' ? '1-1' : 'Nhóm'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">
                          {formatDateTimeVN(ses.createdAt)}
                        </td>
                        <td className="px-4 py-3 font-medium text-[#0F172A]">
                          {formatDurationSeconds(ses.durationSeconds)}
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">
                          {ses.members.map((m) => m.fullName).join(', ')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isActiveJoinable ? (
                            <Link
                              to={`/rooms/${ses.id}`}
                              className="font-semibold text-[#16A34A] hover:underline"
                            >
                              Vào lại phòng
                            </Link>
                          ) : (
                            <Link
                              to={`/history/${ses.id}`}
                              className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                              Xem bảng & chat
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Người dùng đã chặn */}
        {blockedUsers.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
              <ShieldOff className="h-5 w-5 text-[#64748B]" aria-hidden="true" />
              Danh sách người dùng đã chặn ({blockedUsers.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {blockedUsers.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar fullName={b.fullName} avatarUrl={b.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {b.fullName}
                      </p>
                      <p className="truncate text-xs text-[#64748B]">@{b.username}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleUnblock(b.id, b.fullName)}
                  >
                    Bỏ chặn
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
