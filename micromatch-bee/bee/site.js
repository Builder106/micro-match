// Starts the assistant inside the page. The two tools that can't be undone get the page's
// own question first, the same one its buttons ask (js/review.js).
import { App } from "./js/app.js";
import { startAssistant } from "./js/assistant.js";
import { review } from "./js/review.js";

/** Good questions for what the page shows right now. */
function ideas() {
  const { task, job } = App.page.bench;
  if (task) return ["Check what I’ve written", "What should I do if I’m not sure?"];
  const back = job.pieces.find((piece) => piece.state === "back");
  return [
    ...(back ? [`Check “${back.title}” for me`] : []),
    ...(job.opened ? ["What still needs doing?"] : ["Group the pieces better", "Suggest words to keep the same"]),
    "How many volunteers would 3,000 words need?",
  ];
}

await startAssistant({
  base: new URL("./", import.meta.url).href,
  greeting: "Hi! I can split up a job, or check what volunteers send back. What do you need?",
  needsKeyText: () => (App.page.bench.task
    ? "You don’t need this to finish. If you’d like the Bee to check your work first, connect an AI account. A free one is enough."
    : "The Bee can read what volunteers send back and point out what doesn’t match. It needs an AI account to do that, and a free one is enough."),
  ideas,
  review: (items, fallback) => review(items, { page: App.page, origin: location.origin, fallback }),
});
