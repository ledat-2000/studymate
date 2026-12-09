import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { AppError } from '../../utils/errors.js';
import * as roomsController from './rooms.controller.js';

const boardImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          400,
          'INVALID_IMAGE_TYPE',
          'Chỉ hỗ trợ chèn ảnh định dạng JPG, PNG hoặc WEBP (tối đa 5MB).'
        )
      );
    }
  },
});

const router = Router();
router.use(requireAuth);

router.get('/:id', roomsController.getRoom);
router.get('/:id/messages', roomsController.getMessages);
router.get('/:id/board', roomsController.getBoard);
router.post('/:id/files', boardImageUpload.single('file'), roomsController.uploadBoardFile);

export default router;
