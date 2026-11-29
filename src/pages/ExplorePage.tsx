import { useState } from 'react';
import { useManifest } from '../content/hooks';
import { listedStories } from '../content/api';
import { EmptyState, ErrorMessage, Loading, PageTitle } from '../components/Status';
import { StoryCard } from '../components/StoryCard';
import { TOPICS, type TopicId } from '../schemas/topics';

export function ExplorePage() {
  const manifest = useManifest();
  const [topic, setTopic] = useState<TopicId | 'all'>('all');

  return (
    <>
      <PageTitle subtitle="Every published story. Pick any one to read, in any order.">Explore</PageTitle>
      {manifest.status === 'loading' && <Loading />}
      {manifest.status === 'error' && <ErrorMessage error={manifest.error} onRetry={manifest.retry} />}
      {manifest.status === 'ready' &&
        (() => {
          const listed = listedStories(manifest.data);
          const available = new Set(listed.map((s) => s.topic));
          const stories = listed.filter((s) => topic === 'all' || s.topic === topic);
          return (
            <>
              <div role="group" aria-label="Filter by topic" className="mb-5 flex flex-wrap gap-2">
                {[{ id: 'all' as const, label: 'All topics' }, ...TOPICS.filter((t) => available.has(t.id))].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={topic === t.id}
                    onClick={() => setTopic(t.id)}
                    className="rounded-full border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100 aria-pressed:border-accent-600 aria-pressed:bg-accent-600 aria-pressed:text-white dark:border-stone-700 dark:hover:bg-stone-800"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {stories.length === 0 ? (
                <EmptyState title="No stories yet">Stories appear here as they are published.</EmptyState>
              ) : (
                <div className="grid gap-3">
                  {stories.map((s) => (
                    <StoryCard key={s.id} story={s} />
                  ))}
                </div>
              )}
            </>
          );
        })()}
    </>
  );
}
