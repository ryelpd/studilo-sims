// Slices the two Nano Banana (Antigravity image-generator) 4×2 sticker sheets into
// 16 transparent 256×256 PNG stickers in public/assets/stickers/.
// The white page around each die-cut sticker is removed with an edge flood-fill so the
// sticker's own white border (separated from the page by its soft shadow) is kept.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', 'public', 'assets', 'stickers');
mkdirSync(OUT, { recursive: true });

const BRAIN = process.env.STICKER_SRC_DIR ?? 'C:/Users/Nuril Ardhi/.gemini/antigravity/brain/1408d5cd-50ec-439e-a662-5285f5c8cf9a';

const SHEETS = [
  {
    file: 'indonesian_school_sticker_sheet_4x2_1797554363619.jpg',
    names: ['sepeda', 'tas', 'sepatu', 'buku', 'beras', 'raket', 'gitar', 'kotak_pensil'],
  },
  {
    file: 'indonesian_edu_stickers_4x2_1797554369785.jpg',
    names: ['laptop', 'penduduk', 'perpustakaan', 'wisata', 'peta', 'celengan', 'sembako', 'troli'],
  },
];

const PAGE = 246; // channels >= this (and connected to the cell edge) are treated as page

async function sliceSheet({ file, names }) {
  const img = sharp(join(BRAIN, file));
  const { width, height } = await img.metadata();
  const cols = 4;
  const rows = 2;
  const cw = Math.floor(width / cols);
  const ch = Math.floor(height / rows);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const name = names[r * cols + c];
      const { data, info } = await sharp(join(BRAIN, file))
        .extract({ left: c * cw, top: r * ch, width: cw, height: ch })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const W = info.width;
      const H = info.height;
      const isPage = (i) => data[i] >= PAGE && data[i + 1] >= PAGE && data[i + 2] >= PAGE;
      const seen = new Uint8Array(W * H);
      const stack = [];
      for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
      for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
      while (stack.length) {
        const p = stack.pop();
        if (seen[p]) continue;
        const i = p * 4;
        if (!isPage(i)) continue;
        seen[p] = 1;
        data[i + 3] = 0;
        const x = p % W;
        const y = (p - x) / W;
        if (x > 0) stack.push(p - 1);
        if (x < W - 1) stack.push(p + 1);
        if (y > 0) stack.push(p - W);
        if (y < H - 1) stack.push(p + W);
      }

      // soften the 1px fringe next to removed page pixels
      for (let p = 0; p < W * H; p++) {
        if (seen[p]) continue;
        const x = p % W;
        const y = (p - x) / W;
        const n =
          (x > 0 && seen[p - 1]) || (x < W - 1 && seen[p + 1]) || (y > 0 && seen[p - W]) || (y < H - 1 && seen[p + W]);
        if (n) data[p * 4 + 3] = 150;
      }

      await sharp(data, { raw: { width: W, height: H, channels: 4 } })
        .trim({ threshold: 1 })
        .resize(236, 236, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .extend({ top: 10, bottom: 10, left: 10, right: 10, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(join(OUT, `${name}.png`));
      console.log(`  ✓ ${name}.png`);
    }
  }
}

for (const sheet of SHEETS) {
  console.log(sheet.file);
  await sliceSheet(sheet);
}
