import { type MissLog, parseMissLog } from "./theory";

export const MISS_LOG_KEY = "mtheorizer.keyQuizMisses";

/**
 * The stored log. Anything broken or blocked gives an empty one; names that are not keys are
 * dropped, and the first version's list of names is read as one miss each.
 */
export function loadMissLog(): MissLog {
  try {
    return parseMissLog(JSON.parse(window.localStorage.getItem(MISS_LOG_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveMissLog(log: MissLog) {
  try {
    if (log.length === 0) window.localStorage.removeItem(MISS_LOG_KEY);
    else window.localStorage.setItem(MISS_LOG_KEY, JSON.stringify(log));
  } catch {
    // Not remembering is fine.
  }
}
