import multer from 'multer';
import { AppError } from '../utils/errors.js';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

/**
 * Tạo middleware Multer kiểm tra định dạng ảnh (JPG/PNG/WEBP) và giới hạn dung lượng.
 */
export function createImageUploadMiddleware(maxBytes: number, errorMessage: string) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_IMAGE_MIMES.has(file.mimetype.toLowerCase())) {
        cb(null, true);
      } else {
        cb(new AppError(400, 'INVALID_IMAGE_TYPE', errorMessage));
      }
    },
  });
}
