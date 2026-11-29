import { describe, expect, it } from 'vitest';
import { ManifestSchema, PathsFileSchema, StorySchema } from './story.schema';
import { checkQuotes, checkStoryContent, countHan, hasErrors, storyText, syllables } from './story.checks';
import { manifest, readContent, sampleStory } from '../test/fixtures';

describe('StorySchema', () => {
  it('accepts the published sample story', () => {
    expect(StorySchema.safeParse(sampleStory()).success).toBe(true);
  });

  it('rejects a story without exactly three questions', () => {
    const story = sampleStory();
    story.questions.pop();
    expect(StorySchema.safeParse(story).success).toBe(false);
  });

  it('rejects an answer index that points past the options', () => {
    const story = sampleStory();
    story.questions[0]!.correctAnswerIndex = 5;
    expect(StorySchema.safeParse(story).success).toBe(false);
  });

  it('rejects an unknown topic and a wrong schema version', () => {
    expect(StorySchema.safeParse({ ...sampleStory(), topic: 'space' }).success).toBe(false);
    expect(StorySchema.safeParse({ ...sampleStory(), schemaVersion: 2 }).success).toBe(false);
  });

  it('rejects more than two grammar points', () => {
    const story = sampleStory();
    story.grammar.push(story.grammar[0]!);
    expect(StorySchema.safeParse(story).success).toBe(false);
  });

  it('accepts the manifest and learning paths', () => {
    expect(ManifestSchema.safeParse(manifest()).success).toBe(true);
    expect(PathsFileSchema.safeParse(readContent('paths.json')).success).toBe(true);
  });
});

describe('checkStoryContent', () => {
  it('finds no errors in the sample story', () => {
    const issues = checkStoryContent(sampleStory());
    expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('flags tokens that do not rebuild the sentence', () => {
    const story = sampleStory();
    story.sentences[0]!.tokens.pop();
    expect(hasErrors(checkStoryContent(story))).toBe(true);
  });

  it('flags pinyin with the wrong number of syllables', () => {
    const story = sampleStory();
    const token = story.sentences[0]!.tokens.find((t) => t.text === '北京')!;
    token.pinyin = 'Běijīng';
    const messages = checkStoryContent(story).map((i) => i.message);
    expect(messages.some((m) => m.includes('"北京"'))).toBe(true);
  });

  it('flags links to missing vocabulary and vocabulary missing from the text', () => {
    const story = sampleStory();
    story.sentences[0]!.tokens[0]!.vocab = '不存在';
    story.vocabulary[0]!.word = '飞机';
    story.vocabulary[0]!.pinyin = 'fēi jī';
    const messages = checkStoryContent(story).map((i) => i.message);
    expect(messages.some((m) => m.includes('missing vocabulary "不存在"'))).toBe(true);
    expect(messages.some((m) => m.includes('"飞机" does not appear'))).toBe(true);
  });

  it('rejects stories far outside the length range', () => {
    const story = sampleStory();
    story.sentences = story.sentences.slice(0, 2);
    story.vocabulary = story.vocabulary.filter((v) => storyText(story).includes(v.word));
    expect(checkStoryContent(story).some((i) => i.severity === 'error' && i.message.includes('Chinese characters'))).toBe(true);
  });

  it('flags unbalanced quotation marks', () => {
    const story = sampleStory();
    const s4 = story.sentences[3]!;
    s4.tokens = s4.tokens.filter((t) => t.text !== '”');
    s4.chinese = s4.tokens.map((t) => t.text).join('');
    expect(checkStoryContent(story).map((i) => i.message)).toContain('quotation marks are unbalanced (6 “ and 5 ”)');
  });

  it('flags quotation marks in the wrong order even when the counts match', () => {
    expect(checkQuotes('他说：“好。”')).toBeNull();
    expect(checkQuotes('他说：”好。“')).toBe('quotation marks are out of order (” without an opening “)');
    expect(checkQuotes('“一“二”三”')).toBe('quotation marks are out of order (“ inside an open quotation)');
    expect(checkQuotes('“好。”他说：“再见。”')).toBeNull();
  });

  it('flags inconsistent HSK markers', () => {
    const story = sampleStory();
    story.vocabulary[0]!.hskSource = 'none';
    expect(hasErrors(checkStoryContent(story))).toBe(true);
  });

  it('counts Han characters and splits syllables', () => {
    expect(countHan('你好，世界！abc')).toBe(4);
    expect(syllables(' cān  guǎn ')).toEqual(['cān', 'guǎn']);
  });
});
