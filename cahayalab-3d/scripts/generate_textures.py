#!/usr/bin/env python3
"""Generate seamless PBR texture sets for CahayaLab 3D with Nano Banana 3.

usage: python3 scripts/generate_textures.py [ids...] [--process] [--force]
  - raw albedo  → assets-raw/textures/<id>.png      (git-ignored)
  - processed   → public/textures/<id>_albedo.webp  (1024², made seamless)
                  public/textures/<id>_normal.webp  (512², from luminance height)
                  public/textures/<id>_rough.webp   (512²)
"""
import base64, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODEL = "gemini-nano-banana-3"
RAW = ROOT / "assets-raw" / "textures"
OUT = ROOT / "public" / "textures"


def api_key() -> str:
    if os.environ.get("GOOGLE_AI_STUDIO_KEY"):
        return os.environ["GOOGLE_AI_STUDIO_KEY"]
    for p in (ROOT / ".env", ROOT.parent / ".env"):
        if p.exists():
            m = re.search(r"^GOOGLE_AI_STUDIO_KEY=(.+)$", p.read_text(), re.M)
            if m:
                return m.group(1).strip().strip("\"'")
    sys.exit("GOOGLE_AI_STUDIO_KEY not found")


def generate(prompt: str, key: str, aspect: str = "1:1", size: str = "1K") -> bytes:
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect, "imageSize": size}},
    }
    last = None
    for _ in range(3):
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
        except Exception as e:  # noqa: BLE001
            last = e
    raise RuntimeError(f"generation failed: {last}")


def make_seamless(img: np.ndarray, border: float = 0.18) -> np.ndarray:
    """Cross-fade the image with its half-offset copy so opposite edges match."""
    h, w = img.shape[:2]
    f = img.astype(np.float32)
    shifted = np.roll(np.roll(f, h // 2, 0), w // 2, 1)
    yy = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h * border)
    xx = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w * border)
    m = np.clip(np.minimum(yy[:, None], xx[None, :]), 0, 1)
    m = m * m * (3 - 2 * m)
    return (f * m[..., None] + shifted * (1 - m[..., None])).clip(0, 255).astype(np.uint8)


def wrap_filter(img: np.ndarray, fn, pad: int) -> np.ndarray:
    """Apply a filter with toroidal (tileable) borders."""
    padded = np.pad(img, ((pad, pad), (pad, pad)), mode="wrap")
    return fn(padded)[pad:-pad, pad:-pad]


def process_plain(tid: str) -> str:
    """Non-tiling image (e.g. an equirectangular Earth map): albedo only, 2048 wide, left/right edges blended."""
    img = cv2.imread(str(RAW / f"{tid}.png"), cv2.IMREAD_COLOR)
    h, w = img.shape[:2]
    img = cv2.resize(img, (2048, 1024), interpolation=cv2.INTER_AREA)  # equirectangular is 2:1
    band = 48  # soften the wrap seam
    left, right = img[:, :band].astype(np.float32), img[:, -band:].astype(np.float32)
    t = np.linspace(0, 1, band)[None, :, None]
    mix = (left + right) / 2
    img[:, :band] = (mix * (1 - t) + left * t).astype(np.uint8)
    img[:, -band:] = (right * (1 - t) + mix * t).astype(np.uint8)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).save(OUT / f"{tid}_albedo.webp", "WEBP", quality=82, method=6)
    return tid


def process(tid: str) -> str:
    src = RAW / f"{tid}.png"
    img = cv2.imread(str(src), cv2.IMREAD_COLOR)
    img = cv2.resize(img, (1024, 1024), interpolation=cv2.INTER_AREA)
    # flatten low-frequency lighting so tiles do not show blotches
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[..., 0]
    low = cv2.GaussianBlur(L, (0, 0), 90)
    lab[..., 0] = np.clip(L - low + low.mean(), 0, 255)
    img = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)
    img = make_seamless(img)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).save(OUT / f"{tid}_albedo.webp", "WEBP", quality=80, method=6)
    small = cv2.resize(img, (512, 512), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    hp = gray - wrap_filter(gray, lambda a: cv2.GaussianBlur(a, (0, 0), 12), 48) + 0.5
    height = wrap_filter(hp, lambda a: cv2.GaussianBlur(a, (0, 0), 0.8), 8)
    dx = wrap_filter(height, lambda a: cv2.Sobel(a, cv2.CV_32F, 1, 0, ksize=3), 4)
    dy = wrap_filter(height, lambda a: cv2.Sobel(a, cv2.CV_32F, 0, 1, ksize=3), 4)
    s = 3.2
    n = np.dstack([-dx * s, dy * s, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    nrm = ((n * 0.5 + 0.5) * 255).astype(np.uint8)
    Image.fromarray(nrm).save(OUT / f"{tid}_normal.webp", "WEBP", quality=82, method=6)
    rough = np.clip(0.78 + (0.5 - height) * 0.5, 0.45, 1.0)
    cv2.imwrite(str(OUT / f"{tid}_rough.webp"), (rough * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    return tid


def main() -> None:
    cfg = json.loads((ROOT / "scripts" / "textures.json").read_text())
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    specs = [t for t in cfg["textures"] if not args or t["id"] in args]
    if "--process" not in sys.argv:
        key = api_key()
        RAW.mkdir(parents=True, exist_ok=True)

        def job(t: dict) -> str:
            out = RAW / f"{t['id']}.png"
            if out.exists() and "--force" not in sys.argv:
                return f"skip {t['id']}"
            style = cfg["_style"] if t.get("seamless", True) else "Photographic realism, high detail, no text."
            out.write_bytes(generate(f"{t['prompt']} {style}", key, t.get("aspect", "1:1"), t.get("size", "1K")))
            return f"gen  {t['id']}"

        with ThreadPoolExecutor(6) as ex:
            for msg in ex.map(job, specs):
                print(msg, flush=True)
    for t in specs:
        print("proc", process(t["id"]) if t.get("seamless", True) else process_plain(t["id"]), flush=True)


if __name__ == "__main__":
    main()
