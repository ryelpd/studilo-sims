/* ============================================================================
 * Report export: CSV (semicolon-separated with BOM so Excel in Indonesian
 * locale opens it directly) and PNG snapshots of the stage SVG.
 * ========================================================================== */

export function downloadCsv(filename: string, header: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => {
    const s = typeof v === 'number' ? String(v).replace('.', ',') : v;
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = '﻿' + [header, ...rows].map((r) => r.map(esc).join(';')).join('\r\n');
  saveBlob(new Blob([text], { type: 'text/csv;charset=utf-8' }), filename);
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function toDataUrl(href: string): Promise<string> {
  const res = await fetch(href);
  const blob = await res.blob();
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(blob);
  });
}

/** Save the fullscreen stage (first SVG under `[data-stage]`) as a PNG, images inlined. */
export async function downloadStagePng(filename: string) {
  const svg = document.querySelector<SVGSVGElement>('[data-stage] svg');
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  // the web font is not available inside an <img>-rendered SVG: use a clean system stack
  clone.setAttribute('style', 'font-family: "Google Sans", Arial, Helvetica, sans-serif');
  clone.querySelectorAll('[style*="font-family"]').forEach((el) => ((el as SVGElement).style.fontFamily = '"Google Sans", Arial, Helvetica, sans-serif'));
  const imgs = Array.from(clone.querySelectorAll('image'));
  const cache = new Map<string, string>();
  for (const im of imgs) {
    const href = im.getAttribute('href');
    if (!href || href.startsWith('data:')) continue;
    if (!cache.has(href)) cache.set(href, await toDataUrl(href).catch(() => href));
    im.setAttribute('href', cache.get(href)!);
  }
  const w = svg.clientWidth;
  const h = svg.clientHeight;
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = src;
  });
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, w, h);
  canvas.toBlob((b) => b && saveBlob(b, filename), 'image/png');
}
