import { App } from "./js/app.js";
import { registerTools } from "./js/tools.js";

export function registerActions(actions) {
  registerTools(actions, App.page.bench, () => document.querySelector("#board-link").href);
}
