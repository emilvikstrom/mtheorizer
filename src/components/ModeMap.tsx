import { t } from "../i18n";
import { formatLocation, storedInstrument } from "../route";
import {
  type Key,
  type KeySignature,
  MODES_BY_DEGREE,
  type ModeId,
  type Note,
  SCALES,
  circlePosition,
  formatNote,
  key,
  keySignature,
  keysAt,
  modesOfMajor,
  relativeKey,
  scaleLabel,
} from "../theory";

/** Circle positions from the most flats to the most sharps: D♭ (5♭) … C … F♯ (6♯). */
const POSITIONS = [7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6];

/** "2♭", "3♯" or "0": the key signature as a count. */
function signatureText(signature: KeySignature): string {
  const count = signature.accidentals.length;
  return signature.kind === "sharps" ? `${count}♯` : signature.kind === "flats" ? `${count}♭` : "0";
}

function signatureWords(signature: KeySignature): string {
  const count = signature.accidentals.length;
  if (signature.kind === "none") return t("modeMap.none");
  if (signature.kind === "sharps")
    return t(count === 1 ? "modeMap.sharp" : "modeMap.sharps", { count });
  return t(count === 1 ? "modeMap.flat" : "modeMap.flats", { count });
}

/** The major key of each column. The selected key's column is spelled as that key is (G♭, not F♯, for E♭ minor). */
function columnTonics(selectedMajor: Note): Note[] {
  const selectedPosition = circlePosition(key(selectedMajor, "major"));
  return POSITIONS.map((position) => {
    if (position === selectedPosition) return selectedMajor;
    const first = keysAt(position, "major")[0];
    if (!first) throw new Error(`No key at position ${position}`);
    return first.tonic;
  });
}

/**
 * The seven modes of every major key: a column per key, from the most flats to the most sharps,
 * and a row per step of its scale. Every cell in a column has the column's notes and key
 * signature, so F major's column holds G dorian, D natural minor (its relative minor) and so on.
 * Each cell opens the scale.
 */
export function ModeMap({ selected }: { selected: Key }) {
  // A minor key is the aeolian mode of its relative major, so it sits in that column.
  const selectedMajor = selected.mode === "major" ? selected.tonic : relativeKey(selected).tonic;
  const selectedMode: ModeId = selected.mode === "major" ? "major" : "naturalMinor";
  const columns = columnTonics(selectedMajor).map((tonic) => ({
    tonic,
    signature: keySignature(key(tonic, "major")),
    modes: modesOfMajor(tonic),
    selected: formatNote(tonic) === formatNote(selectedMajor),
  }));
  const instrument = storedInstrument();
  return (
    <section className="mode-map" aria-labelledby="mode-map-title">
      <h3 id="mode-map-title" className="mode-map__title">
        {t("modeMap.title")}
      </h3>
      <p className="mode-map__intro">{t("modeMap.intro")}</p>
      <div className="mode-map__scroll" role="region" aria-label={t("modeMap.region")} tabIndex={0}>
        <table className="mode-map__table">
          <caption className="mode-map__caption">{t("modeMap.caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("modeMap.mode")}</th>
              {columns.map((column) => (
                <th
                  key={formatNote(column.tonic)}
                  scope="col"
                  className={column.selected ? "mode-map__selected" : undefined}
                  aria-current={column.selected ? "true" : undefined}
                >
                  <span className="mode-map__key">{formatNote(column.tonic)}</span>{" "}
                  <span className="mode-map__signature">{signatureText(column.signature)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODES_BY_DEGREE.map((mode, row) => (
              <tr key={mode}>
                <th
                  scope="row"
                  className={mode === selectedMode ? "mode-map__selected-row" : undefined}
                >
                  <span className="mode-map__degree">{row + 1}</span> {scaleLabel(SCALES[mode])}
                </th>
                {columns.map((column) => {
                  const on = column.modes[row];
                  if (!on) return null;
                  const isKey = column.selected && mode === selectedMode;
                  const parent = formatNote(column.tonic);
                  return (
                    <td key={parent} className={column.selected ? "mode-map__selected" : undefined}>
                      <a
                        className={isKey ? "mode-map__cell mode-map__cell--key" : "mode-map__cell"}
                        aria-current={isKey ? "true" : undefined}
                        href={formatLocation({
                          page: "scale",
                          root: on.tonic,
                          scaleId: mode,
                          instrument,
                        })}
                        aria-label={t(isKey ? "modeMap.cell.selected" : "modeMap.cell", {
                          scale: `${formatNote(on.tonic)} ${SCALES[mode].name.toLowerCase()}`,
                          degree: on.degree,
                          key: parent,
                          signature: signatureWords(column.signature),
                        })}
                      >
                        <span className="mode-map__key">{formatNote(on.tonic)}</span>
                      </a>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
