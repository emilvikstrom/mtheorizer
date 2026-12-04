import { type SpellingMissLog, missedSpellings, spellingId } from "./theory";

export const SPELLING_LOG_KEY = "mtheorizer.spellingMisses";

/** The stored log. Anything broken or blocked gives an empty one; unknown questions are dropped. */
export function loadSpellingLog(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SPELLING_LOG_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const ids = parsed.filter((x): x is string => typeof x === "string");
    return missedSpellings(ids)
      .map(spellingId)
      .filter((id, i, all) => all.indexOf(id) === i);
  } catch {
    return [];
  }
}

export function saveSpellingLog(log: SpellingMissLog) {
  try {
    if (log.length === 0) window.localStorage.removeItem(SPELLING_LOG_KEY);
    else window.localStorage.setItem(SPELLING_LOG_KEY, JSON.stringify(log));
  } catch {
    // Not remembering is fine.
  }
}
