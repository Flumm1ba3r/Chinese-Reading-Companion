import { TOPICS, TOPIC_IDS, type TopicId } from '../../src/schemas/topics';
import type { LearningPath, Story } from '../../src/schemas/story.schema';
import type { GenerationConfig } from './config';
import { chooseScenario } from './scenarios';

export interface StoryPlan {
  date: string;
  topic: TopicId;
  topicLabel: string;
  targetLevel: number;
  /** Concrete situation to start from, so stories on one topic differ. */
  scenario: string;
  path?: { id: string; title: string; description: string; step: number; previous: { title: string; summary: string }[] };
  /** Recent stories (newest first) to avoid repeating. */
  recent: { date: string; title: string; titleEnglish: string; topic: string; summary: string }[];
  /** Target words of earlier stories, newest first. */
  knownVocabulary: string[];
}

/**
 * Picks a topic at random from the preferred topics if configured (otherwise all), skipping those used
 * most recently. Stories are made on demand, so several can share a date; the choice must not depend on it.
 */
export function chooseTopic(recentTopics: string[], preferred: readonly TopicId[], random: () => number = Math.random): TopicId {
  const candidates: TopicId[] = preferred.length > 0 ? [...preferred] : [...TOPIC_IDS];
  const avoid = new Set(recentTopics.slice(0, Math.min(4, candidates.length - 1)));
  const remaining = candidates.filter((t) => !avoid.has(t));
  const pool = remaining.length > 0 ? remaining : candidates;
  return pool[Math.floor(random() * pool.length)]!;
}

export function planStory({
  date,
  config,
  existing,
  paths,
  topicOverride,
  random = Math.random,
}: {
  date: string;
  config: GenerationConfig;
  /** Published generated stories (fixtures excluded). */
  existing: Story[];
  paths: LearningPath[];
  topicOverride?: TopicId;
  random?: () => number;
}): StoryPlan {
  // Everything published up to this date, newest first (several stories can share a date).
  const earlier = existing
    .filter((s) => s.date <= date)
    .sort((a, b) => b.date.localeCompare(a.date) || b.generationMetadata.generatedAt.localeCompare(a.generationMetadata.generatedAt));
  const topic = topicOverride ?? chooseTopic(earlier.map((s) => s.topic), config.preferredTopics, random);
  const recentScenarios = earlier.flatMap((s) => (s.generationMetadata.scenario ? [s.generationMetadata.scenario] : [])).slice(0, 20);
  const scenario = chooseScenario(topic, recentScenarios, random);
  const path = paths.find((p) => p.topics.includes(topic));
  const pathStories = path ? earlier.filter((s) => s.pathId === path.id).sort((a, b) => (a.pathStep ?? 0) - (b.pathStep ?? 0)) : [];

  const known: string[] = [];
  for (const s of earlier) for (const v of s.vocabulary) if (!known.includes(v.word)) known.push(v.word);

  return {
    date,
    topic,
    topicLabel: TOPICS.find((t) => t.id === topic)!.label,
    targetLevel: config.targetLevel,
    scenario,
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
    recent: earlier.slice(0, 10).map((s) => ({
      date: s.date,
      title: s.title,
      titleEnglish: s.titleEnglish,
      topic: s.topic,
      summary: s.englishTranslation.replace(/\s+/g, ' ').slice(0, 160),
    })),
    knownVocabulary: known.slice(0, 120),
  };
}
