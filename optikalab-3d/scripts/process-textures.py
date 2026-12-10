from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "assets-raw" / "textures"
PUB = ROOT / "public" / "textures"
PUB.mkdir(parents=True, exist_ok=True)

TARGET = {
    "eye-iris.png": (512, 512),
    "eye-sclera.png": (512, 512),
    "eye-view-scene.png": (800, 600),
    "wood-rough.png": (512, 512),
    "optical-metal.png": (512, 512),
}

for src in sorted(RAW.glob("*.png")):
    img = Image.open(src).convert("RGB")
    wh = TARGET.get(src.name, (512, 512))
    if img.size != wh:
        img = img.resize(wh, Image.Resampling.LANCZOS)
    out = PUB / src.with_suffix(".webp").name
    img.save(out, "WEBP", quality=90, method=6)
    print(f"Converted {src.name} -> {out.name} ({wh[0]}x{wh[1]})")
