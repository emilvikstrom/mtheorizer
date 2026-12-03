import {
  type BuildRoute,
  formatLegacyChordRoute,
  formatRoute,
  type LookupRoute,
  parseRoute,
  parseRouteStrict,
} from "./route";

/**
 * Recent and favourite choices. A choice is stored as its link (`#/Db/major?on=guitar`),
 * so the whole selection (note, chord, instrument, inversion, guitar options) comes
 * back with one click. Links saved before the chord builder (`#/C/dominant7`) are
 * still read and are stored again in the current form. A progression from the builder
 * (`#/build/C/major?c=1,b6,v5/5,5`) can be a favourite too.
 */

/** What can be saved: a chord, a scale, or a progression of at least one chord. */
export type SavedRoute = LookupRoute | BuildRoute;

export const MAX_RECENT = 8;
export const RECENT_KEY = "mtheorizer.recent";
export const FAVORITES_KEY = "mtheorizer.favorites";

/**
 * The stored link of a chord, scale or progression in its current form, or undefined
 * for anything that is not one. A link that is not written exactly the way the app
 * writes it (apart from the older chord names) is rejected, and so is an empty progression.
 */
export function choiceOf(hash: string): string | undefined {
  if (!hash.startsWith("#/")) return undefined;
  const route = parseRouteStrict(hash);
  if (!route) return undefined;
  if (route.page === "build") {
    return route.steps.length > 0 && formatRoute(route) === hash ? hash : undefined;
  }
  if (route.page !== "chord" && route.page !== "scale") return undefined;
  const current = formatRoute(route);
  const legacy = route.page === "chord" ? formatLegacyChordRoute(route) : undefined;
  return current === hash || legacy === hash ? current : undefined;
}

/**
 * The link of a saved or recent choice. What a chord is compared with, or marked over a scale, is
 * not part of the choice.
 */
export function hashOf(route: SavedRoute): string {
  if (route.page === "chord" && route.vs) {
    const rest = { ...route };
    delete rest.vs;
    return formatRoute(rest);
  }
  if (route.page === "scale" && route.over) {
    const rest = { ...route };
    delete rest.over;
    return formatRoute(rest);
  }
  return formatRoute(route);
}

/** The route a stored link stands for. Only call with values from `choiceOf`. */
export const routeOf = (hash: string): SavedRoute => parseRoute(hash) as SavedRoute;

/** `hash` first, without duplicates, at most `max` long. */
export function addRecent(list: readonly string[], hash: string, max = MAX_RECENT): string[] {
  return [hash, ...list.filter((h) => h !== hash)].slice(0, max);
}

/** Adds `hash` as a favourite, or removes it when it already is one. */
export function toggleFavorite(list: readonly string[], hash: string): string[] {
  return list.includes(hash) ? list.filter((h) => h !== hash) : [...list, hash];
}

/** The saved list under `key`. Anything broken or blocked gives an empty list. */
export function loadList(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const hash = typeof item === "string" ? choiceOf(item) : undefined;
      if (hash) seen.add(hash);
    }
    return [...seen];
  } catch {
    return [];
  }
}

export function saveList(key: string, list: readonly string[]) {
  try {
    if (list.length === 0) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Not remembering is fine.
  }
}
