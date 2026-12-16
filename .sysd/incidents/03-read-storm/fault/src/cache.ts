// Redis, ready to use (incident 03 onwards). It connects the first time you call redis().
//
//   const r = await redis();
//   await r.get("key")                      -> string, or null when missing
//   await r.set("key", "value", { EX: 30 }) -> store for 30 seconds
//   await r.del("key")                      -> remove
import { createClient } from "redis";

const client = createClient({ url: process.env.REDIS_URL ?? "redis://redis:6379" });
client.on("error", (e) => console.error("redis:", e.message));
let connecting: Promise<unknown> | null = null;

export async function redis() {
  if (!client.isOpen) {
    connecting ??= client.connect();
    await connecting;
  }
  return client;
}
