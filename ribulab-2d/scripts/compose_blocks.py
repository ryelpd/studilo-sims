#!/usr/bin/env python3
"""
Exact-count Dienes blocks from the generated ten-rod (set `blok`).

The Nano Banana rod (blok/puluhan.webp) has exactly 10 engraved segments on its
top face plus one front face, seen from the front and above. Image models
miscount the 10 x 10 flat and the 10 x 10 x 10 cube, so those are assembled
from the rod instead (which is also how the blocks relate: 10 rods = 1 flat,
10 flats = 1 cube), then recoloured to the place-value colours:

  satuan  = the nearest segment + front face of the rod, recoloured orange
  puluhan = the rod, recoloured to the exact green
  ratusan = 10 rods side by side, recoloured blue
  ribuan  = 10 flats stacked (each one front-face height higher), violet

  python3 scripts/compose_blocks.py
"""
from __future__ import annotations

import colorsys
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "public/assets/layers/blok"
RAW = ROOT / "assets-raw/layers/blok"

# rod geometry measured on the sprite (px of blok/puluhan.webp, 143 x 672)
SEG_NEAR = 493  # top of the nearest top-face segment
FRONT = 568  # top face ends / front face starts

COLORS = {"satuan": "#EA580C", "puluhan": "#16A34A", "ratusan": "#2563EB", "ribuan": "#7C3AED"}
# per colour: (value gain, saturation gain) so every block reads as the same matte plastic
TONE = {"satuan": (1.0, 1.0), "puluhan": (1.0, 1.0), "ratusan": (0.95, 0.92), "ribuan": (0.86, 0.78)}


def recolor(rgba: np.ndarray, hexcol: str, tone: tuple[float, float] = (1.0, 1.0)) -> np.ndarray:
    """Keep the rod's shading (value) but give it the target hue / saturation."""
    r, g, b = (int(hexcol[i : i + 2], 16) / 255 for i in (1, 3, 5))
    th, ts, tv = colorsys.rgb_to_hsv(r, g, b)
    f = rgba[..., :3].astype(np.float32) / 255
    mx = f.max(axis=2)
    mn = f.min(axis=2)
    v = mx
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # the rod's mid green has v≈0.75: map that to the target's value
    v2 = np.clip(v * (tv / 0.72) * tone[0], 0, 1)
    s2 = np.clip(s * (ts / 0.62) * tone[1], 0, 1)
    h = np.full_like(v, th)
    i = np.floor(h * 6).astype(int) % 6
    fr = h * 6 - np.floor(h * 6)
    p = v2 * (1 - s2)
    q = v2 * (1 - fr * s2)
    t = v2 * (1 - (1 - fr) * s2)
    out = np.zeros_like(f)
    for k, (a, b_, c) in enumerate([(v2, t, p), (q, v2, p), (p, v2, t), (p, q, v2), (t, p, v2), (v2, p, q)]):
        m = i == k
        out[..., 0][m] = a[m]
        out[..., 1][m] = b_[m]
        out[..., 2][m] = c[m]
    res = rgba.copy()
    res[..., :3] = (out * 255).astype(np.uint8)
    return res


def clean(rgba: np.ndarray) -> tuple[np.ndarray, int]:
    """Keep only the rod's main blob (drops keying leftovers) and crop to it."""
    import cv2

    a = rgba[..., 3]
    n, lab, stats, _ = cv2.connectedComponentsWithStats((a > 40).astype(np.uint8), 8)
    big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    keep = cv2.dilate((lab == big).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    out = rgba.copy()
    out[..., 3] = np.where(keep, a, 0)
    ys, xs = np.where(out[..., 3] > 40)
    # crop to the solid body: columns that are opaque over most of the height
    solid = (out[..., 3] > 200).sum(axis=0) > 0.8 * (ys.max() - ys.min())
    cx = np.where(solid)[0]
    return out[ys.min() : ys.max() + 1, cx.min() : cx.max() + 1], int(ys.min())


def trim(im: Image.Image) -> Image.Image:
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def main() -> None:
    src = DIR / "puluhan.webp"
    # keep the generated original so re-running never compounds the recolour
    RAW.mkdir(parents=True, exist_ok=True)
    orig = RAW / "puluhan-sprite.png"
    if not orig.exists():
        Image.open(src).convert("RGBA").save(orig)
    rod, y0 = clean(np.array(Image.open(orig).convert("RGBA")))
    h, w = rod.shape[:2]
    seg_near, front = SEG_NEAR - y0, FRONT - y0
    front_h = h - front

    out: dict[str, Image.Image] = {}
    out["puluhan"] = Image.fromarray(recolor(rod, COLORS["puluhan"], TONE["puluhan"]))
    out["satuan"] = trim(Image.fromarray(recolor(rod[seg_near - 2 :], COLORS["satuan"], TONE["satuan"])))

    # flat: 10 rods side by side (a 1 px overlap hides the anti-aliased seams)
    step = w - 2
    flat = Image.new("RGBA", (step * 9 + w, h), (0, 0, 0, 0))
    blue = Image.fromarray(recolor(rod, COLORS["ratusan"], TONE["ratusan"]))
    for k in range(10):
        flat.alpha_composite(blue, (k * step, 0))
    out["ratusan"] = trim(flat)

    # cube: 10 flats, each layer one front-face height higher; draw bottom → top
    vio = np.array(flat)
    vio = Image.fromarray(recolor(vio, COLORS["ribuan"], TONE["ribuan"]))
    cube = Image.new("RGBA", (vio.width, vio.height + front_h * 9), (0, 0, 0, 0))
    for k in range(10):
        layer = vio
        if k < 9:
            # lower layers: a hair darker so each slice edge reads
            arr = np.array(vio).astype(np.float32)
            arr[..., :3] *= 0.97 - 0.004 * (9 - k)
            layer = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
        cube.alpha_composite(layer, (0, front_h * (9 - k)))
    out["ribuan"] = trim(cube)

    man_path = DIR / "manifest.json"
    man = json.loads(man_path.read_text())
    for k, im in out.items():
        if im.width > 760:
            im = im.resize((760, round(im.height * 760 / im.width)), Image.LANCZOS)
        im.save(DIR / f"{k}.webp", "WEBP", quality=88, method=6)
        man["items"][k] = {"file": f"{k}.webp", "w": im.width, "h": im.height}
        print(f"✓ {k}: {im.width}×{im.height}")
    # geometry for the stage (fractions of the sprite height)
    man["geometry"] = {"rodFront": round(front_h / h, 4), "unitFront": round(front_h / (h - seg_near + 2), 4)}
    man_path.write_text(json.dumps(man, indent=1))
    (ROOT / "src/data/layers/blok.json").write_text(json.dumps(man, indent=1))


if __name__ == "__main__":
    main()
