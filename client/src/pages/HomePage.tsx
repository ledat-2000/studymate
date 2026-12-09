import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Circle, ClipboardCheck, Clock, Play, Users } from 'lucide-react';
import { getMyAttemptsApi } from '../api/auth';
import { getMySessionsApi, StudySessionSummary } from '../api/rooms';
import { listSubjectsApi, SubjectItem } from '../api/subjects';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { useAuthStore } from '../stores/useAuthStore';
import {
  AUDIENCE_LABELS,
  formatDateTimeVN,
  formatDurationSeconds,
  QuestionLevelType,
} from '../utils/format';

type AttemptHistoryItem = Awaited<ReturnType<typeof getMyAttemptsApi>>[number];

export function HomePage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [attempts, setAttempts] = useState<AttemptHistoryItem[]>([]);
  const [sessions, setSessions] = useState<StudySessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    document.title = 'Trang chủ | StudyMate';
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [subjData, attemptData, sessionData] = await Promise.all([
          listSubjectsApi(),
          getMyAttemptsApi(),
          getMySessionsApi(),
        ]);
        if (!mounted) return;
        setSubjects(subjData);
        setAttempts(attemptData);
        setSessions(sessionData);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const selectedSubjects = subjects.filter((s) => s.isSelected);
  const hasSelected = selectedSubjects.length > 0;
  const hasCompletedTest = attempts.length > 0;
  const hasJoinedSession = sessions.length > 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Khu vực chào mừng nổi bật */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                {user ? AUDIENCE_LABELS[user.audience] : ''}
                {user?.school ? ` · ${user.school}` : ''}
              </p>
              <h1 className="text-2xl font-bold sm:text-3xl">
                Xin chào, {user?.fullName}!
              </h1>
              <p className="max-w-xl text-sm text-blue-50 sm:text-base">
                StudyMate – Learn Together, Grow Together. Chọn môn học quan tâm và hoàn thành bài kiểm tra đầu vào để xác định trình độ của bạn.
              </p>
            </div>
            <div className="shrink-0 flex flex-wrap gap-3">
              <Link
                to="/find-mate"
                className="inline-flex items-center gap-2 rounded-[12px] bg-white px-5 py-3 text-sm font-semibold text-[#2563EB] shadow-sm hover:bg-blue-50 transition-colors"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                Tìm bạn học ngay
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/subjects"
                className="inline-flex items-center gap-2 rounded-[12px] border border-white/40 bg-white/10 px-4 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Danh mục môn học
              </Link>
            </div>
          </div>
        </section>

        {/* Hướng dẫn các bước cho người mới */}
        {!loading && (!hasSelected || !hasCompletedTest || !hasJoinedSession) && (
          <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Bắt đầu cùng StudyMate
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Hoàn thành các bước bên dưới để ghi nhận trình độ môn học của bạn.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div
                className={`flex items-start gap-3 rounded-[12px] border p-4 ${
                  hasSelected ? 'border-emerald-200 bg-emerald-50/50' : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                {hasSelected ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Bước 1: Chọn môn học
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {hasSelected
                      ? `Bạn đã chọn ${selectedSubjects.length} môn học.`
                      : 'Chọn một hoặc nhiều môn học bạn muốn ôn tập.'}
                  </p>
                  {!hasSelected && (
                    <Link
                      to="/subjects"
                      className="inline-block pt-1 text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Chọn môn học ngay →
                    </Link>
                  )}
                </div>
              </div>

              <div
                className={`flex items-start gap-3 rounded-[12px] border p-4 ${
                  hasCompletedTest
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                {hasCompletedTest ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#64748B]" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Bước 2: Làm bài kiểm tra
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {hasCompletedTest
                      ? `Bạn đã hoàn thành ${attempts.length} bài kiểm tra.`
                      : 'Làm bài kiểm tra 20 câu (25 phút) để xác định trình độ.'}
                  </p>
                </div>
              </div>

              <div
                className={`flex items-start gap-3 rounded-[12px] border p-4 ${
                  hasJoinedSession ? 'border-emerald-200 bg-emerald-50/50' : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                {hasJoinedSession ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#64748B]" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Bước 3: Tìm bạn học
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {hasJoinedSession
                      ? `Bạn đã tham gia ${sessions.length} buổi học cùng bạn học.`
                      : 'Ghép tự động với bạn học cùng môn có trình độ tương đương (chênh ≤ 10 điểm).'}
                  </p>
                  {!hasJoinedSession && hasCompletedTest && (
                    <Link
                      to="/find-mate"
                      className="inline-block pt-1 text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Tìm bạn học ngay →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Môn học của tôi */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0F172A]">Môn học của tôi</h2>
            <Link to="/subjects" className="text-sm font-medium text-[#2563EB] hover:underline">
              Quản lý môn học →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <SkeletonBox className="h-44" />
              <SkeletonBox className="h-44" />
              <SkeletonBox className="h-44" />
            </div>
          ) : selectedSubjects.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#E2E8F0] bg-white p-8 text-center">
              <BookOpen className="mx-auto h-10 w-10 text-[#64748B]" aria-hidden="true" />
              <p className="mt-3 font-medium text-[#0F172A]">Bạn chưa chọn môn học nào</p>
              <p className="mt-1 text-sm text-[#64748B]">
                Hãy chọn môn học để làm bài kiểm tra đánh giá trình độ.
              </p>
              <Button className="mt-4" onClick={() => navigate('/subjects')}>
                Chọn môn học ngay
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {selectedSubjects.map((subject) => {
                const cooldownSecs = subject.cooldownEndsAt
                  ? Math.max(0, Math.ceil((Date.parse(subject.cooldownEndsAt) - nowMs) / 1000))
                  : 0;
                const cooldownMins = Math.ceil(cooldownSecs / 60);

                return (
                  <article
                    key={subject.id}
                    className="flex flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#64748B]">
                          {subject.code}
                        </span>
                        {subject.latestAttempt && (
                          <LevelBadge level={subject.latestAttempt.level} />
                        )}
                      </div>
                      <h3 className="mt-3 text-base font-bold text-[#0F172A]">{subject.name}</h3>
                      <p className="mt-1 text-xs text-[#64748B] line-clamp-2">
                        {subject.description}
                      </p>

                      {subject.latestAttempt ? (
                        <div className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]">
                          Điểm gần nhất:{' '}
                          <strong className="text-[#2563EB]">
                            {subject.latestAttempt.score}/100
                          </strong>{' '}
                          <span className="text-[#64748B]">
                            ({formatDateTimeVN(subject.latestAttempt.submittedAt)})
                          </span>
                        </div>
                      ) : (
                        <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          Chưa có kết quả kiểm tra đầu vào
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {subject.inProgressAttemptId ? (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => navigate(`/tests/${subject.code}`)}
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Tiếp tục bài đang làm
                        </Button>
                      ) : subject.latestAttempt ? (
                        <>
                          <Button
                            size="sm"
                            className="flex-1"
                            onClick={() => navigate(`/find-mate?subject=${subject.code}`)}
                          >
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            Tìm bạn
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            disabled={cooldownSecs > 0}
                            onClick={() => navigate(`/tests/${subject.code}`)}
                          >
                            {cooldownSecs > 0 ? `Chờ ${cooldownMins}p` : 'Kiểm tra lại'}
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => navigate(`/tests/${subject.code}`)}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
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

        {/* Lịch sử kiểm tra gần đây */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#0F172A]">Kết quả kiểm tra gần đây</h2>
          {loading ? (
            <SkeletonBox className="h-32" />
          ) : attempts.length === 0 ? (
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
              Chưa có bài kiểm tra nào được nộp.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Môn học</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Điểm</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Trình độ</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Ngày nộp</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {attempts.slice(0, 8).map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-[#0F172A]">
                        {att.subject.name}{' '}
                        <span className="text-xs text-[#64748B]">({att.subject.code})</span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#2563EB]">
                        {att.score}/100
                      </td>
                      <td className="px-4 py-3">
                        <LevelBadge level={att.level as QuestionLevelType} />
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
                          className="font-medium text-[#2563EB] hover:underline"
                        >
                          Xem bài làm
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Buổi học gần đây (Mục XIII.5) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0F172A]">Buổi học gần đây</h2>
            <Link to="/profile" className="text-sm font-medium text-[#2563EB] hover:underline">
              Xem toàn bộ hồ sơ →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SkeletonBox className="h-32" />
              <SkeletonBox className="h-32" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
              Bạn chưa có buổi học nào.{' '}
              <Link to="/find-mate" className="font-semibold text-[#2563EB] hover:underline">
                Tìm bạn học ngay
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {sessions.slice(0, 4).map((ses) => {
                const isActiveJoinable = ses.status === 'ACTIVE' && !ses.leftAt;
                return (
                  <article
                    key={ses.id}
                    className="flex flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                          {ses.subject.code}
                        </span>
                        <span
                          className={`rounded-lg px-2.5 py-0.5 text-xs font-medium ${
                            ses.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-[#16A34A]'
                              : 'bg-slate-100 text-[#64748B]'
                          }`}
                        >
                          {ses.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã kết thúc'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#0F172A]">{ses.name}</h3>
                      <p className="text-xs text-[#64748B]">
                        {formatDateTimeVN(ses.createdAt)} · Thời lượng:{' '}
                        <strong className="text-[#0F172A]">
                          {formatDurationSeconds(ses.durationSeconds)}
                        </strong>
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        Thành viên: {ses.members.map((m) => m.fullName).join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {isActiveJoinable ? (
                        <Button size="sm" onClick={() => navigate(`/rooms/${ses.id}`)}>
                          Vào lại phòng học
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/history/${ses.id}`)}
                          >
                            Xem lại bảng & chat
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => navigate(`/rooms/${ses.id}/summary`)}
                          >
                            Tổng kết
                          </Button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
