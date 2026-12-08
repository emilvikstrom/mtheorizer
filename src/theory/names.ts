/**
 * The names the theory module gives things (chord qualities, scales, intervals, groups) in the
 * language of the interface. English is built into the data; another language is a table of
 * names by key, set before anything is drawn, like the note naming in `notes.ts`. The keys:
 *
 *   chord.<quality id>      "major seventh"
 *   chordGroup.<group id>   "Sevenths"
 *   scale.<scale id>        "Natural minor"     scaleAlias.<scale id>  "Aeolian"
 *   scaleGroup.<group id>   "Major & minor"
 *   interval.<short name>   "Minor third"       (interval.m3)
 *   role.<chord role>       "third"
 *   modifier.<modifier>     "flat nine", for a chord from the builder that has no name of its own
 *   label.root, label.tonic "Root", "Tonic"
 *   format.scale            "{tonic} {scale} scale"
 */

let names: Readonly<Record<string, string>> = {};

/** Sets the names to use; an empty table (the default) means English. */
export function setTheoryNames(table: Readonly<Record<string, string>>): void {
  names = table;
}

/** Whether a table is set, so names come from it and not from the English built in. */
export function hasTheoryNames(): boolean {
  return Object.keys(names).length > 0;
}

/** The name for `key` in the language set now, or `english` when the table has none. */
export function theoryName(key: string, english: string): string {
  return names[key] ?? english;
}

/** A pattern from the table with each `{name}` filled in from `values`. */
export function fillName(key: string, english: string, values: Readonly<Record<string, string>>) {
  return theoryName(key, english).replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? (values[name] ?? whole) : whole,
  );
}
