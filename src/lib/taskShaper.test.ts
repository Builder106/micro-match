import { describe, it, expect } from 'vitest';
import { LIMITS } from './taskForm';
import { buildPrompt, parseDraft, shapeTask, ROUGH_MAX } from './taskShaper';

const good = {
  title: 'Label topics in three interviews',
  shortDescription: 'Listen to three recordings and name the main topic in each.',
  description: 'What to do: listen.\nWhat to hand back: a list.\nDone: three topics.',
  estimatedMinutes: 20,
  tags: ['research', 'Audio'],
};

describe('parseDraft', () => {
  it('accepts a well-formed draft and lowercases tags', () => {
    expect(parseDraft(JSON.stringify(good))).toEqual({ ...good, tags: ['research', 'audio'] });
  });
  it('rounds minutes up to a minute the form offers, and caps at 30', () => {
    expect(parseDraft(JSON.stringify({ ...good, estimatedMinutes: 12 })).estimatedMinutes).toBe(15);
    expect(parseDraft(JSON.stringify({ ...good, estimatedMinutes: 90 })).estimatedMinutes).toBe(30);
    expect(parseDraft(JSON.stringify({ ...good, estimatedMinutes: 'soon' })).estimatedMinutes).toBe(
      30,
    );
  });
  it('clamps long text and keeps at most four tags', () => {
    const d = parseDraft(
      JSON.stringify({
        ...good,
        title: 'x'.repeat(500),
        description: 'y'.repeat(9000),
        tags: ['a', 'b', 'c', 'd', 'e', 'f'],
      }),
    );
    expect(d.title).toHaveLength(LIMITS.title);
    expect(d.description).toHaveLength(LIMITS.brief);
    expect(d.tags).toEqual(['a', 'b', 'c', 'd']);
  });
  it('rejects output that is not JSON or has no title', () => {
    expect(() => parseDraft('not json')).toThrow();
    expect(() => parseDraft('null')).toThrow();
    expect(() => parseDraft(JSON.stringify({ ...good, title: '  ' }))).toThrow();
  });
  it('treats a non-text brief as empty', () => {
    expect(parseDraft(JSON.stringify({ ...good, description: 42 })).description).toBe('');
  });
  it('tolerates a missing tags field', () => {
    expect(parseDraft(JSON.stringify({ ...good, tags: undefined })).tags).toEqual([]);
  });
});

describe('buildPrompt', () => {
  it('includes the request and caps its length', () => {
    expect(buildPrompt('  Need a flyer  ')).toContain('Need a flyer');
    expect(buildPrompt('z'.repeat(ROUGH_MAX + 500)).split('z').length - 1).toBe(ROUGH_MAX);
  });
});

describe('shapeTask', () => {
  const model = (source?: string) => ({
    generateContent: async () => ({
      response: { text: () => JSON.stringify(good), inferenceSource: source },
    }),
  });
  it('reports where the draft was written', async () => {
    expect((await shapeTask(model('on_device'), 'x')).source).toBe('on_device');
    expect((await shapeTask(model('in_cloud'), 'x')).source).toBe('in_cloud');
    expect((await shapeTask(model(), 'x')).source).toBeUndefined();
  });
  it('passes model failures through', async () => {
    const broken = {
      generateContent: async () => {
        throw new Error('quota');
      },
    };
    await expect(shapeTask(broken, 'x')).rejects.toThrow('quota');
  });
});
