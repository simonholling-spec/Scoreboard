# Kurze Runde
Spielesammlung für zwischendurch, unabhängig vom Quiztesse-Scoreboard im Hauptordner. Kein Build nötig, reine Webseite.

- Aufruf: `https://<github-name>.github.io/<repo>/spiele/`
- Neues Spiel: Datei in `games/` mit `export async function play(ctx)`, in `main.js` (Liste `G`) und `sw.js` eintragen.
- Nach jeder Änderung `VERSION` in `sw.js` hochzählen, sonst zeigen installierte Apps den alten Stand.
- Spiele am eigenen Handy (Kirmes-Rennen, Pferdewetten, Absturz; Technik in `net.js`): URL einer eigenen Firebase Realtime Database in `config.js`. Regeln:

```json
{ "rules": { "rennen": { "$code": { ".read": true, ".write": true } } } }
```

Mitgeliefert: Matter.js, qrcode-generator (MIT), Lilita One, Figtree, Rye (OFL).

## Grafiken
Die Bilder in `art/` sind vorgerendert. Das Pferdemodell stammt von mirada aus „3 Dreams of Black“ (ro.me, über die three.js-Beispiele). Lizenz vor einer kommerziellen Nutzung klären. Holz, Rasen, Sand, Tribüne und Jockey sind selbst erzeugt.
