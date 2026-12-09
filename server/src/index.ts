import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import http from 'node:http';
import path from 'node:path';
import { env } from './config/env.js';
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

const app = express();
const httpServer = http.createServer(app);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.CLIENT_URL,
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

app.use(notFoundHandler);
app.use(errorHandler);

initSocketServer(httpServer);
startBoardPersistenceScheduler();

httpServer.listen(env.SERVER_PORT, () => {
  console.log(`🚀 StudyMate Server (HTTP + Socket.IO) đang chạy tại http://localhost:${env.SERVER_PORT}`);
});
