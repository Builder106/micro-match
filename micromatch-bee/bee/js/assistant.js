// Starts the browser runtime in the page's assistant section and keeps the panel plain: a chat
// and a few things to ask. The site makes the model calls (api/v1/chat/completions.mjs).

const $ = (selector) => document.querySelector(selector);

function focusChat() {
  if (!document.activeElement || document.activeElement === document.body) $("#ns-input")?.focus();
}

/** The site's own refusals are already plain. Any other error is written for a developer. */
function plainError(text) {
  const own = text.replace(/^⚠️\s*/u, "");
  return own.startsWith("The Bee ") ? own : "The Bee can’t answer right now. Everything else on the page still works. Try again in a minute.";
}

/** The runtime names its agents and tools while it works. Visitors see one plain line instead. */
function plainProgress(messages) {
  new MutationObserver(() => {
    $("#agent-app").toggleAttribute("data-talking", messages.childElementCount > 1);
    if ("workings" in document.body.dataset) return;
    const line = messages.querySelector(".ns-turn-status-text");
    if (line && line.textContent !== "Working on it…") line.textContent = "Working on it…";
    for (const message of messages.querySelectorAll(".ns-msg.bot")) {
      if (message.textContent.startsWith("⚠️")) message.textContent = plainError(message.textContent);
    }
  }).observe(messages, { childList: true, subtree: true, characterData: true });
}

/** Buttons with ready questions. `ideas` returns them for whatever the page shows now. */
function wireIdeas(ideas) {
  const list = $("#ideas");
  const draw = () => {
    list.replaceChildren(...ideas().map((text) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", () => {
        const input = $("#ns-input");
        input.value = text;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        $("#ns-send").click();
      });
      return button;
    }));
    list.hidden = !list.childElementCount;
  };
  draw();
  document.addEventListener("page-drawn", draw);
}

function wireWorkings() {
  const toggle = $("#show-workings");
  toggle?.addEventListener("change", () => document.body.toggleAttribute("data-workings", toggle.checked));
}

/**
 * Boot the assistant. `base` is the site's folder. `review` may answer for the site's own
 * actions that can't be undone; without it the runtime asks its own question.
 */
export async function startAssistant({ base, greeting, ideas = () => [], review }) {
  const status = $("#assistant-status");
  try {
    const { boot } = await import("../runtime/index.js");
    const { saveTabByokSetup } = await import("../runtime/byok.js");
    // An earlier version let visitors save a key. Start without it, or the runtime looks for its provider.
    saveTabByokSetup({ key: "", router: "", model: "" });
    const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
    const askInRuntime = engine.onActionConfirm;
    engine.onActionConfirm = async (items) => {
      const yes = review ? await review(items, askInRuntime) : await askInRuntime(items);
      focusChat();
      return yes;
    };
    status.hidden = true;
    wireWorkings();
    const messages = $("#ns-msgs");
    // The chat scrolls, so the keyboard has to be able to reach it.
    messages.tabIndex = 0;
    messages.setAttribute("role", "log");
    messages.setAttribute("aria-label", "Conversation");
    plainProgress(messages);
    messages.querySelector(".ns-msg.bot").textContent = greeting;
    wireIdeas(ideas);
  } catch (error) {
    status.hidden = false;
    status.textContent = "The assistant could not load. Everything else on the page still works.";
    console.error("Assistant startup failed", error);
  }
}
