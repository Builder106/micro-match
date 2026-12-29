import { startAssistant } from "./js/assistant.js";

await startAssistant({
  base: new URL("./", import.meta.url).href,
  greeting: "I can find a small piece of work that fits your time and the languages you write, and tell you about supper.",
  needsKeyText: "To ask a question here, add a key from an AI provider under AI model settings. The notes and tabs work without one.",
  readyText: "Ask about supper or the open pieces.",
});
