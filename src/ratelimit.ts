// Limits for the public API (incident 06). This hook runs before every /api/ request.
// Each partner sends its own key in the x-api-key header.
import type { FastifyInstance } from "fastify";
import { redis } from "./cache.ts";

export function rateLimit(app: FastifyInstance) {
  app.addHook("onRequest", async (req, reply) => {
    if (!req.url.startsWith("/api/")) return;
    const key = String(req.headers["x-api-key"] ?? "anonymous");

    // TODO(06): every partner shares this app and its database. One of them now sends 20x its usual traffic.
    // Each key may make 40 requests a second, with bursts of up to 40. Over that: answer 429 with a
    // Retry-After header, cheaply, without touching the database.
  });
}
