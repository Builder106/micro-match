// The board: shows the open pieces of a job on any website, as tabs a visitor can take.
//
//   <script type="module" src="open-pieces.js"></script>
//   <open-pieces src="open-pieces.json"></open-pieces>
//
// It draws plain HTML inside your page, so your own stylesheet applies.

/** Read a board file and drop anything that is not a complete piece. */
export async function readBoard(url, get = fetch) {
  const response = await get(url);
  if (!response.ok) throw new Error(`The board answered ${response.status}.`);
  const board = await response.json();
  const pieces = (Array.isArray(board?.pieces) ? board.pieces : []).filter((piece) => /^[\w-]{1,80}$/.test(piece?.id)
    && typeof piece.title === "string" && Number.isFinite(piece.minutes) && /^https?:\/\//.test(piece.link));
  return { organization: String(board?.organization ?? ""), pieces };
}

/** The pieces that fit what someone can do. Shortest first. */
export function matching(pieces, { kind, language, maxMinutes } = {}) {
  const wanted = language?.trim().toLowerCase();
  return pieces
    .filter((piece) => (!kind || piece.kind === kind) && (!maxMinutes || piece.minutes <= maxMinutes)
      && (!wanted || (piece.language || "").toLowerCase() === wanted))
    .sort((a, b) => a.minutes - b.minutes);
}

export const describe = (piece) => (piece.kind === "check" ? "Phone calls" : `Write in ${piece.language}`);

if (typeof HTMLElement !== "undefined" && typeof customElements !== "undefined" && !customElements.get("open-pieces")) {
  customElements.define("open-pieces", class extends HTMLElement {
    async connectedCallback() {
      this.setAttribute("aria-busy", "true");
      try {
        const { pieces } = await readBoard(new URL(this.getAttribute("src"), document.baseURI));
        this.replaceChildren(pieces.length ? this.list(pieces) : this.line("Nothing is waiting right now. Thank you for looking."));
      } catch (error) {
        console.error("Could not read the open pieces", error);
        this.replaceChildren(this.line("The open pieces could not load. Please try again in a moment."));
      }
      this.removeAttribute("aria-busy");
    }

    line(text) {
      return Object.assign(document.createElement("p"), { textContent: text });
    }

    list(pieces) {
      const list = document.createElement("ul");
      for (const piece of pieces) {
        const item = Object.assign(document.createElement("li"), { id: piece.id });
        const link = Object.assign(document.createElement("a"), { href: piece.link });
        const parts = [["b", piece.title], ["span", describe(piece)], ["span", `${piece.minutes} minutes`]];
        link.append(...parts.flatMap(([tag, text]) => [Object.assign(document.createElement(tag), { textContent: text }), " "]));
        item.append(link);
        list.append(item);
      }
      return list;
    }
  });
}
