import { describe, expect, it } from 'vitest';
import { numberedToMarks, syllableToMarks } from './numbered-pinyin';

describe('numbered pinyin', () => {
  it.each([
    ['lin2', 'lín'],
    ['Lin2', 'Lín'],
    ['xiao3', 'xiǎo'],
    ['lu:4', 'lǜ'],
    ['nu:3', 'nǚ'],
    ['de5', 'de'],
    ['ma', 'ma'],
    ['gou3', 'gǒu'],
    ['liu2', 'liú'],
    ['gui4', 'guì'],
    ['er2', 'ér'],
    ['xue2', 'xué'],
    ['lu:e4', 'lüè'],
  ])('%s → %s', (input, output) => {
    expect(syllableToMarks(input)).toBe(output);
  });

  it('converts whole words', () => {
    expect(numberedToMarks('dian4 zi3 ci2 dian3')).toBe('diàn zǐ cí diǎn');
  });
});
