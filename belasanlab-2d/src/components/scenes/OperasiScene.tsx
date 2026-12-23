import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, FAINT, H, PAD, TENS, TENS_TINT, ONES, ONES_TINT, W } from '../kit/token';
import { Angka, Bingkai, Judul, Label, Lembar, Selotip, Pengatur, Teks, frameBox, framePos, type FrameLayout } from '../kit/lembar';
import { Benda, TEMA } from '../kit/benda';
import { useAmbil, useFlights, type Pose } from '../kit/gerak';
import { ambil, gabung, operasi, setAddend, setOperasiTab, setStart, temaStore } from '../../store/labStore';
import { makeTen } from '../../math/belasan';

/* Modul 3 · 3A make-10 addition into the double ten-frame, 3B take-away to a basket. */

const WORLD = { w: W, h: H };
const TW = 600;

/** "8 + 5 = 13" with an open box while the result is not there yet. */
export const Kalimat: React.FC<{ cx: number; y: number; a: number; op: '+' | '−'; b: number; result: number | null; size?: number }> = ({ cx, y, a, op, b, result, size = 116 }) => {
  const wOf = (n: number) => String(n).length * size * 0.6;
  const g = size * 0.86;
  const wr = size * 1.24;
  const total = wOf(a) + g + wOf(b) + g + wr;
  const x0 = cx - total / 2;
  const xb = x0 + wOf(a) + g;
  const xr = xb + wOf(b) + g;
  return (
    <g>
      <Angka x={x0 + wOf(a) / 2} y={y} n={a} size={size} />
      <Teks x={x0 + wOf(a) + g / 2} y={y - 4} size={size * 0.8} weight={700} color={ACC}>
        {op}
      </Teks>
      <Angka x={xb + wOf(b) / 2} y={y} n={b} size={size} />
      <Teks x={xb + wOf(b) + g / 2} y={y - 4} size={size * 0.8} weight={700} color={ACC}>
        =
      </Teks>
      {result === null ? <rect x={xr} y={y - size * 0.56} width={wr} height={size * 1.08} rx={14} fill="none" stroke="#c9c5be" strokeWidth={2.5} strokeDasharray="10 10" /> : <Angka key={result} x={xr + wr / 2} y={y} n={result} size={size} className="pop-in" />}
    </g>
  );
};

const F: FrameLayout = { x: PAD, y: 440, cw: 120, ch: 104, gap: 48 };
const trayPos = (x0: number, i: number) => ({ x: x0 + 32 + ((i % 10) + 0.5) * 53.6, y: 292 + Math.floor(i / 10) * 60 });

const Tambah: React.FC = () => {
  const { a, b, phase } = operasi.use((s) => s);
  const T = TEMA[temaStore.use((s) => s.tema)];
  const m = makeTen(a, b);
  const x2 = W - PAD - TW;
  const { drag, props } = useAmbil(
    (id) => phase === 0 && setAddend(id as 'a' | 'b', (id === 'a' ? a : b) + 1),
    (_id, _x, y) => y > F.y - 20 && phase === 0 && gabung(),
  );
  const targets: Record<string, Pose> = {};
  for (let i = 0; i < a; i++) targets[`a${i}`] = phase >= 1 ? { ...framePos(F, i), s: 84 } : { ...trayPos(PAD, i), s: 52 };
  for (let i = 0; i < b; i++) {
    const inFrame = phase === 3 || (phase === 2 && i < m.toTen);
    targets[`b${i}`] = inFrame ? { ...framePos(F, a + i), s: 84 } : { ...trayPos(x2, i), s: 52 };
  }
  const shown = useFlights(targets, null, 0.6, 0.06);
  const c1 = F.x + 2.5 * F.cw;
  const c2 = c1 + 5 * F.cw + F.gap;
  return (
    <>
      {(['a', 'b'] as const).map((s) => {
        const x = s === 'a' ? PAD : x2;
        return (
          <g key={s}>
            <g {...props(s)}>
              <rect x={x} y={130} width={TW} height={264} rx={20} fill={FAINT} stroke={drag?.id === s ? ACC : 'none'} strokeWidth={4} />
            </g>
            <Pengatur x={x + TW / 2} y={196} n={s === 'a' ? a : b} name={s === 'a' ? T.aName : T.bName} onChange={(n) => setAddend(s, n)} />
          </g>
        );
      })}
      <Bingkai f={F} tied={phase >= 2 && a + b >= 10 ? (a + b === 20 && phase === 3 ? 2 : 1) : phase === 3 && a + b >= 10 ? 1 : 0} />
      {phase >= 2 && m.crosses && <Label x={c1} y={690} text={`${a} + ${m.toTen} = 10`} color={TENS} tint={TENS_TINT} size={30} />}
      {phase === 3 && m.crosses && <Label x={c2} y={690} text={`${m.rest} lagi`} color={ONES} tint={ONES_TINT} size={30} />}
      {Object.keys(targets).map((id) => (
        <Benda key={id} id={id[0] === 'a' ? T.a : T.b} x={shown[id].x} y={shown[id].y} size={shown[id].s} />
      ))}
      <Kalimat cx={W / 2} y={826} a={a} op="+" b={b} result={phase === 3 ? a + b : null} />
    </>
  );
};

const FK: FrameLayout = { x: PAD, y: 262, cw: 120, ch: 116, gap: 48 };
const KER = { x: PAD, y: 556, w: TW, h: 350 };
const kerPos = (k: number) => ({ x: KER.x + 250 + ((k % 5) + 0.5) * 66, y: KER.y + 52 + Math.floor(k / 5) * 80 });

const Kurang: React.FC = () => {
  const { start, taken } = operasi.use((s) => s);
  const T = TEMA[temaStore.use((s) => s.tema)];
  const box = frameBox(FK);
  const { drag, props } = useAmbil(
    (id) => ambil(+id),
    (id, x, y) => {
      const out = y > KER.y - 20 && x < KER.x + KER.w + 40;
      const back = y < box.y + box.h + 20;
      if (taken.includes(+id) ? back : out) ambil(+id);
    },
  );
  const targets: Record<string, Pose> = {};
  for (let i = 0; i < start; i++) {
    const k = taken.indexOf(i);
    targets[i] = k >= 0 ? { ...kerPos(k), s: 62 } : { ...framePos(FK, i), s: 88 };
  }
  const shown = useFlights(targets, drag);
  return (
    <>
      <Judul x={PAD} y={170} text={`Ambil sebagian ${T.noun}`} sub="Ketuk, atau seret ke keranjang." />
      <Pengatur x={W - PAD - 162} y={186} n={start} min={1} name={`${T.noun} di awal`} onChange={setStart} />
      <Bingkai f={FK} />
      {taken.map((i) => {
        const p = framePos(FK, i);
        return <circle key={i} cx={p.x} cy={p.y} r={38} fill="none" stroke="#a3a09a" strokeWidth={3} strokeDasharray="7 9" />;
      })}
      <rect {...KER} width={KER.w} height={KER.h} rx={20} fill={FAINT} />
      <Benda id="keranjang" x={KER.x + 128} y={KER.y + KER.h / 2} size={204} />
      {Object.keys(targets).map((id) => {
        const p = shown[id];
        const t = targets[id];
        const r = taken.includes(+id) ? 33 : 57;
        return (
          <g key={id} {...props(id)}>
            <rect x={t.x - r} y={t.y - (r > 40 ? 56 : 39)} width={r * 2} height={r > 40 ? 112 : 78} fill="transparent" />
            <Benda id={T.a} x={p.x} y={p.y} size={p.s} />
          </g>
        );
      })}
      <Kalimat cx={W - PAD - TW / 2} y={700} a={start} op="−" b={taken.length} result={taken.length ? start - taken.length : null} size={112} />
      <Teks x={W - PAD - TW / 2} y={824} size={30}>
        {taken.length ? `${taken.length} diambil, sisa ${start - taken.length}` : `Ada ${start} ${T.noun}`}
      </Teks>
    </>
  );
};

export const OperasiScene: React.FC = () => {
  const tab = operasi.use((s) => s.tab);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<Lembar tabs={[{ id: 'tambah', label: 'Tambah' }, { id: 'kurang', label: 'Kurang' }]} active={tab} onTab={setOperasiTab} />}>
      {tab === 'tambah' ? <Tambah /> : <Kurang />}
      <Selotip />
    </Stage>
  );
};
