import { useEffect, useRef } from "react";
import { ChordFinder } from "./components/ChordFinder";
import { CircleOfFifthsView } from "./components/CircleOfFifthsView";
import { Lookup, switchView } from "./components/Lookup";
import { ProgressionBuilder } from "./components/ProgressionBuilder";
import { ProgressionView } from "./components/ProgressionView";
import { Quiz } from "./components/Quiz";
import { OptionPicker } from "./components/OptionPicker";
import { ScaleFinder } from "./components/ScaleFinder";
import { Settings } from "./components/Settings";
import { SavedChoices } from "./components/SavedChoices";
import { type TabItem, Tabs, panelId, tabId } from "./components/Tabs";
import { ThemeSwitch } from "./components/ThemeSwitch";
import { Tonnetz } from "./components/Tonnetz";
import { type MessageKey, t } from "./i18n";
import { rememberNeck } from "./neck";
import {
  type BuildRoute,
  type ChordRoute,
  type CircleRoute,
  type KeyTopic,
  type IdentifyRoute,
  type ScaleFinderRoute,
  type ScaleRoute,
  type ProgressionRoute,
  type TonnetzRoute,
  defaultChordRoute,
  defaultCircleRoute,
  defaultIdentifyRoute,
  defaultProgressionRoute,
  defaultQuizRoute,
  defaultSettingsRoute,
  defaultTonnetzRoute,
  navigate,
  neckOf,
  storedInstrument,
  storedLookupSetup,
  useLanguage,
  useNoteNaming,
  useRoute,
  withStoredSetup,
} from "./route";
import {
  type BuilderChord,
  type Key,
  type NegativeAxis,
  addBuilderChord,
  keyTonality,
  matchInversion,
  noteEquals,
  specOf,
} from "./theory";

type Tab =
  | "chords"
  | "scales"
  | "circle-of-fifths"
  | "progressions"
  | "identify"
  | "quiz"
  | "tonnetz"
  | "settings";

/** The circle link with the Camelot wheel, topic or axis changed; defaults are left out. */
function circleRoute(
  route: CircleRoute,
  change: { camelot?: boolean; topic?: KeyTopic; axis?: NegativeAxis },
): CircleRoute {
  const camelot = change.camelot ?? route.camelot ?? false;
  const topic = change.topic ?? route.topic ?? "chords";
  const axis = change.axis ?? route.axis ?? "fifth";
  return {
    page: "circle",
    key: route.key,
    ...(camelot ? { camelot: true } : {}),
    ...(topic !== "chords" ? { topic } : {}),
    ...(axis !== "fifth" ? { axis } : {}),
  };
}

/** The progression link without its mirror. */
function withoutMirror(route: ProgressionRoute): ProgressionRoute {
  const rest: ProgressionRoute = { ...route };
  delete (rest as { mirror?: NegativeAxis }).mirror;
  return rest;
}

/** Each tab and the key of its label. */
const TABS: readonly { readonly id: Tab; readonly label: MessageKey }[] = [
  { id: "chords", label: "tab.chords" },
  { id: "scales", label: "tab.scales" },
  { id: "circle-of-fifths", label: "tab.circle" },
  { id: "progressions", label: "tab.progressions" },
  { id: "identify", label: "tab.identify" },
  { id: "tonnetz", label: "tab.tonnetz" },
  { id: "quiz", label: "tab.quiz" },
  { id: "settings", label: "tab.settings" },
];

export function App() {
  // First, so that every text and note below is in the chosen language and named the chosen way.
  const language = useLanguage();
  const naming = useNoteNaming();
  const tabs: readonly TabItem<Tab>[] = TABS.map(({ id, label }) => ({ id, label: t(label) }));
  const route = useRoute();
  const tab: Tab =
    route.page === "circle"
      ? "circle-of-fifths"
      : route.page === "progression" || route.page === "build"
        ? "progressions"
        : route.page === "identify"
          ? "identify"
          : route.page === "quiz"
            ? "quiz"
            : route.page === "tonnetz"
              ? "tonnetz"
              : route.page === "settings"
                ? "settings"
                : route.page === "scale" || route.page === "scaleFinder"
                  ? "scales"
                  : "chords";

  // Each tab keeps its own choice while you look at the other one.
  const lastChord = useRef<ChordRoute | undefined>(undefined);
  const lastScale = useRef<ScaleRoute | undefined>(undefined);
  const lastCircle = useRef<CircleRoute | undefined>(undefined);
  const lastProgression = useRef<ProgressionRoute | undefined>(undefined);
  const lastBuild = useRef<BuildRoute | undefined>(undefined);
  const lastTonnetz = useRef<TonnetzRoute | undefined>(undefined);
  const lastIdentify = useRef<IdentifyRoute | undefined>(undefined);
  const lastFinder = useRef<ScaleFinderRoute | undefined>(undefined);
  useEffect(() => {
    if (route.page === "circle") lastCircle.current = route;
    else if (route.page === "progression") lastProgression.current = route;
    else if (route.page === "build") lastBuild.current = route;
    else if (route.page === "tonnetz") lastTonnetz.current = route;
    else if (route.page === "identify") lastIdentify.current = route;
    else if (route.page === "scaleFinder") lastFinder.current = route;
    else if (route.page === "chord" || route.page === "scale") {
      if (route.page === "chord") lastChord.current = route;
      else lastScale.current = route;
      // A link to a neck is the setup from now on, as if it had been chosen in the settings.
      const neck = neckOf(route);
      if (neck) rememberNeck(neck);
    }
  }, [route]);

  // A remembered chord or scale is shown on the instrument and neck as set up now, not as it was.
  const fresh = <R extends ChordRoute | ScaleRoute>(remembered: R): R =>
    withStoredSetup(remembered);

  // Chords and scales are two tabs over the same root: moving between them keeps the root
  // and turns the chord into its scale (and back), as the old Chord/Scale switch did.
  const showLookup = (view: "chord" | "scale") => {
    if (route.page === "chord" || route.page === "scale") {
      navigate(switchView(route, view, lastChord.current));
    } else {
      const last = view === "chord" ? lastChord.current : lastScale.current;
      const other = view === "chord" ? lastScale.current : lastChord.current;
      const from = other ?? defaultChordRoute(storedInstrument());
      navigate(fresh(last ?? switchView(from, view, lastChord.current)));
    }
  };

  const showTab = (next: Tab) =>
    next === tab
      ? undefined
      : next === "chords" || next === "scales"
        ? showLookup(next === "chords" ? "chord" : "scale")
        : navigate(
            next === "circle-of-fifths"
              ? (lastCircle.current ?? defaultCircleRoute())
              : next === "progressions"
                ? (lastProgression.current ?? defaultProgressionRoute())
                : next === "identify"
                  ? (lastIdentify.current ?? defaultIdentifyRoute())
                  : next === "quiz"
                    ? defaultQuizRoute()
                    : next === "tonnetz"
                      ? (lastTonnetz.current ?? defaultTonnetzRoute())
                      : next === "settings"
                        ? defaultSettingsRoute()
                        : defaultChordRoute(storedInstrument()),
          );

  // A chord sent to the builder goes at the end of the progression there, if it is in the same
  // key. Otherwise it starts a new one, from the tonic.
  const addToBuilder = (k: Key, chord: BuilderChord) => {
    const home = keyTonality(k);
    const last = lastBuild.current;
    const same =
      last !== undefined &&
      last.steps.length > 0 &&
      last.tonality.scale === home.scale &&
      noteEquals(last.tonality.tonic, home.tonic);
    const start: readonly BuilderChord[] = same ? last.steps : [{ degree: 1, size: "triad" }];
    navigate({ page: "build", tonality: home, steps: addBuilderChord(start, chord) });
  };

  // The scales tab looks a scale up, or finds the scales that hold some notes.
  const scaleMode = (
    <OptionPicker
      legend={t("scales.mode")}
      name="scale-mode"
      options={[
        { value: "lookup", label: t("scales.lookup") },
        { value: "find", label: t("scales.find") },
      ]}
      value={route.page === "scaleFinder" ? "find" : "lookup"}
      onChange={(mode) =>
        mode === "find"
          ? navigate(lastFinder.current ?? { page: "scaleFinder", notes: [] })
          : showLookup("scale")
      }
    />
  );

  return (
    <main className="app">
      <header className="app__header">
        <div>
          <h1 className="app__title">mtheorizer</h1>
          <p className="app__tagline">{t("app.tagline")}</p>
        </div>
        <ThemeSwitch />
      </header>

      <Tabs label={t("app.views")} tabs={tabs} value={tab} onChange={showTab} />

      <div
        // Drawn afresh when the naming or language changes, so no remembered text keeps the old.
        key={`${naming} ${language}`}
        className="app__panel"
        role="tabpanel"
        id={panelId(tab)}
        aria-labelledby={tabId(tab)}
      >
        {route.page === "circle" ? (
          <CircleOfFifthsView
            value={route.key}
            onChange={(key) => navigate({ ...route, key })}
            camelot={route.camelot ?? false}
            onCamelot={(on) => navigate(circleRoute(route, { camelot: on }))}
            topic={route.topic ?? "chords"}
            onTopic={(topic) => navigate(circleRoute(route, { topic }), { replace: true })}
            axis={route.axis ?? "fifth"}
            onAxis={(axis) => navigate(circleRoute(route, { axis }), { replace: true })}
            onBuild={addToBuilder}
            onOpenChord={(root, quality) =>
              navigate({
                page: "chord",
                root,
                spec: specOf(quality),
                inversion: 0,
                ...storedLookupSetup(),
              })
            }
          />
        ) : route.page === "build" ? (
          <>
            <SavedChoices route={route} onOpen={navigate} />
            <ProgressionBuilder
              value={route.tonality}
              steps={route.steps}
              onChange={(tonality, steps) => navigate({ page: "build", tonality, steps })}
              onBack={() => navigate(lastProgression.current ?? defaultProgressionRoute())}
              onOpenChord={(root, quality) =>
                navigate({
                  page: "chord",
                  root,
                  spec: specOf(quality),
                  inversion: 0,
                  ...storedLookupSetup(),
                })
              }
            />
          </>
        ) : route.page === "progression" ? (
          <ProgressionView
            tonic={route.tonic}
            id={route.id}
            onChange={(tonic, id) => navigate({ ...route, tonic, id })}
            filter={{ tags: route.tags ?? [], ...(route.only ? { only: route.only } : {}) }}
            onFilter={({ tags, only }) => {
              const next: ProgressionRoute = {
                page: "progression",
                tonic: route.tonic,
                id: route.id,
                ...(route.leading ? { leading: route.leading } : {}),
                ...(route.mirror ? { mirror: route.mirror } : {}),
              };
              navigate(
                {
                  ...next,
                  ...(tags.length > 0 ? { tags } : {}),
                  ...(only ? { only } : {}),
                },
                { replace: true },
              );
            }}
            mirror={route.mirror}
            onMirror={(mirror) =>
              navigate(
                {
                  ...withoutMirror(route),
                  ...(mirror ? { mirror } : {}),
                },
                { replace: true },
              )
            }
            leading={route.leading ?? "diminished"}
            onLeading={(variant) =>
              navigate(
                {
                  page: "progression",
                  tonic: route.tonic,
                  id: route.id,
                  ...(route.tags ? { tags: route.tags } : {}),
                  ...(route.only ? { only: route.only } : {}),
                  ...(variant === "halfDiminished" ? { leading: variant } : {}),
                  ...(route.mirror ? { mirror: route.mirror } : {}),
                },
                { replace: true },
              )
            }
            onBuild={(tonality, steps) => navigate({ page: "build", tonality, steps })}
            onOpenChord={(root, quality) =>
              navigate({
                page: "chord",
                root,
                spec: specOf(quality),
                inversion: 0,
                ...storedLookupSetup(),
              })
            }
          />
        ) : route.page === "identify" ? (
          <ChordFinder
            route={route}
            onRoute={navigate}
            onOpen={(match) =>
              navigate({
                page: "chord",
                root: match.chord.root,
                spec: specOf(match.chord.quality.id),
                inversion: matchInversion(match),
                ...storedLookupSetup(),
              })
            }
          />
        ) : route.page === "quiz" ? (
          <Quiz route={route} onChange={navigate} />
        ) : route.page === "settings" ? (
          <Settings />
        ) : route.page === "tonnetz" ? (
          <Tonnetz
            triad={{ root: route.root, mode: route.mode }}
            chain={route.chain ?? []}
            area={route.area}
            onChange={(triad) => navigate({ ...route, root: triad.root, mode: triad.mode })}
            onChain={(chain) => {
              const rest = { ...route };
              delete rest.chain;
              navigate(chain.length > 0 ? { ...rest, chain } : rest);
            }}
            onArea={(area) => {
              const rest = { ...route };
              delete rest.area;
              navigate(area ? { ...rest, area } : rest);
            }}
            onOpenChord={(root, quality) =>
              navigate({
                page: "chord",
                root,
                spec: specOf(quality),
                inversion: 0,
                ...storedLookupSetup(),
              })
            }
          />
        ) : route.page === "scaleFinder" ? (
          <>
            {scaleMode}
            <ScaleFinder
              notes={route.notes}
              {...(route.tonic !== undefined ? { tonic: route.tonic } : {})}
              onChange={(notes, tonic) =>
                navigate(
                  { page: "scaleFinder", notes, ...(tonic !== undefined ? { tonic } : {}) },
                  { replace: true },
                )
              }
              onOpen={(scale) =>
                navigate({
                  page: "scale",
                  root: scale.tonic,
                  scaleId: scale.scale.id,
                  ...storedLookupSetup(),
                })
              }
            />
          </>
        ) : (
          <>
            {route.page === "scale" && scaleMode}
            <SavedChoices route={route} onOpen={navigate} />
            <Lookup route={route} onChange={navigate} />
          </>
        )}
      </div>
    </main>
  );
}
