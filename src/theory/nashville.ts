import { CHORD_QUALITIES, type ChordQualityId } from "./chords";
import { type Note, letterIndex, mod12, pitchClass } from "./notes";

/**
 * Nashville numbers: a chord written as the scale degree of its root in the key, so a progression
 * reads the same in every key. The numbers are counted against the major scale on the tonic, as
 * the app's roman numerals are, so a chord off it gets ♭ or ♯: 1 5 6m 4 in a major key, 1m ♭6 ♭7
 * in a minor one and 1 ♭7 4 in mixolydian. A secondary dominant is written like its roman numeral,
 * with the chord it resolves to after a slash (5⁷/5 for V7/V).
 */

/** Half steps from the tonic to each degree of the major scale. */
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const;

const SUPERSCRIPT_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/** The quality as written after the number: a leading number is raised (5⁷, 1⁶) so it is not read as part of the degree. */
function qualitySuffix(quality: ChordQualityId): string {
  const symbol = quality === "halfDiminished7" ? "ø7" : CHORD_QUALITIES[quality].symbol;
  return symbol.replace(/^\d+/, (digits) =>
    [...digits].map((d) => SUPERSCRIPT_DIGITS[Number(d)]).join(""),
  );
}

const accidentals = (alter: number): string => (alter < 0 ? "♭" : "♯").repeat(Math.abs(alter));

/** The degree of `root` above `tonic`, with ♭ or ♯ where it lies off the major scale: "♭6". */
export function nashvilleDegree(tonic: Note, root: Note): string {
  const steps = (letterIndex(root.letter) - letterIndex(tonic.letter) + 7) % 7;
  const semitones = mod12(pitchClass(root) - pitchClass(tonic));
  const alter = mod12(semitones - (MAJOR_STEPS[steps] ?? 0) + 6) - 6;
  return `${accidentals(alter)}${steps + 1}`;
}

const ROMAN_DEGREES: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };

/** "♭6" for "♭VI" or "♭vi7": the accidentals and the numeral of a roman numeral as a number. */
function romanDegree(roman: string): string | undefined {
  const m = /^([♭♯]*)(VII|VI|IV|V|III|II|I)/i.exec(roman);
  const degree = m?.[2] && ROMAN_DEGREES[m[2].toUpperCase()];
  return m && degree ? `${m[1]}${degree}` : undefined;
}

/**
 * The Nashville number of a chord with `root` and `quality` in the key on `tonic`: "6m", "♭7",
 * "5⁷", "2m7". `roman` is the chord's roman numeral; a secondary chord (V7/ii, vii°7/V) is
 * written against the chord it resolves to, as its numeral is: "5⁷/2", "7°7/5".
 */
export function nashvilleNumber(
  tonic: Note,
  root: Note,
  quality: ChordQualityId,
  roman = "",
): string {
  const slash = roman.indexOf("/");
  if (slash !== -1) {
    const head = romanDegree(roman.slice(0, slash));
    const target = romanDegree(roman.slice(slash + 1));
    if (head && target) return `${head}${qualitySuffix(quality)}/${target}`;
  }
  return `${nashvilleDegree(tonic, root)}${qualitySuffix(quality)}`;
}
