import { describe, expect, it } from 'vitest';
import { pairCharacters, sandhiHints, toneOf } from './pinyin';

describe('pinyin helpers', () => {
  it('reads tones from tone marks', () => {
    expect(toneOf('mā')).toBe(1);
    expect(toneOf('má')).toBe(2);
    expect(toneOf('mǎ')).toBe(3);
    expect(toneOf('mà')).toBe(4);
    expect(toneOf('ma')).toBe(5);
    expect(toneOf('lǜ')).toBe(4);
    expect(toneOf('Běi')).toBe(3);
  });

  it('pairs characters with syllables only when counts match', () => {
    expect(pairCharacters('菜单', 'cài dān')).toEqual([
      { char: '菜', syllable: 'cài' },
      { char: '单', syllable: 'dān' },
    ]);
    expect(pairCharacters('菜单', 'càidān').every((p) => p.syllable === undefined)).toBe(true);
  });

  it('explains third-tone sandhi without changing the dictionary tone', () => {
    const hints = sandhiHints('你好', 'nǐ hǎo');
    expect(hints).toHaveLength(1);
    expect(hints[0]).toContain('nǐ');
  });

  it('explains 不 before a fourth tone but not before other tones', () => {
    expect(sandhiHints('不过', 'bù guò')[0]).toContain('bú');
    expect(sandhiHints('不好', 'bù hǎo')).toEqual([]);
  });

  it('does not guess about 一', () => {
    expect(sandhiHints('一个', 'yī gè')).toEqual([]);
    expect(sandhiHints('一月', 'yī yuè')).toEqual([]);
  });
});
