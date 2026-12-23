import React, { useRef } from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, H, INK, LINE, ONES, ONES_TINT, PAD, TENS, TENS_TINT, W } from '../kit/token';
import { Angka, Bingkai, Bulat, Judul, Label, Lembar, Selotip, Teks, framePos, type FrameLayout } from '../kit/lembar';
import { Benda, TEMA, type TemaId } from '../kit/benda';
import { useAmbil, useFlights, type Pose } from '../kit/gerak';
import { hitung, setHitungTab, setN, temaStore, tumpuk } from '../../store/labStore';
import { MAX, numberWord, placeValue } from '../../math/belasan';
import { notify } from '../../store/uiStore';

/* Modul 1 · Meja Hitung & Nilai Tempat: count into the double ten-frame, tie ten, stack the cards. */

const WORLD = { w: W, h: H };
const F: FrameLayout = { x: PAD, y: 322, cw: 120, ch: 116, gap: 48 };
const SUP: FrameLayout = { ...F, y: 676, ch: 114 };

const Membilang: React.FC = () => {
  const n = hitung.use((s) => s.n);
  const bundled = hitung.use((s) => s.bundled);
  const tema = temaStore.use((s) => s.tema);
  const T = TEMA[tema];
  // which object sits in which cell (the child may pick any object from the supply)
  const order = useRef<number[]>([]);
  while (order.current.length > n) order.current.pop();
  for (let i = 0; order.current.length < n; i++) if (!order.current.includes(i)) order.current.push(i);

  const add = (id: number) => {
    if (n >= MAX) return setN(MAX + 1);
    order.current = [...order.current, id];
    setN(n + 1);
  };
  const remove = (id: number) => {
    if (bundled && order.current.indexOf(id) < 10) return notify('Sepuluh ini sudah diikat jadi 1 puluhan.');
    order.current = order.current.filter((x) => x !== id);
    setN(n - 1);
  };
  const { drag, props } = useAmbil(
    (id) => (order.current.includes(+id) ? remove(+id) : add(+id)),
    (id, _x, y) => {
      const inside = y < SUP.y - 30;
      const has = order.current.includes(+id);
      if (inside && !has) add(+id);
      if (!inside && has) remove(+id);
    },
  );
  const targets: Record<string, Pose> = {};
  for (let id = 0; id < MAX; id++) {
    const k = order.current.indexOf(id);
    const p = k >= 0 ? framePos(F, k) : framePos(SUP, id);
    targets[id] = { ...p, y: p.y + (k >= 0 ? 6 : 0), s: k >= 0 ? 86 : 82 };
  }
  const shown = useFlights(targets, drag);
  const b1 = F.x + 2.5 * F.cw;
  const b2 = b1 + 5 * F.cw + F.gap;
  return (
    <>
      <Judul x={PAD} y={176} text={`Berapa banyak ${T.noun}nya?`} sub="Ketuk satu per satu, atau seret ke bingkai." />
      <Angka key={n} x={W - PAD} y={184} n={n} size={132} anchor="end" plain={n < 10} className="pop-in" />
      <Teks x={W - PAD - (n > 9 ? 176 : 104)} y={190} size={44} weight={700} anchor="end" hand color={INK}>
        {numberWord(n)}
      </Teks>
      <Bingkai f={F} n={n} tied={bundled ? Math.floor(n / 10) : 0} numbers />
      {bundled && (
        <>
          <Label x={b1} y={606} text="1 puluhan" color={TENS} tint={TENS_TINT} />
          {n === 20 ? <Label x={b2} y={606} text="1 puluhan" color={TENS} tint={TENS_TINT} /> : <Label x={b2} y={606} text={`${n - 10} satuan`} color={ONES} tint={ONES_TINT} />}
        </>
      )}
      <path d={`M ${PAD} 652 H ${W - PAD}`} stroke={LINE} strokeWidth={2.5} strokeDasharray="2 12" strokeLinecap="round" />
      {Object.keys(targets).map((id) => {
        const p = shown[id];
        const t = targets[id];
        return (
          <g key={id} {...props(id)}>
            <rect x={t.x - 58} y={t.y - 56} width={116} height={112} fill="transparent" />
            {/* the dragged one is drawn last, below: moving its node would drop the pointer capture */}
            {drag?.id !== id && <Benda id={T.a} x={p.x} y={p.y} size={p.s} />}
          </g>
        );
      })}
      {drag && <Benda id={T.a} x={shown[drag.id].x} y={shown[drag.id].y} size={shown[drag.id].s} />}
    </>
  );
};

/** One tied group of ten: the real bundle for sticks, a green-banded ten-frame otherwise. */
export const IkatSepuluh: React.FC<{ tema: TemaId; cx: number; cy: number; w: number }> = ({ tema, cx, cy, w }) => {
  if (tema === 'stik') return <Benda id="ikat_stik" x={cx} y={cy} size={w * 0.86} />;
  const cw = w / 5;
  return (
    <g>
      <rect x={cx - w / 2 - 12} y={cy - cw - 12} width={w + 24} height={2 * cw + 24} rx={24} fill="#fff" stroke={TENS} strokeWidth={6} />
      {Array.from({ length: 10 }, (_, i) => (
        <Benda key={i} id={TEMA[tema].a} x={cx - w / 2 + ((i % 5) + 0.5) * cw} y={cy + (i < 5 ? -0.5 : 0.5) * cw} size={cw * 0.84} />
      ))}
    </g>
  );
};

const KH = 210;
const Kartu: React.FC<{ x: number; y: number; w: number; children: React.ReactNode }> = ({ x, y, w, children }) => (
  <g>
    <rect x={x} y={y} width={w} height={KH} rx={14} fill="#fff" stroke="#141413" strokeOpacity={0.12} strokeWidth={1.5} filter="url(#kartu-shadow)" />
    {children}
  </g>
);

const NilaiTempat: React.FC = () => {
  const n = hitung.use((s) => s.n);
  const stacked = hitung.use((s) => s.stacked);
  const tema = temaStore.use((s) => s.tema);
  const { puluhan, satuan } = placeValue(n);
  const CW = 600;
  const col = [
    { x: PAD, name: 'Puluhan', color: TENS, tint: TENS_TINT, v: puluhan, step: 10, max: 2 },
    { x: W - PAD - CW, name: 'Satuan', color: ONES, tint: ONES_TINT, v: satuan, step: 1, max: 99 },
  ];
  // cards: [10] + [6] = [  ]; stacking sends the 10 to the result, then the 6 covers its 0
  const ky = 694;
  const DW = 126;
  const x10 = 301;
  const x6 = x10 + 2 * DW + 84;
  const xr = x6 + DW + 84;
  const on = n >= 10;
  const { drag, props } = useAmbil(
    () => on && tumpuk(),
    (_id, x) => on && x > x6 + DW + 40 !== stacked && tumpuk(),
  );
  const cards = useFlights(
    { ten: { x: stacked ? xr : x10, y: ky, s: 1 }, six: { x: stacked ? xr + DW : x6, y: ky, s: 1 } },
    drag ? { id: 'six', x: drag.x - DW / 2, y: drag.y - KH / 2 } : null,
    0.6,
    0.55,
  );
  const op = (x: number, t: string) => (
    <Teks x={x} y={ky + KH / 2} size={72} weight={700} color={ACC}>
      {t}
    </Teks>
  );
  const slot = (x: number, w: number, t: string) => (
    <g>
      <rect x={x} y={ky} width={w} height={KH} rx={14} fill="none" stroke="#c9c5be" strokeWidth={2.5} strokeDasharray="10 10" />
      <Teks x={x + w / 2} y={ky + KH / 2 + 4} size={150} weight={700} color="#e2e0dd">
        {t}
      </Teks>
    </g>
  );
  return (
    <>
      {col.map((c) => (
        <g key={c.name}>
          <rect x={c.x} y={134} width={CW} height={500} rx={18} fill={c.tint} />
          <Teks x={c.x + CW / 2} y={174} size={36} weight={700} color={c.color}>
            {c.name}
          </Teks>
          <Bulat x={c.x + 150} y={570} sign="−" label={`Kurangi ${c.name}`} disabled={n - c.step < 0 || (c.step === 1 && satuan === 0)} onClick={() => setN(n - c.step)} />
          <Teks x={c.x + CW / 2} y={572} size={72} weight={700} color={c.color}>
            {c.v}
          </Teks>
          <Bulat x={c.x + CW - 150} y={570} sign="+" label={`Tambah ${c.name}`} onClick={() => setN(n + c.step)} />
        </g>
      ))}
      {puluhan === 0 && (
        <Teks x={PAD + CW / 2} y={355} size={28}>
          Belum ada sepuluh
        </Teks>
      )}
      {puluhan === 1 && <IkatSepuluh tema={tema} cx={PAD + CW / 2} cy={356} w={tema === 'stik' ? 330 : 440} />}
      {puluhan === 2 && [0, 1].map((k) => <IkatSepuluh key={k} tema={tema} cx={PAD + CW * (0.26 + 0.48 * k)} cy={356} w={tema === 'stik' ? 320 : 240} />)}
      {Array.from({ length: satuan }, (_, i) => (
        <Benda key={i} id={TEMA[tema].a} x={W - PAD - CW + 60 + ((i % 5) + 0.5) * 96} y={300 + Math.floor(i / 5) * 116} size={92} />
      ))}
      {satuan === 0 && (
        <Teks x={W - PAD - CW / 2} y={355} size={28}>
          Tidak ada sisa satuan
        </Teks>
      )}

      {slot(x10, 2 * DW, on ? String(puluhan * 10) : '')}
      {op(x10 + 2 * DW + 42, '+')}
      {slot(x6, DW, String(satuan))}
      {op(x6 + DW + 42, '=')}
      {slot(xr, 2 * DW, '')}
      {!on && (
        <Teks x={x10 + DW} y={ky + KH / 2} size={26}>
          belum ada 10
        </Teks>
      )}
      {on && (
        <Kartu x={cards.ten.x} y={cards.ten.y} w={2 * DW}>
          {[String(puluhan), '0'].map((d, i) => (
            <Teks key={i} x={cards.ten.x + DW * (0.54 + 0.92 * i)} y={cards.ten.y + KH / 2 + 4} size={150} weight={700} color={TENS}>
              {d}
            </Teks>
          ))}
        </Kartu>
      )}
      <g {...props('six', on)}>
        <Kartu x={cards.six.x} y={cards.six.y} w={DW}>
          <Teks x={cards.six.x + DW * 0.46} y={cards.six.y + KH / 2 + 4} size={150} weight={700} color={ONES}>
            {satuan}
          </Teks>
        </Kartu>
      </g>
    </>
  );
};

export const HitungScene: React.FC = () => {
  const tab = hitung.use((s) => s.tab);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<Lembar tabs={[{ id: 'hitung', label: 'Membilang' }, { id: 'nilai', label: 'Nilai Tempat' }]} active={tab} onTab={setHitungTab} />}>
      {tab === 'hitung' ? <Membilang /> : <NilaiTempat />}
      <Selotip />
    </Stage>
  );
};
