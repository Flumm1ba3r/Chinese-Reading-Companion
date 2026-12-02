import { describe, expect, it } from 'vitest';
import { titleTokens } from './StoryTitle';
import { sampleStory } from '../../test/fixtures';

describe('titleTokens', () => {
  it('reuses story words, with their meaning and pinyin', () => {
    const tokens = titleTokens(sampleStory()); // 有一点辣
    expect(tokens.map((t) => t.text)).toEqual(['有一点', '辣']);
    expect(tokens[1]).toMatchObject({ pinyin: 'là', vocab: '辣' });
  });

  it('falls back to single characters with syllables from the title pinyin', () => {
    const tokens = titleTokens({ ...sampleStory(), title: '夜市小林', titlePinyin: 'Yè shì Xiǎo Lín' });
    expect(tokens.map((t) => [t.text, t.pinyin])).toEqual([
      ['夜', 'yè'],
      ['市', 'shì'],
      ['小林', 'Xiǎo Lín'],
    ]);
  });

  it('keeps punctuation as plain text and copes with pinyin that does not line up', () => {
    const tokens = titleTokens({ ...sampleStory(), title: '夜市！', titlePinyin: 'Yèshì' });
    expect(tokens).toEqual([{ text: '夜' }, { text: '市' }, { text: '！' }]);
  });
});
