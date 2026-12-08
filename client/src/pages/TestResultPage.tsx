import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Clock, HelpCircle, RotateCcw, Users, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/client';
import { getAttemptApi, ReviewQuestion, SubmittedAttempt } from '../api/tests';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { MathMarkdown } from '../components/MathMarkdown';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import {
  formatDateTimeVN,
  formatDurationSeconds,
  LEVEL_META,
  QuestionLevelType,
} from '../utils/format';

function formatReviewAnswer(q: ReviewQuestion, ans: unknown): string {
  if (ans === null || ans === undefined || ans === '') return 'Bỏ trống';
  if (q.type === 'NUMERIC') return String(ans);
  if (q.type === 'TRUE_FALSE') {
    return String(ans) === 'TRUE' ? 'Đúng' : 'Sai';
  }
  if (Array.isArray(ans)) {
    if (ans.length === 0) return 'Bỏ trống';
    return ans
      .map((k) => {
        const idx = q.options.findIndex((o) => o.key === k);
        return idx >= 0 ? String.fromCharCode(65 + idx) : String(k);
      })
      .join(', ');
  }
  const idx = q.options.findIndex((o) => o.key === ans);
  return idx >= 0 ? String.fromCharCode(65 + idx) : String(ans);
}

export function TestResultPage() {
  const { attemptId = '' } = useParams();
  const navigate = useNavigate();

  const [result, setResult] = useState<SubmittedAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getAttemptApi(attemptId);
        if (!mounted) return;
        if (data.status === 'IN_PROGRESS') {
          navigate(`/tests/${data.subject.code}`, { replace: true });
          return;
        }
        document.title = `Kết quả ${data.subject.name} | StudyMate`;
        setResult(data);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Không thể tải kết quả kiểm tra.'));
        navigate('/', { replace: true });
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [attemptId, navigate]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (loading || !result) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 space-y-4">
          <SkeletonBox className="h-48" />
          <SkeletonBox className="h-64" />
        </main>
      </div>
    );
  }

  const cooldownSecs = result.cooldownEndsAt
    ? Math.max(0, Math.ceil((Date.parse(result.cooldownEndsAt) - nowMs) / 1000))
    : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Tổng quan điểm số và trình độ */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                  {result.subject.code}
                </span>
                <span className="text-xs text-[#64748B]">
                  Nộp lúc {formatDateTimeVN(result.submittedAt)}
                </span>
              </div>
              <h1 className="text-2xl font-bold text-[#0F172A]">
                Kết quả kiểm tra: {result.subject.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="text-sm text-[#64748B]">Xếp loại trình độ:</span>
                <LevelBadge level={result.level} />
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-[12px] border border-blue-100 bg-blue-50/70 px-6 py-4">
              <Award className="h-10 w-10 text-[#2563EB]" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
                  Tổng điểm
                </p>
                <p className="text-3xl font-bold text-[#2563EB]">
                  {result.score}
                  <span className="text-base font-medium text-[#64748B]"> / 100</span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs text-[#64748B]">Câu đúng</p>
              <p className="mt-1 text-xl font-bold text-[#16A34A]">{result.correctCount}</p>
            </div>
            <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs text-[#64748B]">Câu sai</p>
              <p className="mt-1 text-xl font-bold text-[#DC2626]">{result.wrongCount}</p>
            </div>
            <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs text-[#64748B]">Bỏ trống</p>
              <p className="mt-1 text-xl font-bold text-[#64748B]">{result.blankCount}</p>
            </div>
            <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-xs text-[#64748B]">Tỷ lệ hoàn thành</p>
              <p className="mt-1 text-xl font-bold text-[#0F172A]">{result.completionRate}%</p>
            </div>
          </div>

          {/* Thống kê theo từng mức độ */}
          <div className="mt-6">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Thống kê số câu đúng theo từng mức độ
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(['BASIC', 'INTERMEDIATE', 'GOOD', 'ADVANCED'] as QuestionLevelType[]).map((lvl) => {
                const stat = result.levelStats[lvl] ?? { total: 0, correct: 0 };
                return (
                  <div
                    key={lvl}
                    className="rounded-[10px] border border-[#E2E8F0] p-3 flex items-center justify-between"
                  >
                    <LevelBadge level={lvl} />
                    <span className="text-sm font-bold text-[#0F172A]">
                      {stat.correct}/{stat.total}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-5">
            <Button onClick={() => navigate(`/find-mate?subject=${result.subject.code}`)}>
              <Users className="h-4 w-4" aria-hidden="true" />
              Tìm bạn học môn này
            </Button>
            <Button
              variant="outline"
              disabled={cooldownSecs > 0}
              onClick={() => navigate(`/tests/${result.subject.code}`)}
            >
              {cooldownSecs > 0 ? (
                <>
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Làm lại sau {formatDurationSeconds(cooldownSecs)}
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Kiểm tra lại
                </>
              )}
            </Button>
            <Button variant="outline" onClick={() => navigate('/subjects')}>
              Về danh mục môn học
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')}>
              Về trang chủ
            </Button>
          </div>
        </section>

        {/* Xem lại chi tiết từng câu */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#0F172A]">
            Xem lại bài làm ({result.questions.length} câu)
          </h2>

          {result.questions.map((q, idx) => (
            <article
              key={q.id}
              className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#0F172A]">Câu {idx + 1}</span>
                  <LevelBadge level={q.level} />
                  {q.topic && <span className="text-xs text-[#64748B]">· {q.topic}</span>}
                </div>

                {q.isCorrect ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#16A34A]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Chính xác
                  </span>
                ) : q.isBlank ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#64748B]">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Bỏ trống
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-[#DC2626]">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Chưa đúng
                  </span>
                )}
              </div>

              <div className="text-sm text-[#0F172A]">
                <MathMarkdown content={q.content} />
              </div>

              {q.options.length > 0 && q.type !== 'TRUE_FALSE' && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const letter = String.fromCharCode(65 + optIdx);
                    const isCorrectOpt = Array.isArray(q.correctAnswer)
                      ? q.correctAnswer.includes(opt.key)
                      : q.correctAnswer === opt.key;
                    const isUserOpt = Array.isArray(q.userAnswer)
                      ? q.userAnswer.includes(opt.key)
                      : q.userAnswer === opt.key;

                    let boxClass = 'border-[#E2E8F0] bg-[#F8FAFC]';
                    if (isCorrectOpt) {
                      boxClass = 'border-emerald-300 bg-emerald-50';
                    } else if (isUserOpt && !isCorrectOpt) {
                      boxClass = 'border-red-300 bg-red-50';
                    }

                    return (
                      <div key={opt.key} className={`rounded-lg border px-3 py-2 text-xs ${boxClass}`}>
                        <div className="flex items-start gap-2">
                          <span className="font-bold">{letter}.</span>
                          <div className="flex-1">
                            <MathMarkdown content={opt.text} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap gap-4 rounded-lg bg-[#F8FAFC] px-3.5 py-2 text-xs">
                <span>
                  Bạn chọn:{' '}
                  <strong className={q.isCorrect ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                    {formatReviewAnswer(q, q.userAnswer)}
                  </strong>
                </span>
                <span>
                  Đáp án đúng:{' '}
                  <strong className="text-[#16A34A]">
                    {formatReviewAnswer(q, q.correctAnswer)}
                    {q.type === 'NUMERIC' && q.tolerance !== null ? ` (±${q.tolerance})` : ''}
                  </strong>
                </span>
                <span className="text-[#64748B]">Mức độ: {LEVEL_META[q.level].label}</span>
              </div>

              {q.explanation && (
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs text-[#0F172A]">
                  <span className="font-semibold text-[#2563EB]">Lời giải: </span>
                  <MathMarkdown content={q.explanation} className="mt-1" />
                </div>
              )}
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
