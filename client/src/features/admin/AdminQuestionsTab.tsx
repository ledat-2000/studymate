import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  AdminQuestionItem,
  AdminSubjectItem,
  createAdminQuestionApi,
  deleteAdminQuestionApi,
  duplicateAdminQuestionApi,
  importAdminQuestionsExcelApi,
  listAdminQuestionsApi,
  updateAdminQuestionApi,
} from '../../api/admin';
import { getApiErrorDetails, getApiErrorMessage } from '../../api/client';
import { Button } from '../../components/Button';
import { LevelBadge } from '../../components/LevelBadge';
import { MathMarkdown } from '../../components/MathMarkdown';
import { Modal } from '../../components/Modal';
import { SkeletonBox } from '../../components/Skeleton';
import {
  formatDateTimeVN,
  QUESTION_STATUS_LABELS,
  QUESTION_TYPE_LABELS,
  QuestionLevelType,
  QuestionStatusType,
  QuestionTypeEnum,
} from '../../utils/format';

interface AdminQuestionsTabProps {
  subjects: AdminSubjectItem[];
  onSubjectsRefresh: () => Promise<void>;
}

const DEFAULT_OPTIONS = [
  { key: 'A', text: '' },
  { key: 'B', text: '' },
  { key: 'C', text: '' },
  { key: 'D', text: '' },
];

export function AdminQuestionsTab({ subjects, onSubjectsRefresh }: AdminQuestionsTabProps) {
  const [questions, setQuestions] = useState<AdminQuestionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [filterLevel, setFilterLevel] = useState<QuestionLevelType | ''>('');
  const [filterType, setFilterType] = useState<QuestionTypeEnum | ''>('');
  const [filterStatus, setFilterStatus] = useState<QuestionStatusType | ''>('');
  const [filterQ, setFilterQ] = useState('');

  // Modal thêm/sửa câu hỏi
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminQuestionItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [qSubjectId, setQSubjectId] = useState('');
  const [qLevel, setQLevel] = useState<QuestionLevelType>('BASIC');
  const [qType, setQType] = useState<QuestionTypeEnum>('SINGLE_CHOICE');
  const [qContent, setQContent] = useState('');
  const [qOptions, setQOptions] = useState(DEFAULT_OPTIONS);
  const [qSingleAns, setQSingleAns] = useState('A');
  const [qMultiAns, setQMultiAns] = useState<string[]>(['A']);
  const [qBoolAns, setQBoolAns] = useState<'TRUE' | 'FALSE'>('TRUE');
  const [qNumAns, setQNumAns] = useState('0');
  const [qTolerance, setQTolerance] = useState('0.01');
  const [qExplanation, setQExplanation] = useState('');
  const [qTopic, setQTopic] = useState('');
  const [qStatus, setQStatus] = useState<QuestionStatusType>('PUBLISHED');
  const [qSource, setQSource] = useState('');

  // Modal nhập Excel
  const [importOpen, setImportOpen] = useState(false);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<Array<{ row: number; message: string }>>([]);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listAdminQuestionsApi({
        subjectId: filterSubjectId || undefined,
        level: filterLevel,
        type: filterType,
        status: filterStatus,
        q: filterQ.trim() || undefined,
        page,
        limit: 15,
      });
      setQuestions(data.questions);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải ngân hàng câu hỏi.'));
    } finally {
      setLoading(false);
    }
  }, [filterSubjectId, filterLevel, filterType, filterStatus, filterQ, page]);

  useEffect(() => {
    void fetchQuestions();
  }, [fetchQuestions]);

  const openCreateModal = () => {
    setEditing(null);
    setQSubjectId(filterSubjectId || subjects[0]?.id || '');
    setQLevel('BASIC');
    setQType('SINGLE_CHOICE');
    setQContent('');
    setQOptions(DEFAULT_OPTIONS.map((o) => ({ ...o })));
    setQSingleAns('A');
    setQMultiAns(['A', 'B']);
    setQBoolAns('TRUE');
    setQNumAns('0');
    setQTolerance('0.01');
    setQExplanation('');
    setQTopic('');
    setQStatus('PUBLISHED');
    setQSource('Quản trị viên biên soạn');
    setFormOpen(true);
  };

  const openEditModal = (item: AdminQuestionItem) => {
    setEditing(item);
    setQSubjectId(item.subjectId);
    setQLevel(item.level);
    setQType(item.type);
    setQContent(item.content);
    setQOptions(
      item.options.length === 4
        ? item.options.map((o) => ({ ...o }))
        : DEFAULT_OPTIONS.map((o) => ({ ...o }))
    );
    if (item.type === 'SINGLE_CHOICE') {
      setQSingleAns(String(item.correctAnswer || 'A'));
    } else if (item.type === 'MULTIPLE_CHOICE') {
      setQMultiAns(Array.isArray(item.correctAnswer) ? item.correctAnswer.map(String) : ['A']);
    } else if (item.type === 'TRUE_FALSE') {
      setQBoolAns(item.correctAnswer === 'FALSE' ? 'FALSE' : 'TRUE');
    } else {
      setQNumAns(String(item.correctAnswer ?? '0'));
      setQTolerance(String(item.tolerance ?? '0.01'));
    }
    setQExplanation(item.explanation ?? '');
    setQTopic(item.topic ?? '');
    setQStatus(item.status);
    setQSource(item.source ?? '');
    setFormOpen(true);
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let options: Array<{ key: string; text: string }> = [];
      let correctAnswer: unknown = null;
      let tolerance: number | null = null;

      if (qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE') {
        options = qOptions;
        correctAnswer = qType === 'SINGLE_CHOICE' ? qSingleAns : qMultiAns;
      } else if (qType === 'TRUE_FALSE') {
        options = [
          { key: 'TRUE', text: 'Đúng' },
          { key: 'FALSE', text: 'Sai' },
        ];
        correctAnswer = qBoolAns;
      } else {
        options = [];
        correctAnswer = Number(qNumAns.replace(',', '.'));
        tolerance = Number(qTolerance.replace(',', '.')) || 0.01;
      }

      const payload = {
        subjectId: qSubjectId,
        level: qLevel,
        type: qType,
        content: qContent,
        options,
        correctAnswer,
        tolerance,
        explanation: qExplanation || null,
        topic: qTopic || null,
        status: qStatus,
        source: qSource || null,
      };

      if (editing) {
        await updateAdminQuestionApi(editing.id, payload);
        toast.success('Đã cập nhật câu hỏi.');
      } else {
        await createAdminQuestionApi(payload);
        toast.success('Đã thêm câu hỏi mới.');
      }
      setFormOpen(false);
      await Promise.all([fetchQuestions(), onSubjectsRefresh()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể lưu câu hỏi.'));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (item: AdminQuestionItem, status: QuestionStatusType) => {
    try {
      await updateAdminQuestionApi(item.id, { status });
      toast.success(`Đã chuyển trạng thái sang ${QUESTION_STATUS_LABELS[status].label}.`);
      await Promise.all([fetchQuestions(), onSubjectsRefresh()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể cập nhật trạng thái.'));
    }
  };

  const handleDuplicate = async (item: AdminQuestionItem) => {
    try {
      await duplicateAdminQuestionApi(item.id);
      toast.success('Đã nhân bản câu hỏi ở trạng thái Nháp.');
      await fetchQuestions();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể nhân bản câu hỏi.'));
    }
  };

  const handleDelete = async (item: AdminQuestionItem) => {
    try {
      await deleteAdminQuestionApi(item.id);
      toast.success('Đã xóa câu hỏi.');
      await Promise.all([fetchQuestions(), onSubjectsRefresh()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xóa câu hỏi.'));
    }
  };

  const handleImportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!excelFile) {
      toast.error('Vui lòng chọn file Excel.');
      return;
    }
    setImportErrors([]);
    setImporting(true);
    try {
      const res = await importAdminQuestionsExcelApi(excelFile);
      toast.success(res.message);
      setImportOpen(false);
      setExcelFile(null);
      await Promise.all([fetchQuestions(), onSubjectsRefresh()]);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Nhập Excel thất bại.');
      const details = getApiErrorDetails<{ errors?: Array<{ row: number; message: string }> }>(err);
      if (details?.errors) {
        setImportErrors(details.errors);
      }
      toast.error(msg);
    } finally {
      setImporting(false);
    }
  };

  const buildExportUrl = () => {
    const params = new URLSearchParams();
    if (filterSubjectId) params.set('subjectId', filterSubjectId);
    if (filterLevel) params.set('level', filterLevel);
    if (filterType) params.set('type', filterType);
    if (filterStatus) params.set('status', filterStatus);
    if (filterQ.trim()) params.set('q', filterQ.trim());
    return `/api/admin/questions/export?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      {/* Thanh công cụ & bộ lọc */}
      <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Thêm câu hỏi
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setImportErrors([]);
                setExcelFile(null);
                setImportOpen(true);
              }}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Nhập từ Excel
            </Button>
            <a
              href="/api/admin/questions/template"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
              Tải mẫu Excel
            </a>
            <a
              href={buildExportUrl()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              Xuất Excel
            </a>
          </div>
          <p className="text-xs text-[#64748B]">
            Tổng cộng: <strong className="text-[#0F172A]">{total}</strong> câu hỏi
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filterQ}
              onChange={(e) => {
                setFilterQ(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm nội dung, chủ đề..."
              aria-label="Tìm kiếm câu hỏi"
              className="w-full rounded-[10px] border border-[#E2E8F0] py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            value={filterSubjectId}
            onChange={(e) => {
              setFilterSubjectId(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo môn học"
            className="rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả môn học</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} – {s.name}
              </option>
            ))}
          </select>

          <select
            value={filterLevel}
            onChange={(e) => {
              setFilterLevel(e.target.value as QuestionLevelType | '');
              setPage(1);
            }}
            aria-label="Lọc theo mức độ"
            className="rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả mức độ</option>
            <option value="BASIC">Cơ bản</option>
            <option value="INTERMEDIATE">Trung bình</option>
            <option value="GOOD">Khá</option>
            <option value="ADVANCED">Nâng cao</option>
          </select>

          <select
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value as QuestionTypeEnum | '');
              setPage(1);
            }}
            aria-label="Lọc theo loại câu hỏi"
            className="rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả loại câu</option>
            <option value="SINGLE_CHOICE">1 đáp án</option>
            <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
            <option value="TRUE_FALSE">Đúng / Sai</option>
            <option value="NUMERIC">Tính toán (số)</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value as QuestionStatusType | '');
              setPage(1);
            }}
            aria-label="Lọc theo trạng thái"
            className="rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PUBLISHED">Đã duyệt</option>
            <option value="DRAFT">Nháp</option>
            <option value="ARCHIVED">Đã ẩn</option>
          </select>
        </div>
      </section>

      {/* Bảng câu hỏi */}
      {loading ? (
        <SkeletonBox className="h-64" />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Ngân hàng câu hỏi"
          className="overflow-x-auto rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm"
        >
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Môn / Mức</th>
                <th scope="col" className="px-4 py-3 font-semibold">Nội dung câu hỏi</th>
                <th scope="col" className="px-4 py-3 font-semibold">Loại</th>
                <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                <th scope="col" className="px-4 py-3 font-semibold">Cập nhật</th>
                <th scope="col" className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {questions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                    Không có câu hỏi nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                questions.map((item) => {
                  const statusMeta = QUESTION_STATUS_LABELS[item.status];
                  const needsReview = item.source?.includes('AI soạn');
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 align-top">
                      <td className="px-4 py-3 space-y-1 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#2563EB]">
                          {item.subject.code}
                        </div>
                        <LevelBadge level={item.level} />
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        <div className="line-clamp-3 text-xs text-[#0F172A]">
                          <MathMarkdown content={item.content} />
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {item.topic && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-[#64748B]">
                              {item.topic}
                            </span>
                          )}
                          {needsReview && (
                            <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              Cần kiểm duyệt
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B] whitespace-nowrap">
                        {QUESTION_TYPE_LABELS[item.type]}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B] whitespace-nowrap">
                        {formatDateTimeVN(item.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {item.status !== 'PUBLISHED' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(item, 'PUBLISHED')}
                              title="Duyệt câu hỏi"
                              aria-label="Duyệt câu hỏi"
                              className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Sửa câu hỏi"
                            aria-label="Sửa câu hỏi"
                            className="rounded-lg p-1.5 text-[#2563EB] hover:bg-blue-50"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(item)}
                            title="Nhân bản"
                            aria-label="Nhân bản câu hỏi"
                            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          {item.status !== 'ARCHIVED' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(item, 'ARCHIVED')}
                              title="Ẩn câu hỏi"
                              aria-label="Ẩn câu hỏi"
                              className="rounded-lg p-1.5 text-[#F59E0B] hover:bg-amber-50"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Xóa câu hỏi"
                            aria-label="Xóa câu hỏi"
                            className="rounded-lg p-1.5 text-[#DC2626] hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Phân trang */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-[#64748B]">
            Trang {page} / {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Trang trước
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Trang sau
            </Button>
          </div>
        </div>
      )}

      {/* Modal thêm / sửa câu hỏi kèm xem trước KaTeX */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label htmlFor="q-subj" className="block text-xs font-semibold">
                Môn học
              </label>
              <select
                id="q-subj"
                required
                value={qSubjectId}
                onChange={(e) => setQSubjectId(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} – {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="q-level" className="block text-xs font-semibold">
                Mức độ
              </label>
              <select
                id="q-level"
                value={qLevel}
                onChange={(e) => setQLevel(e.target.value as QuestionLevelType)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                <option value="BASIC">Cơ bản</option>
                <option value="INTERMEDIATE">Trung bình</option>
                <option value="GOOD">Khá</option>
                <option value="ADVANCED">Nâng cao</option>
              </select>
            </div>
            <div>
              <label htmlFor="q-type" className="block text-xs font-semibold">
                Loại câu hỏi
              </label>
              <select
                id="q-type"
                value={qType}
                onChange={(e) => setQType(e.target.value as QuestionTypeEnum)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                <option value="SINGLE_CHOICE">1 đáp án</option>
                <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
                <option value="TRUE_FALSE">Đúng / Sai</option>
                <option value="NUMERIC">Tính toán (số)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="q-content" className="block text-xs font-semibold">
                Nội dung câu hỏi (Markdown + LaTeX $...$)
              </label>
              <textarea
                id="q-content"
                rows={4}
                required
                value={qContent}
                onChange={(e) => setQContent(e.target.value)}
                placeholder="VD: Tính giới hạn $\lim_{x \to 0} \frac{\sin x}{x}$"
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#64748B]">Xem trước công thức</p>
              <div className="mt-1 min-h-[104px] rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm">
                {qContent ? (
                  <MathMarkdown content={qContent} />
                ) : (
                  <span className="text-xs text-slate-400">Nội dung xem trước hiện tại đây...</span>
                )}
              </div>
            </div>
          </div>

          {(qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE') && (
            <div className="space-y-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-xs font-semibold text-[#0F172A]">
                Các lựa chọn & chọn đáp án đúng
              </p>
              {qOptions.map((opt, idx) => (
                <div key={opt.key} className="flex items-center gap-2">
                  {qType === 'SINGLE_CHOICE' ? (
                    <input
                      type="radio"
                      name="q-single-ans"
                      checked={qSingleAns === opt.key}
                      onChange={() => setQSingleAns(opt.key)}
                      aria-label={`Chọn đáp án ${opt.key}`}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  ) : (
                    <input
                      type="checkbox"
                      checked={qMultiAns.includes(opt.key)}
                      onChange={() => {
                        setQMultiAns((prev) =>
                          prev.includes(opt.key)
                            ? prev.filter((k) => k !== opt.key)
                            : [...prev, opt.key]
                        );
                      }}
                      aria-label={`Đáp án ${opt.key} đúng`}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  )}
                  <span className="w-5 text-xs font-bold">{opt.key}.</span>
                  <input
                    type="text"
                    required
                    value={opt.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, text: val } : o))
                      );
                    }}
                    placeholder={`Nội dung lựa chọn ${opt.key}`}
                    className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
          )}

          {qType === 'TRUE_FALSE' && (
            <div className="flex items-center gap-6 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm">
              <span className="text-xs font-semibold">Đáp án đúng:</span>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="q-bool"
                  checked={qBoolAns === 'TRUE'}
                  onChange={() => setQBoolAns('TRUE')}
                  className="accent-[#2563EB]"
                />
                Đúng
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="q-bool"
                  checked={qBoolAns === 'FALSE'}
                  onChange={() => setQBoolAns('FALSE')}
                  className="accent-[#2563EB]"
                />
                Sai
              </label>
            </div>
          )}

          {qType === 'NUMERIC' && (
            <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div>
                <label htmlFor="q-num" className="block text-xs font-semibold">
                  Đáp án số đúng
                </label>
                <input
                  id="q-num"
                  type="text"
                  required
                  value={qNumAns}
                  onChange={(e) => setQNumAns(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="q-tol" className="block text-xs font-semibold">
                  Sai số cho phép (±)
                </label>
                <input
                  id="q-tol"
                  type="text"
                  value={qTolerance}
                  onChange={(e) => setQTolerance(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="q-exp" className="block text-xs font-semibold">
              Lời giải chi tiết (tùy chọn)
            </label>
            <textarea
              id="q-exp"
              rows={2}
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="q-topic" className="block text-xs font-semibold">
                Chủ đề / Chương
              </label>
              <input
                id="q-topic"
                type="text"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="q-status" className="block text-xs font-semibold">
                Trạng thái
              </label>
              <select
                id="q-status"
                value={qStatus}
                onChange={(e) => setQStatus(e.target.value as QuestionStatusType)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                <option value="DRAFT">Nháp</option>
                <option value="PUBLISHED">Đã duyệt</option>
                <option value="ARCHIVED">Ẩn</option>
              </select>
            </div>
            <div>
              <label htmlFor="q-source" className="block text-xs font-semibold">
                Nguồn / Ghi chú
              </label>
              <input
                id="q-source"
                type="text"
                value={qSource}
                onChange={(e) => setQSource(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Lưu thay đổi' : 'Thêm câu hỏi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal nhập câu hỏi từ Excel */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Nhập câu hỏi từ file Excel"
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Chọn file <code className="rounded bg-slate-100 px-1">.xlsx</code> đúng định dạng theo file mẫu. Nếu có dòng lỗi, hệ thống sẽ báo chi tiết từng dòng và không lưu dữ liệu lỗi.
          </p>

          <div>
            <label htmlFor="excel-upload" className="block text-sm font-medium text-[#0F172A]">
              Chọn tệp Excel
            </label>
            <input
              id="excel-upload"
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => {
                setExcelFile(e.target.files?.[0] ?? null);
                setImportErrors([]);
              }}
              className="mt-1.5 block w-full text-sm text-[#64748B] file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#2563EB] hover:file:bg-blue-100"
            />
          </div>

          {importErrors.length > 0 && (
            <div className="max-h-56 overflow-y-auto rounded-[10px] border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626] space-y-1">
              <p className="font-bold">Danh sách dòng bị lỗi:</p>
              {importErrors.map((err, idx) => (
                <p key={idx}>
                  <strong>Dòng {err.row}:</strong> {err.message}
                </p>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Đóng
            </Button>
            <Button type="submit" loading={importing}>
              Bắt đầu nhập
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
