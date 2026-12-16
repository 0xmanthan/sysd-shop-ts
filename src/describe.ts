// "Describe this product": an LLM writes a friendly description. The page shows whatever this returns.
import type { FastifyInstance } from "fastify";
import { pool } from "./db.ts";
import { complete, stream } from "./llm.ts";
import { llmBreakerOpens } from "./metrics.ts";

export function describeRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>("/products/:id/describe", async (req, reply) => {
    const client = await pool.connect();
    try {
      const p = await client.query("SELECT name, blurb FROM products WHERE id = $1", [Number(req.params.id)]);
      if (p.rowCount === 0) return reply.code(404).send({ error: "not found" });

      // TODO(09): the user stares at a blank box until all 600 tokens are written (~30 s).
      // TODO(09): sometimes the LLM API stops answering at all. What happens to this request, and to everyone else's?
      const text = await complete(`Describe ${p.rows[0].name} for a shopper in 100 words.`);
      return { text };
    } finally {
      client.release();
    }
  });
}
