import 'dotenv/config';
import express from 'express';
import cors from "cors";
import { standardsRouter } from './routes/standards.route.js';
import { authRouter } from './routes/auth.route.js';
import { timersRouter } from './routes/timers.route.js';
import { exercisesRouter } from './routes/exercises.route.js';
import { groupsRouter, invitesRouter } from './routes/groups.route.js';
import { workoutsRouter } from './routes/workouts.route.js';
import { levelsRouter } from './routes/levels.route.js';
import { errorHandler } from './http/errors.js';
import { warnIfMailMisconfigured } from './mail/mailer.js';
import { analyticsRouter } from './routes/analytics.route.js';
import { adminRouter } from './routes/admin.route.js';
import { localizeResponses } from './i18n/localize.middleware.js';

const app = express();
const allowedOrigins = new Set([
  'http://localhost:5173',
  ...(process.env.FRONTEND_URL ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
]);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept-Language'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
}));
app.use(localizeResponses);
app.use(express.json());


app.get('/', (req, res) => {
  res.json({ message: 'Hello from backend!' });
});
app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));

app.use('/auth', authRouter);
app.use("/standards", standardsRouter);
app.use('/timers', timersRouter);
app.use('/exercises', exercisesRouter);
app.use('/groups', groupsRouter);
app.use('/invites', invitesRouter);
app.use('/workouts', workoutsRouter);
app.use('/levels', levelsRouter);
app.use('/analytics', analyticsRouter);
app.use('/admin', adminRouter);
app.use(errorHandler);

warnIfMailMisconfigured();

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
