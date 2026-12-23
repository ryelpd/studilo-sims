import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, FAINT, H, INK, PAD, SOFT, W } from '../kit/token';
import { Angka, Bulat, Judul, Lembar, Selotip, Teks } from '../kit/lembar';
import { GarisAwal, GarisUjung } from '../kit/garis';
import { Barang, Satuan, ukuranBenda, ukuranSatuan } from '../kit/barang';
import { BEDA, TEBAK_MAX, isiHasil, setTebakTab, setTebakan, tebak, terukur } from '../../store/labStore';
import { BENDA, SATUAN, sambut, type SatuanId } from '../../math/ukur';

/* Modul 4 · 4A guess first and then measure; 4B one object on two rails with different units. */

const WORLD = { w: W, h: H };

const Rel: React.FC<{ id: SatuanId; n: number; x0: number; y: number; u: number }> = ({ id, n, x0, y, u }) => {
  const step = SATUAN[id].len * u;
  const { h } = ukuranSatuan(id, u);
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} className="pop-in">
          <Satuan id={id} x={x0 + i * step} y={y} u={u} />
          <Angka x={x0 + i * step + step / 2} y={y + h + 28} n={i + 1} size={32} color={ACC} />
        </g>
      ))}
    </>
  );
};

/* ------------------------------------------------------------------ 4A */
const A = { u: 98, x0: 436, dasar: 470, rel: 488 };

const Tebak: React.FC = () => {
  const s = tebak.use((x) => x);
  const o = ukuranBenda(s.benda, A.u);
  const c = ukuranSatuan(s.satuan, A.u);
  const done = terukur(s);
  const sat = SATUAN[s.satuan].name;
  return (
    <>
      <Judul x={PAD} y={160} text={`Kira-kira berapa ${sat}?`} />
      <rect x={PAD} y={A.dasar - 190} width={300} height={246} rx={18} fill={FAINT} />
      <Satuan id={s.satuan} x={PAD + 150 - c.w / 2} y={A.dasar - 84 - c.h / 2} u={A.u} />
      <Teks x={PAD + 150} y={A.dasar + 26} size={24}>
        {`1 ${sat}`}
      </Teks>
      <GarisAwal x0={A.x0} y0={262} x1={A.x0} y1={A.rel + Math.max(c.h, 80) + 12} />
      <GarisUjung x0={A.x0 + o.w} y0={A.dasar - Math.max(o.h, 60) - 14} x1={A.x0 + o.w} y1={A.rel + Math.max(c.h, 80) + 12} />
      <Barang id={s.benda} x={A.x0} y={A.dasar - o.h / 2} u={A.u} />
      <Rel id={s.satuan} n={s.n} x0={A.x0} y={A.rel} u={A.u} />

      <path d={`M ${W / 2} 742 V 856`} stroke="#dedbd6" strokeWidth={2.5} />
      <Teks x={390} y={738} size={28}>
        Tebakanku
      </Teks>
      <Bulat x={250} y={812} sign="−" label="Kurangi tebakan" disabled={s.tebakan <= 1 || s.jalan} onClick={() => setTebakan(s.tebakan - 1)} r={48} />
      <Angka x={390} y={814} n={s.tebakan} size={96} />
      <Bulat x={530} y={812} sign="+" label="Tambah tebakan" disabled={s.tebakan >= TEBAK_MAX || s.jalan} onClick={() => setTebakan(s.tebakan + 1)} r={48} />
      <Teks x={1010} y={738} size={28}>
        Hasil ukur
      </Teks>
      <Teks x={1010} y={814} size={done ? (isiHasil(s.benda, s.satuan).length > 2 ? 72 : 96) : 96} weight={700} color={done ? ACC : '#c9c5be'}>
        {done ? isiHasil(s.benda, s.satuan) : s.n || '?'}
      </Teks>
      <Teks x={W / 2} y={908} size={done ? 38 : 28} weight={done ? 700 : 600} hand={done} color={done ? INK : SOFT}>
        {done ? sambut(s.tebakan, s.benda, s.satuan) : 'Tebak dulu, lalu ketuk Ayo Ukur!'}
      </Teks>
    </>
  );
};

/* ------------------------------------------------------------------ 4B */
const B = { u: 104, x0: 350, dasar: 440, rel: [458, 624] };

const Beda: React.FC = () => {
  const s = tebak.use((x) => x);
  const o = ukuranBenda(s.benda, B.u);
  const n = [s.n1, s.n2];
  const done = terukur(s);
  const bawah = B.rel[1] + 176;
  return (
    <>
      <Judul x={PAD} y={156} text={`${BENDA[s.benda].name} diukur dengan 2 satuan`} />
      <rect x={PAD} y={B.rel[0] - 8} width={W - 2 * PAD} height={146} rx={16} fill={FAINT} />
      <rect x={PAD} y={B.rel[1] - 8} width={W - 2 * PAD} height={230} rx={16} fill={FAINT} />
      <GarisAwal x0={B.x0} y0={246} x1={B.x0} y1={bawah + 32} />
      <GarisUjung x0={B.x0 + o.w} y0={B.dasar - Math.max(o.h, 60) - 10} x1={B.x0 + o.w} y1={bawah + 32} />
      <Barang id={s.benda} x={B.x0} y={B.dasar - o.h / 2} u={B.u} />
      {s.dua.map((id, i) => {
        const full = terukurRel(s.benda, id, n[i]);
        return (
          <g key={id}>
            <Rel id={id} n={n[i]} x0={B.x0} y={B.rel[i] + 10} u={B.u} />
            <Teks x={PAD + 24} y={B.rel[i] + 26} anchor="start" size={26} weight={700} color={INK}>
              {SATUAN[id].name}
            </Teks>
            <Teks x={PAD + 24} y={B.rel[i] + 84} anchor="start" size={full && isiHasil(s.benda, id).length > 2 ? 46 : 64} weight={700} color={n[i] ? ACC : '#c9c5be'}>
              {full ? isiHasil(s.benda, id) : n[i] || '?'}
            </Teks>
          </g>
        );
      })}
      <Teks x={W / 2} y={903} size={done ? 42 : 28} weight={done ? 700 : 600} hand={done} color={done ? INK : SOFT}>
        {done ? BEDA : 'Satuan mana yang butuh lebih banyak? Ketuk Ayo Ukur!'}
      </Teks>
    </>
  );
};
const terukurRel = (b: Parameters<typeof isiHasil>[0], id: SatuanId, n: number) => n > 0 && n * SATUAN[id].len >= BENDA[b].len;

export const TebakScene: React.FC = () => {
  const tab = tebak.use((s) => s.tab);
  return (
    <Stage
      world={WORLD}
      bg={MEJA_BG()}
      back={
        <Lembar
          tabs={[
            { id: 'tebak', label: 'Tebak Dulu' },
            { id: 'beda', label: '1 Benda, 2 Satuan' },
          ]}
          active={tab}
          onTab={setTebakTab}
        />
      }
    >
      {tab === 'tebak' ? <Tebak /> : <Beda />}
      <Selotip />
    </Stage>
  );
};
