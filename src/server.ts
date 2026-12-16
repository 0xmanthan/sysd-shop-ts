// The sysd shop: products, users, orders, checkout.
import Fastify from "fastify";
import { readFileSync } from "node:fs";
import { query } from "./db.ts";
import { registry, httpDuration, track } from "./metrics.ts";
import { ordersRoutes } from "./orders.ts";
import { productRoutes } from "./products.ts";
import { checkoutRoutes } from "./checkout.ts";
import { signupRoutes } from "./signup.ts";
import { rateLimit } from "./ratelimit.ts";
import { adminRoutes } from "./admin.ts";
import { describeRoutes } from "./describe.ts";

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? "warn" } });

app.addHook("onRequest", async (req) => { (req as any).t0 = process.hrtime.bigint(); track.start(); });
app.addHook("onResponse", async (req, reply) => {
  track.end();
  const secs = Number(process.hrtime.bigint() - (req as any).t0) / 1e9;
  httpDuration.observe({ route: req.routeOptions.url ?? "unknown", status: String(reply.statusCode) }, secs);
});

app.get("/health", async () => ({ ok: true }));

// The public API (incident 06): partners call it with their own key in the x-api-key header.
rateLimit(app);
app.get<{ Params: { id: string } }>("/api/products/:id", async (req, reply) => {
  const id = Number(req.params.id);
  const p = await query("SELECT id, name, price_cents, stock FROM products WHERE id = $1", [id]);
  if (p.rowCount === 0) return reply.code(404).send({ error: "not found" });
  const r = await query("SELECT count(*)::int AS reviews FROM reviews WHERE product_id = $1", [id]);
  return { ...p.rows[0], reviews: r.rows[0].reviews };
});
const dash = readFileSync(new URL("../public/dash.html", import.meta.url), "utf8");
app.get("/dash", async (_req, reply) => reply.type("text/html").send(dash)); // live graphs, no Grafana needed
app.get("/metrics", async (_req, reply) => reply.type(registry.contentType).send(await registry.metrics()));

app.get<{ Querystring: { limit?: string } }>("/products", async (req) => {
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  return (await query("SELECT id, name, price_cents FROM products ORDER BY id LIMIT $1", [limit])).rows;
});

productRoutes(app);
checkoutRoutes(app);
signupRoutes(app);
adminRoutes(app);
describeRoutes(app);
ordersRoutes(app);

// The supplier's price import (incident 03). Another system that writes prices straight into the database
// and knows nothing about your cache. Not yours to change: the load test uses it to see how stale pages get.
app.post<{ Body: { id: number; price_cents: number } }>("/internal/import-price", async (req) => {
  const { id, price_cents } = req.body;
  await query("UPDATE products SET price_cents = $2 WHERE id = $1", [id, price_cents]);
  return { id, price_cents };
});

// Errors that carry a statusCode (e.g. 503) are sent as that status; anything else is a 500.
app.setErrorHandler((err: any, _req, reply) => {
  const status = err.statusCode ?? 500;
  if (status >= 500) app.log.error(err);
  if (status === 503) reply.header("Retry-After", "1");
  reply.code(status).send({ error: status === 500 ? "server error" : err.message });
});

await app.listen({ host: "0.0.0.0", port: 8080 });
console.log("shop listening on :8080");
