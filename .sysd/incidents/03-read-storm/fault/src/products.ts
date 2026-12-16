// Product pages and price changes.
import type { FastifyInstance } from "fastify";
import { query, pool } from "./db.ts";
// import { redis } from "./cache.ts";   // Redis is running for this incident. See cache.ts for how to use it.

export function productRoutes(app: FastifyInstance) {
  // Product page: one call to product_page() builds the whole page in Postgres
  // (product + review count, average and star histogram). Every page view runs it.
  // TODO(03): the same 100 pages are built thousands of times a minute. Does it have to be?
  app.get<{ Params: { id: string } }>("/products/:id", async (req, reply) => {
    const id = Number(req.params.id);
    const r = await query("SELECT product_page($1) AS page", [id]);
    const page = r.rows[0].page;
    if (!page) return reply.code(404).send({ error: "not found" });
    return page;
  });

  // A shop manager changes a price. The old price is kept in price_history.
  // TODO(03): if pages are kept somewhere else too, what must happen here, and in which order?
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
