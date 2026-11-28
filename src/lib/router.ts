import { useEffect, useState } from 'react';

/**
 * A minimal hash router. Hash URLs (#/story/…) work on GitHub Pages without server-side rewrites,
 * so refreshing or sharing any screen's link never hits a 404.
 */
export type Route =
  | { name: 'today' }
  | { name: 'explore' }
  | { name: 'paths' }
  | { name: 'path'; id: string }
  | { name: 'story'; id: string }
  | { name: 'vocabulary' }
  | { name: 'review' }
  | { name: 'progress' }
  | { name: 'settings' }
  | { name: 'not-found' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [first, second] = parts;
  switch (first) {
    case undefined:
      return { name: 'today' };
    case 'explore':
    case 'paths':
    case 'vocabulary':
    case 'review':
    case 'progress':
    case 'settings':
      if (first === 'paths' && second) return { name: 'path', id: second };
      return parts.length === 1 ? { name: first } : { name: 'not-found' };
    case 'story':
      return second ? { name: 'story', id: second } : { name: 'not-found' };
    default:
      return { name: 'not-found' };
  }
}

export function href(path: string): string {
  return `#/${path.replace(/^\//, '')}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
