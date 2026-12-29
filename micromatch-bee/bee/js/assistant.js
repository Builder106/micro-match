// Starts the browser runtime in the page's assistant section. Both sample sites use a copy.

function focusChat() {
  if (!document.activeElement || document.activeElement === document.body) document.querySelector("#ns-input")?.focus();
}

/** Name the card that asks about contacting another site, and move focus to its title. */
function focusConsentCard() {
  const card = [...document.querySelectorAll("#ns-msgs .ns-consent")].at(-1);
  const title = card?.querySelector(".ns-consent-title");
  if (!title) return;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", title.textContent);
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest("#agent-app")) return;
  title.tabIndex = -1;
  title.focus();
}

/**
 * Boot the assistant. `base` is the site's folder. `review` may answer for the site's own
 * actions that can't be undone; without it the runtime asks its own question.
 */
export async function startAssistant({ base, greeting, needsKeyText, readyText, review }) {
  const status = document.querySelector("#assistant-status");
  try {
    const { boot } = await import("../runtime/index.js");
    const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
    const askInRuntime = engine.onActionConfirm;
    engine.onActionConfirm = async (items) => {
      const yes = review ? await review(items, askInRuntime) : await askInRuntime(items);
      focusChat();
      return yes;
    };
    const askConsent = engine.onConsent;
    engine.onConsent = async (info) => {
      const answer = askConsent(info);
      focusConsentCard();
      const decision = await answer;
      focusChat();
      return decision;
    };
    const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
    status.textContent = needsKey ? needsKeyText : readyText;
    const messages = document.querySelector("#ns-msgs");
    if (messages) {
      // The chat scrolls, so the keyboard has to be able to reach it.
      messages.tabIndex = 0;
      messages.setAttribute("role", "log");
      messages.setAttribute("aria-label", "Conversation");
    }
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first && !needsKey) first.textContent = greeting;
  } catch (error) {
    status.textContent = "The assistant could not load. Everything else on the page still works.";
    console.error("Assistant startup failed", error);
  }
}
