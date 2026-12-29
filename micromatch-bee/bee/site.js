// Starts the assistant inside the page. The two tools that can't be undone get the page's
// own question first, the same one its buttons ask (js/review.js).
import { App } from "./js/app.js";
import { startAssistant } from "./js/assistant.js";
import { review } from "./js/review.js";

const GREETING = "I can cut a job into pieces, suggest a shared word list, and read what volunteers send back for things that don’t match. I can also ask the Welcome Table what is waiting there. You decide what goes out and what gets sewn in.";

await startAssistant({
  base: new URL("./", import.meta.url).href,
  greeting: GREETING,
  needsKeyText: "To talk to the Bee, add a key from an AI provider under AI model settings. Everything on the table works without one.",
  readyText: "The Bee can see this table and is ready.",
  review: (items, fallback) => review(items, { page: App.page, origin: location.origin, fallback }),
});
