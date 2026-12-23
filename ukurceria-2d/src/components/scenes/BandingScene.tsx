import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, ACC_TINT, FAINT, H, INK, PAD, W } from '../kit/token';
import { Judul, Lembar, Selotip, Teks } from '../kit/lembar';
import { GarisAwal, GarisUjung } from '../kit/garis';
import { Barang, ukuranBenda } from '../kit/barang';
import { useAmbil, useFlights } from '../kit/gerak';
import { arahStore, banding, geser, ketukBanding, sejajar, setArah, type Sisi } from '../../store/labStore';
import { BENDA, cmp, kata, type Arah } from '../../math/ukur';

/* Modul 1 · two objects that start anywhere; the comparison is only told once both start at the Garis Awal. */

const WORLD = { w: W, h: H };
export const ARAH_TABS: Array<{ id: Arah; label: string }> = [
  { id: 'mendatar', label: 'Mendatar' },
  { id: 'tegak', label: 'Tegak' },
];

const M = { u: 112, x0: 190, rows: { a: 400, b: 610 } };
const T = { u: 62, y0: 846, cols: { a: 330, b: 590 } };

const Meja: React.FC = () => {
  const s = banding.use((x) => x);
  const arah = arahStore.use((x) => x.arah);
  const tegak = arah === 'tegak';
  const u = tegak ? T.u : M.u;
  const { drag, props } = useAmbil(
    (id) => ketukBanding(id as Sisi),
    (id, _x, _y, dx, dy) => geser(id as Sisi, (tegak ? -dy : dx) / u),
  );
  const at = (side: Sisi, off = 0) => {
    const p = (side === 'a' ? s.pa : s.pb) * u;
    return tegak ? { x: T.cols[side], y: T.y0 - p + off, s: 1 } : { x: M.x0 + p + off, y: M.rows[side], s: 1 };
  };
  const live = drag ? { id: drag.id, ...at(drag.id as Sisi, tegak ? drag.dy : drag.dx) } : null;
  const shown = useFlights({ a: at('a'), b: at('b') }, live, 0.55, 0, 0);
  const rapi = sejajar(s) && !drag;
  const c = cmp(s.a, s.b);
  const la = BENDA[s.a].len * u;
  const lb = BENDA[s.b].len * u;
  const [lo, hi] = [Math.min(la, lb), Math.max(la, lb)];
  const pendek: Sisi = c > 0 ? 'b' : 'a';
  const mid = kata(c, arah);

  return (
    <>
      <Judul x={PAD} y={160} text={tegak ? 'Mana yang lebih tinggi?' : 'Mana yang lebih panjang?'} />
      {/* the two lanes; the tinted one receives the next object from the dock */}
      {(['a', 'b'] as const).map((side) =>
        tegak ? (
          <rect key={side} x={T.cols[side] - 100} y={226} width={200} height={T.y0 - 226} rx={18} fill={s.aktif === side ? ACC_TINT : FAINT} />
        ) : (
          <rect key={side} x={PAD} y={M.rows[side] - 86} width={W - 2 * PAD} height={172} rx={18} fill={s.aktif === side ? ACC_TINT : FAINT} />
        ),
      )}
      {tegak ? <GarisAwal x0={PAD + 40} y0={T.y0} x1={800} y1={T.y0} /> : <GarisAwal x0={M.x0} y0={298} x1={M.x0} y1={712} />}

      {rapi && c !== 0 && (
        <g className="pop-in">
          {tegak ? (
            <rect x={T.cols[pendek] - 60} y={T.y0 - hi} width={120} height={hi - lo} rx={10} fill="#fff" stroke={ACC} strokeWidth={3} strokeDasharray="10 9" />
          ) : (
            <rect x={M.x0 + lo} y={M.rows[pendek] - 46} width={hi - lo} height={92} rx={10} fill="#fff" stroke={ACC} strokeWidth={3} strokeDasharray="10 9" />
          )}
        </g>
      )}
      {rapi &&
        [...new Set([la, lb])].map((l) =>
          tegak ? <GarisUjung key={l} x0={T.cols.a - 110} y0={T.y0 - l} x1={T.cols.b + 110} y1={T.y0 - l} /> : <GarisUjung key={l} x0={M.x0 + l} y0={M.rows.a - 92} x1={M.x0 + l} y1={M.rows.b + 92} />,
        )}

      {(['a', 'b'] as const).map((side) => {
        const id = s[side];
        const p = shown[side];
        const { w, h } = ukuranBenda(id, u);
        const t = Math.max(h, tegak ? 130 : 110);
        return (
          <g key={side} {...props(side)} role="button" aria-label={`Geser ${BENDA[id].name}`}>
            {tegak ? <rect x={p.x - t / 2} y={p.y - w} width={t} height={w} fill="transparent" /> : <rect x={p.x} y={p.y - t / 2} width={w} height={t} fill="transparent" />}
            <Barang id={id} x={p.x} y={p.y} u={u} arah={arah} />
          </g>
        );
      })}
      {(['a', 'b'] as const).map((side) => (
        <Teks key={side} x={tegak ? T.cols[side] : W - PAD - 24} y={tegak ? T.y0 + 66 : M.rows[side] + 62} anchor={tegak ? 'middle' : 'end'} size={26}>
          {BENDA[s[side]].name}
        </Teks>
      ))}

      {tegak ? (
        <g key={String(rapi)} className="pop-in">
          {rapi ? (
            [BENDA[s.a].name, mid, BENDA[s.b].name].map((t, i) => (
              <Teks key={i} x={1070} y={450 + i * 74} size={i === 1 ? 42 : 52} weight={700} color={i === 1 ? ACC : INK}>
                {t}
              </Teks>
            ))
          ) : (
            <>
              <Teks x={1070} y={500} size={30}>
                Kaki bendanya belum sejajar.
              </Teks>
              <Teks x={1070} y={544} size={30}>
                Turunkan ke Garis Awal!
              </Teks>
            </>
          )}
        </g>
      ) : (
        <g key={String(rapi)} className="pop-in">
          {rapi ? (
            <text x={W / 2} y={834} textAnchor="middle" dominantBaseline="central" fontSize={50} fontWeight={700} fill={INK}>
              {BENDA[s.a].name} <tspan fill={ACC}>{mid}</tspan> {BENDA[s.b].name}
            </text>
          ) : (
            <Teks x={W / 2} y={834} size={30}>
              Ujung kirinya belum sejajar. Geser bendanya ke Garis Awal!
            </Teks>
          )}
        </g>
      )}
    </>
  );
};

export const BandingScene: React.FC = () => {
  const arah = arahStore.use((s) => s.arah);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<Lembar tabs={ARAH_TABS} active={arah} onTab={setArah} />}>
      <Meja key={arah} />
      <Selotip />
    </Stage>
  );
};
