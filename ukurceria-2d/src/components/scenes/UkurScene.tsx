import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, CELAH, CELAH_INK, CELAH_TINT, FAINT, H, INK, PAD, SOFT, W } from '../kit/token';
import { Angka, Judul, Lembar, Selotip, Teks } from '../kit/lembar';
import { GarisAwal, GarisUjung } from '../kit/garis';
import { Barang, Satuan, ukuranBenda, ukuranSatuan } from '../kit/barang';
import { useAmbil, useFlights } from '../kit/gerak';
import { angkat, geserSatuan, masalah, selesai, setMode, tambah, ukurS } from '../../store/labStore';
import { BENDA, SATUAN, hasil } from '../../math/ukur';

/* Modul 3 · units laid under an object from the Garis Awal, end to end; free mode shows gaps and overlaps in yellow. */

const WORLD = { w: W, h: H };
const U = 112;
const X0 = 150;
const DASAR = 510;
const REL = 528;
const TRAY = { x: W - PAD - 270, y: 784, w: 270, h: 136 };

/** "Panjang Buku Tulis / sama dengan 6 Klip Kertas." */
export const duaBaris = (t: string, name: string) => [`Panjang ${name}`, t.slice(`Panjang ${name} `.length)];

const Meja: React.FC = () => {
  const s = ukurS.use((x) => x);
  const len = SATUAN[s.satuan].len;
  const { h: uh } = ukuranSatuan(s.satuan, U);
  const o = ukuranBenda(s.benda, U);
  const bebas = s.mode === 'celah';
  const { drag, props } = useAmbil(
    (id) => (id === 'baru' ? tambah() : bebas ? angkat(+id.slice(1)) : angkat()),
    (id, x, y, dx) => {
      if (id !== 'baru') return bebas ? geserSatuan(+id.slice(1), dx / U) : undefined;
      if (y > DASAR - 60 && y < TRAY.y - 6) tambah((x - X0) / U - len / 2);
    },
  );
  const moving = bebas && drag && drag.id !== 'baru' ? +drag.id.slice(1) : -1;
  const live = moving >= 0 && drag ? { id: drag.id, x: X0 + s.xs[moving] * U + drag.dx, y: REL } : null;
  const shown = useFlights(Object.fromEntries(s.xs.map((x, i) => [`u${i}`, { x: X0 + x * U, y: REL, s: 1 }])), live, 0.35, 0, 0);
  const soal = drag ? [] : masalah(s);
  const done = selesai(s) && !drag;
  const rank = (i: number) => s.xs.filter((x, k) => x < s.xs[i] || (x === s.xs[i] && k < i)).length + 1;
  const su = s.satuan === 'jengkal' ? 48 : 84;
  const small = ukuranSatuan(s.satuan, su);
  const next = X0 + s.xs.length * len * U;

  return (
    <>
      <Judul x={PAD} y={160} text={`Berapa panjang ${BENDA[s.benda].name}?`} />
      <GarisAwal x0={X0} y0={270} x1={X0} y1={REL + Math.max(uh, 90) + 14} />
      <GarisUjung x0={X0 + o.w} y0={DASAR - Math.max(o.h, 60) - 14} x1={X0 + o.w} y1={REL + Math.max(uh, 90) + 14} />
      <Barang id={s.benda} x={X0} y={DASAR - o.h / 2} u={U} />

      {!bebas && !done && <Satuan id={s.satuan} x={next} y={REL} u={U} opacity={0.22} />}
      {s.xs.map((_, i) => {
        const p = shown[`u${i}`];
        return (
          <g key={i} {...props(`u${i}`)} role="button" aria-label={`Satuan ke-${rank(i)}`}>
            <rect x={p.x} y={REL - 4} width={len * U} height={Math.max(uh + 60, 100)} fill="transparent" />
            <g className="pop-in">
              <Satuan id={s.satuan} x={p.x} y={REL} u={U} />
            </g>
            <Angka x={p.x + (len * U) / 2} y={REL + uh + 34} n={rank(i)} size={38} color={ACC} />
          </g>
        );
      })}
      {soal.map((m, i) => (
        <rect key={i} className="pop-in" x={X0 + m.from * U} y={REL - 8} width={(m.to - m.from) * U} height={uh + 16} rx={6} fill={CELAH} fillOpacity={0.42} stroke={CELAH} strokeWidth={3} pointerEvents="none" />
      ))}

      {soal.length > 0 ? (
        <g className="pop-in" pointerEvents="none">
          <rect x={PAD} y={802} width={800} height={100} rx={18} fill={CELAH_TINT} />
          <Teks x={PAD + 34} y={853} anchor="start" size={34} weight={700} color={CELAH_INK}>
            {soal[0].kind === 'celah' ? 'Masih ada celah. Yuk rapatkan ujungnya!' : 'Ada yang bertumpuk. Yuk geser ujungnya!'}
          </Teks>
        </g>
      ) : done ? (
        <g className="pop-in">
          {duaBaris(hasil(s.benda, s.satuan), BENDA[s.benda].name).map((t, i) => (
            <Teks key={i} x={PAD} y={824 + i * 58} anchor="start" size={i ? 42 : 34} weight={700} color={i ? ACC : INK}>
              {t}
            </Teks>
          ))}
        </g>
      ) : (
        <Teks x={PAD} y={852} anchor="start" size={30}>
          {bebas ? 'Seret satuannya ke bawah benda, mulai dari Garis Awal.' : 'Susun satuannya dari ujung ke ujung.'}
        </Teks>
      )}

      <g {...props('baru', !done)} role="button" aria-label={`Ambil ${SATUAN[s.satuan].name}`} opacity={done ? 0.35 : 1}>
        <rect x={TRAY.x} y={TRAY.y} width={TRAY.w} height={TRAY.h} rx={18} fill={FAINT} stroke="#c9c5be" strokeWidth={2.5} strokeDasharray="10 10" />
        <Satuan id={s.satuan} x={TRAY.x + (TRAY.w - small.w) / 2} y={TRAY.y + (TRAY.h - 34 - small.h) / 2} u={su} />
        <Teks x={TRAY.x + TRAY.w / 2} y={TRAY.y + TRAY.h - 20} size={22} color={SOFT}>
          Ambil di sini
        </Teks>
      </g>
      {drag?.id === 'baru' && <Satuan id={s.satuan} x={drag.x - (len * U) / 2} y={drag.y - uh / 2} u={U} opacity={0.92} />}
    </>
  );
};

export const UkurScene: React.FC = () => {
  const mode = ukurS.use((s) => s.mode);
  return (
    <Stage
      world={WORLD}
      bg={MEJA_BG()}
      back={
        <Lembar
          tabs={[
            { id: 'magnet', label: 'Magnet Rapi' },
            { id: 'celah', label: 'Detektor Celah' },
          ]}
          active={mode}
          onTab={setMode}
        />
      }
    >
      <Meja key={mode} />
      <Selotip />
    </Stage>
  );
};
