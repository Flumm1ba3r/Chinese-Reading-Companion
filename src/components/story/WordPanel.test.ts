import { describe, expect, it } from 'vitest';
import { characterToSave } from './WordPanel';
import { sampleStory } from '../../test/fixtures';
import type { CharacterDictionary } from '../../schemas/story.schema';

const dictionary: CharacterDictionary = {
  schemaVersion: 1,
  source: 'test',
  license: 'test',
  characters: {
    子: [{ pinyin: 'zǐ', meanings: ['son', 'child', 'seed'] }],
    行: [
      { pinyin: 'xíng', meanings: ['to walk', 'OK'] },
      { pinyin: 'háng', meanings: ['row', 'line', 'profession'] },
    ],
  },
};

describe('characterToSave', () => {
  const story = { ...sampleStory(), characters: [] };
  const token = { text: '饺子', pinyin: 'jiǎo zi' };

  it('uses the dictionary reading when the word has a neutral tone', () => {
    expect(characterToSave(story, token, '子', 'zi', dictionary)).toEqual({ char: '子', pinyin: 'zǐ', meaning: 'son; child; seed' });
  });

  it('keeps the reading used in the word when the dictionary has it', () => {
    expect(characterToSave(story, { text: '银行', pinyin: 'yín háng' }, '行', 'háng', dictionary)).toEqual({
      char: '行',
      pinyin: 'háng',
      meaning: 'row; line; profession',
    });
  });

  it('falls back to the reading in the word without a dictionary', () => {
    expect(characterToSave(story, token, '饺', 'jiǎo', undefined)).toEqual({ char: '饺', pinyin: 'jiǎo', meaning: '' });
  });
});
