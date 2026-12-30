#!/usr/bin/env python3
"""Generate the Battle Draw launcher icon (all mipmap densities) with Pillow."""
import math
import pathlib
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "res"
S = 1024  # supersampled working size
INK = (43, 37, 32, 255)
PAPER = (247, 241, 227, 255)
PAPER2 = (239, 230, 211, 255)
GOLD = (255, 208, 68, 255)
GOLD_D = (217, 165, 20, 255)
RED = (224, 84, 75, 255)
RED_D = (165, 48, 42, 255)
BLUE = (74, 125, 224, 255)
BLUE_D = (44, 79, 166, 255)
STEEL = (238, 242, 247, 255)
STEEL_D = (190, 200, 214, 255)


def rot(px, py, ang, cx, cy):
    c, s = math.cos(ang), math.sin(ang)
    return (cx + px * c - py * s, cy + px * s + py * c)


def poly_outline(d, pts, fill, outline=INK, w=16):
    d.polygon(pts, fill=fill)
    d.line(pts + [pts[0]], fill=outline, width=w, joint="curve")


def sword(layer, cx, cy, ang, length, blade_w, flip=False):
    d = ImageDraw.Draw(layer)
    sgn = -1 if flip else 1
    L = length
    # local x runs along blade; y across
    blade = [
        rot(sgn * (L * 0.52), 0, ang, cx, cy),
        rot(sgn * (L * 0.52 - 0.12 * L), -blade_w / 2, ang, cx, cy),
        rot(sgn * (-0.06 * L), -blade_w / 2, ang, cx, cy),
        rot(sgn * (-0.06 * L), blade_w / 2, ang, cx, cy),
        rot(sgn * (L * 0.52 - 0.12 * L), blade_w / 2, ang, cx, cy),
    ]
    poly_outline(d, blade, STEEL, INK, 18)
    # blade centre ridge
    ridge = [rot(sgn * (L * 0.07), 0, ang, cx, cy), rot(sgn * (L * 0.44), 0, ang, cx, cy)]
    d.line(ridge, fill=STEEL_D, width=10)
    # guard
    guard = [
        rot(sgn * (-0.06 * L), -blade_w * 1.55, ang, cx, cy),
        rot(sgn * (-0.15 * L), -blade_w * 1.55, ang, cx, cy),
        rot(sgn * (-0.15 * L), blade_w * 1.55, ang, cx, cy),
        rot(sgn * (-0.06 * L), blade_w * 1.55, ang, cx, cy),
    ]
    poly_outline(d, guard, GOLD, INK, 18)
    # grip
    grip = [
        rot(sgn * (-0.15 * L), -blade_w * 0.42, ang, cx, cy),
        rot(sgn * (-0.36 * L), -blade_w * 0.42, ang, cx, cy),
        rot(sgn * (-0.36 * L), blade_w * 0.42, ang, cx, cy),
        rot(sgn * (-0.15 * L), blade_w * 0.42, ang, cx, cy),
    ]
    poly_outline(d, grip, (138, 90, 44, 255), INK, 18)
    # pommel
    pc = rot(sgn * (-0.4 * L), 0, ang, cx, cy)
    pr = blade_w * 0.62
    d.ellipse([pc[0] - pr, pc[1] - pr, pc[0] + pr, pc[1] + pr], fill=GOLD, outline=INK, width=16)


def banner(d, cx, cy, w, h, side, col, dark):
    # small shield-shaped pennant with ink outline
    x0 = cx - w / 2 * side
    x1 = cx + w / 2 * side
    if x0 > x1:
        x0, x1 = x1, x0
    pts = [(x0, cy - h / 2), (x1, cy - h / 2), (x1, cy + h * 0.05), ((x0 + x1) / 2, cy + h / 2), (x0, cy + h * 0.05)]
    poly_outline(d, pts, col, INK, 18)
    # cross strip
    mx = (x0 + x1) / 2
    d.line([(mx, cy - h / 2 + 14), (mx, cy + h * 0.32)], fill=dark, width=int(w * 0.16))
    d.line([(x0 + w * 0.18, cy - h * 0.08), (x1 - w * 0.18, cy - h * 0.08)], fill=dark, width=int(w * 0.13))


def build():
    img = Image.new("RGBA", (S, S), PAPER)
    d = ImageDraw.Draw(img)
    # soft paper gradient
    for y in range(S):
        t = y / S
        col = tuple(int(PAPER[i] * (1 - t * 0.55) + PAPER2[i] * (t * 0.55)) for i in range(3)) + (255,)
        d.line([(0, y), (S, y)], fill=col)
    # dotted grid
    for gy in range(48, S, 96):
        for gx in range(48, S, 96):
            r = 6
            d.ellipse([gx - r, gy - r, gx + r, gy + r], fill=(90, 72, 52, 42))
    cx = cy = S // 2

    # banners behind the crest
    banner(d, cx - 285, cy + 150, 190, 250, -1, RED, RED_D)
    banner(d, cx + 285, cy + 150, 190, 250, 1, BLUE, BLUE_D)

    # gold crest disc with offset ink shadow
    R = 290
    d.ellipse([cx - R + 14, cy - R + 22, cx + R + 14, cy + R + 22], fill=(43, 37, 32, 70))
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=GOLD, outline=INK, width=24)
    d.ellipse([cx - R + 44, cy - R + 44, cx + R - 44, cy + R - 44], outline=GOLD_D, width=10)

    # crossed swords
    sword(img, cx, cy, math.radians(-45), 640, 62, flip=False)
    sword(img, cx, cy, math.radians(45), 640, 62, flip=True)

    # small sparkles
    for (sx, sy, sr) in [(cx - 330, cy - 290, 26), (cx + 330, cy - 260, 20), (cx + 320, cy + 330, 16)]:
        pts = []
        for k in range(8):
            a = k * math.pi / 4
            rr = sr if k % 2 == 0 else sr * 0.34
            pts.append((sx + math.cos(a) * rr, sy + math.sin(a) * rr))
        poly_outline(d, pts, (255, 255, 255, 235), INK, 10)

    # downsample and write densities
    sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for name, px in sizes.items():
        out_dir = RES / ("mipmap-" + name)
        out_dir.mkdir(parents=True, exist_ok=True)
        im = img.resize((px, px), Image.LANCZOS).convert("RGB")
        im.save(out_dir / "ic_launcher.png", optimize=True)
    # shareable preview
    out = ROOT / "build" / "icon_preview.png"
    img.resize((512, 512), Image.LANCZOS).convert("RGB").save(out)
    print("icons written; preview:", out)


if __name__ == "__main__":
    build()
