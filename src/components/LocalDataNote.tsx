import { useLearningData } from '../data/LearningDataContext';
import { href } from '../lib/router';

/** Reminder that personal data lives only in this browser. */
export function LocalDataNote({ compact = false }: { compact?: boolean }) {
  const { persistent } = useLearningData();
  if (!persistent) {
    return (
      <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
        This browser is not allowing the app to store data (for example in a private window), so your progress will be lost when
        you close the page. Export a backup in <a href={href('settings')} className="underline">Settings</a> to keep it.
      </p>
    );
  }
  return (
    <p className="text-sm text-stone-600 dark:text-stone-400">
      Your progress is saved in this browser on this device only. It does not sync to other devices
      {compact ? '. ' : ': to move it, export a backup and import it on the other device. '}
      <a href={href('settings')} className="underline">
        Backup in Settings
      </a>
    </p>
  );
}
