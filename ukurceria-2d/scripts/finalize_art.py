#!/usr/bin/env python3
"""Measuring needs exact ends: trim every sprite so its first / last column IS the object's end.
Also merges the redrawn set `benda2` into `benda`, recolours pita_merah -> pita_biru (same length by
construction) and cuts the hand below the wrist. Run after generate_layers.py (safe to run once per generation)."""
import json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
ROOT = Path(__file__).resolve().parent.parent
L = ROOT / "public/assets/layers"; D = ROOT / "src/data/layers"
b2 = L / "benda2"
if b2.exists():
    for f in b2.glob("*.webp"): shutil.copy(f, L / "benda" / f.name)
    shutil.rmtree(b2); (D / "benda2.json").unlink(missing_ok=True)
(L / "benda/sisir.webp").unlink(missing_ok=True)
r, g, b, a = Image.open(L / "benda/pita_merah.webp").convert("RGBA").split()
Image.merge("RGBA", (Image.blend(g, b, .5), Image.blend(g, r, .35), r, a)).save(L / "benda/pita_biru.webp", quality=90, method=6)
for s in sys.argv[1:] or ["benda", "satuan"]:
    items = {}
    for f in sorted((L / s).glob("*.webp")):
        im = Image.open(f).convert("RGBA")
        if f.stem == "jengkal" and im.height / im.width > .6:
            im = im.crop((0, 0, im.width, round(im.width * .58)))
            fade = np.array(im); n = round(im.height * .2)  # the wrist fades out instead of ending in a hard cut
            fade[-n:, :, 3] = (fade[-n:, :, 3] * np.linspace(1, 0, n)[:, None]).astype(np.uint8); im = Image.fromarray(fade)
        im.putalpha(im.getchannel("A").filter(ImageFilter.MinFilter(3)))
        A = np.array(im)[..., 3] > 110
        xs = np.nonzero(A.sum(0) >= 3)[0]; ys = np.nonzero(A.any(1))[0]
        im = im.crop((xs[0], ys[0], xs[-1] + 1, ys[-1] + 1))
        im.save(f, quality=88, method=6)
        items[f.stem] = {"file": f.name, "w": im.width, "h": im.height}
    text = json.dumps({"set": s, "sheet": True, "items": items}, indent=1)
    (D / f"{s}.json").write_text(text); (L / s / "manifest.json").write_text(text)
    print(s, {k: round(v["h"] / v["w"], 3) for k, v in items.items()})
