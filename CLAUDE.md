# mtheorizer – arbetsanvisningar

En webapp för att slå upp musikteori. Den är byggd med TypeScript, React och Vite. Testerna körs med Vitest, och produktionsbygget serveras av nginx via docker compose.

## Kommandon

Node finns inte på värddatorn, så allt körs i Docker. Om `docker` inte hittas ligger det i `~/.docker/bin/docker` (Docker Desktop).

| Vad | Kommando |
|-----|----------|
| Starta appen (http://localhost:8080) | `make up` (kör `docker compose up --build -d`) |
| Stoppa | `make down` (kör `docker compose down`) |
| Dev-server med hot reload (http://localhost:5173) | `docker compose --profile dev up dev` |
| Kör testerna | `docker compose run --rm dev npm test` |
| Rök- och skärmbildstester (Playwright, `e2e/`) | `make e2e`; skriv om baselines med `make e2e-update` |
| Typkontroll | `docker compose run --rm dev npm run typecheck` |
| Lint / formattering | `docker compose run --rm dev npm run lint`, `npm run format` (skriver om) och `npm run format:check` |
| Lägga till ett paket | `docker compose run --rm dev npm install <paket>` och sedan `docker compose build dev` |

Om `package.json` har ändrats och dev-servern körs med gamla `node_modules`: `docker compose --profile dev up dev --build --renew-anon-volumes`.

`docker compose build` kör lint, formatteringskontroll, typkontroll och alla tester. Samma bygge körs i CI (`.github/workflows/ci.yml`). Lint-verktygen ligger i `tools/lint/` med eget `package.json` (typescript-eslint stöder inte TS 7); efter ändringar där: `docker compose build dev`. Om något fallerar byggs ingen image.

`make up` bygger alltid om, så den startade appen har med de senaste ändringarna. `Makefile` hittar `docker` även när det bara finns i `~/.docker/bin`. Kör `make` för att se alla kommandon.

## Struktur

- `src/theory/` innehåller ren musikteori utan React. All logik hör hemma här och ska ha enhetstester.
  - `notes.ts`: stavade toner (`Note` = bokstav + förtecken), tonklass, formattering.
  - `intervals.ts`: intervall (bokstavssteg + halvtoner) och `transpose`.
  - `scales.ts`: skalor, antal förtecken i tonartens förtecken och stavning av grundton (`preferredTonicSpelling`, `scaleOnPitchClass`).
  - `chords.ts`: ackordkvaliteter, `buildChord` och `preferredRootSpelling`.
  - `voicing.ts`: placering på tangentbordet (MIDI-nummer). `chordOnKeyboard`/`scaleOnKeyboard` ger `KeyboardTone[]` som `Piano` visar.
  - `fretboard.ts`: gitarrstämning och var tonerna ligger på halsen (sträng + band). `positionsOnNeck` fungerar för både ackord och skalor.
  - `guitarShapes.ts`: utsnitt av halsen på fyra band. `chordShapes` söker spelbara grepp i grundläge, `scalePositions` ger skallägen.
  - `keys.ts`: tonarter, förtecken, kvintcirkeln, närliggande tonarter och diatoniska treklanger.
- `src/i18n/` innehåller gränssnittstexten (`en.ts`, `sv.ts`), `t()` och det valda språket. Språket väljs på inställningssidan, minns i webbläsaren och följer med delade länkar som `lang=sv`.
- `src/components/` innehåller React-komponenter som bara presenterar det teorimodulen räknar fram.
- `docs/` innehåller planeringen (se nedan).

## Konventioner

- **Stava alltid toner.** Representera aldrig en ton som bara en tonklass (0–11) när den ska visas. Gå via `Note` och `transpose` så blir stavningen rätt (E♭–G–B♭, inte D♯–G–A♯).
- Nya ackord, skalor och intervall läggs till som data i teorimodulen, tillsammans med tabelltester som täcker alla 12 grundtoner. De behöver också ett svenskt namn i `src/i18n/theorySv.ts` (tabellerna är typade på id, så det märks vid typkontrollen). Teorins namn följer språket via `theory/names.ts`.
- Kod och kommentarer skrivs på engelska. Planeringsdokumenten skrivs på svenska.
- Gränssnittet finns på engelska och svenska. Ny gränssnittstext läggs som en nyckel i både `src/i18n/en.ts` och `src/i18n/sv.ts` och visas med `t("nyckel")`, inte som en sträng direkt i komponenten. Ett test kräver att `sv` har varje nyckel som `en` har. Skalet (sidhuvud, flikar, inställningssidan) går redan via `t()`. Vyerna har fortfarande engelsk text direkt i koden tills de översätts (X-16d); när en vy ändå ändras, flytta gärna dess text till översättningsfilerna.
- Bas-images i `Dockerfile` är pinnade till exakta versioner. Uppdatera dem medvetet.

## Planering: så arbetar vi

Planeringen ligger i två filer:

- [`docs/ROADMAP.md`](docs/ROADMAP.md) beskriver milstolparna (M1, M2 …), vad var och en ska uppnå och vilken status den har.
- [`docs/BACKLOG.md`](docs/BACKLOG.md) innehåller små uppgifter med ID och acceptanskriterier, under rubrikerna **Pågår / Nästa / Senare / Klart**.

Arbetsflöde för varje uppgift:

1. Ta den översta uppgiften under **Nästa**, om inget annat sägs, och flytta den till **Pågår**.
2. Om den är större än ungefär en session, bryt ner den i flera uppgifter i backloggen först.
3. Implementera med tester. Kör `docker compose build` så att typkontroll och tester går igenom.
4. Bocka av uppgiften, flytta den till **Klart** med datum och uppdatera milstolpens status i ROADMAP om det behövs.
5. Nya idéer och upptäckter läggs under **Senare**, eller som en ny milstolpe i ROADMAP, i stället för att byggas direkt.

När en milstolpe ska påbörjas bryts den först ner i uppgifter under **Nästa**.

## Pull requests

- **Aktivera alltid Auto-fix på varje PR du skapar.** Så fort en PR är öppnad: bind den (`get_status`, och `bind_pr` om den inte redan visas) och slå på Auto-fix, så att CI-fel, mergekonflikter och granskningskommentarer åtgärdas automatiskt.
- Polla eller schemalägg inte CI-kontroller själv. Auto-fix väcker sessionen vid behov.
- Aktivera inte auto-merge om det inte uttryckligen efterfrågas.
