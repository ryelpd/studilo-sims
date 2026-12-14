import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardPlus, FileDown, Image as ImageIcon, Printer, X } from 'lucide-react';
import { downloadCsv } from '../../../store/dataLog';
import { logPlan, setKonservasi, useKonservasi, usePlan } from '../../../store/konservasiStore';
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  INDICATORS,
  MONTH_NAMES,
  SCENARIOS,
  TOOLS,
  cumulativeLoss,
  diagnose,
  fmt,
  lossToMm,
  planNotes,
  scoreParts,
  series,
  usedTools,
  type Category,
  type Plan,
  type PlaceTool,
  type ScenarioId,
  type SoilState,
} from '../../../science/conservation';

/* ============================================================================
 * Kartu Rencana Aksi & Ringkasan Analisis (Modul 4): balance scores before →
 * after (bars + radar), trend over 12 months, chosen interventions grouped
 * Fisik / Kimia / Biologis with reasons, indicator table. Export: PNG
 * (3D snapshot + card), printable HTML (→ PDF) and CSV.
 * Evidence summary for a class project — not a grade.
 * ========================================================================== */

const SCORE_META = [
  { key: 'fisik' as const, label: 'Skor Fisik', sub: 'porositas & ketahanan erosi', color: CATEGORY_COLOR.fisik },
  { key: 'kimia' as const, label: 'Skor Kimia', sub: 'pH & ketersediaan hara', color: CATEGORY_COLOR.kimia },
  { key: 'biologis' as const, label: 'Skor Biologis', sub: 'aktivitas organisme & humus', color: CATEGORY_COLOR.biologis },
];

const RADAR_AXES: Array<{ key: keyof ReturnType<typeof scoreParts>; label: string }> = [
  { key: 'porosity', label: 'Porositas' },
  { key: 'erosion', label: 'Tahan erosi' },
  { key: 'pH', label: 'pH ideal' },
  { key: 'nutrients', label: 'Hara' },
  { key: 'organisms', label: 'Organisme' },
  { key: 'humus', label: 'Humus' },
];

export function buildSummary(id: ScenarioId, plan: Plan) {
  const sc = SCENARIOS[id];
  const ser = series(id, plan);
  const before = ser[0];
  const mid = ser[3];
  const after = ser[12];
  const tools = usedTools(plan);
  const groups = (['fisik', 'kimia', 'biologis'] as Category[]).map((cat) => ({
    cat,
    items: tools
      .filter((t) => TOOLS[t].cat === cat)
      .map((t) => ({
        id: t,
        label: TOOLS[t].label + (t === 'pupuk' ? ` (${plan.pupuk}% dosis anjuran)` : TOOLS[t].kind === 'place' ? ` × ${plan.counts[t as PlaceTool]}` : ''),
        reason: TOOLS[t].reason,
      })),
  }));
  return {
    sc,
    ser,
    before,
    mid,
    after,
    groups,
    tools,
    problems: diagnose(id, before.state),
    notes: planNotes(id, plan, 12),
    lossNone: cumulativeLoss(id, { ...plan, toggles: { ...plan.toggles, terasering: false, mulsa: false }, counts: { ...plan.counts, cover: 0, legum: 0 } }, 12),
    loss: cumulativeLoss(id, plan, 12),
  };
}
export type Summary = ReturnType<typeof buildSummary>;

const fmtInd = (st: SoilState, key: keyof SoilState) => {
  const info = INDICATORS.find((i) => i.key === key)!;
  return fmt(st[key], info.digits) + (info.unit === '%' ? '%' : '');
};

/* ------------------------------------------------------- SVG strings ---- */

export function radarSvg(s: Summary, size = 240) {
  const c = size / 2;
  const R = size / 2 - 42;
  const n = RADAR_AXES.length;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [c + Math.cos(a) * R * (v / 100), c + Math.sin(a) * R * (v / 100)];
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(',')).join(' ');
  const b = scoreParts(s.before.state);
  const a = scoreParts(s.after.state);
  const rings = [25, 50, 75, 100].map((v) => `<polygon points="${poly(RADAR_AXES.map(() => v))}" fill="none" stroke="#e2e8f0" stroke-width="1"/>`).join('');
  const spokes = RADAR_AXES.map((_, i) => {
    const [x, y] = pt(i, 100);
    return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e2e8f0"/>`;
  }).join('');
  const labels = RADAR_AXES.map((ax, i) => {
    const [x, y] = pt(i, 122);
    return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="11" font-weight="600" fill="#475569" text-anchor="middle" font-family="system-ui,sans-serif">${ax.label}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${rings}${spokes}
<polygon points="${poly(RADAR_AXES.map((ax) => b[ax.key]))}" fill="#94a3b833" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/>
<polygon points="${poly(RADAR_AXES.map((ax) => a[ax.key]))}" fill="#16a34a33" stroke="#15803d" stroke-width="2.5"/>${labels}</svg>`;
}

export function trendSvg(s: Summary, w = 300, h = 130) {
  const pad = { l: 26, r: 16, t: 8, b: 22 };
  const x = (m: number) => pad.l + (m / 12) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / 100) * (h - pad.t - pad.b);
  const grid = [0, 50, 100].map((v) => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e2e8f0"/><text x="${pad.l - 4}" y="${y(v) + 3}" font-size="9" fill="#94a3b8" text-anchor="end" font-family="system-ui,sans-serif">${v}</text>`).join('');
  const ticks = [0, 3, 6, 9, 12].map((m) => `<text x="${x(m)}" y="${h - 6}" font-size="9" fill="#64748b" text-anchor="middle" font-family="system-ui,sans-serif">Bln ${m}</text>`).join('');
  const lines = SCORE_META.map((meta) => {
    const pts = s.ser.map((p) => `${x(p.month).toFixed(1)},${y(p.derived.scores[meta.key]).toFixed(1)}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${meta.color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${grid}${ticks}${lines}</svg>`;
}

/* ---------------------------------------------------------- exports ---- */

function snapshot(): string | null {
  const c = document.querySelector<HTMLCanvasElement>('[data-viewport] canvas');
  try {
    return c ? c.toDataURL('image/png') : null;
  } catch {
    return null;
  }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      ctx.fillText(line, x, y);
      y += lh;
      line = w;
    } else line = t;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

export async function exportCardPng(s: Summary, idea: string) {
  const W = 1600;
  const H = 1000;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  const font = (w: number, px: number) => `${w} ${px}px system-ui, -apple-system, Segoe UI, sans-serif`;
  // header
  ctx.fillStyle = '#0f172a';
  ctx.font = font(800, 30);
  ctx.fillText('Kartu Rencana Aksi Konservasi Tanah', 40, 56);
  ctx.font = font(600, 18);
  ctx.fillStyle = '#475569';
  ctx.fillText(`${s.sc.label} — ${s.sc.place}`, 40, 86);
  // 3D snapshot
  const snap = snapshot();
  const sx = 40;
  const sy = 110;
  const sw = 900;
  const sh = 520;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(sx, sy, sw, sh);
  if (snap) {
    const img = await loadImage(snap);
    const k = Math.max(sw / img.width, sh / img.height) * 1.12;
    const dw = img.width * k;
    const dh = img.height * k;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();
    ctx.drawImage(img, sx + (sw - dw) / 2 - sw * 0.05, sy + (sh - dh) / 2, dw, dh);
    ctx.restore();
  }
  // scores
  let y = 130;
  const rx = 980;
  ctx.font = font(800, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillText('RAPOR KESEIMBANGAN (Bulan 0 → Bulan 12)', rx, y);
  y += 26;
  SCORE_META.forEach((meta) => {
    const b = s.before.derived.scores[meta.key];
    const a = s.after.derived.scores[meta.key];
    ctx.font = font(700, 17);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`${meta.label}`, rx, y);
    ctx.font = font(600, 13);
    ctx.fillStyle = '#64748b';
    ctx.fillText(meta.sub, rx + 140, y);
    ctx.font = font(800, 17);
    ctx.fillStyle = meta.color;
    ctx.textAlign = 'right';
    ctx.fillText(`${b} → ${a}`, rx + 580, y);
    ctx.textAlign = 'left';
    y += 10;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(rx, y, 580, 14);
    ctx.fillStyle = meta.color + '55';
    ctx.fillRect(rx, y, (580 * b) / 100, 14);
    ctx.fillStyle = meta.color;
    ctx.fillRect(rx, y + 4, (580 * a) / 100, 6);
    y += 40;
  });
  // radar + trend
  const radar = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(radarSvg(s, 260)));
  ctx.drawImage(radar, rx - 10, y - 10, 260, 260);
  const trend = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(trendSvg(s, 330, 150)));
  ctx.font = font(700, 13);
  ctx.fillStyle = '#64748b';
  ctx.fillText('Tren skor 12 bulan', rx + 260, y + 14);
  ctx.drawImage(trend, rx + 255, y + 24, 330, 150);
  ctx.font = font(600, 12);
  ctx.fillText('Abu-abu putus-putus = Bulan 0, hijau = Bulan 12', rx, y + 262);
  // interventions
  let iy = 660;
  ctx.font = font(800, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillText('INTERVENSI YANG DIPILIH & ALASANNYA', 40, iy);
  iy += 26;
  const colW = 290;
  s.groups.forEach((g, gi) => {
    const gx = 40 + gi * (colW + 16);
    let gy = iy;
    ctx.font = font(800, 16);
    ctx.fillStyle = CATEGORY_COLOR[g.cat];
    ctx.fillText(CATEGORY_LABEL[g.cat], gx, gy);
    gy += 22;
    if (!g.items.length) {
      ctx.font = font(500, 13);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('(belum ada)', gx, gy);
    }
    g.items.forEach((it) => {
      if (gy > H - 40) return;
      ctx.font = font(700, 14);
      ctx.fillStyle = '#0f172a';
      gy = wrap(ctx, `• ${it.label}`, gx, gy, colW, 18);
      ctx.font = font(500, 12);
      ctx.fillStyle = '#475569';
      gy = wrap(ctx, it.reason, gx + 12, gy, colW - 12, 15) + 4;
    });
  });
  // indicator table
  let ty = 660;
  const tx = 980;
  ctx.font = font(800, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillText('INDIKATOR', tx, ty);
  ctx.textAlign = 'right';
  ['Bln 0', 'Bln 3', 'Bln 12'].forEach((h, i) => ctx.fillText(h, tx + 400 + i * 90, ty));
  ctx.textAlign = 'left';
  ty += 24;
  INDICATORS.filter((i) => i.key !== 'contamination' || s.sc.init.contamination > 0).forEach((ind) => {
    ctx.font = font(600, 14);
    ctx.fillStyle = '#334155';
    ctx.fillText(ind.label, tx, ty);
    ctx.textAlign = 'right';
    ctx.font = font(700, 14);
    [s.before, s.mid, s.after].forEach((p, i) => {
      ctx.fillStyle = i === 2 ? '#0f172a' : '#64748b';
      ctx.fillText(fmtInd(p.state, ind.key), tx + 400 + i * 90, ty);
    });
    ctx.textAlign = 'left';
    ty += 22;
  });
  ctx.font = font(600, 14);
  ctx.fillStyle = '#334155';
  ctx.fillText('Cacing tanah (ekor/m²)', tx, ty);
  ctx.textAlign = 'right';
  [s.before, s.mid, s.after].forEach((p, i) => ctx.fillText(String(p.derived.worms), tx + 400 + i * 90, ty));
  ctx.textAlign = 'left';
  ty += 22;
  if (s.sc.slope >= 8) {
    ctx.fillText('Erosi (t/ha/th)', tx, ty);
    ctx.textAlign = 'right';
    [s.before, s.mid, s.after].forEach((p, i) => ctx.fillText(fmt(p.derived.soilLoss, 1), tx + 400 + i * 90, ty));
    ctx.textAlign = 'left';
    ty += 22;
  }
  if (idea.trim()) {
    ctx.font = font(700, 13);
    ctx.fillStyle = '#92400e';
    wrap(ctx, `Ide kreatif kelompok: ${idea.trim()}`, tx, ty + 8, 580, 17);
  }
  ctx.font = font(500, 11);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('TerraLab 3D · Modul 4 · Ringkasan bukti proyek kelas (proyeksi model sederhana), bukan nilai.', 40, H - 14);
  const a = document.createElement('a');
  a.href = cv.toDataURL('image/png');
  a.download = `kartu-rencana-aksi-${s.sc.id}.png`;
  a.click();
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function printCard(s: Summary, idea: string) {
  const snap = snapshot();
  const rows = INDICATORS.filter((i) => i.key !== 'contamination' || s.sc.init.contamination > 0)
    .map((ind) => `<tr><td>${ind.label}</td>${[s.before, s.mid, s.after].map((p) => `<td>${fmtInd(p.state, ind.key)}</td>`).join('')}</tr>`)
    .join('');
  const groups = s.groups
    .map(
      (g) =>
        `<div class="grp"><h3 style="color:${CATEGORY_COLOR[g.cat]}">${CATEGORY_LABEL[g.cat]}</h3>${
          g.items.length ? g.items.map((it) => `<p><b>${esc(it.label)}</b><br/><span>${esc(it.reason)}</span></p>`).join('') : '<p class="muted">(belum ada)</p>'
        }</div>`,
    )
    .join('');
  const bars = SCORE_META.map((m) => {
    const b = s.before.derived.scores[m.key];
    const a = s.after.derived.scores[m.key];
    return `<div class="bar"><div class="bl"><b>${m.label}</b> <span class="muted">${m.sub}</span><b style="float:right;color:${m.color}">${b} → ${a}</b></div><div class="track"><div style="width:${b}%;background:${m.color}55"></div><div class="aft" style="width:${a}%;background:${m.color}"></div></div></div>`;
  }).join('');
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Kartu Rencana Aksi — ${esc(s.sc.short)}</title>
<style>
body{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#0f172a;margin:24px}
h1{font-size:22px;margin:0}h2{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;margin:18px 0 8px}
h3{margin:0 0 6px;font-size:15px}.muted{color:#64748b}.row{display:flex;gap:18px;align-items:flex-start}
img.snap{width:100%;border-radius:10px;border:1px solid #e2e8f0}.grp{flex:1}.grp p{margin:0 0 8px;font-size:13px}.grp span{color:#475569}
.bar{margin-bottom:10px;font-size:13px}.track{position:relative;height:12px;background:#e2e8f0;border-radius:6px;overflow:hidden;margin-top:4px}
.track div{position:absolute;left:0;top:0;height:12px}.track .aft{top:3px;height:6px;border-radius:3px}
table{border-collapse:collapse;font-size:13px;width:100%}td,th{border-bottom:1px solid #e2e8f0;padding:4px 6px;text-align:right}td:first-child,th:first-child{text-align:left}
.note{font-size:12px;margin:2px 0}.foot{margin-top:18px;font-size:11px;color:#94a3b8}@media print{body{margin:10mm}}
</style></head><body>
<h1>Kartu Rencana Aksi Konservasi Tanah</h1><div class="muted">${esc(s.sc.label)} — ${esc(s.sc.place)}</div>
<div class="row" style="margin-top:12px"><div style="flex:1.4">${snap ? `<img class="snap" src="${snap}"/>` : ''}
<h2>Masalah awal (diagnosis)</h2><div>${s.problems.map((p) => `<span class="note">• ${esc(p.text)}</span>`).join('<br/>')}</div></div>
<div style="flex:1"><h2>Rapor keseimbangan (Bulan 0 → 12)</h2>${bars}<div class="row">${radarSvg(s, 220)}<div><div class="muted" style="font-size:12px">Tren skor</div>${trendSvg(s, 230, 120)}</div></div></div></div>
<h2>Intervensi & alasan</h2><div class="row">${groups}</div>
<div class="row"><div style="flex:1"><h2>Indikator (sebelum → sesudah)</h2><table><tr><th>Indikator</th><th>Bulan 0</th><th>Bulan 3</th><th>Bulan 12</th></tr>${rows}
<tr><td>Cacing tanah (ekor/m²)</td>${[s.before, s.mid, s.after].map((p) => `<td>${p.derived.worms}</td>`).join('')}</tr>
${s.sc.slope >= 8 ? `<tr><td>Erosi (t/ha/th)</td>${[s.before, s.mid, s.after].map((p) => `<td>${fmt(p.derived.soilLoss, 1)}</td>`).join('')}</tr>` : ''}</table></div>
<div style="flex:1"><h2>Catatan analisis</h2>${s.notes.map((n) => `<p class="note">• ${esc(n.text)}</p>`).join('') || '<p class="muted note">—</p>'}
${idea.trim() ? `<h2>Ide kreatif kelompok</h2><p class="note">${esc(idea.trim())}</p>` : ''}</div></div>
<div class="foot">TerraLab 3D · Modul 4 · Ringkasan bukti untuk proyek lingkungan kelas (proyeksi model sederhana), bukan nilai.</div>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) {
    alert('Jendela cetak diblokir browser. Izinkan pop-up untuk mencetak / menyimpan PDF.');
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function exportCardCsv(s: Summary, idea: string) {
  const rows: Array<Array<string | number>> = [];
  rows.push(['Skenario', s.sc.label, '', '']);
  INDICATORS.forEach((ind) => rows.push([ind.label + (ind.unit ? ` (${ind.unit})` : ''), ...[s.before, s.mid, s.after].map((p) => Number(p.state[ind.key].toFixed(ind.digits)))]));
  rows.push(['Cacing tanah (ekor/m²)', ...[s.before, s.mid, s.after].map((p) => p.derived.worms)]);
  rows.push(['Erosi (t/ha/th)', ...[s.before, s.mid, s.after].map((p) => Number(p.derived.soilLoss.toFixed(1)))]);
  SCORE_META.forEach((m) => rows.push([m.label, ...[s.before, s.mid, s.after].map((p) => p.derived.scores[m.key])]));
  rows.push(['', '', '', '']);
  rows.push(['Intervensi', 'Kategori', 'Alasan', '']);
  s.groups.forEach((g) => g.items.forEach((it) => rows.push([it.label, CATEGORY_LABEL[g.cat], it.reason, ''])));
  if (idea.trim()) rows.push(['Ide kreatif kelompok', idea.trim(), '', '']);
  downloadCsv(`rencana-aksi-${s.sc.id}.csv`, ['Indikator', 'Bulan 0', 'Bulan 3', 'Bulan 12'], rows);
}

/* ------------------------------------------------------------- modal ---- */

export const ActionCard: React.FC = () => {
  const scenario = useKonservasi((s) => s.scenario);
  const plan = usePlan();
  const s = useMemo(() => buildSummary(scenario, plan), [scenario, plan]);
  const [idea, setIdea] = useState('');
  const [saved, setSaved] = useState(false);
  const close = () => setKonservasi({ cardOpen: false });
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[2px]" onClick={close}>
      <div className="lab-scroll max-h-[calc(100vh-2rem)] w-[min(920px,100%)] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Kartu Rencana Aksi & Ringkasan Analisis</p>
            <h2 className="text-lg font-bold text-slate-900">{s.sc.label}</h2>
            <p className="text-xs text-slate-500">{s.sc.place} · proyeksi Bulan 0 → 3 → 12</p>
          </div>
          <button type="button" onClick={close} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" title="Tutup">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
          <section>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Rapor keseimbangan</h3>
            <div className="space-y-2.5">
              {SCORE_META.map((m) => {
                const b = s.before.derived.scores[m.key];
                const a = s.after.derived.scores[m.key];
                return (
                  <div key={m.key}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span>
                        <b className="text-slate-900">{m.label}</b> <span className="text-slate-500">{m.sub}</span>
                      </span>
                      <b className="tabular-nums" style={{ color: m.color }}>
                        {b} → {a}
                      </b>
                    </div>
                    <div className="relative mt-1 h-3 overflow-hidden rounded-full bg-slate-100">
                      <div className="absolute inset-y-0 left-0" style={{ width: `${b}%`, background: `${m.color}44` }} />
                      <div className="absolute left-0 top-[3px] h-1.5 rounded-full transition-all" style={{ width: `${a}%`, background: m.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-start gap-2">
              <div dangerouslySetInnerHTML={{ __html: radarSvg(s, 220) }} />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-slate-500">Tren skor 12 bulan</p>
                <div dangerouslySetInnerHTML={{ __html: trendSvg(s, 200, 120) }} />
                <p className="mt-1 text-[10px] leading-snug text-slate-500">Radar: abu-abu putus-putus = Bulan 0, hijau = Bulan 12. Garis: coklat Fisik, biru Kimia, hijau Biologis.</p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Intervensi & alasannya</h3>
            {s.tools.length === 0 && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900">Belum ada intervensi. Pilih alat di Kotak Peralatan Solusi lalu tempatkan di lahan.</p>}
            <div className="space-y-2">
              {s.groups
                .filter((g) => g.items.length)
                .map((g) => (
                  <div key={g.cat}>
                    <p className="text-xs font-bold" style={{ color: CATEGORY_COLOR[g.cat] }}>
                      {CATEGORY_LABEL[g.cat]}
                    </p>
                    {g.items.map((it) => (
                      <p key={it.id} className="mt-0.5 text-xs text-slate-700">
                        <b>{it.label}</b> — {it.reason}
                      </p>
                    ))}
                  </div>
                ))}
            </div>
            <h3 className="mb-1 mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Masalah awal</h3>
            <div className="flex flex-wrap gap-1">
              {s.problems.map((p) => (
                <span key={p.text} className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                  {p.text}
                </span>
              ))}
            </div>
            {s.sc.slope >= 8 && (
              <p className="mt-2 text-xs text-slate-600">
                Tanah hilang selama 12 bulan: <b>{fmt(s.loss, 1)} t/ha</b> (± {fmt(lossToMm(s.loss), 1)} mm topsoil){s.tools.length ? <> — tanpa pelindung permukaan ± {fmt(s.lossNone, 0)} t/ha</> : null}.
              </p>
            )}
          </section>
        </div>

        <section className="mt-4 grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Sebelum → sesudah</h3>
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="text-slate-500">
                  <th className="py-1 text-left font-semibold">Indikator</th>
                  <th className="text-right font-semibold">Bulan 0 ({MONTH_NAMES[0]})</th>
                  <th className="text-right font-semibold">Bulan 3</th>
                  <th className="text-right font-semibold">Bulan 12</th>
                </tr>
              </thead>
              <tbody>
                {INDICATORS.filter((i) => i.key !== 'contamination' || s.sc.init.contamination > 0).map((ind) => (
                  <tr key={ind.key} className="border-t border-slate-100">
                    <td className="py-1 text-slate-700">{ind.label}</td>
                    {[s.before, s.mid, s.after].map((p, i) => (
                      <td key={i} className={`text-right ${i === 2 ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
                        {fmtInd(p.state, ind.key)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-slate-100">
                  <td className="py-1 text-slate-700">Cacing tanah (ekor/m²)</td>
                  {[s.before, s.mid, s.after].map((p, i) => (
                    <td key={i} className={`text-right ${i === 2 ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
                      {p.derived.worms}
                    </td>
                  ))}
                </tr>
                {s.sc.slope >= 8 && (
                  <tr className="border-t border-slate-100">
                    <td className="py-1 text-slate-700">Erosi (t/ha/th)</td>
                    {[s.before, s.mid, s.after].map((p, i) => (
                      <td key={i} className={`text-right ${i === 2 ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
                        {fmt(p.derived.soilLoss, 1)}
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Catatan analisis</h3>
            <ul className="space-y-1 text-xs text-slate-700">
              {s.notes.map((n) => (
                <li key={n.text} className={n.tone === 'bad' ? 'text-red-700' : n.tone === 'warn' ? 'text-amber-800' : n.tone === 'good' ? 'text-green-800' : ''}>
                  • {n.text}
                </li>
              ))}
            </ul>
            <label className="mt-3 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ide kreatif kelompok (opsional)
              <textarea
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                rows={3}
                placeholder="mis. jadwal piket mengisi biopori dengan sampah daun kantin…"
                className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-xs font-normal normal-case tracking-normal text-slate-800 outline-none focus:border-sky-400"
              />
            </label>
          </div>
        </section>

        <footer className="sticky -bottom-5 -mx-5 -mb-5 mt-4 flex flex-wrap items-center gap-2 rounded-b-3xl border-t border-slate-100 bg-white/95 px-5 pb-4 pt-3 backdrop-blur">
          <button type="button" onClick={() => void exportCardPng(s, idea)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            <ImageIcon className="h-4 w-4" /> Unduh PNG
          </button>
          <button type="button" onClick={() => printCard(s, idea)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200">
            <Printer className="h-4 w-4" /> Cetak / PDF
          </button>
          <button type="button" onClick={() => exportCardCsv(s, idea)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200">
            <FileDown className="h-4 w-4" /> Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => {
              logPlan();
              setSaved(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
          >
            <ClipboardPlus className="h-4 w-4" /> {saved ? 'Tercatat ✓' : 'Catat ke Tabel Data'}
          </button>
          <span className="ml-auto text-[10px] text-slate-400">Ringkasan bukti proyek kelas (proyeksi model), bukan nilai.</span>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
