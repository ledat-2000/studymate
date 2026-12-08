import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import * as testsController from './tests.controller.js';

export const testsRouter = Router();
testsRouter.use(requireAuth);
testsRouter.post('/:subjectCode/start', testsController.startTest);

export const attemptsRouter = Router();
attemptsRouter.use(requireAuth);
attemptsRouter.patch('/:id/answers', testsController.saveAnswers);
attemptsRouter.post('/:id/submit', testsController.submitAttempt);
attemptsRouter.get('/:id', testsController.getAttempt);
