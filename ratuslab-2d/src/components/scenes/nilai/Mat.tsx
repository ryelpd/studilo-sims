import React from 'react';
import { PLACE, type PlaceId } from '../../../math/bilangan';
import { CAP } from '../../../math/nilai';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK } from '../../kit/cards';
import { unitLine, type NilaiMode } from '../../../store/nilaiStore';
import { AREA_H, AREA_Y, BAR_Y, MAT_Y0, MAT_Y1, type Geom } from './layout';
import { BreakBadge, Item, RoundBtn } from './parts';

/* One place-value mat: a white paper slip taped to the oak table with a
   handwritten header in the place colour, a tinted tray where the items lie,
   a break badge on the last bundle and a − count + bar. The Ratusan mat is
   the special column: it stays a quiet dashed frame until 100 is made. */

export const PLACE_TAPE: Record<PlaceId, string> = { ratusan: TAPES.ungu, puluhan: TAPES.hijau, satuan: TAPES.oranye };
const TILT: Record<PlaceId, number> = { ratusan: -0.5, puluhan: -0.25, satuan: 0.4 };
const SEED: Record<PlaceId, number> = { ratusan: 7, puluhan: 11, satuan: 17 };

export interface MatProps {
  g: Geom;
  place: PlaceId;
  /** items drawn (the dragged one excluded) */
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
  /** the number on the table is 100 (the Ratusan column is in use) */
  hundred: boolean;
  onTap: () => void;
  onAdd: () => void;
  onRemove: () => void;
  onPecah: () => void;
  onItemDown: (i: number, e: React.PointerEvent) => void;
  /** drawn between the tray and the items (e.g. the 100 glow) */
  under?: React.ReactNode;
}

export const Mat: React.FC<MatProps> = ({ g, place, count, total, hideFrom, focus, mode, busy, colorCode, wiggleKey, ready, canAdd, hundred, onTap, onAdd, onRemove, onPecah, onItemDown, under }) => {
  const c = g.col[place];
  const P = PLACE[place];
  const color = colorCode ? P.color : INK;
  const hl = colorCode ? P.color : '#f1d678';
  const a = g.area(place);
  const pos = g.slots(place, count);
  const u = g.unitOf(place);
  const f = g.foot(place);
  const shown = hideFrom === null ? count : Math.min(count, hideFrom);
  const breakable = place !== 'satuan';
  const special = place === 'ratusan';
  const quiet = special && total === 0 && !hundred;
  const cursor = mode === 'tambah' ? 'grab' : mode === 'pecah' ? (breakable ? 'pointer' : 'not-allowed') : 'pointer';
  const tray = { x: a.x - 8, y: a.y - 12, w: a.w + 16, h: AREA_H + 22 };
  const dim = focus === 'dim';
  const last = shown - 1;

  return (
    <g key={wiggleKey} className={wiggleKey ? 'nl-wiggle' : undefined} data-nl-mat={place}>
      <PaperSlip x={c.x} y={MAT_Y0} w={c.w} h={MAT_Y1 - MAT_Y0} tape={colorCode ? PLACE_TAPE[place] : TAPES.kuning} tilt={TILT[place]} seed={SEED[place]} fill={quiet ? '#fbfaf8' : '#ffffff'}>
        {/* header */}
        <HandTitle x={c.x + 22} y={MAT_Y0 + 48} text={P.label} color={hl} size={special ? 31 : 36} />
        {(() => {
          const tw = P.value >= 100 ? 62 : P.value >= 10 ? 50 : 38;
          const tx = c.x + c.w - 18 - tw;
          return (
            <g pointerEvents="none">
              <rect x={tx} y={MAT_Y0 + 30} width={tw} height={38} rx={10} fill={colorCode ? P.tint : '#efeeec'} stroke={color} strokeOpacity={0.5} strokeWidth={1.5} />
              <text x={tx + tw / 2} y={MAT_Y0 + 50} textAnchor="middle" dominantBaseline="middle" fontSize={23} fontWeight={800} fill={color} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {P.value}
              </text>
            </g>
          );
        })()}
        <Pencil x={c.x + 24} y={MAT_Y0 + 88} size={special ? 21 : 24} color="#6b6862">
          {special ? 'kolom khusus 100' : unitLine(place, g.benda)}
        </Pencil>

        {/* tray (tap = tool action) */}
        <rect
          x={tray.x}
          y={tray.y}
          width={tray.w}
          height={tray.h}
          rx={16}
          fill={colorCode ? P.tint : '#f3f1ee'}
          fillOpacity={focus === 'on' ? 0.9 : quiet ? 0.25 : 0.5}
          stroke={focus === 'on' || ready ? P.color : color}
          strokeOpacity={focus === 'on' || ready ? 0.95 : 0.24}
          strokeWidth={focus === 'on' ? 5 : ready ? 4 : 2}
          strokeDasharray={focus === 'on' || ready ? undefined : '8 7'}
          className={ready ? 'nl-ring' : undefined}
          style={{ cursor: mode === 'tambah' ? (canAdd ? 'copy' : 'not-allowed') : 'pointer' }}
          onClick={onTap}
          data-nl-tray={place}
        />

        {under}

        {count === 0 && (
          <g pointerEvents="none" opacity={dim ? 0.5 : 1}>
            {special ? (
              <>
                <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 - 44} size={25} anchor="middle" color="#8b7fb0">
                  terisi kalau
                </Pencil>
                <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 - 10} size={25} anchor="middle" color="#8b7fb0">
                  10 puluhan
                </Pencil>
                <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 + 24} size={25} anchor="middle" color="#8b7fb0">
                  digabung
                </Pencil>
                <text x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 + 84} textAnchor="middle" dominantBaseline="middle" fontSize={46} fontWeight={800} fill={color} opacity={0.22}>
                  100
                </text>
              </>
            ) : (
              <>
                <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 - 18} size={30} anchor="middle" color="#a3a09a">
                  kosong
                </Pencil>
                <Pencil x={c.x + c.w / 2} y={AREA_Y + AREA_H / 2 + 20} size={23} anchor="middle" color="#a3a09a">
                  {mode === 'tambah' ? 'ketuk untuk menambah' : 'belum ada benda'}
                </Pencil>
              </>
            )}
          </g>
        )}

        {/* items */}
        <g opacity={dim ? 0.32 : 1} style={{ transition: 'opacity 250ms' }}>
          {Array.from({ length: shown }, (_, i) => (
            <g key={i} className="nl-block" style={{ transform: `translate(${pos[i][0]}px, ${pos[i][1]}px)` }}>
              <Item benda={g.benda} kind={place} x={0} y={0} u={u} seed={i * 3 + SEED[place]} />
              <rect x={-4} y={-4} width={f.w + 8} height={f.h + 8} fill="transparent" style={{ cursor }} onPointerDown={(e) => onItemDown(i, e)} data-nl-item={`${place}-${i}`} />
            </g>
          ))}
        </g>

        {breakable && last >= 0 && !busy && !dim && (
          <g className="nl-block" style={{ transform: `translate(${Math.min(c.x + c.w - 32, pos[last][0] + f.w - 2)}px, ${Math.max(a.y + 14, pos[last][1] - 4)}px)` }}>
            <BreakBadge cx={0} cy={0} color={P.color} onClick={onPecah} label={place === 'ratusan' ? 'Buka 100 jadi 10 puluhan' : 'Pecah 1 puluhan jadi 10 satuan'} hammer={g.benda === 'blok'} />
          </g>
        )}
      </PaperSlip>

      {/* − count + */}
      <RoundBtn cx={c.x + 52} cy={BAR_Y} kind="minus" color={P.color} disabled={total === 0} onClick={onRemove} label={`Kurangi ${P.label}`} />
      <RoundBtn cx={c.x + c.w - 52} cy={BAR_Y} kind="plus" color={P.color} disabled={!canAdd || total >= CAP[place]} onClick={onAdd} label={`Tambah ${P.label}`} />
      <text x={c.x + c.w / 2} y={BAR_Y - 10} textAnchor="middle" dominantBaseline="middle" fontSize={42} fontWeight={800} fill={color} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none" opacity={quiet ? 0.45 : 1}>
        {total}
      </text>
      <Pencil x={c.x + c.w / 2} y={BAR_Y + 27} size={23} anchor="middle" color="#5b5854">
        = {total * P.value}
      </Pencil>
    </g>
  );
};
