// Checkout: a buyer orders one product. client_ref is the order's id from the buyer's phone:
// the phone makes one up per purchase and sends it again if it has to try again.
import type { FastifyInstance } from "fastify";
import { pool } from "./db.ts";

type Buy = { user_id: number; product_id: number; qty?: number; client_ref: string };

export function checkoutRoutes(app: FastifyInstance) {
  app.post<{ Body: Buy }>("/checkout", async (req, reply) => {
    const { user_id, product_id, client_ref } = req.body;
    const qty = req.body.qty ?? 1;

    // TODO(07): the database can disappear for a few seconds (failover). What should this request do then?
    // TODO(07): the phone gives up after 3 s and sends the same purchase again. What if the first one still lands?
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const p = await client.query(
        "UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING price_cents", [product_id, qty]);
      if (p.rowCount === 0) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "sold out" }); }
      const o = await client.query(
        "INSERT INTO orders (user_id, product_id, qty, total_cents, client_ref) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [user_id, product_id, qty, p.rows[0].price_cents * qty, client_ref]);
      await client.query("COMMIT");
      return reply.code(201).send({ order_id: o.rows[0].id });
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  });
}
