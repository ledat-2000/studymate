import { QuestionLevel, QuestionStatus, QuestionType, SubjectCategory } from '@prisma/client';
import { z } from 'zod';

export const createSubjectSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,20}$/, 'Mã môn học chỉ gồm chữ hoa không dấu, số và dấu gạch dưới (2–20 ký tự).'),
  name: z.string().trim().min(2, 'Tên môn học tối thiểu 2 ký tự.').max(120),
  category: z.nativeEnum(SubjectCategory),
  group: z.string().trim().min(2, 'Tên nhóm tối thiểu 2 ký tự.').max(80),
  description: z.string().trim().min(5, 'Mô tả ngắn tối thiểu 5 ký tự.').max(300),
  icon: z.string().trim().min(1).max(40).default('BookOpen'),
  order: z.coerce.number().int().min(0).default(100),
  isActive: z.boolean().default(true),
  questionsPerLevel: z.coerce.number().int().min(1).max(30).default(5),
  durationMinutes: z.coerce.number().int().min(5).max(180).default(25),
  retakeCooldownMinutes: z.coerce.number().int().min(0).max(1440).default(30),
});

export const updateSubjectSchema = createSubjectSchema.omit({ code: true }).partial();

const optionItemSchema = z.object({
  key: z.string().trim().min(1),
  text: z.string().trim().min(1, 'Nội dung lựa chọn không được để trống.'),
});

export const questionPayloadSchema = z
  .object({
    subjectId: z.string().min(1, 'Vui lòng chọn môn học.'),
    level: z.nativeEnum(QuestionLevel),
    type: z.nativeEnum(QuestionType),
    content: z.string().trim().min(3, 'Nội dung câu hỏi tối thiểu 3 ký tự.'),
    imageUrl: z.string().trim().url('Đường dẫn ảnh không hợp lệ.').optional().nullable().or(z.literal('')),
    options: z.array(optionItemSchema).default([]),
    correctAnswer: z.unknown(),
    tolerance: z.coerce.number().min(0).optional().nullable(),
    explanation: z.string().trim().optional().nullable(),
    topic: z.string().trim().max(120).optional().nullable(),
    status: z.nativeEnum(QuestionStatus).default(QuestionStatus.DRAFT),
    source: z.string().trim().max(200).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.type === QuestionType.SINGLE_CHOICE) {
      if (data.options.length !== 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'Câu hỏi trắc nghiệm 1 đáp án phải có đủ 4 lựa chọn.',
        });
      }
      const keys = new Set(data.options.map((o) => o.key));
      if (typeof data.correctAnswer !== 'string' || !keys.has(data.correctAnswer)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['correctAnswer'],
          message: 'Đáp án đúng phải khớp với một trong các lựa chọn.',
        });
      }
    } else if (data.type === QuestionType.MULTIPLE_CHOICE) {
      if (data.options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'Câu hỏi nhiều đáp án phải có ít nhất 2 lựa chọn.',
        });
      }
      const keys = new Set(data.options.map((o) => o.key));
      if (
        !Array.isArray(data.correctAnswer) ||
        data.correctAnswer.length === 0 ||
        !data.correctAnswer.every((k) => typeof k === 'string' && keys.has(k))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['correctAnswer'],
          message: 'Vui lòng chọn ít nhất 1 đáp án đúng hợp lệ.',
        });
      }
    } else if (data.type === QuestionType.TRUE_FALSE) {
      if (data.correctAnswer !== 'TRUE' && data.correctAnswer !== 'FALSE') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['correctAnswer'],
          message: 'Đáp án đúng của câu Đúng/Sai phải là TRUE hoặc FALSE.',
        });
      }
    } else if (data.type === QuestionType.NUMERIC) {
      const num = Number(String(data.correctAnswer).replace(',', '.'));
      if (data.correctAnswer === '' || data.correctAnswer === null || data.correctAnswer === undefined || !Number.isFinite(num)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['correctAnswer'],
          message: 'Đáp án của câu hỏi tính toán phải là một số hợp lệ.',
        });
      }
    }
  });

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
export type QuestionPayloadInput = z.infer<typeof questionPayloadSchema>;

export const lockUserSchema = z.object({
  isLocked: z.boolean(),
});

export const resolveReportSchema = z.object({
  lockReportedUser: z.boolean().optional().default(false),
});

