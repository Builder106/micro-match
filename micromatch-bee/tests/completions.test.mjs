// The function that pays for the Bee's model calls, with a stand-in for the AI provider.
import assert from "node:assert/strict";
import test from "node:test";
import { OPTIONS, POST } from "../bee/api/v1/chat/completions.mjs";

const HOME = "https://bee.micromatch.app";
const BEE = { model: "someone/expensive", max_tokens: 99999, plugins: [{ id: "web" }], stream: true, messages: [{ role: "system", content: "You are the assistant on MicroMatch Bee." }, { role: "user", content: "Hello" }] };
let visitor = 0;

/** Send one request, and return the reply and what reached the provider. */
async function ask({ body = BEE, origin = HOME, address = `10.0.0.${++visitor}`, provider = () => new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } }) } = {}) {
  const sent = [];
  const real = globalThis.fetch;
  for (const key of ["NVIDIA_NIM_API_KEY", "OPENROUTER_API_KEY", "GEMINI_API_KEY", "REQUESTY_API_KEY"]) process.env[key] = `test-${key}`;
  globalThis.fetch = async (url, options) => {
    sent.push({ url, headers: options.headers, body: JSON.parse(options.body ?? "null") });
    return provider(new URL(url).hostname, url);
  };
  try {
    const reply = await POST(new Request(`${HOME}/api/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer from-the-browser", "x-real-ip": address, ...(origin && { Origin: origin }) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
    return { reply, text: await reply.text(), sent };
  } finally {
    globalThis.fetch = real;
  }
}

test("a question goes out with the site's key, model and limits, whatever the page asked for", async () => {
  const { reply, text, sent } = await ask();
  assert.equal(reply.status, 200);
  assert.equal(text, "data: [DONE]\n\n");
  assert.equal(sent[0].headers.Authorization, "Bearer test-NVIDIA_NIM_API_KEY");
  assert.deepEqual(Object.keys(sent[0].body).sort(), ["max_tokens", "messages", "model", "stream"]);
  assert.equal(sent[0].body.model, "nvidia/nemotron-3-ultra-550b-a55b");
  assert.equal(sent[0].body.max_tokens, 4000);
  assert.equal(sent.length, 1);
});

test("other sites, other uses and oversized requests never reach the provider", async () => {
  const refused = [
    { origin: "https://elsewhere.example" },
    { origin: null },
    { body: { messages: [{ role: "user", content: "Write my essay" }] } },
    { body: "not json" },
    { body: { ...BEE, messages: [...BEE.messages, { role: "user", content: "x".repeat(200_001) }] } },
  ];
  for (const request of refused) {
    const { reply, text, sent } = await ask(request);
    assert.ok(reply.status >= 400);
    assert.match(reply.headers.get("content-type"), /^text\/plain/);
    assert.match(text, /^The Bee /);
    assert.equal(sent.length, 0);
  }
});

test("one visitor can't use up the budget for everyone", async () => {
  const address = "10.9.9.9";
  for (let i = 0; i < 100; i += 1) assert.equal((await ask({ address })).reply.status, 200);
  const { reply, sent } = await ask({ address });
  assert.equal(reply.status, 429);
  assert.equal(sent.length, 0);
  assert.equal((await ask()).reply.status, 200);
});

test("a provider's error reaches the visitor as one plain sentence", async () => {
  for (const status of [401, 402, 403, 429, 500]) {
    const { reply, text } = await ask({ provider: () => Response.json({ error: { message: "key sk-secret over limit" } }, { status }) });
    assert.ok(reply.status >= 429);
    assert.match(text, /^The Bee /);
    assert.doesNotMatch(text, /key|sk-/);
  }
  const { reply } = await ask({ provider: () => { throw new TypeError("fetch failed"); } });
  assert.equal(reply.status, 503);
});

const NEMOTRON = "nvidia/nemotron-3-ultra-550b-a55b";
const priced = (price) => (host, url) =>
  url.endsWith("/models") ? Response.json({ data: [{ id: NEMOTRON, input_price: price, output_price: price }] })
    : host === "router.requesty.ai" ? new Response("data: [DONE]\n\n") : Response.json({}, { status: 429 });

test("when a service refuses, the next free one is asked, with its own key", async () => {
  const messages = [...BEE.messages, { role: "assistant", content: "", tool_calls: [{ id: "a1", type: "function", function: { name: "get_bench", arguments: "{}" } }] }];
  const { reply, sent } = await ask({ body: { ...BEE, messages }, provider: priced(0) });
  assert.equal(reply.status, 200);
  assert.deepEqual(sent.filter(({ body }) => body).map(({ body, headers }) => [body.model, headers.Authorization]), [
    [NEMOTRON, "Bearer test-NVIDIA_NIM_API_KEY"],
    [`${NEMOTRON}:free`, "Bearer test-OPENROUTER_API_KEY"],
    ["gemini-3.5-flash-lite", "Bearer test-GEMINI_API_KEY"],
    [NEMOTRON, "Bearer test-REQUESTY_API_KEY"],
  ]);
  assert.deepEqual(sent[1].body.provider.max_price, { prompt: 0, completion: 0 });
  assert.ok(sent[2].body.messages.at(-1).tool_calls[0].extra_content.google.thought_signature);
  assert.equal(sent[0].body.messages.at(-1).tool_calls[0].extra_content, undefined);
});

test("a model that stops being free is never asked", async () => {
  const { reply, sent } = await ask({ provider: priced(0.000001) });
  assert.equal(reply.status, 503);
  assert.ok(!sent.some(({ url }) => url === "https://router.requesty.ai/v1/chat/completions"));
});

test("the browser may ask from the Bee's own addresses", () => {
  const from = (origin) => OPTIONS(new Request(HOME, { method: "OPTIONS", headers: { Origin: origin } })).headers.get("access-control-allow-origin");
  assert.equal(from("http://127.0.0.1:8090"), "http://127.0.0.1:8090");
  assert.equal(from("https://elsewhere.example"), HOME);
});
