import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, ACC_TINT, FAINT, H, NUMS, PAD, SOFT, TENS, W } from '../kit/token';
import { Angka, Bingkai, Judul, Label, Lembar, Selotip, Pengatur, Teks, framePos, type FrameLayout } from '../kit/lembar';
import { Benda, TEMA } from '../kit/benda';
import { useAmbil, useFlights, type Pose } from '../kit/gerak';
import { banding, ketukKartu, setBandingTab, setSide, taruh, temaStore } from '../../store/labStore';
import { compare } from '../../math/belasan';

/* Modul 2 · 2A two trays paired one to one, 2B cards on a rail checked on the 0–20 line. */

const WORLD = { w: W, h: H };
const FA: FrameLayout = { x: PAD, y: 326, cw: 100, ch: 88, gap: 22, stacked: true };
const FB: FrameLayout = { ...FA, x: W - PAD - 500 };
const step = (i: number) => i * 61 + (i > 9 ? 22 : 0);
const ROW = { a: 420, b: 610 };

const Banding: React.FC = () => {
  const { a, b, paired, symbols } = banding.use((s) => s);
  const T = TEMA[temaStore.use((s) => s.tema)];
  const c = compare(a, b);
  const hi = Math.max(a, b, 1);
  const colX = (i: number) => W / 2 - step(hi - 1) / 2 + step(i);
  const targets: Record<string, Pose> = {};
  for (let i = 0; i < a; i++) targets[`a${i}`] = paired ? { x: colX(i), y: ROW.a, s: 58 } : { ...framePos(FA, i), s: 70 };
  for (let i = 0; i < b; i++) targets[`b${i}`] = paired ? { x: colX(i), y: ROW.b, s: 58 } : { ...framePos(FB, i), s: 70 };
  const shown = useFlights(targets, null, 0.55, 0.02);
  const extraY = a > b ? ROW.a : ROW.b;
  const ax = FA.x + 250;
  const bx = FB.x + 250;
  return (
    <>
      <Teks x={W / 2} y={150} size={44} weight={700} hand color="#222120">
        Mana yang lebih banyak?
      </Teks>
      <Pengatur x={ax} y={248} n={a} name={`${T.aName} kiri`} onChange={(n) => setSide('a', n)} />
      <Pengatur x={bx} y={248} n={b} name={`${T.bName} kanan`} onChange={(n) => setSide('b', n)} />
      {!paired && (
        <>
          <Bingkai f={FA} />
          <Bingkai f={FB} />
        </>
      )}
      {paired && (
        <g className="pop-in">
          {c.diff > 0 && (
            <>
              <rect x={colX(c.paired) - 30} y={extraY - 44} width={colX(hi - 1) - colX(c.paired) + 60} height={88} rx={20} fill={ACC_TINT} stroke={ACC} strokeWidth={3} strokeDasharray="10 9" />
              <Label x={Math.min(W - PAD - 80, (colX(c.paired) + colX(hi - 1)) / 2)} y={a > b ? extraY + 84 : extraY - 84} text={`lebih ${c.diff}`} color={ACC} tint={ACC_TINT} size={28} />
            </>
          )}
          {Array.from({ length: c.paired }, (_, i) => (
            <path key={i} d={`M ${colX(i)} ${ROW.a + 38} V ${ROW.b - 38}`} stroke={ACC} strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" />
          ))}
        </g>
      )}
      {Object.keys(targets).map((id) => (
        <Benda key={id} id={id[0] === 'a' ? T.a : T.b} x={shown[id].x} y={shown[id].y} size={shown[id].s} />
      ))}
      {paired ? (
        <g className="pop-in">
          <Kalimat a={a} b={b} words={c.words} symbol={symbols ? c.symbol : null} />
        </g>
      ) : (
        <Teks x={W / 2} y={820} size={28}>
          Ubah banyaknya, lalu ketuk Pasangkan 1-ke-1.
        </Teks>
      )}
    </>
  );
};

const Kalimat: React.FC<{ a: number; b: number; words: string; symbol: string | null }> = ({ a, b, words, symbol }) => {
  const mid = words.length * 27 + 30;
  return (
    <>
      <Angka x={W / 2 - mid / 2 - 12} y={800} n={a} size={104} anchor="end" />
      <Teks x={W / 2} y={symbol ? 852 : 802} size={symbol ? 36 : 52} weight={700} color={ACC}>
        {words}
      </Teks>
      {symbol && (
        <Teks x={W / 2} y={784} size={104} weight={700} color={ACC}>
          {symbol}
        </Teks>
      )}
      <Angka x={W / 2 + mid / 2 + 12} y={800} n={b} size={104} anchor="start" />
    </>
  );
};

/* ------------------------------------------------------------------ 2B */
const CARD = { w: 138, h: 150 };
const POOL_Y = 300;
const RAIL_Y = 510;
const LX = (n: number) => 110 + n * 59;
const LY = 850;

const Urutkan: React.FC = () => {
  const { cards, slots, dir, checked } = banding.use((s) => s);
  const k = cards.length;
  const sx = (i: number) => W / 2 + (i - (k - 1) / 2) * 176;
  const { drag, props } = useAmbil(
    (id) => ketukKartu(+id),
    (id, x, y) => {
      if (y < (POOL_Y + RAIL_Y) / 2) return taruh(+id, null);
      const i = Math.max(0, Math.min(k - 1, Math.round((x - W / 2) / 176 + (k - 1) / 2)));
      taruh(+id, i);
    },
  );
  const targets: Record<string, Pose> = Object.fromEntries(
    cards.map((c, i) => {
      const at = slots.indexOf(c);
      return [String(c), at >= 0 ? { x: sx(at), y: RAIL_Y, s: 1 } : { x: sx(i), y: POOL_Y, s: 1 }];
    }),
  );
  const shown = useFlights(targets, drag);
  const pins = slots.filter((x): x is number => x !== null);
  const ends = dir === 'naik' ? ['terkecil', 'terbesar'] : ['terbesar', 'terkecil'];
  return (
    <>
      <Judul x={PAD} y={160} text={`Urutkan dari ${ends[0]} ke ${ends[1]}`} />
      <rect x={PAD} y={RAIL_Y - 96} width={W - 2 * PAD} height={192} rx={20} fill={FAINT} />
      <Teks x={PAD + 34} y={RAIL_Y} size={30} weight={700} anchor="start" color={ACC}>
        {ends[0]}
      </Teks>
      <Teks x={W - PAD - 34} y={RAIL_Y} size={30} weight={700} anchor="end" color={ACC}>
        {ends[1]}
      </Teks>
      {slots.map((_, i) => (
        <rect key={i} x={sx(i) - CARD.w / 2} y={RAIL_Y - CARD.h / 2} width={CARD.w} height={CARD.h} rx={14} fill="#fff" stroke="#c9c5be" strokeWidth={2.5} strokeDasharray="10 10" />
      ))}

      {/* garis bilangan 0–20 */}
      <path d={`M ${LX(0) - 34} ${LY} H ${LX(20) + 34}`} stroke="#45433f" strokeWidth={4} strokeLinecap="round" />
      {Array.from({ length: 21 }, (_, n) => {
        const ten = n % 10 === 0;
        return (
          <g key={n}>
            <path d={`M ${LX(n)} ${LY - (ten ? 16 : 9)} V ${LY + (ten ? 16 : 9)}`} stroke={ten ? TENS : '#45433f'} strokeWidth={ten ? 6 : 3.5} strokeLinecap="round" />
            <text x={LX(n)} y={LY + 46} textAnchor="middle" dominantBaseline="central" fontSize={ten ? 32 : 26} fontWeight={ten ? 700 : 600} fill={checked && pins.includes(n) ? ACC : ten ? TENS : SOFT} style={NUMS}>
              {n}
            </text>
          </g>
        );
      })}
      {checked && (
        <g>
          {pins.slice(1).map((n, i) => {
            const x0 = LX(pins[i]);
            const x1 = LX(n);
            const back = dir === 'naik' ? x1 < x0 : x1 > x0;
            const top = LY - 62 - Math.min(96, 34 + Math.abs(x1 - x0) * 0.16) * 1.2;
            const s = Math.sign(x1 - x0);
            return (
              <g key={n} className="pop-in" style={{ animationDelay: `${0.25 + i * 0.3}s` }}>
                <path d={`M ${x0} ${LY - 74} Q ${(x0 + x1) / 2} ${top} ${x1 - s * 6} ${LY - 78}`} fill="none" stroke={back ? '#b45309' : ACC} strokeWidth={5} strokeLinecap="round" strokeDasharray={back ? '4 12' : undefined} />
                <path d={`M ${x1 - s * 24} ${LY - 88} L ${x1 - s * 4} ${LY - 74} L ${x1 - s * 26} ${LY - 66}`} fill="none" stroke={back ? '#b45309' : ACC} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            );
          })}
          {pins.map((n, i) => (
            <g key={n} className="pop-in" style={{ animationDelay: `${i * 0.3}s` }}>
              <path d={`M ${LX(n)} ${LY - 4} C ${LX(n) - 26} ${LY - 34} ${LX(n) - 24} ${LY - 66} ${LX(n)} ${LY - 66} C ${LX(n) + 24} ${LY - 66} ${LX(n) + 26} ${LY - 34} ${LX(n)} ${LY - 4} Z`} fill={ACC} filter="url(#soft-shadow)" />
              <text x={LX(n)} y={LY - 40} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={700} fill="#fff" style={NUMS}>
                {n}
              </text>
            </g>
          ))}
        </g>
      )}
      {cards.map((c) => {
        const p = shown[c];
        return (
          <g key={c} {...props(String(c))}>
            <rect x={p.x - CARD.w / 2} y={p.y - CARD.h / 2} width={CARD.w} height={CARD.h} rx={14} fill="#fff" stroke="#141413" strokeOpacity={0.12} strokeWidth={1.5} filter="url(#kartu-shadow)" />
            <Angka x={p.x} y={p.y + 4} n={c} size={92} />
          </g>
        );
      })}
    </>
  );
};

export const BandingScene: React.FC = () => {
  const tab = banding.use((s) => s.tab);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<Lembar tabs={[{ id: 'banding', label: 'Bandingkan' }, { id: 'urut', label: 'Urutkan' }]} active={tab} onTab={setBandingTab} />}>
      {tab === 'banding' ? <Banding /> : <Urutkan />}
      <Selotip />
    </Stage>
  );
};
