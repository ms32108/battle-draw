# Battle Draw — offline Android app

![Battle Draw](dist/preview.png)

A **port of the real [neal.fun/battle-draw](https://neal.fun/battle-draw/)** packaged as a
fully offline Android app. The game logic, WebGL2 renderer, UI, artwork, icon sheets,
fonts and all recorded sound clips are the original site files — this is not a remake or
inspired clone. Only the network-dependent delivery is replaced with local assets inside
the APK.

Not affiliated with or endorsed by Neal.fun or Neal Agarwal. See [License](#license).

## Download & install

- **Android APK:** [`dist/BattleDraw.apk`](dist/BattleDraw.apk) — version 2.0.0,
  ~3.8 MB, signed (APK Signature Scheme v2 + v3), Android 7.0+ (API 24), target SDK 34,
  **no permissions requested**, needs no internet connection.
- Package: `com.antigem.battledraw`.

Install by opening the APK on a phone and allowing "Install unknown apps" for the file
manager when prompted. Launch **Battle Draw** from the app drawer.

The APK contains the complete game. There is no standalone HTML release: the real game
loads separate engine chunks, icon sheets, fonts and 257 audio files, so those are bundled
as files inside the APK and served locally to the WebView.

### Run the same snapshot in a desktop browser

The `game/` directory is the complete offline site snapshot. Serve it locally (the game
needs WebGL2):

```bash
python3 -m http.server 8765 --directory game
# open http://localhost:8765/battle-draw/
```

## What is included

- `game/` — offline snapshot of the live site:
  - `game/_nuxt/29037b0.js` — current game engine (WebGL2 renderer, simulation, UI),
    byte-identical to the live site's `/_nuxt/29037b0.js`; `ab2f90f.js` is the optional
    WebGPU renderer chunk.
  - `game/_nuxt/` — Nuxt runtime, app chunks, SSR state/payload/manifest, Roboto woff2
    fonts.
  - `game/battle-draw/sounds/` — the real `index.json` plus all 257 MP3 files (87
    non-empty sound keys).
  - `game/battle-draw/icons/` — all 12 icon sheets (`count`, `tool`, `phone-tool`,
    `highlight` at `@1x/@2x/@3x`).
  - `game/battle-draw/logo.svg`, `game/general/logos/default.svg`, `game/favicons/battle-draw.png`
    and bundled Luckiest Guy / Roboto fonts.
  - `game/battle-draw/index.html` — the site HTML/CSS with Google Fonts and analytics
    links replaced by local files and a CSP added.
- `android/` — minimal fullscreen WebView shell (`MainActivity.java`, manifest, resources,
  launcher icons). Requests to `https://appassets.androidplatform.net/` are served from
  `assets/` in the APK via `shouldInterceptRequest()`; no network permission is requested.
- `android/src/com/antigem/battledraw/MainActivity.java` — sets up WebView with JavaScript,
  DOM storage, hardware acceleration, media playback, and serves every game/asset request
  from the APK. URL navigation away from the game is disabled.
- `build_web.py` — validates the snapshot (chunks, fonts, all sound files, all icon
  sheets) and stages it into `build/site/`.
- `build_apk.sh` — no-Gradle Android build: `aapt2` → `javac` → `d8` → `zipalign` →
  `apksigner`, producing `dist/BattleDraw.apk`.
- `app/` — previous implementation (not used by the build; kept for reference).
- `tools/` — helper scripts and the headless-Chromium CDP probe used during development.

### How the offline delivery works

The original page uses these network resources: Google Fonts, Plausible analytics,
Google/Playwire ads, its own ES/webpack chunks, Nuxt payload/manifest, icon sheets and
MP3s. In this port:

- all site assets are served from the APK under the same URL paths;
- external fonts are bundled locally (Luckiest Guy + Roboto woff2);
- Google Fonts/analytics links were removed from the HTML and a strict CSP
  (`default-src 'none'; connect-src 'self'`) blocks external ad/analytics requests;
- no `INTERNET` permission is declared, so the app cannot access the network.

The game itself is unmodified: same engine, simulation, rendering, unit data, input
handling and audio. The app starts directly on the game.

## Rebuild from source

Prerequisites: `bash`, JDK 17+, `aapt2`, `d8`, `apksigner`, `zipalign`, `zip`, `python3`.
In Termux:

```bash
pkg install openjdk-17 aapt2 d8 apksigner zipalign zip python3
```

Place Android 14 (API 34) `android.jar` at `.build/android.jar`:

```bash
mkdir -p .build
curl -LO https://dl.google.com/android/repository/platform-34-ext7_r03.zip
unzip -j platform-34-ext7_r03.zip '*/android.jar' -d .build/
rm platform-34-ext7_r03.zip
```

Then build:

```bash
python3 build_web.py          # validate game/ and stage build/site/
bash build_apk.sh             # build + sign dist/BattleDraw.apk
```

The first `build_apk.sh` run creates a local signing key in `.build/battledraw.keystore`
and stores a random password in `.build/keystore.pass`. Both are git-ignored; never commit
them. To use your own password, set `BATTLEDRAW_KS_PASS` before running. Optional:
`VERSION_CODE` and `VERSION_NAME` override the manifest values.

The APK is built for API 24+ and verified with:

```bash
apksigner verify --print-certs --verbose dist/BattleDraw.apk
```

## Notes on testing

The game requires WebGL2 (and optionally WebGPU). At runtime the game reports
`"This game needs WebGL2, which this browser does not support."` on browsers or
environments without WebGL2. On this build machine the headless Chromium test browser has
no WebGL2/WebGPU support, so interactive rendering could not be captured here; the full
Nuxt boot, game component mount, all 257 MP3 fetches and all 12 icon sheet loads were
verified over the local snapshot server, and the APK contains every staged asset
byte-for-byte. On a real Android WebView with hardware WebGL2 the engine follows the same
code path as the live site.

## License

The build wrapper in this repository is provided under [MIT](LICENSE). Battle Draw and all
bundled game code, artwork, fonts, icons, audio and other assets remain the property of
their original author (Neal Agarwal / Neal.fun) and are included only to preserve an
offline copy of the exact game. This project is not affiliated with or endorsed by
Neal.fun.
