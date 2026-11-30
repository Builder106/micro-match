// The Task Shaper: turns a nonprofit's rough request into a MicroMatch task draft.
// The model call goes through Firebase AI Logic hybrid inference (see firebase.ts), so the
// words are written by Gemini Nano in the browser when it has one, and by Gemini in the
// cloud when it does not. Everything here is plain functions so it can be tested without a model.
import { LIMITS, TASK_MINUTES, parseTags } from './taskForm';

export type TaskDraft = {
  title: string;
  shortDescription: string;
  description: string;
  estimatedMinutes: (typeof TASK_MINUTES)[number];
  tags: string[];
};

export const ROUGH_MAX = 1500;
/** sessionStorage key that carries a draft from /shape to the task form. */
export const DRAFT_KEY = 'mm_shaper_draft';

// One schema for both paths: Chrome's Prompt API takes it as a response constraint and
// the cloud model takes it as responseJsonSchema.
export const DRAFT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    shortDescription: { type: 'string' },
    description: { type: 'string' },
    estimatedMinutes: { type: 'integer', enum: [...TASK_MINUTES] },
    tags: { type: 'array', items: { type: 'string' } },
  },
  required: ['title', 'shortDescription', 'description', 'estimatedMinutes', 'tags'],
};

// Kept in the prompt itself (not a system instruction) so the on-device and cloud
// paths receive exactly the same text.
const INSTRUCTIONS = `You help a small nonprofit turn a rough request into one volunteer task that takes 5 to 30 minutes.
Write in plain, friendly English. Use only what the request says. Do not invent names, links, numbers, or files.
If the request is bigger than 30 minutes of work, shrink it to the first slice a volunteer can finish and say in the brief what that slice is.
title: under 70 characters, starts with a verb.
shortDescription: one sentence on what the volunteer makes or does.
description: three short parts in plain text: what to do, what to hand back, and what done looks like. Say what the volunteer needs from the nonprofit.
estimatedMinutes: your honest guess, one of 5, 10, 15, 20, 25, 30.
tags: two to four lowercase single words for the skill or cause, such as design, translation, health.`;

export function buildPrompt(rough: string): string {
  return `${INSTRUCTIONS}\n\nThe nonprofit's request:\n${rough.trim().slice(0, ROUGH_MAX)}`;
}

type Raw = Partial<Record<keyof TaskDraft, string | number | string[]>>;

function text(value: Raw[keyof Raw], max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Validates model JSON and clamps it to the task form's rules instead of trusting it. */
export function parseDraft(raw: string): TaskDraft {
  let data: Raw;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('unreadable');
  }
  if (typeof data !== 'object' || data === null) throw new Error('unreadable');
  const title = text(data.title, LIMITS.title);
  const shortDescription = text(data.shortDescription, LIMITS.short);
  if (!title || !shortDescription) throw new Error('unreadable');
  const asked = Number(data.estimatedMinutes);
  const estimatedMinutes =
    TASK_MINUTES.find((n) => n >= asked) ?? TASK_MINUTES[TASK_MINUTES.length - 1];
  const tags = Array.isArray(data.tags)
    ? parseTags(data.tags.filter((t) => typeof t === 'string').join(','))
    : [];
  return {
    title,
    shortDescription,
    description: text(data.description, LIMITS.brief),
    estimatedMinutes,
    tags: tags.slice(0, 4),
  };
}

export type ShapeResult = { draft: TaskDraft; source: 'on_device' | 'in_cloud' | undefined };

type Model = {
  generateContent(prompt: string): Promise<{
    response: { text(): string; inferenceSource?: string };
  }>;
};

export async function shapeTask(model: Model, rough: string): Promise<ShapeResult> {
  const result = await model.generateContent(buildPrompt(rough));
  const source = result.response.inferenceSource;
  return {
    draft: parseDraft(result.response.text()),
    source: source === 'on_device' || source === 'in_cloud' ? source : undefined,
  };
}
