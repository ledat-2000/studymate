import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { createImageUploadMiddleware } from '../../middlewares/upload.middleware.js';
import * as roomsController from './rooms.controller.js';

const boardImageUpload = createImageUploadMiddleware(
  5 * 1024 * 1024,
  'Chỉ hỗ trợ chèn ảnh định dạng JPG, PNG hoặc WEBP (tối đa 5MB).'
);

const router = Router();
router.use(requireAuth);

router.get('/:id', roomsController.getRoom);
router.get('/:id/messages', roomsController.getMessages);
router.get('/:id/board', roomsController.getBoard);
router.post('/:id/files', boardImageUpload.single('file'), roomsController.uploadBoardFile);

export default router;
