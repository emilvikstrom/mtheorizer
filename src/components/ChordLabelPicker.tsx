import { type ChordLabels, chooseChordLabels } from "../route";
import { OptionPicker, type PickerOption } from "./OptionPicker";

const OPTIONS: readonly PickerOption<ChordLabels>[] = [
  { value: "names", label: "Chord names" },
  { value: "nashville", label: "Nashville numbers" },
];

/**
 * Whether the chords of a progression are labelled by name (C G Am F) or by Nashville number
 * (1 5 6m 4) next to their roman numerals. Remembered, and in shared links.
 */
export function ChordLabelPicker({ value, name }: { value: ChordLabels; name: string }) {
  return (
    <OptionPicker
      legend="Chords as"
      name={name}
      options={OPTIONS}
      value={value}
      onChange={chooseChordLabels}
    />
  );
}
