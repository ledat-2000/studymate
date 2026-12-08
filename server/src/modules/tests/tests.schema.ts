import { z } from 'zod';

export const saveAnswersSchema = z.object({
  questionId: z.string().min(1).optional(),
  answer: z.unknown().optional(),
  flaggedIds: z.array(z.string()).optional(),
});

export const submitAttemptSchema = z.object({
  answers: z.record(z.unknown()).optional(),
});

export type SaveAnswersInput = z.infer<typeof saveAnswersSchema>;
export type SubmitAttemptInput = z.infer<typeof submitAttemptSchema>;
