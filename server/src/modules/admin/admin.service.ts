import { Prisma, QuestionLevel, QuestionStatus, QuestionType } from '@prisma/client';
import * as XLSX from 'xlsx';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { parseNumericAnswer } from '../../utils/grading.js';
import { normalizeVietnamese } from '../../utils/normalize.js';
import {
  CreateSubjectInput,
  QuestionPayloadInput,
  questionPayloadSchema,
  UpdateSubjectInput,
} from './admin.schema.js';

const ALL_LEVELS: QuestionLevel[] = [
  QuestionLevel.BASIC,
  QuestionLevel.INTERMEDIATE,
  QuestionLevel.GOOD,
  QuestionLevel.ADVANCED,
];

function normalizeQuestionData(input: QuestionPayloadInput) {
  let options = input.options;
  let correctAnswer = input.correctAnswer;
  let tolerance = input.tolerance ?? null;

  if (input.type === QuestionType.TRUE_FALSE) {
    options = [
      { key: 'TRUE', text: 'Đúng' },
      { key: 'FALSE', text: 'Sai' },
    ];
  } else if (input.type === QuestionType.NUMERIC) {
    options = [];
    correctAnswer = parseNumericAnswer(input.correctAnswer);
    tolerance = input.tolerance !== null && input.tolerance !== undefined ? input.tolerance : 0.01;
  } else if (input.type === QuestionType.MULTIPLE_CHOICE && Array.isArray(input.correctAnswer)) {
    correctAnswer = Array.from(new Set(input.correctAnswer.map((k) => String(k).trim())));
  }

  return {
    subjectId: input.subjectId,
    level: input.level,
    type: input.type,
    content: input.content,
    imageUrl: input.imageUrl && input.imageUrl.length > 0 ? input.imageUrl : null,
    options: options as unknown as Prisma.InputJsonValue,
    correctAnswer: correctAnswer as Prisma.InputJsonValue,
    tolerance,
    explanation: input.explanation && input.explanation.length > 0 ? input.explanation : null,
    topic: input.topic && input.topic.length > 0 ? input.topic : null,
    status: input.status,
    source: input.source && input.source.length > 0 ? input.source : null,
  };
}

export async function listAdminSubjects() {
  const [subjects, grouped] = await Promise.all([
    prisma.subject.findMany({
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    }),
    prisma.question.groupBy({
      by: ['subjectId', 'level', 'status'],
      _count: { _all: true },
    }),
  ]);

  const statsMap = new Map<
    string,
    {
      published: Record<QuestionLevel, number>;
      draft: number;
      archived: number;
    }
  >();

  for (const s of subjects) {
    statsMap.set(s.id, {
      published: { BASIC: 0, INTERMEDIATE: 0, GOOD: 0, ADVANCED: 0 },
      draft: 0,
      archived: 0,
    });
  }

  for (const row of grouped) {
    const entry = statsMap.get(row.subjectId);
    if (!entry) continue;
    if (row.status === QuestionStatus.PUBLISHED) {
      entry.published[row.level] += row._count._all;
    } else if (row.status === QuestionStatus.DRAFT) {
      entry.draft += row._count._all;
    } else if (row.status === QuestionStatus.ARCHIVED) {
      entry.archived += row._count._all;
    }
  }

  return subjects.map((subject) => {
    const counts = statsMap.get(subject.id)!;
    const isReadyForTest =
      subject.isActive &&
      ALL_LEVELS.every((lvl) => counts.published[lvl] >= subject.questionsPerLevel);
    return {
      ...subject,
      publishedByLevel: counts.published,
      draftCount: counts.draft,
      archivedCount: counts.archived,
      isReadyForTest,
    };
  });
}

export async function createAdminSubject(input: CreateSubjectInput) {
  const exists = await prisma.subject.findUnique({ where: { code: input.code } });
  if (exists) {
    throw new AppError(409, 'SUBJECT_CODE_EXISTS', `Mã môn "${input.code}" đã tồn tại.`);
  }
  return prisma.subject.create({ data: input });
}

export async function updateAdminSubject(id: string, input: UpdateSubjectInput) {
  const exists = await prisma.subject.findUnique({ where: { id } });
  if (!exists) {
    throw new AppError(404, 'SUBJECT_NOT_FOUND', 'Không tìm thấy môn học.');
  }
  return prisma.subject.update({
    where: { id },
    data: input,
  });
}

export interface ListQuestionsFilter {
  subjectId?: string;
  level?: QuestionLevel;
  type?: QuestionType;
  status?: QuestionStatus;
  q?: string;
  page?: number;
  limit?: number;
}

export async function listAdminQuestions(filter: ListQuestionsFilter) {
  const page = Math.max(1, filter.page ?? 1);
  const limit = Math.min(100, Math.max(1, filter.limit ?? 20));

  const where: Prisma.QuestionWhereInput = {
    ...(filter.subjectId ? { subjectId: filter.subjectId } : {}),
    ...(filter.level ? { level: filter.level } : {}),
    ...(filter.type ? { type: filter.type } : {}),
    ...(filter.status ? { status: filter.status } : {}),
  };

  const allMatching = await prisma.question.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    include: {
      subject: {
        select: { id: true, code: true, name: true },
      },
      createdBy: {
        select: { id: true, fullName: true, username: true },
      },
    },
  });

  const normalizedQ = filter.q ? normalizeVietnamese(filter.q) : '';
  const filtered = normalizedQ
    ? allMatching.filter((item) => {
        const hay = normalizeVietnamese(
          `${item.content} ${item.topic ?? ''} ${item.source ?? ''} ${item.subject.name} ${item.subject.code}`
        );
        return hay.includes(normalizedQ);
      })
    : allMatching;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  const questions = filtered.slice(offset, offset + limit);

  return { questions, total, page, limit, totalPages };
}

export async function createAdminQuestion(adminUserId: string, input: QuestionPayloadInput) {
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject) {
    throw new AppError(404, 'SUBJECT_NOT_FOUND', 'Môn học không tồn tại.');
  }
  const normalized = normalizeQuestionData(input);
  return prisma.question.create({
    data: {
      ...normalized,
      createdById: adminUserId,
    },
    include: {
      subject: { select: { id: true, code: true, name: true } },
    },
  });
}

export async function updateAdminQuestion(id: string, input: Partial<QuestionPayloadInput>) {
  const existing = await prisma.question.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'QUESTION_NOT_FOUND', 'Không tìm thấy câu hỏi.');
  }

  const merged = questionPayloadSchema.parse({
    subjectId: input.subjectId ?? existing.subjectId,
    level: input.level ?? existing.level,
    type: input.type ?? existing.type,
    content: input.content ?? existing.content,
    imageUrl: input.imageUrl !== undefined ? input.imageUrl : existing.imageUrl,
    options: input.options ?? existing.options,
    correctAnswer: input.correctAnswer !== undefined ? input.correctAnswer : existing.correctAnswer,
    tolerance: input.tolerance !== undefined ? input.tolerance : existing.tolerance,
    explanation: input.explanation !== undefined ? input.explanation : existing.explanation,
    topic: input.topic !== undefined ? input.topic : existing.topic,
    status: input.status ?? existing.status,
    source: input.source !== undefined ? input.source : existing.source,
  });

  const normalized = normalizeQuestionData(merged);
  return prisma.question.update({
    where: { id },
    data: normalized,
    include: {
      subject: { select: { id: true, code: true, name: true } },
    },
  });
}

export async function duplicateAdminQuestion(adminUserId: string, id: string) {
  const existing = await prisma.question.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'QUESTION_NOT_FOUND', 'Không tìm thấy câu hỏi.');
  }

  return prisma.question.create({
    data: {
      subjectId: existing.subjectId,
      level: existing.level,
      type: existing.type,
      content: `${existing.content} (Bản sao)`,
      imageUrl: existing.imageUrl,
      options: existing.options as Prisma.InputJsonValue,
      correctAnswer: existing.correctAnswer as Prisma.InputJsonValue,
      tolerance: existing.tolerance,
      explanation: existing.explanation,
      topic: existing.topic,
      status: QuestionStatus.DRAFT,
      source: existing.source,
      createdById: adminUserId,
    },
    include: {
      subject: { select: { id: true, code: true, name: true } },
    },
  });
}

export async function deleteAdminQuestion(id: string) {
  const existing = await prisma.question.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'QUESTION_NOT_FOUND', 'Không tìm thấy câu hỏi.');
  }

  const usedInAttempt = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "TestAttempt"
    WHERE "questionIds"::jsonb ? ${id}
    LIMIT 1
  `;

  if (usedInAttempt.length > 0) {
    throw new AppError(
      409,
      'QUESTION_IN_USE',
      'Câu hỏi này đã xuất hiện trong lịch sử làm bài của người dùng. Vui lòng chuyển trạng thái sang Ẩn (ARCHIVED) thay vì xóa.'
    );
  }

  await prisma.question.delete({ where: { id } });
  return { message: 'Đã xóa câu hỏi.' };
}

function parseLevelToken(raw: string): QuestionLevel | null {
  const v = normalizeVietnamese(raw).toUpperCase();
  if (v === 'BASIC' || v === 'CO BAN') return QuestionLevel.BASIC;
  if (v === 'INTERMEDIATE' || v === 'TRUNG BINH') return QuestionLevel.INTERMEDIATE;
  if (v === 'GOOD' || v === 'KHA') return QuestionLevel.GOOD;
  if (v === 'ADVANCED' || v === 'NANG CAO') return QuestionLevel.ADVANCED;
  return null;
}

function parseTypeToken(raw: string): QuestionType | null {
  const v = raw.trim().toUpperCase();
  if (v === 'SINGLE_CHOICE') return QuestionType.SINGLE_CHOICE;
  if (v === 'MULTIPLE_CHOICE') return QuestionType.MULTIPLE_CHOICE;
  if (v === 'TRUE_FALSE') return QuestionType.TRUE_FALSE;
  if (v === 'NUMERIC') return QuestionType.NUMERIC;
  return null;
}

function parseStatusToken(raw: string): QuestionStatus | null {
  const v = normalizeVietnamese(raw).toUpperCase();
  if (!v) return QuestionStatus.DRAFT;
  if (v === 'DRAFT' || v === 'NHAP') return QuestionStatus.DRAFT;
  if (v === 'PUBLISHED' || v === 'DA DUYET') return QuestionStatus.PUBLISHED;
  if (v === 'ARCHIVED' || v === 'AN') return QuestionStatus.ARCHIVED;
  return null;
}

export function generateQuestionsTemplateBuffer(): Buffer {
  const sampleRows = [
    {
      ma_mon: 'GT1',
      muc_do: 'BASIC',
      loai_cau_hoi: 'SINGLE_CHOICE',
      noi_dung: 'Tính giới hạn $\\lim_{x \\to 0} \\frac{\\sin 3x}{x}$:',
      lua_chon_a: '0',
      lua_chon_b: '1',
      lua_chon_c: '3',
      lua_chon_d: '$+\\infty$',
      dap_an_dung: 'C',
      sai_so: '',
      loi_giai: 'Áp dụng $\\lim_{u \\to 0} \\frac{\\sin u}{u} = 1$, ta có $\\lim_{x \\to 0} 3\\frac{\\sin 3x}{3x} = 3$.',
      chu_de: 'Giới hạn hàm số',
      trang_thai: 'PUBLISHED',
      nguon: 'Mẫu nhập Excel',
    },
    {
      ma_mon: 'GT1',
      muc_do: 'INTERMEDIATE',
      loai_cau_hoi: 'MULTIPLE_CHOICE',
      noi_dung: 'Những hàm số nào sau đây liên tục tại $x = 0$?',
      lua_chon_a: '$f(x) = x^2 + 1$',
      lua_chon_b: '$g(x) = \\frac{1}{x}$',
      lua_chon_c: '$h(x) = |x|$',
      lua_chon_d: '$k(x) = \\tan(x + \\frac{\\pi}{2})$',
      dap_an_dung: 'A,C',
      sai_so: '',
      loi_giai: '$x^2+1$ và $|x|$ xác định và có giới hạn bằng giá trị hàm tại $x=0$.',
      chu_de: 'Hàm số liên tục',
      trang_thai: 'DRAFT',
      nguon: 'Mẫu nhập Excel',
    },
    {
      ma_mon: 'GT1',
      muc_do: 'BASIC',
      loai_cau_hoi: 'TRUE_FALSE',
      noi_dung: 'Nếu hàm số $f(x)$ khả vi tại $x_0$ thì $f(x)$ liên tục tại $x_0$.',
      lua_chon_a: '',
      lua_chon_b: '',
      lua_chon_c: '',
      lua_chon_d: '',
      dap_an_dung: 'TRUE',
      sai_so: '',
      loi_giai: 'Đây là định lý cơ bản về mối liên hệ giữa tính khả vi và tính liên tục.',
      chu_de: 'Đạo hàm',
      trang_thai: 'PUBLISHED',
      nguon: 'Mẫu nhập Excel',
    },
    {
      ma_mon: 'GT1',
      muc_do: 'GOOD',
      loai_cau_hoi: 'NUMERIC',
      noi_dung: 'Tính giá trị tích phân $I = \\int_0^1 3x^2\\,dx$.',
      lua_chon_a: '',
      lua_chon_b: '',
      lua_chon_c: '',
      lua_chon_d: '',
      dap_an_dung: 1,
      sai_so: 0.01,
      loi_giai: '$I = [x^3]_0^1 = 1 - 0 = 1$.',
      chu_de: 'Tích phân xác định',
      trang_thai: 'PUBLISHED',
      nguon: 'Mẫu nhập Excel',
    },
  ];

  const guideRows = [
    { Cot: 'ma_mon', BatBuoc: 'Có', MoTa: 'Mã môn học hiện có trong hệ thống (ví dụ: GT1, ANH12, ENG).' },
    { Cot: 'muc_do', BatBuoc: 'Có', MoTa: 'BASIC (Cơ bản), INTERMEDIATE (Trung bình), GOOD (Khá), ADVANCED (Nâng cao).' },
    { Cot: 'loai_cau_hoi', BatBuoc: 'Có', MoTa: 'SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, NUMERIC.' },
    { Cot: 'noi_dung', BatBuoc: 'Có', MoTa: 'Nội dung câu hỏi (hỗ trợ Markdown và LaTeX $...$ hoặc $$...$$).' },
    { Cot: 'lua_chon_a..d', BatBuoc: 'Tùy loại', MoTa: 'Bắt buộc đủ 4 ô A, B, C, D với SINGLE_CHOICE và MULTIPLE_CHOICE. Bỏ trống với TRUE_FALSE / NUMERIC.' },
    { Cot: 'dap_an_dung', BatBuoc: 'Có', MoTa: 'SINGLE_CHOICE: A/B/C/D; MULTIPLE_CHOICE: A,C; TRUE_FALSE: TRUE/FALSE; NUMERIC: số (ví dụ 1.5).' },
    { Cot: 'sai_so', BatBuoc: 'Không', MoTa: 'Dành cho NUMERIC (mặc định 0.01).' },
    { Cot: 'loi_giai', BatBuoc: 'Không', MoTa: 'Lời giải chi tiết (hiển thị sau khi nộp bài).' },
    { Cot: 'chu_de', BatBuoc: 'Không', MoTa: 'Tên chương hoặc chủ đề.' },
    { Cot: 'trang_thai', BatBuoc: 'Không', MoTa: 'DRAFT (mặc định), PUBLISHED, hoặc ARCHIVED.' },
    { Cot: 'nguon', BatBuoc: 'Không', MoTa: 'Nguồn tham khảo hoặc ghi chú.' },
  ];

  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(sampleRows);
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  XLSX.utils.book_append_sheet(wb, wsData, 'CauHoi');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'HuongDan');

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

export async function importQuestionsFromExcel(adminUserId: string, fileBuffer: Buffer) {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  } catch {
    throw new AppError(400, 'INVALID_EXCEL', 'Không thể đọc file Excel. Vui lòng kiểm tra đúng định dạng .xlsx/.xls.');
  }

  const sheetName = workbook.SheetNames.includes('CauHoi') ? 'CauHoi' : workbook.SheetNames[0];
  if (!sheetName) {
    throw new AppError(400, 'EMPTY_EXCEL', 'File Excel không có trang tính nào.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new AppError(400, 'EMPTY_EXCEL', 'File Excel không có dòng dữ liệu câu hỏi nào.');
  }

  const subjects = await prisma.subject.findMany({ select: { id: true, code: true } });
  const subjectByCode = new Map(subjects.map((s) => [s.code.toUpperCase(), s.id]));

  const rowErrors: Array<{ row: number; message: string }> = [];
  const preparedQuestions: Array<ReturnType<typeof normalizeQuestionData>> = [];

  rawRows.forEach((rawRow, idx) => {
    // Dòng 1 trong Excel là tiêu đề, dữ liệu bắt đầu từ dòng 2
    const excelRowNum = idx + 2;

    const getCell = (key: string) => String(rawRow[key] ?? '').trim();

    const maMon = getCell('ma_mon').toUpperCase();
    const mucDoRaw = getCell('muc_do');
    const loaiRaw = getCell('loai_cau_hoi');
    const noiDung = getCell('noi_dung');
    const optA = getCell('lua_chon_a');
    const optB = getCell('lua_chon_b');
    const optC = getCell('lua_chon_c');
    const optD = getCell('lua_chon_d');
    const dapAnRaw = getCell('dap_an_dung');
    const saiSoRaw = getCell('sai_so');
    const loiGiai = getCell('loi_giai');
    const chuDe = getCell('chu_de');
    const trangThaiRaw = getCell('trang_thai');
    const nguon = getCell('nguon');

    if (!maMon) {
      rowErrors.push({ row: excelRowNum, message: 'Thiếu mã môn học (ma_mon).' });
      return;
    }

    const subjectId = subjectByCode.get(maMon);
    if (!subjectId) {
      rowErrors.push({ row: excelRowNum, message: `Mã môn "${maMon}" không tồn tại trong hệ thống.` });
      return;
    }

    const level = parseLevelToken(mucDoRaw);
    if (!level) {
      rowErrors.push({
        row: excelRowNum,
        message: `Mức độ "${mucDoRaw}" không hợp lệ (dùng BASIC, INTERMEDIATE, GOOD, ADVANCED).`,
      });
      return;
    }

    const type = parseTypeToken(loaiRaw);
    if (!type) {
      rowErrors.push({
        row: excelRowNum,
        message: `Loại câu hỏi "${loaiRaw}" không hợp lệ (SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, NUMERIC).`,
      });
      return;
    }

    const status = parseStatusToken(trangThaiRaw);
    if (!status) {
      rowErrors.push({
        row: excelRowNum,
        message: `Trạng thái "${trangThaiRaw}" không hợp lệ (DRAFT, PUBLISHED, ARCHIVED).`,
      });
      return;
    }

    if (noiDung.length < 3) {
      rowErrors.push({ row: excelRowNum, message: 'Nội dung câu hỏi (noi_dung) tối thiểu 3 ký tự.' });
      return;
    }

    let options: Array<{ key: string; text: string }> = [];
    let correctAnswer: unknown = null;
    let tolerance: number | null = null;

    if (type === QuestionType.SINGLE_CHOICE || type === QuestionType.MULTIPLE_CHOICE) {
      if (!optA || !optB || !optC || !optD) {
        rowErrors.push({
          row: excelRowNum,
          message: `Câu hỏi ${type} phải có đủ 4 lựa chọn lua_chon_a, lua_chon_b, lua_chon_c, lua_chon_d.`,
        });
        return;
      }
      options = [
        { key: 'A', text: optA },
        { key: 'B', text: optB },
        { key: 'C', text: optC },
        { key: 'D', text: optD },
      ];

      if (type === QuestionType.SINGLE_CHOICE) {
        const key = dapAnRaw.toUpperCase();
        if (!['A', 'B', 'C', 'D'].includes(key)) {
          rowErrors.push({
            row: excelRowNum,
            message: `Đáp án đúng "${dapAnRaw}" của SINGLE_CHOICE phải là A, B, C hoặc D.`,
          });
          return;
        }
        correctAnswer = key;
      } else {
        const parts = dapAnRaw
          .split(/[,;|]/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);
        if (parts.length === 0 || !parts.every((k) => ['A', 'B', 'C', 'D'].includes(k))) {
          rowErrors.push({
            row: excelRowNum,
            message: `Đáp án đúng "${dapAnRaw}" của MULTIPLE_CHOICE không hợp lệ (ví dụ: A,C).`,
          });
          return;
        }
        correctAnswer = Array.from(new Set(parts));
      }
    } else if (type === QuestionType.TRUE_FALSE) {
      const normalizedBool = normalizeVietnamese(dapAnRaw).toUpperCase();
      if (normalizedBool === 'TRUE' || normalizedBool === 'DUNG' || normalizedBool === '1') {
        correctAnswer = 'TRUE';
      } else if (normalizedBool === 'FALSE' || normalizedBool === 'SAI' || normalizedBool === '0') {
        correctAnswer = 'FALSE';
      } else {
        rowErrors.push({
          row: excelRowNum,
          message: `Đáp án đúng "${dapAnRaw}" của TRUE_FALSE phải là TRUE/FALSE hoặc Đúng/Sai.`,
        });
        return;
      }
    } else if (type === QuestionType.NUMERIC) {
      const parsedNum = parseNumericAnswer(rawRow['dap_an_dung']);
      if (parsedNum === null) {
        rowErrors.push({
          row: excelRowNum,
          message: `Đáp án đúng "${dapAnRaw}" của NUMERIC phải là một số hợp lệ.`,
        });
        return;
      }
      correctAnswer = parsedNum;
      if (saiSoRaw) {
        const parsedTol = parseNumericAnswer(saiSoRaw);
        if (parsedTol === null || parsedTol < 0) {
          rowErrors.push({
            row: excelRowNum,
            message: `Sai số "${saiSoRaw}" phải là số không âm.`,
          });
          return;
        }
        tolerance = parsedTol;
      } else {
        tolerance = 0.01;
      }
    }

    const validated = questionPayloadSchema.safeParse({
      subjectId,
      level,
      type,
      content: noiDung,
      options,
      correctAnswer,
      tolerance,
      explanation: loiGiai || null,
      topic: chuDe || null,
      status,
      source: nguon || 'Nhập từ Excel',
    });

    if (!validated.success) {
      rowErrors.push({
        row: excelRowNum,
        message: validated.error.issues[0]?.message ?? 'Dữ liệu dòng không hợp lệ.',
      });
      return;
    }

    preparedQuestions.push(normalizeQuestionData(validated.data));
  });

  if (rowErrors.length > 0) {
    throw new AppError(
      400,
      'IMPORT_VALIDATION_ERROR',
      `Phát hiện ${rowErrors.length} lỗi trong file Excel. Vui lòng kiểm tra và sửa trước khi nhập lại.`,
      { errors: rowErrors }
    );
  }

  await prisma.$transaction(
    preparedQuestions.map((item) =>
      prisma.question.create({
        data: {
          ...item,
          createdById: adminUserId,
        },
      })
    )
  );

  return {
    importedCount: preparedQuestions.length,
    message: `Đã nhập thành công ${preparedQuestions.length} câu hỏi vào ngân hàng đề.`,
  };
}

export async function exportQuestionsToExcel(filter: ListQuestionsFilter): Promise<Buffer> {
  const { questions } = await listAdminQuestions({ ...filter, page: 1, limit: 10000 });

  const rows = questions.map((q) => {
    const opts = Array.isArray(q.options)
      ? (q.options as Array<{ key: string; text: string }>)
      : [];
    const getOpt = (k: string) => opts.find((o) => o.key === k)?.text ?? '';

    let dapAn = '';
    if (Array.isArray(q.correctAnswer)) {
      dapAn = q.correctAnswer.join(',');
    } else if (q.correctAnswer !== null && q.correctAnswer !== undefined) {
      dapAn = String(q.correctAnswer);
    }

    return {
      ma_mon: q.subject.code,
      muc_do: q.level,
      loai_cau_hoi: q.type,
      noi_dung: q.content,
      lua_chon_a: q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.MULTIPLE_CHOICE ? getOpt('A') : '',
      lua_chon_b: q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.MULTIPLE_CHOICE ? getOpt('B') : '',
      lua_chon_c: q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.MULTIPLE_CHOICE ? getOpt('C') : '',
      lua_chon_d: q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.MULTIPLE_CHOICE ? getOpt('D') : '',
      dap_an_dung: dapAn,
      sai_so: q.tolerance ?? '',
      loi_giai: q.explanation ?? '',
      chu_de: q.topic ?? '',
      trang_thai: q.status,
      nguon: q.source ?? '',
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'CauHoi');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
