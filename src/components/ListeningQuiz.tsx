import { useEffect, useMemo, useState } from "react";
import { audioSupported, planPlayback, playNotes, stopPlayback } from "../audio/playback";
import { loadMixupLog, saveMixupLog } from "../listeningLog";
import { type QuizRoute } from "../route";
import {
  type ChordQualityId,
  DEFAULT_LISTENING_LEVEL,
  LISTENING_LEVELS,
  type ListeningLevelId,
  type ListeningQuestion,
  type MixupLog,
  CHORD_QUALITIES,
  gradeListening,
  inversionName,
  listeningChoices,
  listeningChord,
  listeningDeck,
  listeningKeys,
  mixupQualities,
  recordMixup,
} from "../theory";
import { Piano } from "./Piano";
import { useSounding } from "../audio/sounding";

const SEED_LIMIT = 1_000_000_000;
const randomSeed = () => Math.floor(Math.random() * SEED_LIMIT);

const LEGEND = { root: "Root", tone: "Chord tone" };

/** Plays the chord of the question, all tones at once, or one by one from the lowest as a hint. */
function play(question: ListeningQuestion, mode: "together" | "broken" = "together") {
  stopPlayback();
  playNotes(
    planPlayback(
      listeningKeys(question).map((k) => k.midi),
      mode,
    ),
  );
}

const nameOf = (id: ChordQualityId) => CHORD_QUALITIES[id].name;

interface DrillProps {
  seed: number;
  level: ListeningLevelId;
  inversions: boolean;
  /** The qualities of the mix-ups level, as they were when the set started. */
  mixups: readonly ChordQualityId[];
  onNewSet: () => void;
  /** A wrong answer: `played` was heard as `heard`. */
  onMixup: (played: ChordQualityId, heard: ChordQualityId) => void;
}

function Drill({ seed, level, inversions, mixups, onNewSet, onMixup }: DrillProps) {
  const deck = useMemo(
    () => listeningDeck(seed, level, inversions, mixups),
    [seed, level, inversions, mixups],
  );
  const [index, setIndex] = useState(0);
  const [asked, setAsked] = useState(0);
  const [right, setRight] = useState(0);
  const [answer, setAnswer] = useState<ChordQualityId | undefined>();
  const question = deck[index];
  const sound = audioSupported();
  // The keyboard is shown only after the answer, so it never lights up before it.
  const sounding = useSounding();

  // Nothing keeps sounding when the drill goes away.
  useEffect(() => stopPlayback, []);

  if (!question) {
    return (
      <div className="quiz__feedback">
        <p className="quiz__verdict">
          That was every question in this set: {right} of {asked} right.
        </p>
        <button type="button" className="quiz__next" onClick={onNewSet}>
          New set
        </button>
      </div>
    );
  }

  const choose = (id: ChordQualityId) => {
    if (answer !== undefined) return;
    setAnswer(id);
    setAsked(asked + 1);
    if (gradeListening(question, id)) setRight(right + 1);
    else onMixup(question.qualityId, id);
  };

  const next = () => {
    const following = deck[index + 1];
    setIndex(index + 1);
    setAnswer(undefined);
    // Pressing the button counts as the click a browser wants before it lets sound play.
    if (following && sound) play(following);
    else stopPlayback();
  };

  const chord = listeningChord(question);
  const correct = answer !== undefined && gradeListening(question, answer);

  return (
    <>
      <p className="quiz__score" aria-live="polite">
        {asked === 0 ? "Nothing answered yet." : `${right} of ${asked} right.`} Question {index + 1}{" "}
        of {deck.length}.
      </p>

      <p className="quiz__question">What kind of chord is this?</p>

      {sound ? (
        <div className="play" role="group" aria-label="Listen">
          <button
            type="button"
            className="play__button listening__play"
            onClick={() => play(question)}
          >
            ▶ {answer === undefined && index === 0 && asked === 0 ? "Play the chord" : "Play again"}
          </button>
          <button
            type="button"
            className="play__button"
            aria-label="Note by note: a hint that plays the notes one at a time, from the lowest"
            onClick={() => play(question, "broken")}
          >
            ▶ Note by note
          </button>
        </div>
      ) : (
        <p className="spelling__hint">
          This browser cannot play sound, so this drill needs one that can.
        </p>
      )}

      <div className="listening__choices" role="group" aria-label="The chord is">
        {listeningChoices(level, mixups).map(({ id, name }) => {
          const state =
            answer === undefined
              ? ""
              : id === question.qualityId
                ? " quiz__choice--right"
                : id === answer
                  ? " quiz__choice--wrong"
                  : "";
          return (
            <button
              key={id}
              type="button"
              className={`quiz__choice${state}`}
              disabled={answer !== undefined}
              onClick={() => choose(id)}
            >
              {name}
            </button>
          );
        })}
      </div>

      {answer !== undefined && (
        <div className="quiz__feedback" role="status">
          <p className={`quiz__verdict quiz__verdict--${correct ? "right" : "wrong"}`}>
            {correct ? "Right." : "Not quite."} It was {chord.symbol} ({chord.name})
            {question.inversion > 0
              ? `, in ${inversionName(question.inversion).toLowerCase()}`
              : ""}
            .
          </p>
          <Piano
            sounding={sounding}
            tones={listeningKeys(question)}
            name={`${chord.name}${question.inversion > 0 ? `, ${inversionName(question.inversion).toLowerCase()}` : ""}`}
            legend={LEGEND}
          />
          <button type="button" className="quiz__next" onClick={next}>
            Next question
          </button>
        </div>
      )}
    </>
  );
}

interface ListeningQuizProps {
  route: QuizRoute;
  onChange: (route: QuizRoute, options?: { replace?: boolean }) => void;
}

/**
 * Listening practice: a chord is played and the quality is picked from a list. The link carries
 * the seed of the set, the level and whether chords are turned over, so a set can be repeated.
 * The chord's name is not on the page until it has been answered.
 */
export function ListeningQuiz({ route, onChange }: ListeningQuizProps) {
  const [fallbackSeed] = useState(randomSeed);
  const seed = route.seed ?? fallbackSeed;
  const level = route.level ?? DEFAULT_LISTENING_LEVEL;
  const inversions = route.inversions === true;

  // The mix-ups, remembered between visits. The level that practises them takes a copy when the
  // set starts, so the answers do not change under the drill as new mix-ups are made.
  const [log, setLog] = useState<MixupLog>(loadMixupLog);
  const [practised, setPractised] = useState(() => mixupQualities(log));
  const mixup = (played: ChordQualityId, heard: ChordQualityId) => {
    const next = recordMixup(log, played, heard);
    setLog(next);
    saveMixupLog(next);
  };
  const forget = () => {
    setLog([]);
    saveMixupLog([]);
  };

  // Put the seed in the link, replacing the entry so that Back does not come to a link without one.
  useEffect(() => {
    if (route.seed === undefined) onChange({ ...route, seed: fallbackSeed }, { replace: true });
  }, [route, fallbackSeed, onChange]);

  const change = (next: { seed?: number; level?: ListeningLevelId; inversions?: boolean }) => {
    const nextLevel = next.level ?? level;
    const nextInversions = next.inversions ?? inversions;
    setPractised(mixupQualities(log));
    onChange({
      page: "quiz",
      mode: "listening",
      seed: next.seed ?? seed,
      ...(nextLevel !== DEFAULT_LISTENING_LEVEL ? { level: nextLevel } : {}),
      ...(nextInversions ? { inversions: true as const } : {}),
    });
  };

  return (
    <section className="quiz" aria-labelledby="listening-heading">
      <h2 id="listening-heading" className="quiz__heading">
        Listening
      </h2>

      <div className="practice__modes" role="group" aria-label="Chords to tell apart">
        {LISTENING_LEVELS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className="practice__mode"
            aria-pressed={level === id}
            disabled={id === "mixups" && level !== id && log.length === 0}
            onClick={() => level !== id && change({ level: id })}
          >
            {name}
          </button>
        ))}
      </div>
      <label className="spelling__group">
        <input
          type="checkbox"
          checked={inversions}
          onChange={() => change({ inversions: !inversions })}
        />
        Turn the chords over (inversions)
      </label>
      <p className="spelling__hint">
        Set {seed}. The link asks the same questions in the same order.{" "}
        <button
          type="button"
          className="spelling__link"
          onClick={() => change({ seed: randomSeed() })}
        >
          New set
        </button>
      </p>

      <div className="spelling__hint listening__mixups">
        {log.length === 0 ? (
          "No mix-ups yet. A wrong answer is remembered here, and My mix-ups practises them."
        ) : (
          <>
            Mixed up so far:
            <ul aria-label="Mix-ups">
              {log.slice(0, 6).map(({ played, heard, count }) => (
                <li key={`${played}:${heard}`}>
                  {nameOf(played)} heard as {nameOf(heard)}: {count}{" "}
                  {count === 1 ? "time" : "times"}
                </li>
              ))}
            </ul>
            <button type="button" className="spelling__link" onClick={forget}>
              Forget the mix-ups
            </button>
          </>
        )}
      </div>

      {level === "mixups" && practised.length < 2 ? (
        <p className="spelling__hint" role="status">
          Nothing to practise yet: answer some chords on another level first.
        </p>
      ) : (
        <Drill
          key={`${seed}:${level}:${inversions}:${level === "mixups" ? practised.join() : ""}`}
          seed={seed}
          level={level}
          inversions={inversions}
          mixups={practised}
          onNewSet={() => change({ seed: randomSeed() })}
          onMixup={mixup}
        />
      )}
    </section>
  );
}
