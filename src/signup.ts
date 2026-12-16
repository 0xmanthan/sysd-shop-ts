// Signup: create the account, send the welcome email, answer.
import type { FastifyInstance } from "fastify";
import { query } from "./db.ts";
import { sendWelcome } from "./mail.ts";
// import { channel } from "./queue.ts";   // RabbitMQ is running for this incident. See queue.ts.

export function signupRoutes(app: FastifyInstance) {
  app.post<{ Body: { email: string } }>("/signup", async (req, reply) => {
    const { email } = req.body;
    const r = await query("INSERT INTO users (email) VALUES ($1) RETURNING id", [email]);
    const id = r.rows[0].id;

    // TODO(05): the new user waits here for the email provider (800 ms, and only 10 at a time).
    // Does the user need to wait for their welcome email?
    await sendWelcome(email);

    return reply.code(201).send({ user_id: id });
  });
}
