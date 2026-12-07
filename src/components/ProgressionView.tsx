import { type CSSProperties, useState } from "react";
import { audioSupported, planProgression, playNotes, progressionVoices } from "../audio/playback";
import {
  type BuilderChord,
  CADENCES,
  CADENCE_IDS,
  type ChordQualityId,
  type Note,
  PROGRESSIONS,
  PROGRESSION_TAGS,
  type ProgressionChord,
  nashvilleNumber,
  type ProgressionId,
  type ProgressionTag,
  TONALITY_DESCRIPTIONS,
  type Tonality,
  type TonalityId,
  builderStepsFor,
  cadenceChords,
  chromaticCadences,
  modalCadenceChords,
  modalCadences,
  chordOnKeyboard,
  describeVoiceLeading,
  findProgressions,
  formatKey,
  formatNote,
  formatTonality,
  type Key,
  type LeadingToneVariant,
  type NegativeAxis,
  progressionChords,
  progressionTonalityOn,
  retune,
  sortProgressionTags,
  tonalityKey,
  tonalityLabel,
  tonalityScale,
  tonalitySignature,
  type VoicedProgression,
  voiceProgression,
} from "../theory";
import { useChordLabels } from "../route";
import { ChordLabelPicker } from "./ChordLabelPicker";
import { ChromaticChords } from "./ChromaticChords";
import { LeadingToneChords } from "./LeadingToneChords";
import { NegativeProgression } from "./NegativeProgression";
import { SoundSettings } from "./SoundSettings";
import { TonalityPicker, TonicPicker } from "./TonalityPicker";
import { SmoothVoicing } from "./SmoothVoicing";
import { VoiceLeadingPiano } from "./VoiceLeadingPiano";
import { pairPhase, usePlayChain } from "./usePlayChain";
import { ProgressionNotation, ProgressionStaff } from "./Staff";

interface ProgressionViewProps {
  tonic: Note;
  id: ProgressionId;
  onChange: (tonic: Note, id: ProgressionId) => void;
  /** Open the builder in this tonality, with these chords (empty to start from scratch). */
  onBuild?: (tonality: Tonality, steps: readonly BuilderChord[]) => void;
  /** Open a chord of the progression in the chord view. */
  onOpenChord: (root: Note, quality: ChordQualityId) => void;
  /**
   * What "Find a progression" filters by, when the link holds it. Without `onFilter` the view
   * keeps the filter itself.
   */
  filter?: ProgressionFilter;
  onFilter?: (filter: ProgressionFilter) => void;
  /** °7 or ø7 for the secondary leading-tone chords, when the link holds it. */
  leading?: LeadingToneVariant;
  onLeading?: (variant: LeadingToneVariant) => void;
  /** The axis the progression is mirrored around (negative harmony), when the link holds it. */
  mirror?: NegativeAxis;
  onMirror?: (axis: NegativeAxis | undefined) => void;
}

/** Keywords (all must match) and a tonality to narrow the ready-made progressions down. */
export interface ProgressionFilter {
  readonly tags: readonly ProgressionTag[];
  readonly only?: TonalityId;
}

const NO_FILTER: ProgressionFilter = { tags: [] };

interface CadenceItem {
  readonly name: string;
  readonly chords: readonly { readonly roman: string; readonly symbol: string }[];
  readonly description: string;
  /** The smooth voicing, or the fixed one of a chromatic cadence. */
  readonly voiced: VoicedProgression;
  /** What the Play button plays. */
  readonly midis: readonly (readonly number[])[];
}

/** A cadence of ordinary chords: played in root position, voiced smoothly. */
function ordinaryCadence(
  name: string,
  description: string,
  chords: readonly ProgressionChord[],
): CadenceItem {
  return {
    name,
    description,
    chords: chords.map(({ step, chord }) => ({ roman: step.roman, symbol: chord.symbol })),
    voiced: voiceProgression(chords.map(({ chord }) => chord)),
    midis: chords.map(({ chord }) => chordOnKeyboard(chord).map((x) => x.midi)),
  };
}

/**
 * The cadences of the shown progression's tonality, each with its own play button: the four
 * classical ones in a major or minor key, the modal ones (♭VII–i in dorian, ♭II–i in phrygian)
 * for minor and every other tonality, and last the two chromatic ones in a key (♭II6–V and
 * Ger+6–I⁶₄–V).
 */
function cadenceItems(t: Tonality): CadenceItem[] {
  const k = tonalityKey(t);
  const classical = k
    ? CADENCE_IDS.map((cid) =>
        ordinaryCadence(
          CADENCES[cid].name,
          CADENCES[cid].description,
          cadenceChords(CADENCES[cid], k),
        ),
      )
    : [];
  const modal = modalCadences(t.scale).map((c) =>
    ordinaryCadence(c.name, c.description, modalCadenceChords(c, t)),
  );
  const chromatic: CadenceItem[] = k
    ? chromaticCadences(k).map((c) => ({
        ...c,
        midis: c.voiced.voicings.map((tones) => tones.map((x) => x.midi)),
      }))
    : [];
  return [...classical, ...modal, ...chromatic];
}

function Cadences({ t }: { t: Tonality }) {
  const name = formatTonality(t);
  const items = cadenceItems(t);
  if (items.length === 0) return null;
  return (
    <section className="cadences" aria-labelledby="cadences-title">
      <h3 id="cadences-title" className="cadences__title">
        Cadences in {name}
      </h3>
      <ul className="cadences__list">
        {items.map(({ name: cadenceName, chords, description, voiced, midis }) => (
          <li key={cadenceName} className="cadence">
            <p className="cadence__name">{cadenceName}</p>
            <p className="cadence__chords">
              {chords.map(({ roman }) => roman).join("–")}
              {": "}
              {chords.map(({ symbol }) => symbol).join(" → ")}
            </p>
            <p className="cadence__description">{description}</p>
            <CadenceVoiceLeading
              t={t}
              name={cadenceName}
              names={chords.map(({ symbol }) => symbol)}
              voiced={voiced}
            />
            {audioSupported() && (
              <button
                type="button"
                className="play__button"
                aria-label={`Play ${cadenceName.toLowerCase()} cadence in ${name}`}
                onClick={() =>
                  playNotes(planProgression(midis), undefined, progressionVoices(midis))
                }
              >
                ▶ Play
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * How the voices move through a cadence, smoothly voiced: the chords on the staff in the key's
 * signature, then each pair of chords on two keyboards with a line for every voice and a button
 * to hear the pair.
 */
function CadenceVoiceLeading({
  t,
  name,
  names,
  voiced,
}: {
  t: Tonality;
  name: string;
  names: readonly string[];
  voiced: VoicedProgression;
}) {
  const chain = usePlayChain(voiced.voicings.map((tones) => tones.map((x) => x.midi)));
  const bars = names.map((symbol, i) => ({
    symbol,
    tones:
      voiced.voicings[i]?.map((tone) => ({
        note: tone.note,
        midi: tone.midi,
        isRoot: tone.role === "root",
      })) ?? [],
  }));
  return (
    <details className="cadence__voices">
      <summary>Voice leading: {names.join(" → ")}</summary>
      <ProgressionStaff
        bars={bars}
        signature={tonalitySignature(t)}
        name={`${name} cadence in ${formatTonality(t)}, smoothly voiced`}
      />
      {/* A cadence of two chords is one pair, which has a Play button of its own. */}
      {audioSupported() && voiced.transitions.length > 1 && (
        <button
          type="button"
          className="play__button"
          aria-label={`Play all ${names.length} chords: ${names.join(", then ")}, on the pianos`}
          onClick={chain.play}
        >
          ▶ Play all {names.length} chords
        </button>
      )}
      {voiced.transitions.map((transition, i) => (
        <div key={i} className="cadence__voice-step">
          <p className="cadence__voice-text">
            {names[i]} → {names[i + 1]}: {describeVoiceLeading(transition)}
          </p>
          <VoiceLeadingPiano
            leading={transition}
            names={[names[i] ?? "", names[i + 1] ?? ""]}
            phase={pairPhase(chain.index, i)}
          />
        </div>
      ))}
    </details>
  );
}

interface FinderProps {
  selected: ProgressionId;
  onPick: (id: ProgressionId) => void;
  filter: ProgressionFilter;
  onFilter: (filter: ProgressionFilter) => void;
}

/** Keywords and a tonality to narrow the list of ready-made progressions down, then the matches. */
function ProgressionFinder({ selected, onPick, filter, onFilter }: FinderProps) {
  const { tags, only } = filter;
  const found = findProgressions(tags, only);
  const setTags = (next: readonly ProgressionTag[]) =>
    onFilter({ tags: sortProgressionTags(next), ...(only ? { only } : {}) });
  const setOnly = (next: TonalityId | undefined) =>
    onFilter({ tags, ...(next ? { only: next } : {}) });
  const toggle = (tag: ProgressionTag) =>
    setTags(tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]);

  return (
    <section className="finder" aria-labelledby="finder-title">
      {/* The first heading of the view, so a level 2 like the progression's name below it. */}
      <h2 id="finder-title" className="cadences__title">
        Find a progression
      </h2>
      <div className="finder__tags" role="group" aria-label="Keywords">
        {PROGRESSION_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            className="finder__tag"
            aria-pressed={tags.includes(tag)}
            onClick={() => toggle(tag)}
          >
            {tag}
          </button>
        ))}
        {tags.length > 0 && (
          <button type="button" className="finder__tag finder__clear" onClick={() => setTags([])}>
            Clear keywords
          </button>
        )}
      </div>
      <details className="finder__tonality">
        <summary>
          Tonality: {only === undefined ? "any" : tonalityLabel(only).toLowerCase()}
        </summary>
        <TonalityPicker
          name="finder-tonality"
          legend="Only progressions in"
          value={only}
          onChange={setOnly}
          anyLabel="Any"
          sevenNotesOnly
        />
      </details>
      <p className="finder__count" aria-live="polite">
        {found.length === 0
          ? "No progression has all of these keywords. Try fewer."
          : `${found.length} progression${found.length === 1 ? "" : "s"}`}
      </p>
      <ul className="finder__list" aria-label="Progressions">
        {found.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="finder__item"
              aria-label={`${p.title}: ${p.name}, ${tonalityLabel(p.tonality)} · ${p.tags.join(", ")}`}
              aria-pressed={p.id === selected}
              onClick={() => onPick(p.id)}
            >
              <span className="finder__title">{p.title}</span>{" "}
              <span className="finder__name">{p.name}</span>{" "}
              <span className="finder__meta">
                {tonalityLabel(p.tonality)} · {p.tags.join(", ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Common chord progressions in major, minor and the modes, found by keyword or tonality and put
 * on any tonic. Each chord opens in the chord view.
 */
export function ProgressionView({
  tonic,
  id,
  onChange,
  onBuild,
  onOpenChord,
  filter: filterProp,
  onFilter,
  leading,
  onLeading,
  mirror: mirrorProp,
  onMirror,
}: ProgressionViewProps) {
  const [ownMirror, setOwnMirror] = useState<NegativeAxis | undefined>(undefined);
  const mirror = onMirror ? mirrorProp : ownMirror;
  const setMirror = onMirror ?? setOwnMirror;
  const [ownFilter, setOwnFilter] = useState<ProgressionFilter>(NO_FILTER);
  const filter = filterProp ?? ownFilter;
  const progression = PROGRESSIONS[id];
  const t = progressionTonalityOn(progression, tonic);
  const chords = progressionChords(progression, t);
  const name = formatTonality(t);
  const k: Key | undefined = tonalityKey(t);
  const editable = builderStepsFor(progression);
  const labels = useChordLabels();
  const label = ({ step, chord }: ProgressionChord) =>
    labels === "nashville"
      ? nashvilleNumber(t.tonic, chord.root, step.quality, step.roman)
      : chord.symbol;

  // Smooth voicing: each chord in the inversion and octave that keeps the movement small.
  const [smooth, setSmooth] = useState(false);
  const voiced = smooth ? voiceProgression(chords.map(({ chord }) => chord)) : undefined;

  const chain = usePlayChain(
    voiced
      ? voiced.voicings.map((tones) => tones.map((x) => x.midi))
      : chords.map(({ chord }) => chordOnKeyboard(chord).map((x) => x.midi)),
  );

  return (
    <div className="progression">
      <ProgressionFinder
        selected={id}
        onPick={(next) => onChange(retune(t, PROGRESSIONS[next].tonality).tonic, next)}
        filter={filter}
        onFilter={onFilter ?? setOwnFilter}
      />

      <div className="progression__pickers">
        <TonicPicker
          name="progression-spelling"
          value={t}
          onChange={(next) => onChange(next, id)}
        />
        <ChordLabelPicker name="progression-labels" value={labels} />
      </div>

      <section className="progression__result" aria-labelledby="progression-name">
        <header>
          <p className="key-details__eyebrow">{progression.title}</p>
          <h2 id="progression-name" className="key-details__name" aria-live="polite">
            {progression.name} in {name}
          </h2>
          <p className="progression__description">{progression.description}</p>
          <p className="progression__scale">
            {name} scale: {tonalityScale(t).map(formatNote).join(" ")}
          </p>
          {progression.tonality !== "major" && (
            <p className="progression__scale">{TONALITY_DESCRIPTIONS[progression.tonality]}</p>
          )}
          <ul className="progression__tags" aria-label="Keywords">
            {progression.tags.map((tag) => (
              <li key={tag} className="progression__tag">
                {tag}
              </li>
            ))}
          </ul>
        </header>

        <ol
          className="progression__chords"
          aria-label="Chords of the progression"
          style={{ "--per-row": progression.perRow } as CSSProperties}
        >
          {chords.map((c, i) => {
            const { step, chord } = c;
            return (
              <li key={i}>
                <button
                  type="button"
                  className="triad"
                  aria-label={`${step.roman} ${label(c)}: open ${chord.symbol} in Chords`}
                  onClick={() => onOpenChord(chord.root, step.quality)}
                >
                  <span className="triad__roman">{step.roman}</span>{" "}
                  <span className="triad__symbol">{label(c)}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <ProgressionNotation
          chords={chords}
          tonality={t}
          voiced={voiced}
          name={`${progression.name} in ${name}`}
        />

        <SmoothVoicing
          names={chords.map(({ chord }) => chord.symbol)}
          smooth={smooth}
          onToggle={() => setSmooth((on) => !on)}
          voiced={voiced}
          playing={chain.index}
        />

        {audioSupported() && (
          <div className="play play--dock" role="group" aria-label="Listen">
            <button
              type="button"
              className="play__button"
              aria-label={`Play progression: ${progression.name} in ${name}${smooth ? " with smooth voicing" : ""}`}
              onClick={chain.play}
            >
              ▶ Play progression
            </button>
            <SoundSettings />
          </div>
        )}

        {onBuild && (
          <div className="builder__footer">
            {editable && (
              <button type="button" className="play__button" onClick={() => onBuild(t, editable)}>
                Edit this progression
              </button>
            )}
            <button type="button" className="play__button" onClick={() => onBuild(t, [])}>
              Build your own progression in {name}
            </button>
          </div>
        )}
      </section>

      <NegativeProgression
        tonic={t.tonic}
        name={name}
        chords={chords}
        value={mirror}
        onChange={setMirror}
        onOpenChord={onOpenChord}
      />

      <Cadences t={t} />

      {k && (
        <section className="key-details chromatic-harmony" aria-labelledby="chromatic-harmony">
          <h3 id="chromatic-harmony" className="key-details__name">
            Chromatic chords in {formatKey(k)}
          </h3>
          <p className="key-details__text">
            Chords from outside the key that lead into one of its chords by a half step. Use them to
            colour a progression. Click one to open it.
          </p>
          <LeadingToneChords
            value={k}
            onOpenChord={onOpenChord}
            {...(onLeading ? { variant: leading, onVariant: onLeading } : {})}
          />
          <ChromaticChords value={k} onOpenChord={onOpenChord} />
        </section>
      )}
    </div>
  );
}
