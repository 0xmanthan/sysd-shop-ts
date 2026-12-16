// Product pages and price changes.
import type { FastifyInstance } from "fastify";
import { query, pool } from "./db.ts";

export function productRoutes(app: FastifyInstance) {
  // Product page: the product and its review summary.
  app.get<{ Params: { id: string } }>("/products/:id", async (req, reply) => {
    const id = Number(req.params.id);
    const product = await query("SELECT id, name, price_cents, stock FROM products WHERE id = $1", [id]);
    if (product.rows.length === 0) return reply.code(404).send({ error: "not found" });
    const reviews = await query(
      "SELECT count(*)::int AS count, coalesce(round(avg(rating), 1), 0)::float AS avg FROM reviews WHERE product_id = $1", [id]);
    return { ...product.rows[0], reviews: reviews.rows[0] };
  });

  // A shop manager changes a price. The old price is kept in price_history.
  app.put<{ Params: { id: string }; Body: { price_cents: number } }>("/products/:id/price", async (req, reply) => {
    const id = Number(req.params.id);
    const { price_cents } = req.body;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const old = await client.query("SELECT price_cents FROM products WHERE id = $1 FOR UPDATE", [id]);
      if (old.rowCount === 0) { await client.query("ROLLBACK"); return reply.code(404).send({ error: "not found" }); }
      await client.query("UPDATE products SET price_cents = $2 WHERE id = $1", [id, price_cents]);
      await client.query("INSERT INTO price_history (product_id, old_cents, new_cents) VALUES ($1, $2, $3)",
        [id, old.rows[0].price_cents, price_cents]);
      await client.query("COMMIT");
      return { id, price_cents };
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; }
    finally { client.release(); }
  });
}
