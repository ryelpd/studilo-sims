import { SPIROGRAM_BOX } from './Spirogram';

/**
 * Export the on-canvas spirogram (<g id="respiro-spirogram">) as a PNG:
 * clone it into a standalone SVG in world units, rasterise on a canvas at 2×.
 */
export async function exportSpirogramPng(filename = 'respirolab-spirogram.png'): Promise<boolean> {
  const g = document.getElementById('respiro-spirogram') as SVGGElement | null;
  const svg = g?.ownerSVGElement;
  if (!g || !svg) return false;
  const { x, y, w, h } = SPIROGRAM_BOX;
  const pad = 16;
  const scale = 2;
  const font = getComputedStyle(document.body).fontFamily || 'Arial, sans-serif';

  const ns = 'http://www.w3.org/2000/svg';
  const out = document.createElementNS(ns, 'svg');
  out.setAttribute('xmlns', ns);
  out.setAttribute('viewBox', `${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}`);
  out.setAttribute('width', String((w + pad * 2) * scale));
  out.setAttribute('height', String((h + pad * 2) * scale));
  out.setAttribute('style', `font-family: ${font.replace(/"/g, "'")}`);
  const defs = svg.querySelector('defs');
  if (defs) out.appendChild(defs.cloneNode(true));
  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('x', String(x - pad));
  bg.setAttribute('y', String(y - pad));
  bg.setAttribute('width', String(w + pad * 2));
  bg.setAttribute('height', String(h + pad * 2));
  bg.setAttribute('fill', '#f8fafc');
  out.appendChild(bg);
  out.appendChild(g.cloneNode(true));

  const src = new XMLSerializer().serializeToString(out);
  const url = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('svg load'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = (w + pad * 2) * scale;
    canvas.height = (h + pad * 2) * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    const a = document.createElement('a');
    const pngUrl = URL.createObjectURL(blob);
    a.href = pngUrl;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}
