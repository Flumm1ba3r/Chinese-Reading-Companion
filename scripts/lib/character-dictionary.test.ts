import { describe, expect, it } from 'vitest';
import { buildCharacterDictionary, cleanMeaning, lookupCharacter } from './character-dictionary';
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
