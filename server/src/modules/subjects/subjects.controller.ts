import { NextFunction, Request, Response } from 'express';
import * as subjectsService from './subjects.service.js';

export async function listSubjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const subjects = await subjectsService.listAvailableSubjectsForUser(req.user!.id, q);
    res.json({ subjects });
  } catch (err) {
    next(err);
  }
}
