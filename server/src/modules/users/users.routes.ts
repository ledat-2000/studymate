import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import * as usersController from './users.controller.js';

const router = Router();

router.use(requireAuth);

router.patch('/me', usersController.updateMe);
router.post('/me/change-password', usersController.changePassword);
router.get('/me/attempts', usersController.listMyAttempts);
router.get('/me/sessions', usersController.listMySessions);
router.post('/me/subjects', usersController.addMySubject);
router.delete('/me/subjects/:subjectId', usersController.removeMySubject);

export default router;
