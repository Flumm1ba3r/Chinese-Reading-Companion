import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { GeneratedStorySchema, type GeneratedStory } from './generation-schema';

export const DEFAULT_MODEL = 'claude-opus-5-5';

export type ModelResult =
  | { ok: true; story: GeneratedStory; model: string }
  | { ok: false; problem: string; retryable: boolean };

export type StoryModel = (system: string, user: string) => Promise<ModelResult>;

/**
 * Calls the Messages API with a structured-output schema. The API key is read by the SDK from
 * ANTHROPIC_API_KEY; it is never logged. Server-side fallbacks re-run a declined request on another model.
 */
export function anthropicModel(model: string, client = new Anthropic({ maxRetries: 3, timeout: 10 * 60 * 1000 })): StoryModel {
  return async (system, user) => {
    try {
      const message = await client.beta.messages
        .stream({
          model,
          max_tokens: 64000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          output_config: { effort: 'high', format: betaZodOutputFormat(GeneratedStorySchema) },
          system,
          messages: [{ role: 'user', content: user }],
        })
        .finalMessage();

      const usage = message.usage;
      console.log(`model ${message.model}: stop=${message.stop_reason}, input=${usage.input_tokens}, output=${usage.output_tokens} tokens`);
      if (message.stop_reason === 'refusal') return { ok: false, problem: 'the model declined the request', retryable: true };
      if (message.stop_reason === 'max_tokens') return { ok: false, problem: 'the output was cut off (max_tokens)', retryable: true };
      if (!message.parsed_output) return { ok: false, problem: 'the output did not match the schema', retryable: true };
      return { ok: true, story: message.parsed_output, model: message.model };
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
