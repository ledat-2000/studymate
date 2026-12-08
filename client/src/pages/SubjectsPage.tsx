import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Atom,
  BookMarked,
  BookOpen,
  Calculator,
  Check,
  ClipboardCheck,
  Clock,
  Code2,
  Coins,
  Compass,
  Cpu,
  Dna,
  Feather,
  Flag,
  FlaskConical,
  GitBranch,
  Globe,
  GraduationCap,
  Grid3x3,
  Landmark,
  Languages,
  MessageSquare,
  Orbit,
  Play,
  Scale,
  Search,
  Sigma,
  Sparkles,
  Terminal,
  TestTube2,
  Users,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/client';
import {
  listSubjectsApi,
  selectSubjectApi,
  SubjectItem,
  unselectSubjectApi,
} from '../api/subjects';
import { Button } from '../components/Button';
import { LevelBadge } from '../components/LevelBadge';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import {
  CATEGORY_LABELS,
  formatDateTimeVN,
  normalizeVietnamese,
  SubjectCategoryType,
} from '../utils/format';

const ICON_MAP: Record<string, typeof BookOpen> = {
  Sigma,
  Compass,
  Activity,
  Grid3x3,
  Atom,
  Zap,
  Sparkles,
  FlaskConical,
  Cpu,
  Terminal,
  Code2,
  GitBranch,
  Scale,
  Coins,
  Landmark,
  Flag,
  BookMarked,
  Calculator,
  Feather,
  GraduationCap,
  Orbit,
  TestTube2,
  Dna,
  Languages,
  MessageSquare,
  Globe,
  BookOpen,
};

const CATEGORY_ORDER: SubjectCategoryType[] = ['UNIVERSITY', 'HIGH_SCHOOL', 'LANGUAGE'];

export function SubjectsPage() {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | SubjectCategoryType>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    document.title = 'Danh mục môn học | StudyMate';
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await listSubjectsApi();
        if (mounted) setSubjects(data);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Không thể tải danh sách môn học.'));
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

  const filteredSubjects = useMemo(() => {
    const q = normalizeVietnamese(search);
    return subjects.filter((s) => {
      if (selectedCategory !== 'ALL' && s.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = normalizeVietnamese(`${s.name} ${s.code} ${s.group} ${s.description}`);
      return hay.includes(q);
    });
  }, [subjects, search, selectedCategory]);

  const groupedByCategory = useMemo(() => {
    return CATEGORY_ORDER.map((category) => {
      const catSubjects = filteredSubjects.filter((s) => s.category === category);
      const groupsMap = new Map<string, SubjectItem[]>();
      for (const s of catSubjects) {
        const list = groupsMap.get(s.group) ?? [];
        list.push(s);
        groupsMap.set(s.group, list);
      }
      return {
        category,
        label: CATEGORY_LABELS[category],
        groups: Array.from(groupsMap.entries()),
      };
    }).filter((c) => c.groups.length > 0);
  }, [filteredSubjects]);

  const handleToggleSelect = async (subject: SubjectItem) => {
    setBusyId(subject.id);
    try {
      if (subject.isSelected) {
        await unselectSubjectApi(subject.id);
        setSubjects((prev) =>
          prev.map((s) => (s.id === subject.id ? { ...s, isSelected: false } : s))
        );
        toast.success(`Đã bỏ chọn môn ${subject.name}.`);
      } else {
        await selectSubjectApi(subject.id);
        setSubjects((prev) =>
          prev.map((s) => (s.id === subject.id ? { ...s, isSelected: true } : s))
        );
        toast.success(`Đã chọn môn ${subject.name}.`);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể cập nhật lựa chọn môn học.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Danh mục môn học</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Chọn môn học bạn quan tâm và làm bài kiểm tra đầu vào để xác định trình độ.
            </p>
          </div>
          <div className="text-sm text-[#64748B]">
            Đã chọn:{' '}
            <strong className="text-[#2563EB]">
              {subjects.filter((s) => s.isSelected).length} môn
            </strong>
          </div>
        </div>

        {/* Thanh tìm kiếm và lọc danh mục */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm space-y-4">
          <search>
            <label htmlFor="subject-search" className="sr-only">
              Tìm kiếm môn học
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                id="subject-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm môn học theo tên hoặc mã (ví dụ: giai tich, GT1, tieng anh...)"
                className="w-full rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white"
              />
            </div>
          </search>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === 'ALL'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-100 text-[#64748B] hover:bg-slate-200'
              }`}
            >
              Tất cả ({subjects.length})
            </button>
            {CATEGORY_ORDER.map((cat) => {
              const count = subjects.filter((s) => s.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-100 text-[#64748B] hover:bg-slate-200'
                  }`}
                >
                  {CATEGORY_LABELS[cat]} ({count})
                </button>
              );
            })}
          </div>
        </section>

        {/* Danh sách môn học */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonBox key={idx} className="h-52" />
            ))}
          </div>
        ) : groupedByCategory.length === 0 ? (
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-10 text-center">
            <p className="font-semibold text-[#0F172A]">Không tìm thấy môn học phù hợp</p>
            <p className="mt-1 text-sm text-[#64748B]">
              Thử đổi từ khóa tìm kiếm hoặc chọn lại danh mục.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedByCategory.map((catBlock) => (
              <section key={catBlock.category} className="space-y-4">
                <h2 className="border-b border-[#E2E8F0] pb-2 text-lg font-bold text-[#0F172A]">
                  {catBlock.label}
                </h2>

                <div className="space-y-6">
                  {catBlock.groups.map(([groupName, groupItems]) => (
                    <div key={groupName} className="space-y-3">
                      {catBlock.groups.length > 1 && (
                        <h3 className="text-sm font-semibold uppercase tracking-wide text-[#64748B]">
                          {groupName}
                        </h3>
                      )}

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {groupItems.map((subject) => {
                          const Icon = ICON_MAP[subject.icon] ?? BookOpen;
                          const cooldownSecs = subject.cooldownEndsAt
                            ? Math.max(
                                0,
                                Math.ceil((Date.parse(subject.cooldownEndsAt) - nowMs) / 1000)
                              )
                            : 0;
                          const cooldownMins = Math.ceil(cooldownSecs / 60);

                          return (
                            <article
                              key={subject.id}
                              className={`flex flex-col justify-between rounded-[12px] border bg-white p-5 shadow-sm transition-shadow hover:shadow-md ${
                                subject.isSelected ? 'border-blue-300 ring-1 ring-blue-100' : 'border-[#E2E8F0]'
                              }`}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-blue-50 text-[#2563EB]">
                                      <Icon className="h-5 w-5" aria-hidden="true" />
                                    </div>
                                    <div>
                                      <span className="text-xs font-semibold text-[#64748B]">
                                        {subject.code}
                                      </span>
                                      <h4 className="text-base font-bold text-[#0F172A]">
                                        {subject.name}
                                      </h4>
                                    </div>
                                  </div>
                                  {subject.isSelected && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#2563EB]">
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      Đã chọn
                                    </span>
                                  )}
                                </div>

                                <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                                  {subject.description}
                                </p>

                                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                                  <span className="rounded bg-slate-100 px-2 py-0.5">
                                    {subject.totalQuestions} câu · {subject.durationMinutes} phút
                                  </span>
                                  {subject.latestAttempt && (
                                    <LevelBadge level={subject.latestAttempt.level} />
                                  )}
                                </div>

                                {subject.latestAttempt && (
                                  <p className="mt-2.5 text-xs text-[#0F172A]">
                                    Điểm gần nhất:{' '}
                                    <strong className="text-[#2563EB]">
                                      {subject.latestAttempt.score}/100
                                    </strong>{' '}
                                    <span className="text-[#64748B]">
                                      ({formatDateTimeVN(subject.latestAttempt.submittedAt)})
                                    </span>
                                  </p>
                                )}
                              </div>

                              <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[#E2E8F0]">
                                {!subject.isSelected ? (
                                  <Button
                                    size="sm"
                                    className="w-full"
                                    loading={busyId === subject.id}
                                    onClick={() => handleToggleSelect(subject)}
                                  >
                                    Chọn môn
                                  </Button>
                                ) : (
                                  <>
                                    {subject.inProgressAttemptId ? (
                                      <Button
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => navigate(`/tests/${subject.code}`)}
                                      >
                                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                        Tiếp tục làm bài
                                      </Button>
                                    ) : subject.latestAttempt ? (
                                      <>
                                        <Button
                                          size="sm"
                                          className="flex-1"
                                          onClick={() => navigate(`/find-mate?subject=${subject.code}`)}
                                        >
                                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                          Tìm bạn học
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          disabled={cooldownSecs > 0}
                                          onClick={() => navigate(`/tests/${subject.code}`)}
                                        >
                                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                          {cooldownSecs > 0
                                            ? `Chờ ${cooldownMins}p`
                                            : 'Kiểm tra lại'}
                                        </Button>
                                      </>
                                    ) : (
                                      <Button
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => navigate(`/tests/${subject.code}`)}
                                      >
                                        <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                        Làm bài kiểm tra
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      loading={busyId === subject.id}
                                      onClick={() => handleToggleSelect(subject)}
                                    >
                                      Bỏ chọn
                                    </Button>
                                  </>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
