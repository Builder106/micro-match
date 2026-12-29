// Fills the notes on the door, and lets the assistant point at a tab on the flyer.
import "./open-pieces.js";
import { SUPPER } from "./supper.js";

for (const node of document.querySelectorAll("[data-fact]")) node.textContent = SUPPER[node.dataset.fact];

const board = document.querySelector("open-pieces");

/** Show one tab as the chosen one. */
export function pointAt(id) {
  const tab = board.querySelector(`#${CSS.escape(id)}`);
  if (!tab) return { ok: false, reason: "That piece is not on the board. Read the open pieces again." };
  board.querySelector("[data-chosen]")?.removeAttribute("data-chosen");
  tab.dataset.chosen = "";
  tab.scrollIntoView({ block: "center", behavior: "smooth" });
  return { ok: true, shown: tab.querySelector("b").textContent };
}

/** Links from other sites name a tab, which exists only once the board has loaded. */
function followHash() {
  if (location.hash.length > 1) pointAt(decodeURIComponent(location.hash.slice(1)));
}

window.addEventListener("hashchange", followHash);
new MutationObserver((_, watch) => {
  if (!board.querySelector("li")) return;
  watch.disconnect();
  followHash();
}).observe(board, { childList: true });
