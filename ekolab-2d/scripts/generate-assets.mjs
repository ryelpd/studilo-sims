import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';

// Load GOOGLE_AI_STUDIO_KEY / GEMINI_API_KEY from workspace parent .env without logging secrets
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const apiKey = process.env.GOOGLE_AI_STUDIO_KEY || process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Missing GOOGLE_AI_STUDIO_KEY or GEMINI_API_KEY in ../.env');
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { apiVersion: 'v1beta', timeout: 300_000 },
});

const OUT_DIR = path.resolve(process.cwd(), 'public/assets');
const ARGS = process.argv.slice(2);
const FORCE = ARGS.includes('--force');
const ONLY_SAMPLE = ARGS.includes('--sample');
const ONLY_ECOSYSTEMS = ARGS.includes('--ecosystems');
const ONLY_STATES = ARGS.includes('--states');
const ONLY_MAPS = ARGS.includes('--maps');
const ONLY_CUTOUTS = ARGS.includes('--cutouts');
const ONLY_DIAGRAMS = ARGS.includes('--diagrams');
const RUN_ALL =
  ARGS.includes('--all') ||
  (!ONLY_SAMPLE &&
    !ONLY_ECOSYSTEMS &&
    !ONLY_STATES &&
    !ONLY_MAPS &&
    !ONLY_CUTOUTS &&
    !ONLY_DIAGRAMS);

// Strict 1K resolution cap — never 2K, 4K, 8K, or upscale
const STRICT_IMAGE_SIZE = '1K';

const PAPER_DIORAMA_STYLE =
  'Tactile layered paper-craft realistic diorama illustration, handcrafted multi-layer cut cotton paper texture with subtle warm studio daylight shadows between paper strata, warm Indonesian natural ecology palette, bright museum-grade depth, strictly zero text, zero labels, zero letters, zero numbers, zero watermark.';

const CUTOUT_STYLE =
  'Single isolated handcrafted layered paper-craft realistic miniature illustration centered on a fully transparent background, crisp clean die-cut paper edges, soft subtle internal paper texture, bright child-friendly natural colors, strictly zero text, zero labels, zero watermark, zero background box.';

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function fileReady(absPath, minBytes = 1024) {
  return !FORCE && fs.existsSync(absPath) && fs.statSync(absPath).size > minBytes;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractOutputs(interaction) {
  const images = [];
  const svgs = [];
  const collect = (item) => {
    if (!item || typeof item !== 'object') return;
    if (item.type === 'image' && item.data) {
      if (item.mime_type === 'image/svg+xml') {
        svgs.push(item.data);
      } else {
        images.push(item.data);
      }
    } else if (item.type === 'text' && typeof item.text === 'string' && item.text.includes('<svg')) {
      const m = item.text.match(/<svg[\s\S]*?<\/svg>/i);
      if (m) svgs.push(Buffer.from(m[0], 'utf8').toString('base64'));
    }
  };

  if (Array.isArray(interaction?.outputs)) {
    for (const out of interaction.outputs) collect(out);
  }
  if (Array.isArray(interaction?.steps)) {
    for (const step of interaction.steps) {
      if (Array.isArray(step?.content)) {
        for (const block of step.content) collect(block);
      }
    }
  }
  if (interaction?.output_image?.data) collect(interaction.output_image);
  return { images, svgs };
}

async function callNanoBanana({
  input,
  aspectRatio = '16:9',
  background = 'opaque',
  thinkingLevel = 'medium',
  useGrounding = false,
  task = undefined,
}) {
  const generation_config = {
    thinking_level: thinkingLevel,
  };
  if (task) {
    generation_config.image_config = { task };
  }

  const buildReq = (withOptional) => {
    const req = {
      model: 'gemini-nano-banana-3',
      input,
      generation_config: withOptional ? generation_config : { thinking_level: thinkingLevel },
      response_format: {
        type: 'image',
        background,
        mime_type: 'image/png',
        aspect_ratio: aspectRatio,
        image_size: STRICT_IMAGE_SIZE,
      },
    };
    if (withOptional && useGrounding) {
      req.tools = [{ type: 'google_search' }];
    }
    return req;
  };

  let lastErr;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await ai.interactions.create(buildReq(attempt <= 2));
    } catch (err) {
      lastErr = err;
      const msg = err?.message ?? String(err);
      const isTransient = /429|500|502|503|504|timeout|rate|quota|ECONNRESET|ETIMEDOUT|terminated|fetch failed|socket|UND_ERR/i.test(
        msg
      );
      if (attempt < 5 && (isTransient || useGrounding || task)) {
        const waitMs = 3000 * attempt;
        console.warn(`  [RETRY ${attempt}/4] ${msg.slice(0, 120)} (waiting ${waitMs}ms)`);
        await sleep(waitMs);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function trimTransparentPng(buffer) {
  try {
    return await sharp(buffer).trim({ threshold: 8 }).png().toBuffer();
  } catch {
    return buffer;
  }
}

async function generateSingleImage({
  relPath,
  prompt,
  aspectRatio = '1:1',
  background = 'transparent',
  thinkingLevel = 'medium',
  useGrounding = false,
  trimAlpha = false,
}) {
  const outPath = path.join(OUT_DIR, relPath);
  if (fileReady(outPath)) {
    console.log(`[SKIP] ${relPath}`);
    return outPath;
  }
  ensureDir(outPath);

  const styleSuffix = background === 'transparent' ? CUTOUT_STYLE : PAPER_DIORAMA_STYLE;
  console.log(`[GEN]  ${relPath} (${aspectRatio}, ${STRICT_IMAGE_SIZE}, bg=${background}, think=${thinkingLevel})`);
  const res = await callNanoBanana({
    input: `${prompt} ${styleSuffix}`,
    aspectRatio,
    background,
    thinkingLevel,
    useGrounding,
  });

  const { images } = extractOutputs(res);
  if (images.length === 0) throw new Error(`No image returned for ${relPath}`);
  let buf = Buffer.from(images[0], 'base64');
  if (trimAlpha && background === 'transparent') {
    buf = await trimTransparentPng(buf);
  }
  fs.writeFileSync(outPath, buf);
  console.log(`[OK]   ${relPath} (${buf.length} bytes)`);
  return outPath;
}

async function generateAnchoredEdit({
  baseRelPath,
  outRelPath,
  editPrompt,
  aspectRatio = '16:9',
  thinkingLevel = 'high',
  rawPrompt = false,
}) {
  const outPath = path.join(OUT_DIR, outRelPath);
  if (fileReady(outPath)) {
    console.log(`[SKIP] ${outRelPath}`);
    return outPath;
  }
  const basePath = path.join(OUT_DIR, baseRelPath);
  if (!fs.existsSync(basePath)) {
    throw new Error(`Base image missing for anchored edit: ${baseRelPath}`);
  }
  ensureDir(outPath);

  const baseB64 = fs.readFileSync(basePath).toString('base64');
  console.log(`[EDIT] ${outRelPath} anchored to ${baseRelPath} (${STRICT_IMAGE_SIZE}, think=${thinkingLevel})`);

  const fullText = rawPrompt
    ? editPrompt
    : `${editPrompt} Keep the exact camera angle, horizon line, composition, and landscape layout pixel-aligned with the base image. ${PAPER_DIORAMA_STYLE}`;

  const res = await callNanoBanana({
    input: [
      { type: 'text', text: fullText },
      { type: 'image', data: baseB64, mime_type: 'image/png' },
    ],
    aspectRatio,
    background: 'opaque',
    thinkingLevel,
  });

  const { images } = extractOutputs(res);
  if (images.length === 0) throw new Error(`No edited image returned for ${outRelPath}`);
  const buf = Buffer.from(images[0], 'base64');
  fs.writeFileSync(outPath, buf);
  console.log(`[OK]   ${outRelPath} (${buf.length} bytes)`);
  return outPath;
}

// ============================================================================
// 1. 4 INDONESIAN ECOSYSTEMS: normal + 3 hierarchy levels + 5 condition states + 2 perception maps
// ============================================================================
const ECOSYSTEMS = [
  {
    id: 'sawah',
    normalPrompt:
      'Wide 16:9 sunlit Indonesian terraced rice paddy (sawah) ecosystem diorama: lush emerald green rice plants in flooded paddy water reflecting golden morning sunlight, grasshoppers and frogs among rice stalks, a small field mouse, a paddy snake, a soaring Javan hawk-eagle in the warm sky, mushrooms and earthworms on dark humus soil bank in foreground, distant misty volcanic mountains.',
    individuPrompt:
      'Macro close-up 16:9 paper-craft diorama of ONE single healthy green rice plant (padi) standing alone in clear shallow paddy water with warm morning sunlight, soft bokeh background, representing 1 individual organism.',
    populasiPrompt:
      'Medium 16:9 paper-craft diorama of a dense cluster of many identical green rice plants (populasi padi) growing together in flooded terraced paddy soil, warm daylight, no other animal species visible.',
    komunitasPrompt:
      'Wide 16:9 paper-craft diorama of a living community in a rice field: green rice plants, grasshoppers, frogs, a field mouse, a paddy snake, and mushrooms interacting together, cropped tight on the living organisms with minimal sky.',
    suburEdit:
      'Transform the rice field into an ultra-fertile thriving condition: brighter golden sunlight beams, crystal-clear abundant irrigation water, vibrant emerald rice plants with tiny glowing oxygen bubbles rising from leaves, healthy frogs and insects.',
    keringEdit:
      'Transform the exact same rice field into a severe drought condition: cracked dry mud instead of paddy water, wilted yellowed-brown rice stalks, dim hazy pale sunlight, frogs and fish gone, dry parched soil.',
    asapEdit:
      'Transform the exact same rice field under thick smoky haze blocking sunlight: dense grey-brown smoke clouds filling the upper sky, dim muted lighting, stressed drooping pale rice plants, fewer active animals.',
    tanpaPenguraiEdit:
      'Transform the exact same rice field with NO decomposers: dead dry leaves, withered stalks, and fallen organic litter piling up unrotted across the soil banks, dull nutrient-poor yellowish rice plants.',
    tanpaPredatorEdit:
      'Transform the exact same rice field with NO top predators (no eagle, no snake): a massive swarm of grasshoppers and field mice overrunning and chewing down the rice plants.',
  },
  {
    id: 'hutan',
    normalPrompt:
      'Wide 16:9 Indonesian tropical rainforest (hutan hujan tropis) diorama: towering dipterocarp meranti trees with sunbeams piercing the green canopy, lush ferns on the forest floor, a Sumatran deer, an orangutan in branches, a hornbill bird, a forest snake, a Sumatran tiger resting on a mossy log, and colorful bracket fungi on decaying wood.',
    individuPrompt:
      'Macro close-up 16:9 paper-craft diorama of ONE single young green tropical fern plant (pakis) on mossy rainforest soil illuminated by a soft sunbeam, representing 1 individual organism.',
    populasiPrompt:
      'Medium 16:9 paper-craft diorama of a group of many tropical ferns (populasi pakis) clustering together across the damp rainforest floor, warm dappled sunlight.',
    komunitasPrompt:
      'Wide 16:9 paper-craft diorama of a tropical rainforest living community: tall trees, ferns, deer, orangutan, hornbill, snake, tiger, and bracket fungi interacting closely together.',
    suburEdit:
      'Transform the rainforest into an ultra-lush thriving state: rich golden sunbeams through emerald canopy, mist-kissed vibrant ferns, clear forest stream, glowing vitality in every plant and animal.',
    keringEdit:
      'Transform the exact same rainforest into a dry drought state: parched brown forest floor, drooping dry ferns and yellowed leaves, dry streambed, dim dusty sunlight.',
    asapEdit:
      'Transform the exact same rainforest under thick forest-fire smoke haze: dense grey-orange smoke filling the canopy, weak dim sunlight blocked from reaching the leaves, stressed wilting foliage.',
    tanpaPenguraiEdit:
      'Transform the exact same rainforest with NO decomposers (no fungi or microbes): thick piles of unrotted dead branches and fallen brown leaves covering the forest floor, pale stunted ferns.',
    tanpaPredatorEdit:
      'Transform the exact same rainforest with NO top predators (no tiger, no eagle): an overpopulation of deer and plant-eating insects stripping the forest ferns and young saplings bare.',
  },
  {
    id: 'sungai',
    normalPrompt:
      'Wide 16:9 Indonesian freshwater river and lake (sungai & danau) ecosystem cross-section diorama: clear turquoise-blue river water showing underwater green algae, water hyacinth and lotus pads on the surface, small fish, freshwater shrimp, a frog on a lily pad, a snakehead fish, a white egret wading near smooth river stones, and aquatic worms on the muddy riverbed.',
    individuPrompt:
      'Macro close-up 16:9 paper-craft diorama of ONE single lotus water-lily plant floating on calm clear river water in warm sunlight, representing 1 individual organism.',
    populasiPrompt:
      'Medium 16:9 paper-craft diorama of a cluster of many lotus plants and water hyacinths (populasi tumbuhan air) covering a calm section of sunlit river water.',
    komunitasPrompt:
      'Wide 16:9 paper-craft diorama of a river living community: lotus plants, underwater algae, small fish, shrimp, frog, snakehead fish, and egret interacting together in and around the water.',
    suburEdit:
      'Transform the river into a crystal-clear thriving state: sparkling sunlit water, lush blooming lotus flowers, abundant tiny oxygen bubbles rising from underwater algae, lively fish.',
    keringEdit:
      'Transform the exact same river into a severe drought state: receding shallow muddy puddles, exposed dry cracked river stones, wilted brown lotus pads, almost no fish visible.',
    asapEdit:
      'Transform the exact same river under thick dark smoke haze blocking the sun: gloomy dim grey sky, murky shadowed water surface, faint sunlight unable to reach underwater algae.',
    tanpaPenguraiEdit:
      'Transform the exact same river with NO decomposers: murky stagnant water filled with decaying unrotted plant debris and dead fish remains on the riverbed, stressed plants.',
    tanpaPredatorEdit:
      'Transform the exact same river with NO top predators (no egret, no snakehead fish): an overcrowded swarm of small fish and shrimp depleting all underwater algae and lotus roots.',
  },
  {
    id: 'karang',
    normalPrompt:
      'Wide 16:9 Indonesian tropical coral reef (terumbu karang) underwater diorama: sunbeams shimmering through clear turquoise ocean water, colorful branching corals, green seagrass beds, tiny glowing phytoplankton, clownfish, a green sea turtle, snapper fish, an octopus, a reef shark patrolling in deeper blue water, and sea cucumbers on sandy seabed.',
    individuPrompt:
      'Macro close-up 16:9 paper-craft diorama of ONE single bright orange-and-white clownfish swimming beside a coral anemone in sunlit turquoise water, representing 1 individual organism.',
    populasiPrompt:
      'Medium 16:9 paper-craft diorama of a school of many identical clownfish (populasi ikan badut) swimming together over a sunlit coral reef.',
    komunitasPrompt:
      'Wide 16:9 paper-craft diorama of a coral reef living community: seagrass, corals, clownfish, sea turtle, snapper, octopus, and reef shark interacting together.',
    suburEdit:
      'Transform the coral reef into a vibrant ultra-healthy state: bright turquoise sunbeams, vivid colorful living corals, lush green seagrass with oxygen micro-bubbles, abundant diverse fish.',
    keringEdit:
      'Transform the exact same coral reef into a bleached/low-light stressed state: pale white bleached corals, dim murky greenish water, sparse withered seagrass, few fish.',
    asapEdit:
      'Transform the exact same coral reef under heavy surface smoke/ash shadow: dark dim underwater lighting, sunbeams completely blocked from reaching the seagrass and corals.',
    tanpaPenguraiEdit:
      'Transform the exact same coral reef with NO decomposers (no sea cucumbers or bacteria): dead organic debris and cloudy detritus blanketing the sandy seabed and suffocating seagrass.',
    tanpaPredatorEdit:
      'Transform the exact same coral reef with NO top predators (no reef shark, no octopus): an overwhelming swarm of herbivorous fish and sea urchins stripping the seagrass and coral algae bare.',
  },
];

const DEPTH_PROMPT =
  'Generate a high-precision monocular metric depth map of this exact 16:9 scene in grayscale: pure white (#FFFFFF) for closest foreground elements, smooth medium gray gradients for midground elements, and dark gray to black (#000000) for distant sky and horizon. Strictly grayscale depth map only, zero text, zero color.';

const BIOTIC_MASK_PROMPT =
  'Generate a clean 16:9 semantic segmentation mask of this exact scene: color ALL living organisms (plants, trees, grass, algae, fish, insects, birds, mammals, fungi) in solid bright emerald green (#34D399), color ALL non-living abiotic elements (sunlight rays, sky, water, soil, rocks, sand) in solid bright sky blue (#38BDF8), with crisp clean boundaries and zero text.';

// ============================================================================
// 2. 38 TRANSPARENT RGBA CUTOUTS (9 Sawah + 9 Hutan + 8 Sungai + 9 Karang + 3 Abiotic)
// ============================================================================
const CUTOUTS = [
  // Sawah (9)
  { relPath: 'cutouts/sawah/padi.png', prompt: 'Healthy golden-green Indonesian rice plant (tanaman padi) with ripe grain panicles and green leaves' },
  { relPath: 'cutouts/sawah/rumput.png', prompt: 'Fresh green wild paddy field grass tuft (rumput hijau) with slender blades' },
  { relPath: 'cutouts/sawah/belalang.png', prompt: 'Bright green tropical grasshopper (belalang hijau) in side profile' },
  { relPath: 'cutouts/sawah/ulat.png', prompt: 'Cute plump green leaf caterpillar (ulat daun) on a small green leaf' },
  { relPath: 'cutouts/sawah/tikus.png', prompt: 'Small brown Indonesian field mouse (tikus sawah) in alert side pose' },
  { relPath: 'cutouts/sawah/katak.png', prompt: 'Bright green rice-field frog (katak sawah) sitting in side profile' },
  { relPath: 'cutouts/sawah/ular.png', prompt: 'Slender olive-green rice-field snake (ular sawah) coiled gently' },
  { relPath: 'cutouts/sawah/elang.png', prompt: 'Majestic brown-and-white Javan hawk-eagle (elang jawa) with spread wings' },
  { relPath: 'cutouts/sawah/pengurai-sawah.png', prompt: 'Cluster of warm brown soil mushrooms and a small pink earthworm (jamur & cacing pengurai)' },

  // Hutan Hujan Tropis (9)
  { relPath: 'cutouts/hutan/pohon-meranti.png', prompt: 'Tall lush Indonesian tropical rainforest meranti tree with layered green canopy' },
  { relPath: 'cutouts/hutan/pakis.png', prompt: 'Vibrant green tropical rainforest fern plant (tumbuhan pakis) with curled fronds' },
  { relPath: 'cutouts/hutan/rusa.png', prompt: 'Gentle brown Indonesian forest deer (rusa timor) standing in side profile' },
  { relPath: 'cutouts/hutan/orangutan.png', prompt: 'Friendly reddish-orange Sumatran orangutan holding a small forest fruit' },
  { relPath: 'cutouts/hutan/burung-enggang.png', prompt: 'Colorful Indonesian rhinoceros hornbill bird (burung enggang) perched in profile' },
  { relPath: 'cutouts/hutan/ular-piton.png', prompt: 'Patterned golden-brown forest python snake coiled on a small branch' },
  { relPath: 'cutouts/hutan/harimau.png', prompt: 'Proud Sumatran tiger (harimau sumatra) walking in side profile' },
  { relPath: 'cutouts/hutan/elang-jawa.png', prompt: 'Crested Javanese forest eagle (elang jawa) perched alertly' },
  { relPath: 'cutouts/hutan/pengurai-hutan.png', prompt: 'Orange-and-cream tropical bracket fungi mushrooms growing on a small mossy twig' },

  // Sungai & Danau (8)
  { relPath: 'cutouts/sungai/fitoplankton.png', prompt: 'Cluster of glowing emerald-green microscopic freshwater phytoplankton and spirulina algae' },
  { relPath: 'cutouts/sungai/eceng-gondok.png', prompt: 'Blooming pink lotus flower and green floating water lily pad (teratai air)' },
  { relPath: 'cutouts/sungai/ikan-kecil.png', prompt: 'Silver-and-teal small freshwater river fish (ikan kecil / wader) swimming in profile' },
  { relPath: 'cutouts/sungai/udang-air.png', prompt: 'Translucent pale-orange freshwater river shrimp (udang air tawar) in side profile' },
  { relPath: 'cutouts/sungai/katak-sungai.png', prompt: 'Green-and-gold river frog sitting on a small round lily pad' },
  { relPath: 'cutouts/sungai/ikan-gabus.png', prompt: 'Sleek dark-spotted Indonesian snakehead fish (ikan gabus) swimming in profile' },
  { relPath: 'cutouts/sungai/bangau.png', prompt: 'Graceful white Indonesian egret bird (burung bangau) standing in profile' },
  { relPath: 'cutouts/sungai/pengurai-sungai.png', prompt: 'Aquatic decomposer microbes and tiny red riverbed worms on a small dark pebble' },

  // Terumbu Karang (9)
  { relPath: 'cutouts/karang/fitoplankton-laut.png', prompt: 'Luminous turquoise-green marine phytoplankton micro-algae cluster' },
  { relPath: 'cutouts/karang/lamun.png', prompt: 'Lush green underwater tropical seagrass blades (lamun laut) swaying gently' },
  { relPath: 'cutouts/karang/zooplankton.png', prompt: 'Tiny translucent pink-and-orange marine krill zooplankton in side profile' },
  { relPath: 'cutouts/karang/ikan-badut.png', prompt: 'Bright orange-and-white clownfish (ikan badut) swimming happily' },
  { relPath: 'cutouts/karang/penyu.png', prompt: 'Graceful green sea turtle (penyu hijau) swimming in side view' },
  { relPath: 'cutouts/karang/ikan-kakap.png', prompt: 'Vibrant coral-red Indonesian red snapper fish (ikan kakap merah) in side profile' },
  { relPath: 'cutouts/karang/gurita.png', prompt: 'Clever warm-purple reef octopus (gurita) with curled tentacles' },
  { relPath: 'cutouts/karang/hiu.png', prompt: 'Sleek grey-and-white blacktip reef shark (hiu karang) swimming in profile' },
  { relPath: 'cutouts/karang/pengurai-laut.png', prompt: 'Spotted brown tropical sea cucumber (teripang pengurai) on a tiny bit of coral sand' },

  // Abiotik / Energi (3)
  { relPath: 'cutouts/abiotic/matahari.png', prompt: 'Warm radiant golden paper-craft sun with layered rays representing solar energy' },
  { relPath: 'cutouts/abiotic/air-awan.png', prompt: 'Soft layered cream-white raincloud with sparkling sky-blue water droplets' },
  { relPath: 'cutouts/abiotic/tanah-humus.png', prompt: 'Rich dark-brown fertile humus soil mound with small smooth river pebbles' },
];

// ============================================================================
// 3. 2 LAYERED SVGs (svg_layering task)
// ============================================================================
const DIAGRAMS = [
  {
    relPath: 'diagrams/bagan-alir-ekosistem.svg',
    prompt:
      'Clean layered vector diagram template for an elementary science Energy Flow Chart (Bagan Alir Transfer Energi): warm cream paper backdrop, 5 rounded horizontal connected slot frames from left to right (Sun -> Producer -> Consumer I -> Consumer II -> Consumer III) plus a bottom return loop arrow to Decomposer, warm golden, emerald green, and sky blue paper-craft tones, strictly zero text and zero numbers.',
  },
  {
    relPath: 'diagrams/piramida-energi-ekosistem.svg',
    prompt:
      'Clean layered vector diagram template for an elementary science Energy Pyramid (Piramida Energi): warm cream paper backdrop, 4 stacked trapezoidal tiers from wide emerald-green base (Producer) narrowing upward through amber-yellow, warm-orange, to coral-red apex (Top Consumer), with subtle heat-loss side arrows, strictly zero text and zero numbers.',
  },
];

async function generateSvgDiagram({ relPath, prompt }) {
  const outPath = path.join(OUT_DIR, relPath);
  if (fileReady(outPath, 256)) {
    console.log(`[SKIP] ${relPath}`);
    return outPath;
  }
  ensureDir(outPath);
  console.log(`[SVG]  ${relPath} (svg_layering, ${STRICT_IMAGE_SIZE})`);

  try {
    const res = await callNanoBanana({
      input: prompt,
      aspectRatio: '16:9',
      background: 'opaque',
      thinkingLevel: 'medium',
      task: 'svg_layering',
    });
    const { svgs } = extractOutputs(res);
    if (svgs.length > 0) {
      const svgBuf = Buffer.from(svgs[0], 'base64');
      fs.writeFileSync(outPath, svgBuf);
      console.log(`[OK]   ${relPath} (${svgBuf.length} bytes)`);
      return outPath;
    }
  } catch (err) {
    console.warn(`  [WARN] svg_layering fallback for ${relPath}: ${err?.message ?? err}`);
  }

  // Deterministic clean layered SVG fallback if API returns raster-only
  const fallbackSvg = relPath.includes('piramida')
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <rect width="1280" height="720" fill="#fffdf9" rx="16"/>
  <g id="tier-4"><polygon points="560,110 720,110 780,230 500,230" fill="#f87171" stroke="#22211e" stroke-width="3"/></g>
  <g id="tier-3"><polygon points="480,245 800,245 870,365 410,365" fill="#fb923c" stroke="#22211e" stroke-width="3"/></g>
  <g id="tier-2"><polygon points="390,380 890,380 970,500 310,500" fill="#fbbf24" stroke="#22211e" stroke-width="3"/></g>
  <g id="tier-1"><polygon points="290,515 990,515 1080,640 200,640" fill="#34d399" stroke="#22211e" stroke-width="3"/></g>
</svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <rect width="1280" height="720" fill="#fffdf9" rx="16"/>
  <g id="slot-sun"><circle cx="150" cy="300" r="76" fill="#fde047" stroke="#22211e" stroke-width="3"/></g>
  <g id="slot-1"><rect x="280" y="210" width="180" height="180" rx="18" fill="#d1fae5" stroke="#22211e" stroke-width="3"/></g>
  <g id="slot-2"><rect x="520" y="210" width="180" height="180" rx="18" fill="#fef3c7" stroke="#22211e" stroke-width="3"/></g>
  <g id="slot-3"><rect x="760" y="210" width="180" height="180" rx="18" fill="#ffedd5" stroke="#22211e" stroke-width="3"/></g>
  <g id="slot-4"><rect x="1000" y="210" width="180" height="180" rx="18" fill="#fee2e2" stroke="#22211e" stroke-width="3"/></g>
  <g id="slot-decomposer"><rect x="520" y="480" width="220" height="130" rx="18" fill="#ede9fe" stroke="#22211e" stroke-width="3"/></g>
</svg>`;
  fs.writeFileSync(outPath, fallbackSvg, 'utf8');
  console.log(`[OK]   ${relPath} (layered SVG fallback)`);
  return outPath;
}

async function runPool(tasks, concurrency = 2) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async (_, workerIdx) => {
    if (workerIdx > 0) await sleep(workerIdx * 800);
    while (idx < tasks.length) {
      const current = tasks[idx++];
      await current();
    }
  });
  await Promise.all(workers);
}

async function main() {
  console.log(`EkoLab 2D Asset Pipeline — model=gemini-nano-banana-3, image_size=${STRICT_IMAGE_SIZE}`);

  if (ONLY_SAMPLE) {
    const eco = ECOSYSTEMS[0];
    await generateSingleImage({
      relPath: `ecosystems/${eco.id}/normal.png`,
      prompt: eco.normalPrompt,
      aspectRatio: '16:9',
      background: 'opaque',
      thinkingLevel: 'medium',
      useGrounding: true,
    });
    await generateSingleImage({
      relPath: CUTOUTS[0].relPath,
      prompt: CUTOUTS[0].prompt,
      aspectRatio: '1:1',
      background: 'transparent',
      thinkingLevel: 'medium',
      useGrounding: true,
      trimAlpha: true,
    });
    console.log('Done generating sample assets.');
    return;
  }

  // Step 1: Base normal.png & hierarchy levels (individu, populasi, komunitas)
  if (RUN_ALL || ONLY_ECOSYSTEMS) {
    console.log('\n--- 1. Ecosystem Base & Hierarchy Levels (16 images, 1K) ---');
    const tasks = [];
    for (const eco of ECOSYSTEMS) {
      tasks.push(() =>
        generateSingleImage({
          relPath: `ecosystems/${eco.id}/normal.png`,
          prompt: eco.normalPrompt,
          aspectRatio: '16:9',
          background: 'opaque',
          thinkingLevel: 'medium',
          useGrounding: true,
        })
      );
      tasks.push(() =>
        generateSingleImage({
          relPath: `ecosystems/${eco.id}/individu.png`,
          prompt: eco.individuPrompt,
          aspectRatio: '16:9',
          background: 'opaque',
          thinkingLevel: 'medium',
          useGrounding: true,
        })
      );
      tasks.push(() =>
        generateSingleImage({
          relPath: `ecosystems/${eco.id}/populasi.png`,
          prompt: eco.populasiPrompt,
          aspectRatio: '16:9',
          background: 'opaque',
          thinkingLevel: 'medium',
          useGrounding: true,
        })
      );
      tasks.push(() =>
        generateSingleImage({
          relPath: `ecosystems/${eco.id}/komunitas.png`,
          prompt: eco.komunitasPrompt,
          aspectRatio: '16:9',
          background: 'opaque',
          thinkingLevel: 'medium',
          useGrounding: true,
        })
      );
    }
    await runPool(tasks, 2);
  }

  // Step 2: 5 pixel-aligned condition states per ecosystem (20 images)
  if (RUN_ALL || ONLY_STATES) {
    console.log('\n--- 2. Pixel-Aligned Condition States (20 images, 1K) ---');
    const tasks = [];
    for (const eco of ECOSYSTEMS) {
      const baseRel = `ecosystems/${eco.id}/normal.png`;
      const states = [
        ['subur', eco.suburEdit],
        ['kering', eco.keringEdit],
        ['asap', eco.asapEdit],
        ['tanpa-pengurai', eco.tanpaPenguraiEdit],
        ['tanpa-predator', eco.tanpaPredatorEdit],
      ];
      for (const [stateName, editPrompt] of states) {
        tasks.push(() =>
          generateAnchoredEdit({
            baseRelPath: baseRel,
            outRelPath: `ecosystems/${eco.id}/${stateName}.png`,
            editPrompt,
            aspectRatio: '16:9',
            thinkingLevel: 'high',
          })
        );
      }
    }
    await runPool(tasks, 2);
  }

  // Step 3: Dense visual perception maps (8 images: depth + biotic-mask per ecosystem)
  if (RUN_ALL || ONLY_MAPS) {
    console.log('\n--- 3. Dense Visual Perception Maps (8 images, 1K) ---');
    const tasks = [];
    for (const eco of ECOSYSTEMS) {
      const baseRel = `ecosystems/${eco.id}/normal.png`;
      tasks.push(() =>
        generateAnchoredEdit({
          baseRelPath: baseRel,
          outRelPath: `ecosystems/${eco.id}/depth.png`,
          editPrompt: DEPTH_PROMPT,
          aspectRatio: '16:9',
          thinkingLevel: 'medium',
          rawPrompt: true,
        })
      );
      tasks.push(() =>
        generateAnchoredEdit({
          baseRelPath: baseRel,
          outRelPath: `ecosystems/${eco.id}/biotic-mask.png`,
          editPrompt: BIOTIC_MASK_PROMPT,
          aspectRatio: '16:9',
          thinkingLevel: 'medium',
          rawPrompt: true,
        })
      );
    }
    await runPool(tasks, 2);
  }

  // Step 4: 38 Transparent RGBA Cutouts (trimmed cleanly)
  if (RUN_ALL || ONLY_CUTOUTS) {
    console.log('\n--- 4. Transparent RGBA Cutouts (38 images, 1K) ---');
    const tasks = CUTOUTS.map((item) => () =>
      generateSingleImage({
        relPath: item.relPath,
        prompt: item.prompt,
        aspectRatio: '1:1',
        background: 'transparent',
        thinkingLevel: 'medium',
        useGrounding: true,
        trimAlpha: true,
      })
    );
    await runPool(tasks, 2);
  }

  // Step 5: 2 Layered SVGs
  if (RUN_ALL || ONLY_DIAGRAMS) {
    console.log('\n--- 5. Layered SVG Diagrams (2 SVGs) ---');
    for (const diag of DIAGRAMS) {
      await generateSvgDiagram(diag);
    }
  }

  console.log('\n=== All requested EkoLab 2D 1K assets ready! ===');
}

main().catch((err) => {
  console.error('Asset generation failed:', err);
  process.exit(1);
});
