import { describe, expect, it } from 'vitest';
import { lineGroups, paragraphIndexes } from './StoryText';
import { sampleStory } from '../../test/fixtures';

const tokens = (...texts: string[]) => texts.map((text) => ({ text }));

describe('lineGroups', () => {
  it('keeps closing punctuation with the previous word', () => {
    expect(lineGroups(tokens('他', '想', '：', '“', '好', '。', '”'))).toEqual([[0], [1, 2], [3, 4, 5, 6]]);
  });

  it('handles punctuation at the start and end of a sentence', () => {
    expect(lineGroups(tokens('“', '你', '好', '？', '”'))).toEqual([[0, 1], [2, 3, 4]]);
    expect(lineGroups(tokens('（', '注'))).toEqual([[0, 1]]);
    expect(lineGroups(tokens('“'))).toEqual([[0]]);
  });

  it('covers every token exactly once in order', () => {
    for (const sentence of sampleStory().sentences) {
      expect(lineGroups(sentence.tokens).flat()).toEqual(sentence.tokens.map((_, i) => i));
    }
  });
});

describe('paragraphIndexes', () => {
  it('splits sentences at paragraph ends', () => {
    const sentences = sampleStory().sentences;
    const paragraphs = paragraphIndexes(sentences);
    expect(paragraphs.flat()).toEqual(sentences.map((_, i) => i));
    expect(paragraphs.length).toBe(sentences.filter((s) => s.paragraphEnd).length);
  });
});
