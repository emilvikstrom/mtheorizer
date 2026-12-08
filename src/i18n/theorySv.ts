import type {
  ChordGroupId,
  ChordModifier,
  ChordQualityId,
  ChordRole,
  HarmonicFunction,
  PresetGroup,
  ScaleGroupId,
  ScaleId,
  StringInstrumentId,
} from "../theory";

/**
 * The theory module's names in Swedish (see `theory/names.ts` for the keys). Each table is
 * typed by the ids, so a new chord, scale or group without a Swedish name does not compile.
 */

const CHORDS: Record<ChordQualityId, string> = {
  major: "dur",
  minor: "moll",
  diminished: "förminskat",
  augmented: "överstigande",
  sus2: "sus2-ackord",
  sus4: "sus4-ackord",
  power: "kvintackord",
  major6: "dur med sext",
  minor6: "moll med sext",
  sixNine: "dur med sext och nona",
  minorSixNine: "moll med sext och nona",
  major7: "dur med stor septima",
  dominant7: "septimackord",
  minor7: "moll med liten septima",
  minorMajor7: "moll med stor septima",
  halfDiminished7: "halvförminskat",
  diminished7: "förminskat septimackord",
  augmented7: "överstigande med liten septima",
  augmentedMajor7: "överstigande med stor septima",
  dominant7Flat5: "septimackord med sänkt kvint",
  dominant7Sus4: "septimackord med kvart (sus4)",
  major9: "dur med stor septima och nona",
  dominant9: "nonackord",
  minor9: "moll med liten septima och nona",
  dominant7Flat9: "septimackord med liten nona",
  dominant7Sharp9: "septimackord med överstigande nona",
  minorMajor9: "moll med stor septima och nona",
  dominant7Sharp5Sharp9: "septimackord med höjd kvint och höjd nona",
  dominant9Sus4: "nonackord med kvart (sus4)",
  dominant11: "undecimackord",
  minor11: "moll med undecima",
  dominant7Sharp11: "septimackord med höjd undecima",
  major7Sharp11: "dur med stor septima och höjd undecima",
  dominant13: "tredecimackord",
  major13: "dur med stor septima och tredecima",
  minor13: "moll med tredecima",
  dominant7Flat13: "septimackord med sänkt tredecima",
  dominant13Sus4: "tredecimackord med kvart (sus4)",
  add2: "dur med tillagd sekund",
  add4: "dur med tillagd kvart",
  add9: "dur med tillagd nona",
  minorAdd9: "moll med tillagd nona",
  add11: "dur med tillagd undecima",
};

const CHORD_GROUPS: Record<ChordGroupId, string> = {
  triads: "Treklanger",
  sixths: "Sextackord",
  sevenths: "Septimackord",
  ninths: "Nonackord",
  elevenths: "Undecimackord",
  thirteenths: "Tredecimackord",
  added: "Tillagda toner",
};

const SCALES: Record<ScaleId, string> = {
  major: "Dur",
  naturalMinor: "Naturlig moll",
  harmonicMinor: "Harmonisk moll",
  melodicMinor: "Melodisk moll",
  dorian: "Dorisk",
  phrygian: "Frygisk",
  lydian: "Lydisk",
  mixolydian: "Mixolydisk",
  locrian: "Lokrisk",
  lydianDominant: "Lydisk dominant",
  altered: "Alterad",
  wholeTone: "Heltonsskala",
  diminishedWholeHalf: "Förminskad (hel–halv)",
  diminishedHalfWhole: "Förminskad (halv–hel)",
  majorPentatonic: "Durpentatonisk",
  minorPentatonic: "Mollpentatonisk",
  minorBlues: "Mollblues",
  majorBlues: "Durblues",
  dorianFlat2: "Dorisk ♭2",
  lydianAugmented: "Lydisk överstigande",
  mixolydianFlat6: "Mixolydisk ♭6",
  locrianNatural2: "Lokrisk ♮2",
  phrygianDominant: "Frygisk dominant",
  hungarianMinor: "Ungersk moll",
  doubleHarmonic: "Dubbelharmonisk dur",
  bebopDominant: "Bebop dominant",
  hirajoshi: "Hirajoshi",
  inSen: "In-sen",
};

/** The other names, for the scales that have one in English. */
const SCALE_ALIASES: Partial<Record<ScaleId, string>> = {
  major: "Jonisk",
  naturalMinor: "Eolisk",
  dorianFlat2: "Frygisk ♮6",
  mixolydianFlat6: "Eolisk dominant",
  locrianNatural2: "Halvförminskad",
  doubleHarmonic: "Bysantinsk",
};

const SCALE_GROUPS: Record<ScaleGroupId, string> = {
  minor: "Dur och moll",
  modes: "Modus",
  melodicModes: "Modus av melodisk moll",
  harmonicModes: "Harmonisk moll med släktingar",
  jazz: "Bebop",
  symmetric: "Symmetriska",
  pentatonic: "Pentatonik och blues",
  world: "Japansk pentatonik",
};

/** By short name, as `Interval.short`. */
const INTERVALS: Readonly<Record<string, string>> = {
  P1: "Prim",
  m2: "Liten sekund",
  M2: "Stor sekund",
  m3: "Liten ters",
  M3: "Stor ters",
  d4: "Förminskad kvart",
  P4: "Ren kvart",
  A4: "Överstigande kvart",
  d5: "Förminskad kvint",
  P5: "Ren kvint",
  A5: "Överstigande kvint",
  m6: "Liten sext",
  M6: "Stor sext",
  A6: "Överstigande sext",
  d7: "Förminskad septima",
  m7: "Liten septima",
  M7: "Stor septima",
  m9: "Liten nona",
  M9: "Stor nona",
  A9: "Överstigande nona",
  P11: "Ren undecima",
  A11: "Överstigande undecima",
  m13: "Liten tredecima",
  M13: "Stor tredecima",
};

const ROLES: Record<ChordRole, string> = {
  root: "grundton",
  second: "sekund",
  third: "ters",
  fourth: "kvart",
  fifth: "kvint",
  sixth: "sext",
  seventh: "septima",
  ninth: "nona",
  eleventh: "undecima",
  thirteenth: "tredecima",
  bass: "bas",
};

const MODIFIERS: Record<ChordModifier, string> = {
  "7": "liten septima",
  maj7: "stor septima",
  dim7: "förminskad septima",
  "6": "sext",
  "9": "nona",
  "11": "undecima",
  "13": "tredecima",
  flat5: "sänkt kvint",
  flat9: "liten nona",
  sharp9: "överstigande nona",
  sharp11: "höjd undecima",
  flat13: "sänkt tredecima",
  add2: "tillagd sekund",
  add4: "tillagd kvart",
  add9: "tillagd nona",
  add11: "tillagd undecima",
};

const INSTRUMENTS: Record<StringInstrumentId, string> = {
  guitar: "Gitarr",
  ukulele: "Ukulele",
  bass: "Elbas",
  bass5: "5-strängad elbas",
  mandolin: "Mandolin",
  banjo: "Banjo",
  custom: "Egen",
};

/** By preset id, as `TUNING_PRESETS` lists them. */
const PRESETS: Readonly<Record<string, string>> = {
  guitar: "Gitarr, standard",
  guitarDropD: "Gitarr, drop D",
  guitarDadgad: "Gitarr, DADGAD",
  guitarHalfDown: "Gitarr, ett halvt steg ner",
  guitarDropC: "Gitarr, drop C",
  guitarOpenG: "Gitarr, öppen G",
  guitarOpenD: "Gitarr, öppen D",
  guitarOpenE: "Gitarr, öppen E",
  guitarBaritone: "Barytongitarr (B till B)",
  guitar7: "7-strängad gitarr",
  guitar8: "8-strängad gitarr",
  ukulele: "Ukulele, GCEA",
  ukuleleLowG: "Ukulele, låg G",
  ukuleleBaritone: "Barytonukulele, DGBE",
  bass: "Elbas, EADG",
  bassDropD: "Elbas, drop D",
  bass5: "5-strängad elbas, BEADG",
  bass6: "6-strängad elbas, BEADGC",
  mandolin: "Mandolin, GDAE",
  mandola: "Mandola, CGDA",
  banjo: "Banjo, öppen G (gDGBD)",
  banjoDoubleC: "Banjo, dubbel C (gCGCD)",
};

const PRESET_GROUPS: Record<PresetGroup, string> = {
  Guitar: "Gitarr",
  Ukulele: "Ukulele",
  Bass: "Elbas",
  Other: "Övrigt",
};

const FUNCTIONS: Record<HarmonicFunction, string> = {
  tonic: "Tonika",
  subdominant: "Subdominant",
  dominant: "Dominant",
};

/** By number: 0 is root position. */
const INVERSIONS: Readonly<Record<string, string>> = {
  0: "Grundläge",
  1: "1:a omvändningen",
  2: "2:a omvändningen",
  3: "3:e omvändningen",
};

const keyed = (prefix: string, table: Readonly<Record<string, string>>) =>
  Object.fromEntries(Object.entries(table).map(([id, name]) => [`${prefix}.${id}`, name]));

export const THEORY_SV: Readonly<Record<string, string>> = {
  ...keyed("chord", CHORDS),
  ...keyed("chordGroup", CHORD_GROUPS),
  ...keyed("scale", SCALES),
  ...keyed("scaleAlias", SCALE_ALIASES),
  ...keyed("scaleGroup", SCALE_GROUPS),
  ...keyed("interval", INTERVALS),
  ...keyed("role", ROLES),
  ...keyed("modifier", MODIFIERS),
  ...keyed("instrument", INSTRUMENTS),
  ...keyed("preset", PRESETS),
  ...keyed("presetGroup", PRESET_GROUPS),
  ...keyed("function", FUNCTIONS),
  ...keyed("inversion", INVERSIONS),
  "label.root": "Grundton",
  "label.tonic": "Grundton",
  "format.scale": "{tonic} {scale}",
  "format.and": "och",
  "format.with": "med",
};
