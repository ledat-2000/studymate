export type AudienceType = 'HIGH_SCHOOL' | 'UNIVERSITY' | 'OTHER';
export type RoleType = 'USER' | 'ADMIN';
export type SubjectCategoryType = 'UNIVERSITY' | 'HIGH_SCHOOL' | 'LANGUAGE';
export type QuestionLevelType = 'BASIC' | 'INTERMEDIATE' | 'GOOD' | 'ADVANCED';
export type QuestionTypeEnum = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'NUMERIC';
export type QuestionStatusType = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export const AUDIENCE_LABELS: Record<AudienceType, string> = {
  HIGH_SCHOOL: 'Học sinh THPT',
  UNIVERSITY: 'Sinh viên',
  OTHER: 'Người đi làm – khác',
};

export const CATEGORY_LABELS: Record<SubjectCategoryType, string> = {
  UNIVERSITY: 'Đại cương đại học',
  HIGH_SCHOOL: 'Phổ thông (lớp 12)',
  LANGUAGE: 'Ngoại ngữ',
};

export const LEVEL_META: Record<
  QuestionLevelType,
  { label: string; short: string; color: string; bgClass: string; textClass: string }
> = {
  BASIC: {
    label: 'Cơ bản',
    short: 'CB',
    color: '#64748B',
    bgClass: 'bg-slate-100 border-slate-200',
    textClass: 'text-[#64748B]',
  },
  INTERMEDIATE: {
    label: 'Trung bình',
    short: 'TB',
    color: '#0EA5E9',
    bgClass: 'bg-sky-50 border-sky-200',
    textClass: 'text-[#0EA5E9]',
  },
  GOOD: {
    label: 'Khá',
    short: 'Khá',
    color: '#2563EB',
    bgClass: 'bg-blue-50 border-blue-200',
    textClass: 'text-[#2563EB]',
  },
  ADVANCED: {
    label: 'Nâng cao',
    short: 'NC',
    color: '#7C3AED',
    bgClass: 'bg-violet-50 border-violet-200',
    textClass: 'text-[#7C3AED]',
  },
};

export const QUESTION_TYPE_LABELS: Record<QuestionTypeEnum, string> = {
  SINGLE_CHOICE: 'Trắc nghiệm 1 đáp án',
  MULTIPLE_CHOICE: 'Chọn nhiều đáp án',
  TRUE_FALSE: 'Đúng / Sai',
  NUMERIC: 'Tính toán (nhập số)',
};

export const QUESTION_STATUS_LABELS: Record<QuestionStatusType, { label: string; className: string }> = {
  DRAFT: { label: 'Nháp', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  PUBLISHED: { label: 'Đã duyệt', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ARCHIVED: { label: 'Đã ẩn', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

/**
 * Định dạng ngày giờ theo múi giờ Asia/Ho_Chi_Minh chuẩn dd/MM/yyyy HH:mm.
 */
export function formatDateTimeVN(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
}

/**
 * Chuẩn hóa chuỗi tiếng Việt để tìm kiếm không phân biệt dấu và hoa thường.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
