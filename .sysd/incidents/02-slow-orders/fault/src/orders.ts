// The "My orders" page: a user's 20 most recent orders, each with its product name.
import type { FastifyInstance } from "fastify";
import { query } from "./db.ts";

export function ordersRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>("/users/:id/orders", async (req) => {
    const userId = Number(req.params.id);

    // TODO(02): how does Postgres find this user's orders among 3 million rows?
    const orders = await query(
      "SELECT id, product_id, qty, total_cents, created_at FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20",
      [userId]);

    // TODO(02): how many trips to the database does this page make?
    const result = [];
    for (const o of orders.rows) {
      const p = await query("SELECT name FROM products WHERE id = $1", [o.product_id]);
      result.push({ ...o, product_name: p.rows[0]?.name });
    }
    return { user_id: userId, orders: result };
  });
}
