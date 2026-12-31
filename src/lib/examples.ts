import type { Task } from './types.js';

/** Accounts we run ourselves. `scripts/seed.ts` posts the sample tasks as MicroMatch Demo. */
const EXAMPLE_ORG_IDS = new Set(['69ffb63d00144bf77fed']);

/** A sample task we wrote, so it must never be presented as a nonprofit's. */
export const isExampleTask = (task: Pick<Task, 'orgId'>) =>
  task.orgId !== undefined && EXAMPLE_ORG_IDS.has(task.orgId);
