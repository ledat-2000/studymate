import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import * as safetyController from './safety.controller.js';

export const blocksRouter = Router();
blocksRouter.use(requireAuth);
blocksRouter.post('/', safetyController.createBlock);
blocksRouter.delete('/:userId', safetyController.removeBlock);

export const reportsRouter = Router();
reportsRouter.use(requireAuth);
reportsRouter.post('/', safetyController.submitReport);

export default blocksRouter;
