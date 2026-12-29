// How long a job would take. The page and the action bridge share it: it is arithmetic on
// a size, so no document ever has to leave the site that asks.
import { KINDS, estimate } from "./job.js";

export function estimateAction(shared = {}) {
  return {
    name: "estimate_job",
    description: "Work out how many pieces of about 20 minutes a job would make, from its size alone. Call it when someone asks how long a job would take or how many volunteers it needs. Changes nothing.",
    effect: "read",
    ...shared,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "size"],
      properties: {
        kind: { type: "string", enum: Object.keys(KINDS), description: "translate for a document, check for a contact list." },
        size: { type: "integer", minimum: 1, maximum: 100000, description: "Words in the document, or entries in the list. A full page is about 450 words." },
      },
    },
    execute: estimate,
  };
}
