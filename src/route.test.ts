import { describe, expect, it } from "vitest";
import {
  type ChordRoute,
  type Route,
  type ScaleRoute,
  defaultChordRoute,
  defaultCircleRoute,
  defaultProgressionRoute,
  formatLegacyChordRoute,
  formatLocation,
  formatRoute,
  namingOfHash,
  parseRoute,
  withNaming,
  withLanguage,
  languageOfHash,
  storedLanguage,
  parseRouteStrict,
  shareUrl,
  chordLabelsOfHash,
  storedChordLabels,
} from "./route";
import { hashOf } from "./saved";
import {
  CHORD_QUALITY_IDS,
  CIRCLE_OF_FIFTHS,
  MAX_PRESSED_KEYS,
  PIANO_HIGHEST,
  PIANO_LOWEST,
  type KeyMode,
  PROGRESSIONS,
  PROGRESSION_IDS,
  PROGRESSION_TAGS,
  sortProgressionTags,
  SCALES,
  type ScaleId,
  type ChordSpec,
  availableQualities,
  chordSymbolFor,
  STRING_INSTRUMENT_IDS,
  commonSpellings,
  identifyQuality,
  TONALITY_IDS,
  isPentatonicTonality,
  key,
  tonality,
  tonalitySpellings,
  borrowedDegrees,
  secondaryTargets,
  keysAt,
  normalizeSpec,
  noteEquals,
  note,
  preferredTonicSpelling,
  specOf,
  tuningFor,
} from "./theory";

const PITCH_CLASSES = Array.from({ length: 12 }, (_, pc) => pc);

function expectSame(actual: Route, expected: Route) {
  expect(actual.page).toBe(expected.page);
  if (actual.page === "circle" && expected.page === "circle") {
    expect(actual.key.mode).toBe(expected.key.mode);
    expect(noteEquals(actual.key.tonic, expected.key.tonic)).toBe(true);
  } else if (actual.page === "progression" && expected.page === "progression") {
    expect(actual.id).toBe(expected.id);
    expect(noteEquals(actual.tonic, expected.tonic)).toBe(true);
  } else if (
    (actual.page === "chord" || actual.page === "scale") &&
    (expected.page === "chord" || expected.page === "scale")
  ) {
    expect(noteEquals(actual.root, expected.root)).toBe(true);
    expect(actual.instrument).toBe(expected.instrument);
    if (actual.page === "chord" && expected.page === "chord") {
      expect(actual.spec).toEqual(expected.spec);
      expect(actual.inversion).toBe(expected.inversion);
    }
    if (actual.page === "scale" && expected.page === "scale")
      expect(actual.scaleId).toBe(expected.scaleId);
  }
}

describe("formatRoute", () => {
  it("writes chords as #/<root>/<quality>", () => {
    expect(formatRoute({ ...defaultChordRoute(), root: note("D", -1) })).toBe(
      "#/Db/major?on=piano",
    );
    expect(
      formatRoute({ ...defaultChordRoute("guitar"), root: note("C", 1), spec: specOf("minor7") }),
    ).toBe("#/Cs/minor?with=7&on=guitar");
  });

  it("writes the inversion only for the piano", () => {
    expect(formatRoute({ ...defaultChordRoute(), inversion: 2 })).toBe("#/C/major?on=piano&inv=2");
    expect(formatRoute({ ...defaultChordRoute("guitar"), inversion: 2 })).toBe(
      "#/C/major?on=guitar",
    );
  });

  it("writes scales and circle keys", () => {
    expect(
      formatRoute({
        page: "scale",
        root: note("A"),
        scaleId: "naturalMinor",
        instrument: "guitar",
      }),
    ).toBe("#/A/scale/naturalMinor?on=guitar");
    expect(formatRoute({ page: "circle", key: key(note("B", -1), "major") })).toBe(
      "#/circle/Bb/major",
    );
  });
});

describe("parseRoute", () => {
  it("opens the chord a link names", () => {
    expectSame(parseRoute("#/Db/major"), { ...defaultChordRoute(), root: note("D", -1) });
    expectSame(parseRoute("#/F#/minor?on=guitar"), {
      ...defaultChordRoute("guitar"),
      root: note("F", 1),
      spec: specOf("minor"),
    });
  });

  it("uses the remembered instrument when the link does not say", () => {
    expectSame(parseRoute("#/C/major", "guitar"), defaultChordRoute("guitar"));
    expectSame(parseRoute("#/C/major?on=piano", "guitar"), defaultChordRoute("piano"));
  });

  it.each([
    "",
    "#",
    "#/",
    "#/H/major",
    "#/c/major",
    "#/Cx/major",
    "#/C",
    "#/C/nonsense",
    "#/C/toString",
    "#/C/scale",
    "#/C/scale/bebop",
    "#/C/major/extra/parts?on=sitar",
    "#/%E0%A4%A/major",
    "#garbage",
  ])("falls back to C major for %j", (hash) => {
    expectSame(parseRoute(hash), defaultChordRoute());
  });

  it("ignores a bad inversion", () => {
    for (const inv of ["-1", "4", "1.5", "x"]) {
      expect(parseRoute(`#/C/major?inv=${inv}`)).toMatchObject({ inversion: 0 });
    }
  });

  it("links to the chord finder", () => {
    expect(formatRoute({ page: "identify" })).toBe("#/identify");
    expect(parseRoute("#/identify")).toEqual({ page: "identify" });
    expect(parseRouteStrict("#/identify")).toEqual({ page: "identify" });
  });

  it("keeps the instrument, pressed frets and fret window of the chord finder in the link", () => {
    expect(formatRoute({ page: "identify", instrument: "guitar" })).toBe("#/identify?on=guitar");
    for (const instrument of STRING_INSTRUMENT_IDS) {
      const strings = tuningFor(instrument).strings.length;
      const frets = Array.from({ length: strings }, (_, i) => ({ string: i + 1, fret: i * 4 }));
      for (const route of [
        { page: "identify" as const, instrument },
        { page: "identify" as const, instrument, frets },
        { page: "identify" as const, instrument, frets, from: 13 },
        { page: "identify" as const, instrument, from: 13 },
      ]) {
        expect(parseRoute(formatRoute(route))).toEqual(route);
        expect(parseRouteStrict(formatRoute(route))).toEqual(route);
      }
    }
    expect(
      formatRoute({
        page: "identify",
        instrument: "guitar",
        frets: [
          { string: 5, fret: 14 },
          { string: 6, fret: 0 },
        ],
        from: 13,
      }),
    ).toBe("#/identify?on=guitar&frets=5.14,6.0&from=13");
  });

  it("keeps the pressed piano keys of the chord finder in the link", () => {
    expect(formatRoute({ page: "identify", keys: [60, 64, 67] })).toBe("#/identify?keys=60,64,67");
    expect(formatRoute({ page: "identify", keys: [] })).toBe("#/identify");
    for (let midi = PIANO_LOWEST; midi <= PIANO_HIGHEST; midi++) {
      const route = { page: "identify" as const, keys: [midi] };
      expect(parseRoute(formatRoute(route))).toEqual(route);
    }
    const two = { page: "identify" as const, keys: [36, 48, 52, 55, 59, 62, 64, 67, 71, 74] };
    expect(parseRouteStrict(formatRoute(two))).toEqual(two);
    // Out of order, twice, off the piano or past the limit: repaired, never broken.
    expect(parseRoute("#/identify?keys=67,60,64,60,200,x")).toEqual({
      page: "identify",
      keys: [60, 64, 67],
    });
    expect(parseRoute("#/identify?keys=1,2,3")).toEqual({ page: "identify" });
    const many = Array.from({ length: 30 }, (_, i) => 40 + i);
    expect(parseRoute(`#/identify?keys=${many.join(",")}`)).toEqual({
      page: "identify",
      keys: many.slice(0, MAX_PRESSED_KEYS),
    });
    // The keys belong to the piano: a neck link drops them.
    expect(parseRoute("#/identify?on=guitar&keys=60,64")).toEqual({
      page: "identify",
      instrument: "guitar",
    });
    expect(formatRoute({ page: "identify", instrument: "guitar", keys: [60] })).toBe(
      "#/identify?on=guitar",
    );
  });

  it("repairs a chord finder link that does not fit its instrument", () => {
    // The piano has no neck, so the frets and window are dropped.
    expect(parseRoute("#/identify?on=piano&frets=1.0&from=13")).toEqual({ page: "identify" });
    expect(parseRoute("#/identify?frets=1.0")).toEqual({ page: "identify" });
    expect(parseRoute("#/identify?on=harp")).toEqual({ page: "identify" });
    expect(parseRoute("#/identify?on=ukulele&frets=5.3,2.1,9.9&from=7")).toEqual({
      page: "identify",
      instrument: "ukulele",
      frets: [{ string: 2, fret: 1 }],
    });
  });

  it("links to the Tonnetz with a triad selected", () => {
    const route = { page: "tonnetz", root: note("E", -1), mode: "minor" } as const;
    expect(formatRoute(route)).toBe("#/tonnetz/Eb/minor");
    expect(parseRoute("#/tonnetz/Eb/minor")).toEqual(route);
    expect(parseRouteStrict("#/tonnetz/Eb/minor")).toEqual(route);
    expect(parseRoute("#/tonnetz/Cs/major")).toEqual({
      page: "tonnetz",
      root: note("C", 1),
      mode: "major",
    });
  });

  it("keeps the chain and the marked key in the Tonnetz link", () => {
    const route = {
      page: "tonnetz",
      root: note("C"),
      mode: "major",
      chain: ["P", "L", "R"],
      area: key(note("F", 1), "minor"),
    } as const;
    expect(formatRoute(route)).toBe("#/tonnetz/C/major?chain=PLR&key=Fs-minor");
    expect(parseRoute("#/tonnetz/C/major?chain=PLR&key=Fs-minor")).toEqual(route);
    const plain = { page: "tonnetz", root: note("C"), mode: "major" };
    for (const query of ["chain=PLX", `chain=${"P".repeat(25)}`, "chain=", "key=Ds-major", "key=C"])
      expect(parseRoute(`#/tonnetz/C/major?${query}`)).toEqual(plain);
  });

  it("falls back to C major on the Tonnetz for a broken link", () => {
    const fallback = { page: "tonnetz", root: note("C"), mode: "major" };
    expect(parseRoute("#/tonnetz")).toEqual(fallback);
    expect(parseRoute("#/tonnetz/H/major")).toEqual(fallback);
    expect(parseRoute("#/tonnetz/C/dorian")).toEqual(fallback);
    expect(parseRouteStrict("#/tonnetz/C")).toBeUndefined();
  });

  it("links to the key-signature quiz", () => {
    expect(formatRoute({ page: "quiz" })).toBe("#/quiz");
    expect(parseRoute("#/quiz")).toEqual({ page: "quiz" });
    expect(parseRouteStrict("#/quiz")).toEqual({ page: "quiz" });
  });

  it("carries the seed and what to practise in the key-signature quiz link", () => {
    expect(formatRoute({ page: "quiz", seed: 42 })).toBe("#/quiz?seed=42");
    const route = { page: "quiz", seed: 42, keys: "minor", upTo: 4 } as const;
    expect(formatRoute(route)).toBe("#/quiz?seed=42&keys=minor&upto=4");
    expect(parseRoute("#/quiz?seed=42&keys=minor&upto=4")).toEqual(route);
    expect(parseRouteStrict("#/quiz?seed=42&keys=minor&upto=4")).toEqual(route);
    expect(formatRoute({ page: "quiz", upTo: 0 })).toBe("#/quiz?upto=0");
    expect(parseRoute("#/quiz?upto=0")).toEqual({ page: "quiz", upTo: 0 });
    expect(parseRoute("#/quiz?keys=major")).toEqual({ page: "quiz", keys: "major" });
  });

  it.each(["major", "minor"] as const)("round-trips the %s keys with every limit", (keys) => {
    for (let upTo = 0; upTo <= 6; upTo++) {
      const route = { page: "quiz", seed: 7, keys, upTo } as const;
      expect(parseRoute(formatRoute(route))).toEqual(route);
    }
  });

  it("ignores what makes no sense in the key-signature quiz link", () => {
    expect(parseRoute("#/quiz?seed=abc&keys=both&upto=x")).toEqual({ page: "quiz" });
    expect(parseRoute("#/quiz?seed=-1&upto=-1")).toEqual({ page: "quiz" });
    expect(parseRoute("#/quiz?seed=99999999999")).toEqual({ page: "quiz" });
    // Seven accidentals is no limit at all, and more than that is nonsense.
    expect(parseRoute("#/quiz?upto=7")).toEqual({ page: "quiz" });
    expect(parseRoute("#/quiz?upto=12")).toEqual({ page: "quiz" });
    // The options belong to the key-signature quiz alone.
    expect(parseRoute("#/quiz/spelling?keys=minor&upto=2")).toEqual({
      page: "quiz",
      mode: "spelling",
    });
    expect(parseRoute("#/quiz/other?seed=3")).toEqual({ page: "quiz" });
  });

  it("links to the spelling drill with its seed and groups", () => {
    expect(formatRoute({ page: "quiz", mode: "spelling" })).toBe("#/quiz/spelling");
    expect(formatRoute({ page: "quiz", mode: "spelling", seed: 42 })).toBe(
      "#/quiz/spelling?seed=42",
    );
    const route = {
      page: "quiz",
      mode: "spelling",
      seed: 42,
      groups: ["triads", "scales"],
    } as const;
    expect(formatRoute(route)).toBe("#/quiz/spelling?seed=42&groups=triads,scales");
    expect(parseRoute(formatRoute(route))).toEqual(route);
    expect(parseRouteStrict("#/quiz/spelling")).toEqual({ page: "quiz", mode: "spelling" });
  });

  it("ignores a bad seed and unknown or complete groups in a drill link", () => {
    expect(parseRoute("#/quiz/spelling?seed=abc")).toEqual({ page: "quiz", mode: "spelling" });
    expect(parseRoute("#/quiz/spelling?seed=-1")).toEqual({ page: "quiz", mode: "spelling" });
    expect(parseRoute("#/quiz/spelling?seed=99999999999")).toEqual({
      page: "quiz",
      mode: "spelling",
    });
    expect(parseRoute("#/quiz/spelling?groups=nonsense")).toEqual({
      page: "quiz",
      mode: "spelling",
    });
    // Groups come back in their usual order.
    expect(parseRoute("#/quiz/spelling?groups=scales,sevenths,nonsense")).toEqual({
      page: "quiz",
      mode: "spelling",
      groups: ["sevenths", "scales"],
    });
    // Naming every group is the same as naming none.
    expect(
      parseRoute(
        "#/quiz/spelling?groups=triads,sixths,sevenths,ninths,elevenths,thirteenths,added,scales",
      ),
    ).toEqual({ page: "quiz", mode: "spelling" });
    expect(parseRoute("#/quiz/other")).toEqual({ page: "quiz" });
  });

  it("links to the listening drill with its seed, level and inversions", () => {
    expect(formatRoute({ page: "quiz", mode: "listening" })).toBe("#/quiz/listening");
    const route = {
      page: "quiz",
      mode: "listening",
      seed: 7,
      level: "sevenths",
      inversions: true,
    } as const;
    expect(formatRoute(route)).toBe("#/quiz/listening?seed=7&level=sevenths&inversions=1");
    expect(parseRoute(formatRoute(route))).toEqual(route);
    // The default level is left out of the link and out of what is read back.
    expect(formatRoute({ page: "quiz", mode: "listening", level: "triads" })).toBe(
      "#/quiz/listening",
    );
    expect(parseRoute("#/quiz/listening?level=triads")).toEqual({
      page: "quiz",
      mode: "listening",
    });
    expect(parseRoute("#/quiz/listening?seed=abc&level=nonsense&inversions=2")).toEqual({
      page: "quiz",
      mode: "listening",
    });
  });

  it("keeps the Camelot wheel in the circle link", () => {
    const route = { page: "circle", key: key(note("A"), "minor"), camelot: true } as const;
    expect(formatRoute(route)).toBe("#/circle/A/minor?camelot=1");
    expect(parseRoute("#/circle/A/minor?camelot=1")).toEqual(route);
    for (let position = 0; position < 12; position++) {
      for (const mode of ["major", "minor"] as const) {
        for (const k of keysAt(position, mode)) {
          const withWheel = { page: "circle", key: k, camelot: true } as const;
          expect(parseRouteStrict(formatRoute(withWheel))).toEqual(withWheel);
        }
      }
    }
    for (const off of ["", "?camelot=0", "?camelot=yes"]) {
      expect(parseRoute(`#/circle/A/minor${off}`)).toEqual({ page: "circle", key: route.key });
    }
  });

  it("keeps the scale finder's tonic in the link, for all 12 tonics", () => {
    for (let tonic = 0; tonic < 12; tonic++) {
      const notes = [(tonic + 5) % 12, tonic, (tonic + 7) % 12];
      const route = { page: "scaleFinder", notes, tonic } as const;
      expect(formatRoute(route)).toBe(`#/scale-finder?notes=${notes.join(",")}&tonic=${tonic}`);
      expect(parseRouteStrict(formatRoute(route))).toEqual(route);
    }
    // A tonic that is not one of the notes is left out.
    expect(parseRoute("#/scale-finder?notes=0,4,7&tonic=2")).toEqual({
      page: "scaleFinder",
      notes: [0, 4, 7],
    });
  });

  it("keeps the spelling drill's order and the missed questions in the link", () => {
    for (const order of ["root", "inversions"] as const) {
      const route = {
        page: "quiz",
        mode: "spelling",
        seed: 7,
        groups: ["triads"],
        order,
        missed: true,
      } as const;
      expect(formatRoute(route)).toBe(
        `#/quiz/spelling?seed=7&groups=triads&order=${order}&missed=1`,
      );
      expect(parseRouteStrict(formatRoute(route))).toEqual(route);
    }
    expect(parseRoute("#/quiz/spelling?seed=7&order=any&missed=yes")).toEqual({
      page: "quiz",
      mode: "spelling",
      seed: 7,
    });
    const keys = { page: "quiz", seed: 3, keys: "minor", missed: true } as const;
    expect(formatRoute(keys)).toBe("#/quiz?seed=3&keys=minor&missed=1");
    expect(parseRouteStrict(formatRoute(keys))).toEqual(keys);
  });

  it("keeps the key panel's topic and the mirror axis in the circle link", () => {
    const route = {
      page: "circle",
      key: key(note("C"), "major"),
      camelot: true,
      topic: "mirror",
      axis: "tonic",
    } as const;
    expect(formatRoute(route)).toBe("#/circle/C/major?camelot=1&topic=mirror&axis=tonic");
    expect(parseRoute(formatRoute(route))).toEqual(route);
    for (const topic of ["nearby", "dominants", "borrowed", "mirror"] as const) {
      for (let position = 0; position < 12; position++) {
        for (const mode of ["major", "minor"] as const) {
          for (const k of keysAt(position, mode)) {
            const r = { page: "circle", key: k, topic, axis: "root" } as const;
            expect(parseRouteStrict(formatRoute(r))).toEqual(r);
          }
        }
      }
    }
    // The defaults and anything unknown are left out.
    for (const query of ["?topic=chords&axis=fifth", "?topic=nonsense&axis=sideways"]) {
      expect(parseRoute(`#/circle/C/major${query}`)).toEqual({
        page: "circle",
        key: key(note("C"), "major"),
      });
    }
  });

  it("keeps a mirrored progression in the progression link", () => {
    for (const mirror of ["fifth", "tonic", "root"] as const) {
      for (const pc of PITCH_CLASSES) {
        const tonic = preferredTonicSpelling(pc, SCALES.major);
        const route = { page: "progression", tonic, id: "pop", mirror } as const;
        expect(formatRoute(route)).toContain(`mirror=${mirror}`);
        expect(parseRouteStrict(formatRoute(route))).toEqual(route);
      }
    }
    expect(parseRoute("#/progression/C/pop?mirror=sideways")).toEqual({
      page: "progression",
      tonic: note("C"),
      id: "pop",
    });
  });

  it("falls back to C major on the circle for a bad circle link", () => {
    for (const hash of ["#/circle", "#/circle/Cs/foo", "#/circle/Ds/major", "#/circle/H/minor"]) {
      expectSame(parseRoute(hash), defaultCircleRoute());
    }
  });

  it("round-trips every root, quality, scale and circle key", () => {
    const routes: Route[] = [];
    for (const pc of PITCH_CLASSES) {
      for (const root of commonSpellings(pc)) {
        for (const quality of CHORD_QUALITY_IDS) {
          routes.push({
            page: "chord",
            root,
            spec: specOf(quality),
            inversion: 1,
            instrument: "piano",
          });
        }
        for (const scaleId of Object.keys(SCALES) as ScaleId[]) {
          routes.push({ page: "scale", root, scaleId, instrument: "guitar" });
        }
      }
    }
    for (const mode of ["major", "minor"] as KeyMode[]) {
      for (let position = 0; position < CIRCLE_OF_FIFTHS.length; position++) {
        for (const k of keysAt(position, mode)) routes.push({ page: "circle", key: k });
      }
    }
    for (const id of PROGRESSION_IDS) {
      for (const pc of PITCH_CLASSES) {
        for (const tonic of tonalitySpellings(pc, PROGRESSIONS[id].tonality)) {
          routes.push({ page: "progression", tonic, id });
        }
      }
    }
    expect(routes.length).toBeGreaterThan(600);
    for (const route of routes) expectSame(parseRoute(formatRoute(route)), route);
  });
});

describe("compare links", () => {
  const minorA = { root: note("A"), spec: normalizeSpec({ base: "minor", qualities: [] }) };

  it("write the second chord after the first", () => {
    expect(formatRoute({ ...defaultChordRoute(), vs: minorA })).toBe(
      "#/C/major?on=piano&vs=A-minor",
    );
    expect(
      formatRoute({
        ...defaultChordRoute(),
        vs: { root: note("E", -1), spec: { base: "minor", qualities: ["7", "9"] } },
      }),
    ).toBe("#/C/major?on=piano&vs=Eb-minor&vsw=7,9");
  });

  it("read both chords back, for every root of the second chord", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const root of commonSpellings(pc)) {
        const route: ChordRoute = {
          ...defaultChordRoute("guitar"),
          root: note("D", -1),
          spec: specOf("minor7"),
          vs: { root, spec: { base: "major", qualities: ["maj7"] } },
        };
        const back = parseRoute(formatRoute(route));
        expect(back).toMatchObject({ page: "chord", spec: route.spec });
        const vs = (back as ChordRoute).vs;
        expect(vs && noteEquals(vs.root, root)).toBe(true);
        expect(vs?.spec).toEqual(route.vs?.spec);
      }
    }
  });

  it("write the scale the chord is held against", () => {
    expect(
      formatRoute({
        ...defaultChordRoute(),
        vs: minorA,
        vsScale: { tonic: note("A"), scaleId: "dorian" },
      }),
    ).toBe("#/C/major?on=piano&vs=A-minor&vsscale=A-dorian");
  });

  it("read the scale back, for every spelling of all 12 tonics and every scale", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const tonic of commonSpellings(pc)) {
        for (const scaleId of Object.keys(SCALES) as ScaleId[]) {
          const route: ChordRoute = {
            ...defaultChordRoute("guitar"),
            vsScale: { tonic, scaleId },
          };
          const back = parseRoute(formatRoute(route)) as ChordRoute;
          expect(back.vsScale && noteEquals(back.vsScale.tonic, tonic)).toBe(true);
          expect(back.vsScale?.scaleId).toBe(scaleId);
        }
      }
    }
  });

  it("ignore a scale that makes no sense", () => {
    for (const bad of ["H-major", "A", "A-nonsense", "-major"]) {
      expect((parseRoute(`#/C/major?vsscale=${bad}`) as ChordRoute).vsScale).toBeUndefined();
    }
  });

  it("ignore a second chord that makes no sense", () => {
    expect((parseRoute("#/C/major?vs=H-minor") as ChordRoute).vs).toBeUndefined();
    expect((parseRoute("#/C/major?vs=A") as ChordRoute).vs).toBeUndefined();
    expect((parseRoute("#/C/major?vs=A-nonsense") as ChordRoute).vs).toBeUndefined();
    expect(parseRoute("#/C/major?vs=A-minor")).toMatchObject({ vs: minorA });
  });
});

describe("a chord marked in a scale", () => {
  it("goes into the scale's link and back, on every root", () => {
    for (const pc of PITCH_CLASSES) {
      const root = preferredTonicSpelling(pc, SCALES.mixolydian);
      const route: Route = {
        page: "scale",
        root,
        scaleId: "mixolydian",
        instrument: "piano",
        over: { root, spec: { base: "major", qualities: ["7"] } },
      };
      expect(parseRouteStrict(formatRoute(route))).toEqual(route);
    }
    expect(formatRoute(parseRoute("#/C/scale/lydian?on=piano&over=C-major&overw=maj7"))).toBe(
      "#/C/scale/lydian?on=piano&over=C-major&overw=maj7",
    );
  });

  it("is left out when it names no chord", () => {
    for (const over of ["H-major", "C", "C-nonsense", ""]) {
      expect(parseRoute(`#/C/scale/lydian?on=piano&over=${over}`)).toEqual({
        page: "scale",
        root: note("C"),
        scaleId: "lydian",
        instrument: "piano",
      });
    }
  });

  it("is not part of a saved scale", () => {
    const route = parseRoute("#/C/scale/lydian?on=piano&over=C-major&overw=maj7") as ScaleRoute;
    expect(hashOf(route)).toBe("#/C/scale/lydian?on=piano");
  });
});

describe("progression links", () => {
  it("writes the key's tonic and the progression", () => {
    expect(formatRoute({ page: "progression", tonic: note("A", -1), id: "pop" })).toBe(
      "#/progression/Ab/pop",
    );
    expect(formatRoute({ page: "progression", tonic: note("F", 1), id: "aeolian" })).toBe(
      "#/progression/Fs/aeolian",
    );
  });

  it("reads them back", () => {
    expect(parseRoute("#/progression/Ab/pop")).toEqual({
      page: "progression",
      tonic: note("A", -1),
      id: "pop",
    });
    expect(parseRoute("#/progression/E/blues")).toMatchObject({ page: "progression", id: "blues" });
  });

  it("falls back to I–V–vi–IV in C for a bad link", () => {
    for (const hash of [
      "#/progression",
      "#/progression/C",
      "#/progression/C/nonsense",
      "#/progression/H/pop",
      "#/progression/Ds/pop",
      "#/progression/Bs/aeolian",
    ]) {
      expect(parseRoute(hash), hash).toEqual(defaultProgressionRoute());
    }
  });

  it("keeps the finder's keywords and tonality in the link", () => {
    const route = {
      page: "progression" as const,
      tonic: note("C"),
      id: "pop" as const,
      tags: ["jazz", "sad"] as const,
      only: "dorian" as const,
    };
    const hash = formatRoute(route);
    expect(hash).toBe(
      `#/progression/C/pop?tags=${sortProgressionTags(["jazz", "sad"]).join(",")}&in=dorian`,
    );
    expect(parseRoute(hash)).toEqual({ ...route, tags: sortProgressionTags(["jazz", "sad"]) });
    for (const tag of PROGRESSION_TAGS) {
      const one = {
        page: "progression" as const,
        tonic: note("C"),
        id: "pop" as const,
        tags: [tag],
      };
      expect(parseRouteStrict(formatRoute(one))).toEqual(one);
    }
    for (const only of TONALITY_IDS) {
      const one = { page: "progression" as const, tonic: note("C"), id: "pop" as const, only };
      // No finished progression is pentatonic, so the filter leaves those out.
      const back = parseRouteStrict(formatRoute(one));
      if (isPentatonicTonality(only)) expect(back).not.toHaveProperty("only");
      else expect(back).toEqual(one);
    }
  });

  it("keeps the half-diminished leading-tone chords, alone and with a filter", () => {
    const half = {
      page: "progression" as const,
      tonic: note("E", -1),
      id: "pop" as const,
      leading: "halfDiminished" as const,
    };
    expect(formatRoute(half)).toBe("#/progression/Eb/pop?lt=half");
    expect(parseRouteStrict(formatRoute(half))).toEqual(half);
    const filtered = { ...half, tags: ["jazz" as const], only: "dorian" as const };
    expect(formatRoute(filtered)).toBe("#/progression/Eb/pop?tags=jazz&in=dorian&lt=half");
    expect(parseRouteStrict(formatRoute(filtered))).toEqual(filtered);
    // Anything else is the default, fully diminished.
    expect(parseRoute("#/progression/C/pop?lt=full")).toEqual({
      page: "progression",
      tonic: note("C"),
      id: "pop",
    });
  });

  it("ignores keywords and tonalities it does not know", () => {
    expect(parseRoute("#/progression/C/pop?tags=jazz,banana&in=klingon")).toEqual({
      page: "progression",
      tonic: note("C"),
      id: "pop",
      tags: ["jazz"],
    });
    expect(parseRoute("#/progression/C/pop?tags=banana")).toEqual({
      page: "progression",
      tonic: note("C"),
      id: "pop",
    });
  });

  it("checks the tonic against the progression's mode: D♯ minor is a key, D♯ major is not", () => {
    expect(parseRouteStrict("#/progression/Ds/aeolian")).toMatchObject({ page: "progression" });
    expect(parseRouteStrict("#/progression/Ds/pop")).toBeUndefined();
    expect(parseRouteStrict("#/progression/Bs/aeolian")).toBeUndefined();
    expect(parseRouteStrict("#/progression/Cs/pop")).toMatchObject({ page: "progression" });
  });
});

describe("guitar options", () => {
  it("writes tuning and hand to the link only for the guitar, and only when not default", () => {
    const guitar = { ...defaultChordRoute("guitar"), tuning: "dropD", left: true } as const;
    expect(formatRoute(guitar)).toBe("#/C/major?on=guitar&tuning=dropD&hand=left");
    expect(formatRoute({ ...guitar, tuning: "standard", left: false })).toBe("#/C/major?on=guitar");
    expect(formatRoute({ ...guitar, instrument: "piano" })).toBe("#/C/major?on=piano");
  });

  it("reads them back, ignoring unknown tunings", () => {
    expect(parseRoute("#/D/major?on=guitar&tuning=dadgad&hand=left")).toMatchObject({
      tuning: "dadgad",
      left: true,
    });
    const bad = parseRoute("#/D/scale/major?on=guitar&tuning=banjo");
    expect(bad).not.toHaveProperty("tuning");
    expect(parseRoute("#/D/major?on=piano&tuning=dropD")).not.toHaveProperty("tuning");
  });
});

describe("tone display", () => {
  it("writes the choice to the link, for both instruments and for scales", () => {
    expect(formatRoute({ ...defaultChordRoute(), show: "intervals" })).toBe(
      "#/C/major?on=piano&show=intervals",
    );
    expect(formatRoute({ ...defaultChordRoute("guitar"), tuning: "dropD", show: "steps" })).toBe(
      "#/C/major?on=guitar&tuning=dropD&show=steps",
    );
    expect(
      formatRoute({
        page: "scale",
        root: note("D"),
        scaleId: "dorian",
        instrument: "piano",
        show: "none",
      }),
    ).toBe("#/D/scale/dorian?on=piano&show=none");
  });

  it("leaves old links as they were: no show in the link, none in the route", () => {
    expect(formatRoute(defaultChordRoute())).toBe("#/C/major?on=piano");
    expect(parseRoute("#/C/major?on=piano")).not.toHaveProperty("show");
    expect(parseRoute("#/Db/minor7?on=piano&inv=1")).not.toHaveProperty("show");
    expect(parseRoute("#/A/scale/naturalMinor?on=piano")).not.toHaveProperty("show");
  });

  it("reads every display back and ignores unknown ones", () => {
    for (const show of ["names", "intervals", "steps", "none"] as const) {
      expect(parseRoute(`#/C/major?on=piano&show=${show}`)).toMatchObject({ show });
      expect(parseRoute(`#/G/scale/major?on=guitar&show=${show}`)).toMatchObject({ show });
    }
    expect(parseRoute("#/C/major?on=piano&show=degrees")).not.toHaveProperty("show");
    expect(parseRoute("#/C/major?on=piano&show=")).not.toHaveProperty("show");
  });

  it("round-trips link → route → link, whatever the order of the parameters", () => {
    for (const link of [
      "#/C/major?on=piano&show=intervals",
      "#/Eb/minor?with=7&on=piano&inv=1&show=steps",
      "#/D/major?on=guitar&tuning=dropD&hand=left&show=none",
      "#/F/scale/lydian?on=guitar&show=names",
    ]) {
      expect(formatRoute(parseRoute(link))).toBe(link);
    }
    expect(formatRoute(parseRoute("#/C/major?show=intervals&on=piano"))).toBe(
      "#/C/major?on=piano&show=intervals",
    );
  });

  it("keeps the display for the other instrument", () => {
    const piano = parseRoute("#/C/major?on=piano&show=intervals") as ChordRoute;
    expect(formatRoute({ ...piano, instrument: "guitar" })).toBe(
      "#/C/major?on=guitar&show=intervals",
    );
  });
});

describe("octave on the piano", () => {
  it("writes an octave other than middle C's to the link, for chords and scales", () => {
    expect(formatRoute({ ...defaultChordRoute(), octave: 3 })).toBe("#/C/major?on=piano&oct=3");
    expect(formatRoute({ ...defaultChordRoute(), octave: 4 })).toBe("#/C/major?on=piano");
    expect(
      formatRoute({
        page: "scale",
        root: note("G"),
        scaleId: "major",
        instrument: "piano",
        show: "steps",
        octave: 2,
      }),
    ).toBe("#/G/scale/major?on=piano&show=steps&oct=2");
  });

  it("reads every octave back on every root, and ignores others", () => {
    for (let pc = 0; pc < 12; pc++) {
      for (const root of commonSpellings(pc)) {
        for (const octave of [2, 3, 5] as const) {
          const route: ChordRoute = { ...defaultChordRoute(), root, octave };
          expect(parseRoute(formatRoute(route))).toEqual(route);
        }
      }
    }
    for (const bad of ["4", "1", "6", "x", ""]) {
      expect(parseRoute(`#/C/major?on=piano&oct=${bad}`)).not.toHaveProperty("octave");
    }
  });
});

const chordRoute = (spec: ChordSpec, extra: Partial<ChordRoute> = {}): ChordRoute => ({
  ...defaultChordRoute(),
  spec,
  ...extra,
});

describe("chords built from a base chord and qualities", () => {
  it("writes the base chord and the qualities", () => {
    expect(formatRoute(chordRoute({ base: "minor", qualities: ["7", "9"] }))).toBe(
      "#/C/minor?with=7,9&on=piano",
    );
    expect(
      formatRoute(chordRoute({ base: "diminished", qualities: ["7"] }, { inversion: 1 })),
    ).toBe("#/C/diminished?with=7&on=piano&inv=1");
    expect(formatRoute(chordRoute({ base: "sus4", qualities: [] }))).toBe("#/C/sus4?on=piano");
  });

  it("reads them back", () => {
    expect(parseRoute("#/C/minor?with=7,9")).toMatchObject({
      page: "chord",
      spec: { base: "minor", qualities: ["7", "9"] },
    });
    expect(parseRoute("#/Eb/major?with=7,flat5,flat9&on=guitar")).toMatchObject({
      spec: { base: "major", qualities: ["7", "flat5", "flat9"] },
      instrument: "guitar",
    });
  });

  it("normalizes combinations that do not fit and ignores unknown qualities", () => {
    // flat5 on a minor chord would be diminished, 9 needs a seventh.
    expect(parseRoute("#/C/minor?with=flat5,9")).toMatchObject({
      spec: { base: "minor", qualities: [] },
    });
    expect(parseRoute("#/C/power?with=7")).toMatchObject({
      spec: { base: "power", qualities: [] },
    });
    expect(parseRoute("#/C/major?with=7,banana,,13")).toMatchObject({
      spec: { base: "major", qualities: ["7", "13"] },
    });
  });

  it("opens links from before the chord builder as the same chord", () => {
    for (const id of CHORD_QUALITY_IDS) {
      expect(parseRoute(`#/Db/${id}?on=piano`)).toMatchObject({ spec: normalizeSpec(specOf(id)) });
    }
    expect(parseRoute("#/C/dominant7Sharp9")).toMatchObject({
      spec: { base: "major", qualities: ["7", "sharp9"] },
    });
    expect(parseRoute("#/Cs/minor7?on=piano&inv=2")).toMatchObject({
      spec: { base: "minor", qualities: ["7"] },
      inversion: 2,
    });
  });

  it("writes the older link for named chords only", () => {
    expect(formatLegacyChordRoute(chordRoute(specOf("dominant7Sharp9")))).toBe(
      "#/C/dominant7Sharp9?on=piano",
    );
    expect(
      formatLegacyChordRoute(chordRoute({ base: "major", qualities: ["7", "flat5", "flat9"] })),
    ).toBe(undefined);
  });

  it("round-trips link → spec → link for every named chord and a sample of free ones", () => {
    const specs: ChordSpec[] = CHORD_QUALITY_IDS.map(specOf);
    specs.push(
      { base: "major", qualities: ["7", "flat5", "flat9"] },
      { base: "minor", qualities: ["7", "13", "flat9"] },
      { base: "augmented", qualities: ["maj7", "9"] },
      { base: "sus4", qualities: ["7", "13", "flat9"] },
      { base: "diminished", qualities: ["dim7"] },
    );
    for (const spec of specs) {
      const route = chordRoute(spec, { root: note("F", 1), inversion: 2 });
      const hash = formatRoute(route);
      expect(parseRoute(hash)).toEqual({ ...route, spec: normalizeSpec(spec) });
      expect(formatRoute(parseRoute(hash))).toBe(hash);
    }
    expect(identifyQuality({ base: "major", qualities: ["7", "flat5", "flat9"] })).toBeUndefined();
  });

  it("reaches every spec a base chord offers through its link", () => {
    for (const base of [
      "major",
      "minor",
      "diminished",
      "augmented",
      "sus2",
      "sus4",
      "power",
    ] as const) {
      const spec: ChordSpec = { base, qualities: [] };
      for (const quality of availableQualities(spec)) {
        const withOne = normalizeSpec({ base, qualities: [quality] });
        expect(parseRoute(formatRoute(chordRoute(withOne)))).toMatchObject({ spec: withOne });
      }
    }
    expect(chordSymbolFor(note("C"), { base: "minor", qualities: ["7", "9"] })).toBe("Cm9");
  });

  it("parseRouteStrict rejects links that name nothing", () => {
    expect(parseRouteStrict("#/C/nonsense")).toBeUndefined();
    expect(parseRouteStrict("#/H/major")).toBeUndefined();
    expect(parseRouteStrict("#/circle/Ds/major")).toBeUndefined();
    expect(parseRouteStrict("#/C/major")).toMatchObject({ page: "chord" });
  });
});

describe("build links", () => {
  const cMajor = tonality(note("C"), "major");

  it("writes the tonality and the chords", () => {
    expect(
      formatRoute({
        page: "build",
        tonality: tonality(note("A", -1), "major"),
        steps: [
          { degree: 1, size: "triad" },
          { degree: 5, size: "seventh" },
        ],
      }),
    ).toBe("#/build/Ab/major?c=1,5s");
    expect(
      formatRoute({ page: "build", tonality: tonality(note("F", 1), "naturalMinor"), steps: [] }),
    ).toBe("#/build/Fs/minor");
    expect(
      formatRoute({
        page: "build",
        tonality: tonality(note("D"), "dorian"),
        steps: [{ degree: 1, size: "seventh" }],
      }),
    ).toBe("#/build/D/dorian?c=1s");
  });

  it("reads every tonality and a list back", () => {
    const lists = [[], [1], [1, 5, 6, 4], [2, 5, 1], [7, 6, 5, 4, 3, 2, 1]];
    for (const id of TONALITY_IDS) {
      for (const pc of PITCH_CLASSES) {
        for (const tonic of tonalitySpellings(pc, id)) {
          for (const degrees of lists) {
            const steps = degrees.map((degree, i) => ({
              degree,
              size: i % 2 === 0 ? ("triad" as const) : ("seventh" as const),
            }));
            const route: Route = { page: "build", tonality: tonality(tonic, id), steps };
            expect(parseRouteStrict(formatRoute(route))).toEqual(route);
          }
        }
      }
    }
  });

  it("reads borrowed chords and secondary dominants back in every key", () => {
    for (const id of ["major", "naturalMinor"] as const) {
      for (const pc of PITCH_CLASSES) {
        for (const tonic of tonalitySpellings(pc, id)) {
          const t = tonality(tonic, id);
          const steps = [
            { degree: 1, size: "triad" as const },
            ...borrowedDegrees(t).map((degree) => ({
              degree,
              size: "seventh" as const,
              from: "borrowed" as const,
            })),
            ...secondaryTargets(t)
              .slice(0, 3)
              .map((degree) => ({ degree, size: "seventh" as const, from: "secondary" as const })),
          ];
          const route: Route = { page: "build", tonality: t, steps };
          expect(parseRouteStrict(formatRoute(route))).toEqual(route);
        }
      }
    }
    expect(
      formatRoute({
        page: "build",
        tonality: tonality(note("C"), "major"),
        steps: [
          { degree: 1, size: "triad" },
          { degree: 6, size: "triad", from: "borrowed" },
          { degree: 2, size: "seventh", from: "secondary" },
        ],
      }),
    ).toBe("#/build/C/major?c=1,b6,v5/2");
  });

  it("leaves out the chords a tonality lacks", () => {
    // D dorian borrows nothing, and nothing points at its diminished vi°.
    expect(parseRoute("#/build/D/dorian?c=1,b6,v5/6,v5/4")).toEqual({
      page: "build",
      tonality: tonality(note("D"), "dorian"),
      steps: [
        { degree: 1, size: "triad" },
        { degree: 4, size: "seventh", from: "secondary" },
      ],
    });
    // C major borrows no I from itself.
    expect(parseRoute("#/build/C/major?c=b1,5")).toMatchObject({
      steps: [{ degree: 5, size: "triad" }],
    });
  });

  it("reads old minor links as natural minor", () => {
    expect(parseRoute("#/build/A/minor?c=1,6")).toEqual({
      page: "build",
      tonality: tonality(note("A"), "naturalMinor"),
      steps: [
        { degree: 1, size: "triad" },
        { degree: 6, size: "triad" },
      ],
    });
  });

  it("falls back to an empty progression for chords that make no sense", () => {
    for (const hash of [
      "#/build/G/major?c=9",
      "#/build/G/major?c=1,,5",
      "#/build/G/major?c=x",
      "#/build/G/major?c=1s7",
    ]) {
      expect(parseRoute(hash), hash).toEqual({
        page: "build",
        tonality: tonality(note("G"), "major"),
        steps: [],
      });
      expect(parseRouteStrict(hash), hash).toBeUndefined();
    }
  });

  it("falls back to an empty progression in C major for a bad tonality", () => {
    for (const hash of [
      "#/build",
      "#/build/C",
      "#/build/C/bebopDominant",
      "#/build/H/major",
      "#/build/Ds/major",
      "#/build/Cs/lydian",
    ]) {
      expect(parseRoute(hash), hash).toEqual({ page: "build", tonality: cMajor, steps: [] });
      expect(parseRouteStrict(hash), hash).toBeUndefined();
    }
  });
});

describe("note names in the link", () => {
  it("reads names=h and names=do, and takes anything else as English", () => {
    expect(namingOfHash("#/C/major?names=h")).toBe("german");
    expect(namingOfHash("#/C/major?on=guitar&names=do")).toBe("solfege");
    expect(namingOfHash("#/C/major?names=x")).toBe("english");
    expect(namingOfHash("#/C/major")).toBeUndefined();
  });

  it("writes the naming last, replaces an old one and leaves English out", () => {
    expect(withNaming("#/C/major", "german")).toBe("#/C/major?names=h");
    expect(withNaming("#/C/major?on=guitar&tune=E2,A2", "solfege")).toBe(
      "#/C/major?on=guitar&tune=E2,A2&names=do",
    );
    expect(withNaming("#/C/major?names=h&on=guitar", "english")).toBe("#/C/major?on=guitar");
    expect(withNaming("#/C/major?names=h", "english")).toBe("#/C/major");
  });

  it("leaves the route itself alone", () => {
    expect(parseRoute("#/Bb/major?names=h")).toEqual(parseRoute("#/Bb/major"));
  });
});

describe("settings left out of the address", () => {
  const guitar = (hash: string) =>
    parseRoute(hash, {
      instrument: "guitar",
      neck: { instrument: "guitar", tuning: "dropD", left: true },
    });

  it("writes chords and scales without the instrument, neck and tone display", () => {
    const route = parseRoute("#/C/minor?with=7&on=guitar&tuning=dropD&hand=left&show=intervals");
    expect(formatRoute(route)).toBe(
      "#/C/minor?with=7&on=guitar&tuning=dropD&hand=left&show=intervals",
    );
    expect(formatLocation(route)).toBe("#/C/minor?with=7");
    expect(formatLocation(parseRoute("#/C/major?on=piano&inv=1&oct=3"))).toBe(
      "#/C/major?inv=1&oct=3",
    );
    expect(formatLocation(parseRoute("#/A/scale/dorian?on=custom&tune=E4,B3,G3"))).toBe(
      "#/A/scale/dorian",
    );
  });

  it("reads an address without settings as the settings say", () => {
    expect(guitar("#/C/minor?with=7")).toEqual(
      parseRoute("#/C/minor?with=7&on=guitar&tuning=dropD&hand=left"),
    );
    // A link that names its instrument is shown on that one, as it says.
    expect(guitar("#/C/minor?on=piano")).toEqual(parseRoute("#/C/minor?on=piano"));
    expect(guitar("#/C/minor?on=ukulele")).toEqual(parseRoute("#/C/minor?on=ukulele"));
  });

  it("writes 'What chord is this?' on a neck as neck=1, the neck set up in the settings", () => {
    const route = parseRoute("#/identify?on=guitar&tuning=dropD&frets=5.2,6.0&from=13");
    expect(formatLocation(route)).toBe("#/identify?neck=1&frets=5.2,6.0&from=13");
    expect(guitar("#/identify?neck=1&frets=5.2,6.0&from=13")).toEqual(route);
    expect(formatLocation(parseRoute("#/identify?keys=60,64,67"))).toBe("#/identify?keys=60,64,67");
  });

  it("leaves views without settings as they are", () => {
    for (const hash of [
      "#/circle/Bb/major?camelot=1",
      "#/progression/C/pop?lt=half",
      "#/settings",
    ]) {
      expect(formatLocation(parseRoute(hash))).toBe(hash);
    }
  });

  it("puts Nashville numbers into the link to share a progression, and takes them from one", () => {
    window.localStorage.setItem("mtheorizer.chordLabels", "nashville");
    window.history.replaceState(null, "", "#/progression/C/pop");
    expect(shareUrl()).toBe(`${window.location.origin}/#/progression/C/pop?nums=1`);
    window.history.replaceState(null, "", "#/C/major");
    expect(shareUrl()).not.toContain("nums");
    window.localStorage.clear();
    expect(storedChordLabels()).toBe("names");
    expect(chordLabelsOfHash("#/progression/C/pop?nums=1")).toBe("nashville");
    expect(chordLabelsOfHash("#/progression/C/pop?nums=0")).toBe("names");
    expect(chordLabelsOfHash("#/progression/C/pop")).toBeUndefined();
    expect(formatLocation(parseRoute("#/progression/C/pop?nums=1"))).toBe("#/progression/C/pop");
  });

  it("puts the remembered settings into the link to share", () => {
    window.localStorage.setItem("mtheorizer.instrument", "guitar");
    window.localStorage.setItem(
      "mtheorizer.neck",
      JSON.stringify({ instrument: "guitar", tuning: "dropD", left: true }),
    );
    window.localStorage.setItem("mtheorizer.show", "intervals");
    window.localStorage.setItem("mtheorizer.noteNames", "german");
    window.history.replaceState(null, "", "#/C/minor?with=7");
    expect(shareUrl()).toBe(
      `${window.location.origin}/#/C/minor?with=7&on=guitar&tuning=dropD&hand=left&show=intervals&names=h`,
    );
  });

  it("puts the language into the link to share, after the note names", () => {
    window.localStorage.setItem("mtheorizer.noteNames", "german");
    window.localStorage.setItem("mtheorizer.language", "sv");
    window.history.replaceState(null, "", "#/C/major");
    expect(shareUrl()).toBe(`${window.location.origin}/#/C/major?on=piano&names=h&lang=sv`);
  });
});

describe("language in links", () => {
  it("reads lang= from a link", () => {
    expect(languageOfHash("#/C/major")).toBeUndefined();
    expect(languageOfHash("#/C/major?on=guitar")).toBeUndefined();
    expect(languageOfHash("#/C/major?lang=sv")).toBe("sv");
    expect(languageOfHash("#/C/major?lang=en")).toBe("en");
    expect(languageOfHash("#/C/major?lang=xx")).toBeUndefined();
    expect(languageOfHash("#/C/major?langx=sv")).toBeUndefined();
  });

  it("writes lang= last, and none for English", () => {
    expect(withLanguage("#/C/major", "sv")).toBe("#/C/major?lang=sv");
    expect(withLanguage("#/C/major?on=guitar&tune=E2,A2", "sv")).toBe(
      "#/C/major?on=guitar&tune=E2,A2&lang=sv",
    );
    expect(withLanguage("#/C/major?lang=sv&on=guitar", "en")).toBe("#/C/major?on=guitar");
    expect(withLanguage("#/C/major?lang=sv", "en")).toBe("#/C/major");
  });

  it("remembers English when nothing is stored, or something unknown", () => {
    expect(storedLanguage()).toBe("en");
    window.localStorage.setItem("mtheorizer.language", "xx");
    expect(storedLanguage()).toBe("en");
    window.localStorage.setItem("mtheorizer.language", "sv");
    expect(storedLanguage()).toBe("sv");
  });
});
