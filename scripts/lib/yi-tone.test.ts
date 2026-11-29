import { describe, expect, it } from 'vitest';
import type { Story } from '../../src/schemas/story.schema';
import { sampleStory } from '../../src/test/fixtures';
import { normaliseYiTones } from './yi-tone';
import { onlyNeutralDifferences, pinyinWarnings } from './content';

function storyWith(tokens: Story['sentences'][number]['tokens'], vocabulary: Story['vocabulary'] = []): Story {
  return { ...sampleStory(), sentences: [{ chinese: tokens.map((t) => t.text).join(''), english: 'x', tokens }], vocabulary };
}

describe('normaliseYiTones', () => {
  it('restores yī and explains the spoken tone from the next syllable', () => {
    const story = storyWith([
      { text: '一直', pinyin: 'yì zhí' },
      { text: '一', pinyin: 'yì' },
      { text: '个', pinyin: 'gè' },
      { text: '一边', pinyin: 'yí biān' },
    ]);
    expect(normaliseYiTones(story)).toBe(3);
    const [zhi, yi, , bian] = story.sentences[0]!.tokens;
    expect(zhi).toMatchObject({ pinyin: 'yī zhí', pinyinNote: '一 is usually read yì here before 直 (zhí). The dictionary tone is yī.' });
    expect(yi).toMatchObject({ pinyin: 'yī', pinyinNote: '一 is usually read yí here before 个 (gè). The dictionary tone is yī.' });
    // The model wrote yí before a first tone; the note follows the rule (yì), not the mistake.
    expect(bian!.pinyinNote).toContain('read yì here before 边 (biān)');
  });

  it("keeps the model's spoken tone before a neutral syllable, and leaves yī and other tokens alone", () => {
    const story = storyWith([
      { text: '一个', pinyin: 'yí ge' },
      { text: '第一', pinyin: 'dì yī' },
      { text: '好', pinyin: 'hǎo', pinyinNote: 'n' },
    ]);
    expect(normaliseYiTones(story)).toBe(1);
    expect(story.sentences[0]!.tokens[0]).toMatchObject({ pinyin: 'yī ge', pinyinNote: '一 is usually read yí here before 个 (ge). The dictionary tone is yī.' });
    expect(story.sentences[0]!.tokens[1]).toEqual({ text: '第一', pinyin: 'dì yī' });
  });

  it('also fixes vocabulary pinyin', () => {
    const vocab = { ...sampleStory().vocabulary.find((v) => v.word === '一边')!, pinyin: 'yì biān' };
    const story = storyWith([{ text: '一边', pinyin: 'yì biān', vocab: '一边' }], [vocab]);
    normaliseYiTones(story);
    expect(story.vocabulary[0]!.pinyin).toBe('yī biān');
  });

  it('leaves the hand-written sample unchanged', () => {
    const story = sampleStory();
    expect(normaliseYiTones(story)).toBe(0);
    expect(story).toEqual(sampleStory());
  });
});

describe('neutral-tone warnings', () => {
  it('ignores differences where the story uses a neutral tone', () => {
    expect(onlyNeutralDifferences('wǎn shang', 'wǎn shàng')).toBe(true);
    expect(onlyNeutralDifferences('duì bu qǐ', 'duì bù qǐ')).toBe(true);
    expect(onlyNeutralDifferences('wǎn shāng', 'wǎn shàng')).toBe(false);
  });

  it('still warns about a real tone disagreement', () => {
    const quiet = storyWith([{ text: '晚上', pinyin: 'wǎn shang' }, { text: '知道', pinyin: 'zhī dao' }]);
    expect(pinyinWarnings(quiet)).toEqual([]);
    const wrong = storyWith([{ text: '晚上', pinyin: 'wǎn shāng' }]);
    expect(pinyinWarnings(wrong)).toHaveLength(1);
  });
});
