import { z } from 'zod';

export const selectSubjectSchema = z.object({
  subjectId: z.string().min(1, 'Thiếu mã ID môn học.'),
});
