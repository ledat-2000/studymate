import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authRateLimiter, loginRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import * as authController from './auth.controller.js';

const router = Router();

router.post('/register', authController.register);
router.post('/login', loginRateLimiter, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);
router.post('/forgot-password', authRateLimiter, authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

export default router;
