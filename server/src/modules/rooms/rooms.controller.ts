import { NextFunction, Request, Response } from 'express';
import * as roomsService from './rooms.service.js';

export async function getRoom(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const room = await roomsService.getRoomStateForUser(
      req.params.id,
      req.user!.id,
      req.user!.role
    );
    res.json({ room });
  } catch (err) {
    next(err);
  }
}
