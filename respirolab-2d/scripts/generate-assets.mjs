#!/usr/bin/env node
/* ============================================================================
 * Generates RespiroLab's illustration assets with Nano Banana 3
 * (Gemini model `gemini-nano-banana-3`).
 *
 *   node scripts/generate-assets.mjs            # only missing images
 *   node scripts/generate-assets.mjs alveolus   # regenerate named ones
 *
 * Prompts: ASSETS below + scripts/prompts/*.json ({ "<id>": "<prompt>" }).
 *
 * Reads GOOGLE_AI_STUDIO_KEY from the environment or from ../.env.
 * Writes JPEGs to public/assets/illustrations/<id>.jpg (downscaled with sips).
 * ========================================================================== */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/assets/illustrations');
const MODEL = 'gemini-nano-banana-3';

function apiKey() {
  if (process.env.GOOGLE_AI_STUDIO_KEY) return process.env.GOOGLE_AI_STUDIO_KEY;
  for (const p of [join(ROOT, '.env'), join(ROOT, '../.env')]) {
    if (!existsSync(p)) continue;
    const m = readFileSync(p, 'utf8').match(/^GOOGLE_AI_STUDIO_KEY=(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GOOGLE_AI_STUDIO_KEY not found');
}

const STYLE =
  'Clean flat-vector anatomical illustration for a middle-school (SMP) science learning app. ' +
  'Bold clean dark outlines, soft flat colors with gentle shading, medically accurate but friendly, ' +
  'NO text, NO letters, NO labels, NO numbers, plain pure white background, subject centered with generous margin, ' +
  'textbook infographic style, consistent palette (pink tissue, red oxygenated blood, blue deoxygenated blood, cream cartilage).';

export const ASSETS = {
  // Modul 1 — organ detail
  hidung: 'Sagittal cross-section of the human nasal cavity: nostril hairs trapping dust particles, glistening mucous membrane lining, curled nasal conchae with red blood capillaries warming the air, soft airflow arrows going inward.',
  faring: 'Side cross-section of the human head and neck at the throat (pharynx): the crossing of the airway and the food pipe, the epiglottis flap above the larynx, one airflow arrow into the trachea and a food bolus heading to the esophagus behind it.',
  laring: 'The human larynx (voice box): front view of the cartilage box with the Adam\'s apple plus an inset top view of two vibrating vocal cords with small sound-wave lines.',
  trakea: 'The human trachea: a tube of stacked C-shaped cream cartilage rings, with a magnified circular inset of its inner lining showing ciliated epithelium, tiny hair-like cilia sweeping dust particles and mucus upward with small arrows.',
  bronkus: 'Front view of the human bronchial tree inside translucent pink lungs: the trachea splitting into left and right bronchi branching into many fine bronchioles, right lung clearly divided into 3 lobes and left lung into 2 lobes with a heart notch.',
  pleura: 'Cross-section diagram of one human lung wrapped in a double pleural membrane (inner visceral and outer parietal layer, two distinct thin colored layers) with a thin fluid-filled pleural space between them, lying inside the ribs and above the diaphragm.',
  alveolus: 'A cluster of alveoli like a bunch of grapes at the end of a bronchiole, wrapped in a fine red and blue capillary network, one alveolus cut open to show its very thin one-cell wall touching a capillary with red blood cells.',
  // Modul 4 — healthy references
  'bronkiolus-sehat': 'Cross-section of a healthy human bronchiole: wide open round airway, thin relaxed smooth muscle ring, thin clear mucus lining, pink healthy tissue.',
  'bronkus-sehat': 'Cross-section of a healthy human bronchus wall: wide open airway, thin lining with neat cilia, cream cartilage plates, a little clear mucus.',
  'paru-sehat': 'Healthy bright pink human lungs, front view, with trachea and bronchi, clean and evenly colored.',
  // Modul 4 — disorders
  asma: 'Cross-section of an asthmatic bronchiole during an attack: thick tightly contracted smooth muscle squeezing the airway into a very narrow opening, swollen inflamed wall, sticky mucus plugs.',
  bronkitis: 'Cross-section of a bronchus with bronchitis: red inflamed swollen wall, excess thick yellowish mucus filling much of the airway, damaged flattened cilia.',
  emfisema: 'Emphysema: damaged alveoli where the thin walls between air sacs are destroyed, merging into a few large irregular baggy air spaces with far less surface, broken sparse capillaries.',
  pneumonia: 'Pneumonia: a cluster of alveoli filled with yellowish fluid and pus, small round bacteria particles inside, inflamed reddish capillaries around them.',
  tbc: 'Human lungs with tuberculosis: many small whitish-grey nodules (tubercles) scattered mostly in the upper lobes and one hollow cavity lesion, with a circular magnified inset of rod-shaped bacteria.',
  kanker: 'Human lungs with lung cancer: a dark irregular lumpy tumor mass growing in one lung beside a bronchus, partly blocking the airway, surrounding tissue slightly darker.',
};

/** Extra prompts per module: scripts/prompts/<module>.json = { "<id>": "<prompt>" } */
function extraPrompts() {
  const dir = join(ROOT, 'scripts/prompts');
  if (!existsSync(dir)) return {};
  const out = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) Object.assign(out, JSON.parse(readFileSync(join(dir, f), 'utf8')));
  return out;
}

async function generate(id, prompt, key) {
  const body = {
    contents: [{ parts: [{ text: `${prompt} ${STYLE}` }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3', imageSize: '1K' } },
  };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (part) {
      const raw = join(OUT, `${id}.raw`);
      writeFileSync(raw, Buffer.from(part.inlineData.data, 'base64'));
      const dst = join(OUT, `${id}.jpg`);
      // downscale to 960 px and re-encode for a light PWA payload
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '960', raw, '--out', dst], { stdio: 'ignore' });
      execFileSync('rm', [raw]);
      console.log(`✓ ${id}`);
      return;
    }
    console.warn(`… ${id} attempt ${attempt} failed: ${json?.error?.message ?? 'no image in response'}`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
  console.error(`✗ ${id}`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const key = apiKey();
  const only = process.argv.slice(2);
  const all = { ...ASSETS, ...extraPrompts() };
  const ids = Object.keys(all).filter((id) => (only.length ? only.includes(id) : !existsSync(join(OUT, `${id}.jpg`))));
  // 4 at a time
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(ids.slice(i, i + 4).map((id) => generate(id, all[id], key)));
  }
  console.log(`done: ${ids.length} image(s)`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
