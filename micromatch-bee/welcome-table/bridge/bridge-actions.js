// What assistants on other websites may read here: the supper's facts and the open pieces.
// Both show only what the public page shows, so any site may ask.
import { openPiecesAction } from "../js/open-pieces-action.js";
import { supperAction } from "../js/supper-action.js";

const page = new URL("../", import.meta.url).href;
const shared = { availability: "bridge", callerOrigins: ["*"] };

export function registerActions(actions) {
  actions.register(supperAction(shared));
  actions.register(openPiecesAction({ board: `${page}open-pieces.json`, page, ...shared }));
}
