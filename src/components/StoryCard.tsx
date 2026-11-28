import { href } from '../lib/router';
import type { ManifestEntry } from '../schemas/story.schema';
import { topicLabel } from '../schemas/topics';
import { Icon } from './Icon';
import { useLearningData } from '../data/LearningDataContext';

export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function SampleBadge() {
  return (
    <span
      className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
      title="Hand-written sample for development, not a generated daily story"
    >
      Sample
    </span>
  );
}

export function StoryMeta({ story }: { story: Pick<ManifestEntry, 'topic' | 'estimatedLevel' | 'estimatedReadingMinutes' | 'isFixture'> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600 dark:text-stone-400">
      <span>{topicLabel(story.topic)}</span>
      <span aria-hidden="true">·</span>
      <span>{story.estimatedLevel}</span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <Icon name="clock" className="size-4" />
        {story.estimatedReadingMinutes} min
      </span>
      {story.isFixture && <SampleBadge />}
    </div>
  );
}

export function StoryCard({ story, label }: { story: ManifestEntry; label?: string }) {
  const { data } = useLearningData();
  const completed = data.progress.some((p) => p.storyId === story.id && p.completedAt);
  return (
    <a
      href={href(`story/${story.id}`)}
      className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-accent-600/40 hover:shadow dark:border-stone-800 dark:bg-stone-900"
    >
      {label && <p className="mb-1 text-xs font-medium tracking-wide text-accent-700 uppercase dark:text-accent-100">{label}</p>}
      <p className="flex items-center gap-2">
        <span lang="zh-CN" className="hanzi text-lg font-medium">
          {story.title}
        </span>
        {completed && (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100">
            ✓ Completed
          </span>
        )}
      </p>
      <p className="mb-2 text-sm text-stone-600 dark:text-stone-400">
        {story.titleEnglish} · {formatDate(story.date)}
      </p>
      <StoryMeta story={story} />
    </a>
  );
}
