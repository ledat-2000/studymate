import { NextFunction, Request, Response } from 'express';
import { blockUserSchema, createReportSchema } from './safety.schema.js';
import * as safetyService from './safety.service.js';

export async function createBlock(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = blockUserSchema.parse(req.body);
    const result = await safetyService.blockUser(req.user!.id, input.userId);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function removeBlock(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await safetyService.unblockUser(req.user!.id, req.params.userId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function submitReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = createReportSchema.parse(req.body);
    const result = await safetyService.createReport(req.user!.id, input);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
