import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';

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
const RUN_ALL = ARGS.includes('--all') || !ONLY_SAMPLE;

// Strict 1K resolution cap — zero SVG generation
const STRICT_IMAGE_SIZE = '1K';

const PAPER_CRAFT_STYLE =
  'Tactile layered paper-craft realistic illustration, handcrafted multi-layer cut cotton paper texture with subtle warm studio daylight shadows between paper strata, bright child-friendly natural Indonesian palette, crisp edges, strictly zero text, zero labels, zero letters, zero numbers, zero watermark.';

const CUTOUT_STYLE =
  'Single isolated handcrafted layered paper-craft realistic miniature illustration centered on a fully transparent background, crisp clean die-cut paper edges, soft subtle internal paper texture, bright child-friendly natural colors, strictly zero text, zero labels, zero letters, zero numbers, zero watermark, zero background box.';

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function fileReady(absPath, minBytes = 1024) {
  return !FORCE && fs.existsSync(absPath) && fs.statSync(absPath).size > minBytes;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractImage(interaction) {
  const images = [];
  const collect = (item) => {
    if (!item || typeof item !== 'object') return;
    if (item.type === 'image' && item.data && item.mime_type !== 'image/svg+xml') {
      images.push(item.data);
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
  return images[0] || null;
}

async function callNanoBanana({
  input,
  aspectRatio = '16:9',
  background = 'opaque',
  thinkingLevel = 'medium',
}) {
  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input,
        response_modalities: ['image'],
        response_format: {
          type: 'image',
          background,
        },
        generation_config: {
          thinking_level: thinkingLevel,
          image_config: {
            aspect_ratio: aspectRatio,
            image_size: STRICT_IMAGE_SIZE,
          },
        },
      });
      const b64 = extractImage(interaction);
      if (!b64) throw new Error('No image returned from Nano Banana 3');
      return Buffer.from(b64, 'base64');
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      const waitMs = 2500 * attempt;
      console.warn(`Retry ${attempt}/${maxAttempts} after error: ${err?.message || err}`);
      await sleep(waitMs);
    }
  }
  throw new Error('Unreachable');
}

async function generateOpaque(relPath, prompt, aspectRatio = '16:9', anchorRelPath = null) {
  const absPath = path.join(OUT_DIR, relPath);
  if (fileReady(absPath)) {
    console.log(`[skip] ${relPath}`);
    return;
  }
  ensureDir(absPath);

  let input;
  if (anchorRelPath) {
    const anchorAbs = path.join(OUT_DIR, anchorRelPath);
    const baseB64 = fs.readFileSync(anchorAbs).toString('base64');
    input = [
      { type: 'image', data: baseB64, mime_type: 'image/png' },
      { type: 'text', text: prompt },
    ];
  } else {
    input = [{ type: 'text', text: prompt }];
  }

  console.log(`[gen] ${relPath} (${aspectRatio}, 1K)`);
  const buf = await callNanoBanana({ input, aspectRatio, background: 'opaque' });
  fs.writeFileSync(absPath, buf);
}

async function generateCutout(relPath, subjectPrompt) {
  const absPath = path.join(OUT_DIR, relPath);
  if (fileReady(absPath, 512)) {
    console.log(`[skip] ${relPath}`);
    return;
  }
  ensureDir(absPath);
  console.log(`[cutout] ${relPath} (1:1 RGBA, 1K)`);
  const buf = await callNanoBanana({
    input: [{ type: 'text', text: `${subjectPrompt} ${CUTOUT_STYLE}` }],
    aspectRatio: '1:1',
    background: 'transparent',
  });

  // Trim transparent padding cleanly with sharp
  const trimmed = await sharp(buf).trim({ threshold: 8 }).png().toBuffer();
  fs.writeFileSync(absPath, trimmed);
}

async function runPool(tasks, concurrency = 2) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < tasks.length) {
      const current = idx++;
      await tasks[current]();
    }
  });
  await Promise.all(workers);
}

const TERRAINS = [
  {
    rel: 'terrains/pesisir_laut.png',
    prompt: `Cross-section 2.5D diorama of an Indonesian coastal & archipelagic village: turquoise coral sea on the right with traditional fishing boats and seaweed farming racks, white sandy beach with salt ponds, coconut palms and stilt wooden houses on the left. ${PAPER_CRAFT_STYLE}`,
  },
  {
    rel: 'terrains/dataran_rendah.png',
    prompt: `Cross-section 2.5D diorama of a fertile Indonesian lowland plain: terraced green-gold rice paddies, irrigation canal, traditional Javanese village houses, vegetable plots, cows grazing, and distant gentle hills under warm sunlight. ${PAPER_CRAFT_STYLE}`,
  },
  {
    rel: 'terrains/dataran_tinggi.png',
    prompt: `Cross-section 2.5D diorama of a cool Indonesian volcanic highland: lush green tea plantation slopes, coffee bushes, vegetable terraces, misty volcanic peak in the background, and dairy farm cottages. ${PAPER_CRAFT_STYLE}`,
  },
  {
    rel: 'terrains/sungai_rawa.png',
    prompt: `Cross-section 2.5D diorama of a wide Indonesian Kalimantan/Papua river & swamp ecosystem: wooden stilt houses along riverbanks, colorful traditional wooden klotok boats in a floating market, lush nipah & tropical trees. ${PAPER_CRAFT_STYLE}`,
  },
  {
    rel: 'terrains/selat_pelabuhan.png',
    prompt: `Cross-section 2.5D diorama of a bustling strategic Indonesian maritime strait & seaport: red-and-white lighthouse, port cranes, wooden pinisi schooner and cargo ships sailing through a busy shipping channel between green islands. ${PAPER_CRAFT_STYLE}`,
  },
];

const CUTOUTS = [
  // 6 Profesi
  ['cutouts/profesi/nelayan.png', 'Friendly Indonesian traditional fisherman wearing a woven hat holding a fishing net beside a small wooden boat.'],
  ['cutouts/profesi/petani_padi.png', 'Friendly Indonesian rice farmer wearing a bamboo cap holding freshly harvested golden paddy stalks.'],
  ['cutouts/profesi/pekebun_teh.png', 'Friendly Indonesian highland tea picker carrying a woven bamboo basket of fresh green tea leaves.'],
  ['cutouts/profesi/nakhoda_pelabuhan.png', 'Friendly Indonesian ship captain in white maritime uniform holding binoculars near a ship helm.'],
  ['cutouts/profesi/pedagang_terapung.png', 'Friendly Indonesian floating market vendor in a traditional wooden sampan filled with tropical fruits and vegetables.'],
  ['cutouts/profesi/pemandu_bahari.png', 'Friendly Indonesian marine eco-tour guide holding snorkeling gear and life vest by a coral reef.'],
  // 4 Budaya & Adaptasi
  ['cutouts/budaya/gotong_royong.png', 'Group of cheerful Indonesian villagers in diverse traditional attire working together carrying a bamboo basket in gotong royong spirit.'],
  ['cutouts/budaya/pasar_pelabuhan.png', 'Vibrant traditional coastal spice market stall with woven baskets of cloves, nutmeg, cinnamon, and colorful Nusantara textiles.'],
  ['cutouts/budaya/festival_budaya.png', 'Festive Indonesian cultural parade miniature with traditional angklung, drum, and colorful Nusantara decorative umbrellas.'],
  ['cutouts/budaya/rumah_adaptasi.png', 'Traditional Indonesian wooden stilt house (rumah panggung) with steep sloped roof adapted for tropical rain and coastal tides.'],
  // 6 Flora & Fauna
  ['cutouts/hayati/rafflesia.png', 'Iconic giant red-orange Rafflesia arnoldii flower blooming on tropical forest floor.'],
  ['cutouts/hayati/anggrek_hitam.png', 'Exotic Kalimantan black orchid (Coelogyne pandurata) with bright green petals and dark velvet lip.'],
  ['cutouts/hayati/orangutan.png', 'Cute friendly Sumatran/Bornean orangutan clinging to a leafy tropical branch.'],
  ['cutouts/hayati/harimau_sumatra.png', 'Majestic Sumatran tiger with warm orange and black stripes walking gracefully.'],
  ['cutouts/hayati/komodo.png', 'Realistic Komodo dragon lizard standing on warm volcanic island rock.'],
  ['cutouts/hayati/cenderawasih.png', 'Vibrant golden-plumed Bird of Paradise (Cenderawasih) perched on a Papua rainforest branch.'],
  // 6 Elemen Kartografi & Alam
  ['cutouts/elemen/kompas_8arah.png', 'Ornate antique brass and layered paper 8-point cartographic compass rose.'],
  ['cutouts/elemen/batu_zamrud.png', 'Faceted glowing emerald green gemstone resting on layered paper waves.'],
  ['cutouts/elemen/kapal_pinisi.png', 'Traditional Indonesian two-masted wooden Pinisi sailing schooner with cream sails.'],
  ['cutouts/elemen/matahari_tropis.png', 'Warm glowing golden sun with layered cut-paper sunbeams.'],
  ['cutouts/elemen/awan_muson.png', 'Fluffy layered paper monsoon rain cloud with gentle blue raindrops.'],
  ['cutouts/elemen/pin_daerah.png', 'Warm terracotta and gold paper-craft map location pin badge.'],
];

async function main() {
  console.log(`NusaLab 2D Nano Banana 3 Generator (strict ${STRICT_IMAGE_SIZE}, zero SVG)`);

  // Step 1: Base Planet & Base Asia-Australia Map
  await generateOpaque(
    'planet/earth_paper_1k.png',
    `Equirectangular 2:1 world map projection texture centered on Indonesia and Southeast Asia (118 degrees East at center), showing Asia, Australia, Indian Ocean, Pacific Ocean, and lush green Indonesian archipelago along the equator, warm cream paper oceans with subtle bathymetry contours, sage and terracotta paper-craft continents, clean top-down cartographic map texture, strictly zero text, zero labels, zero grid lines.`,
    '16:9'
  );

  await generateOpaque(
    'maps/map_asia_australia.png',
    `Top-down cartographic regional map centered cleanly on the entire Indonesian archipelago from Sabang (northwest tip of Sumatra) to Merauke (southeast Papua), framed by mainland Southeast Asia / Asian continent at the top-left, Australian continent at the bottom-right, Indian Ocean at the bottom-left, and Pacific Ocean at the top-right. Warm cream-teal layered paper ocean bathymetry, rich emerald-green paper-craft Indonesian islands, warm beige-sand neighboring continents, strictly zero text, zero labels, zero borders text, zero compass, zero legend.`,
    '16:9'
  );

  if (ONLY_SAMPLE) {
    console.log('Sample generation complete.');
    return;
  }

  // Step 2: Anchored map variants + base Zamrud diorama
  await runPool(
    [
      () =>
        generateOpaque(
          'maps/map_maritim_agraris.png',
          `Keep the exact geography, coastlines, and island positions of this reference map, but emphasize the maritime vs agrarian contrast: luminous rich deep-aqua paper strata for Indonesia's vast archipelagic sea (two-thirds maritime territory) and vibrant terraced emerald-gold paper relief on the Indonesian islands (one-third agrarian land), muting neighboring continents into soft pale parchment. Strictly zero text, zero labels.`,
          '16:9',
          'maps/map_asia_australia.png'
        ),
      () =>
        generateOpaque(
          'maps/map_khatulistiwa_muson.png',
          `Keep the exact geography, coastlines, and island positions of this reference map, but add a warm golden tropical sunlight glow across the equatorial belt and soft atmospheric ocean currents swirling between Asia and Australia. Strictly zero text, zero labels, zero arrows.`,
          '16:9',
          'maps/map_asia_australia.png'
        ),
      () =>
        generateOpaque(
          'dioramas/zamrud_normal.png',
          `Museum-grade 2.5D layered paper-craft diorama of the Indonesian archipelago viewed from a scenic aerial angle: emerald-green jewel-like tropical islands covered in lush rainforests and volcanic peaks glowing in warm golden equatorial sunlight, surrounded by crystal turquoise ocean waves and soft white clouds. ${PAPER_CRAFT_STYLE}`,
          '16:9'
        ),
    ],
    2
  );

  // Step 3: Anchored seasonal Zamrud variants + 5 terrain dioramas
  await runPool(
    [
      () =>
        generateOpaque(
          'dioramas/zamrud_hujan.png',
          `Keep the exact island composition and aerial diorama framing of this reference image, but transform the weather into the Indonesian West Monsoon rainy season (Oktober-Maret): lush monsoon rain clouds rolling in from the Indian Ocean, gentle silver-blue rain showers nourishing ultra-vibrant deep-emerald rainforests and swelling rivers. Strictly zero text, zero labels.`,
          '16:9',
          'dioramas/zamrud_normal.png'
        ),
      () =>
        generateOpaque(
          'dioramas/zamrud_kemarau.png',
          `Keep the exact island composition and aerial diorama framing of this reference image, but transform the weather into the Indonesian East Monsoon dry season (April-September): clear bright azure sky, warm golden dry breeze from the southeast, sun-warmed golden-green savanna patches and calm sparkling seas. Strictly zero text, zero labels.`,
          '16:9',
          'dioramas/zamrud_normal.png'
        ),
      ...TERRAINS.map((t) => () => generateOpaque(t.rel, t.prompt, '16:9')),
    ],
    2
  );

  // Step 4: 22 Transparent RGBA Cutouts
  await runPool(
    CUTOUTS.map(([rel, prompt]) => () => generateCutout(rel, prompt)),
    2
  );

  // Step 5: Verify all 34 assets
  const expected = [
    'planet/earth_paper_1k.png',
    'maps/map_asia_australia.png',
    'maps/map_maritim_agraris.png',
    'maps/map_khatulistiwa_muson.png',
    'dioramas/zamrud_normal.png',
    'dioramas/zamrud_hujan.png',
    'dioramas/zamrud_kemarau.png',
    ...TERRAINS.map((t) => t.rel),
    ...CUTOUTS.map(([rel]) => rel),
  ];

  let emptyCount = 0;
  for (const rel of expected) {
    const abs = path.join(OUT_DIR, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      emptyCount += 1;
      console.error(`[MISSING/EMPTY] ${rel}`);
    }
  }
  console.log(`Verification: Total=${expected.length}, Empty=${emptyCount}`);
  if (emptyCount > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
