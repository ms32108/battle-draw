#!/usr/bin/env python3
"""Inline CSS + JS into one self-contained offline HTML file."""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
APP = ROOT / "app"


def main():
    html = (APP / "template.html").read_text(encoding="utf-8")
    css = (APP / "style.css").read_text(encoding="utf-8")
    html = html.replace(
        '<link rel="stylesheet" href="style.css">',
        "<style>\n" + css + "\n</style>",
    )

    def repl(m):
        js = (APP / m.group(1)).read_text(encoding="utf-8")
        return "<script>\n" + js + "\n</script>"

    html = re.sub(r'<script src="([^"]+)"></script>', repl, html)
    out = ROOT / "build" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print("built", out, len(html), "bytes")


if __name__ == "__main__":
    main()
