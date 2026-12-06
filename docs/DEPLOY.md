# Deploy av mtheorizer till Cloudflare Pages

## Cloudflare (kräver din inloggning)

- [ ] Skapa ett Cloudflare-konto om du inte redan har ett.
- [ ] Skapa ett Pages-projekt `mtheorizer` av typen **Direct Upload** (inte Git-koppling), så att det bara är GitHub Actions som deployar.
- [ ] Skapa en API-token med behörigheten *Account → Cloudflare Pages → Edit* och notera ditt Account ID.
- [ ] Lägg in `CLOUDFLARE_API_TOKEN` och `CLOUDFLARE_ACCOUNT_ID` som secrets i GitHub-repot (Settings → Secrets and variables → Actions).

## Kodändringar (en PR)

- [ ] **Backlogg:** lägg till uppgiften (t.ex. X-24 "Deploy till Cloudflare Pages") med acceptanskriterier och flytta den till **Pågår**.
- [ ] **`Dockerfile`:** lägg till ett exportsteg `FROM scratch AS dist` med `COPY --from=build /app/dist /`, så att CI kan plocka ut exakt det bygge som har gått igenom lint, typkontroll och tester.
- [ ] **`public/_headers`:** samma cache-regler som i `nginx.conf`:

  ```
  /assets/*
    Cache-Control: public, max-age=31536000, immutable
  /sw.js
    Cache-Control: no-cache
  /manifest.webmanifest
    Content-Type: application/manifest+json
    Cache-Control: no-cache
  /
    Cache-Control: no-cache
  /index.html
    Cache-Control: no-cache
  ```

  Använd ingen `/*`-regel. Cloudflare slår ihop matchande regler, så `no-cache` skulle då hamna även på `/assets/`.
- [ ] **`.github/workflows/ci.yml`:** lägg till ett jobb `deploy` med `needs: docker-build` som bara körs vid push till `main`. Jobbet bygger targetet `dist` med `outputs: type=local,dest=dist` (cachen från första jobbet återanvänds) och kör `cloudflare/wrangler-action@v3` med `pages deploy dist --project-name=mtheorizer`. Lägg också till `concurrency`, så att två deployer inte krockar.
- [ ] **README:** en kort sektion om var appen finns och hur deployen går till.
- [ ] **CLAUDE.md:** nämn att merge till `main` deployar och att `_headers` och `nginx.conf` ska hållas i synk.
- [ ] Kör `docker compose build` så att allt fortfarande går igenom lokalt.

## Verifiering efter första deployen

- [ ] Appen laddas på `mtheorizer.pages.dev` och delningslänkar (`#/Db/major…`) öppnar rätt vy.
- [ ] Svarshuvudena stämmer (`curl -I` mot `/sw.js`, `/` och en fil under `/assets/`).
- [ ] Service workern registreras, appen går att installera som PWA och fungerar offline efter en omladdning.
- [ ] MIDI-ingången hittas i Chrome.
- [ ] Gör en liten ändring och kontrollera att en ny deploy når en redan installerad app vid nästa besök.
- [ ] Bocka av uppgiften, flytta den till **Klart** med datum och uppdatera X i ROADMAP.

## Senare (valfritt)

- [ ] Egen domän i Pages-projektet.
- [ ] Förhandsversioner av PR:er med `--branch=<pr-branch>`.
