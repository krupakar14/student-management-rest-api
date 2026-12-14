import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createInMemoryPool } from './config/inMemoryDb.js';
import { createStudentController } from './controllers/studentController.js';
import defaultStudentRouter, { createStudentRouter } from './routes/studentRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

/**
 * Creates and configures the Express application instance.
 */
export function createApp({ studentRouter = defaultStudentRouter } = {}) {
  const app = express();

  // Parse incoming JSON bodies and enforce a modest size limit
  app.use(express.json({ limit: '10kb' }));

  // Serve web dashboard on GET /
  app.use(express.static(publicDir));

  // Health-check endpoint for uptime monitoring and quick smoke tests
  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  // Student resource routes
  app.use('/api/students', studentRouter);

  // Unmatched routes -> 404, then centralized error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

function createDefaultApp() {
  const hasMySqlConfig = Boolean(
    process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME
  );
  const useInMemoryFallback =
    !hasMySqlConfig &&
    (process.env.VERCEL === '1' || process.env.USE_IN_MEMORY_DB === 'true');

  if (useInMemoryFallback) {
    const inMemoryPool = createInMemoryPool({ seed: true });
    const studentController = createStudentController(inMemoryPool);
    const studentRouter = createStudentRouter(studentController);
    return createApp({ studentRouter });
  }

  return createApp();
}

export default createDefaultApp();
