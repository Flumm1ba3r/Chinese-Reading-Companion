import { TOPICS, TOPIC_IDS, type TopicId } from '../../src/schemas/topics';
import type { LearningPath, Story } from '../../src/schemas/story.schema';
import type { GenerationConfig } from './config';

export interface StoryPlan {
  date: string;
  topic: TopicId;
  topicLabel: string;
  targetLevel: number;
  path?: { id: string; title: string; description: string; step: number; previous: { title: string; summary: string }[] };
  /** Recent stories (newest first) to avoid repeating. */
  recent: { date: string; title: string; titleEnglish: string; topic: string }[];
  /** Target words of earlier stories, newest first. */
  knownVocabulary: string[];
}

/** Small, stable hash so the same date always picks the same topic (re-runs are reproducible). */
export function hashString(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0;
  return h;
}

/**
 * Picks a topic: the preferred topics if configured (otherwise all), skipping those used most recently,
 * then a stable choice by date among what remains.
 */
export function chooseTopic(date: string, recentTopics: string[], preferred: readonly TopicId[]): TopicId {
  const candidates: TopicId[] = preferred.length > 0 ? [...preferred] : [...TOPIC_IDS];
  const avoid = new Set(recentTopics.slice(0, Math.min(4, candidates.length - 1)));
  const remaining = candidates.filter((t) => !avoid.has(t));
  const pool = remaining.length > 0 ? remaining : candidates;
  return pool[hashString(date) % pool.length]!;
}

export function planStory({
  date,
  config,
  existing,
  paths,
  topicOverride,
}: {
  date: string;
  config: GenerationConfig;
  /** Published generated stories (fixtures excluded). */
  existing: Story[];
  paths: LearningPath[];
  topicOverride?: TopicId;
}): StoryPlan {
  // Everything published up to this date, newest first (several stories can share a date).
  const earlier = existing
    .filter((s) => s.date <= date)
    .sort((a, b) => b.date.localeCompare(a.date) || b.generationMetadata.generatedAt.localeCompare(a.generationMetadata.generatedAt));
  const topic = topicOverride ?? chooseTopic(date, earlier.map((s) => s.topic), config.preferredTopics);
  const path = paths.find((p) => p.topics.includes(topic));
  const pathStories = path ? earlier.filter((s) => s.pathId === path.id).sort((a, b) => (a.pathStep ?? 0) - (b.pathStep ?? 0)) : [];

  const known: string[] = [];
  for (const s of earlier) for (const v of s.vocabulary) if (!known.includes(v.word)) known.push(v.word);

  return {
    date,
    topic,
    topicLabel: TOPICS.find((t) => t.id === topic)!.label,
    targetLevel: config.targetLevel,
    ...(path
      ? {
          path: {
            id: path.id,
            title: path.title,
            description: path.description,
            step: pathStories.length + 1,
            previous: pathStories.slice(-3).map((s) => ({ title: s.title, summary: s.englishTranslation.slice(0, 300) })),
          },
        }
      : {}),
    recent: earlier.slice(0, 10).map((s) => ({ date: s.date, title: s.title, titleEnglish: s.titleEnglish, topic: s.topic })),
    knownVocabulary: known.slice(0, 120),
  };
}
