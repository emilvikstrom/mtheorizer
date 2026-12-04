import { type MixupLog, parseMixupLog } from "./theory";

export const MIXUP_LOG_KEY = "mtheorizer.listeningMixups";

/** The stored mix-ups of the listening drill. Anything broken or blocked gives an empty log. */
export function loadMixupLog(): MixupLog {
  try {
    return parseMixupLog(JSON.parse(window.localStorage.getItem(MIXUP_LOG_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveMixupLog(log: MixupLog) {
  try {
    if (log.length === 0) window.localStorage.removeItem(MIXUP_LOG_KEY);
    else window.localStorage.setItem(MIXUP_LOG_KEY, JSON.stringify(log));
  } catch {
    // Not remembering is fine.
  }
}
