/**
 * Settings remembered in localStorage. Settings are not kept in the address bar, so where storage
 * is blocked or full, the last value is kept in memory instead and lasts until the page is closed.
 */
const unsaved = new Map<string, string>();

/** The value remembered under `key`, or null when there is none. */
export function readSetting(key: string): string | null {
  const kept = unsaved.get(key);
  if (kept !== undefined) return kept;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
}

/** Forgets what is kept in memory. For tests, which clear localStorage between them. */
export function forgetUnsavedSettings() {
  unsaved.clear();
}
