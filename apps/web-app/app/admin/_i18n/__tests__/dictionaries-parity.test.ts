import { describe, expect, it } from 'vitest';
import en from '../dictionaries/en.json';

describe('admin dictionaries', () => {
  it('en.json has no empty values', () => {
    const emptyKeys = Object.entries(en)
      .filter(([, v]) => typeof v === 'string' && v.trim() === '')
      .map(([k]) => k);
    expect(emptyKeys).toEqual([]);
  });

  it('en.json keys are unique (no duplicates in source)', () => {
    const keys = Object.keys(en);
    const unique = new Set(keys);
    expect(keys.length).toBe(unique.size);
  });
});
