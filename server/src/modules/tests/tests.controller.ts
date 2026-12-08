import { NextFunction, Request, Response } from 'express';
import { saveAnswersSchema, submitAttemptSchema } from './tests.schema.js';
import * as testsService from './tests.service.js';

export async function startTest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const attempt = await testsService.startTestAttempt(req.user!.id, req.params.subjectCode);
    res.status(201).json({ attempt });
  } catch (err) {
    next(err);
  }
}

export async function saveAnswers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = saveAnswersSchema.parse(req.body);
    const result = await testsService.saveAttemptAnswers(req.user!.id, req.params.id, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function submitAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = submitAttemptSchema.parse(req.body ?? {});
    const result = await testsService.submitTestAttempt(req.user!.id, req.params.id, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const attempt = await testsService.getAttemptDetails(
      req.user!.id,
      req.user!.role,
      req.params.id
    );
    res.json({ attempt });
  } catch (err) {
    next(err);
  }
}
