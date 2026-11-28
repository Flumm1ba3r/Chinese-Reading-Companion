import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { TOPIC_IDS } from '../../src/schemas/topics';

export const CONFIG_FILE = path.resolve(import.meta.dirname, '../../config/generation.json');

export const GenerationConfigSchema = z.object({
  /** Level future stories are written for, 1.0–6.0. */
  targetLevel: z.number().min(1).max(6),
  /** Topics to favour; empty means rotate through all topics. */
  preferredTopics: z.array(z.enum(TOPIC_IDS)),
  /** IANA time zone that decides which date "today" is. */
  timeZone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, 'unknown time zone'),
});
export type GenerationConfig = z.infer<typeof GenerationConfigSchema>;

export async function loadConfig(file = CONFIG_FILE): Promise<GenerationConfig> {
  const parsed = GenerationConfigSchema.safeParse(JSON.parse(await readFile(file, 'utf8')));
  if (!parsed.success) throw new Error(`config/generation.json is invalid: ${parsed.error.message}`);
  return parsed.data;
}

/** Today's date (YYYY-MM-DD) in the given time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
