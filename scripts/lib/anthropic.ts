import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { GeneratedStorySchema, type GeneratedStory } from './generation-schema';

export const DEFAULT_MODEL = 'claude-opus-5-5';

export type ModelResult =
  | { ok: true; story: GeneratedStory; model: string }
  | { ok: false; problem: string; retryable: boolean };

export type StoryModel = (system: string, user: string) => Promise<ModelResult>;

/**
 * Server-side refusal fallbacks are not available for Haiku models (Claude Haiku 5.5 has none), so the
 * parameter is only sent to the models that support it.
 */
export function supportsServerFallback(model: string): boolean {
  return !/^claude-haiku/i.test(model);
}

/** Matches the API's answer when a structured-output schema cannot be compiled. */
export function isSchemaRejection(error: unknown): boolean {
  return error instanceof Anthropic.BadRequestError && /grammar|schema/i.test(error.message);
}

/** Pulls one JSON object out of a plain-text reply (tolerates a surrounding code fence). */
export function parseJsonReply(text: string): { ok: true; story: GeneratedStory } | { ok: false; problem: string } {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    return { ok: false, problem: 'the reply was not valid JSON' };
  }
  const parsed = GeneratedStorySchema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, problem: `the reply did not match the schema (${first?.path.join('.')}: ${first?.message})` };
  }
  return { ok: true, story: parsed.data };
}

const JSON_INSTRUCTIONS = `

Output format: reply with exactly one JSON object and nothing else (no prose, no code fence). It must match this JSON Schema:
${JSON.stringify(z.toJSONSchema(GeneratedStorySchema))}`;

/**
 * Calls the Messages API. It first asks for structured output (the API enforces the schema). If the API
 * rejects the schema as too complex, it switches for the rest of the run to plain JSON described in the
 * prompt; that reply is validated against the same schema here, and again by the story checks.
 * The API key is read by the SDK from ANTHROPIC_API_KEY and is never logged. Server-side fallbacks
 * re-run a declined request on another model.
 */
export function anthropicModel(model: string, client = new Anthropic({ maxRetries: 3, timeout: 10 * 60 * 1000 })): StoryModel {
  let structured = true;

  const call = async (system: string, user: string): Promise<ModelResult> => {
    const message = await client.beta.messages
      .stream({
        model,
        max_tokens: 64000,
        ...(supportsServerFallback(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        output_config: structured ? { effort: 'high', format: betaZodOutputFormat(GeneratedStorySchema) } : { effort: 'high' },
        system: structured ? system : system + JSON_INSTRUCTIONS,
        messages: [{ role: 'user', content: user }],
      })
      .finalMessage();

    const usage = message.usage;
    console.log(
      `model ${message.model} (${structured ? 'structured output' : 'JSON in prompt'}): stop=${message.stop_reason}, input=${usage.input_tokens}, output=${usage.output_tokens} tokens`,
    );
    if (message.stop_reason === 'refusal') return { ok: false, problem: 'the model declined the request', retryable: true };
    if (message.stop_reason === 'max_tokens') return { ok: false, problem: 'the output was cut off (max_tokens)', retryable: true };
    if (structured) {
      if (!message.parsed_output) return { ok: false, problem: 'the output did not match the schema', retryable: true };
      return { ok: true, story: message.parsed_output, model: message.model };
    }
    const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    const parsed = parseJsonReply(text);
    return parsed.ok ? { ok: true, story: parsed.story, model: message.model } : { ok: false, problem: parsed.problem, retryable: true };
  };

  return async (system, user) => {
    try {
      try {
        return await call(system, user);
      } catch (error) {
        if (!structured || !isSchemaRejection(error)) throw error;
        console.log('The API could not compile the output schema; switching to JSON described in the prompt.');
        structured = false;
        return await call(system, user);
      }
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        return { ok: false, problem: 'the API key was rejected; check the ANTHROPIC_API_KEY secret', retryable: false };
      }
      if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.NotFoundError) {
        return { ok: false, problem: `the API rejected the request (${error.status}): ${error.message}`, retryable: false };
      }
      if (error instanceof Anthropic.APIError) {
        return { ok: false, problem: `API error ${error.status ?? ''}: ${error.message}`, retryable: true };
      }
      if (error instanceof Anthropic.AnthropicError) {
        // Includes structured-output parse failures.
        return { ok: false, problem: `the output could not be used: ${error.message.slice(0, 300)}`, retryable: true };
      }
      throw error;
    }
  };
}
