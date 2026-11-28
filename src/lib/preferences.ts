/**
 * Small display preferences kept in localStorage. Storage can be unavailable (private browsing,
 * blocked site data), so every access is guarded and falls back to the default.
 */
export function readPreference<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = window.localStorage.getItem(`crc.${key}`);
    return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writePreference(key: string, value: string): void {
  try {
    window.localStorage.setItem(`crc.${key}`, value);
  } catch {
    // Not persisted; the app keeps working with the in-memory value.
  }
}
