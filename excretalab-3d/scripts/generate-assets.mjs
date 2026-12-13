import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

// Load GOOGLE_AI_STUDIO_KEY from workspace parent .env without printing/logging secrets
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const apiKey = process.env.GOOGLE_AI_STUDIO_KEY || process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Missing GOOGLE_AI_STUDIO_KEY or GEMINI_API_KEY in ../.env");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { apiVersion: "v1beta", timeout: 300_000 },
});

const RAW_DIR = path.resolve(process.cwd(), "assets-raw");
const ARGS = process.argv.slice(2);
const FORCE = ARGS.includes("--force");

const ART_STYLE =
  "Museum-grade medical-anatomical 2.5D cutaway illustration, bright clean studio lighting, rich realistic organic tissue shading, crisp silhouette edges, strictly zero text, zero labels, zero callout lines, zero arrows, zero numbers, zero white halo, zero outer drop shadow.";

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
  console.log(`[GEN]  ${relPath} (${aspectRatio}, ${imageSize}, bg=${background})`);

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
    if (imgs.length === 0) throw new Error("No image returned");
    return imgs;
  });

  fs.writeFileSync(outPath, Buffer.from(images[0], "base64"));
  console.log(`[OK]   ${relPath}`);
  return outPath;
}

async function editAnchoredImage({
  baseRelPath,
  relPath,
  prompt,
  aspectRatio = "1:1",
  imageSize = "1K",
  background = "transparent",
  thinkingLevel = "high",
}) {
  if (fileExists(relPath)) {
    console.log(`[SKIP] ${relPath}`);
    return path.join(RAW_DIR, relPath);
  }
  const basePath = path.join(RAW_DIR, baseRelPath);
  if (!fs.existsSync(basePath)) throw new Error(`Missing base image: ${baseRelPath}`);
  const outPath = path.join(RAW_DIR, relPath);
  ensureDir(outPath);
  console.log(`[EDIT] ${relPath} <- ${baseRelPath}`);

  const baseB64 = fs.readFileSync(basePath, { encoding: "base64" });
  const images = await withRetry(relPath, async () => {
    const res = await ai.interactions.create({
      model: "gemini-nano-banana-3",
      input: [
        { type: "image", mime_type: "image/png", data: baseB64 },
        { type: "text", text: prompt },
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
    if (imgs.length === 0) throw new Error("No image returned from anchored edit");
    return imgs;
  });

  fs.writeFileSync(outPath, Buffer.from(images[0], "base64"));
  console.log(`[OK]   ${relPath}`);
  return outPath;
}

async function segmentObjects({ sourceRelPath, objectSpecs, outRelPaths, aspectRatio = "3:4", imageSize = "2K" }) {
  const missingIndices = outRelPaths.map((p, idx) => (fileExists(p) ? -1 : idx)).filter((i) => i >= 0);
  if (missingIndices.length === 0) {
    console.log(`[SKIP] All segmented cutouts exist for ${sourceRelPath}`);
    return;
  }
  const sourceB64 = fs.readFileSync(path.join(RAW_DIR, sourceRelPath), { encoding: "base64" });

  if (missingIndices.length === outRelPaths.length) {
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
                `Extract ${outRelPaths.length} separate full-canvas transparent RGBA PNG cutouts from this image in exact order: ${numbered}. ` +
                `Keep every organ/layer at its EXACT original pixel position and scale on transparent background (do not re-center, enlarge, or crop). Zero text, zero labels.`,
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
      console.warn(`[WARN] Batch segmentation returned ${imgs.length}/${outRelPaths.length}; falling back to per-object.`);
    } catch (e) {
      console.warn(`[WARN] Batch segmentation failed (${e.message}); falling back to per-object.`);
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
              `Keep this part at its EXACT original pixel coordinates and scale (do not re-center, enlarge, or crop). Remove everything else cleanly. Zero text.`,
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
      if (outImgs.length === 0) throw new Error("Empty cutout image");
      return outImgs;
    });
    fs.writeFileSync(out, Buffer.from(imgs[0], "base64"));
    console.log(`[OK]   ${rel}`);
  }
}

async function decomposeLayers({ masterRelPath, layerSpecs, outRelPaths, aspectRatio = "1:1", imageSize = "2K" }) {
  const anyMissing = outRelPaths.some((p) => !fileExists(p));
  if (!anyMissing) {
    console.log(`[SKIP] All decomposed layers exist for ${masterRelPath}`);
    return;
  }
  const masterB64 = fs.readFileSync(path.join(RAW_DIR, masterRelPath), { encoding: "base64" });
  const numbered = layerSpecs.map((s, i) => `(${i + 1}) ${s}`).join(", ");
  console.log(`[DECOMP] ${masterRelPath} -> ${outRelPaths.length} layers`);

  try {
    const imgs = await withRetry(`decomp-${masterRelPath}`, async () => {
      const res = await ai.interactions.create({
        model: "gemini-nano-banana-3",
        input: [
          { type: "image", mime_type: "image/png", data: masterB64 },
          {
            type: "text",
            text:
              `Perform layer decomposition on this anatomical illustration into ${outRelPaths.length} separate full-canvas pixel-registered RGBA PNG layers in order: ${numbered}. ` +
              `Keep every structure at its EXACT original pixel coordinates and scale (do not crop or re-center). Preserve transparent background outside the tissue. Zero text.`,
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

    if (imgs.length >= outRelPaths.length) {
      outRelPaths.forEach((rel, i) => {
        const out = path.join(RAW_DIR, rel);
        ensureDir(out);
        fs.writeFileSync(out, Buffer.from(imgs[i], "base64"));
        console.log(`[OK]   ${rel}`);
      });
      return;
    }
    console.warn(`[WARN] Decomp returned ${imgs.length}/${outRelPaths.length}; falling back to single segmentation.`);
  } catch (e) {
    console.warn(`[WARN] Decomp failed (${e.message}); falling back to single segmentation.`);
  }

  await segmentObjects({ sourceRelPath: masterRelPath, objectSpecs: layerSpecs, outRelPaths, aspectRatio, imageSize });
}

async function generatePerceptionMaps(organDir, aspectRatio = "1:1") {
  const masterRel = `${organDir}/master.png`;
  await Promise.all([
    editAnchoredImage({
      baseRelPath: masterRel,
      relPath: `${organDir}/depth.png`,
      aspectRatio,
      imageSize: "1K",
      background: "opaque",
      thinkingLevel: "medium",
      prompt:
        "Generate a pixel-aligned dense monocular depth map of this exact anatomical specimen for 3D surface displacement. " +
        "Strictly preserve exact pixel alignment, aspect ratio, and silhouette. Smooth continuous grayscale gradients ONLY: raised foreground anatomical ridges, tubes, and capsules are bright white (#ffffff); mid-recessed tissues are medium gray; background outside the specimen is pure black (#000000). Zero text, zero grid lines.",
    }),
    editAnchoredImage({
      baseRelPath: masterRel,
      relPath: `${organDir}/normal.png`,
      aspectRatio,
      imageSize: "1K",
      background: "opaque",
      thinkingLevel: "medium",
      prompt:
        "Generate a pixel-aligned camera-space tangent-space 3D surface normal map of this exact anatomical specimen for PBR shading. " +
        "Strictly preserve exact pixel alignment and silhouette. Standard RGB normal-map palette (lavender-blue #8080ff for front-facing surfaces, cyan/pink/green shifts following the organic 3D curvature of lobes, vessels, tubules, and ridges). Flat #8080ff outside the specimen. Zero text.",
    }),
  ]);
}

async function runPool(tasks, concurrency = 3) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
}

async function main() {
  console.log("=== ExcretaLab 3D — Nano Banana 3 Pipeline Start ===");

  // 1. Hero Anatomical Masters (2K RGBA transparent)
  await runPool(
    [
      () =>
        generateImage({
          relPath: "torso/master.png",
          aspectRatio: "3:4",
          imageSize: "2K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Clean anatomical front cutaway of a human upper torso and pelvic silhouette containing clearly separated human excretory organs: translucent glass-like blue-tinted outer torso contour, pink pair of lungs with trachea at top chest, smooth reddish-brown liver with small green gallbladder upper right abdomen, pair of reddish-brown bean-shaped kidneys behind lower ribs, two thin cream ureters descending into a round muscular urinary bladder and short urethra at the bottom pelvis.",
        }),
      () =>
        generateImage({
          relPath: "kidney/master.png",
          aspectRatio: "1:1",
          imageSize: "2K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Detailed coronal longitudinal cutaway of a single human kidney in upright anatomical view: smooth dark-red outer renal capsule and pale tan-pink renal cortex, 7 clear triangular striated reddish-brown renal medullary pyramids, pale cream funnel-shaped renal pelvis leading out to a descending ureter tube, thick bright red renal artery branching into cortex and blue renal vein alongside it.",
        }),
      () =>
        generateImage({
          relPath: "skin/master.png",
          aspectRatio: "1:1",
          imageSize: "2K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Clean 3D isometric cross-section block of human skin on transparent background showing three clear horizontal layers: top peach epidermis with small visible sweat pores and two dark hair shafts emerging, middle pink dermis containing a prominent coiled pale-blue sweat gland (glandula sudorifera) with a duct rising straight to a surface pore, fine red arterial and blue venous capillary loops, and a hair follicle with sebaceous gland, bottom golden-yellow lobular fat layer (hypodermis).",
        }),
      () =>
        generateImage({
          relPath: "lungs/master.png",
          aspectRatio: "1:1",
          imageSize: "2K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Anatomical front cutaway of human lungs on transparent background: cartilage-ringed trachea splitting into left and right bronchi and fine branching bronchioles, soft coral-pink spongy lung tissue on the left lobe, and a prominent right lobe cutaway revealing a magnified grape-like cluster of hollow pink alveolar sacs wrapped tightly by a fine net of red and blue pulmonary capillary blood vessels.",
        }),
      () =>
        generateImage({
          relPath: "liver/master.png",
          aspectRatio: "1:1",
          imageSize: "2K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Clean anatomical front view of a healthy human liver (hepar) with partial hepatic lobule cutaway on transparent background: smooth glossy deep reddish-brown right lobe and smaller left lobe separated by falciform ligament, a distinct pear-shaped emerald-green gallbladder tucked underneath with green common bile duct, plus red hepatic artery and purple-blue portal vein entering at the bottom hilum.",
        }),
      () =>
        generateImage({
          relPath: "nephron/master.png",
          aspectRatio: "4:3",
          imageSize: "2K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Clean horizontal textbook-grade 2.5D anatomical diagram of a single human nephron on transparent background, neatly organized left-to-right: top-left bright red coiled glomerulus capillary tuft enclosed inside a translucent C-shaped cream Bowman's capsule, leading rightward into a wavy golden-tan proximal convoluted tubule (PCT), dipping straight down center into a tall U-shaped loop of Henle, rising to a wavy distal convoluted tubule (DCT), and draining into a vertical pale cream collecting duct on the right side with side branches; delicate red and blue peritubular capillaries loosely loop around the tubules without obscuring them.",
        }),
    ],
    3,
  );

  // 2. Layer Decomposition & Multi-Object Segmentation (pixel-registered RGBA)
  await Promise.all([
    segmentObjects({
      sourceRelPath: "torso/master.png",
      aspectRatio: "3:4",
      imageSize: "2K",
      outRelPaths: [
        "torso/layer_shell.png",
        "torso/layer_lungs.png",
        "torso/layer_liver.png",
        "torso/layer_urinary.png",
      ],
      objectSpecs: [
        "the translucent outer human torso silhouette contour ONLY (with empty interior)",
        "the lungs and trachea ONLY",
        "the liver and green gallbladder ONLY",
        "the kidneys, ureters, urinary bladder, and urethra ONLY",
      ],
    }),
    decomposeLayers({
      masterRelPath: "kidney/master.png",
      aspectRatio: "1:1",
      imageSize: "2K",
      outRelPaths: ["kidney/layer_capsule.png", "kidney/layer_medulla.png", "kidney/layer_pelvis.png"],
      layerSpecs: [
        "outer fibrous renal capsule and pale outer cortex rim ONLY",
        "triangular striated renal medullary pyramids ONLY",
        "pale cream renal pelvis, ureter, red renal artery, and blue renal vein ONLY",
      ],
    }),
    decomposeLayers({
      masterRelPath: "skin/master.png",
      aspectRatio: "1:1",
      imageSize: "2K",
      outRelPaths: ["skin/layer_epidermis.png", "skin/layer_dermis.png", "skin/layer_hypodermis.png"],
      layerSpecs: [
        "top peach epidermis layer with sweat pores and upper hair shafts ONLY",
        "middle pink dermis layer with coiled sweat gland, capillary loops, and hair follicle ONLY",
        "bottom golden-yellow adipose hypodermis tissue block ONLY",
      ],
    }),
  ]);

  // 3. Dense Visual Perception (Depth + 3D Surface Normals for all 6 organs)
  await runPool(
    [
      () => generatePerceptionMaps("torso", "3:4"),
      () => generatePerceptionMaps("kidney", "1:1"),
      () => generatePerceptionMaps("skin", "1:1"),
      () => generatePerceptionMaps("lungs", "1:1"),
      () => generatePerceptionMaps("liver", "1:1"),
      () => generatePerceptionMaps("nephron", "4:3"),
    ],
    3,
  );

  // 4. Alpha-Preserving Anchored Pathology Edits (pixel-locked to healthy masters)
  await runPool(
    [
      () =>
        editAnchoredImage({
          baseRelPath: "kidney/master.png",
          relPath: "kidney/pathology_stone.png",
          aspectRatio: "1:1",
          imageSize: "1K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Edit this exact kidney cutaway keeping exact silhouette, size, and pixel registration: add 3 jagged brownish-yellow calcium oxalate kidney stones lodged inside the renal pelvis and blocking the upper ureter outlet, with mild dark-red swelling around the blocked calyx. Preserve transparent background and zero text.",
        }),
      () =>
        editAnchoredImage({
          baseRelPath: "kidney/master.png",
          relPath: "kidney/pathology_nefritis.png",
          aspectRatio: "1:1",
          imageSize: "1K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Edit this exact kidney cutaway keeping exact silhouette and pixel registration: show acute nephritis inflammation with swollen deep crimson-red irritated cortex, congested dark medullary pyramids, and subtle pale patchy necrotic spots across the filtering tissue. Preserve transparent background and zero text.",
        }),
      () =>
        editAnchoredImage({
          baseRelPath: "liver/master.png",
          relPath: "liver/pathology_cirrhosis.png",
          aspectRatio: "1:1",
          imageSize: "1K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Edit this exact human liver keeping exact silhouette, position, and pixel registration: transform healthy smooth reddish-brown liver tissue into fibrotic cirrhotic liver with bumpy nodular pale tan-yellow scarring and jaundiced yellow-green engorged bile ducts. Preserve transparent background and zero text.",
        }),
      () =>
        editAnchoredImage({
          baseRelPath: "skin/master.png",
          relPath: "skin/pathology_miliaria.png",
          aspectRatio: "1:1",
          imageSize: "1K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Edit this exact skin cross-section keeping exact block geometry and pixel registration: show miliaria (prickly heat rash) and clogged pore inflammation with swollen red bumps on the epidermis pores, blocked sweat ducts, and reddened irritated tissue around the coiled sweat gland. Preserve transparent background and zero text.",
        }),
      () =>
        editAnchoredImage({
          baseRelPath: "lungs/master.png",
          relPath: "lungs/pathology_emphysema.png",
          aspectRatio: "1:1",
          imageSize: "1K",
          background: "transparent",
          thinkingLevel: "high",
          prompt:
            "Edit this exact lungs cutaway keeping exact silhouette and pixel registration: show chronic emphysema and bronchitis damage with smoky charcoal-grey tar deposits across lung lobes, narrowed inflamed red bronchioles, and broken enlarged pale-grey alveolar sacs with weakened capillaries. Preserve transparent background and zero text.",
        }),
    ],
    3,
  );

  console.log("=== ExcretaLab 3D — Nano Banana 3 Generation Complete ===");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
