import { getSheet } from '../../canvas/art';
import { HELP_CHANNELS, PILLARS, exposureByPillar, levelWord, shieldReflection, type PillarId, type PillarLevels, type RiskId } from '../../../science/pencegahan';
import { COLOR_EXPOSURE, COLOR_PILLAR, radarSvgMarkup } from './radar';
import { wrapText } from './svgText';

/* ============================================================================
 * "Rencana Ketahanan Diri" export: a formatted card as PNG (SVG rasterised on
 * a canvas, icons inlined) and as a printable page (hidden iframe →
 * window.print, so students can "Save as PDF").
 * ========================================================================== */

export interface PlanData {
  name: string;
  levels: PillarLevels;
  activeRisks: RiskId[];
  notes: Record<PillarId, string>;
}

const FONT = 'Arial, Helvetica, sans-serif';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const iconUrl = (set: string, id: string) => {
  const it = getSheet(set)?.items[id];
  return it ? `${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}` : '';
};
const today = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

async function toDataUrl(href: string): Promise<string> {
  if (!href) return '';
  try {
    const blob = await (await fetch(href)).blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

/* ----------------------------------------------------------------- PNG ---- */

export async function downloadPlanPng(d: PlanData, filename = 'rencana-ketahanan-diri.png') {
  const W = 1240;
  const icons = new Map<string, string>();
  for (const p of PILLARS) icons.set(p.icon, await toDataUrl(iconUrl('m4-ikon', p.icon)));
  const exposure = exposureByPillar(d.levels, d.activeRisks);

  // rows first, to know the height
  const rowLines = PILLARS.map((p) => {
    const note = d.notes[p.id]?.trim();
    return note ? wrapText(note, 760, 21) : [];
  });
  const rowH = rowLines.map((l) => Math.max(120, 78 + Math.max(1, l.length) * 28));
  const top = 640;
  const H = top + rowH.reduce((s, h) => s + h + 16, 0) + 200;

  const parts: string[] = [];
  parts.push(`<rect width="${W}" height="${H}" fill="#f8fafc"/>`);
  parts.push(`<rect x="30" y="30" width="${W - 60}" height="${H - 60}" rx="36" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>`);
  parts.push(`<rect x="70" y="74" width="12" height="44" rx="6" fill="#0891b2"/>`);
  parts.push(`<text x="100" y="108" font-size="40" font-weight="800" fill="#0f172a">Rencana Ketahanan Diri</text>`);
  parts.push(`<text x="100" y="150" font-size="22" font-weight="600" fill="#64748b">${esc(d.name.trim() ? `${d.name.trim()} · ` : '')}${esc(today())} · NeuroSafe Modul 4</text>`);
  // radar
  const radar = radarSvgMarkup(d.levels, exposure, 440, (i) => icons.get(PILLARS[i].icon) ?? '');
  parts.push(`<g transform="translate(70 180)">${radar.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`);
  // legend + reflection
  parts.push(`<rect x="560" y="230" width="30" height="16" rx="4" fill="${COLOR_PILLAR}" fill-opacity="0.3" stroke="${COLOR_PILLAR}" stroke-width="3"/>`);
  parts.push(`<text x="602" y="245" font-size="21" font-weight="600" fill="#334155">Kekuatan pilar (refleksi diriku)</text>`);
  parts.push(`<rect x="560" y="268" width="30" height="16" rx="4" fill="${COLOR_EXPOSURE}" fill-opacity="0.25" stroke="${COLOR_EXPOSURE}" stroke-width="3" stroke-dasharray="6 4"/>`);
  parts.push(`<text x="602" y="283" font-size="21" font-weight="600" fill="#334155">Paparan risiko yang masih terbuka</text>`);
  const refl = wrapText(shieldReflection(d.levels), 600, 22);
  parts.push(`<rect x="560" y="320" width="610" height="${refl.length * 30 + 40}" rx="20" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2"/>`);
  refl.forEach((l, i) => parts.push(`<text x="582" y="${352 + i * 30}" font-size="22" font-weight="600" fill="#0c4a6e">${esc(l)}</text>`));
  parts.push(`<text x="560" y="${420 + refl.length * 30}" font-size="19" font-weight="500" fill="#64748b">Ini peta refleksi pribadi, bukan nilai. Perbarui kapan saja.</text>`);
  // rows
  let y = top;
  PILLARS.forEach((p, i) => {
    const h = rowH[i];
    parts.push(`<rect x="70" y="${y}" width="${W - 140}" height="${h}" rx="20" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>`);
    parts.push(`<rect x="70" y="${y}" width="10" height="${h}" rx="5" fill="${p.color}"/>`);
    const ic = icons.get(p.icon);
    if (ic) parts.push(`<image href="${ic}" x="100" y="${y + 18}" width="84" height="84" preserveAspectRatio="xMidYMid meet"/>`);
    parts.push(`<text x="210" y="${y + 40}" font-size="24" font-weight="800" fill="#0f172a">${p.no}. ${esc(p.name)}</text>`);
    const v = d.levels[p.id];
    parts.push(`<rect x="210" y="${y + 56}" width="220" height="12" rx="6" fill="#e2e8f0"/><rect x="210" y="${y + 56}" width="${Math.max(12, 220 * v)}" height="12" rx="6" fill="${p.color}"/>`);
    parts.push(`<text x="446" y="${y + 68}" font-size="19" font-weight="700" fill="${p.color}">${esc(levelWord(v))}</text>`);
    const lines = rowLines[i];
    if (lines.length) lines.forEach((l, k) => parts.push(`<text x="210" y="${y + 104 + k * 28}" font-size="21" font-weight="500" fill="#334155">${esc(l)}</text>`));
    else parts.push(`<text x="210" y="${y + 104}" font-size="20" font-style="italic" fill="#94a3b8">${esc(p.prompt)}</text>`);
    y += h + 16;
  });
  // help
  parts.push(`<text x="70" y="${y + 40}" font-size="22" font-weight="800" fill="#0f172a">Kalau butuh bantuan:</text>`);
  parts.push(`<text x="70" y="${y + 76}" font-size="20" font-weight="500" fill="#334155">${esc(HELP_CHANNELS.map((h) => h.name).join('  ·  '))}</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">${parts.join('')}</svg>`;
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.getContext('2d')!.drawImage(img, 0, 0);
  await new Promise<void>((resolve) =>
    canvas.toBlob((b) => {
      if (b) {
        const url = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      resolve();
    }, 'image/png'),
  );
}

/* --------------------------------------------------------------- print ---- */

export function planHtml(d: PlanData): string {
  const exposure = exposureByPillar(d.levels, d.activeRisks);
  const radar = radarSvgMarkup(d.levels, exposure, 360, (i) => iconUrl('m4-ikon', PILLARS[i].icon));
  const rows = PILLARS.map((p) => {
    const note = d.notes[p.id]?.trim();
    return `<section class="row" style="border-left-color:${p.color}">
      <img src="${iconUrl('m4-ikon', p.icon)}" alt="">
      <div>
        <h3>${p.no}. ${esc(p.name)}</h3>
        <div class="lvl"><span class="bar"><span style="width:${Math.round(d.levels[p.id] * 100)}%;background:${p.color}"></span></span><b style="color:${p.color}">${esc(levelWord(d.levels[p.id]))}</b></div>
        ${note ? `<p>${esc(note).replace(/\n/g, '<br>')}</p>` : `<p class="empty">${esc(p.prompt)}<br>_____________________________________________</p>`}
      </div>
    </section>`;
  }).join('');
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Rencana Ketahanan Diri</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{font-family:${FONT};color:#0f172a;margin:0}
h1{font-size:24px;margin:0 0 2px}
.sub{color:#64748b;font-size:13px;margin-bottom:10px}
.top{display:flex;gap:18px;align-items:center;margin-bottom:8px}
.top svg{width:62mm;height:62mm;flex:none}
.refl{background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:10px 12px;font-size:13px;color:#0c4a6e}
.legend{font-size:12px;color:#334155;margin:8px 0}
.legend i{display:inline-block;width:14px;height:8px;border-radius:2px;margin-right:6px;vertical-align:middle}
.row{display:flex;gap:12px;border:1px solid #e2e8f0;border-left:6px solid;border-radius:10px;padding:8px 10px;margin:6px 0;break-inside:avoid}
.row img{width:16mm;height:16mm;object-fit:contain;flex:none}
.row h3{font-size:14px;margin:0 0 4px}
.row p{font-size:13px;margin:4px 0 0;line-height:1.4}
.row p.empty{color:#94a3b8;font-style:italic}
.lvl{display:flex;align-items:center;gap:8px;font-size:12px}
.bar{display:inline-block;width:40mm;height:6px;background:#e2e8f0;border-radius:3px;overflow:hidden}
.bar span{display:block;height:100%}
.help{margin-top:10px;font-size:12px;color:#334155}
</style></head><body>
<h1>Rencana Ketahanan Diri</h1>
<div class="sub">${esc(d.name.trim() ? `${d.name.trim()} · ` : '')}${esc(today())} · NeuroSafe Modul 4 · Peta refleksi pribadi, bukan nilai</div>
<div class="top">${radar}<div>
<div class="legend"><i style="background:${COLOR_PILLAR}"></i>Kekuatan pilar &nbsp; <i style="background:${COLOR_EXPOSURE}"></i>Paparan risiko yang masih terbuka</div>
<div class="refl">${esc(shieldReflection(d.levels))}</div></div></div>
${rows}
<div class="help"><b>Kalau butuh bantuan:</b> ${HELP_CHANNELS.map((h) => esc(h.name)).join(' · ')}</div>
</body></html>`;
}

export function printPlan(d: PlanData) {
  const old = document.getElementById('m4-print-frame');
  old?.remove();
  const f = document.createElement('iframe');
  f.id = 'm4-print-frame';
  f.setAttribute('aria-hidden', 'true');
  Object.assign(f.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', opacity: '0' });
  document.body.appendChild(f);
  const doc = f.contentDocument!;
  doc.open();
  doc.write(planHtml(d));
  doc.close();
  const go = () => {
    const imgs = Array.from(doc.images);
    Promise.all(imgs.map((im) => (im.complete ? Promise.resolve() : new Promise((r) => ((im.onload = r), (im.onerror = r)))))).then(() => {
      f.contentWindow?.focus();
      f.contentWindow?.print();
    });
  };
  if (doc.readyState === 'complete') go();
  else f.addEventListener('load', go, { once: true });
}
