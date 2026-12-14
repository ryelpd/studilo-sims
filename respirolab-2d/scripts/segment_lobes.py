"""Cut the five lung lobes out of the colour-coded Nano Banana base of set anim-bronkus.

The base paints each lobe a different flat pastel (pink upper, peach middle, lavender lower),
so the lobes are segmented by colour instead of by separate edit calls (those overlapped).
Pixels inside a lung that are not lobe colour (outlines, bronchioles) take the nearest lobe.
Run after `generate_layers.py anim-bronkus`; it rewrites the five lobe layers in its manifest.
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage

import generate_layers as gl

ROOT = Path(__file__).resolve().parent.parent
SET = "anim-bronkus"
OUT = ROOT / "public/assets/layers" / SET
MAN = ROOT / "src/data/layers" / f"{SET}.json"

man = json.loads((OUT / "manifest.json").read_text())
W, H = man["width"], man["height"]
base = np.array(Image.open(ROOT / "assets-raw/layers" / SET / "base.png").convert("RGB").resize((W, H), Image.LANCZOS))
lab = cv2.cvtColor(base, cv2.COLOR_RGB2LAB).astype(np.float32)
SEEDS = {
    "pink": [(252, 209, 216), (240, 182, 192), (246, 196, 205)],
    "peach": [(253, 217, 183), (246, 202, 162)],
    "lav": [(227, 228, 248), (187, 170, 206), (208, 202, 232)],
}
to_lab = lambda v: cv2.cvtColor(np.uint8([[v]]), cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)
dist = np.stack([np.min([np.linalg.norm(lab - to_lab(c), axis=2) for c in cs], 0) for cs in SEEDS.values()], -1)
cls = dist.argmin(-1)
# the bronchial tree is cream (close to peach): never use it as a colour seed
tree = next(l for l in man["layers"] if l["id"] == "cabang")
tree_m = np.zeros((H, W), bool)
tx, ty, tw, th = tree["bbox"]
tree_m[ty : ty + th, tx : tx + tw] = np.array(Image.open(OUT / tree["file"]).convert("RGBA"))[..., 3] > 30
tree_m = cv2.dilate(tree_m.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
near_white = base.min(-1) > 240
confident = (dist.min(-1) < 20) & ~tree_m & ~near_white

# lung silhouettes: everything non-white, holes filled, minus the trachea column above the carina
ink = base.min(-1) < 249  # background is pure white; lung highlights are not
lung = ndimage.binary_fill_holes(cv2.morphologyEx(ink.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)))
lung[: int(0.42 * H), int(0.455 * W) : int(0.545 * W)] = False
lung = ndimage.binary_opening(lung, np.ones((5, 5)))
heart = next(l for l in man["layers"] if l["id"] == "jantung")
mid = W // 2

lobes = {
    "kanan_atas": (slice(0, mid), 0),
    "kanan_tengah": (slice(0, mid), 1),
    "kanan_bawah": (slice(0, mid), 2),
    "kiri_atas": (slice(mid, W), 0),
    "kiri_bawah": (slice(mid, W), 2),
}
labels = np.full((H, W), -1)
# the light pleura rim along the lung edge is pink-ish: no seeds there, it takes the lobe it borders
inner = cv2.erode(lung.astype(np.uint8), np.ones((31, 31), np.uint8)) > 0
for side in (slice(0, mid), slice(mid, W)):
    seed = np.zeros((H, W), bool)
    seed[:, side] = confident[:, side]
    seed &= inner
    # nearest confident lobe colour for every lung pixel of this side
    _, (iy, ix) = ndimage.distance_transform_edt(~seed, return_indices=True)
    lab_side = cls[iy, ix]
    m = np.zeros((H, W), bool)
    m[:, side] = lung[:, side]
    lab_side = ndimage.median_filter(np.where(m, lab_side, -1), size=7)
    labels[m] = lab_side[m]

for lid, (side, c) in lobes.items():
    m = np.zeros((H, W), bool)
    m[:, side] = labels[:, side] == c
    # keep the biggest piece, smooth the cut a little
    n, comp = cv2.connectedComponents(m.astype(np.uint8))
    if n > 2:
        sizes = ndimage.sum(m, comp, range(1, n))
        m = comp == (1 + int(np.argmax(sizes)))
    m = ndimage.binary_fill_holes(m)
    a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.0)
    rgba = np.dstack([base, (a * 255).astype(np.uint8)])
    info = gl.describe(rgba, None)
    bx, by, bw, bh = info["bbox"]
    Image.fromarray(rgba[by : by + bh, bx : bx + bw], "RGBA").save(OUT / f"{lid}.webp", quality=88, method=6)
    entry = {"id": lid, "file": f"{lid}.webp", **info, "registration": {"segmented": "colour"}}
    man["layers"] = [entry if l["id"] == lid else l for l in man["layers"]]
    print(f"✓ {lid}: bbox {info['bbox']}, {int(m.sum())} px")

text = json.dumps(man, indent=1)
(OUT / "manifest.json").write_text(text)
MAN.write_text(text)
