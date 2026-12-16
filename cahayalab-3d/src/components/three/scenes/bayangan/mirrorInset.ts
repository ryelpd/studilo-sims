/* "Pandangan dari depan cermin": the on-axis observer's view of the mirror
 * (image world only, so the real toy never blocks it), copied from the FBO
 * into a 2D canvas that the inspector shows. Pixels are only read back while
 * the inspector inset is mounted. */

export const INSET_RES = 320;

let canvas: HTMLCanvasElement | null = null;
let wanted = 0;

export function insetCanvas() {
  if (!canvas && typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = INSET_RES;
    canvas.height = INSET_RES;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, INSET_RES, INSET_RES);
    }
  }
  return canvas;
}

/** called by the HUD inset on mount; returns the release function */
export function wantInset() {
  wanted++;
  return () => {
    wanted = Math.max(0, wanted - 1);
  };
}

export function insetWanted() {
  return wanted > 0;
}

let img: ImageData | null = null;

/** copy RGBA rows (bottom-up, from readRenderTargetPixels) into the canvas */
export function writeInset(pixels: Uint8Array) {
  const c = insetCanvas();
  const ctx = c?.getContext('2d');
  if (!c || !ctx) return;
  if (!img) img = ctx.createImageData(INSET_RES, INSET_RES);
  const row = INSET_RES * 4;
  for (let y = 0; y < INSET_RES; y++) {
    const src = (INSET_RES - 1 - y) * row;
    img.data.set(pixels.subarray(src, src + row), y * row);
  }
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  ctx.putImageData(img, 0, 0);
}
