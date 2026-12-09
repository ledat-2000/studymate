import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALLOWED_CLIENT_ORIGINS, env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import adminRouter from './modules/admin/admin.routes.js';
import authRouter from './modules/auth/auth.routes.js';
import { startBoardPersistenceScheduler } from './modules/rooms/board.service.js';
import roomsRouter from './modules/rooms/rooms.routes.js';
import { blocksRouter, reportsRouter } from './modules/safety/safety.routes.js';
import subjectsRouter from './modules/subjects/subjects.routes.js';
import { attemptsRouter, testsRouter } from './modules/tests/tests.routes.js';
import usersRouter from './modules/users/users.routes.js';
import { initSocketServer } from './socket/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = http.createServer(app);

// Tin cậy header proxy (x-forwarded-proto, x-forwarded-for) khi chạy sau Render hoặc Cloudflare Tunnel
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'script-src': ["'self'", 'blob:'],
        'worker-src': ["'self'", 'blob:'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'blob:'],
        'connect-src': ["'self'", 'ws:', 'wss:', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
      },
    },
  })
);
app.use(
  cors({
    origin: ALLOWED_CLIENT_ORIGINS,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

// Phục vụ tệp ảnh đại diện / ảnh bài học / bảng trắng
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'StudyMate API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/subjects', subjectsRouter);
app.use('/api/tests', testsRouter);
app.use('/api/attempts', attemptsRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/blocks', blocksRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/admin', adminRouter);

app.use('/api', notFoundHandler);

// Phục vụ giao diện React đã build ở chế độ production / tunnel 1 cổng duy nhất
const clientDistCandidates = [
  path.resolve(__dirname, '../../../client/dist'),
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
];
const clientDistPath = clientDistCandidates.find((p) => fs.existsSync(path.join(p, 'index.html')));
const shouldServeClient = env.NODE_ENV === 'production' || env.SERVE_CLIENT === 'true';

if (shouldServeClient && clientDistPath) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.use(notFoundHandler);
}

app.use(errorHandler);

initSocketServer(httpServer);
startBoardPersistenceScheduler();

httpServer.listen(env.SERVER_PORT, () => {
  console.log(`🚀 StudyMate Server (HTTP + Socket.IO) đang chạy tại http://localhost:${env.SERVER_PORT}`);
});
