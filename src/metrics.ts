// Prometheus metrics. Grafana (http://localhost:3000) graphs these. You don't need to edit this file.
import client from "prom-client";
import { pool } from "./db.ts";

export const registry = new client.Registry();

export const httpDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request time, by route and status",
  labelNames: ["route", "status"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});

// The connection pool, read at every scrape.
new client.Gauge({
  name: "db_pool_connections", help: "Connections in the pool: total open, idle, and requests waiting for one",
  labelNames: ["state"], registers: [registry],
  collect() {
    this.set({ state: "total" }, pool.totalCount);
    this.set({ state: "idle" }, pool.idleCount);
    this.set({ state: "waiting" }, pool.waitingCount);
  },
});

new client.Gauge({
  name: "http_requests_in_flight", help: "Requests the app is working on right now",
  registers: [registry], collect() { this.set(inFlight); },
});
export let inFlight = 0;
export const track = { start() { inFlight++; }, end() { inFlight--; } };

// Incident 09: count every time your circuit breaker opens (llmBreakerOpens.inc()). The grader reads it.
export const llmBreakerOpens = new client.Counter({
  name: "llm_breaker_opens_total", help: "Times the LLM circuit breaker went from closed (or half-open) to open",
  registers: [registry],
});
