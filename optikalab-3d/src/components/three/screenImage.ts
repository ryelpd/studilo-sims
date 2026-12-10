import type { ScreenCaptureStatus } from '../../physics/lensSystem';

/** Clear aperture assumed for the lenses on the rail when computing screen blur, in cm. */
export const LENS_APERTURE_CM = 8;

export interface ScreenPicture {
  status: ScreenCaptureStatus;
  /** Blur circle diameter on the screen, cm. */
  blurCm: number;
  /** Height of the candle tip on the screen (chief ray), cm; signed, negative = inverted. */
  tipHeightCm: number;
  /** Lateral magnification at the screen (tip height / object height). */
  scale: number;
}

export interface ScreenFrame {
  /** Visible screen area in cm. */
  widthCm: number;
  heightCm: number;
  /** Optical axis height measured from the bottom of the screen, cm. */
  axisFromBottomCm: number;
}

/**
 * Paint what a frosted screen shows. A real image is the inverted candle (blurred by the
 * blur circle when the screen is off the image plane); otherwise the light only makes a
 * diffuse patch, because a virtual image cannot be caught on a screen.
 * With `paper` false the background is black, for use as an emissive map.
 */
export function drawScreenPicture(
  canvas: HTMLCanvasElement,
  frame: ScreenFrame,
  pic: ScreenPicture,
  paper: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const pxPerCm = W / frame.widthCm;
  const axisY = H - frame.axisFromBottomCm * pxPerCm;
  const cx = W / 2;

  ctx.save();
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = paper ? '#e9e6df' : '#000000';
  ctx.fillRect(0, 0, W, H);
  if (paper) {
    // Faint printed cross-hair so students can read the axis.
    ctx.strokeStyle = 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, axisY);
    ctx.lineTo(W, axisY);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();
  }

  const drawGlow = (radiusPx: number, alpha: number) => {
    const g = ctx.createRadialGradient(cx, axisY, 0, cx, axisY, radiusPx);
    g.addColorStop(0, `rgba(255,214,150,${alpha})`);
    g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  if (pic.status === 'tajam' || pic.status === 'kabur') {
    const blurPx = Math.min(60, (pic.blurCm * pxPerCm) / 2.2);
    // Total light is conserved: a blurrier image is dimmer.
    const dim = 1 / (1 + pic.blurCm * 0.35);
    ctx.filter = blurPx > 0.4 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
    ctx.globalAlpha = Math.max(0.25, dim);

    const tip = pic.tipHeightCm * pxPerCm; // signed, up is positive
    const total = Math.abs(tip);
    const dir = tip >= 0 ? -1 : 1; // canvas y grows downwards
    const bodyLen = total * 0.72;
    const flameLen = total * 0.28;
    const bodyW = Math.max(2, 1.4 * Math.abs(pic.scale) * pxPerCm);

    // Candle body (lit wax).
    ctx.fillStyle = paper ? '#c98b45' : '#a8682c';
    const bodyTop = dir < 0 ? axisY - bodyLen : axisY;
    ctx.fillRect(cx - bodyW / 2, bodyTop, bodyW, bodyLen);

    // Flame: bright ellipse at the tip.
    const flameCy = axisY + dir * (bodyLen + flameLen * 0.5);
    const fw = Math.max(2, bodyW * 0.55);
    const fh = Math.max(3, flameLen * 0.5);
    const grad = ctx.createRadialGradient(cx, flameCy, 0, cx, flameCy, Math.max(fw, fh));
    grad.addColorStop(0, '#fff8e0');
    grad.addColorStop(0.45, '#ffc456');
    grad.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, flameCy, fw, fh, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pic.status === 'maya' || pic.status === 'tak-hingga') {
    // Diverging / parallel light: only a broad, faint patch.
    drawGlow(W * 0.55, paper ? 0.28 : 0.22);
  }

  ctx.restore();
}
