import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors.js';
import * as boardService from './board.service.js';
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

export async function getMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const messages = await roomsService.getRoomMessagesForUser(
      req.params.id,
      req.user!.id,
      req.user!.role
    );
    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function getBoard(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const board = await roomsService.getRoomBoardForUser(
      req.params.id,
      req.user!.id,
      req.user!.role
    );
    res.json({ board });
  } catch (err) {
    next(err);
  }
}

export async function uploadBoardFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Vui lòng chọn tệp ảnh để tải lên.');
    }

    const file = await boardService.saveUploadedBoardFile(
      req.params.id,
      req.user!.id,
      req.file.buffer,
      req.file.mimetype
    );
    res.status(201).json({ file });
  } catch (err) {
    next(err);
  }
}
