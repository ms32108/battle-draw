# Battle Draw — offline Android app

![Battle Draw preview](dist/preview.png)

A self-contained, fully offline "draw armies and watch them fight" sandbox inspired by
[neal.fun/battle-draw](https://neal.fun/battle-draw/). Not affiliated with or endorsed by
Neal.fun or Neal Agarwal. Every sprite, icon and sound effect is generated in code — no
image, font, audio or network assets are loaded at runtime.

## Download & play

- **Android APK:** [BattleDraw.apk — latest release](https://github.com/ms32108/battle-draw/releases/latest)
  — v1.0.0, ~100 KB, signed, Android 7.0+ (API 24), targets API 34, **no permissions requested**.
- **In a browser:** [ms32108.github.io/battle-draw](https://ms32108.github.io/battle-draw/)
  — the exact same game as one standalone offline HTML file, also in this repo at
  [`dist/BattleDraw.html`](dist/BattleDraw.html).
- **Privacy:** the app and the game make no network requests, show no ads and collect no
  data. The only data stored on the device are two local settings flags (sound on/off and
  whether the hint was dismissed).

## Install the APK

1. On your phone, open the [latest release](https://github.com/ms32108/battle-draw/releases/latest)
   and download `BattleDraw.apk` (or copy it to the phone from a computer).
2. Open it with the file manager and allow "Install unknown apps" for that file manager when
   prompted. It is signed with a self-signed key (APK Signature Scheme v2 + v3), requests no
   permissions, and needs no internet connection.
3. Launch **Battle Draw** from the app drawer. It opens on a ready-made demo battle.

## What you get

- Signed installable Android app (package `com.antigem.battledraw`, min Android 7.0 / API 24,
  target API 34, **no permissions requested**, ~105 KB).
- The exact same game as one standalone HTML file (`dist/BattleDraw.html`) that works offline
  in any modern browser — double-click to play.
- `app/` — readable source (`template.html`, `style.css`, `js/units.js`, `js/audio.js`,
  `js/sprites.js`, `js/engine.js`, `js/ui.js`).
- `android/` — tiny WebView shell (`MainActivity.java`, manifest, resources, launcher icons).
- `tools/` — Pillow icon generator, headless-Chromium test/balance scripts, build helpers.

## Gameplay

1. Pick a tab — **Army**, **Animals**, **Mythical** or **Terrain** — and choose a brush.
2. Tap or drag on the paper field to paint units / terrain. Paint is spaced automatically
   while dragging so you get a line of fighters instead of one blob.
3. They fight on their own. Use **Teams** to switch between:
   - **Team battle (default, highlighted):** left half is RED, right half is BLUE.
   - **Free-for-all:** every unit kind is its own faction (soldiers ally with soldiers, etc.).
4. Toolbar: **Pause** (freeze while you draw), **Sound** (mute toggle), **Eraser** (remove
   units/terrain), **Teams**, **Clear** (tap twice to confirm).

The app opens with a ready-made demo battle (Red knights, archers, mage & cavalry vs Blue
zombies, wolves, bear & dragon) so it is alive from the first second.

### Brushes (21)

- **Army:** Soldier, Archer, Sniper, Grenadier (lobbed AoE bombs), Flamer (cone fire),
  Roman (throws one pilum, then melee), Cavalry (charge bonus), Ninja, Knight (armoured),
  Zombie.
- **Animals:** Wolf, Bear (cleaving claws), Eagle (flying).
- **Mythical:** Dragon (flying fire breath), Giant (sweeping club), Mage (homing orbs),
  Ghost (phases through terrain, dodges).
- **Terrain:** Tree (blocks movement), Rock (blocks movement + shots), Water (blocks ground
  movement), Lava (burn damage, ground units avoid it).

Flying units ignore terrain; ground units route around obstacles; ranged units back away
when crowded; big units knock enemies back. Health bars appear when hurt and a winner banner
pops up when only one faction is left.

### Controls

| Action | Touch / mouse | Keyboard (desktop) |
| --- | --- | --- |
| Paint | tap / drag on field | click / drag |
| Switch tab | tap a tab | `1`–`4` |
| Pause | ⏸ / ▶ button | `Space` |
| Erase mode | eraser button | `E` |
| Teams on/off | Teams button | `T` |
| Mute | speaker button | `M` |
| Clear (desktop) | Clear twice | `C` |

Works in portrait and landscape; layouts adapt to small screens down to 360×640 and 800×360.

## Rebuild from source

Everything builds without Gradle or Android Studio — a plain shell script drives the Android
SDK command-line tools (this is how the released APK was built, on-device in Termux).

Prerequisites: `bash`, JDK 17+, `aapt2`, `d8`, `apksigner`, `zipalign`, `zip`, `python3`.
In Termux: `pkg install openjdk-17 aapt2 d8 apksigner zipalign zip python3`.

The Android platform jar is not vendored — fetch Android 14 (API 34) and place its
`android.jar` at `.build/android.jar`:

```bash
mkdir -p .build
curl -LO https://dl.google.com/android/repository/platform-34-ext7_r03.zip
unzip -j platform-34-ext7_r03.zip '*/android.jar' -d .build/
rm platform-34-ext7_r03.zip
```

Then build:

```bash
python3 tools/make_icon.py     # regenerate launcher icons (needs Pillow)
bash build_apk.sh              # builds dist/BattleDraw.apk and verifies the signature
python3 build_web.py           # builds build/index.html only
```

The first `build_apk.sh` run creates a local signing key in `.build/battledraw.keystore`
and stores a random password in `.build/keystore.pass`. Both are git-ignored; never commit
them. To use your own key/password, set `BATTLEDRAW_KS_PASS` before running. Optional:
`VERSION_CODE` and `VERSION_NAME` override the manifest values.

### Tests (headless Chromium + Node 22, no npm packages)

```bash
python3 build_web.py
node tools/test_battle.mjs "file://$PWD/build/index.html"  # demo battle + screenshots
node tools/simtest.mjs     "file://$PWD/build/index.html"  # fast-forward balance matrix
node tools/test_ui.mjs                                     # touch UI end-to-end test
node tools/verify.mjs                                      # initial state + win banner
```

`tools/cdp.mjs` looks for `chromium-browser` on `PATH` (override with `CHROME_BIN`) and uses
`TMPDIR` for its temporary profile. `tools/simtest.mjs` etc. write screenshots into `build/`.

## Project layout

```
app/                 game source (template.html, style.css, js/*)
android/             WebView app shell + resources (icons in res/mipmap-*)
dist/                BattleDraw.html, preview.png (the APK is attached to Releases)
docs/                GitHub Pages build (copy of BattleDraw.html as index.html)
tools/               cdp.mjs, test scripts, make_icon.py
build_web.py         inlines CSS+JS into one HTML
build_apk.sh         aapt2 -> javac -> d8 -> zipalign -> apksigner
```

## License

[MIT](LICENSE) for the code in this repository. Battle Draw (neal.fun) is a separate project
by Neal Agarwal; this is an original, unaffiliated implementation of a similar paint-and-battle
toy.
