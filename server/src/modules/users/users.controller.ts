import { NextFunction, Request, Response } from 'express';
import * as roomsService from '../rooms/rooms.service.js';
import { selectSubjectSchema } from '../subjects/subjects.schema.js';
import * as subjectsService from '../subjects/subjects.service.js';
import { changePasswordSchema, updateProfileSchema } from './users.schema.js';
import * as usersService from './users.service.js';

export async function updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = updateProfileSchema.parse(req.body);
    const user = await usersService.updateMyProfile(req.user!.id, input);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = changePasswordSchema.parse(req.body);
    const result = await usersService.changeMyPassword(req.user!.id, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listMyAttempts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const subjectCode = typeof req.query.subject === 'string' ? req.query.subject : undefined;
    const attempts = await usersService.getMyAttempts(req.user!.id, subjectCode);
    res.json({ attempts });
  } catch (err) {
    next(err);
  }
}

export async function addMySubject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = selectSubjectSchema.parse(req.body);
    const result = await subjectsService.selectUserSubject(req.user!.id, input.subjectId);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function removeMySubject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await subjectsService.unselectUserSubject(req.user!.id, req.params.subjectId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listMySessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessions = await roomsService.getMySessions(req.user!.id);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
}
