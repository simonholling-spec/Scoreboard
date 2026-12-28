# Kurze Runde
Spielesammlung für zwischendurch, unabhängig vom Quiztesse-Scoreboard im Hauptordner. Kein Build nötig, reine Webseite.

- Aufruf: `https://<github-name>.github.io/<repo>/spiele/`
- Spiele mit echten Karten (Uno, Black Jack): `zaehl.js` zählt nur und verschiebt Chips. Kurs in `KURS` (Chips pro Euro).
- Neues Spiel: Datei in `games/` mit `export async function play(ctx)`, Regeln und Erklärung in `spiele.js`, Eintrag in `sw.js`, Motiv in `PIC` (`blatt.js`).
- Alle Motive (Spielerbilder, Symbole) stehen als SVG in `bild.js`, die Erklärblätter baut `blatt.js`.
- Nach jeder Änderung `VERSION` in `sw.js` hochzählen, sonst zeigen installierte Apps den alten Stand.
- Spiele am eigenen Handy (Kirmes-Rennen, Pferdewetten, Absturz; Technik in `net.js`): URL einer eigenen Firebase Realtime Database in `config.js`. Regeln:

```json
{ "rules": { "rennen": { "$code": { ".read": true, ".write": true } } } }
```

Mitgeliefert: qrcode-generator (MIT), Barlow, Barlow Condensed, Rye (OFL).

## Grafiken
Die Bilder in `art/` sind vorgerendert. Das Pferdemodell stammt von mirada aus „3 Dreams of Black“ (ro.me, über die three.js-Beispiele). Lizenz vor einer kommerziellen Nutzung klären. Holz, Rasen, Sand, Tribüne und Jockey sind selbst erzeugt.
