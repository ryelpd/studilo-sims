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
const STRICT_IMAGE_SIZE = '1K';
const FORCE = process.argv.includes('--force');

const STICKER_STYLE =
  'Clean light-mode die-cut sticker illustration centered on a fully transparent background, crisp white sticker border outline, bright tactile-matte toy colors, child-friendly Indonesian SD Grade 6 style, strictly zero text, zero numbers, zero letters, zero watermark.';

const AVATAR_STYLE =
  'Expressive cute Indonesian elementary student / little chef character bust portrait centered on a fully transparent background, clean die-cut sticker style, bright cheerful studio lighting, strictly zero text, zero speech bubble, zero watermark.';

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function fileReady(absPath, minBytes = 512) {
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

async function generateCutout(relPath, prompt) {
  const absPath = path.join(OUT_DIR, relPath);
  if (fileReady(absPath)) {
    console.log(`[skip] ${relPath}`);
    return;
  }
  ensureDir(absPath);
  console.log(`[gen] ${relPath} (1:1 RGBA, 1K)`);

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input: [{ type: 'text', text: prompt }],
        response_modalities: ['image'],
        response_format: { type: 'image', background: 'transparent' },
        generation_config: {
          thinking_level: 'medium',
          image_config: {
            aspect_ratio: '1:1',
            image_size: STRICT_IMAGE_SIZE,
          },
        },
      });
      const b64 = extractImage(interaction);
      if (!b64) throw new Error('No image returned');
      const trimmed = await sharp(Buffer.from(b64, 'base64'))
        .trim({ threshold: 8 })
        .png()
        .toBuffer();
      fs.writeFileSync(absPath, trimmed);
      return;
    } catch (err) {
      if (attempt === 4) throw err;
      await sleep(2500 * attempt);
    }
  }
}

async function runPool(tasks, concurrency = 2) {
  let idx = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (idx < tasks.length) {
        const cur = idx++;
        await tasks[cur]();
      }
    })
  );
}

const ASSETS = [
  // 4 Expressive Chef / Student Avatars
  ['avatars/pas_senang.png', `Happy smiling little Indonesian chef giving a big thumbs up because the drink recipe ratio is perfect. ${AVATAR_STYLE}`],
  ['avatars/terlalu_manis.png', `Surprised funny little Indonesian chef squinting at a super sweet concentrated dark pink syrup glass. ${AVATAR_STYLE}`],
  ['avatars/hambar_encer.png', `Puzzled little Indonesian chef tasting a very watery pale diluted drink glass. ${AVATAR_STYLE}`],
  ['avatars/hemat_ketemu.png', `Excited smart Indonesian student with a bright lightbulb moment holding a magnifying glass over coins. ${AVATAR_STYLE}`],
  // 14 Clean Sticker Cutouts for objects, Rupiah coins & scenarios
  ['stickers/apel_malang.png', `Fresh crisp green-red Malang apple with a small leaf. ${STICKER_STYLE}`],
  ['stickers/jeruk_nusantara.png', `Bright juicy orange tangerine fruit with a small green leaf. ${STICKER_STYLE}`],
  ['stickers/bola_basket.png', `Classic orange basketball toy illustration. ${STICKER_STYLE}`],
  ['stickers/bola_voli.png', `Bright blue-yellow-white volleyball toy illustration. ${STICKER_STYLE}`],
  ['stickers/bibit_mangga.png', `Young healthy green mango plant seedling in a small terracotta pot. ${STICKER_STYLE}`],
  ['stickers/bibit_kelapa.png', `Sprouting young coconut palm seedling in a small nursery pot. ${STICKER_STYLE}`],
  ['stickers/sirup_stroberi.png', `Glass bottle of bright strawberry red syrup. ${STICKER_STYLE}`],
  ['stickers/gelas_air.png', `Clear glass cup filled with fresh sparkling pure water. ${STICKER_STYLE}`],
  ['stickers/buku_tulis.png', `Neat stack of colorful school exercise notebooks. ${STICKER_STYLE}`],
  ['stickers/koin_rupiah.png', `Shiny golden-silver Indonesian coin stack tied neatly. ${STICKER_STYLE}`],
  ['stickers/sepeda_mini.png', `Cute bright blue children bicycle side profile. ${STICKER_STYLE}`],
  ['stickers/skuter_listrik.png', `Sleek bright coral-orange electric kick scooter side profile. ${STICKER_STYLE}`],
  ['stickers/kue_klepon.png', `Plate of vibrant green pandan klepon rice cakes dusted with white grated coconut. ${STICKER_STYLE}`],
  ['stickers/maket_taman.png', `Cute miniature architectural 3D park model with tiny trees and walking paths on a wooden base. ${STICKER_STYLE}`],
];

async function main() {
  console.log('RasioLab 3D Nano Banana 3 2D Asset Generator (1K RGBA)');
  await runPool(
    ASSETS.map(([rel, prompt]) => () => generateCutout(rel, prompt)),
    2
  );
  let empty = 0;
  for (const [rel] of ASSETS) {
    const abs = path.join(OUT_DIR, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) empty += 1;
  }
  console.log(`Verification: Total=${ASSETS.length}, Empty=${empty}`);
  if (empty > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
