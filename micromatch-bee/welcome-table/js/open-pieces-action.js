// The board as a tool, so your site's assistant, and assistants on other sites, can find
// a piece for someone. Register it in site-actions.js and in bridge/bridge-actions.js.
import { describe, matching, readBoard } from "./open-pieces.js";

/** `board` is the board file's address. `page` is the page that shows it. */
export function openPiecesAction({ board, page, get, ...shared }) {
  return {
    name: "list_open_pieces",
    description: "Read the pieces of volunteer work that are waiting now, shortest first, with minutes and a link to each. Call it when someone wants to help or asks what is waiting. Pass only the limits they gave.",
    effect: "read",
    ...shared,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        maxMinutes: { type: "integer", minimum: 1, maximum: 240, description: "The most time they have." },
        language: { type: "string", maxLength: 40, description: "The language they can write in, in English, such as Spanish." },
        kind: { type: "string", enum: ["translate", "check"], description: "translate for writing in another language, check for phoning places on a list." },
      },
    },
    execute: async (wanted) => {
      const { organization, pieces } = await readBoard(board, get);
      return {
        organization,
        waiting: pieces.length,
        // A link to the tab on the page is short. The piece's own link holds its whole text.
        pieces: matching(pieces, wanted).map((piece) => ({ title: piece.title, minutes: piece.minutes, work: describe(piece), link: `${page}#${piece.id}` })),
      };
    },
  };
}
