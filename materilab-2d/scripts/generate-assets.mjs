#!/usr/bin/env node
/* ============================================================================
 * Generates MateriLab 2D's illustration assets with Nano Banana 3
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
  'Clean flat-vector illustration for a middle-school (SMP) chemistry/science learning app. ' +
  'Bold clean dark outlines, soft flat colors with gentle shading, scientifically accurate but friendly, ' +
  'NO text, NO letters, NO labels, NO numbers, NO brand names or logos, plain pure white background, subject centered with generous margin, ' +
  'textbook infographic style, light and bright palette.';

/** Extra prompts live in scripts/prompts/*.json ({ "<id>": "<prompt>" }). */
export const ASSETS = {};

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
