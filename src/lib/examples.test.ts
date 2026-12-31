import { describe, expect, it } from 'vitest';
import { isExampleTask } from './examples.js';

describe('isExampleTask', () => {
  it('marks tasks posted by the demo account', () => {
    expect(isExampleTask({ orgId: '69ffb63d00144bf77fed' })).toBe(true);
  });

  it('leaves tasks from other accounts alone', () => {
    expect(isExampleTask({ orgId: 'org-1' })).toBe(false);
    expect(isExampleTask({})).toBe(false);
  });
});
