import { useEffect, useRef, useState } from "react";
import {
  PROGRESSION_STEP,
  planProgression,
  playNotes,
  progressionVoices,
  stopPlayback,
} from "../audio/playback";
import { getAudioSettings } from "../audio/settings";
import { soundingRound, useSounding } from "../audio/sounding";

/** Which keyboard of a pair sounds: the first chord's (top) or the second's (bottom). */
export type PairPhase = "from" | "to";

/** The seconds `playNotes` waits before the first tone. */
const LEAD = 0.05;

/**
 * Plays chords one after another and says which one sounds (0 for the first), so that keyboards
 * can light up in turn. Nothing is reported once the sound has been stopped, here or anywhere
 * else, or when `voicings` are no longer the chords that were played.
 */
export function usePlayChain(voicings: readonly (readonly number[])[]) {
  const key = voicings.map((midis) => midis.join(" ")).join("|");
  const [now, setNow] = useState<{ index: number; key: string; round: number } | undefined>();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Re-renders when tones start and stop, so a stop elsewhere is noticed.
  const sounding = useSounding();

  const clear = () => {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
  };
  useEffect(() => clear, []);

  /** Starts from the first chord and returns the length in seconds. */
  const play = (): number => {
    clear();
    stopPlayback();
    const round = soundingRound();
    const seconds = playNotes(planProgression(voicings), undefined, progressionVoices(voicings));
    const { tempo } = getAudioSettings();
    const step = PROGRESSION_STEP / (tempo > 0 ? tempo : 1);
    const after = (time: number, next: typeof now) =>
      timers.current.push(setTimeout(() => setNow(next), time * 1000));
    setNow({ index: 0, key, round });
    for (let index = 1; index < voicings.length; index++) {
      after(LEAD + index * step, { index, key, round });
    }
    after(LEAD + Math.max(seconds, voicings.length * step), undefined);
    return seconds;
  };

  const current = now && now.key === key && now.round === soundingRound() ? now.index : undefined;
  return { index: sounding.size > 0 ? current : undefined, play };
}

/**
 * Which half of pair number `pair` (chord `pair` to the next one) lights up while chord `index`
 * sounds. Only one pair does at a time: the first chord is the start of the first pair, and every
 * later chord is where the pair before it arrives.
 */
export function pairPhase(index: number | undefined, pair: number): PairPhase | undefined {
  if (index === undefined) return undefined;
  if (index === 0) return pair === 0 ? "from" : undefined;
  return pair === index - 1 ? "to" : undefined;
}
