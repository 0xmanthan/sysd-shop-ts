// RabbitMQ, ready to use (incident 05). It connects the first time you call channel().
// The queues already exist: "welcome" for welcome emails, and "welcome.dead" where rejected messages end up.
//
//   const ch = await channel();
//   ch.sendToQueue("welcome", Buffer.from(JSON.stringify(msg)), { persistent: true })   -> publish
//   await ch.prefetch(10)                        -> deliver at most 10 unacked messages to this worker at a time
//   await ch.consume("welcome", async (m) => {   -> called for each message
//     const msg = JSON.parse(m!.content.toString());
//     ch.ack(m!)                                 -> done: the queue forgets it
//     ch.nack(m!, false, true)                   -> put it back on the queue (it comes again)
//     ch.nack(m!, false, false)                  -> give up: it moves to "welcome.dead"
//   });
// A message that was delivered but never acked (the worker died) is delivered again.
import amqp from "amqplib";

let ch: Promise<amqp.Channel> | null = null;

export function channel() {
  ch ??= (async () => {
    const conn = await amqp.connect(process.env.AMQP_URL ?? "amqp://shop:shop@rabbitmq:5672");
    conn.on("error", (e) => console.error("rabbitmq:", e.message));
    const c = await conn.createChannel();
    await c.assertQueue("welcome.dead", { durable: true });
    await c.assertQueue("welcome", { durable: true, deadLetterExchange: "", deadLetterRoutingKey: "welcome.dead" });
    return c;
  })();
  return ch;
}
