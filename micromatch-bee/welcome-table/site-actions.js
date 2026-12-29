import { openPiecesAction } from "./js/open-pieces-action.js";
import { pointAt } from "./js/page.js";
import { supperAction } from "./js/supper-action.js";

const here = new URL("./", import.meta.url).href;

export function registerActions(actions) {
  actions.register(supperAction());
  actions.register(openPiecesAction({ board: `${here}open-pieces.json`, page: here }));
  actions.register({
    name: "point_at_piece",
    description: "Scroll to one piece on this page and mark it. Call it only after website_list_open_pieces, when the visitor has settled on a piece. The visitor still opens it.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: { id: { type: "string", maxLength: 80, description: "The part of the piece's link after the # sign." } },
    },
    execute: ({ id }) => pointAt(id),
  });
}
