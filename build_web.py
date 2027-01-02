#!/usr/bin/env python3
"""Validate and stage the offline port of the original Battle Draw web game.

The source in game/ is an offline snapshot of the live neal.fun/battle-draw
web build (the exact Nuxt/WebGL game, fonts, icon sheets and recorded sound
clips) with only the network-dependent boot pieces replaced by local files.
"""
import json
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent
GAME = ROOT / "game"
OUT = ROOT / "build" / "site"


def check(condition, message):
    if not condition:
        print("ERROR: " + message, file=sys.stderr)
        raise SystemExit(1)


def validate():
    index = GAME / "battle-draw" / "index.html"
    check(index.is_file(), "missing game/battle-draw/index.html")
    html = index.read_text(encoding="utf-8")
    check("fonts.googleapis.com" not in html, "external Google Fonts link still present")
    check("plausible.neal.fun" not in html, "analytics script still present")

    css = (GAME / "fonts" / "luckiest-guy.css").read_text(encoding="utf-8")
    for name in ("LuckiestGuy-latin.woff2", "LuckiestGuy-latin-ext.woff2"):
        check("/fonts/" + name in css, "font CSS does not reference " + name)
        check((GAME / "fonts" / name).is_file(), "missing font " + name)

    for rel in (
        "_nuxt/cf30338.js",
        "_nuxt/29037b0.js",
        "_nuxt/ab2f90f.js",
        "_nuxt/14fab13.js",
        "_nuxt/67e9ec7.js",
        "_nuxt/6cdce86.js",
        "_nuxt/d8d2113.js",
        "_nuxt/f9400ac.js",
        "_nuxt/abff827.js",
        "_nuxt/3244436.js",
        "_nuxt/static/1798038759/battle-draw/state.js",
        "_nuxt/static/1798038759/battle-draw/payload.js",
        "_nuxt/static/1798038759/manifest.js",
        "_nuxt/fonts/Roboto-Light.76fcea7.woff2",
        "_nuxt/fonts/Roboto-Medium.3ac5d40.woff2",
        "_nuxt/fonts/Roboto-Bold.a65527f.woff2",
        "battle-draw/logo.svg",
        "general/logos/default.svg",
        "favicons/battle-draw.png",
    ):
        check((GAME / rel).is_file(), "missing asset " + rel)

    sounds_dir = GAME / "battle-draw" / "sounds"
    index_json = sounds_dir / "index.json"
    check(index_json.is_file(), "missing sounds/index.json")
    sounds = json.loads(index_json.read_text(encoding="utf-8"))
    missing = []
    for files in sounds.values():
        for filename in files:
            if not (sounds_dir / filename).is_file():
                missing.append(filename)
    check(not missing, "missing sound files: " + ", ".join(missing[:8]))

    for slot in ("count", "tool", "phone-tool", "highlight"):
        for density in (1, 2, 3):
            name = "%s@%dx.webp" % (slot, density)
            check((GAME / "battle-draw" / "icons" / name).is_file(),
                  "missing icon sheet " + name)


def main():
    validate()
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(GAME, OUT)
    count = sum(1 for _ in OUT.rglob("*") if _.is_file())
    print("staged", OUT, count, "files")


if __name__ == "__main__":
    main()
