import mysql from 'mysql2/promise';

/**
 * Shared MySQL connection pool configured via environment variables.
 * Using a pool reuses open TCP connections across requests instead of
 * opening and tearing down a connection for every HTTP call.
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  decimalNumbers: true,
});

/**
 * Verifies MySQL connectivity on startup by acquiring a connection
 * from the pool, running a lightweight ping, and always releasing it.
 *
 * @param {import('mysql2/promise').Pool} [dbPool=pool]
 */
export async function verifyDatabaseConnection(dbPool = pool) {
  let connection;
  try {
    connection = await dbPool.getConnection();
    await connection.ping();
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

export default pool;
