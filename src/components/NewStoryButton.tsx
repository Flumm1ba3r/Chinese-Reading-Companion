import { useEffect, useState } from 'react';
import { useManifest } from '../content/hooks';
import { GENERATE_WORKFLOW_URL } from '../lib/repository';
import { href } from '../lib/router';
import type { Manifest } from '../schemas/story.schema';

/** A request is watched for this long; generation normally takes a few minutes. */
export const WATCH_MS = 20 * 60 * 1000;
export const POLL_MS = 30 * 1000;
const KEY = 'crc.storyRequest';

interface StoryRequest {
  requestedAt: number;
  knownIds: string[];
}

function readRequest(): StoryRequest | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as StoryRequest | null;
    return value && Date.now() - value.requestedAt < WATCH_MS ? value : null;
  } catch {
    return null;
  }
}

function writeRequest(value: StoryRequest | null) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
  } catch {
    // Watching still works for this page view.
  }
}

/**
 * Starts a new story. The website holds no credentials, so it cannot start the GitHub workflow itself:
 * the button opens the workflow page on GitHub, where the signed-in owner presses "Run workflow".
 * The app then checks for the new story and links to it when it is published.
 */
export function NewStoryButton({ manifest }: { manifest: Manifest }) {
  const { refresh } = useManifest();
  const [request, setRequest] = useState<StoryRequest | null>(readRequest);
  const arrived = request ? manifest.stories.find((s) => !s.isFixture && !request.knownIds.includes(s.id)) : undefined;

  useEffect(() => {
    if (!request || arrived) return;
    const timer = setInterval(() => {
      if (Date.now() - request.requestedAt > WATCH_MS) {
        setRequest(null);
        writeRequest(null);
      } else {
        void refresh();
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [request, arrived, refresh]);

  useEffect(() => {
    if (arrived) writeRequest(null);
  }, [arrived]);

  const start = () => {
    const value = { requestedAt: Date.now(), knownIds: manifest.stories.map((s) => s.id) };
    writeRequest(value);
    setRequest(value);
  };
  const stop = () => {
    writeRequest(null);
    setRequest(null);
  };

  return (
    <section aria-labelledby="new-story-heading" className="rounded-xl border border-dashed border-stone-300 p-4 dark:border-stone-700">
      <h2 id="new-story-heading" className="font-medium">
        Want another story?
      </h2>
      {arrived ? (
        <p role="status" className="mt-2">
          Your new story is ready:{' '}
          <a href={href(`story/${arrived.id}`)} onClick={stop} className="hanzi font-medium text-accent-700 underline dark:text-accent-100">
            {arrived.title}
          </a>{' '}
          <span className="text-stone-600 dark:text-stone-400">({arrived.titleEnglish})</span>
        </p>
      ) : request ? (
        <div role="status" className="mt-2 text-sm">
          <p className="flex items-start gap-2">
            <span className="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-stone-300 border-t-accent-600" aria-hidden="true" />
            <span>
              Waiting for your new story. It usually takes 3–5 minutes after you press <strong>Run workflow</strong> on GitHub.
            </span>
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <a href={GENERATE_WORKFLOW_URL} target="_blank" rel="noreferrer" className="underline">
              Open GitHub again
            </a>
            <button type="button" onClick={stop} className="underline">
              Stop waiting
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Opens GitHub, where you press <strong>Run workflow</strong> (you need to be signed in; you can pick a topic there). The new
            story appears here a few minutes later. Earlier stories are never removed.
          </p>
          <a
            href={GENERATE_WORKFLOW_URL}
            target="_blank"
            rel="noreferrer"
            onClick={start}
            className="mt-3 inline-flex items-center rounded-lg border border-accent-600 px-4 py-2 font-medium text-accent-700 hover:bg-accent-50 dark:text-accent-100 dark:hover:bg-accent-700/20"
          >
            Generate a new story
            <span className="sr-only"> (opens GitHub in a new tab)</span>
          </a>
        </>
      )}
    </section>
  );
}
