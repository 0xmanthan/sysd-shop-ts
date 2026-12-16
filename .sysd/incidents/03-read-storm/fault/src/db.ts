// The shop's connection pool, as a good engineer left it after incident 01.
import pg from "pg";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // Size from Little's law: 300 req/s x ~22 ms per request ≈ 7 busy connections. 20 gives headroom,
  // and stays far below Postgres max_connections (100) even with a few app instances.
  max: 20,
  connectionTimeoutMillis: 1000,  // wait at most 1 s for a free connection, then fail fast
  statement_timeout: 2000,         // Postgres cancels any query running over 2 s
  query_timeout: 3000,             // and the client gives up on it after 3 s
});

export async function query(text: string, params: unknown[] = []) {
  try {
    return await pool.query(text, params);
  } catch (e: any) {
    // Pool exhausted: tell the client to retry soon instead of hanging until it times out.
    if (/timeout exceeded when trying to connect/i.test(e.message)) {
      throw Object.assign(new Error("busy, retry soon"), { statusCode: 503 });
    }
    throw e;
  }
}
