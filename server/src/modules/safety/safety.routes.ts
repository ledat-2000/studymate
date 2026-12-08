import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import * as safetyController from './safety.controller.js';

const router = Router();
router.use(requireAuth);

router.post('/', safetyController.createBlock);
router.delete('/:userId', safetyController.removeBlock);

export default router;
