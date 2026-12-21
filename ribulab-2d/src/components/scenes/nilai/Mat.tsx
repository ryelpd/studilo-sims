import React from 'react';
import { PLACE, formatNumber, type PlaceId } from '../../../math/bilangan';
import { UNIT_WORD } from '../../../math/nilai';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK } from '../../kit/cards';
import type { NilaiMode } from '../../../store/nilaiStore';
import { AREA_H, AREA_Y, BAR_Y, COL, MAT_Y0, MAT_Y1, areaOf, layoutColumn, size } from './layout';
import { BlockSprite, HammerBadge, RoundBtn } from './parts';

/* One place-value mat: a white paper slip taped to the oak table with a
   handwritten header in the place colour, a tinted tray where the blocks
   lie, a hammer badge on the front block and a − count + bar. */

export const PLACE_TAPE: Record<PlaceId, string> = { ribuan: TAPES.ungu, ratusan: TAPES.biru, puluhan: TAPES.hijau, satuan: TAPES.oranye };
const TILT: Record<PlaceId, number> = { ribuan: -0.5, ratusan: 0.35, puluhan: -0.3, satuan: 0.45 };
const SEED: Record<PlaceId, number> = { ribuan: 3, ratusan: 7, puluhan: 11, satuan: 17 };

/**
 * Paint order of a column's blocks. Rods in 4+ rows overlap; painting the
 * nearer (lower) rows first keeps the dark front edge of every rod visible,
 * so overlapped rows never melt into one long rod.
 */
function drawOrder(p: PlaceId, n: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  if (p !== 'puluhan' || n <= 30) return idx;
  return idx.sort((a, b) => Math.floor(b / 10) - Math.floor(a / 10) || a - b);
}

export interface MatProps {
  place: PlaceId;
  /** blocks drawn (the dragged one excluded) */
  count: number;
  /** real count (for the bar) */
  total: number;
  /** indices ≥ hideFrom are still flying in */
  hideFrom: number | null;
  focus: 'on' | 'dim' | null;
  mode: NilaiMode;
  busy: boolean;
  colorCode: boolean;
  wiggleKey: number;
  /** highlighted as a Gabung target in Gabung mode */
  ready: boolean;
  canAdd: boolean;
  onTap: () => void;
  onAdd: () => void;
  onRemove: () => void;
  onPecah: () => void;
  onBlockDown: (i: number, e: React.PointerEvent) => void;
  /** drawn between the tray and the blocks (e.g. the 1.000 glow) */
  under?: React.ReactNode;
}

export const Mat: React.FC<MatProps> = ({ place, count, total, hideFrom, focus, mode, busy, colorCode, wiggleKey, ready, canAdd, onTap, onAdd, onRemove, onPecah, onBlockDown, under }) => {
  const c = COL[place];
  const P = PLACE[place];
  const color = colorCode ? P.color : INK;
  const hl = colorCode ? P.color : '#f1d678';
  const a = areaOf(place);
  const pos = layoutColumn(place, count);
  const { w: bw, h: bh } = size(place);
  const shown = hideFrom === null ? count : Math.min(count, hideFrom);
  const breakable = place !== 'satuan';
  const cursor = mode === 'tambah' ? 'grab' : mode === 'pecah' ? (breakable ? 'pointer' : 'not-allowed') : 'pointer';
  const tray = { x: a.x - 8, y: a.y - 12, w: a.w + 16, h: AREA_H + 20 };
  const dim = focus === 'dim';
  const front = shown - 1;

  return (
    <g key={wiggleKey} className={wiggleKey ? 'nl-wiggle' : undefined} data-nl-mat={place}>
      <PaperSlip x={c.x} y={MAT_Y0} w={c.w} h={MAT_Y1 - MAT_Y0} tape={colorCode ? PLACE_TAPE[place] : TAPES.kuning} tilt={TILT[place]} seed={SEED[place]} />

      {/* header */}
      <HandTitle x={c.x + 22} y={MAT_Y0 + 46} text={P.label} color={hl} size={33} />
      {(() => {
        const tw = P.value >= 1000 ? 66 : P.value >= 100 ? 54 : P.value >= 10 ? 44 : 34;
        const tx = c.x + c.w - 16 - tw;
        return (
          <g pointerEvents="none">
            <rect x={tx} y={MAT_Y0 + 29} width={tw} height={34} rx={9} fill={colorCode ? P.tint : '#efeeec'} stroke={color} strokeOpacity={0.5} strokeWidth={1.5} />
            <text x={tx + tw / 2} y={MAT_Y0 + 47} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={800} fill={color} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatNumber(P.value)}
            </text>
          </g>
        );
      })()}
      <Pencil x={c.x + 24} y={MAT_Y0 + 80} size={20} color="#78756f">
        1 {UNIT_WORD[place]} = {formatNumber(P.value)}
      </Pencil>

      {/* tray (tap = tool action) */}
      <rect
        x={tray.x}
        y={tray.y}
        width={tray.w}
        height={tray.h}
        rx={16}
        fill={colorCode ? P.tint : '#f3f1ee'}
        fillOpacity={focus === 'on' ? 0.9 : 0.5}
        stroke={focus === 'on' || ready ? P.color : color}
        strokeOpacity={focus === 'on' || ready ? 0.95 : 0.22}
        strokeWidth={focus === 'on' ? 5 : ready ? 4 : 2}
        strokeDasharray={focus === 'on' || ready ? undefined : '8 7'}
        className={ready ? 'nl-ring' : undefined}
        style={{ cursor: mode === 'tambah' ? (canAdd ? 'copy' : 'not-allowed') : 'pointer' }}
        onClick={onTap}
        data-nl-tray={place}
      />
      {ready && <rect x={tray.x} y={tray.y} width={tray.w} height={tray.h} rx={16} fill="none" stroke={P.color} strokeWidth={2} strokeOpacity={0.5} pointerEvents="none" />}

      {under}

      {count === 0 && (
        <g pointerEvents="none" opacity={dim ? 0.5 : 1}>
          <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 - 18} size={26} anchor="middle" color="#a3a09a">
            kosong
          </Pencil>
          <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 + 16} size={19} anchor="middle" color="#a3a09a">
            {mode === 'tambah' ? 'ketuk untuk menambah' : 'belum ada blok'}
          </Pencil>
        </g>
      )}

      {/* blocks */}
      <g opacity={dim ? 0.32 : 1} style={{ transition: 'opacity 250ms' }}>
        {drawOrder(place, shown).map((i) => (
          <g key={i} className="nl-block" style={{ transform: `translate(${pos[i][0]}px, ${pos[i][1]}px)` }}>
            <BlockSprite kind={place} x={0} y={0} />
            <rect x={0} y={0} width={bw} height={bh} fill="transparent" style={{ cursor }} onPointerDown={(e) => onBlockDown(i, e)} data-nl-block={`${place}-${i}`} />
          </g>
        ))}
      </g>

      {breakable && front >= 0 && !busy && !dim && (
        <g style={{ transform: `translate(${pos[front][0] + (place === 'puluhan' ? (front % 10 === 9 ? -18 : bw + 18) : bw - 16)}px, ${pos[front][1] + (place === 'puluhan' ? 34 : 16)}px)` }} className="nl-block">
          <HammerBadge cx={0} cy={0} color={P.color} onClick={onPecah} label={`Pecah 1 ${P.label.toLowerCase()}`} />
        </g>
      )}

      {/* − count + */}
      <RoundBtn cx={c.x + 50} cy={BAR_Y} kind="minus" color={P.color} disabled={total === 0} onClick={onRemove} label={`Kurangi ${P.label}`} />
      <RoundBtn cx={c.x + c.w - 50} cy={BAR_Y} kind="plus" color={P.color} disabled={!canAdd} onClick={onAdd} label={`Tambah ${P.label}`} />
      <text x={c.x + c.w / 2} y={BAR_Y - 9} textAnchor="middle" dominantBaseline="middle" fontSize={38} fontWeight={800} fill={color} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none">
        {total}
      </text>
      <Pencil x={c.x + c.w / 2} y={BAR_Y + 25} size={20} anchor="middle" color="#5b5854">
        = {formatNumber(total * P.value)}
      </Pencil>
    </g>
  );
};
