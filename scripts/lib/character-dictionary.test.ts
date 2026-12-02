import { describe, expect, it } from 'vitest';
import { buildCharacterDictionary, cleanMeaning, lookupCharacter, splitMeasureWords } from './character-dictionary';
import { CharacterDictionarySchema } from '../../src/schemas/story.schema';
import { storyText } from '../../src/schemas/story.checks';
import { sampleStory } from '../../src/test/fixtures';

describe('character dictionary', () => {
  it('rewrites CC-CEDICT cross-references', () => {
    expect(cleanMeaning('suffix, used in 什麼|什么[shen2 me5], what?')).toBe('suffix, used in 什么 (shén me), what?');
    expect(cleanMeaning('abbr. for Sichuan Province 四川[Si4 chuan1]')).toBe('abbr. for Sichuan Province 四川 (Sì chuān)');
  });

  it('has readings and meanings for characters in names', () => {
    expect(lookupCharacter('林')?.[0]).toMatchObject({ pinyin: 'lín' });
    expect(lookupCharacter('林')?.[0]?.meanings.join(' ')).toMatch(/forest/);
    expect(lookupCharacter('小')?.[0]?.meanings).toContain('small');
  });

  it('shows measure words separately instead of as meanings', () => {
    expect(splitMeasureWords(['round flat cake', 'cookie', 'CL:張|张[zhang1]'])).toEqual({ meanings: ['round flat cake', 'cookie'], measureWords: ['张 (zhāng)'] });
    expect(splitMeasureWords(['legume; pea (CL:顆|颗[ke1],粒[li4]) (variant of 豆[dou4])'])).toEqual({ meanings: ['legume; pea'], measureWords: ['颗 (kē)', '粒 (lì)'] });
    expect(lookupCharacter('饼')?.[0]).toMatchObject({ meanings: ['round flat cake', 'cookie', 'cake', 'pastry'], measureWords: ['张 (zhāng)'] });
  });

  it('drops slang senses and puts the common entry first', () => {
    expect(lookupCharacter('鸡')?.[0]?.meanings).toEqual(['fowl', 'chicken']);
    expect(lookupCharacter('后')?.[0]?.meanings.slice(0, 2)).toEqual(['back', 'behind']);
    expect(lookupCharacter('后')?.[0]?.meanings).toContain('after');
  });

  it('drops variant-only readings', () => {
    expect(lookupCharacter('了')?.map((r) => r.pinyin)).toEqual(['le', 'liǎo']);
  });

  it('covers every character of the published stories', () => {
    const story = sampleStory();
    const dict = buildCharacterDictionary([story]);
    expect(CharacterDictionarySchema.safeParse(dict).success).toBe(true);
    const missing = [...new Set(storyText(story).match(/\p{Script=Han}/gu))].filter((c) => !dict.characters[c]);
    expect(missing).toEqual([]);
  });
});
