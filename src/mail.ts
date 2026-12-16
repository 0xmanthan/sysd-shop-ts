// The email provider's API (incident 05). You don't need to change this file.
//
//   await sendWelcome("ana@example.com")                 -> sends, takes ~800 ms
//   await sendWelcome("ana@example.com", "welcome:42")   -> with an idempotency key: the provider sends
//                                                            each key at most once, however often you call
// Throws MailError on failure. err.retry is true for "try again later" (503), false for "never works" (4xx).
export class MailError extends Error {
  status: number; retry: boolean;
  constructor(message: string, status: number, retry: boolean) { super(message); this.status = status; this.retry = retry; }
}

export async function sendWelcome(to: string, key?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (key) headers["idempotency-key"] = key;
  let r: Response;
  try {
    r = await fetch(`${process.env.MAILER_URL ?? "http://mailer:8025"}/send`, {
      method: "POST", headers, body: JSON.stringify({ to, subject: "Welcome to the shop" }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e: any) {
    throw new MailError(`mailer unreachable: ${e.message}`, 0, true);
  }
  if (r.ok) return r.json();
  throw new MailError(`mailer said ${r.status}`, r.status, r.status >= 500);
}
