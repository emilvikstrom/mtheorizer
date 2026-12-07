/**
 * Finds interface text left in English, for the tests of the Swedish translation (X-16d).
 *
 * It reads what a person sees and what a screen reader says: each text in the element and the
 * `aria-label`, `title` and `placeholder` of everything in it. Then it looks for English words
 * that do not occur in Swedish. Chord symbols, note names and roman numerals pass, since they
 * are the same in both languages.
 */

/** Words of the interface that are English and never Swedish. */
const ENGLISH = [
  "the",
  "and",
  "of",
  "with",
  "without",
  "above",
  "below",
  "showing",
  "play",
  "broken",
  "together",
  "listen",
  "show",
  "hide",
  "copy",
  "save",
  "saved",
  "share",
  "link",
  "open",
  "clear",
  "recent",
  "favorites?",
  "chord",
  "chords",
  "scale",
  "scales",
  "notes?",
  "key",
  "root",
  "tone",
  "tones",
  "common",
  "degree",
  "semitones",
  "labels",
  "names",
  "intervals",
  "steps",
  "none",
  "neck",
  "frets?",
  "shape",
  "position",
  "previous",
  "next",
  "fingers",
  "staff",
  "notation",
  "bar",
  "marked",
  "hidden",
  "often",
  "left",
  "out",
  "keyboard",
];

const PATTERN = new RegExp(`(?<![\\p{L}])(${ENGLISH.join("|")})(?![\\p{L}])`, "giu");

/** The texts of an element as a person or a screen reader meets them. */
export function textsOf(element: Element): string[] {
  const texts: string[] = [];
  // Each piece of text on its own, so that two words in neighbouring elements stay apart.
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) texts.push(node.textContent);
  }
  for (const el of [element, ...element.querySelectorAll("*")]) {
    for (const name of ["aria-label", "title", "placeholder"]) {
      const value = el.getAttribute(name);
      if (value) texts.push(value);
    }
  }
  return texts;
}

/**
 * The English words in the element, each with the text it stands in. `allow` lists text that
 * may stay English for now (the names from the theory module until X-16d2), removed before
 * looking.
 */
export function englishIn(element: Element, allow: readonly string[] = []): string[] {
  const found: string[] = [];
  for (let text of textsOf(element)) {
    for (const allowed of allow) text = text.split(allowed).join(" ");
    for (const match of text.matchAll(PATTERN)) found.push(`${match[0]} in “${text.trim()}”`);
  }
  return found;
}
