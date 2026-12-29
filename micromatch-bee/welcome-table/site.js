import { startAssistant } from "./js/assistant.js";

await startAssistant({
  base: new URL("./", import.meta.url).href,
  greeting: "Hi! Tell me how much time you have and I’ll find you something to do. You can ask about supper too.",
  needsKeyText: () => "Get help finding something to do, or ask about supper. The answers need an AI account, and a free one is enough.",
  ideas: () => ["I have ten minutes. What can I do?", "What time is supper?"],
});
