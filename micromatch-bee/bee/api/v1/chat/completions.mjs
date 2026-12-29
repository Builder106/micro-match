// Makes the Bee's model calls with the site's own key, so a visitor never needs an account or a key. The agents
// run in the visitor's browser. This adds the site's key to each of their calls and streams
// the answer back. It keeps no text and logs none.

// Free, and there is no paid model behind it, so the Bee can never run up a bill.
const MODEL = "z-ai/glm-5.3:free";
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

  let answer;
  try {
    answer = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        reasoning: { effort: "low" }, // With more, one question can take 40 seconds.
        max_tokens: MAX_ANSWER_TOKENS,
        messages: body.messages,
        stream: body.stream === true,
        ...(body.tools?.length && { tools: body.tools, tool_choice: "auto" }),
        provider: { zdr: true }, // Only companies that keep none of the text.
      }),
      signal: request.signal,
    });
  } catch (error) {
    console.error("OpenRouter gave no answer:", error.name);
    return refuse(502, "The Bee can't answer right now. Try again in a minute.");
  }
  if (!answer.ok) {
    console.error("OpenRouter refused with status", answer.status);
    // The account gets a limited number of free calls a day, and trying again won't bring more.
    const spent = answer.status === 402 || answer.status === 403 || (await answer.text()).includes("free-models-per-day");
    return spent
      ? refuse(503, "The Bee has used up its free answers for today. Everything else on the page still works.")
      : refuse(answer.status === 429 ? 429 : 502, "The Bee can't answer right now. Try again in a minute.");
  }
  return new Response(answer.body, { headers: { ...headers, "Content-Type": answer.headers.get("content-type") ?? "text/event-stream" } });
}
