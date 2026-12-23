import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, ACC_TINT, FAINT, H, INK, PAD, W } from '../kit/token';
import { Judul, Lembar, Selotip, Teks } from '../kit/lembar';
import { GarisAwal } from '../kit/garis';
import { Barang, ukuranBenda } from '../kit/barang';
import { useAmbil, useFlights } from '../kit/gerak';
import { arahStore, ketukUrut, pindahKe, setArah, ujung, urutkan } from '../../store/labStore';
import { BENDA, type BendaId } from '../../math/ukur';
import { ARAH_TABS } from './BandingScene';

/* Modul 2 · a shelf where every object already starts at the Garis Awal; the stair line shows whether the order is regular. */

const WORLD = { w: W, h: H };
const M = { u: 108, x0: 330, mid: 566 };
const T = { u: 62, y0: 846 };
/** A step that goes the other way: amber and dashed, never a red cross. */
const BALIK = '#c98500';

const Rak: React.FC = () => {
  const { items, dir, pilih, tangga } = urutkan.use((s) => s);
  const arah = arahStore.use((s) => s.arah);
  const tegak = arah === 'tegak';
  const k = items.length;
  const u = tegak ? T.u : M.u;
  const gap = tegak ? Math.min(300, (W - 2 * PAD) / k) : Math.min(150, 620 / k);
  const slot = (i: number) => (tegak ? W / 2 : M.mid) + (i - (k - 1) / 2) * gap;
  const { drag, props } = useAmbil(
    (id) => ketukUrut(id as BendaId),
    (id, x, y) => pindahKe(id as BendaId, Math.max(0, Math.min(k - 1, Math.round(((tegak ? x : y) - slot(0)) / gap)))),
  );
  const pose = (i: number) => (tegak ? { x: slot(i), y: T.y0, s: 1 } : { x: M.x0, y: slot(i), s: 1 });
  const live = drag ? (tegak ? { id: drag.id, x: drag.x, y: T.y0 } : { id: drag.id, x: M.x0, y: drag.y }) : null;
  const shown = useFlights(Object.fromEntries(items.map((id, i) => [id, pose(i)])), live, 0.45, 0, 0);
  const [p, q] = ujung(dir, arah);
  const end = (i: number) => (tegak ? T.y0 : M.x0) + (tegak ? -1 : 1) * BENDA[items[i]].len * u;
  const line = (i: number) => (tegak ? `M ${slot(i) - gap / 2} ${end(i)} H ${slot(i) + gap / 2}` : `M ${end(i)} ${slot(i) - gap / 2} V ${slot(i) + gap / 2}`);
  const riser = (i: number) => (tegak ? `M ${slot(i) - gap / 2} ${end(i - 1)} V ${end(i)}` : `M ${end(i - 1)} ${slot(i) - gap / 2} H ${end(i)}`);
  const isi = (id: BendaId) => (
    <>
      <Barang id={id} x={shown[id].x} y={shown[id].y} u={u} arah={arah} />
      <Teks x={tegak ? shown[id].x : PAD + 26} y={tegak ? T.y0 + 66 : shown[id].y} anchor={tegak ? 'middle' : 'start'} size={26} weight={700} color={pilih === id || drag?.id === id ? ACC : INK}>
        {BENDA[id].name}
      </Teks>
    </>
  );

  return (
    <>
      <Judul x={PAD} y={160} text={`Urutkan dari ${p} ke ${q}`} />
      {items.map((id, i) =>
        tegak ? (
          <rect key={i} x={slot(i) - gap / 2 + 6} y={236} width={gap - 12} height={T.y0 - 236} rx={16} fill={pilih === id ? ACC_TINT : FAINT} />
        ) : (
          <rect key={i} x={PAD} y={slot(i) - gap / 2 + 5} width={W - 2 * PAD} height={gap - 10} rx={16} fill={pilih === id ? ACC_TINT : FAINT} />
        ),
      )}
      {tegak ? <GarisAwal x0={PAD} y0={T.y0} x1={W - PAD} y1={T.y0} /> : <GarisAwal x0={M.x0} y0={slot(0) - gap / 2} x1={M.x0} y1={slot(k - 1) + gap / 2} />}
      {items.map((id) => {
        const s = shown[id];
        const { w } = ukuranBenda(id, u);
        return (
          <g key={id} {...props(id)} role="button" aria-label={`Pindahkan ${BENDA[id].name}`}>
            {tegak ? <rect x={s.x - gap / 2 + 6} y={T.y0 - Math.max(w, 120)} width={gap - 12} height={Math.max(w, 120) + 80} fill="transparent" /> : <rect x={PAD} y={s.y - gap / 2 + 5} width={M.x0 - PAD + w} height={gap - 10} fill="transparent" />}
            {drag?.id !== id && isi(id)}
          </g>
        );
      })}
      {/* the dragged object is drawn last; moving its own node would lose the pointer capture */}
      {drag && <g pointerEvents="none">{isi(drag.id as BendaId)}</g>}
      {tangga &&
        !drag &&
        items.map((id, i) => {
          const ok = i === 0 || (dir === 'naik' ? BENDA[items[i - 1]].len < BENDA[id].len : BENDA[items[i - 1]].len > BENDA[id].len);
          return (
            <g key={id} className="pop-in" style={{ animationDelay: `${i * 0.18}s` }} pointerEvents="none">
              {i > 0 && <path d={riser(i)} stroke={ok ? ACC : BALIK} strokeWidth={7} strokeLinecap="round" strokeDasharray={ok ? undefined : '3 15'} fill="none" />}
              <path d={line(i)} stroke={ACC} strokeWidth={7} strokeLinecap="round" fill="none" />
            </g>
          );
        })}
    </>
  );
};

export const UrutkanScene: React.FC = () => {
  const arah = arahStore.use((s) => s.arah);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<Lembar tabs={ARAH_TABS} active={arah} onTab={setArah} />}>
      <Rak key={arah} />
      <Selotip />
    </Stage>
  );
};
