import { useCallback, useEffect, useRef, useState } from 'react';
import type { CharacterDictionary, LearningPath, Manifest, Story } from '../schemas/story.schema';
import { ContentError, loadCharacterDictionary, loadManifest, loadPaths, loadStory } from './api';

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: ContentError }
  | { status: 'ready'; data: T };

function toContentError(e: unknown): ContentError {
  return e instanceof ContentError ? e : new ContentError('network', 'Something went wrong while loading content.');
}

/** Runs a loader, tracks loading/error/ready, and offers a retry. Results are shared between screens. */
function useLoader<T>(key: string, load: () => Promise<T>): AsyncState<T> & { retry: () => void; refresh: () => Promise<void> } {
  const [state, setState] = useState<AsyncState<T>>(() => {
    const cached = cache.get(key) as T | undefined;
    return cached === undefined ? { status: 'loading' } : { status: 'ready', data: cached };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const listener = (data: unknown) => setState({ status: 'ready', data: data as T });
    const set = listeners.get(key) ?? new Set();
    set.add(listener);
    listeners.set(key, set);
    return () => {
      set.delete(listener);
    };
  }, [key]);

  useEffect(() => {
    let cancelled = false;
    if (!cache.has(key)) setState({ status: 'loading' });
    load().then(
      (data) => {
        cache.set(key, data);
        if (!cancelled) setState({ status: 'ready', data });
      },
      (e: unknown) => {
        if (!cancelled && !cache.has(key)) setState({ status: 'error', error: toContentError(e) });
      },
    );
    return () => {
      cancelled = true;
    };
    // `load` is recreated every render; `key` identifies what is loaded, so it is the only dependency.
  }, [key, attempt]);

  const retry = useCallback(() => {
    cache.delete(key);
    setAttempt((a) => a + 1);
  }, [key]);

  /** Fetches again in the background, keeping what is shown until new data arrives. Errors are ignored. */
  const loadRef = useRef(load);
  loadRef.current = load;
  const refresh = useCallback(async () => {
    try {
      publish(key, await loadRef.current());
    } catch {
      // Keep the current data; the next refresh tries again.
    }
  }, [key]);
  return { ...state, retry, refresh };
}

const cache = new Map<string, unknown>();
/** Screens showing the same content are told when a background refresh replaces it. */
const listeners = new Map<string, Set<(data: unknown) => void>>();

function publish(key: string, data: unknown) {
  cache.set(key, data);
  for (const listener of listeners.get(key) ?? []) listener(data);
}

/** For tests. */
export function clearContentCache(): void {
  cache.clear();
}

export function useManifest() {
  return useLoader<Manifest>('manifest', () => loadManifest());
}

export function usePaths() {
  return useLoader<LearningPath[]>('paths', () => loadPaths());
}

export function useStory(id: string, manifest: Manifest | undefined) {
  const entry = manifest?.stories.find((s) => s.id === id);
  return useLoader<Story>(`story:${id}:${manifest ? 'm' : '-'}`, () => {
    if (!manifest) return new Promise<Story>(() => {}); // wait for the manifest
    if (!entry) return Promise.reject(new ContentError('not-found', 'This story is not in the published list.'));
    return loadStory(entry);
  });
}

export function useCharacterDictionary() {
  return useLoader<CharacterDictionary>('characters', () => loadCharacterDictionary());
}
