import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  NOTE_NAMINGS,
  type NoteNaming,
  setNoteNaming,
  ALL_SPELLING_GROUPS,
  type BuilderChord,
  DEFAULT_LISTENING_LEVEL,
  type ListeningLevelId,
  CHORD_BASES,
  CHORD_MODIFIERS,
  CHORD_QUALITIES,
  type ChordBase,
  type ChordModifier,
  type ChordQualityId,
  type ChordSpec,
  type Key,
  type KeyMode,
  type Letter,
  LETTERS,
  type Note,
  PROGRESSIONS,
  type ProgressionId,
  type ProgressionTag,
  SCALES,
  type ScaleId,
  type SpellingGroupId,
  type SpellingOrder,
  isSpellingOrder,
  type TriadMode,
  STRING_INSTRUMENT_IDS,
  type StringInstrumentId,
  type Tonality,
  type TonalityId,
  TUNING_IDS,
  type TuningId,
  FRET_WINDOW_STARTS,
  type FretPick,
  circlePosition,
  fitBuilderChords,
  formatBuilderChords,
  formatKeys,
  formatPicks,
  formatTune,
  identifyQuality,
  isListeningLevel,
  isProgressionId,
  isReadableTonic,
  isSpellingGroup,
  isPentatonicTonality,
  isTonalityId,
  isNegativeAxis,
  type NegativeAxis,
  key,
  keyEquals,
  keysAt,
  normalizeSpec,
  note,
  parseBuilderChords,
  MAX_CHAIN,
  TRANSFORMATIONS,
  type Transformation,
  parseKeys,
  parseProgressionTags,
  parsePicks,
  parseTune,
  sortProgressionTags,
  specOf,
  tonality,
  tuningFor,
} from "./theory";
import { DEFAULT_NECK, type GuitarOptions, type NeckSetup, rememberNeck, storedNeck } from "./neck";
import { DEFAULT_TONE_DISPLAY, type ToneDisplay, isToneDisplay } from "./toneLabels";
import { readSetting, writeSetting } from "./storage";
import { DEFAULT_LANGUAGE, type Language, isLanguage, setLanguage } from "./i18n";

export type { GuitarOptions } from "./neck";

/**
 * What the app shows, kept in the URL hash so a link opens the same view:
 *
 *   #/Db/major?on=piano&inv=1      chord (D♭ major, first inversion on the piano)
 *   #/C/minor?with=7,9&on=piano    chord built from a base chord and qualities (Cm9)
 *   #/Cs/minor?with=7&on=guitar    C♯ minor seventh on the guitar
 *   #/A/scale/naturalMinor?on=piano  scale
 *   #/C/scale/lydian?on=piano&over=C-major&overw=7  the scale with the tones of C7 marked
 *   #/C/major?on=piano&vs=A-minor  C major compared with A minor (`vs=Root-base`, qualities in `vsw`)
 *   #/C/major?on=piano&vsscale=A-dorian  C major held against the A dorian scale
 *   #/C/major?on=piano&show=intervals  chord with intervals (R 3 5) on the keys; also names, steps, none
 *   #/C/major?on=piano&oct=3       the chord from C3, below middle C, on the piano and the staff
 *   #/circle/Bb/major              circle of fifths with B♭ major selected
 *   #/circle/A/minor?camelot=1     the same with the Camelot wheel (8A) shown
 *   #/circle/C/major?topic=mirror&axis=tonic  negative harmony, mirrored at the tonic
 *   #/progression/Ab/pop           the I–V–vi–IV progression in A♭ major
 *   #/progression/C/pop?tags=jazz,sad&in=dorian  the same, with the finder's keywords and tonality
 *   #/progression/C/pop?lt=half    with the half-diminished (ø7) secondary leading-tone chords
 *   #/build/C/major?c=1,5,6s,4     a progression built from the key's chords (`s` = seventh chord)
 *   #/build/D/dorian?c=1,4         the same from any tonality (`minor` is natural minor)
 *   #/build/C/major?c=1,b6,v5/2    with a chord borrowed from the parallel key (`b`) and a
 *                                  secondary dominant (`v5/2` = V7/ii)
 *   #/identify?keys=60,64,67       "What chord is this?" with keys pressed on the piano (MIDI numbers)
 *   #/identify?on=guitar&frets=6.0,5.2,4.2,3.0&from=13  the same on a guitar neck: pressed `string.fret`
 *                                  places, and the first fret shown (13 = frets 13–24)
 *   #/tonnetz/C/major              the Tonnetz with the C major triad selected
 *   #/tonnetz/C/major?chain=PLPLPL&key=G-major  the same with a chain of moves and G major marked
 *   #/settings                     the instrument settings (strings, tuning, presets)
 *   #/scale-finder?notes=0,4,7     the scales that hold these pitch classes (0 = C … 11 = B)
 *   #/scale-finder?notes=0,4,7&tonic=4  the same, with E as the tonic
 *   #/C/major?on=custom&tune=D4,A3,F3,C3,G2,C2  a neck of any strings: open strings from string 1,
 *                                  letter, `s`/`b`, octave
 *
 * The settings in these links (`on`, `tuning`, `tune`, `hand`, `show` and `names`) are only
 * written into links to share (`shareUrl`) and into saved choices. The address bar never has
 * them (`formatLocation`): they are remembered in the browser and filled in from there. A link
 * that has them is taken as a choice of those settings, and they are then dropped from the
 * address bar. "What chord is this?" on the remembered neck is `#/identify?neck=1` there.
 *
 * The chord is a base chord (`major`, `minor`, `diminished`, `augmented`, `sus2`,
 * `sus4` or `power`) and the qualities in `with`. Qualities that do not fit the
 * base chord are dropped, as in the chord builder. Links from before the builder
 * (`#/C/dominant7Sharp9`) name the whole chord and still open it.
 *
 * Notes are a letter plus `s` (sharp) or `b` (flat). `#` is read as a sharp too.
 */

/**
 * The piano, or a fretted instrument: `on=guitar`, `on=ukulele`, `on=bass`, `on=bass5`,
 * `on=mandolin`, `on=banjo`, or `on=custom` with the strings in `tune`.
 */
export type Instrument = "piano" | StringInstrumentId;

/**
 * What the keys and frets say. Left out of old links, which then follow the
 * choice remembered last; a link that names it (`show=intervals`) overrides that.
 */
export interface DisplayOptions {
  readonly show?: ToneDisplay;
  /**
   * The octave the piano and the staff start the chord or scale in: 3 starts C major on C3, below
   * middle C. Left out for the usual 4.
   */
  readonly octave?: Octave;
}

/** The octaves a chord or scale can start in on the piano; 4 starts at middle C. */
export const OCTAVES = [2, 3, 4, 5] as const;

export type Octave = (typeof OCTAVES)[number];

const isOctave = (value: number): value is Octave => (OCTAVES as readonly number[]).includes(value);

/** The second chord of a comparison (the first is the route's own chord). */
export interface ChordVs {
  readonly root: Note;
  /** Always normalized. */
  readonly spec: ChordSpec;
}

/** A scale the chord is held against: which of the chord's tones it has. */
export interface ChordVsScale {
  readonly tonic: Note;
  readonly scaleId: ScaleId;
}

export interface ChordRoute extends GuitarOptions, DisplayOptions {
  readonly page: "chord";
  readonly root: Note;
  /** Always normalized: every quality fits the base chord. */
  readonly spec: ChordSpec;
  readonly inversion: number;
  readonly instrument: Instrument;
  /** A second chord to compare with. Left out when nothing is compared. */
  readonly vs?: ChordVs;
  /** A scale to hold the chord against. Left out when there is none. */
  readonly vsScale?: ChordVsScale;
}

export interface ScaleRoute extends GuitarOptions, DisplayOptions {
  readonly page: "scale";
  readonly root: Note;
  readonly scaleId: ScaleId;
  readonly instrument: Instrument;
  /** A chord whose tones are marked among the scale's. Left out when none is. */
  readonly over?: ChordVs;
}

export type LookupRoute = ChordRoute | ScaleRoute;

/** What the key panel under the circle shows, one at a time. */
export const KEY_TOPICS = ["chords", "nearby", "dominants", "borrowed", "mirror"] as const;

export type KeyTopic = (typeof KEY_TOPICS)[number];

const isKeyTopic = (value: unknown): value is KeyTopic =>
  (KEY_TOPICS as readonly unknown[]).includes(value);

export interface CircleRoute {
  readonly page: "circle";
  readonly key: Key;
  /** The circle numbered as the Camelot wheel. */
  readonly camelot?: true;
  /** The key panel's topic; the key's chords when left out. */
  readonly topic?: Exclude<KeyTopic, "chords">;
  /** The negative-harmony axis, when it is not the one between tonic and fifth. */
  readonly axis?: Exclude<NegativeAxis, "fifth">;
}

/**
 * A common chord progression put in a key; the key's mode comes from the progression. `tags` and
 * `only` are what "Find a progression" filters the list by: keywords (in the order of
 * `PROGRESSION_TAGS`, left out when none) and a tonality.
 */
export interface ProgressionRoute {
  readonly page: "progression";
  readonly tonic: Note;
  readonly id: ProgressionId;
  readonly tags?: readonly ProgressionTag[];
  readonly only?: TonalityId;
  /** The secondary leading-tone chords are shown half-diminished (ø7) before major chords. */
  readonly leading?: "halfDiminished";
  /** The progression mirrored (negative harmony) around this axis, shown under it. */
  readonly mirror?: NegativeAxis;
}

/**
 * A progression built chord by chord from a tonality's own chords. `steps` is empty for a new one
 * (and for a link whose chords make no sense).
 */
export interface BuildRoute {
  readonly page: "build";
  readonly tonality: Tonality;
  readonly steps: readonly BuilderChord[];
}

/**
 * "What chord is this?". `instrument` is a string instrument when the neck is shown (the piano
 * when absent), `frets` the places pressed on it and `from` the first fret shown (1 when absent).
 * On the piano, `keys` are the pressed keys as MIDI numbers, lowest first.
 */
export interface IdentifyRoute extends Omit<GuitarOptions, "left"> {
  readonly page: "identify";
  readonly keys?: readonly number[];
  readonly instrument?: StringInstrumentId;
  readonly frets?: readonly FretPick[];
  readonly from?: number;
}

/**
 * Practice: the key-signature quiz, the spelling drill (`mode: "spelling"`) or the listening
 * drill (`mode: "listening"`). A drill's `seed` repeats a set of questions. The key-signature
 * quiz can be limited to major or minor `keys` and to signatures of `upTo` accidentals or fewer
 * (no limit when absent). The spelling drill's `groups` limit its questions (all of them when
 * absent); the listening drill has a `level` (triads when absent) and can turn chords over
 * (`inversions`). The spelling drill can ask for the notes in `order` (any order when absent).
 * `missed` practises only what was answered wrong before, in the key-signature quiz and the
 * spelling drill.
 */
export interface QuizRoute {
  readonly page: "quiz";
  readonly mode?: "spelling" | "listening";
  readonly seed?: number;
  readonly keys?: KeyMode;
  readonly upTo?: number;
  readonly groups?: readonly SpellingGroupId[];
  readonly level?: ListeningLevelId;
  readonly inversions?: true;
  readonly order?: Exclude<SpellingOrder, "any">;
  readonly missed?: true;
}

/**
 * Find scales from notes: `notes` are pitch classes (0 = C), in the order they were picked.
 * `tonic` is the one chosen as the tonic, always one of `notes`; the first note when left out.
 */
export interface ScaleFinderRoute {
  readonly page: "scaleFinder";
  readonly notes: readonly number[];
  readonly tonic?: number;
}

/** The settings page. What it sets is remembered in the browser, not kept in the link. */
export interface SettingsRoute {
  readonly page: "settings";
}

/** The Tonnetz with one triad selected. */
export interface TonnetzRoute {
  readonly page: "tonnetz";
  readonly root: Note;
  readonly mode: TriadMode;
  /** A chain of transformations that starts on the selected triad. */
  readonly chain?: readonly Transformation[];
  /** A key whose triads are marked as an area. */
  readonly area?: Key;
}

export type Route =
  | LookupRoute
  | CircleRoute
  | ProgressionRoute
  | BuildRoute
  | IdentifyRoute
  | QuizRoute
  | TonnetzRoute
  | SettingsRoute
  | ScaleFinderRoute;

const MAX_INVERSION = 3;
const STORAGE_KEY = "mtheorizer.instrument";
const SHOW_STORAGE_KEY = "mtheorizer.show";

// --- Remembered instrument --------------------------------------------------

const isInstrument = (value: unknown): value is Instrument =>
  value === "piano" || (STRING_INSTRUMENT_IDS as readonly unknown[]).includes(value);

/** The instrument used last time, for links that do not say. */
export function storedInstrument(): Instrument {
  const value = readSetting(STORAGE_KEY);
  if (!isInstrument(value) || value === "piano") return "piano";
  // A neck is the one set up now, which the settings page may have changed since.
  return storedNeck().instrument;
}

function rememberInstrument(instrument: Instrument) {
  writeSetting(STORAGE_KEY, instrument);
}

/** The tone display used last time, for links that do not say. */
export function storedToneDisplay(): ToneDisplay {
  const value = readSetting(SHOW_STORAGE_KEY);
  return isToneDisplay(value) ? value : DEFAULT_TONE_DISPLAY;
}

function rememberToneDisplay(show: ToneDisplay) {
  writeSetting(SHOW_STORAGE_KEY, show);
}

/** The display option of `route`, for carrying it over to another route. */
export function displayOptions(route: LookupRoute): DisplayOptions {
  return {
    ...(route.show ? { show: route.show } : {}),
    ...(route.octave !== undefined && route.octave !== 4 ? { octave: route.octave } : {}),
  };
}

/** The guitar options of `route`, for carrying them over to another route. */
export function guitarOptions(route: LookupRoute): GuitarOptions {
  return {
    ...(route.tuning && route.tuning !== "standard" ? { tuning: route.tuning } : {}),
    ...(route.instrument === "custom" && route.strings ? { strings: route.strings } : {}),
    ...(route.left ? { left: true } : {}),
  };
}

/** `route` on the neck as `setup` says, or on the piano as it was. */
export function withNeck<R extends LookupRoute>(route: R, setup: NeckSetup): R {
  const next: Record<string, unknown> = { ...route };
  delete next.tuning;
  delete next.strings;
  delete next.left;
  return { ...next, ...setup } as unknown as R;
}

/** The neck of `route`, to remember it for the next link that does not say. */
export function neckOf(route: LookupRoute): NeckSetup | undefined {
  return route.instrument === "piano"
    ? undefined
    : { instrument: route.instrument, ...guitarOptions(route) };
}

// --- Defaults ---------------------------------------------------------------

/** The remembered neck options (tuning, hand) when `instrument` is the remembered neck. */
function storedOptions(instrument: Instrument): GuitarOptions {
  if (instrument === "piano") return {};
  const { instrument: remembered, ...options } = storedNeck();
  return remembered === instrument ? options : {};
}

/** The instrument, and for a neck its tuning and hand, a chord or scale opens on when the link says nothing. */
export function storedLookupSetup(): { instrument: Instrument } & GuitarOptions {
  const instrument = storedInstrument();
  return { instrument, ...storedOptions(instrument) };
}

/** `route` on the instrument and neck remembered now, whatever it was shown on before. */
export function withStoredSetup<R extends LookupRoute>(route: R): R {
  const next: Record<string, unknown> = { ...route };
  delete next.tuning;
  delete next.strings;
  delete next.left;
  return { ...next, ...storedLookupSetup() } as unknown as R;
}

/** What a link that leaves out the settings is shown with: the instrument and the neck. */
export interface LinkDefaults {
  readonly instrument: Instrument;
  readonly neck: NeckSetup;
}

/** The settings remembered in the browser, for reading a link from the address bar. */
export const storedDefaults = (): LinkDefaults => ({
  instrument: storedInstrument(),
  neck: storedNeck(),
});

function linkDefaults(fallback: Instrument | LinkDefaults): LinkDefaults {
  if (typeof fallback !== "string") return fallback;
  return {
    instrument: fallback,
    neck: fallback === "piano" ? DEFAULT_NECK : { instrument: fallback },
  };
}

/** The tuning and hand of the default neck, when `instrument` is that neck. */
function defaultNeckOptions(defaults: LinkDefaults, instrument: Instrument): GuitarOptions {
  if (instrument === "piano" || defaults.neck.instrument !== instrument) return {};
  const { tuning, strings, left } = defaults.neck;
  return {
    ...(tuning ? { tuning } : {}),
    ...(strings ? { strings } : {}),
    ...(left ? { left } : {}),
  };
}

export const defaultChordRoute = (instrument: Instrument = "piano"): ChordRoute => ({
  page: "chord",
  root: note("C"),
  spec: specOf("major"),
  inversion: 0,
  instrument,
  ...storedOptions(instrument),
});

export const defaultSettingsRoute = (): SettingsRoute => ({ page: "settings" });

export const defaultIdentifyRoute = (): IdentifyRoute => ({ page: "identify" });

export const defaultQuizRoute = (): QuizRoute => ({ page: "quiz" });

export const defaultTonnetzRoute = (): TonnetzRoute => ({
  page: "tonnetz",
  root: note("C"),
  mode: "major",
});

export const defaultCircleRoute = (): CircleRoute => ({
  page: "circle",
  key: key(note("C"), "major"),
});

export const defaultProgressionRoute = (): ProgressionRoute => ({
  page: "progression",
  tonic: note("C"),
  id: "pop",
});

export const defaultBuildRoute = (): BuildRoute => ({
  page: "build",
  tonality: tonality(note("C"), "major"),
  steps: [],
});

// --- Format -----------------------------------------------------------------

export function formatRouteNote(n: Note): string {
  const accidental = n.accidental >= 0 ? "s".repeat(n.accidental) : "b".repeat(-n.accidental);
  return `${n.letter}${accidental}`;
}

/** `&tuning=dropD`, `&tune=D4,A3,…` and `&hand=left`, for the options that are not the default. */
function formatNeckOptions(instrument: Instrument, options: GuitarOptions): string {
  const { tuning, strings, left } = options;
  const tuned = instrument === "guitar" && tuning ? `&tuning=${tuning}` : "";
  const custom = instrument === "custom" && strings ? `&tune=${formatTune(strings)}` : "";
  return `${tuned}${custom}${left ? "&hand=left" : ""}`;
}

function formatGuitarOptions(route: LookupRoute): string {
  const show = `${route.show ? `&show=${route.show}` : ""}${route.octave !== undefined && route.octave !== 4 ? `&oct=${route.octave}` : ""}`;
  if (route.instrument === "piano") return show;
  return `${formatNeckOptions(route.instrument, guitarOptions(route))}${show}`;
}

/** `minor?with=7,9` style: the base chord, then the qualities. */
function formatChordSpec(spec: ChordSpec): { path: string; params: string } {
  const { base, qualities } = normalizeSpec(spec);
  return { path: base, params: qualities.length > 0 ? `with=${qualities.join(",")}&` : "" };
}

/**
 * The link as it was written before the chord builder, which named the whole
 * chord (`dominant7`). Only chords that have such a name can be written this way.
 */
/** `&vs=Eb-minor&vsw=7`: another chord (`vs` compared with, `over` marked in a scale), or nothing. */
function formatVs(vs: ChordVs | undefined, param: "vs" | "over" = "vs"): string {
  if (!vs) return "";
  const { base, qualities } = normalizeSpec(vs.spec);
  return `&${param}=${formatRouteNote(vs.root)}-${base}${qualities.length > 0 ? `&${param}w=${qualities.join(",")}` : ""}`;
}

export function formatLegacyChordRoute(route: ChordRoute): string | undefined {
  const quality: ChordQualityId | undefined = identifyQuality(route.spec);
  if (quality === undefined) return undefined;
  const inversion =
    route.inversion > 0 && route.instrument === "piano" ? `&inv=${route.inversion}` : "";
  return `#/${formatRouteNote(route.root)}/${quality}?on=${route.instrument}${inversion}${formatGuitarOptions(route)}`;
}

export function formatRoute(route: Route): string {
  switch (route.page) {
    case "chord": {
      const inversion =
        route.inversion > 0 && route.instrument === "piano" ? `&inv=${route.inversion}` : "";
      const { path, params } = formatChordSpec(route.spec);
      return `#/${formatRouteNote(route.root)}/${path}?${params}on=${route.instrument}${inversion}${formatVs(route.vs)}${route.vsScale ? `&vsscale=${formatRouteNote(route.vsScale.tonic)}-${route.vsScale.scaleId}` : ""}${formatGuitarOptions(route)}`;
    }
    case "scale":
      return `#/${formatRouteNote(route.root)}/scale/${route.scaleId}?on=${route.instrument}${formatVs(route.over, "over")}${formatGuitarOptions(route)}`;
    case "circle": {
      const options = [
        ...(route.camelot ? ["camelot=1"] : []),
        ...(route.topic ? [`topic=${route.topic}`] : []),
        ...(route.axis ? [`axis=${route.axis}`] : []),
      ];
      return `#/circle/${formatRouteNote(route.key.tonic)}/${route.key.mode}${options.length > 0 ? `?${options.join("&")}` : ""}`;
    }
    case "progression": {
      const filter: string[] = [];
      const tags = sortProgressionTags(route.tags ?? []);
      if (tags.length > 0) filter.push(`tags=${tags.join(",")}`);
      if (route.only) filter.push(`in=${route.only}`);
      if (route.leading) filter.push("lt=half");
      if (route.mirror) filter.push(`mirror=${route.mirror}`);
      return `#/progression/${formatRouteNote(route.tonic)}/${route.id}${filter.length > 0 ? `?${filter.join("&")}` : ""}`;
    }
    case "build": {
      const chords = formatBuilderChords(route.steps);
      const { tonic, scale } = route.tonality;
      return `#/build/${formatRouteNote(tonic)}/${scale === "naturalMinor" ? "minor" : scale}${chords ? `?c=${chords}` : ""}`;
    }
    case "identify":
      return formatIdentify(route);
    case "quiz":
      return formatQuiz(route);
    case "tonnetz":
      return formatTonnetz(route);
    case "settings":
      return "#/settings";
    case "scaleFinder":
      return route.notes.length > 0
        ? `#/scale-finder?notes=${route.notes.join(",")}${route.tonic !== undefined ? `&tonic=${route.tonic}` : ""}`
        : "#/scale-finder";
  }
}

function formatIdentify(route: IdentifyRoute): string {
  if (!route.instrument) {
    const keys = formatKeys(route.keys ?? []);
    return keys ? `#/identify?keys=${keys}` : "#/identify";
  }
  const parts = [`on=${route.instrument}`];
  const neck = formatNeckOptions(route.instrument, route);
  if (neck) parts.push(neck.slice(1));
  if (route.frets && route.frets.length > 0) parts.push(`frets=${formatPicks(route.frets)}`);
  if (route.from !== undefined && route.from !== 1) parts.push(`from=${route.from}`);
  return `#/identify?${parts.join("&")}`;
}

/** Pitch classes from link text, each once, in order; anything else is dropped. */
function parseNotes(text: string | null): number[] {
  const notes: number[] = [];
  for (const part of (text ?? "").split(",")) {
    if (!/^\d{1,2}$/.test(part)) continue;
    const pc = Number(part);
    if (pc < 12 && !notes.includes(pc)) notes.push(pc);
  }
  return notes;
}

function formatTonnetz({ root, mode, chain, area }: TonnetzRoute): string {
  const options = [
    ...(chain && chain.length > 0 ? [`chain=${chain.join("")}`] : []),
    ...(area ? [`key=${formatRouteNote(area.tonic)}-${area.mode}`] : []),
  ];
  const query = options.length > 0 ? `?${options.join("&")}` : "";
  return `#/tonnetz/${formatRouteNote(root)}/${mode}${query}`;
}

/** The chain and key area of a Tonnetz link. What cannot be read is left out. */
function parseTonnetzOptions(query: URLSearchParams): Pick<TonnetzRoute, "chain" | "area"> {
  const chain = [...(query.get("chain") ?? "")] as Transformation[];
  const valid =
    chain.length > 0 &&
    chain.length <= MAX_CHAIN &&
    chain.every((step) => TRANSFORMATIONS.includes(step));
  const [tonic, mode] = (query.get("key") ?? "").split("-");
  const area = parseCircleKey(tonic, mode);
  return { ...(valid ? { chain } : {}), ...(area ? { area } : {}) };
}

function parseNeckOptions(instrument: Instrument, query: URLSearchParams): GuitarOptions {
  const tuningParam = query.get("tuning");
  const strings = instrument === "custom" ? parseTune(query.get("tune")) : undefined;
  return {
    ...(instrument === "guitar" &&
    tuningParam !== null &&
    tuningParam !== "standard" &&
    (TUNING_IDS as string[]).includes(tuningParam)
      ? { tuning: tuningParam as TuningId }
      : {}),
    ...(strings ? { strings } : {}),
    ...(instrument !== "piano" && query.get("hand") === "left" ? { left: true } : {}),
  };
}

function parseIdentify(query: URLSearchParams, defaults: LinkDefaults): IdentifyRoute {
  const on = query.get("on");
  const named = (STRING_INSTRUMENT_IDS as readonly unknown[]).includes(on)
    ? (on as StringInstrumentId)
    : undefined;
  // `neck=1`: the neck as set up in the settings, as the address bar has it.
  const instrument = named ?? (query.get("neck") === "1" ? defaults.neck.instrument : undefined);
  if (!instrument) {
    const keys = parseKeys(query.get("keys"));
    return keys.length > 0 ? { page: "identify", keys } : { page: "identify" };
  }
  const options = named
    ? parseNeckOptions(instrument, query)
    : defaultNeckOptions(defaults, instrument);
  const frets = parsePicks(
    query.get("frets"),
    tuningFor(instrument, options.tuning, options.strings).strings.length,
  );
  const from = Number(query.get("from"));
  return {
    page: "identify",
    instrument,
    ...(options.tuning ? { tuning: options.tuning } : {}),
    ...(options.strings ? { strings: options.strings } : {}),
    ...(frets.length > 0 ? { frets } : {}),
    ...(FRET_WINDOW_STARTS.includes(from) && from !== 1 ? { from } : {}),
  };
}

/**
 * `#/quiz`, `#/quiz/spelling?seed=7&groups=triads,scales&order=root&missed=1` or
 * `#/quiz/listening?seed=7&level=sevenths&inversions=1`.
 */
function formatQuiz(route: QuizRoute): string {
  if (route.mode === "listening") {
    const listening: string[] = [];
    if (route.seed !== undefined) listening.push(`seed=${route.seed}`);
    if (route.level && route.level !== DEFAULT_LISTENING_LEVEL) {
      listening.push(`level=${route.level}`);
    }
    if (route.inversions) listening.push("inversions=1");
    return `#/quiz/listening${listening.length > 0 ? `?${listening.join("&")}` : ""}`;
  }
  if (route.mode !== "spelling") {
    const signatures: string[] = [];
    if (route.seed !== undefined) signatures.push(`seed=${route.seed}`);
    if (route.keys) signatures.push(`keys=${route.keys}`);
    if (route.upTo !== undefined) signatures.push(`upto=${route.upTo}`);
    if (route.missed) signatures.push("missed=1");
    return `#/quiz${signatures.length > 0 ? `?${signatures.join("&")}` : ""}`;
  }
  const params: string[] = [];
  if (route.seed !== undefined) params.push(`seed=${route.seed}`);
  if (route.groups) params.push(`groups=${route.groups.join(",")}`);
  if (route.order) params.push(`order=${route.order}`);
  if (route.missed) params.push("missed=1");
  return `#/quiz/spelling${params.length > 0 ? `?${params.join("&")}` : ""}`;
}

// --- Parse ------------------------------------------------------------------

const has = (record: object, id: string) => Object.prototype.hasOwnProperty.call(record, id);

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function parseRouteNote(text: string | undefined): Note | undefined {
  const match = /^([A-G])(s|#|b)?$/.exec(text ?? "");
  if (!match) return undefined;
  const letter = match[1] as Letter;
  if (!LETTERS.includes(letter)) return undefined;
  return note(letter, match[2] === undefined ? 0 : match[2] === "b" ? -1 : 1);
}

function parseCircleKey(
  tonicText: string | undefined,
  modeText: string | undefined,
): Key | undefined {
  const tonic = parseRouteNote(tonicText);
  if (!tonic || (modeText !== "major" && modeText !== "minor")) return undefined;
  const mode: KeyMode = modeText;
  const candidate = key(tonic, mode);
  // Only the spellings the circle offers (not D♯ major, say).
  return keysAt(circlePosition(candidate), mode).some((k) => keyEquals(k, candidate))
    ? candidate
    : undefined;
}

/** A tonic and tonality from a link, when the spelling reads well (not D♯ major, say). */
function parseTonality(
  tonicText: string | undefined,
  scaleText: string | undefined,
): Tonality | undefined {
  const tonic = parseRouteNote(tonicText);
  if (!tonic || scaleText === undefined || !isTonalityId(scaleText)) return undefined;
  return isReadableTonic(tonic, scaleText) ? tonality(tonic, scaleText) : undefined;
}

const isBase = (text: string): text is ChordBase =>
  (CHORD_BASES as readonly string[]).includes(text);
const isModifier = (text: string): text is ChordModifier =>
  (CHORD_MODIFIERS as readonly string[]).includes(text);

/** The chord of a link's path part and `with` list, or undefined when the path names no chord. */
function parseChordSpec(part: string | undefined, withParam: string | null): ChordSpec | undefined {
  if (part === undefined) return undefined;
  let spec: ChordSpec;
  if (isBase(part)) spec = { base: part, qualities: [] };
  else if (has(CHORD_QUALITIES, part)) spec = specOf(part as ChordQualityId);
  else return undefined;
  const extra = (withParam ?? "").split(",").filter(isModifier);
  return normalizeSpec({ base: spec.base, qualities: [...spec.qualities, ...extra] });
}

/** The chord of `vs=Eb-minor` (and `vsw`), or undefined when the link names none. */
function parseVs(text: string | null, withParam: string | null): ChordVs | undefined {
  if (text === null) return undefined;
  const at = text.indexOf("-");
  if (at === -1) return undefined;
  const root = parseRouteNote(text.slice(0, at));
  const spec = parseChordSpec(text.slice(at + 1), withParam);
  return root && spec ? { root, spec } : undefined;
}

/** The scale of `vsscale=Eb-dorian`, or undefined when the link names none. */
function parseVsScale(text: string | null): ChordVsScale | undefined {
  if (text === null) return undefined;
  const at = text.indexOf("-");
  if (at === -1) return undefined;
  const tonic = parseRouteNote(text.slice(0, at));
  const scaleId = text.slice(at + 1);
  return tonic && has(SCALES, scaleId) ? { tonic, scaleId: scaleId as ScaleId } : undefined;
}

const MAX_SEED = 0xffffffff;

/** The drill's groups in their usual order, or undefined when the link names none, or all. */
function parseQuizGroups(text: string | null): readonly SpellingGroupId[] | undefined {
  const named = (text ?? "").split(",").filter(isSpellingGroup);
  const groups = ALL_SPELLING_GROUPS.filter((id) => named.includes(id));
  return groups.length === 0 || groups.length === ALL_SPELLING_GROUPS.length ? undefined : groups;
}

/** The most accidentals a link can limit the key-signature quiz to; seven is no limit at all. */
const MAX_UP_TO = 6;

function parseQuiz(mode: string | undefined, query: URLSearchParams): QuizRoute {
  if (mode !== undefined && mode !== "spelling" && mode !== "listening") return { page: "quiz" };
  const seedText = query.get("seed");
  const seed = seedText !== null && /^\d+$/.test(seedText) ? Number(seedText) : undefined;
  if (mode === undefined) {
    const keys = query.get("keys");
    const upToText = query.get("upto");
    const upTo = upToText !== null && /^\d$/.test(upToText) ? Number(upToText) : undefined;
    return {
      page: "quiz",
      ...(seed !== undefined && seed <= MAX_SEED ? { seed } : {}),
      ...(keys === "major" || keys === "minor" ? { keys } : {}),
      ...(upTo !== undefined && upTo <= MAX_UP_TO ? { upTo } : {}),
      ...(query.get("missed") === "1" ? { missed: true as const } : {}),
    };
  }
  if (mode === "listening") {
    const levelText = query.get("level") ?? "";
    const level =
      isListeningLevel(levelText) && levelText !== DEFAULT_LISTENING_LEVEL ? levelText : undefined;
    return {
      page: "quiz",
      mode: "listening",
      ...(seed !== undefined && seed <= MAX_SEED ? { seed } : {}),
      ...(level ? { level } : {}),
      ...(query.get("inversions") === "1" ? { inversions: true as const } : {}),
    };
  }
  const groups = parseQuizGroups(query.get("groups"));
  const order = query.get("order") ?? "";
  return {
    page: "quiz",
    mode: "spelling",
    ...(seed !== undefined && seed <= MAX_SEED ? { seed } : {}),
    ...(groups ? { groups } : {}),
    ...(isSpellingOrder(order) && order !== "any" ? { order } : {}),
    ...(query.get("missed") === "1" ? { missed: true as const } : {}),
  };
}

/**
 * The view a hash stands for. A link that makes no sense falls back to C major
 * (or to C major on the circle, for a broken circle link). `fallback` is the instrument,
 * or the instrument and neck, used when the link does not name one.
 */
export function parseRoute(hash: string, fallback: Instrument | LinkDefaults = "piano"): Route {
  return parseLink(hash, linkDefaults(fallback), false) as Route;
}

/** Like `parseRoute`, but undefined for a link that names no chord, scale or key. */
export function parseRouteStrict(
  hash: string,
  fallback: Instrument | LinkDefaults = "piano",
): Route | undefined {
  return parseLink(hash, linkDefaults(fallback), true);
}

function parseLink(hash: string, defaults: LinkDefaults, strict: boolean): Route | undefined {
  const trimmed = hash.replace(/^#\/?/, "");
  const queryAt = trimmed.indexOf("?");
  const path = queryAt === -1 ? trimmed : trimmed.slice(0, queryAt);
  const query = new URLSearchParams(queryAt === -1 ? "" : trimmed.slice(queryAt + 1));
  const parts = path.split("/").filter(Boolean).map(safeDecode);

  if (parts[0] === "settings") return { page: "settings" };
  if (parts[0] === "scale-finder") {
    const notes = parseNotes(query.get("notes"));
    const [tonic] = parseNotes(query.get("tonic"));
    return {
      page: "scaleFinder",
      notes,
      ...(tonic !== undefined && notes.includes(tonic) ? { tonic } : {}),
    };
  }
  if (parts[0] === "identify") return parseIdentify(query, defaults);
  if (parts[0] === "quiz") return parseQuiz(parts[1], query);

  if (parts[0] === "tonnetz") {
    const tonic = parseRouteNote(parts[1]);
    const mode = parts[2];
    if (tonic && (mode === "major" || mode === "minor")) {
      return { page: "tonnetz", root: tonic, mode, ...parseTonnetzOptions(query) };
    }
    return strict ? undefined : defaultTonnetzRoute();
  }

  if (parts[0] === "circle") {
    const k = parseCircleKey(parts[1], parts[2]);
    if (!k) return strict ? undefined : defaultCircleRoute();
    const topic = query.get("topic");
    const axis = query.get("axis");
    return {
      page: "circle",
      key: k,
      ...(query.get("camelot") === "1" ? { camelot: true as const } : {}),
      ...(isKeyTopic(topic) && topic !== "chords" ? { topic } : {}),
      ...(isNegativeAxis(axis) && axis !== "fifth" ? { axis } : {}),
    };
  }

  if (parts[0] === "progression") {
    const id = parts[2];
    if (id !== undefined && isProgressionId(id)) {
      const t = parseTonality(parts[1], PROGRESSIONS[id].tonality);
      if (t) {
        const tags = parseProgressionTags(query.get("tags"));
        const only = query.get("in");
        return {
          page: "progression",
          tonic: t.tonic,
          id,
          ...(tags.length > 0 ? { tags } : {}),
          ...(only !== null && isTonalityId(only) && !isPentatonicTonality(only) ? { only } : {}),
          ...(query.get("lt") === "half" ? { leading: "halfDiminished" as const } : {}),
          ...(isNegativeAxis(query.get("mirror"))
            ? { mirror: query.get("mirror") as NegativeAxis }
            : {}),
        };
      }
    }
    return strict ? undefined : defaultProgressionRoute();
  }

  if (parts[0] === "build") {
    const t = parseTonality(parts[1], parts[2] === "minor" ? "naturalMinor" : parts[2]);
    if (!t) return strict ? undefined : defaultBuildRoute();
    // A list that makes no sense gives an empty progression, not a different key, and a chord
    // the tonality lacks (a borrowed one in a mode) is left out.
    const steps = parseBuilderChords(query.get("c") ?? "");
    if (!steps && strict) return undefined;
    return { page: "build", tonality: t, steps: fitBuilderChords(t, steps ?? []) };
  }

  const onParam = query.get("on");
  const named = isInstrument(onParam);
  const instrument = named ? onParam : defaults.instrument;
  const options: GuitarOptions = {
    ...(named ? {} : defaultNeckOptions(defaults, instrument)),
    ...parseNeckOptions(instrument, query),
  };
  const showParam = query.get("show");
  const octave = Number(query.get("oct"));
  const display: DisplayOptions = {
    ...(isToneDisplay(showParam) ? { show: showParam } : {}),
    ...(isOctave(octave) && octave !== 4 ? { octave } : {}),
  };
  const fallback = strict ? undefined : defaultChordRoute(instrument);
  const root = parseRouteNote(parts[0]);
  if (!root) return fallback;

  if (parts[1] === "scale") {
    const scaleId = parts[2];
    if (scaleId === undefined || !has(SCALES, scaleId)) return fallback;
    const over = parseVs(query.get("over"), query.get("overw"));
    return {
      page: "scale",
      root,
      scaleId: scaleId as ScaleId,
      instrument,
      ...(over ? { over } : {}),
      ...options,
      ...display,
    };
  }

  const spec = parseChordSpec(parts[1], query.get("with"));
  if (!spec) return fallback;
  const inversion = Number(query.get("inv") ?? 0);
  const vs = parseVs(query.get("vs"), query.get("vsw"));
  const vsScale = parseVsScale(query.get("vsscale"));
  return {
    page: "chord",
    root,
    spec,
    inversion:
      Number.isInteger(inversion) && inversion >= 0 && inversion <= MAX_INVERSION ? inversion : 0,
    instrument,
    ...(vs ? { vs } : {}),
    ...(vsScale ? { vsScale } : {}),
    ...options,
    ...display,
  };
}

// --- Note names: a display choice for every page, remembered and in shared links ---

const NAMING_STORAGE_KEY = "mtheorizer.noteNames";
/** The value of `names=` in a link for each naming; English, the default, has none. */
const NAMING_PARAMS: Record<Exclude<NoteNaming, "english">, string> = {
  german: "h",
  solfege: "do",
};

/** The naming a link asks for with `names=h` or `names=do`, if it asks. */
export function namingOfHash(hash: string): NoteNaming | undefined {
  const queryAt = hash.indexOf("?");
  if (queryAt === -1) return undefined;
  const value = new URLSearchParams(hash.slice(queryAt + 1)).get("names");
  if (value === null) return undefined;
  const found = Object.entries(NAMING_PARAMS).find(([, param]) => param === value);
  return found ? (found[0] as NoteNaming) : "english";
}

/** `hash` with `names=` for `naming`, replacing any it had, and without one for English. */
export function withNaming(hash: string, naming: NoteNaming): string {
  const queryAt = hash.indexOf("?");
  const path = queryAt === -1 ? hash : hash.slice(0, queryAt);
  // Taken apart by hand: URLSearchParams would escape the commas and slashes other parameters use.
  const rest =
    queryAt === -1
      ? []
      : hash
          .slice(queryAt + 1)
          .split("&")
          .filter((p) => !p.startsWith("names="));
  if (naming !== "english") rest.push(`names=${NAMING_PARAMS[naming]}`);
  return rest.length > 0 ? `${path}?${rest.join("&")}` : path;
}

/** The naming chosen last time, for links that do not say. */
export function storedNaming(): NoteNaming {
  const value = readSetting(NAMING_STORAGE_KEY);
  return (NOTE_NAMINGS as readonly string[]).includes(value ?? "")
    ? (value as NoteNaming)
    : "english";
}

function rememberNaming(naming: NoteNaming) {
  writeSetting(NAMING_STORAGE_KEY, naming);
}

// --- Chord labels in progressions: chord names or Nashville numbers ---------

/** How the progression view and builder label chords next to the roman numerals. */
export const CHORD_LABELS = ["names", "nashville"] as const;
export type ChordLabels = (typeof CHORD_LABELS)[number];

const CHORD_LABELS_STORAGE_KEY = "mtheorizer.chordLabels";

/** The labels a link asks for: `nums=1` for Nashville numbers, `nums=0` for names. */
export function chordLabelsOfHash(hash: string): ChordLabels | undefined {
  const value = new URLSearchParams(splitHash(hash).params.join("&")).get("nums");
  if (value === null) return undefined;
  return value === "1" ? "nashville" : "names";
}

/** The labels chosen last time; chord names until Nashville numbers are chosen. */
export function storedChordLabels(): ChordLabels {
  return readSetting(CHORD_LABELS_STORAGE_KEY) === "nashville" ? "nashville" : "names";
}

/** How chords are labelled in progressions, as chosen last (here or by a shared link). */
export function useChordLabels(): ChordLabels {
  useSyncExternalStore(subscribe, snapshot);
  return storedChordLabels();
}

/** Choose how chords are labelled in progressions, from now on. */
export function chooseChordLabels(labels: ChordLabels) {
  writeSetting(CHORD_LABELS_STORAGE_KEY, labels);
  notify();
}

/** `hash` with `nums=1` when Nashville numbers are chosen on a progression page. */
function withChordLabels(hash: string, route: Route): string {
  if (storedChordLabels() !== "nashville") return hash;
  if (route.page !== "progression" && route.page !== "build") return hash;
  return `${hash}${hash.includes("?") ? "&" : "?"}nums=1`;
}

// --- Language: a setting like the note names, remembered and in shared links ---

const LANGUAGE_STORAGE_KEY = "mtheorizer.language";

/**
 * The language a link asks for with `lang=sv`, if it asks for one the app has. An unknown one is
 * ignored, so it does not replace the language chosen before.
 */
export function languageOfHash(hash: string): Language | undefined {
  const param = splitHash(hash).params.find((p) => p.startsWith("lang="));
  const value = param?.slice("lang=".length);
  return isLanguage(value) ? value : undefined;
}

/** `hash` with `lang=` for `language`, replacing any it had, and without one for English. */
export function withLanguage(hash: string, language: Language): string {
  const { path, params } = splitHash(hash);
  const rest = params.filter((p) => !p.startsWith("lang="));
  if (language !== DEFAULT_LANGUAGE) rest.push(`lang=${language}`);
  return rest.length > 0 ? `${path}?${rest.join("&")}` : path;
}

/** The language chosen last time, for links that do not say. */
export function storedLanguage(): Language {
  const value = readSetting(LANGUAGE_STORAGE_KEY);
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

function rememberLanguage(language: Language) {
  writeSetting(LANGUAGE_STORAGE_KEY, language);
}

// --- Settings in links: only in shared ones -------------------------------

/** The parameters that are settings, remembered in the browser rather than kept in the address bar. */
const SETTING_PARAMS = ["on", "tuning", "tune", "hand", "show", "names", "nums", "lang"] as const;

/** The parameters of `hash`, taken apart by hand so commas and slashes stay as they are. */
function splitHash(hash: string): { path: string; params: string[] } {
  const queryAt = hash.indexOf("?");
  if (queryAt === -1) return { path: hash, params: [] };
  return { path: hash.slice(0, queryAt), params: hash.slice(queryAt + 1).split("&") };
}

const isSettingParam = (param: string) =>
  SETTING_PARAMS.some((name) => param === name || param.startsWith(`${name}=`));

/**
 * The link of `route` as the address bar shows it: without the settings, which are remembered in
 * the browser. "What chord is this?" on a neck says only `neck=1`: the neck is the one set up.
 */
export function formatLocation(route: Route): string {
  const { path, params } = splitHash(formatRoute(route));
  const rest = params.filter((param) => !isSettingParam(param));
  if (route.page === "identify" && route.instrument) rest.unshift("neck=1");
  return rest.length > 0 ? `${path}?${rest.join("&")}` : path;
}

/** Remembers the instrument, neck and tone display a chord or scale is shown with. */
function rememberLookupSettings(route: LookupRoute) {
  rememberInstrument(route.instrument);
  const neck = neckOf(route);
  if (neck) rememberNeck(neck);
  if (route.show) rememberToneDisplay(route.show);
}

/**
 * Takes the settings of a link that has them (a shared link, or one from before settings left the
 * address bar) as the settings from now on, and drops them from the address bar.
 */
function adoptLinkSettings() {
  const hash = window.location.hash;
  if (!splitHash(hash).params.some(isSettingParam)) return;
  const naming = namingOfHash(hash);
  if (naming) rememberNaming(naming);
  const labels = chordLabelsOfHash(hash);
  if (labels) writeSetting(CHORD_LABELS_STORAGE_KEY, labels);
  const language = languageOfHash(hash);
  if (language) rememberLanguage(language);
  const route = parseRoute(hash, storedDefaults());
  if (route.page === "chord" || route.page === "scale") rememberLookupSettings(route);
  if (route.page === "identify" && route.instrument) {
    const { left } = storedNeck();
    rememberNeck({
      instrument: route.instrument,
      ...(route.tuning ? { tuning: route.tuning } : {}),
      ...(route.strings ? { strings: route.strings } : {}),
      ...(left ? { left } : {}),
    });
  }
  window.history.replaceState(null, "", formatLocation(route));
}

/**
 * A link to share the view on screen: the address with the settings it is shown with (instrument,
 * neck, tone display, note names, Nashville numbers and language), so it opens the same for someone
 * else.
 */
export function shareUrl(): string {
  const route = parseRoute(window.location.hash, storedDefaults());
  const show = storedToneDisplay();
  const shown =
    (route.page === "chord" || route.page === "scale") &&
    !route.show &&
    show !== DEFAULT_TONE_DISPLAY
      ? { ...route, show }
      : route;
  const { origin, pathname, search } = window.location;
  const hash = withLanguage(
    withChordLabels(withNaming(formatRoute(shown), storedNaming()), route),
    storedLanguage(),
  );
  return `${origin}${pathname}${search}${hash}`;
}

// --- The URL as app state ---------------------------------------------------

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}

const notify = () => {
  for (const listener of listeners) listener();
};

/**
 * The address and the remembered settings, which together say what is shown. A link with
 * settings in it is taken in first (`adoptLinkSettings`), however it was opened: typed, pasted,
 * from a bookmark or by going back.
 */
function snapshot(): string {
  adoptLinkSettings();
  return [
    window.location.hash,
    storedInstrument(),
    JSON.stringify(storedNeck()),
    storedToneDisplay(),
    storedNaming(),
    storedChordLabels(),
    storedLanguage(),
  ].join("\n");
}

/** Show `route`: adds a history entry, so the back button returns to the previous view. */
export function navigate(route: Route, options: { replace?: boolean } = {}) {
  if (route.page === "chord" || route.page === "scale") rememberLookupSettings(route);
  const hash = formatLocation(route);
  if (hash !== window.location.hash) {
    if (options.replace) window.history.replaceState(null, "", hash);
    else window.history.pushState(null, "", hash);
  }
  // Also when only a setting changed: the address is then the same.
  notify();
}

/**
 * How notes are named, as chosen last (in the settings or by a shared link). Sets the naming the
 * theory module formats notes with, so call it before anything is drawn.
 */
export function useNoteNaming(): NoteNaming {
  useSyncExternalStore(subscribe, snapshot);
  const naming = storedNaming();
  setNoteNaming(naming);
  return naming;
}

/** Choose how notes are named, on this page and from now on. */
export function chooseNaming(naming: NoteNaming) {
  rememberNaming(naming);
  setNoteNaming(naming);
  notify();
}

/**
 * The language of the interface, as chosen last (in the settings or by a shared link). Sets the
 * language `t()` uses and the page's `lang`, so call it before anything is drawn.
 */
export function useLanguage(): Language {
  useSyncExternalStore(subscribe, snapshot);
  const language = storedLanguage();
  // During render, not in an effect: every `t()` below must already see it. It only sets a value,
  // the same one each time for the same snapshot, so rendering twice does no harm.
  setLanguage(language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return language;
}

/** Choose the language of the interface, on this page and from now on. */
export function chooseLanguage(language: Language) {
  rememberLanguage(language);
  setLanguage(language);
  notify();
}

/** The current route, following the URL (links, back and forward), the settings and `navigate`. */
export function useRoute(): Route {
  const state = useSyncExternalStore(subscribe, snapshot);
  // The settings that are part of `state` are read again from storage as `storedDefaults`.
  return useMemo(() => parseRoute(state.slice(0, state.indexOf("\n")), storedDefaults()), [state]);
}
