// Starts the browser runtime in the page's assistant section and keeps the panel plain: one way
// to connect, a chat, and a few things to ask. Both sample sites use a copy.

const $ = (selector) => document.querySelector(selector);

function focusChat() {
  if (!document.activeElement || document.activeElement === document.body) $("#ns-input")?.focus();
}

/** The card that asks about contacting another site: say it plainly and move focus to it. */
function showConsentCard(info) {
  const card = [...document.querySelectorAll("#ns-msgs .ns-consent")].at(-1);
  const title = card?.querySelector(".ns-consent-title");
  if (!title) return;
  title.textContent = `Ask ${info.peerLabel} for you?`;
  const where = card.querySelector(".ns-consent-sub");
  if (where && !("workings" in document.body.dataset)) where.textContent = `This sends your question to ${info.peerOrigin}.`;
  const labels = { allow: "Yes, ask", always: "Always ask them", decline: "No" };
  for (const button of card.querySelectorAll("button[data-d]")) button.textContent = labels[button.dataset.d] ?? button.textContent;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", title.textContent);
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest("#agent-app")) return;
  title.tabIndex = -1;
  title.focus();
}

/** The runtime names its agents and tools while it works. Visitors see one plain line instead. */
function plainProgress(messages) {
  new MutationObserver(() => {
    if ("workings" in document.body.dataset) return;
    const line = messages.querySelector(".ns-turn-status-text");
    if (line && line.textContent !== "Working on it…") line.textContent = "Working on it…";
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

function wireConnect(needsKey) {
  const free = $("#ns-connect-openrouter");
  const own = $("#own-key");
  own.open = false;
  own.firstElementChild.textContent = needsKey ? "I have my own AI key" : "Change the AI account";
  $("#connect").hidden = !needsKey || !free;
  if (needsKey && !free) own.open = true;
  $("#connect-free").addEventListener("click", () => free?.click());
  if (needsKey && free) pointToConnect();
}

/** Without an account a question can't be answered, so sending one leads to the button that helps. */
function pointToConnect() {
  const stop = (event) => {
    if ($("#ns-key").value) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    $("#connect-free").focus();
  };
  $("#ns-send").addEventListener("click", stop, true);
  $("#ns-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") stop(event);
  }, true);
}

function wireWorkings() {
  const toggle = $("#show-workings");
  toggle?.addEventListener("change", () => document.body.toggleAttribute("data-workings", toggle.checked));
}

/**
 * Boot the assistant. `base` is the site's folder. `review` may answer for the site's own
 * actions that can't be undone; without it the runtime asks its own question.
 */
export async function startAssistant({ base, greeting, needsKeyText, ideas = () => [], review }) {
  const status = $("#assistant-status");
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
      showConsentCard(info);
      const decision = await answer;
      focusChat();
      return decision;
    };
    const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
    if (needsKey) {
      const say = () => {
        status.textContent = needsKeyText();
      };
      say();
      document.addEventListener("page-drawn", say);
    }
    status.hidden = !needsKey;
    $("#agent-app").toggleAttribute("data-waiting", needsKey);
    $("#ns-input").placeholder = needsKey ? "Connect first, then ask here" : "Ask something";
    wireConnect(needsKey);
    wireWorkings();
    const messages = $("#ns-msgs");
    // The chat scrolls, so the keyboard has to be able to reach it.
    messages.tabIndex = 0;
    messages.setAttribute("role", "log");
    messages.setAttribute("aria-label", "Conversation");
    plainProgress(messages);
    if (needsKey) return;
    messages.querySelector(".ns-msg.bot").textContent = greeting;
    wireIdeas(ideas);
  } catch (error) {
    status.hidden = false;
    status.textContent = "The assistant could not load. Everything else on the page still works.";
    console.error("Assistant startup failed", error);
  }
}
