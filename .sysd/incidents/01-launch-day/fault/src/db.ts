// How the shop talks to Postgres: one shared connection pool.
// Every request borrows a connection, runs its queries, and gives it back.
import pg from "pg";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  // TODO(01): what happens when all connections are busy and request #3 arrives?
  // TODO(01): what happens if one query never finishes?
});

export async function query(text: string, params: unknown[] = []) {
  return pool.query(text, params);
}
