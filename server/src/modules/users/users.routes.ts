import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { createImageUploadMiddleware } from '../../middlewares/upload.middleware.js';
import * as usersController from './users.controller.js';

const avatarUpload = createImageUploadMiddleware(
  2 * 1024 * 1024,
  'Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG hoặc WEBP (tối đa 2MB).'
);

const router = Router();

router.use(requireAuth);

router.get('/me/profile', usersController.getMyFullProfile);
router.patch('/me', usersController.updateMe);
router.post('/me/avatar', avatarUpload.single('file'), usersController.uploadAvatar);
router.post('/me/change-password', usersController.changePassword);
router.get('/me/attempts', usersController.listMyAttempts);
router.get('/me/sessions', usersController.listMySessions);
router.post('/me/subjects', usersController.addMySubject);
router.delete('/me/subjects/:subjectId', usersController.removeMySubject);

router.get('/:id/public', usersController.getPublicProfile);

export default router;
