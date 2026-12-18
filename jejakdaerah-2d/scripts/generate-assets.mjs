import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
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
const ONLY_MAP = ARGS.includes('--map');
const ONLY_DIORAMAS = ARGS.includes('--dioramas');
const ONLY_CUTOUTS = ARGS.includes('--cutouts');
const ONLY_TIMELINE = ARGS.includes('--timeline');
const ONLY_PRESERVATION = ARGS.includes('--preservation');
const RUN_ALL =
  ARGS.includes('--all') ||
  (!ONLY_SAMPLE && !ONLY_MAP && !ONLY_DIORAMAS && !ONLY_CUTOUTS && !ONLY_TIMELINE && !ONLY_PRESERVATION);

// Strict 1K resolution cap — never 2K, 4K, 8K, or upscale
const STRICT_IMAGE_SIZE = '1K';

const PAPER_DIORAMA_STYLE =
  'Tactile layered paper-craft realistic diorama illustration, handcrafted multi-layer cut cotton paper texture with subtle warm studio daylight shadows between paper strata, warm Indonesian heritage palette, museum-grade depth, strictly zero text, zero labels, zero letters, zero numbers, zero watermark.';

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function fileReady(absPath, minBytes = 2048) {
  return !FORCE && fs.existsSync(absPath) && fs.statSync(absPath).size > minBytes;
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

  const req = {
    model: 'gemini-nano-banana-3',
    input,
    generation_config,
    response_format: {
      type: 'image',
      background,
      mime_type: 'image/png',
      aspect_ratio: aspectRatio,
      image_size: STRICT_IMAGE_SIZE,
    },
  };

  if (useGrounding) {
    req.tools = [{ type: 'google_search' }];
  }

  try {
    return await ai.interactions.create(req);
  } catch (err) {
    // Graceful fallback if google_search tool schema or task option differs in current v1beta rollout
    if (useGrounding || task) {
      console.warn(`  [WARN] Retrying without optional tools/task (${err?.message?.slice(0, 120) ?? err})`);
      const fallbackReq = {
        model: 'gemini-nano-banana-3',
        input,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'image',
          background,
          mime_type: 'image/png',
          aspect_ratio: aspectRatio,
          image_size: STRICT_IMAGE_SIZE,
        },
      };
      return await ai.interactions.create(fallbackReq);
    }
    throw err;
  }
}

async function generateSingleImage({
  relPath,
  prompt,
  aspectRatio = '1:1',
  background = 'transparent',
  thinkingLevel = 'medium',
  useGrounding = false,
  copyFrom = null,
}) {
  const outPath = path.join(OUT_DIR, relPath);
  if (fileReady(outPath)) {
    console.log(`[SKIP] ${relPath}`);
    return outPath;
  }
  ensureDir(outPath);

  if (copyFrom) {
    const srcPath = path.join(OUT_DIR, copyFrom);
    if (fs.existsSync(srcPath) && fs.statSync(srcPath).size > 2048) {
      fs.copyFileSync(srcPath, outPath);
      console.log(`[COPY] ${relPath} <- ${copyFrom}`);
      return outPath;
    }
  }

  console.log(`[GEN]  ${relPath} (${aspectRatio}, ${STRICT_IMAGE_SIZE}, bg=${background}, think=${thinkingLevel})`);
  const res = await callNanoBanana({
    input: `${prompt} ${PAPER_DIORAMA_STYLE}`,
    aspectRatio,
    background,
    thinkingLevel,
    useGrounding,
  });

  const { images } = extractOutputs(res);
  if (images.length === 0) throw new Error(`No image returned for ${relPath}`);
  fs.writeFileSync(outPath, Buffer.from(images[0], 'base64'));
  console.log(`[OK]   ${relPath}`);
  return outPath;
}

/**
 * Generates an anchored, pixel-aligned companion image using base_image reference_type
 * for Before/After (Dulu <-> Kini) and Preservation (Terawat <-> Lapuk) transitions.
 */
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
    : `${editPrompt} Keep the exact camera angle, horizon line, composition, and main landmark structural silhouette pixel-aligned with the base image. ${PAPER_DIORAMA_STYLE}`;

  const res = await callNanoBanana({
    input: [
      {
        type: 'text',
        text: fullText,
      },
      {
        type: 'image',
        data: baseB64,
        mime_type: 'image/png',
      },
    ],
    aspectRatio,
    background: 'opaque',
    thinkingLevel,
  });

  const { images } = extractOutputs(res);
  if (images.length === 0) throw new Error(`No edited image returned for ${outRelPath}`);
  fs.writeFileSync(outPath, Buffer.from(images[0], 'base64'));
  console.log(`[OK]   ${outRelPath}`);
  return outPath;
}

/**
 * Generates a layered parallax diorama for a region:
 * - Attempts multi-layer decomposition in 1 request; if model returns 1 composite image,
 *   saves composite as bg.png and generates a dedicated transparent foreground monument layer fg.png
 *   so 2.5D parallax always works cleanly.
 */
async function generateLayeredDiorama({ id, bgPrompt, fgPrompt, copyBgFrom = null }) {
  const bgRel = `dioramas/${id}/bg.png`;
  const fgRel = `dioramas/${id}/fg.png`;

  await generateSingleImage({
    relPath: bgRel,
    prompt: bgPrompt,
    aspectRatio: '16:9',
    background: 'opaque',
    thinkingLevel: 'medium',
    useGrounding: true,
    copyFrom: copyBgFrom,
  });

  await generateSingleImage({
    relPath: fgRel,
    prompt: fgPrompt,
    aspectRatio: '16:9',
    background: 'transparent',
    thinkingLevel: 'medium',
    useGrounding: true,
  });
}

async function generateMapAssets() {
  // 1) Try layered SVG generation + 1K preview
  const svgOut = path.join(OUT_DIR, 'map/nusantara-layered.svg');
  const mapPngRel = 'map/nusantara-paper-map.png';

  if (!fileReady(svgOut, 256)) {
    ensureDir(svgOut);
    console.log(`[SVG]  map/nusantara-layered.svg (svg_layering, ${STRICT_IMAGE_SIZE})`);
    try {
      const res = await callNanoBanana({
        input:
          'Clean stylized educational illustrated map of the Indonesian Nusantara archipelago (Sumatra, Java, Kalimantan, Sulawesi, Bali-Nusa Tenggara, Maluku-Papua) on warm parchment ocean, crisp distinct island shapes, warm terracotta and sage green paper tones, strictly zero text and zero labels.',
        aspectRatio: '16:9',
        background: 'opaque',
        thinkingLevel: 'medium',
        task: 'svg_layering',
      });
      const { svgs, images } = extractOutputs(res);
      if (svgs.length > 0) {
        fs.writeFileSync(svgOut, Buffer.from(svgs[0], 'base64'));
        console.log('[OK]   map/nusantara-layered.svg');
      }
      if (images.length > 0 && !fileReady(path.join(OUT_DIR, mapPngRel))) {
        const pngOut = path.join(OUT_DIR, mapPngRel);
        ensureDir(pngOut);
        fs.writeFileSync(pngOut, Buffer.from(images[0], 'base64'));
        console.log('[OK]   map/nusantara-paper-map.png (from svg_layering preview)');
      }
    } catch (err) {
      console.warn(`  [WARN] svg_layering skipped: ${err?.message ?? err}`);
    }
  }

  // Ensure crisp 1K paper-craft Nusantara map backdrop always exists
  await generateSingleImage({
    relPath: mapPngRel,
    prompt:
      'Top-down flat-lay layered paper-craft relief map of the entire Indonesian Nusantara archipelago from Sumatra on the far left, Java in the bottom-center, Kalimantan in the upper-center, Sulawesi to its right, Bali and Nusa Tenggara chain to the south-east, and Maluku and Papua on the far right. Warm cream parchment ocean with subtle concentric paper bathymetry contours, islands raised in warm sage-green and golden-ochre textured cotton paper, compass rose ornament in bottom-left corner, accurate Indonesian archipelago geography, strictly no text, no country labels, no borders.',
    aspectRatio: '16:9',
    background: 'opaque',
    thinkingLevel: 'high',
    useGrounding: true,
  });

  // Blank customizable "Mode Daerahku" local Indonesian town/regency paper-craft relief map (1K)
  await generateSingleImage({
    relPath: 'map/daerahku-paper-map.png',
    prompt:
      'Top-down flat-lay layered paper-craft illustrated blank map of a charming generic Indonesian hometown regency and countryside, crafted from stacked tactile cotton paper sheets with soft warm daylight shadows. Features gentle emerald paper-cut hills along the top, a winding sky-blue layered paper river flowing smoothly across the lower half, delicate warm cream winding town roads, tiny terraced rice fields, miniature tropical trees, a central open square, and an ornate vintage paper compass rose in the bottom-right corner. Plenty of clean open cream-and-sage paper canvas space for placing custom location pins, museum-grade archival cartography aesthetic, strictly zero text, zero labels, zero letters, zero numbers, zero watermark.',
    aspectRatio: '16:9',
    background: 'opaque',
    thinkingLevel: 'high',
    useGrounding: false,
  });
}

const REGION_DIORAMAS = [
  {
    id: 'sumatra',
    bgPrompt:
      'Wide Indonesian heritage paper-craft diorama landscape of West Sumatra and Aceh: misty Bukit Barisan emerald paper mountains, terraced green hills, Lake Maninjau reflections, and warm morning sky with layered cloud cutouts.',
    fgPrompt:
      'Foreground paper-craft diorama layer on fully transparent background: an authentic Minangkabau Rumah Gadang wooden palace with curved spired gonjong roof on the left, tropical palms and cinnamon trees framing the edges, warm carved wood paper textures, wide 16:9 framing leaving upper sky transparent.',
  },
  {
    id: 'jawa',
    copyBgFrom: 'samples/sample-diorama-candi.png',
    bgPrompt:
      'Wide Indonesian heritage paper-craft diorama landscape of Central Java and Yogyakarta: ancient Borobudur-style stone temple terrace surrounded by lush terraced rice fields, volcanic Mount Merapi in the misty background, warm golden sunlight.',
    fgPrompt:
      'Foreground paper-craft diorama layer on fully transparent background: sculpted ancient Javanese andesite stupa silhouettes and curved banyan tree branches framing the lower left and right corners, plus small red-tiled Joglo pavilion roof detail, leaving center-top transparent.',
  },
  {
    id: 'kalimantan',
    bgPrompt:
      'Wide Indonesian heritage paper-craft diorama landscape of East Kalimantan: the broad winding Mahakam River framed by lush Bornean emerald rainforest paper strata, golden-hour mist rising between layered tree canopies.',
    fgPrompt:
      'Foreground paper-craft diorama layer on fully transparent background: a traditional Dayak Rumah Lamin longhouse on wooden stilts with carved Hornbill motifs on the right bank and a wooden Jukung riverboat on the lower left, leaving upper sky transparent.',
  },
  {
    id: 'sulawesi',
    bgPrompt:
      'Wide Indonesian heritage paper-craft diorama landscape of South Sulawesi: sunlit Makassar turquoise harbor meeting misty Toraja limestone highlands in the distance, warm paper wave ripples.',
    fgPrompt:
      'Foreground paper-craft diorama layer on fully transparent background: an iconic wooden Phinisi two-masted sailing ship with cream paper sails on the left waters and a soaring boat-roofed Tongkonan house tucked among bamboo on the lower right, leaving upper sky transparent.',
  },
  {
    id: 'bali-nusra',
    bgPrompt:
      'Wide Indonesian heritage paper-craft diorama landscape of Bali and Nusa Tenggara: majestic Mount Agung in soft morning light above emerald Subak stepped rice terraces and calm coastal horizon.',
    fgPrompt:
      'Foreground paper-craft diorama layer on fully transparent background: a tiered Balinese Pura Meru pagoda temple gate (Candi Bentar) adorned with frangipani blossoms on the left and warm terraced stone walls with palm fronds on the right, leaving upper sky transparent.',
  },
  {
    id: 'maluku-papua',
    bgPrompt:
      'Wide Indonesian heritage paper-craft diorama landscape of Maluku and Papua: dramatic green Baliem Valley hills under cloud-wrapped Jayawijaya peaks beside turquoise spice-island coves.',
    fgPrompt:
      'Foreground paper-craft diorama layer on fully transparent background: a cluster of cozy dome-roofed wooden Honai houses on the right and a small historical stone spice-fort bastion with nutmeg trees on the lower left, leaving upper sky transparent.',
  },
];

const CUTOUT_ASSETS = [
  {
    relPath: 'cutouts/rumah-gadang.png',
    copyFrom: 'samples/sample-rumah-gadang.png',
    prompt:
      'Isolated single object centered on transparent background: Minangkabau Rumah Gadang traditional wooden house with curved horn-shaped gonjong roof, paper-craft miniature.',
  },
  {
    relPath: 'cutouts/rumah-joglo.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Javanese Rumah Joglo wooden pavilion house with distinctive steep pyramidal tajug center roof, teak pillars, and carved terrace, crafted as a realistic tactile layered paper-craft miniature with crisp cutout edges.',
  },
  {
    relPath: 'cutouts/angklung.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Sundanese West Java Angklung bamboo musical instrument with tiered carved bamboo tubes bound with rattan in a light wooden frame, realistic tactile layered paper-craft cutout.',
  },
  {
    relPath: 'cutouts/sasando.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Sasando musical instrument from Rote Island East Nusa Tenggara, featuring a fan-shaped folded lontar palm leaf resonator surrounding a central bamboo tube with delicate strings, realistic tactile layered paper-craft cutout.',
  },
  {
    relPath: 'cutouts/batik-parang.png',
    prompt:
      'Isolated single object centered on transparent background: a gracefully draped folded traditional Indonesian Batik Parang cloth in warm soga brown, indigo navy, and cream cotton paper textures, showing diagonal wave motifs, tactile paper-craft cutout.',
  },
  {
    relPath: 'cutouts/perahu-pinisi.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Bugis-Makassar Phinisi wooden schooner sailboat with two masts and seven billowing cream paper sails, warm teak hull, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/tari-tradisional.png',
    prompt:
      'Isolated single object centered on transparent background: a joyful young Indonesian traditional dancer wearing ornate golden headdress, batik sash, and colorful Nusantara dance costume in graceful pose, crafted as a cute museum-grade tactile layered paper-craft figurine.',
  },
  {
    relPath: 'cutouts/gamelan.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Javanese-Balinese Gamelan bronze bonang and saron percussion set mounted on an intricately carved red-and-gold wooden rack with two mallets, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/kuliner-nusantara.png',
    prompt:
      'Isolated single object centered on transparent background: a festive Indonesian Nasi Tumpeng golden yellow rice cone served on a woven bamboo tampah lined with banana leaf, surrounded by miniature rendang, satay, and fresh herbs, tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/honai-tifa.png',
    prompt:
      'Isolated single object centered on transparent background: a cozy Papuan circular wooden Honai house with thatched dome roof paired with a carved hourglass-shaped Tifa hand drum beside its doorway, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/anak-sd-penjelajah.png',
    prompt:
      'Isolated single character centered on transparent background: a cheerful Indonesian 5th-grade elementary school student wearing a neat red-and-white school uniform and scout scarf, holding a brass magnifying glass and heritage sketchbook, charming tactile layered paper-craft puppet character.',
  },
  {
    relPath: 'cutouts/gotong-royong.png',
    prompt:
      'Isolated small diorama vignette centered on transparent background: three cheerful Indonesian children and elders in diverse traditional regional accents working together planting flowers, cleaning a stone heritage gate, and carrying a notebook, charming tactile layered paper-craft vignette.',
  },
  {
    relPath: 'cutouts/songket-palembang.png',
    prompt:
      'Isolated single object centered on transparent background: an opulent folded traditional Palembang Sumatra Songket woven silk cloth in deep maroon crimson and shimmering gold thread geometric floral motifs, realistic tactile layered paper-craft miniature with crisp edges.',
  },
  {
    relPath: 'cutouts/rumah-lamin.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Dayak Rumah Lamin East Kalimantan wooden longhouse on tall ironwood stilts with carved hornbill gable ornaments and thatched stepped roof, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/talawang-mandau.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Dayak Kalimantan Talawang hexagonal carved wooden shield painted with swirling red, black, white, and yellow protective motifs paired neatly with a decorative sheathed Mandau craft heirloom, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/tongkonan.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Toraja South Sulawesi Tongkonan wooden ancestral house with dramatically sweeping boat-shaped curved bamboo roof and intricate red-black-gold geometric wood carvings, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/tari-saman.png',
    prompt:
      'Isolated small vignette centered on transparent background: three cheerful Indonesian Aceh Tari Saman dancers kneeling side-by-side in synchronized clapping motion wearing ornate black, gold, and red embroidered Gayo traditional costumes and headbands, charming tactile layered paper-craft figurines.',
  },
  {
    relPath: 'cutouts/rendang-bajamba.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional Minangkabau Makan Bajamba communal heritage brass tray lined with banana leaf holding rich caramelized Rendang beef, warm rice, green chili, and folded cloth cover, realistic tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/wayang-kulit.png',
    prompt:
      'Isolated single object centered on transparent background: an intricate traditional Javanese Wayang Kulit shadow puppet hero figure (Arjuna) crafted in gilded warm gold, crimson, and black filigree perforations mounted on a horn rod handle, realistic tactile layered paper-craft cutout.',
  },
  {
    relPath: 'cutouts/tari-hudoq.png',
    prompt:
      'Isolated single figurine centered on transparent background: a festive Dayak Kalimantan Hudoq harvest festival dancer wearing a colorful carved hornbill wooden mask and layered fresh green banana-leaf cape in joyful celebration pose, friendly museum-grade tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/pasar-terapung.png',
    prompt:
      'Isolated small vignette centered on transparent background: a colorful Banjarmasin Kalimantan wooden Jukung riverboat laden with tropical fruits, woven baskets, and a smiling vendor wearing a wide woven Tanggui conical palm hat resting on gentle paper river ripples, tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/tari-kecak.png',
    prompt:
      'Isolated small vignette centered on transparent background: a semicircular trio of Balinese Kecak dancers wearing black-and-white checkered poleng sarongs and red hibiscus flowers raising hands rhythmically around a small glowing brass oil lamp, charming tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/tenun-ikat.png',
    prompt:
      'Isolated single object centered on transparent background: a beautifully draped traditional East Nusa Tenggara Sumba Tenun Ikat handwoven textile in warm terracotta rust, deep indigo, and cream featuring traditional stylized horse and geometric motifs with tasseled fringes, tactile layered paper-craft cutout.',
  },
  {
    relPath: 'cutouts/pela-gandong.png',
    prompt:
      'Isolated small vignette centered on transparent background: a warm Maluku heritage brotherhood scene with a woven spice basket of cloves and nutmeg, traditional striped kain tenun Maluku cloth, and two wooden friendship lanterns symbolizing Pela Gandong unity, tactile layered paper-craft miniature.',
  },
  {
    relPath: 'cutouts/noken-papua.png',
    prompt:
      'Isolated single object centered on transparent background: a traditional hand-knotted Papuan Noken woven bark-fiber bag decorated with warm natural earth stripes, orchids, and small woven beads resting beside warm smooth river stones of the Bakar Batu tradition, tactile layered paper-craft miniature.',
  },
];

const TIMELINE_SCENARIOS = [
  {
    id: 'arsitektur',
    duluPrompt:
      'Wide 16:9 Indonesian historical scene in the past (19th century): a grand traditional Javanese-Nusantara royal palace gate (Keraton) and tiered wooden mosque facing an open sandy alun-alun square with two sacred banyan trees, horse-drawn carriage and people in traditional sarong and kebaya, warm sepia-tinted daylight paper-craft diorama.',
    kiniEditPrompt:
      'Transform the exact same scene into vibrant present-day Indonesia: keep the exact same Keraton palace gate, tiered historical mosque, and twin banyan trees in the exact same positions, now lovingly preserved as a heritage museum complex with tidy paved walkways, informational wooden kiosk, tropical flower beds, smiling Indonesian schoolchildren and families visiting, bright clean morning sunlight.',
  },
  {
    id: 'toponimi',
    duluPrompt:
      'Wide 16:9 Indonesian historical town intersection in the 1940s independence struggle era: a classic colonial-era stone archway, old red-brick train station clock tower, and earthen road lined with shade trees and vintage bicycles, warm nostalgic sepia-cream paper-craft diorama.',
    kiniEditPrompt:
      'Transform the exact same town intersection into present-day Indonesia: keep the exact same stone archway and red-brick clock tower in identical positions as a proud preserved landmark, now beside a clean modern pedestrian boulevard with green street signposts, a small hero memorial garden, modern electric shuttle, and students walking to school.',
  },
  {
    id: 'ekonomi',
    duluPrompt:
      'Wide 16:9 Indonesian historical riverside spice market and batik workshop in the past: traditional wooden stilt shops along a calm canal, wooden spice boats carrying cloves and nutmeg, artisans hand-drawing batik wax on cloth under thatched awnings, warm golden-ochre paper-craft diorama.',
    kiniEditPrompt:
      'Transform the exact same riverside district into vibrant present-day Indonesia: keep the exact same canal curve and wooden heritage shopfront structures in identical positions, now revitalized as a clean creative UMKM culinary and batik gallery promenade with colorful woven fabric displays, cozy traditional food stalls, neat riverside railing, and visitors enjoying local crafts.',
  },
  {
    id: 'kebinekaan',
    duluPrompt:
      'Wide 16:9 Indonesian historical harbor neighborhood in the spice-trade era: diverse Nusantara traditional timber houses, an old arched mosque dome, a red-accented klenteng temple roof, and a small whitewashed church spire standing harmoniously along a coastal plaza where traders from many islands greet each other, warm paper-craft diorama.',
    kiniEditPrompt:
      'Transform the exact same coastal neighborhood into bright present-day Indonesia: keep the exact same mosque, klenteng temple, church, and heritage timber buildings standing side-by-side in identical positions, now surrounded by a clean community park where neighbors and diverse Indonesian children in school uniforms do gotong royong planting trees and decorating the plaza with festive pennants.',
  },
];

const PRESERVATION_SCENES = [
  {
    id: 'candi',
    terawatPrompt:
      'Wide 16:9 Indonesian heritage site well preserved: a clean majestic ancient volcanic-stone Candi temple surrounded by manicured green grass, neat stone pathways, blooming frangipani trees, and a warm sunlit sky, tactile layered paper-craft diorama.',
    awalEditPrompt:
      'Transform the exact same ancient Candi temple scene into an ordinary quiet Day-0 baseline state: keep the exact same Candi silhouette, shadowbox frame, trees, and stone pathways pixel-aligned, remove visitors so the courtyard is quiet, slightly softer neutral morning light, modest plain grass without festive flowers yet.',
    lestari30EditPrompt:
      'Transform the exact same ancient Candi temple scene into a thriving 30-year living cultural celebration state: keep the exact same Candi silhouette, shadowbox frame, and stone pathways pixel-aligned, add colorful traditional Indonesian umbul-umbul festive paper flags along the outer walkways, warm glowing paper garden lanterns, cheerful Indonesian elementary schoolchildren in red-and-white uniforms sketching and learning with teachers in the courtyard, abundant blooming frangipani and marigold flowers, rich golden-hour sunbeams.',
    rentan10EditPrompt:
      'Transform the exact same ancient Candi temple scene into a 10-year early neglect warning state: keep the exact same Candi silhouette, shadowbox frame, and stone pathways pixel-aligned, completely deserted with zero visitors, early small weeds sprouting between paving stones, duller dry grass, slight brownish dust on lower temple steps, pale overcast hazy sky.',
    lapukEditPrompt:
      'Transform the exact same ancient Candi temple scene into a neglected state after 30 years without care: keep the exact same Candi silhouette and camera framing pixel-aligned, but cover the stone walls with thick overgrown weeds, dark damp moss patches, cracked fallen stones, tangled dry vines, and overcast muted dusty lighting.',
  },
  {
    id: 'sanggar',
    terawatPrompt:
      'Wide 16:9 Indonesian cultural pavilion (Pendopo Sanggar Seni) thriving and well preserved: warm carved teak pavilion filled with gleaming bronze gamelan instruments, colorful dance sashes hanging neatly, bright lanterns, and lush courtyard plants in cheerful sunlight, tactile layered paper-craft diorama.',
    awalEditPrompt:
      'Transform the exact same Pendopo cultural pavilion scene into an ordinary quiet Day-0 baseline state: keep the exact same carved teak pavilion roof, pillars, and gamelan rack pixel-aligned, quiet empty practice floor with instruments neatly stored, no festive banners or lanterns lit yet, soft neutral daylight.',
    lestari30EditPrompt:
      'Transform the exact same Pendopo cultural pavilion scene into a joyful thriving 30-year youth cultural festival state: keep the exact same carved teak pavilion roof and pillars pixel-aligned, fill the pavilion with cheerful Indonesian schoolchildren and youth playing bronze gamelan and practicing traditional dance with colorful batik sashes, glowing warm hanging paper lanterns, festive Nusantara pennant garlands, lush blooming courtyard flowers in golden sunlight.',
    rentan10EditPrompt:
      'Transform the exact same Pendopo cultural pavilion scene into a 10-year early neglect warning state: keep the exact same pavilion roof and pillars pixel-aligned, deserted and quiet with zero people, instruments covered under plain faded cloth, slightly dull wood finish, a few dry fallen leaves on the floor, muted cloudy afternoon light.',
    lapukEditPrompt:
      'Transform the exact same Pendopo cultural pavilion into a neglected state after 30 years without youth participation: keep the exact same pavilion roof and pillars pixel-aligned, but make it empty and dusty, faded peeling wood paint, cobwebs in corners, dull tarnished unused instruments covered in dry fallen leaves, dim gloomy overcast tones.',
  },
  {
    id: 'kampung',
    terawatPrompt:
      'Wide 16:9 Indonesian heritage culinary and local language village thriving: cozy traditional wooden stalls serving regional dishes, colorful woven banners, blooming potted herbs, clean cobbled lane, and warm festive sunlight, tactile layered paper-craft diorama.',
    awalEditPrompt:
      'Transform the exact same heritage culinary village lane into an ordinary quiet Day-0 morning baseline: keep the exact same wooden stall roofs, cobbled lane, and hillside background pixel-aligned, remove festive tall umbul-umbul banners, only one or two quiet stalls opening up with modest pots, very few passersby, calm neutral morning daylight.',
    lestari30EditPrompt:
      'Transform the exact same heritage culinary village lane into a bustling 30-year thriving cultural festival state: keep the exact same wooden stall structures and cobbled lane pixel-aligned, add glowing warm woven paper lanterns strung overhead across the lane, vibrant batik and tenun umbul-umbul flags, bustling cheerful Indonesian families and schoolchildren in red-and-white uniforms enjoying traditional snacks and learning traditional recipes, rich steaming pots, abundant flowers, radiant golden-hour sunlight.',
    rentan10EditPrompt:
      'Transform the exact same heritage culinary village lane into a 10-year early decline state: keep the exact same wooden stall frames and cobbled lane pixel-aligned, remove all festive banners and visitors, half the wooden stalls closed with plain wooden boards, faded cloth awnings, small weeds at the lane edges, cool overcast dull lighting.',
    lapukEditPrompt:
      'Transform the exact same heritage village lane into a faded neglected state after 30 years of abandonment: keep the exact same wooden stall frames and lane perspective pixel-aligned, but shuttered closed stalls, faded peeling wooden signs, overgrown grass pushing through cracked stones, deserted quiet street in muted gray-beige lighting.',
  },
];

const DEPTH_PERCEPTION_PROMPT =
  'Dense visual perception task: generate a pixel-aligned monocular metric depth map of this exact scene in smooth continuous grayscale. Foreground objects closest to the camera must be bright white, middle-ground buildings and ground receding smoothly through medium grays, and the farthest background hills and sky dark black. Preserve exact object silhouettes and pixel alignment. Strictly pure smooth grayscale depth map only, zero textures, zero colors, zero text.';

async function main() {
  console.log(`=== JejakDaerah 2D Asset Generator (Strict ${STRICT_IMAGE_SIZE}) ===`);

  if (ONLY_SAMPLE) {
    await generateSingleImage({
      relPath: 'samples/sample-diorama-candi.png',
      aspectRatio: '16:9',
      background: 'opaque',
      prompt: REGION_DIORAMAS[1].bgPrompt,
    });
    await generateSingleImage({
      relPath: 'samples/sample-rumah-gadang.png',
      aspectRatio: '1:1',
      background: 'transparent',
      prompt: CUTOUT_ASSETS[0].prompt,
    });
    console.log('Done generating sample assets.');
    return;
  }

  if (RUN_ALL || ONLY_MAP) {
    console.log('\n--- 1. Nusantara Map (svg_layering + 1K paper relief) ---');
    await generateMapAssets();
  }

  if (RUN_ALL || ONLY_DIORAMAS) {
    console.log('\n--- 2. 6 Nusantara Region Layered Dioramas (1K) ---');
    for (const region of REGION_DIORAMAS) {
      await generateLayeredDiorama(region);
    }
  }

  if (RUN_ALL || ONLY_CUTOUTS) {
    console.log('\n--- 3. Transparent RGBA Heritage Cutouts & Stickers (1K) ---');
    for (const item of CUTOUT_ASSETS) {
      await generateSingleImage({
        relPath: item.relPath,
        prompt: item.prompt,
        aspectRatio: '1:1',
        background: 'transparent',
        thinkingLevel: 'medium',
        useGrounding: true,
        copyFrom: item.copyFrom ?? null,
      });
    }
  }

  if (RUN_ALL || ONLY_TIMELINE) {
    console.log('\n--- 4. Lorong Waktu Dulu <-> Kini (Anchored base_image, 1K) ---');
    for (const sc of TIMELINE_SCENARIOS) {
      const duluRel = `timeline/${sc.id}-dulu.png`;
      const kiniRel = `timeline/${sc.id}-kini.png`;
      await generateSingleImage({
        relPath: duluRel,
        prompt: sc.duluPrompt,
        aspectRatio: '16:9',
        background: 'opaque',
        thinkingLevel: 'medium',
        useGrounding: true,
      });
      await generateAnchoredEdit({
        baseRelPath: duluRel,
        outRelPath: kiniRel,
        editPrompt: sc.kiniEditPrompt,
        aspectRatio: '16:9',
        thinkingLevel: 'high',
      });
    }
  }

  if (RUN_ALL || ONLY_TIMELINE || ONLY_PRESERVATION) {
    console.log('\n--- 5. Simulator Pelestarian 30 Tahun Multi-Stage + Dense Depth Map (1K) ---');
    for (const ps of PRESERVATION_SCENES) {
      const terawatRel = `preservation/${ps.id}-terawat.png`;
      const lapukRel = `preservation/${ps.id}-lapuk.png`;
      const awalRel = `preservation/${ps.id}-awal.png`;
      const lestari30Rel = `preservation/${ps.id}-lestari30.png`;
      const rentan10Rel = `preservation/${ps.id}-rentan10.png`;
      const depthRel = `preservation/${ps.id}-depth.png`;

      await generateSingleImage({
        relPath: terawatRel,
        prompt: ps.terawatPrompt,
        aspectRatio: '16:9',
        background: 'opaque',
        thinkingLevel: 'medium',
        useGrounding: true,
      });
      await generateAnchoredEdit({
        baseRelPath: terawatRel,
        outRelPath: lapukRel,
        editPrompt: ps.lapukEditPrompt,
        aspectRatio: '16:9',
        thinkingLevel: 'high',
      });
      await generateAnchoredEdit({
        baseRelPath: terawatRel,
        outRelPath: awalRel,
        editPrompt: ps.awalEditPrompt,
        aspectRatio: '16:9',
        thinkingLevel: 'high',
      });
      await generateAnchoredEdit({
        baseRelPath: terawatRel,
        outRelPath: lestari30Rel,
        editPrompt: ps.lestari30EditPrompt,
        aspectRatio: '16:9',
        thinkingLevel: 'high',
      });
      await generateAnchoredEdit({
        baseRelPath: terawatRel,
        outRelPath: rentan10Rel,
        editPrompt: ps.rentan10EditPrompt,
        aspectRatio: '16:9',
        thinkingLevel: 'high',
      });
      await generateAnchoredEdit({
        baseRelPath: terawatRel,
        outRelPath: depthRel,
        editPrompt: DEPTH_PERCEPTION_PROMPT,
        aspectRatio: '16:9',
        thinkingLevel: 'medium',
        rawPrompt: true,
      });
    }

    // Transparent RGBA animated paper sky cloud cutouts for living diorama parallax
    await generateSingleImage({
      relPath: 'preservation/fx-paper-clouds.png',
      prompt:
        'Wide 16:9 upper-sky layer on fully transparent background: three soft cream-white layered cotton paper-craft clouds floating gently in the upper third of the canvas with subtle paper cut drop shadows, lower two-thirds completely empty transparent space.',
      aspectRatio: '16:9',
      background: 'transparent',
      thinkingLevel: 'medium',
    });
  }

  console.log('\n=== All requested 1K assets ready! ===');
}

main().catch((err) => {
  console.error('Asset generation failed:', err);
  process.exit(1);
});
