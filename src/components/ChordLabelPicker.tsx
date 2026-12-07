import { t } from "../i18n";
import { type ChordLabels, chooseChordLabels } from "../route";
import { OptionPicker } from "./OptionPicker";

/**
 * Whether the chords of a progression are labelled by name (C G Am F) or by Nashville number
 * (1 5 6m 4) next to their roman numerals. Remembered, and in shared links.
 */
export function ChordLabelPicker({ value, name }: { value: ChordLabels; name: string }) {
  return (
    <OptionPicker
      legend={t("progression.labels")}
      name={name}
      options={[
        { value: "names", label: t("progression.labels.names") },
        { value: "nashville", label: t("progression.labels.nashville") },
      ]}
      value={value}
      onChange={chooseChordLabels}
    />
  );
}
