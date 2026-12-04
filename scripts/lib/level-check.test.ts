import { describe, expect, it } from 'vitest';
import { levelProblems, levelReport, maxWordLevel, wordLevel } from './level-check';

const story = (title: string, words: string[]) => ({
  title,
  sentences: [{ chinese: words.join(''), english: '', tokens: words.map((text) => ({ text, pinyin: 'x' })) }],
});

describe('level check', () => {
  it('allows one level above the target', () => {
    expect(maxWordLevel(3)).toBe(4);
    expect(maxWordLevel(2.6)).toBe(4);
    expect(maxWordLevel(6)).toBe(7);
  });

  it('uses HSK 2.0 levels, and HSK 3.0 for words only on that list', () => {
    expect(wordLevel('比赛')).toBe(3);
    expect(wordLevel('龙舟')).toBe(7);
    expect(wordLevel('河边')).toBeNull();
  });

  it('flags hard words in the title even when the title is one unsegmented string', () => {
    const report = levelReport(story('龙舟赛', ['比赛']), 3);
    expect(report.title.map((w) => w.word)).toEqual(['龙舟']);
    expect(levelProblems(report, 3)[0]).toContain('龙舟 (HSK 7–9)');
  });

  it('allows a few hard words in the text but not many', () => {
    expect(levelProblems(levelReport(story('比赛', ['我', '喊', '粽子']), 3), 3)).toEqual([]);
    const many = levelReport(story('比赛', ['喊', '粽子', '龙舟', '桨', '落后', '端午节']), 3);
    expect(many.text).toHaveLength(6);
    expect(levelProblems(many, 3)[0]).toContain('6 words above HSK 4');
  });

  it('accepts harder words at a higher level', () => {
    expect(levelProblems(levelReport(story('比赛', ['喊', '落后', '桨', '支', '装', '咬']), 5), 5)).toEqual([]);
  });
});
