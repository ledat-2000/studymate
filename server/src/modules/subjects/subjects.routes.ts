import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import * as subjectsController from './subjects.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/', subjectsController.listSubjects);

export default router;
