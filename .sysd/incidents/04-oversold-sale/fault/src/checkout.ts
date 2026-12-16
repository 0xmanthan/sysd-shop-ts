// Checkout: a buyer orders one product. The stock goes down and an order is written.
import type { FastifyInstance } from "fastify";
import { pool } from "./db.ts";

type Buy = { user_id: number; product_id: number; qty?: number };

export function checkoutRoutes(app: FastifyInstance) {
  app.post<{ Body: Buy }>("/checkout", async (req, reply) => {
    const { user_id, product_id } = req.body;
    const qty = req.body.qty ?? 1;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Look at the stock, then decide.
      // TODO(04): 500 buyers run this at once. Two of them can both read "1 left". What happens next?
      const p = await client.query("SELECT stock, price_cents FROM products WHERE id = $1", [product_id]);
      if (p.rowCount === 0) { await client.query("ROLLBACK"); return reply.code(404).send({ error: "no such product" }); }
      const { stock, price_cents } = p.rows[0];
      if (stock < qty) { await client.query("ROLLBACK"); return reply.code(409).send({ error: "sold out" }); }

      await client.query("UPDATE products SET stock = $2 WHERE id = $1", [product_id, stock - qty]);
      const o = await client.query(
        "INSERT INTO orders (user_id, product_id, qty, total_cents) VALUES ($1, $2, $3, $4) RETURNING id",
        [user_id, product_id, qty, price_cents * qty]);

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
