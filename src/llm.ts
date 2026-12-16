// The LLM API (incident 09). You don't need to change this file.
//
//   const text = await complete(prompt)                  -> the whole answer, after ~30 s
//   for await (const t of stream(prompt, signal)) {...}  -> one token at a time; the first after ~0.5 s
//
// Both take an optional AbortSignal: abort it (e.g. AbortSignal.timeout(2000)) and they throw.
const URL_ = `${process.env.LLM_URL ?? "http://llm:8090"}/v1/chat/completions`;
const body = (prompt: string, stream: boolean) =>
  JSON.stringify({ model: "shop-small", stream, messages: [{ role: "user", content: prompt }] });

export async function complete(prompt: string, signal?: AbortSignal): Promise<string> {
  const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: body(prompt, false), signal });
  if (!r.ok) throw new Error(`llm said ${r.status}`);
  const j: any = await r.json();
  return j.choices[0].message.content;
}

export async function* stream(prompt: string, signal?: AbortSignal): AsyncGenerator<string> {
  const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: body(prompt, true), signal });
  if (!r.ok || !r.body) throw new Error(`llm said ${r.status}`);
  const dec = new TextDecoder();
  let buf = "";
  for await (const chunk of r.body as any) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const line = buf.slice(0, i).replace(/^data: /, ""); buf = buf.slice(i + 2);
      if (line === "[DONE]") return;
      yield JSON.parse(line).choices[0].delta.content;
    }
  }
}
