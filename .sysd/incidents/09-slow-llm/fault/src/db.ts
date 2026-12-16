// The shop's connection pool, as it was left after the earlier incidents.
import pg from "pg";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  connectionTimeoutMillis: 1000,
  statement_timeout: 2000,
  query_timeout: 3000,
});

// A connection whose server died emits "error", in the pool or while a request holds it.
// With no listener, Node crashes the whole app. Listen on both.
pool.on("error", (e) => console.error("db: idle connection lost:", e.message));
pool.on("connect", (client) => client.on("error", (e) => console.error("db: connection lost:", e.message)));

export async function query(text: string, params: unknown[] = []) {
  try {
    return await pool.query(text, params);
  } catch (e: any) {
    if (/timeout exceeded when trying to connect/i.test(e.message)) {
      throw Object.assign(new Error("busy, retry soon"), { statusCode: 503 });
    }
    throw e;
  }
}

// Connection-level failures: the server went away or isn't accepting connections yet. Safe to retry
// only if the work is idempotent (see checkout.ts).
const lostConnection = (e: any) =>
  /terminat|ECONNREFUSED|ECONNRESET|EPIPE|Connection ended|timeout exceeded when trying to connect|the database system is (starting up|shutting down)|read-only transaction|recovery is in progress/i
    .test(String(e?.message));

export async function withRetry<T>(fn: () => Promise<T>, totalMs = 20_000): Promise<T> {
  const t0 = Date.now();
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (!lostConnection(e) || Date.now() - t0 > totalMs) throw e;
      const backoff = Math.min(2000, 100 * 2 ** attempt);   // 100, 200, 400 ... capped at 2 s
      await new Promise((r) => setTimeout(r, Math.random() * backoff)); // "full jitter"
    }
  }
}
