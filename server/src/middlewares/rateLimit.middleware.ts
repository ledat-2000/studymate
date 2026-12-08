import rateLimit from 'express-rate-limit';

const rateLimitMessage = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Bạn đã thực hiện quá 10 lần trong 15 phút. Vui lòng thử lại sau.',
  },
};

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage,
});
