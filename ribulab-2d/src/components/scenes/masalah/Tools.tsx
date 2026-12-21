import React from 'react';
import { PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { Block, blockSize, layoutBlocks } from '../../kit/blocks';
import { NumberLine } from '../../kit/NumberLine';
import { usePlaceColor } from '../../kit/cards';
import { PLACE, PLACES, decompose, lineWindow, type PlaceId } from '../../../math/bilangan';
import { autoWindow } from '../../../math/masalah';
import { setFocus, useMasalah, type MasalahState } from '../../../store/masalahStore';
import { ITEM_COLORS, dataItems, focusItem, type DataItem } from './data';
import { HAND, NumText, TOOLS, clip } from './common';

/* ============================================================================
 * Alat Bantu Terpadu (PRD Modul 4, langkah 2): Mini Blok Dienes, Tabel Nilai
 * Tempat and Mini Garis Bilangan as paper slips on the bottom of the table,
 * all showing the story's numbers. Tapping a table row picks the number the
 * blocks show.
 * ========================================================================== */

const GAP = 22;

export const Tools: React.FC = () => {
  const s = useMasalah((x) => x);
  const items = dataItems(s);
  const focus = focusItem(s);
  const on = s.tools;
  const count = (on.dienes ? 1 : 0) + (on.tabel ? 1 : 0) + (on.garis ? 1 : 0);
  const { x, y, w, h } = TOOLS;

  if (count === 0) {
    return (
      <g pointerEvents="none">
        <PaperSlip x={x + w / 2 - 330} y={y + h / 2 - 48} w={660} h={96} tape={TAPES.kuning} seed={9} tilt={-0.8} />
        <Pencil x={x + w / 2} y={y + h / 2 + 2} anchor="middle" size={28} weight={700}>
          Nyalakan Alat Bantu di Langkah 2 untuk menguji jawabanmu.
        </Pencil>
      </g>
    );
  }

  // widths: the number line takes what is left (it reads best wide)
  const wDienes = on.dienes ? (count === 1 ? 760 : count === 3 ? 400 : 560) : 0;
  const tabelCols = items.some((i) => i.value >= 1000) ? 4 : 3;
  const wTabel = on.tabel ? (count === 1 ? 760 : count === 3 ? (tabelCols === 4 ? 460 : 424) : tabelCols === 4 ? 540 : 500) : 0;
  const fixed = wDienes + wTabel + GAP * (count - 1);
  const wGaris = on.garis ? Math.min(count === 1 ? 1100 : 1000, w - fixed) : 0;
  const total = fixed + wGaris;
  let cx = x + (w - total) / 2;
  const place = (ww: number) => {
    const at = cx;
    cx += ww + GAP;
    return at;
  };
  const xd = on.dienes ? place(wDienes) : 0;
  const xt = on.tabel ? place(wTabel) : 0;
  const xg = on.garis ? place(wGaris) : 0;

  return (
    <g>
      {on.dienes && <DienesSlip x={xd} y={y} w={wDienes} h={h} item={focus} />}
      {on.tabel && <TabelSlip x={xt} y={y} w={wTabel} h={h} items={items} focusId={focus?.id ?? null} />}
      {on.garis && <GarisSlip x={xg} y={y} w={wGaris} h={h} items={items} s={s} focusId={focus?.id ?? null} />}
    </g>
  );
};

/* -------------------------------------------------------------- Dienes */

const DienesSlip: React.FC<{ x: number; y: number; w: number; h: number; item: DataItem | null }> = ({ x, y, w, h, item }) => {
  const color = usePlaceColor();
  const n = item?.value ?? 0;
  const d = decompose(n);
  const title = item ? `Blok Dienes: ${item.label}` : 'Blok Dienes';
  const top = y + 74;
  const areaH = h - 74 - 52;
  const cols: PlaceId[] = n >= 1000 ? ['ribuan'] : ['ratusan', 'puluhan', 'satuan'];
  const colW = (w - 40) / cols.length;
  // unit size: fit the tallest pile into the area
  const u = fitUnit(d, colW, areaH, n >= 1000);
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={h} kind="dots" tape={TAPES.biru} seed={21} />
      <text x={x + 24} y={y + 36} dominantBaseline="middle" fontSize={27} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        {clip(title, w - 130, 27, 0.47)}
      </text>
      {item && <NumText n={n} x={x + w - 24} y={y + 37} size={34} anchor="end" />}
      {cols.map((p, i) => {
        const count = d[p];
        const area = { x: x + 20 + i * colW, y: top, w: colW };
        const lay = layoutBlocks(p, count, area, u);
        const oy = (areaH - lay.h) / 2;
        return (
          <g key={p}>
            {lay.pos.map(([bx, by], k) => (
              <Block key={k} kind={p} x={bx} y={by + Math.max(0, oy)} u={u} />
            ))}
            {count === 0 && (
              <text x={area.x + colW / 2} y={top + areaH / 2} textAnchor="middle" dominantBaseline="middle" fontSize={22} fill="#a3a09a" style={{ fontFamily: HAND }}>
                (kosong)
              </text>
            )}
            <text x={area.x + colW / 2} y={y + h - 28} textAnchor="middle" dominantBaseline="middle" fontSize={23} fontWeight={800} fill={color(p)}>
              {count} {PLACE[p].label.toLowerCase()}
            </text>
          </g>
        );
      })}
    </g>
  );
};

function fitUnit(d: ReturnType<typeof decompose>, colW: number, areaH: number, thousand: boolean): number {
  for (let u = 13; u >= 6; u -= 0.5) {
    if (thousand) {
      if (blockSize('ribuan', u).h <= areaH) return u;
      continue;
    }
    const hr = layoutBlocks('ratusan', d.ratusan, { x: 0, y: 0, w: colW }, u).h;
    const hp = layoutBlocks('puluhan', d.puluhan, { x: 0, y: 0, w: colW }, u).h;
    const hs = layoutBlocks('satuan', d.satuan, { x: 0, y: 0, w: colW }, u).h;
    if (Math.max(hr, hp, hs) <= areaH && blockSize('ratusan', u).w <= colW - 10) return u;
  }
  return 6;
}

/* --------------------------------------------------------------- Tabel */

const TabelSlip: React.FC<{ x: number; y: number; w: number; h: number; items: DataItem[]; focusId: string | null }> = ({ x, y, w, h, items, focusId }) => {
  const color = usePlaceColor();
  const thousand = items.some((i) => i.value >= 1000);
  const places = thousand ? PLACES : PLACES.slice(1);
  const labelW = w - 40 - places.length * (thousand ? 72 : 80);
  const cellW = (w - 40 - labelW) / places.length;
  const top = y + 64;
  const rows = Math.max(1, items.length);
  const rowH = Math.min(62, (h - 110 - 44) / rows);
  const x0 = x + 20;
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={h} kind="grid" tape={TAPES.hijau} seed={23} />
      <text x={x + 24} y={y + 36} dominantBaseline="middle" fontSize={27} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        Tabel Nilai Tempat
      </text>
      {/* header */}
      {places.map((p, i) => (
        <g key={p.id}>
          <rect x={x0 + labelW + i * cellW + 3} y={top} width={cellW - 6} height={40} rx={6} fill={color(p.id) === '#222120' ? '#efeeec' : p.tint} />
          <text x={x0 + labelW + i * cellW + cellW / 2} y={top + 21} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={800} fill={color(p.id)}>
            {p.label}
          </text>
        </g>
      ))}
      {items.length === 0 && (
        <text x={x + w / 2} y={top + 90} textAnchor="middle" fontSize={24} fill="#78756f" style={{ fontFamily: HAND }}>
          Belum ada bilangan.
        </text>
      )}
      {items.map((it, r) => {
        const ry = top + 46 + r * rowH;
        const d = decompose(it.value);
        const sel = it.id === focusId;
        return (
          <g key={it.id} onClick={() => setFocus(it.id)} style={{ cursor: 'pointer' }}>
            <rect x={x0 - 6} y={ry + 2} width={w - 28} height={rowH - 4} rx={7} fill={sel ? '#ede9fe' : 'transparent'} stroke={sel ? '#7c3aed' : 'none'} strokeOpacity={0.5} strokeWidth={2} />
            <circle cx={x0 + 10} cy={ry + rowH / 2} r={7} fill={ITEM_COLORS[r % ITEM_COLORS.length]} />
            <text x={x0 + 26} y={ry + rowH / 2} dominantBaseline="middle" fontSize={Math.min(24, rowH * 0.42)} fontWeight={700} fill="#31302d" style={{ fontFamily: HAND }}>
              {clip(it.label, labelW - 34, Math.min(24, rowH * 0.42), 0.46)}
            </text>
            {places.map((p, i) => {
              const dg = d[p.id];
              const lead = it.value < p.value && !(p.id === 'satuan');
              return (
                <text key={p.id} x={x0 + labelW + i * cellW + cellW / 2} y={ry + rowH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(38, rowH * 0.66)} fontWeight={800} fill={color(p.id)} opacity={lead ? 0.25 : 1} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {dg}
                </text>
              );
            })}
            {r < items.length - 1 && <line x1={x0} y1={ry + rowH} x2={x + w - 20} y2={ry + rowH} stroke="#466ea0" strokeOpacity={0.2} />}
          </g>
        );
      })}
      <text x={x + w / 2} y={y + h - 22} textAnchor="middle" dominantBaseline="middle" fontSize={19} fill="#78756f">
        Ketuk satu baris untuk melihat bloknya.
      </text>
    </g>
  );
};

/* --------------------------------------------------------------- Garis */

const GarisSlip: React.FC<{ x: number; y: number; w: number; h: number; items: DataItem[]; s: MasalahState; focusId: string | null }> = ({ x, y, w, h, items, s, focusId }) => {
  const vals = items.map((i) => i.value);
  const focus = items.find((i) => i.id === focusId) ?? items[0];
  const queue = s.scenario === 'antrean' && s.antMode === 'antrean';
  let win = s.lineZoom !== 'auto' ? lineWindow(s.lineZoom, focus?.value ?? 0) : queue ? lineWindow(1, s.qNow) : autoWindow(vals);
  // a narrow slip cannot hold 21 one-by-one labels: show ten steps around the number instead
  if (win.step === 1 && w < 900) {
    const c = queue && s.lineZoom === 'auto' ? s.qNow : (focus?.value ?? win.from + 10);
    const from = Math.max(0, Math.min(990, c - 5));
    win = { step: 1, from, to: from + 10 };
  }
  // sorted by value so the shared line alternates label heights between neighbours
  const pins = items.map((it, i) => ({ v: it.value, color: ITEM_COLORS[i % ITEM_COLORS.length], id: it.id })).sort((a, b) => a.v - b.v);
  const scale = win.step === 100 ? 'loncat 100' : win.step === 10 ? 'loncat 10' : 'loncat 1';
  return (
    <g>
      <NumberLine x={x} y={y} w={w} win={win} pins={pins} height={h} tape={TAPES.oranye} />
      <text x={x + 24} y={y + 36} dominantBaseline="middle" fontSize={27} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        Garis Bilangan
      </text>
      <text x={x + w - 24} y={y + 37} textAnchor="end" dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#78756f">
        {scale}
      </text>
      {/* legend */}
      <g>
        {items.slice(0, 6).map((it, i) => {
          const per = (w - 40) / Math.min(6, Math.max(1, items.length));
          const lx = x + 20 + i * per;
          return (
            <g key={it.id}>
              <circle cx={lx + 10} cy={y + h - 30} r={7} fill={ITEM_COLORS[i % ITEM_COLORS.length]} />
              <text x={lx + 24} y={y + h - 29} dominantBaseline="middle" fontSize={19} fontWeight={700} fill="#45433f">
                {clip(it.label, per - 34, 19, 0.52)}
              </text>
            </g>
          );
        })}
      </g>
    </g>
  );
};
