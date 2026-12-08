import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import * as roomsController from './rooms.controller.js';

const router = Router();
router.use(requireAuth);

router.get('/:id', roomsController.getRoom);

export default router;
