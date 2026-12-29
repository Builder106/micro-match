// What other websites' assistants may use: the estimate. It is arithmetic on a size, so
// any site can call it, and it can't see a job, a page or a person.
import { estimateAction } from "../js/estimate-action.js";

export function registerActions(actions) {
  actions.register(estimateAction({ availability: "bridge", callerOrigins: ["*"] }));
}
