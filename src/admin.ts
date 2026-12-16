// The back office's order list, newest first, 20 per page.
//   GET /admin/orders                   -> the newest 20 orders, and `next`
//   GET /admin/orders?after=<next>      -> the 20 after those (pass back the `next` you got)
//   GET /admin/orders?from=2025-03-14   -> start at that day: the newest 20 orders placed on or before it
// `next` is yours to design: the back office only passes it back. null means there is nothing older.
import type { FastifyInstance } from "fastify";
import { query } from "./db.ts";

type Q = { after?: string; from?: string };
const PAGE = 20;

export function adminRoutes(app: FastifyInstance) {
  app.get<{ Querystring: Q }>("/admin/orders", async (req) => {
    let page = 0;
    if (req.query.after) page = Number(req.query.after);
    if (req.query.from) {
      // Which page is that day on? Count the newer orders.
      const newer = await query("SELECT count(*)::int AS n FROM orders WHERE created_at >= $1::date + 1", [req.query.from]);
      page = Math.floor(newer.rows[0].n / PAGE);
    }
    // TODO(08): page 1 takes a few ms. A page from last spring takes seconds. Why, when both return 20 rows?
    const r = await query(
      "SELECT id, user_id, product_id, total_cents, created_at FROM orders ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2",
      [PAGE, page * PAGE]);
    return { orders: r.rows, next: r.rows.length === PAGE ? String(page + 1) : null };
  });
}
