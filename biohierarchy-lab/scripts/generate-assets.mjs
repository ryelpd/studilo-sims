import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

// Load GOOGLE_AI_STUDIO_KEY from workspace parent .env without logging secrets
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const apiKey = process.env.GOOGLE_AI_STUDIO_KEY || process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Missing GOOGLE_AI_STUDIO_KEY in ../.env");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { apiVersion: "v1beta", timeout: 300_000 },
});

const RAW_DIR = path.resolve(process.cwd(), "assets-raw");
const ARGS = process.argv.slice(2);
const FORCE = ARGS.includes("--force");
const ONLY_ARG = ARGS.find((a) => a.startsWith("--only="));
const ONLY = ONLY_ARG ? ONLY_ARG.split("=")[1] : null;

const ART_STYLE =
  "Museum-grade scientific 2.5D cutaway illustration, bright crisp studio lighting, clean anatomical proportions, smooth realistic biological textures, crisp silhouette edges, zero text, zero labels, zero callout lines, zero arrows, zero numbers, zero white halo, zero outer drop shadow.";

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function fileExists(relPath) {
  if (FORCE) return false;
  const full = path.join(RAW_DIR, relPath);
  return fs.existsSync(full) && fs.statSync(full).size > 2048;
}

function extractImages(interaction) {
  const images = [];
  if (interaction?.steps && Array.isArray(interaction.steps)) {
    for (const step of interaction.steps) {
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === "image" && block.data) {
            images.push(block.data);
          }
        }
      }
    }
  }
  if (images.length === 0 && interaction?.output_image?.data) {
    images.push(interaction.output_image.data);
  }
  return images;
}

async function withRetry(label, fn, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err?.message || String(err);
      console.warn(`[Retry ${attempt}/${retries}] ${label}: ${msg.slice(0, 180)}`);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 3000 * attempt));
      }
    }
  }
  throw lastErr;
}

async function generateImage({
  relPath,
  prompt,
  aspectRatio = "1:1",
  imageSize = "2K",
  background = "transparent",
  thinkingLevel = "medium",
}) {
  if (fileExists(relPath)) {
    console.log(`[SKIP] ${relPath}`);
    return path.join(RAW_DIR, relPath);
  }
  const outPath = path.join(RAW_DIR, relPath);
  ensureDir(outPath);
  console.log(`[GEN] ${relPath} (${aspectRatio}, ${imageSize}, bg=${background})`);

  const images = await withRetry(relPath, async () => {
    const res = await ai.interactions.create({
      model: "gemini-nano-banana-3",
      input: `${prompt} ${ART_STYLE}`,
      generation_config: { thinking_level: thinkingLevel },
      response_format: {
        type: "image",
        background,
        mime_type: "image/png",
        aspect_ratio: aspectRatio,
        image_size: imageSize,
      },
    });
    const imgs = extractImages(res);
    if (imgs.length === 0) throw new Error("No image returned in interaction response");
    return imgs;
  });

  fs.writeFileSync(outPath, Buffer.from(images[0], "base64"));
  console.log(`[OK]  ${relPath}`);
  return outPath;
}

async function editAnchoredImage({
  baseRelPath,
  relPath,
  prompt,
  aspectRatio = "1:1",
  imageSize = "2K",
  background = "transparent",
  thinkingLevel = "high",
}) {
  if (fileExists(relPath)) {
    console.log(`[SKIP] ${relPath}`);
    return path.join(RAW_DIR, relPath);
  }
  const basePath = path.join(RAW_DIR, baseRelPath);
  if (!fs.existsSync(basePath)) {
    throw new Error(`Missing base image for edit: ${baseRelPath}`);
  }
  const outPath = path.join(RAW_DIR, relPath);
  ensureDir(outPath);
  console.log(`[EDIT] ${relPath} <- ${baseRelPath}`);

  const baseB64 = fs.readFileSync(basePath, { encoding: "base64" });
  const images = await withRetry(relPath, async () => {
    const res = await ai.interactions.create({
      model: "gemini-nano-banana-3",
      input: [
        { type: "image", mime_type: "image/png", data: baseB64 },
        { type: "text", text: `${prompt} ${ART_STYLE}` },
      ],
      generation_config: { thinking_level: thinkingLevel },
      response_format: {
        type: "image",
        background,
        mime_type: "image/png",
        aspect_ratio: aspectRatio,
        image_size: imageSize,
      },
    });
    const imgs = extractImages(res);
    if (imgs.length === 0) throw new Error("No image returned from edit");
    return imgs;
  });

  fs.writeFileSync(outPath, Buffer.from(images[0], "base64"));
  console.log(`[OK]   ${relPath}`);
  return outPath;
}

async function segmentObjects({
  sourceRelPath,
  objectSpecs,
  outRelPaths,
  aspectRatio = "3:4",
  imageSize = "2K",
}) {
  const missingIndices = outRelPaths
    .map((p, idx) => (fileExists(p) ? -1 : idx))
    .filter((i) => i >= 0);

  if (missingIndices.length === 0) {
    console.log(`[SKIP] All segmented objects exist for ${sourceRelPath}`);
    return;
  }

  const sourcePath = path.join(RAW_DIR, sourceRelPath);
  const sourceB64 = fs.readFileSync(sourcePath, { encoding: "base64" });

  // Attempt batch segmentation when all or most are missing; fallback per-item if count mismatches
  if (missingIndices.length === outRelPaths.length && outRelPaths.length <= 5) {
    const numbered = objectSpecs.map((s, i) => `(${i + 1}) ${s}`).join(", ");
    console.log(`[SEG-BATCH] ${sourceRelPath} -> ${outRelPaths.length} cutouts`);
    try {
      const imgs = await withRetry(`seg-${sourceRelPath}`, async () => {
        const res = await ai.interactions.create({
          model: "gemini-nano-banana-3",
          input: [
            { type: "image", mime_type: "image/png", data: sourceB64 },
            {
              type: "text",
              text:
                `Extract ${outRelPaths.length} separate full-canvas transparent cutouts from this image, ` +
                `returning one image per object in exact order: ${numbered}. ` +
                `Keep every object at its EXACT original pixel position and scale on a transparent background (do not re-center, enlarge, or crop). Zero text, zero labels.`,
            },
          ],
          generation_config: { thinking_level: "high" },
          response_format: {
            type: "image",
            background: "transparent",
            mime_type: "image/png",
            aspect_ratio: aspectRatio,
            image_size: imageSize,
          },
        });
        return extractImages(res);
      });

      if (imgs.length === outRelPaths.length) {
        outRelPaths.forEach((rel, i) => {
          const out = path.join(RAW_DIR, rel);
          ensureDir(out);
          fs.writeFileSync(out, Buffer.from(imgs[i], "base64"));
          console.log(`[OK]   ${rel}`);
        });
        return;
      }
      console.warn(
        `[WARN] Batch segmentation returned ${imgs.length}/${outRelPaths.length} for ${sourceRelPath}; falling back to single-object extraction.`
      );
    } catch (e) {
      console.warn(`[WARN] Batch segmentation failed (${e.message}), using single-object extraction.`);
    }
  }

  for (let i = 0; i < outRelPaths.length; i++) {
    const rel = outRelPaths[i];
    if (fileExists(rel)) {
      console.log(`[SKIP] ${rel}`);
      continue;
    }
    const out = path.join(RAW_DIR, rel);
    ensureDir(out);
    console.log(`[SEG-ONE] ${rel} <- ${sourceRelPath}`);
    const imgs = await withRetry(rel, async () => {
      const res = await ai.interactions.create({
        model: "gemini-nano-banana-3",
        input: [
          { type: "image", mime_type: "image/png", data: sourceB64 },
          {
            type: "text",
            text:
              `Extract ONLY ${objectSpecs[i]} from this image as a full-canvas transparent RGBA PNG cutout. ` +
              `Keep this object at its EXACT original pixel coordinates and scale (do not re-center, enlarge, or crop). ` +
              `Remove all other organs and the body silhouette cleanly. Zero text, zero labels.`,
          },
        ],
        generation_config: { thinking_level: "high" },
        response_format: {
          type: "image",
          background: "transparent",
          mime_type: "image/png",
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        },
      });
      const outImgs = extractImages(res);
      if (outImgs.length === 0) throw new Error("Empty image returned");
      return outImgs;
    });
    fs.writeFileSync(out, Buffer.from(imgs[0], "base64"));
    console.log(`[OK]   ${rel}`);
  }
}

async function decomposeLayers({
  masterRelPath,
  layerSpecs,
  outRelPaths,
  aspectRatio = "1:1",
  imageSize = "2K",
}) {
  const anyMissing = outRelPaths.some((p) => !fileExists(p));
  if (!anyMissing) {
    console.log(`[SKIP] All decomposed layers exist for ${masterRelPath}`);
    return;
  }

  const masterPath = path.join(RAW_DIR, masterRelPath);
  const masterB64 = fs.readFileSync(masterPath, { encoding: "base64" });
  const numbered = layerSpecs.map((s, i) => `(${i + 1}) ${s}`).join(", ");
  console.log(`[DECOMP] ${masterRelPath} -> ${outRelPaths.length} pixel-registered layers`);

  try {
    const imgs = await withRetry(`decomp-${masterRelPath}`, async () => {
      const res = await ai.interactions.create({
        model: "gemini-nano-banana-3",
        input: [
          { type: "image", mime_type: "image/png", data: masterB64 },
          {
            type: "text",
            text:
              `Decompose this illustration into ${outRelPaths.length} separate full-canvas registered RGBA PNG layers, ` +
              `keeping every element at its EXACT original pixel coordinates and scale (do not re-center, enlarge, or crop any layer): ${numbered}. ` +
              `Preserve transparent background outside the biological specimen. Zero text, zero labels.`,
          },
        ],
        generation_config: { thinking_level: "high" },
        response_format: {
          type: "image",
          mime_type: "image/png",
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        },
      });
      return extractImages(res);
    });

    if (imgs.length >= outRelPaths.length) {
      for (let i = 0; i < outRelPaths.length; i++) {
        const out = path.join(RAW_DIR, outRelPaths[i]);
        ensureDir(out);
        fs.writeFileSync(out, Buffer.from(imgs[i], "base64"));
        console.log(`[OK]   ${outRelPaths[i]}`);
      }
      return;
    }
    console.warn(
      `[WARN] Layer decomposition returned ${imgs.length}/${outRelPaths.length} for ${masterRelPath}; filling remaining via targeted extraction.`
    );
  } catch (err) {
    console.warn(`[WARN] Layer decomposition failed (${err.message}); falling back to targeted extraction.`);
  }

  // Fallback: Layer 0 via editAnchoredImage, Layers 1..N via segmentObjects
  await editAnchoredImage({
    baseRelPath: masterRelPath,
    relPath: outRelPaths[0],
    aspectRatio,
    imageSize,
    background: "transparent",
    prompt: `Isolate ONLY ${layerSpecs[0]}, cleanly removing and inpainting away all upper/inner foreground structures while keeping exact pixel coordinates and scale.`,
  });

  await segmentObjects({
    sourceRelPath: masterRelPath,
    objectSpecs: layerSpecs.slice(1),
    outRelPaths: outRelPaths.slice(1),
    aspectRatio,
    imageSize,
  });
}

async function runPool(tasks, concurrency = 2) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++;
      await tasks[current]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
}

// ============================================================================
// MODULE 1: CELLS & ORGANELLES
// ============================================================================
async function generateModule1() {
  console.log("\n=== MODULE 1: Animal & Plant Cells + 12 Organelles ===");

  // Animal Cell master -> empty-shell -> 4 layers
  await generateImage({
    relPath: "cells/animal/master.png",
    aspectRatio: "1:1",
    imageSize: "2K",
    background: "transparent",
    thinkingLevel: "high",
    prompt:
      "Detailed isometric 2.5D cutaway of a rounded eukaryotic animal cell floating isolated. " +
      "Outer smooth coral-blue double-layer plasma membrane sliced open in front-quarter cutaway showing translucent pale aqua cytoplasm gel inside. " +
      "Inside are clearly separated, distinct proportional organelles: a large central deep-violet spherical nucleus with glowing magenta nucleolus and nuclear pores, " +
      "folded cerulean rough and smooth endoplasmic reticulum wrapping near the nucleus, 3 coral-orange peanut-shaped mitochondria with visible folded inner cristae, " +
      "a golden-amber stacked Golgi apparatus ribbon, 3 teal spherical lysosomes, a pair of perpendicular golden cylindrical centrioles, tiny pearl ribosomes, and 2 small clear vacuoles.",
  });

  await Promise.all([
    editAnchoredImage({
      baseRelPath: "cells/animal/master.png",
      relPath: "cells/animal/empty-shell.png",
      aspectRatio: "1:1",
      imageSize: "2K",
      background: "transparent",
      prompt:
        "Keep the exact outer 2.5D cutaway plasma membrane shell and translucent pale aqua cytoplasm basin at identical coordinates and scale, " +
        "but cleanly remove ALL internal organelles (nucleus, ER, mitochondria, Golgi, lysosomes, centrioles, ribosomes, vacuoles) leaving a clean empty cytoplasm interior.",
    }),
    decomposeLayers({
      masterRelPath: "cells/animal/master.png",
      aspectRatio: "1:1",
      imageSize: "2K",
      layerSpecs: [
        "the outer cutaway plasma membrane shell and pale translucent cytoplasm basin with all internal organelles cleanly removed and inpainted",
        "ONLY the central violet nucleus, nucleolus, and surrounding cerulean endoplasmic reticulum isolated at their exact original position and scale on a transparent background",
        "ONLY the coral-orange mitochondria and golden stacked Golgi apparatus isolated at their exact original position and scale on a transparent background",
        "ONLY the teal lysosomes, paired cylindrical centrioles, tiny ribosomes, and small vacuoles isolated at their exact original position and scale on a transparent background",
      ],
      outRelPaths: [
        "cells/animal/layers/0-shell.png",
        "cells/animal/layers/1-nucleus-er.png",
        "cells/animal/layers/2-mito-golgi.png",
        "cells/animal/layers/3-vesicles-centrioles.png",
      ],
    }),
  ]);

  // Plant Cell master -> empty-shell -> 4 layers
  await generateImage({
    relPath: "cells/plant/master.png",
    aspectRatio: "1:1",
    imageSize: "2K",
    background: "transparent",
    thinkingLevel: "high",
    prompt:
      "Detailed isometric 2.5D cutaway of a polyhedral hexagonal eukaryotic plant cell floating isolated. " +
      "Thick rigid emerald-green cellulose cell wall with beveled corners and thin golden-yellow inner plasma membrane, cutaway open to reveal pale mint cytoplasm. " +
      "Inside are clearly separated, distinct proportional organelles: a huge translucent crystal sky-blue central vacuole occupying the center-right, " +
      "an offset violet-purple nucleus with nucleolus and cerulean endoplasmic reticulum on the left, 4 rich green oval chloroplasts showing stacked grana discs inside, " +
      "2 coral-orange mitochondria with cristae, a golden stacked Golgi apparatus, and scattered tiny ribosomes.",
  });

  await Promise.all([
    editAnchoredImage({
      baseRelPath: "cells/plant/master.png",
      relPath: "cells/plant/empty-shell.png",
      aspectRatio: "1:1",
      imageSize: "2K",
      background: "transparent",
      prompt:
        "Keep the exact rigid emerald hexagonal cell wall cutaway, inner plasma membrane, and pale mint cytoplasm interior at identical coordinates and scale, " +
        "but cleanly remove ALL internal organelles including the central vacuole, nucleus, ER, chloroplasts, mitochondria, Golgi, and ribosomes.",
    }),
    decomposeLayers({
      masterRelPath: "cells/plant/master.png",
      aspectRatio: "1:1",
      imageSize: "2K",
      layerSpecs: [
        "the rigid hexagonal emerald cellulose cell wall, thin inner plasma membrane, and pale mint cytoplasm basin with all internal organelles and central vacuole removed and inpainted",
        "ONLY the huge translucent crystal sky-blue central vacuole isolated at its exact original position and scale on a transparent background",
        "ONLY the violet nucleus, nucleolus, endoplasmic reticulum, and golden Golgi apparatus isolated at their exact original position and scale on a transparent background",
        "ONLY the green lens-shaped chloroplasts, coral-orange mitochondria, and tiny ribosomes isolated at their exact original position and scale on a transparent background",
      ],
      outRelPaths: [
        "cells/plant/layers/0-wall-membrane.png",
        "cells/plant/layers/1-vacuole.png",
        "cells/plant/layers/2-nucleus-er-golgi.png",
        "cells/plant/layers/3-chloro-mito.png",
      ],
    }),
  ]);

  // 12 Individual Organelle Sprites (1K transparent)
  const organellePrompts = [
    ["membran_sel", "A cross-section arc segment of a biological phospholipid bilayer cell membrane with embedded blue protein channels, clean isolated 2.5D icon."],
    ["sitoplasma", "A neat glistening translucent sky-aqua gel droplet slice representing cell cytoplasm matrix with faint suspended granules, clean isolated 2.5D icon."],
    ["nukleus", "A spherical deep-violet eukaryotic cell nucleus with cutaway wedge revealing glowing magenta nucleolus and porous nuclear envelope, isolated 2.5D icon."],
    ["mitokondria", "A single coral-orange peanut-shaped mitochondrion sliced lengthwise showing folded amber inner cristae and matrix, isolated 2.5D icon."],
    ["ribosom", "A cluster of tiny coral-pearl 3D macromolecular ribosome complexes (large and small subunits) floating neatly together, isolated 2.5D icon."],
    ["retikulum_endoplasma", "Folded cerulean-blue cisternae sheets of rough endoplasmic reticulum dotted with tiny pearl ribosomes, isolated 2.5D icon."],
    ["badan_golgi", "A stack of golden-amber flattened curved membrane sacs (cisternae) of the Golgi apparatus with small budding transport vesicles, isolated 2.5D icon."],
    ["lisosom", "A teal-cyan spherical lysosome organelle sliced open in quarter cutaway revealing glowing enzymatic granules inside, isolated 2.5D icon."],
    ["sentriol", "A pair of perpendicular golden-bronze cylindrical centrioles made of microtubule triplets arranged in a neat centrosome pair, isolated 2.5D icon."],
    ["dinding_sel", "A sturdy rigid emerald-green hexagonal plant cell wall frame segment showing layered cellulose fibers, isolated 2.5D icon."],
    ["kloroplas", "A rich emerald-green oval chloroplast sliced open lengthwise revealing stacked coin-like thylakoid grana discs inside, isolated 2.5D icon."],
    ["vakuola", "A large glistening translucent crystal sky-blue water-filled plant central vacuole sac with smooth tonoplast membrane, isolated 2.5D icon."],
  ];

  await runPool(
    organellePrompts.map(([id, p]) => () =>
      generateImage({
        relPath: `organelles/${id}.png`,
        aspectRatio: "1:1",
        imageSize: "1K",
        background: "transparent",
        thinkingLevel: "medium",
        prompt: p,
      })
    ),
    3
  );
}

// ============================================================================
// MODULE 2: HISTOLOGY SLIDES & ORGAN CROSS-SECTIONS
// ============================================================================
async function generateModule2() {
  console.log("\n=== MODULE 2: 10 Histology Slides + Leaf & Stomach Cross-Sections ===");

  const slidePrompts = [
    ["meristem", "Circular brightfield optical microscope micrograph of stained plant root tip meristematic tissue: tightly packed small square dividing cells with prominent dark purple nuclei and thin walls in pinkish-violet stain, crisp optical focus, clean white surround outside microscope circle."],
    ["epidermis", "Circular brightfield optical microscope micrograph of plant leaf epidermis peel: interlocking jigsaw-puzzle shaped flat transparent-green cells with several neat bean-shaped green stomatal guard cells and pores, crisp microscope view."],
    ["parenkim", "Circular brightfield optical microscope micrograph of plant parenchyma mesophyll tissue: large rounded thin-walled green cells with intercellular air spaces and bright green chloroplasts visible around cell edges."],
    ["xilem", "Circular brightfield optical microscope micrograph of plant xylem vascular vessels stained bright crimson-red with Safranin: wide thick-walled hollow polygonal vessel tubes with spiral/ring lignified thickenings."],
    ["floem", "Circular brightfield optical microscope micrograph of plant phloem tissue stained emerald-teal with Fast Green: elongated sieve tubes with perforated sieve plates alongside smaller companion cells."],
    ["penyokong", "Circular brightfield optical microscope micrograph of plant collenchyma and sclerenchyma supporting tissue: thick unevenly reinforced pearly cell corners and dense lignified thick-walled stone cells in amber-green stain."],
    ["epitel", "Circular brightfield optical microscope micrograph of human simple columnar and stratified epithelial tissue stained H&E pink-purple: neatly aligned tall packed cells resting on a thin basement membrane."],
    ["otot", "Circular brightfield optical microscope micrograph of human muscle tissue stained H&E rich pink-red: parallel striated muscle fibers with repeating dark-light bands and elongated purple nuclei at edges."],
    ["saraf", "Circular brightfield optical microscope micrograph of stained multipolar neuron nerve tissue: star-shaped purple-indigo neuron cell bodies with radiating branching dendrites and long slender axon fibers on pale lilac background."],
    ["ikat", "Circular brightfield optical microscope micrograph of human connective tissue (blood & loose collagen fibers) stained Giemsa/H&E: biconcave red blood cells, purple-lobed white blood cells, and delicate pink wavy collagen fiber strands."],
  ];

  await runPool(
    slidePrompts.map(([id, p]) => () =>
      generateImage({
        relPath: `histology/${id}.png`,
        aspectRatio: "1:1",
        imageSize: "1K",
        background: "opaque",
        thinkingLevel: "medium",
        prompt: p,
      })
    ),
    3
  );

  // Leaf Cross-Section 2.5D Block (4:3, 2K) -> 4 layers
  await generateImage({
    relPath: "cross-sections/leaf/master.png",
    aspectRatio: "4:3",
    imageSize: "2K",
    background: "transparent",
    thinkingLevel: "high",
    prompt:
      "Isometric 2.5D textbook histological block cutaway of a green plant leaf cross-section floating isolated. " +
      "Clearly stratified horizontal layers from top to bottom: " +
      "(top) thin glossy waxy cuticle and translucent single-cell upper epidermis layer, " +
      "(upper-middle) tightly packed vertical column palisade parenchyma cells rich with bright green chloroplasts, " +
      "(lower-middle) loosely arranged rounded spongy mesophyll cells with air spaces plus a central circular vascular bundle vein (red xylem tubes on top, teal phloem tubes below), " +
      "(bottom) lower epidermis layer with two visible stomatal guard-cell openings.",
  });

  await decomposeLayers({
    masterRelPath: "cross-sections/leaf/master.png",
    aspectRatio: "4:3",
    imageSize: "2K",
    layerSpecs: [
      "ONLY the upper and lower epidermis layers and waxy cuticle at their exact original position and scale, with inner mesophyll and vascular bundle cleanly removed",
      "ONLY the tightly packed vertical column palisade parenchyma layer at its exact original position and scale on a transparent background",
      "ONLY the loose rounded spongy mesophyll layer at its exact original position and scale on a transparent background",
      "ONLY the central circular vascular bundle (red xylem and teal phloem tubes) at its exact original position and scale on a transparent background",
    ],
    outRelPaths: [
      "cross-sections/leaf/layers/0-epidermis.png",
      "cross-sections/leaf/layers/1-palisade.png",
      "cross-sections/leaf/layers/2-spongy.png",
      "cross-sections/leaf/layers/3-vascular.png",
    ],
  });

  // Stomach Wall Cross-Section 2.5D Block (4:3, 2K) -> 4 layers
  await generateImage({
    relPath: "cross-sections/stomach/master.png",
    aspectRatio: "4:3",
    imageSize: "2K",
    background: "transparent",
    thinkingLevel: "high",
    prompt:
      "Isometric 2.5D textbook histological block cutaway of a human stomach wall cross-section floating isolated. " +
      "Clearly stratified horizontal anatomical layers from top to bottom: " +
      "(top) folded pinkish-rose mucosal epithelial lining with gastric pits, " +
      "(upper-middle) pale cream-peach submucosa connective tissue layer with tiny red-blue capillary vessels, " +
      "(lower-middle) thick rich coral-crimson smooth muscle muscularis layers showing spindle muscle fibers, " +
      "(bottom) thin outer serosa sheath laced with delicate bright golden-yellow enteric nerve fibers.",
  });

  await decomposeLayers({
    masterRelPath: "cross-sections/stomach/master.png",
    aspectRatio: "4:3",
    imageSize: "2K",
    layerSpecs: [
      "ONLY the top folded pinkish-rose epithelial mucosa layer at its exact original position and scale on a transparent background",
      "ONLY the pale cream-peach submucosa connective tissue layer with tiny vessels at its exact original position and scale on a transparent background",
      "ONLY the thick coral-crimson smooth muscle layer at its exact original position and scale on a transparent background",
      "ONLY the thin outer serosa and bright golden-yellow nerve plexus fibers at their exact original position and scale on a transparent background",
    ],
    outRelPaths: [
      "cross-sections/stomach/layers/0-epitel.png",
      "cross-sections/stomach/layers/1-ikat.png",
      "cross-sections/stomach/layers/2-otot.png",
      "cross-sections/stomach/layers/3-saraf.png",
    ],
  });
}

// ============================================================================
// MODULE 3: HUMAN BODY + 4 ORGAN SYSTEMS + SEED PLANT
// ============================================================================
async function generateModule3() {
  console.log("\n=== MODULE 3: Human Body Silhouette, 4 Organ Systems, & Seed Plant ===");

  await generateImage({
    relPath: "organs/human/body-base.png",
    aspectRatio: "3:4",
    imageSize: "2K",
    background: "transparent",
    thinkingLevel: "high",
    prompt:
      "Clean, friendly educational anatomical illustration of a human head, neck, and torso (down to hips/upper thighs), straight front-facing symmetrical view, " +
      "rendered as a soft translucent frosted pale-ice-blue semi-transparent glass silhouette shell with subtle anatomical contour shading, completely empty inside (no internal organs shown), centered in frame.",
  });

  const systems = [
    {
      name: "digestive",
      overlayPrompt:
        "Keep the exact translucent pale-ice-blue human head and torso silhouette at identical position and scale, and draw inside it at accurate anatomical positions the complete human digestive system in vibrant 2.5D scientific illustration: " +
        "coral-pink oral cavity/mouth in head, straight muscular esophagus tube down chest, J-shaped peach-coral stomach on upper-left abdomen, tightly coiled warm-ochre small intestine in lower-center abdomen, and framed green-brown segmented large intestine wrapping around the small intestine.",
      objects: [
        "the oral cavity/mouth inside the head",
        "the straight esophagus tube",
        "the J-shaped stomach",
        "the coiled small intestine",
        "the framing large intestine (colon)",
      ],
      outPaths: [
        "organs/human/digestive/mulut.png",
        "organs/human/digestive/kerongkongan.png",
        "organs/human/digestive/lambung.png",
        "organs/human/digestive/usus_halus.png",
        "organs/human/digestive/usus_besar.png",
      ],
    },
    {
      name: "respiratory",
      overlayPrompt:
        "Keep the exact translucent pale-ice-blue human head and torso silhouette at identical position and scale, and draw inside it at accurate anatomical positions the human respiratory system in vibrant 2.5D scientific illustration: " +
        "nasal cavity in head, ringed cartilage trachea windpipe down neck, Y-splitting left and right bronchi tubes, and paired spongy coral-pink lungs filling the ribcage.",
      objects: [
        "the nasal cavity in the head",
        "the vertical ringed trachea windpipe",
        "the Y-branched left and right bronchi tubes",
        "the paired spongy coral-pink left and right lungs",
      ],
      outPaths: [
        "organs/human/respiratory/hidung.png",
        "organs/human/respiratory/trakea.png",
        "organs/human/respiratory/bronkus.png",
        "organs/human/respiratory/paru_paru.png",
      ],
    },
    {
      name: "circulatory",
      overlayPrompt:
        "Keep the exact translucent pale-ice-blue human head and torso silhouette at identical position and scale, and draw inside it at accurate anatomical positions the human circulatory system in vibrant 2.5D scientific illustration: " +
        "an anatomically accurate crimson-red four-chambered heart tilted slightly left in the chest, and branching bright crimson arteries + royal-blue veins extending cleanly up to the head, arms, and lower torso.",
      objects: [
        "ONLY the central anatomical crimson heart (without the distant branching vessels)",
        "ONLY the branching crimson artery and royal-blue vein blood vessel network",
      ],
      outPaths: [
        "organs/human/circulatory/jantung.png",
        "organs/human/circulatory/pembuluh_darah.png",
      ],
    },
    {
      name: "excretory",
      overlayPrompt:
        "Keep the exact translucent pale-ice-blue human head and torso silhouette at identical position and scale, and draw inside it at accurate anatomical positions the human excretory system in vibrant 2.5D scientific illustration: " +
        "paired bean-shaped mahogany-red kidneys on either side of the upper abdomen, two slender golden-cream ureter tubes descending downward, a rounded peach urinary bladder in the lower pelvis, and subtle translucent lungs + upper-arm skin patch highlighted softly in teal.",
      objects: [
        "the paired bean-shaped mahogany-red kidneys",
        "the two slender descending ureter tubes",
        "the rounded peach urinary bladder in the lower pelvis",
        "the translucent teal-accented lungs and skin excretion patch",
      ],
      outPaths: [
        "organs/human/excretory/ginjal.png",
        "organs/human/excretory/ureter.png",
        "organs/human/excretory/kandung_kemih.png",
        "organs/human/excretory/kulit_paru.png",
      ],
    },
  ];

  for (const sys of systems) {
    const masterRel = `organs/human/${sys.name}-master.png`;
    await editAnchoredImage({
      baseRelPath: "organs/human/body-base.png",
      relPath: masterRel,
      aspectRatio: "3:4",
      imageSize: "2K",
      background: "transparent",
      prompt: sys.overlayPrompt,
    });
    await segmentObjects({
      sourceRelPath: masterRel,
      objectSpecs: sys.objects,
      outRelPaths: sys.outPaths,
      aspectRatio: "3:4",
      imageSize: "2K",
    });
  }

  // Seed Plant Organism (3:4, 2K) -> 4 layers
  await generateImage({
    relPath: "organs/plant/master.png",
    aspectRatio: "3:4",
    imageSize: "2K",
    background: "transparent",
    thinkingLevel: "high",
    prompt:
      "Clean, vibrant 2.5D botanical scientific illustration of a complete young mango tree (seed plant) shown upright in full profile: " +
      "cleanly exposed underground branching earthy-tan taproot and lateral roots at bottom, sturdy upright woody brown stem/trunk in the middle with subtle vascular cutaway, " +
      "lush emerald-green leafy canopy spreading cleanly in upper-middle, and clusters of delicate cream mango blossoms plus 2 ripe golden-orange mango fruits on the upper branches. Centered cleanly with clear separation between roots, stem, leaves, and flowers/fruits.",
  });

  await decomposeLayers({
    masterRelPath: "organs/plant/master.png",
    aspectRatio: "3:4",
    imageSize: "2K",
    layerSpecs: [
      "ONLY the underground branching taproot and lateral root system at its exact original position and scale on a transparent background",
      "ONLY the upright woody stem and main branches at their exact original position and scale on a transparent background",
      "ONLY the emerald-green leaves and foliage canopy at their exact original position and scale on a transparent background",
      "ONLY the cream mango blossoms and ripe golden-orange mango fruits at their exact original position and scale on a transparent background",
    ],
    outRelPaths: [
      "organs/plant/layers/akar.png",
      "organs/plant/layers/batang.png",
      "organs/plant/layers/daun.png",
      "organs/plant/layers/bunga_buah.png",
    ],
  });
}

// ============================================================================
// MODULE 4: SPECIALIZED HIERARCHY CELLS
// ============================================================================
async function generateModule4() {
  console.log("\n=== MODULE 4: Hierarchy Specialized Cell Sprites ===");

  const cells = [
    [
      "smooth-muscle-cell",
      "A single human spindle-shaped (fusiform) smooth muscle cell in 2.5D scientific cutaway, tapered ends, smooth coral-pink sarcolemma, single central elongated violet nucleus, and fine myofibrils inside.",
    ],
    [
      "cardiac-muscle-cell",
      "A single branched striated human cardiac muscle cell (cardiomyocyte) in 2.5D scientific cutaway, visible cross-striations, dark intercalated disc junctions at branch ends, central violet nucleus, and dense coral mitochondria.",
    ],
    [
      "palisade-cell",
      "A single elongated rectangular plant palisade mesophyll cell in 2.5D scientific cutaway, rigid emerald cellulose cell wall, huge sky-blue central vacuole, violet nucleus, and numerous bright green chloroplasts lining the perimeter.",
    ],
  ];

  await runPool(
    cells.map(([id, p]) => () =>
      generateImage({
        relPath: `hierarchy/${id}.png`,
        aspectRatio: "1:1",
        imageSize: "1K",
        background: "transparent",
        thinkingLevel: "medium",
        prompt: p,
      })
    ),
    3
  );
}

async function main() {
  console.log("Starting Gemini Nano Banana 3 Asset Pipeline...");
  if (!ONLY || ONLY === "modul1") await generateModule1();
  if (!ONLY || ONLY === "modul2") await generateModule2();
  if (!ONLY || ONLY === "modul3") await generateModule3();
  if (!ONLY || ONLY === "modul4") await generateModule4();
  console.log("\nAsset generation finished!");
}

main().catch((err) => {
  console.error("Asset generation failed:", err);
  process.exit(1);
});
