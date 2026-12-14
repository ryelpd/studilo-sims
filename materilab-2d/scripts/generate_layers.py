#!/usr/bin/env python3
"""
Layered illustration generator (Nano Banana 3 = Gemini `gemini-nano-banana-3`).

  python3 scripts/generate_layers.py <set>              # generate what is missing
  python3 scripts/generate_layers.py <set> paru rusuk   # regenerate these layers
  python3 scripts/generate_layers.py <set> --rebase     # new base image (all layers redone)
  python3 scripts/generate_layers.py <set> --process    # only re-key / re-register cached raws

Config: scripts/layers/<set>.json
  {
    "aspect": "3:4", "size": "2K", "outWidth": 1200,
    "base": "<prompt for the complete composed picture>",
    "layers": [
      { "id": "tubuh", "prompt": "<what to keep>", "register": "silhouette" },
      { "id": "paru",  "prompt": "<what to keep>", "centerline": "vertical" },
      ...                                  # register: "color" (default) | "silhouette" | "none"
    ]
  }

How it works
  1. The base picture is generated once (cached in assets-raw/layers/<set>/base.png).
  2. Each layer = an edit of the base: "keep only X, same framing, everything else
     flat magenta #FF00FF". Cached raw PNGs live in assets-raw/ (git-ignored).
  3. Magenta is keyed out (soft edge + de-spill), speckles removed.
  4. The layer is registered to the base (best scale + shift) so the stack lines up.
  5. Output: public/assets/layers/<set>/<id>.webp (transparent, cropped to the layer's
     bbox) + manifest.json (same folder; copy in src/data/layers/<set>.json):
       { width, height, base, layers: [{ id, file, bbox: [x, y, w, h], centroid,
         mask: {w, h, bits} (coarse full-canvas hit mask), centerline? }], anchors }
     All coordinates are pixels of the output canvas (width × height). Layers are
     listed in config order = back-to-front draw order.
  A layer with "plate": true is a full opaque variant of the base (no magenta keying).
  Optional "baseRef": "<other set>" sends that set's base as a reference (same character).
  Optional "anchors": { "mouth": { "layer": "mulut", "at": "centroid|center|top|bottom|left|right" } }

The API key is read from GOOGLE_AI_STUDIO_KEY or ../.env and never printed.
"""
from __future__ import annotations

import base64
import json
import os
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODEL = "gemini-nano-banana-3"
MAGENTA = np.array([255, 0, 255], dtype=np.float32)
MASK_W = 200

EDIT_SUFFIX = (
    " Keep the exact same canvas, framing, position, size, proportions and drawing style as the reference image "
    "so this layer lines up pixel-perfectly when stacked on the original. Replace EVERYTHING else with a perfectly "
    "flat solid pure magenta background color #FF00FF (no shading, no shadows, no gradients, no white). NO text."
)

PLATE_SUFFIX = (
    " Keep the exact same canvas, framing, position, size, proportions, colors and drawing style as the reference "
    "image; change ONLY what is asked so the picture lines up pixel-perfectly with the original. NO text."
)


def api_key() -> str:
    if os.environ.get("GOOGLE_AI_STUDIO_KEY"):
        return os.environ["GOOGLE_AI_STUDIO_KEY"]
    for p in (ROOT / ".env", ROOT.parent / ".env"):
        if p.exists():
            m = re.search(r"^GOOGLE_AI_STUDIO_KEY=(.+)$", p.read_text(), re.M)
            if m:
                return m.group(1).strip().strip("\"'")
    sys.exit("GOOGLE_AI_STUDIO_KEY not found")


def call(parts: list, aspect: str, size: str, key: str) -> bytes:
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect, "imageSize": size}},
    }
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(
                f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                data=json.dumps(body).encode(),
                headers={"x-goog-api-key": key, "Content-Type": "application/json"},
            )
            d = json.load(urllib.request.urlopen(req, timeout=300))
            for p in d["candidates"][0]["content"]["parts"]:
                if "inlineData" in p:
                    return base64.b64decode(p["inlineData"]["data"])
            last = RuntimeError("no image in response")
        except Exception as e:  # noqa: BLE001 - retry on any API error
            last = e
    raise RuntimeError(f"generation failed: {last}")


# ---------------------------------------------------------------- keying ----

def key_magenta(rgb: np.ndarray) -> np.ndarray:
    """RGB uint8 → RGBA uint8 with magenta removed (soft edge, de-spilled)."""
    f = rgb.astype(np.float32)
    # distance from pure magenta; anything close is background
    d = np.abs(f - MAGENTA).sum(axis=2)
    # magenta-ish hue (r and b both well above g) gets keyed harder
    spill = np.clip((np.minimum(f[..., 0], f[..., 2]) - f[..., 1]) / 255.0, 0, 1)
    a = np.clip((d - 70.0) / 110.0, 0, 1)
    a = np.where(spill > 0.75, np.minimum(a, (1 - spill) * 4), a)
    # remove speckles / small islands
    m = (a > 0.5).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    min_area = max(300, int(m.size * 0.00012))
    keep = np.zeros(n, dtype=bool)
    keep[1:] = stats[1:, cv2.CC_STAT_AREA] >= min_area
    solid = keep[lab]
    near = cv2.dilate(solid.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    a = np.where(near, a, 0)
    # shave the 1-px magenta fringe
    a = np.minimum(a, cv2.erode(a.astype(np.float32), np.ones((3, 3), np.uint8)) * 0.6 + a * 0.4)
    # de-spill: un-mix the magenta from semi-transparent edge pixels
    aa = np.clip(a, 1e-3, 1)[..., None]
    col = (f - (1 - aa) * MAGENTA) / aa
    col = np.where(a[..., None] > 0.98, f, col)
    col[..., 0] = np.where((a > 0) & (a < 1), np.minimum(col[..., 0], np.maximum(col[..., 1], col[..., 2]) + 40), col[..., 0])
    edge = (a > 0) & (a < 0.999)
    col[..., 2] = np.where(edge, np.minimum(col[..., 2], np.maximum(col[..., 0], col[..., 1]) + 10), col[..., 2])
    col = np.clip(col, 0, 255)
    return np.dstack([col, a * 255]).astype(np.uint8)


# ----------------------------------------------------------- registration ----

def _warp(img: np.ndarray, s: float, cx: float, cy: float, tx: float, ty: float, border=0) -> np.ndarray:
    M = np.array([[s, 0, (1 - s) * cx + tx], [0, s, (1 - s) * cy + ty]], dtype=np.float32)
    h, w = img.shape[:2]
    return cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=border)


def register(layer: np.ndarray, base: np.ndarray, mode: str) -> tuple[float, float, float]:
    """Best (scale, tx, ty) in full-res px that maps the layer onto the base."""
    if mode == "none":
        return 1.0, 0.0, 0.0
    k = 4
    small = lambda im: cv2.resize(im, (im.shape[1] // k, im.shape[0] // k), interpolation=cv2.INTER_AREA)  # noqa: E731
    la = small(layer).astype(np.float32)
    ba = small(base).astype(np.float32)
    alpha = la[..., 3] / 255.0
    ys, xs = np.nonzero(alpha > 0.5)
    if len(xs) < 50:
        return 1.0, 0.0, 0.0
    cx, cy = xs.mean(), ys.mean()
    if mode == "silhouette":
        base_mask = (np.abs(ba - 255).sum(axis=2) > 40).astype(np.float32)

    def score(s: float, tx: float, ty: float) -> float:
        w = _warp(alpha, s, cx, cy, tx, ty)
        if mode == "silhouette":
            inter = (np.minimum(w, base_mask)).sum()
            union = (np.maximum(w, base_mask)).sum()
            return -inter / max(union, 1)
        rgb = np.dstack([_warp(la[..., i], s, cx, cy, tx, ty) for i in range(3)])
        wt = (w > 0.9).astype(np.float32)
        diff = np.abs(rgb - ba[..., :3]).mean(axis=2)
        return float((diff * wt).sum() / max(wt.sum(), 1))

    best = (score(1, 0, 0), 1.0, 0.0, 0.0)
    for s in np.arange(0.92, 1.081, 0.02):
        for tx in range(-12, 13, 3):
            for ty in range(-12, 13, 3):
                v = score(s, tx, ty)
                if v < best[0]:
                    best = (v, s, tx, ty)
    _, s0, x0, y0 = best
    for s in np.arange(s0 - 0.015, s0 + 0.0151, 0.005):
        for tx in np.arange(x0 - 2, x0 + 2.01, 0.5):
            for ty in np.arange(y0 - 2, y0 + 2.01, 0.5):
                v = score(s, tx, ty)
                if v < best[0]:
                    best = (v, s, tx, ty)
    _, s, tx, ty = best
    return float(s), float(tx * k), float(ty * k)


def apply_registration(rgba: np.ndarray, s: float, tx: float, ty: float) -> np.ndarray:
    a = rgba[..., 3].astype(np.float32) / 255
    ys, xs = np.nonzero(a > 0.5)
    if len(xs) == 0:
        return rgba
    cx, cy = xs.mean(), ys.mean()
    return _warp(rgba, s, cx, cy, tx, ty, border=(0, 0, 0, 0))


# --------------------------------------------------------------- manifest ----

def describe(rgba: np.ndarray, centerline: str | None) -> dict:
    """Bbox [x, y, w, h], centroid, coarse full-canvas hit mask, centerline — all in output px."""
    h, w = rgba.shape[:2]
    a = rgba[..., 3] > 127
    ys, xs = np.nonzero(a)
    if len(xs) == 0:
        return {"bbox": [0, 0, w, h], "centroid": [w / 2, h / 2], "mask": None}
    pad = 6
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(w, int(xs.max()) + pad + 1), min(h, int(ys.max()) + pad + 1)
    info = {"bbox": [x0, y0, x1 - x0, y1 - y0], "centroid": [round(float(xs.mean()), 1), round(float(ys.mean()), 1)]}
    mh = round(MASK_W * h / w)
    m = cv2.resize(a.astype(np.uint8) * 255, (MASK_W, mh), interpolation=cv2.INTER_AREA) > 90
    info["mask"] = {"w": MASK_W, "h": mh, "bits": base64.b64encode(np.packbits(m.flatten()).tobytes()).decode()}
    if centerline in ("vertical", "horizontal"):
        pts = []
        if centerline == "vertical":
            for r in range(ys.min(), ys.max() + 1, max(1, (ys.max() - ys.min()) // 24)):
                cols = np.nonzero(a[r])[0]
                if len(cols):
                    pts.append([round(float(cols.mean()), 1), int(r)])
        else:
            for c in range(xs.min(), xs.max() + 1, max(1, (xs.max() - xs.min()) // 24)):
                rws = np.nonzero(a[:, c])[0]
                if len(rws):
                    pts.append([int(c), round(float(rws.mean()), 1)])
        info["centerline"] = pts
    return info


def anchor_point(info: dict, at: str) -> list:
    x, y, w, h = info["bbox"]
    return {
        "centroid": info["centroid"],
        "center": [x + w / 2, y + h / 2],
        "top": [x + w / 2, y],
        "bottom": [x + w / 2, y + h],
        "left": [x, y + h / 2],
        "right": [x + w, y + h / 2],
    }[at]


# ------------------------------------------------------------------- main ----

def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = {a for a in sys.argv[1:] if a.startswith("--")}
    if not args:
        sys.exit(__doc__)
    set_id, only = args[0], set(args[1:])
    cfg = json.loads((ROOT / "scripts/layers" / f"{set_id}.json").read_text())
    raw_dir = ROOT / "assets-raw/layers" / set_id
    out_dir = ROOT / "public/assets/layers" / set_id
    man_path = ROOT / "src/data/layers" / f"{set_id}.json"
    for d in (raw_dir, out_dir, man_path.parent):
        d.mkdir(parents=True, exist_ok=True)
    aspect, size = cfg.get("aspect", "3:4"), cfg.get("size", "2K")
    key = api_key() if "--process" not in flags else ""

    base_path = raw_dir / "base.png"
    if "--rebase" in flags or not base_path.exists():
        if "--process" in flags:
            sys.exit("no cached base image; run without --process first")
        print("… base")
        parts = []
        if cfg.get("baseRef"):  # keep a character consistent with another set's base
            ref = ROOT / "assets-raw/layers" / cfg["baseRef"] / "base.png"
            parts.append({"inlineData": {"mimeType": "image/png", "data": base64.b64encode(ref.read_bytes()).decode()}})
        parts.append({"text": cfg["base"]})
        base_path.write_bytes(call(parts, aspect, size, key))
        only = {l["id"] for l in cfg["layers"]}
    base_b64 = base64.b64encode(base_path.read_bytes()).decode()

    todo = [l for l in cfg["layers"] if (l["id"] in only) or (not only and not (raw_dir / f"{l['id']}.png").exists())]
    if "--process" not in flags and todo:

        def gen(layer: dict) -> str:
            img = call([{"inlineData": {"mimeType": "image/png", "data": base_b64}}, {"text": layer["prompt"] + (PLATE_SUFFIX if layer.get("plate") else EDIT_SUFFIX)}], aspect, size, key)
            (raw_dir / f"{layer['id']}.png").write_bytes(img)
            return layer["id"]

        with ThreadPoolExecutor(4) as ex:
            for done in ex.map(gen, todo):
                print(f"✓ generated {done}")

    base_rgb = np.array(Image.open(base_path).convert("RGB"))
    H, W = base_rgb.shape[:2]
    out_w = int(cfg.get("outWidth", 1200))
    out_h = round(out_w * H / W)
    manifest = {"set": set_id, "width": out_w, "height": out_h, "base": "base.webp", "layers": [], "anchors": {}}

    Image.fromarray(base_rgb).resize((out_w, out_h), Image.LANCZOS).save(out_dir / "base.webp", quality=86)

    for layer in cfg["layers"]:
        raw = raw_dir / f"{layer['id']}.png"
        if not raw.exists():
            print(f"✗ missing {layer['id']}")
            continue
        rgb = np.array(Image.open(raw).convert("RGB").resize((W, H), Image.LANCZOS))
        # a "plate" is a full opaque variant of the base (e.g. with a part removed)
        rgba = np.dstack([rgb, np.full((H, W), 255, np.uint8)]) if layer.get("plate") else key_magenta(rgb)
        if not layer.get("plate"):  # drop stray magenta specks the keyer left (strong R+B over G)
            r, g, b = (rgba[..., i].astype(int) for i in range(3))
            rgba[..., 3] = np.where(((g < 90) & (r > 160) & (b > 160) & (abs(r - b) < 70)) | ((g < 70) & (b > 95) & (r > b)), 0, rgba[..., 3])
        mode = layer.get("register", "none" if layer.get("plate") else "color")
        s, tx, ty = register(rgba, np.dstack([base_rgb, np.full((H, W), 255, np.uint8)]), mode)
        rgba = apply_registration(rgba, s, tx, ty)
        full = np.array(Image.fromarray(rgba, "RGBA").resize((out_w, out_h), Image.LANCZOS))
        info = describe(full, layer.get("centerline"))
        bx, by, bw, bh = info["bbox"]
        Image.fromarray(full[by : by + bh, bx : bx + bw], "RGBA").save(out_dir / f"{layer['id']}.webp", quality=88, method=6)
        manifest["layers"].append({"id": layer["id"], "file": f"{layer['id']}.webp", **info, "registration": {"scale": round(s, 4), "dx": round(tx), "dy": round(ty)}})
        print(f"✓ {layer['id']}: scale {s:.3f} shift ({tx:+.0f}, {ty:+.0f}) px, bbox {info['bbox']}")

    by_id = {l["id"]: l for l in manifest["layers"]}
    for name, spec in cfg.get("anchors", {}).items():
        if spec.get("layer") in by_id:
            manifest["anchors"][name] = [round(v, 1) for v in anchor_point(by_id[spec["layer"]], spec.get("at", "centroid"))]

    text = json.dumps(manifest, indent=1)
    (out_dir / "manifest.json").write_text(text)
    man_path.write_text(text)
    print(f"manifest → {(out_dir / 'manifest.json').relative_to(ROOT)} + {man_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
