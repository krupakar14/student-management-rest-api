import 'dotenv/config';
import defaultApp, { createApp } from './app.js';
import pool, { verifyDatabaseConnection } from './config/db.js';
import { createInMemoryPool } from './config/inMemoryDb.js';
import { createStudentController } from './controllers/studentController.js';
import { createStudentRouter } from './routes/studentRoutes.js';

const PORT = Number(process.env.PORT) || 3000;
const useInMemoryDb =
  process.argv.includes('--memory') || process.env.USE_IN_MEMORY_DB === 'true';

async function startServer() {
  try {
    let app = defaultApp;
    let activePool = pool;

    if (useInMemoryDb) {
      activePool = createInMemoryPool({ seed: true });
      const studentController = createStudentController(activePool);
      const studentRouter = createStudentRouter(studentController);
      app = createApp({ studentRouter });
      console.log('Running with in-memory store (no MySQL required).');
    } else {
      await verifyDatabaseConnection();
      console.log('MySQL connection verified successfully.');
    }

    const server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`${signal} received. Closing HTTP server and database pool...`);
      server.close(async () => {
        await activePool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to connect to MySQL on startup:', err.message);
    process.exit(1);
  }
}

startServer();
