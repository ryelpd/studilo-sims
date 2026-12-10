import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets-raw"
PUB_DIR = ROOT / "public" / "assets"
QA_DIR = RAW_DIR / "_qa_composites"
MANIFEST_PATH = ROOT / "src" / "data" / "assetManifest.ts"

TARGET_SIZES = {
    "cells": (1200, 1200),
    "organelles": (512, 512),
    "histology": (640, 640),
    "cross-sections": (1200, 900),
    "organs": (900, 1200),
    "hierarchy": (512, 512),
}


def compute_tight_bbox(img: Image.Image, alpha_threshold: int = 16):
    if img.mode != "RGBA":
        return {"x": 0, "y": 0, "w": 1000, "h": 1000, "cx": 500, "cy": 500}
    alpha = img.getchannel("A")
    mask = alpha.point(lambda p: 255 if p > alpha_threshold else 0)
    bbox = mask.getbbox()
    if not bbox:
        return {"x": 0, "y": 0, "w": 0, "h": 0, "cx": 500, "cy": 500}
    x0, y0, x1, y1 = bbox
    W, H = img.size
    nx = round(x0 / W * 1000, 1)
    ny = round(y0 / H * 1000, 1)
    nw = round((x1 - x0) / W * 1000, 1)
    nh = round((y1 - y0) / H * 1000, 1)
    ncx = round(((x0 + x1) / 2) / W * 1000, 1)
    ncy = round(((y0 + y1) / 2) / H * 1000, 1)
    return {"x": nx, "y": ny, "w": nw, "h": nh, "cx": ncx, "cy": ncy}


def make_trimmed_thumb(img: Image.Image, out_path: Path, size: int = 256):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    alpha = img.getchannel("A")
    mask = alpha.point(lambda p: 255 if p > 16 else 0)
    bbox = mask.getbbox()
    cropped = img.crop(bbox) if bbox else img
    # Fit neatly inside 224x224 centered on 256x256
    cropped.thumbnail((size - 32, size - 32), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - cropped.width) // 2
    oy = (size - cropped.height) // 2
    canvas.paste(cropped, (ox, oy), cropped)
    canvas.save(out_path, "WEBP", quality=90, method=6)


def main():
    PUB_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

    manifest = {}
    png_files = sorted(RAW_DIR.rglob("*.png"))
    if not png_files:
        raise RuntimeError("No PNG files found in assets-raw/")

    for png in png_files:
        if "_qa_composites" in png.parts:
            continue
        rel = png.relative_to(RAW_DIR)
        top_group = rel.parts[0]
        target_wh = TARGET_SIZES.get(top_group, (1024, 1024))

        img = Image.open(png)
        if top_group == "histology":
            img = img.convert("RGB")
        else:
            img = img.convert("RGBA")

        if img.size != target_wh:
            img = img.resize(target_wh, Image.Resampling.LANCZOS)

        bbox = compute_tight_bbox(img)
        webp_rel = rel.with_suffix(".webp")
        out_webp = PUB_DIR / webp_rel
        out_webp.parent.mkdir(parents=True, exist_ok=True)
        img.save(out_webp, "WEBP", quality=90, method=6)

        key = str(rel.with_suffix("")).replace("\\", "/")
        entry = {
            "url": f"/assets/{str(webp_rel).replace(chr(92), '/')}",
            "width": target_wh[0],
            "height": target_wh[1],
            "bbox": bbox,
        }

        # Create cropped drag-tray thumbnails for full-canvas Module 3 organ layers
        if top_group == "organs" and (
            ("human/" in key and not key.endswith("body-base") and not key.endswith("-master"))
            or ("plant/layers/" in key)
        ):
            thumb_rel = Path("thumbs") / webp_rel
            make_trimmed_thumb(img, PUB_DIR / thumb_rel, 256)
            entry["thumbUrl"] = f"/assets/{str(thumb_rel).replace(chr(92), '/')}"

        manifest[key] = entry

    # Generate QA Composite Verification Sheets
    qa_groups = {
        "animal_cell_composite.png": (
            (1200, 1200),
            [
                "cells/animal/layers/0-shell.png",
                "cells/animal/layers/1-nucleus-er.png",
                "cells/animal/layers/2-mito-golgi.png",
                "cells/animal/layers/3-vesicles-centrioles.png",
            ],
        ),
        "plant_cell_composite.png": (
            (1200, 1200),
            [
                "cells/plant/layers/0-wall-membrane.png",
                "cells/plant/layers/1-vacuole.png",
                "cells/plant/layers/2-nucleus-er-golgi.png",
                "cells/plant/layers/3-chloro-mito.png",
            ],
        ),
        "leaf_cross_section_composite.png": (
            (1200, 900),
            [
                "cross-sections/leaf/layers/0-epidermis.png",
                "cross-sections/leaf/layers/1-palisade.png",
                "cross-sections/leaf/layers/2-spongy.png",
                "cross-sections/leaf/layers/3-vascular.png",
            ],
        ),
        "stomach_cross_section_composite.png": (
            (1200, 900),
            [
                "cross-sections/stomach/layers/0-epitel.png",
                "cross-sections/stomach/layers/1-ikat.png",
                "cross-sections/stomach/layers/2-otot.png",
                "cross-sections/stomach/layers/3-saraf.png",
            ],
        ),
        "human_digestive_composite.png": (
            (900, 1200),
            [
                "organs/human/body-base.png",
                "organs/human/digestive/mulut.png",
                "organs/human/digestive/kerongkongan.png",
                "organs/human/digestive/lambung.png",
                "organs/human/digestive/usus_halus.png",
                "organs/human/digestive/usus_besar.png",
            ],
        ),
        "human_respiratory_composite.png": (
            (900, 1200),
            [
                "organs/human/body-base.png",
                "organs/human/respiratory/hidung.png",
                "organs/human/respiratory/trakea.png",
                "organs/human/respiratory/bronkus.png",
                "organs/human/respiratory/paru_paru.png",
            ],
        ),
        "human_circulatory_composite.png": (
            (900, 1200),
            [
                "organs/human/body-base.png",
                "organs/human/circulatory/pembuluh_darah.png",
                "organs/human/circulatory/jantung.png",
            ],
        ),
        "human_excretory_composite.png": (
            (900, 1200),
            [
                "organs/human/body-base.png",
                "organs/human/excretory/kulit_paru.png",
                "organs/human/excretory/ginjal.png",
                "organs/human/excretory/ureter.png",
                "organs/human/excretory/kandung_kemih.png",
            ],
        ),
        "plant_organism_composite.png": (
            (900, 1200),
            [
                "organs/plant/layers/akar.png",
                "organs/plant/layers/batang.png",
                "organs/plant/layers/daun.png",
                "organs/plant/layers/bunga_buah.png",
            ],
        ),
    }

    for out_name, (wh, rels) in qa_groups.items():
        bg = Image.new("RGBA", wh, (248, 250, 252, 255))
        colors = ["#2563EB", "#16A34A", "#E11D48", "#D97706", "#7C3AED", "#0D9488"]
        for i, rel_str in enumerate(rels):
            p = RAW_DIR / rel_str
            if not p.exists():
                continue
            layer = Image.open(p).convert("RGBA")
            if layer.size != wh:
                layer = layer.resize(wh, Image.Resampling.LANCZOS)
            bg.alpha_composite(layer)
            if i > 0 or "plant_organism" in out_name:
                b = compute_tight_bbox(layer)
                if b["w"] > 0:
                    draw = ImageDraw.Draw(bg)
                    x0 = int(b["x"] / 1000 * wh[0])
                    y0 = int(b["y"] / 1000 * wh[1])
                    x1 = int((b["x"] + b["w"]) / 1000 * wh[0])
                    y1 = int((b["y"] + b["h"]) / 1000 * wh[1])
                    draw.rectangle([x0, y0, x1, y1], outline=colors[i % len(colors)], width=3)
        bg.convert("RGB").save(QA_DIR / out_name, "PNG")

    # Write typed TypeScript asset manifest
    ts_lines = [
        "// Auto-generated by scripts/process-assets.py",
        "export interface AssetBBox {",
        "  x: number;",
        "  y: number;",
        "  w: number;",
        "  h: number;",
        "  cx: number;",
        "  cy: number;",
        "}",
        "",
        "export interface AssetEntry {",
        "  url: string;",
        "  thumbUrl?: string;",
        "  width: number;",
        "  height: number;",
        "  bbox: AssetBBox;",
        "}",
        "",
        f"export const ASSET_MANIFEST: Record<string, AssetEntry> = {json.dumps(manifest, indent=2)};",
        "",
        "export function getAsset(key: string): AssetEntry {",
        "  return ASSET_MANIFEST[key] ?? {",
        "    url: `/assets/${key}.webp`,",
        "    width: 1000,",
        "    height: 1000,",
        "    bbox: { x: 0, y: 0, w: 1000, h: 1000, cx: 500, cy: 500 },",
        "  };",
        "}",
        "",
    ]
    MANIFEST_PATH.write_text("\n".join(ts_lines), encoding="utf-8")
    print(f"Processed {len(manifest)} assets -> {PUB_DIR}")
    print(f"Generated {len(qa_groups)} QA composite sheets -> {QA_DIR}")
    print(f"Wrote manifest -> {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
