import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { anthropicModel, isSchemaRejection, parseJsonReply } from './anthropic';
import type { GeneratedStory } from './generation-schema';

const story: GeneratedStory = {
  title: '标题',
  titlePinyin: 'biāo tí',
  titleEnglish: 'Title',
  estimatedLevel: 'HSK 3',
  estimatedReadingMinutes: 10,
  sentences: [{ chinese: '你好。', english: 'Hello.', paragraphEnd: true, tokens: [{ text: '你好', pinyin: 'nǐ hǎo', gloss: 'hello', vocab: '', pinyinNote: '' }, { text: '。', pinyin: '', gloss: '', vocab: '', pinyinNote: '' }] }],
  vocabulary: [],
  characters: [],
  grammar: [],
  questions: [],
};

const grammarError = () =>
  new Anthropic.BadRequestError(
    400,
    { type: 'error', error: { type: 'invalid_request_error', message: 'The compiled grammar is too large' } },
    'The compiled grammar is too large, which would cause performance issues.',
    new Headers(),
  );

function fakeClient(steps: (() => unknown)[]) {
  const calls: { system: string; format: boolean; fallbacks?: unknown; betas?: unknown }[] = [];
  const client = {
    beta: {
      messages: {
        stream: (params: { system: string; output_config: { format?: unknown }; fallbacks?: unknown; betas?: unknown }) => {
          calls.push({ system: params.system, format: !!params.output_config.format, fallbacks: params.fallbacks, betas: params.betas });
          const step = steps[Math.min(calls.length - 1, steps.length - 1)]!;
          return { finalMessage: async () => step() };
        },
      },
    },
  } as unknown as Anthropic;
  return { client, calls };
}

const textMessage = (text: string) => ({
  model: 'claude-test',
  stop_reason: 'end_turn',
  usage: { input_tokens: 1, output_tokens: 1 },
  content: [{ type: 'text', text }],
  parsed_output: null,
});

describe('anthropicModel', () => {
  it('recognises a schema rejection', () => {
    expect(isSchemaRejection(grammarError())).toBe(true);
    expect(isSchemaRejection(new Error('grammar'))).toBe(false);
  });

  it('switches to JSON in the prompt when the API cannot compile the schema, and stays there', async () => {
    const { client, calls } = fakeClient([
      () => {
        throw grammarError();
      },
      () => textMessage('```json\n' + JSON.stringify(story) + '\n```'),
    ]);
    const model = anthropicModel('claude-test', client);
    const first = await model('SYSTEM', 'USER');
    expect(first).toMatchObject({ ok: true, model: 'claude-test' });
    expect(calls.map((c) => c.format)).toEqual([true, false]);
    expect(calls[1]!.system).toContain('JSON Schema');

    await model('SYSTEM', 'USER');
    expect(calls.map((c) => c.format)).toEqual([true, false, false]);
  });

  it('asks for server-side refusal fallbacks only on models that support them', async () => {
    const opus = fakeClient([() => ({ ...textMessage(''), parsed_output: story })]);
    await anthropicModel('claude-opus-5-5', opus.client)('S', 'U');
    expect(opus.calls[0]).toMatchObject({ fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] });

    const haiku = fakeClient([() => ({ ...textMessage(''), parsed_output: story })]);
    await anthropicModel('claude-haiku-5-5', haiku.client)('S', 'U');
    expect(haiku.calls[0]!.fallbacks).toBeUndefined();
    expect(haiku.calls[0]!.betas).toBeUndefined();
  });

  it('returns structured output when the schema is accepted', async () => {
    const { client } = fakeClient([() => ({ ...textMessage(''), parsed_output: story })]);
    expect(await anthropicModel('claude-test', client)('S', 'U')).toMatchObject({ ok: true, story });
  });

  it('reports refusals, truncation and other bad requests', async () => {
    const refusal = fakeClient([() => ({ ...textMessage(''), stop_reason: 'refusal' })]);
    expect(await anthropicModel('m', refusal.client)('S', 'U')).toMatchObject({ ok: false, retryable: true });
    const other = fakeClient([
      () => {
        throw new Anthropic.BadRequestError(400, {}, 'max_tokens is too large', new Headers());
      },
    ]);
    expect(await anthropicModel('m', other.client)('S', 'U')).toMatchObject({ ok: false, retryable: false });
  });
});

describe('parseJsonReply', () => {
  it('accepts plain or fenced JSON and rejects anything else', () => {
    expect(parseJsonReply(JSON.stringify(story)).ok).toBe(true);
    expect(parseJsonReply('Here you go: {')).toEqual({ ok: false, problem: 'the reply was not valid JSON' });
    expect(parseJsonReply('{"title": "x"}').ok).toBe(false);
  });
});
