import { describe, expect, it } from 'vitest';
import { explainSuggestion, formatLevel, MAX_DRIFT, suggestedLevel } from './difficulty';

describe('difficulty adaptation', () => {
  it('keeps the level with no ratings or normal ratings', () => {
    expect(suggestedLevel(3, [])).toBe(3);
    expect(suggestedLevel(3, ['normal', 'normal'])).toBe(3);
  });

  it('moves up modestly for easy ratings and down for hard ones', () => {
    expect(suggestedLevel(3, ['very-easy'])).toBe(3.2);
    expect(suggestedLevel(3, ['easy'])).toBe(3.1);
    expect(suggestedLevel(3, ['hard'])).toBe(2.9);
    expect(suggestedLevel(3, ['very-hard'])).toBe(2.7);
  });

  it('reduces more for very hard than it raises for very easy', () => {
    expect(3 - suggestedLevel(3, ['very-hard'])).toBeGreaterThan(suggestedLevel(3, ['very-easy']) - 3);
  });

  it('caps the change to avoid big jumps', () => {
    const many = Array(10).fill('very-easy');
    expect(suggestedLevel(3, many)).toBe(3 + MAX_DRIFT);
    expect(suggestedLevel(3, Array(10).fill('very-hard'))).toBe(3 - MAX_DRIFT);
  });

  it('only counts recent ratings', () => {
    const old = Array(5).fill('very-hard');
    expect(suggestedLevel(3, [...old, 'normal', 'normal', 'normal', 'normal', 'normal'])).toBe(3);
  });

  it('stays within HSK 1–6', () => {
    expect(suggestedLevel(6, ['very-easy'])).toBe(6);
    expect(suggestedLevel(1, ['very-hard'])).toBe(1);
  });

  it('formats and explains levels', () => {
    expect(formatLevel(3)).toBe('HSK 3');
    expect(formatLevel(3.2)).toBe('HSK 3+ (3.2)');
    expect(formatLevel(3.8)).toBe('HSK 4− (3.8)');
    expect(explainSuggestion(3, 3)).toMatch(/match/);
    expect(explainSuggestion(3, 3.2)).toMatch(/harder/);
    expect(explainSuggestion(3, 2.8)).toMatch(/easier/);
  });
});
