import { SUPPER } from "./supper.js";

export function supperAction(shared = {}) {
  return {
    name: "get_supper",
    description: "Read when and where supper is, what there is to eat, how to get in without steps, the last bus, the phone number, and the link to MicroMatch Bee. Call it before answering about any of these.",
    effect: "read",
    ...shared,
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    execute: () => ({ ...SUPPER, beeLink: BEE }),
  };
}

/** Where this organization cuts its jobs into pieces. */
const BEE = "http://127.0.0.1:8090/";
