import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorDetails, getApiErrorMessage } from '../api/client';
import {
  InProgressAttempt,
  saveAnswerApi,
  startTestApi,
  submitAttemptApi,
} from '../api/tests';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { MathMarkdown } from '../components/MathMarkdown';
import { Modal } from '../components/Modal';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { formatDurationSeconds } from '../utils/format';

function isAnswerFilled(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') return val.trim() !== '';
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

export function TestTakingPage() {
  const { subjectCode = '' } = useParams();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState<InProgressAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{
    message: string;
    cooldownEndsAt?: string;
  } | null>(null);

  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const autoSubmittedRef = useRef(false);
  const numericDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!subjectCode) return;

    let active = true;
    setLoading(true);
    (async () => {
      try {
        const data = await startTestApi(subjectCode);
        if (!active) return;

        document.title = `Kiểm tra ${data.subject.name} | StudyMate`;
        setAttempt(data);
        setAnswers(data.answers ?? {});
        setFlaggedIds(data.flaggedIds ?? []);

        const offset = Date.parse(data.serverNow) - Date.now();
        setClockOffsetMs(offset);
        const initialRemaining = Math.max(
          0,
          Math.floor((Date.parse(data.expiresAt) - (Date.now() + offset)) / 1000)
        );
        setRemainingSeconds(initialRemaining);
      } catch (err) {
        if (!active) return;
        const msg = getApiErrorMessage(err, 'Không thể bắt đầu bài kiểm tra.');
        const details = getApiErrorDetails<{ cooldownEndsAt?: string }>(err);
        setErrorState({
          message: msg,
          cooldownEndsAt: details?.cooldownEndsAt,
        });
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [subjectCode]);

  const handleSubmitTest = useCallback(
    async (isAuto = false) => {
      if (!attempt || submitting) return;
      setSubmitting(true);
      try {
        if (numericDebounceRef.current) {
          window.clearTimeout(numericDebounceRef.current);
          numericDebounceRef.current = null;
        }
        const res = await submitAttemptApi(attempt.id, answers);
        if (res.lateRejected && res.message) {
          toast.error(res.message);
        } else if (isAuto) {
          toast.success('Đã hết thời gian! Hệ thống tự động nộp bài của bạn.');
        } else {
          toast.success('Đã nộp bài thành công!');
        }
        navigate(`/results/${attempt.id}`, { replace: true });
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Không thể nộp bài.'));
        setSubmitting(false);
      }
    },
    [attempt, answers, submitting, navigate]
  );

  // Đồng hồ đếm ngược đồng bộ theo giờ server
  useEffect(() => {
    if (!attempt) return;
    const expiresMs = Date.parse(attempt.expiresAt);

    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const secs = Math.max(0, Math.floor((expiresMs - serverNow) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmitTest(true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [attempt, clockOffsetMs, handleSubmitTest]);

  // Đếm ngược thời gian chờ làm lại nếu bị chặn cooldown
  const [cooldownTick, setCooldownTick] = useState(0);
  useEffect(() => {
    if (!errorState?.cooldownEndsAt) return;
    const id = window.setInterval(() => setCooldownTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [errorState?.cooldownEndsAt]);

  const cooldownRemaining = useMemo(() => {
    if (!errorState?.cooldownEndsAt) return 0;
    void cooldownTick;
    return Math.max(0, Math.ceil((Date.parse(errorState.cooldownEndsAt) - Date.now()) / 1000));
  }, [errorState?.cooldownEndsAt, cooldownTick]);

  const persistSingleAnswer = async (questionId: string, answer: unknown) => {
    if (!attempt) return;
    setSaveState('saving');
    try {
      await saveAnswerApi(attempt.id, { questionId, answer });
      setSaveState('saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không lưu được đáp án, đang thử lại...'));
    }
  };

  const handleSelectSingle = (questionId: string, key: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: key }));
    void persistSingleAnswer(questionId, key);
  };

  const handleToggleMultiple = (questionId: string, key: string) => {
    const current = Array.isArray(answers[questionId]) ? (answers[questionId] as string[]) : [];
    const next = current.includes(key)
      ? current.filter((item) => item !== key)
      : [...current, key];
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    void persistSingleAnswer(questionId, next);
  };

  const handleNumericChange = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    if (numericDebounceRef.current) {
      window.clearTimeout(numericDebounceRef.current);
    }
    numericDebounceRef.current = window.setTimeout(() => {
      void persistSingleAnswer(questionId, value);
    }, 350);
  };

  const handleToggleFlag = async (questionId: string) => {
    if (!attempt) return;
    const nextFlagged = flaggedIds.includes(questionId)
      ? flaggedIds.filter((id) => id !== questionId)
      : [...flaggedIds, questionId];
    setFlaggedIds(nextFlagged);
    setSaveState('saving');
    try {
      await saveAnswerApi(attempt.id, { flaggedIds: nextFlagged });
      setSaveState('saved');
    } catch {
      // Giữ trạng thái cục bộ
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 space-y-4">
          <SkeletonBox className="h-16" />
          <SkeletonBox className="h-80" />
        </main>
      </div>
    );
  }

  if (errorState || !attempt) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <Navbar />
        <main className="mx-auto max-w-xl px-4 py-12">
          <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 text-center shadow-sm sm:p-8 space-y-4">
            <AlertTriangle className="mx-auto h-12 w-12 text-[#F59E0B]" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#0F172A]">Chưa thể bắt đầu bài kiểm tra</h1>
            <p className="text-sm text-[#64748B]">{errorState?.message}</p>
            {cooldownRemaining > 0 && (
              <div className="rounded-[10px] bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                Thời gian chờ còn lại: {formatDurationSeconds(cooldownRemaining)}
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Button variant="outline" onClick={() => navigate('/subjects')}>
                Về danh mục môn học
              </Button>
              {cooldownRemaining === 0 && errorState?.cooldownEndsAt && (
                <Button
                  onClick={() => {
                    setErrorState(null);
                    setLoading(true);
                    window.location.reload();
                  }}
                >
                  Thử bắt đầu lại
                </Button>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  const questions = attempt.questions;
  const currentQ = questions[currentIndex];
  const answeredCount = questions.filter((q) => isAnswerFilled(answers[q.id])).length;
  const blankCount = questions.length - answeredCount;
  const progressPercent = Math.round((answeredCount / questions.length) * 100);
  const isFlagged = flaggedIds.includes(currentQ.id);
  const isLowTime = remainingSeconds <= 120;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 space-y-5">
        {/* Thanh đầu trang làm bài */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#2563EB]">
                  {attempt.subject.code}
                </span>
                <h1 className="text-lg font-bold text-[#0F172A]">{attempt.subject.name}</h1>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Đã trả lời {answeredCount}/{questions.length} câu ({progressPercent}%)
                {saveState === 'saving' && ' · Đang lưu...'}
                {saveState === 'saved' && ' · Đã tự động lưu'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div
                aria-live="off"
                className={`inline-flex items-center gap-2 rounded-[10px] border px-3.5 py-2 text-sm font-bold ${
                  isLowTime
                    ? 'border-red-200 bg-red-50 text-[#DC2626]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
                }`}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>{formatDurationSeconds(remainingSeconds)}</span>
              </div>

              <Button onClick={() => setConfirmSubmitOpen(true)} loading={submitting}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Nộp bài
              </Button>
            </div>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#2563EB] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_280px]">
          {/* Nội dung câu hỏi hiện tại */}
          <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#2563EB]">
                    Câu {currentIndex + 1}/{questions.length}
                  </span>
                  <LevelBadge level={currentQ.level} />
                  {currentQ.topic && (
                    <span className="text-xs text-[#64748B]">· {currentQ.topic}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleFlag(currentQ.id)}
                  aria-pressed={isFlagged}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isFlagged
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  {isFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}
                </button>
              </div>

              <div className="mt-4 text-base text-[#0F172A]">
                <MathMarkdown content={currentQ.content} />
              </div>

              {currentQ.imageUrl && (
                <div className="mt-4">
                  <img
                    src={currentQ.imageUrl}
                    alt={`Hình minh họa câu ${currentIndex + 1}`}
                    className="max-h-72 rounded-lg border border-[#E2E8F0] object-contain"
                  />
                </div>
              )}

              {/* Vùng chọn / nhập đáp án */}
              <div className="mt-6 space-y-2.5">
                {currentQ.type === 'SINGLE_CHOICE' &&
                  currentQ.options.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const selected = answers[currentQ.id] === opt.key;
                    return (
                      <label
                        key={opt.key}
                        className={`flex cursor-pointer items-start gap-3 rounded-[10px] border p-3.5 transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-blue-50/70'
                            : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${currentQ.id}`}
                          value={opt.key}
                          checked={selected}
                          onChange={() => handleSelectSingle(currentQ.id, opt.key)}
                          className="mt-1 h-4 w-4 accent-[#2563EB]"
                        />
                        <span className="font-semibold text-[#0F172A]">{letter}.</span>
                        <div className="flex-1 text-sm text-[#0F172A]">
                          <MathMarkdown content={opt.text} />
                        </div>
                      </label>
                    );
                  })}

                {currentQ.type === 'MULTIPLE_CHOICE' && (
                  <>
                    <p className="text-xs font-medium text-[#64748B]">
                      (Chọn tất cả đáp án đúng)
                    </p>
                    {currentQ.options.map((opt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      const arr = Array.isArray(answers[currentQ.id])
                        ? (answers[currentQ.id] as string[])
                        : [];
                      const checked = arr.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex cursor-pointer items-start gap-3 rounded-[10px] border p-3.5 transition-colors ${
                            checked
                              ? 'border-[#2563EB] bg-blue-50/70'
                              : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleMultiple(currentQ.id, opt.key)}
                            className="mt-1 h-4 w-4 rounded accent-[#2563EB]"
                          />
                          <span className="font-semibold text-[#0F172A]">{letter}.</span>
                          <div className="flex-1 text-sm text-[#0F172A]">
                            <MathMarkdown content={opt.text} />
                          </div>
                        </label>
                      );
                    })}
                  </>
                )}

                {currentQ.type === 'TRUE_FALSE' &&
                  currentQ.options.map((opt) => {
                    const selected = answers[currentQ.id] === opt.key;
                    return (
                      <label
                        key={opt.key}
                        className={`flex cursor-pointer items-center gap-3 rounded-[10px] border p-3.5 transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-blue-50/70'
                            : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${currentQ.id}`}
                          value={opt.key}
                          checked={selected}
                          onChange={() => handleSelectSingle(currentQ.id, opt.key)}
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        <span className="text-sm font-medium text-[#0F172A]">{opt.text}</span>
                      </label>
                    );
                  })}

                {currentQ.type === 'NUMERIC' && (
                  <div className="space-y-2">
                    <label
                      htmlFor={`num-${currentQ.id}`}
                      className="block text-sm font-medium text-[#0F172A]"
                    >
                      Nhập kết quả số (hỗ trợ dấu chấm hoặc dấu phẩy thập phân):
                    </label>
                    <input
                      id={`num-${currentQ.id}`}
                      type="text"
                      inputMode="decimal"
                      value={
                        typeof answers[currentQ.id] === 'string' ||
                        typeof answers[currentQ.id] === 'number'
                          ? String(answers[currentQ.id])
                          : ''
                      }
                      onChange={(e) => handleNumericChange(currentQ.id, e.target.value)}
                      onBlur={(e) => persistSingleAnswer(currentQ.id, e.target.value)}
                      placeholder="Ví dụ: 2.5 hoặc -1"
                      className="w-full max-w-xs rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
              <Button
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Câu trước
              </Button>

              {currentIndex < questions.length - 1 ? (
                <Button onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}>
                  Câu tiếp theo
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button onClick={() => setConfirmSubmitOpen(true)}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Hoàn tất & Nộp bài
                </Button>
              )}
            </div>
          </section>

          {/* Bảng danh sách câu hỏi nhảy nhanh */}
          <aside className="rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm h-fit">
            <h2 className="text-sm font-bold text-[#0F172A]">Danh sách câu hỏi</h2>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const answered = isAnswerFilled(answers[q.id]);
                const flagged = flaggedIds.includes(q.id);
                const active = idx === currentIndex;

                let btnClass = 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50';
                if (answered) {
                  btnClass = 'border-blue-300 bg-blue-50 text-[#2563EB] font-semibold';
                }
                if (flagged) {
                  btnClass = 'border-amber-400 bg-amber-50 text-amber-800 font-semibold';
                }
                if (active) {
                  btnClass += ' ring-2 ring-[#2563EB] ring-offset-1';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Câu ${idx + 1}${answered ? ', đã trả lời' : ''}${flagged ? ', đánh dấu xem lại' : ''}`}
                    className={`relative flex h-10 items-center justify-center rounded-lg border text-sm transition-all ${btnClass}`}
                  >
                    {idx + 1}
                    {flagged && (
                      <span
                        className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#F59E0B]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-blue-300 bg-blue-50" />
                <span>Đã trả lời ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#E2E8F0] bg-white" />
                <span>Chưa trả lời ({blankCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-amber-400 bg-amber-50" />
                <span>Đánh dấu xem lại ({flaggedIds.length})</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Hộp xác nhận nộp bài */}
      <Modal
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        title="Xác nhận nộp bài kiểm tra"
      >
        <div className="space-y-4">
          {blankCount > 0 ? (
            <p className="rounded-[10px] border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              Bạn còn <strong>{blankCount} câu chưa trả lời</strong> (các câu bỏ trống sẽ tính 0 điểm). Bạn có chắc chắn muốn nộp bài ngay bây giờ không?
            </p>
          ) : (
            <p className="text-sm text-[#0F172A]">
              Bạn đã trả lời đầy đủ tất cả {questions.length} câu hỏi. Sau khi nộp bài, hệ thống sẽ chấm điểm và xếp loại trình độ của bạn.
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              autoFocus
              onClick={() => setConfirmSubmitOpen(false)}
              disabled={submitting}
            >
              Quay lại làm tiếp
            </Button>
            <Button onClick={() => handleSubmitTest(false)} loading={submitting}>
              Xác nhận nộp bài
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
