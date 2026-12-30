// Makes the Bee's model calls with the site's own keys, so a visitor never needs an account or a key. The agents
// run in the visitor's browser. This adds a key to each of their calls and streams the answer back. It keeps no
// text and logs none.

const NEMOTRON = "nvidia/nemotron-3-ultra-550b-a55b";
// Free services, tried in this order until one answers. There is no paid model behind them, so the Bee can never
// run up a bill. Each one has its own daily allowance.
const SERVICES = [
  { name: "NVIDIA", key: "NVIDIA_NIM_API_KEY", url: "https://integrate.api.nvidia.com/v1", ask: { model: NEMOTRON } },
  {
    name: "OpenRouter",
    key: "OPENROUTER_API_KEY",
    url: "https://openrouter.ai/api/v1",
    ask: { model: `${NEMOTRON}:free`, reasoning: { effort: "low" }, provider: { max_price: { prompt: 0, completion: 0 } } },
  },
  { name: "Gemini", key: "GEMINI_API_KEY", url: "https://generativelanguage.googleapis.com/v1beta/openai", ask: { model: "gemini-3.5-flash-lite", reasoning_effort: "low" }, prepare: signed },
  { name: "Requesty", key: "REQUESTY_API_KEY", url: "https://router.requesty.ai/v1", ask: { model: NEMOTRON }, ready: freeAtRequesty },
];
const START_MS = 15_000; // A service that hasn't started answering by then is skipped.
const MAX_ANSWER_TOKENS = 4000;
const MAX_BYTES = 200_000;
const WINDOW_MS = 10 * 60 * 1000;
const CALLS_PER_WINDOW = 100; // One question takes about two to eight calls.
const HOME = "https://bee.micromatch.app";
const ORIGINS = [HOME, "https://micromatch-bee.vercel.app"];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const calls = new Map(); // address -> times of its recent calls, in this instance only

function tooMany(address, now = Date.now()) {
  for (const [key, times] of calls) if (now - times.at(-1) > WINDOW_MS) calls.delete(key);
  const recent = (calls.get(address) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= CALLS_PER_WINDOW) return true;
  calls.set(address, [...recent, now]);
  return false;
}

/** Gemini wants a signature on every tool call. This is its own placeholder for calls that another model made. */
function signed(messages) {
  const extra_content = { google: { thought_signature: "skip_thought_signature_validator" } };
  return messages.map((message) => (message.tool_calls ? { ...message, tool_calls: message.tool_calls.map((call) => ({ ...call, extra_content })) } : message));
}

/** Requesty's free models have no mark in their name, so look the price up in case it ever changes. */
async function freeAtRequesty(signal) {
  const list = await (await fetch("https://router.requesty.ai/v1/models", { signal })).json();
  const model = list.data.find(({ id }) => id === NEMOTRON);
  return model?.input_price === 0 && model.output_price === 0;
}

/** Ask one service. Returns its answer, or null when it can't give one. */
async function answerFrom({ name, key, url, ask, prepare, ready }, body, visitorLeft) {
  if (!process.env[key]) return null;
  const slow = new AbortController();
  const timer = setTimeout(() => slow.abort(), START_MS);
  const signal = AbortSignal.any([slow.signal, visitorLeft]);
  try {
    if (ready && !(await ready(signal))) throw new Error("not free");
    const answer = await fetch(`${url}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env[key]}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        ...ask,
        max_tokens: MAX_ANSWER_TOKENS,
        messages: prepare ? prepare(body.messages) : body.messages,
        stream: body.stream === true,
        ...(body.tools?.length && { tools: body.tools, tool_choice: "auto" }),
      }),
      signal,
    });
    if (answer.ok) return answer;
    console.error(name, "refused with status", answer.status);
  } catch (error) {
    console.error(name, "gave no answer:", error.name);
  } finally {
    clearTimeout(timer);
  }
  return null;
}

const allowed = (origin) => ORIGINS.includes(origin) || LOCAL.test(origin ?? "");

function cors(request) {
  const origin = request.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": allowed(origin) ? origin : HOME,
    "Access-Control-Allow-Methods": "POST",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
}

export function OPTIONS(request) {
  return new Response(null, { status: 204, headers: cors(request) });
}

export async function POST(request) {
  const headers = cors(request);
  // The chat shows plain text from here as it is written.
  const refuse = (status, text) => new Response(text, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });

  if (!allowed(request.headers.get("origin"))) return refuse(403, "The Bee only answers on its own page.");
  if (tooMany(request.headers.get("x-real-ip") ?? "unknown")) return refuse(429, "The Bee has had a lot of questions from you. Give it ten minutes, then ask again.");

  const text = await request.text();
  if (text.length > MAX_BYTES) return refuse(413, "The Bee can't read that much at once. Ask about one piece at a time.");
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, "The Bee didn't understand that. Try again.");
  }
  const ours = Array.isArray(body?.messages) && body.messages.some((message) => message?.role === "system" && String(message.content).includes("MicroMatch Bee"));
  if (!ours) return refuse(400, "The Bee only answers on its own page.");

  for (const service of SERVICES) {
    const answer = await answerFrom(service, body, request.signal);
    if (answer) return new Response(answer.body, { headers: { ...headers, "Content-Type": answer.headers.get("content-type") ?? "text/event-stream" } });
    if (request.signal.aborted) break;
  }
  return refuse(503, "The Bee can't answer right now, because the free AI services it uses are busy. Try again in a few minutes. Everything else on the page still works.");
}
