import type { ReactNode } from 'react';
import { href, type Route } from '../lib/router';
import { Icon, type IconName } from './Icon';

/** The app icon (读, "to read"), also used for the home screen. */
const LOGO = `${import.meta.env.BASE_URL}icons/favicon-128.png`;

interface NavItem {
  route: Route['name'];
  path: string;
  label: string;
  icon: IconName;
  /** Shown in the phone's bottom bar; the rest are in the header. */
  primary: boolean;
}

const NAV: NavItem[] = [
  { route: 'today', path: '', label: 'Today', icon: 'today', primary: true },
  { route: 'explore', path: 'explore', label: 'Explore', icon: 'explore', primary: true },
  { route: 'paths', path: 'paths', label: 'Paths', icon: 'paths', primary: true },
  { route: 'vocabulary', path: 'vocabulary', label: 'Words', icon: 'vocabulary', primary: true },
  { route: 'review', path: 'review', label: 'Review', icon: 'review', primary: true },
  { route: 'progress', path: 'progress', label: 'Progress', icon: 'progress', primary: false },
  { route: 'settings', path: 'settings', label: 'Settings', icon: 'settings', primary: false },
];

function isActive(item: NavItem, route: Route): boolean {
  if (item.route === route.name) return true;
  return item.route === 'paths' && route.name === 'path';
}

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        onClick={(e) => {
          // Routes live in the URL hash, so move focus without changing it.
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-stone-900"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-1 border-r border-stone-200 p-4 md:flex dark:border-stone-800">
        <a href={href('')} className="mb-6 flex items-center gap-2 px-2 font-semibold">
          <img src={LOGO} alt="" className="size-8 rounded-lg" />
          Reading Companion
        </a>
        {NAV.map((item) => (
          <a
            key={item.route}
            href={href(item.path)}
            aria-current={isActive(item, route) ? 'page' : undefined}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-stone-600 hover:bg-stone-100 aria-[current=page]:bg-accent-50 aria-[current=page]:font-medium aria-[current=page]:text-accent-700 dark:text-stone-300 dark:hover:bg-stone-800 dark:aria-[current=page]:bg-accent-700/20 dark:aria-[current=page]:text-accent-100"
          >
            <Icon name={item.icon} />
            {item.label}
          </a>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-200 bg-paper/90 px-4 py-2 backdrop-blur md:hidden dark:border-stone-800 dark:bg-paper-dark/90">
          <a href={href('')} className="flex items-center gap-2 font-semibold">
            <img src={LOGO} alt="" className="size-7 rounded-md" />
            <span className="text-sm">Reading Companion</span>
          </a>
          <nav aria-label="More" className="flex gap-1">
            {NAV.filter((i) => !i.primary).map((item) => (
              <a
                key={item.route}
                href={href(item.path)}
                aria-current={isActive(item, route) ? 'page' : undefined}
                className="grid size-10 place-items-center rounded-full text-stone-600 hover:bg-stone-100 aria-[current=page]:text-accent-700 dark:text-stone-300 dark:hover:bg-stone-800 dark:aria-[current=page]:text-accent-100"
              >
                <Icon name={item.icon} />
                <span className="sr-only">{item.label}</span>
              </a>
            ))}
          </nav>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto outline-none w-full max-w-3xl flex-1 px-4 pt-6 pb-28 md:px-8 md:pb-12">
          {children}
        </main>

        {/* Phone bottom bar */}
        <nav
          aria-label="Main sections"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-stone-200 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-stone-800 dark:bg-paper-dark/95"
        >
          {NAV.filter((i) => i.primary).map((item) => (
            <a
              key={item.route}
              href={href(item.path)}
              aria-current={isActive(item, route) ? 'page' : undefined}
              className="flex flex-col items-center gap-0.5 py-2 text-xs text-stone-600 aria-[current=page]:text-accent-700 dark:text-stone-400 dark:aria-[current=page]:text-accent-100"
            >
              <Icon name={item.icon} />
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
