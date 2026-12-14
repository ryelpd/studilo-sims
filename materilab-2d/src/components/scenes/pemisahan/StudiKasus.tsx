import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { ArtBase, ArtLayer, ArtMask } from '../../canvas/art';
import { IllustrationCard } from '../../canvas/parts';
import { Atom, Molecule } from '../../../chem/Molecule';
import type { MolId } from '../../../chem/elements';
import { useUi } from '../../../store/uiStore';
import { topicById, type Topic } from '../../../data/pemisahan';
import { alloyProps, filterOutput, oralitState, pupukState, riverState, smogState, smooth, type FilterLayer } from '../../../math/pemisahan';
import { usePisah, usePisahPick } from '../../../store/pemisahanStore';
import { Card, MaskedLiquid, Meter, MissingArt, Tag, WrapText, clamp01, lerp, rnd, useArtFit } from './common';

/* ============================================================================
 * Studi Kasus Lingkungan & Industri (TP 6): generated case illustrations with
 * interactive cause → effect. Main picture left, meters right, chain below.
 * ========================================================================== */

const MAIN = { x: 24, y: 112, w: 1030, h: 636 };
const SIDE = { x: 1076, y: 112, w: 500, h: 636 };
const CHAIN_Y = 776;

/** animation clock (seconds) */
function useClock() {
  const [t, setT] = useState(0);
  useFrame((_, tt) => setT(tt));
  return t;
}

const Header: React.FC<{ t: Topic }> = ({ t }) => {
  const c = t.side === 'manfaat' ? '#15803d' : '#b91c1c';
  return (
    <g>
      <Card x={24} y={8} w={1552} h={88} />
      <rect x={44} y={30} width={t.side === 'manfaat' ? 118 : 104} height={40} rx={20} fill={c} />
      <text x={44 + (t.side === 'manfaat' ? 59 : 52)} y={57} fontSize={20} fontWeight={800} fill="#fff" textAnchor="middle">
        {t.side === 'manfaat' ? 'MANFAAT' : 'DAMPAK'}
      </text>
      <text x={182} y={50} fontSize={28} fontWeight={800} fill="#0f172a">
        {t.title}
      </text>
      <text x={182} y={80} fontSize={19} fontWeight={600} fill="#475569">
        {t.mixture} · <tspan fill="#6d28d9">{t.classification}</tspan>
      </text>
    </g>
  );
};

/** cause → effect chain; `levels` 0…1 light up each step, tone picks the colour */
const Chain: React.FC<{ steps: string[]; levels: number[]; tone: 'good' | 'bad' }> = ({ steps, levels, tone }) => {
  const n = steps.length;
  const gap = 46;
  const w = (1552 - gap * (n - 1)) / n;
  const on = tone === 'good' ? ['#dcfce7', '#15803d'] : ['#fee2e2', '#b91c1c'];
  return (
    <g>
      <text x={24} y={CHAIN_Y + 4} fontSize={18} fontWeight={800} fill="#64748b" letterSpacing={1}>
        RANTAI SEBAB → AKIBAT
      </text>
      {steps.map((s, i) => {
        const x = 24 + i * (w + gap);
        const l = clamp01(levels[i] ?? 0);
        return (
          <g key={i}>
            <rect x={x} y={CHAIN_Y + 20} width={w} height={150} rx={20} fill="#fff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
            <rect x={x} y={CHAIN_Y + 20} width={w} height={150} rx={20} fill={on[0]} opacity={l} />
            <rect x={x} y={CHAIN_Y + 20} width={w} height={150} rx={20} fill="none" stroke={on[1]} strokeWidth={3} opacity={l} />
            <circle cx={x + 30} cy={CHAIN_Y + 52} r={17} fill={l > 0.5 ? on[1] : '#94a3b8'} />
            <text x={x + 30} y={CHAIN_Y + 59} fontSize={18} fontWeight={800} fill="#fff" textAnchor="middle">
              {i + 1}
            </text>
            <WrapText x={x + 20} y={CHAIN_Y + 102} width={w - 40} text={s} size={21} weight={700} color={l > 0.5 ? '#0f172a' : '#475569'} maxLines={3} />
            {i < n - 1 && (
              <path d={`M${x + w + 8} ${CHAIN_Y + 95} l ${gap - 20} 0 m -12 -10 l 12 10 l -12 10`} stroke={levels[i + 1] > 0.5 ? on[1] : '#94a3b8'} strokeWidth={4} fill="none" strokeLinecap="round" />
            )}
          </g>
        );
      })}
    </g>
  );
};

const SideTitle: React.FC<{ text: string; y?: number }> = ({ text, y = SIDE.y + 40 }) => (
  <text x={SIDE.x + 26} y={y} fontSize={18} fontWeight={800} fill="#64748b" letterSpacing={1}>
    {text}
  </text>
);

/** small round particle lens (gas / solution) */
const MiniLens: React.FC<{ x: number; y: number; r: number; t: number; title: string; fill?: string; items: Array<{ mol?: MolId; soot?: boolean; glucose?: boolean; n: number }>; ring?: string }> = ({
  x,
  y,
  r,
  t,
  title,
  fill = '#f8fafc',
  items,
  ring = '#0d9488',
}) => {
  const id = `mini-${Math.round(x)}-${Math.round(y)}`;
  let k = 0;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y} r={r + 8} fill="#fff" filter="url(#card-shadow)" />
      <g clipPath={`url(#${id})`}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={fill} />
        {items.flatMap((it) =>
          Array.from({ length: it.n }, () => {
            const i = k++;
            const px = x + (((rnd(i * 3.3) + t * 0.05 * (rnd(i) - 0.5)) % 1 + 1) % 1 - 0.5) * 1.8 * r;
            const py = y + (((rnd(i * 7.9) + t * 0.04 * (rnd(i * 2) - 0.5)) % 1 + 1) % 1 - 0.5) * 1.8 * r;
            if (it.soot)
              return (
                <g key={i}>
                  {[0, 1, 2, 3].map((j) => (
                    <circle key={j} cx={px + Math.cos(j * 1.6 + i) * r * 0.05} cy={py + Math.sin(j * 1.6 + i) * r * 0.05} r={r * 0.05} fill="#1f2937" />
                  ))}
                </g>
              );
            if (it.glucose)
              return (
                <polygon
                  key={i}
                  points={Array.from({ length: 6 }, (_, j) => `${px + Math.cos((j * Math.PI) / 3 + t * 0.3) * r * 0.07},${py + Math.sin((j * Math.PI) / 3 + t * 0.3) * r * 0.07}`).join(' ')}
                  fill="#fde68a"
                  stroke="#b45309"
                  strokeWidth={2}
                />
              );
            return <Molecule key={i} id={it.mol!} x={px} y={py} size={r * 0.05} angle={t * 40 + i * 30} />;
          }),
        )}
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={ring} strokeWidth={6} />
      <rect x={x - title.length * 5 - 14} y={y - r - 30} width={title.length * 10 + 28} height={34} rx={17} fill={ring} />
      <text x={x} y={y - r - 7} fontSize={18} fontWeight={800} fill="#fff" textAnchor="middle">
        {title}
      </text>
    </g>
  );
};

/* ------------------------------------------------------------------ Sungai */

const Sungai: React.FC = () => {
  const s = usePisahPick('waste', 'boom', 'ipal');
  const t = useClock();
  const a = useArtFit('pisah-kasus-sungai', MAIN.x, MAIN.y, MAIN.w, MAIN.h);
  const r = riverState(s.waste, s.boom, s.ipal);
  const sev = clamp01((r.oil * 0.55 + r.foam * 0.45) / 75);
  const topic = topicById('sungai');
  const levels = [s.waste / 30, sev * 1.6, 1 - r.light / 70, 1 - r.plantHealth, 1 - r.fishHealth];
  return (
    <g>
      {a ? (
        <g>
          <defs>
            <ArtMask a={a} id="air" maskId="ks-air" />
          </defs>
          {a.m.layers.some((l) => l.id === 'tanpa_ikan') ? <ArtLayer a={a} id="tanpa_ikan" /> : <ArtBase a={a} />}
          <ArtLayer a={a} id="tercemar" opacity={sev} />
          <ArtLayer a={a} id="tanaman" opacity={sev * r.plantHealth} />
          {/* light rays from the sun into the water */}
          <g mask="url(#ks-air)" opacity={0.55 * (r.light / 100)}>
            {[0, 1, 2, 3, 4].map((i) => {
              const sun = a.p(a.m.anchors.sun ?? [342, 188]);
              const x2 = a.x(520 + i * 170);
              return <polygon key={i} points={`${sun[0]},${sun[1]} ${x2 - 26},${a.y(800)} ${x2 + 26},${a.y(800)}`} fill="#fde047" opacity={0.5} />;
            })}
          </g>
          {/* oxygen bubbles from photosynthesis */}
          <g mask="url(#ks-air)">
            {Array.from({ length: Math.round(14 * r.plantHealth * (r.light / 100)) }, (_, i) => {
              const sp = (t * 0.25 + rnd(i)) % 1;
              const x = a.x(420 + rnd(i * 3.1) * 780) + Math.sin(t * 2 + i) * 4;
              const y = lerp(a.y(730), a.y(455), sp);
              return <circle key={i} cx={x} cy={y} r={4 + rnd(i) * 3} fill="#e0f2fe" stroke="#0284c7" strokeWidth={1.5} opacity={0.9} />;
            })}
          </g>
          {/* fish swim; they tilt and fade as oxygen drops */}
          <g
            opacity={0.15 + 0.85 * r.fishHealth}
            transform={`translate(${Math.sin(t * 0.5) * 40 * (0.3 + r.fishHealth)} ${Math.sin(t * 1.1) * 6 + (1 - r.fishHealth) * -60}) rotate(${(1 - r.fishHealth) * 35} ${a.x(820)} ${a.y(600)})`}
          >
            <ArtLayer a={a} id="ikan" />
          </g>
          {r.fish !== 'Sehat' && <Tag x={a.x(820)} y={a.y(640)} text={r.fish === 'Stres' ? 'Ikan megap-megap' : 'Ikan sekarat'} color="#b91c1c" />}
          {s.boom && sev > 0.05 && <Tag x={a.x(1100)} y={a.y(420)} text="Oil boom menahan minyak" color="#ca8a04" />}
          <Tag x={a.x(330)} y={a.y(280)} text={`Cahaya masuk ${Math.round(r.light)}%`} color="#a16207" anchor="start" />
        </g>
      ) : (
        <MissingArt {...MAIN} set="pisah-kasus-sungai" />
      )}
      <Card {...SIDE}>
        <SideTitle text="KONDISI EKOSISTEM" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 86} w={SIDE.w - 52} label="Cahaya ke dasar sungai" value={r.light / 100} text={`${Math.round(r.light)}%`} color="#ca8a04" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 150} w={SIDE.w - 52} label="Oksigen terlarut" value={r.o2 / 8} text={`${r.o2.toFixed(1).replace('.', ',')} mg/L`} color="#0284c7" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 214} w={SIDE.w - 52} label="Kesehatan ikan" value={r.fishHealth} text={r.fish} color={r.fishHealth > 0.6 ? '#16a34a' : r.fishHealth > 0.25 ? '#d97706' : '#dc2626'} />
        <Meter x={SIDE.x + 26} y={SIDE.y + 278} w={SIDE.w - 52} label="Tumbuhan air" value={r.plantHealth} text={r.plant} color={r.plantHealth > 0.6 ? '#16a34a' : r.plantHealth > 0.25 ? '#d97706' : '#dc2626'} />
        <text x={SIDE.x + 26} y={SIDE.y + 352} fontSize={17} fontWeight={600} fill="#64748b">
          Ikan butuh O₂ ≥ 5 mg/L untuk hidup sehat.
        </text>
        <IllustrationCard id="pisah-mitigasi-sungai" x={SIDE.x + 26} y={SIDE.y + 372} w={SIDE.w - 52} h={150} r={14} />
        <text x={SIDE.x + 26} y={SIDE.y + 556} fontSize={17} fontWeight={700} fill={s.boom || s.ipal ? '#15803d' : '#475569'}>
          Mitigasi: {s.boom || s.ipal ? [s.boom && 'oil boom', s.ipal && 'IPAL'].filter(Boolean).join(' + ') + ' aktif' : 'belum ada (atur di Inspektor)'}
        </text>
      </Card>
      <Chain steps={topic.chain} levels={levels} tone="bad" />
    </g>
  );
};

/* -------------------------------------------------------------------- Smog */

const Smog: React.FC = () => {
  const s = usePisahPick('traffic', 'factory', 'dustFilter', 'catalyst');
  const microView = useUi((q) => q.microView);
  const t = useClock();
  const a = useArtFit('pisah-kasus-smog', MAIN.x, MAIN.y, MAIN.w, MAIN.h);
  const st = smogState(s.traffic, s.factory, s.dustFilter, s.catalyst);
  const topic = topicById('polusi_udara');
  const smoke = (s.factory / 100) * (s.dustFilter ? 0.12 : 1);
  const exhaust = (s.traffic / 100) * (s.catalyst ? 0.45 : 1);
  const levels = [Math.max(s.traffic, s.factory) / 40, (smoke + exhaust) * 1.2, st.haze * 2, 1 - st.visibility / 14, (st.pm25 - 40) / 80];
  return (
    <g>
      {a ? (
        <g>
          <defs>
            <ArtMask a={a} id="langit" maskId="sm-sky" />
          </defs>
          <ArtBase a={a} />
          <ArtLayer a={a} id="kabut" opacity={st.haze} />
          <clipPath id="sm-frame">
            <rect x={a.x(94)} y={a.y(77)} width={a.s * 1412} height={a.s * 780} />
          </clipPath>
          <g clipPath="url(#sm-frame)">
          {/* chimney plumes */}
          {[210, 290, 372].map((cx, ci) =>
            Array.from({ length: 6 }, (_, i) => {
              const sp = (t * 0.18 + i / 6 + ci * 0.13) % 1;
              const top = a.y(232 + ci * 18);
              const x = a.x(cx) + sp * 140 + Math.sin(t + i) * 6;
              const y = top - sp * 170;
              const op = s.dustFilter ? 0.5 * (1 - sp) * (s.factory / 100) : smoke * 0.8 * (1 - sp * 0.7);
              return <circle key={`${ci}-${i}`} cx={x} cy={y} r={14 + sp * 40} fill={s.dustFilter ? '#f1f5f9' : '#4b5563'} opacity={op} />;
            }),
          )}
          {/* vehicle exhaust */}
          {Array.from({ length: 10 }, (_, i) => {
            const sp = (t * 0.4 + i / 10) % 1;
            const x = a.x(300 + (i % 5) * 230) - sp * 60;
            const y = a.y(790) - sp * 30;
            return <circle key={`e${i}`} cx={x} cy={y} r={8 + sp * 16} fill="#6b7280" opacity={exhaust * 0.6 * (1 - sp)} />;
          })}
          </g>
          {/* suspended particulates */}
          <g mask="url(#sm-sky)">
            {Array.from({ length: Math.round(Math.min(90, st.pm25 * 0.55)) }, (_, i) => {
              const x = a.x(((rnd(i * 2.1) * 1600 + t * 12 * (0.5 + rnd(i))) % 1500) + 50);
              const y = a.y(90 + rnd(i * 5.3) * 500 + Math.sin(t * 0.6 + i) * 8);
              return <circle key={i} cx={x} cy={y} r={2 + rnd(i) * 2.5} fill="#3f3f46" opacity={0.55} />;
            })}
          </g>
          {s.dustFilter && <Tag x={a.x(300)} y={a.y(520)} text="Filter debu terpasang" color="#15803d" />}
          <Tag x={a.x(1450)} y={a.y(140)} text={`Jarak pandang ${st.visibility.toFixed(1).replace('.', ',')} km`} color="#334155" anchor="end" />
        </g>
      ) : (
        <MissingArt {...MAIN} set="pisah-kasus-smog" />
      )}
      <Card {...SIDE}>
        <SideTitle text="KUALITAS UDARA" />
        <text x={SIDE.x + 26} y={SIDE.y + 96} fontSize={44} fontWeight={900} fill={st.color}>
          {Math.round(st.pm25)}
        </text>
        <text x={SIDE.x + 26 + String(Math.round(st.pm25)).length * 27 + 10} y={SIDE.y + 96} fontSize={20} fontWeight={700} fill="#475569">
          µg/m³ PM2,5
        </text>
        <rect x={SIDE.x + 26} y={SIDE.y + 112} width={(st.category.length + 6) * 11.5 + 40} height={38} rx={19} fill={st.color} />
        <text x={SIDE.x + 46} y={SIDE.y + 138} fontSize={20} fontWeight={800} fill="#fff">
          ISPU: {st.category}
        </text>
        <Meter x={SIDE.x + 26} y={SIDE.y + 188} w={SIDE.w - 52} label="Asap pabrik keluar" value={smoke} text={`${Math.round(smoke * 100)}%`} color="#7c2d12" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 248} w={SIDE.w - 52} label="Gas & jelaga kendaraan" value={exhaust} text={`${Math.round(exhaust * 100)}%`} color="#ea580c" />
        {microView ? (
          <MiniLens
            x={SIDE.x + SIDE.w / 2}
            y={SIDE.y + 440}
            r={118}
            t={t}
            title="Udara tercemar"
            fill="#f1f5f9"
            ring="#475569"
            items={[
              { mol: 'N2', n: 7 },
              { mol: 'O2', n: 3 },
              { mol: 'CO2', n: 2 },
              { soot: true, n: Math.round(1 + st.pm25 / 25) },
            ]}
          />
        ) : (
          <IllustrationCard id="pisah-mitigasi-udara" x={SIDE.x + 26} y={SIDE.y + 300} w={SIDE.w - 52} h={260} r={14} />
        )}
      </Card>
      <Chain steps={topic.chain} levels={levels} tone="bad" />
    </g>
  );
};

/* ---------------------------------------------------------------- Saringan */

const LAYER_INFO: Array<{ id: FilterLayer; label: string; catches: string; color: string }> = [
  { id: 'kerikil', label: 'Kerikil', catches: 'kotoran besar', color: '#64748b' },
  { id: 'pasir', label: 'Pasir halus', catches: 'lumpur halus', color: '#b45309' },
  { id: 'arang', label: 'Arang aktif', catches: 'warna & bau', color: '#0f172a' },
  { id: 'ijuk', label: 'Ijuk & kapas', catches: 'butir pasir', color: '#92400e' },
];

const Saringan: React.FC = () => {
  const s = usePisahPick('filterLayers', 'pour');
  const microView = useUi((q) => q.microView);
  const t = useClock();
  const a = useArtFit('pisah-kasus-saringan', MAIN.x, MAIN.y, 470, MAIN.h);
  const o = filterOutput(s.filterLayers);
  const topic = topicById('air_bersih');
  // pour animation (local clock restarts on each "Tuang")
  const start = useRef<number | null>(null);
  const [fill, setFill] = useState(0);
  useEffect(() => {
    if (s.pour > 0) start.current = null;
    setFill(0);
  }, [s.pour, s.filterLayers]);
  useFrame((_, tt) => {
    if (s.pour === 0) return;
    if (start.current === null) start.current = tt;
    setFill(Math.min(1, (tt - start.current) / 7));
  }, s.pour > 0);
  const top = smooth(0, 0.15, fill) * (1 - smooth(0.2, 0.75, fill));
  const glass = smooth(0.25, 1, fill);
  const outColor = `rgba(${Math.round(lerp(190, 140, o.turbidity))}, ${Math.round(lerp(228, 100, o.turbidity))}, ${Math.round(lerp(245, 55, Math.max(o.turbidity, o.color * 0.7)))}, ${lerp(0.45, 0.85, o.turbidity)})`;
  const levels = [1, s.filterLayers.kerikil ? 1 : 0.1, s.filterLayers.pasir ? 1 : 0.1, s.filterLayers.arang ? 1 : 0.1, o.label === 'Jernih' ? 1 : 0.3];
  const drip = fill > 0.2 && fill < 0.95;
  return (
    <g>
      {a ? (
        <g>
          <ArtLayer a={a} id="kosong" />
          {LAYER_INFO.map((l) => s.filterLayers[l.id] && <ArtLayer key={l.id} a={a} id={l.id} />)}
          <MaskedLiquid a={a} layer="botol_rongga" maskId="sr-top" level={top * 0.22} band={[0, 0.25 + 0.0]} color="rgba(146,104,56,0.8)" />
          <MaskedLiquid a={a} layer="gelas_rongga" maskId="sr-glass" level={glass * 0.75} color={outColor}>
            {drip &&
              Array.from({ length: 3 }, (_, i) => {
                const g = a.box(a.layer('gelas_rongga'));
                const sp = (t * 1.4 + i / 3) % 1;
                return <ellipse key={i} cx={g.x + g.width / 2} cy={lerp(g.y - 20, g.y + g.height * (1 - glass * 0.75), sp * sp)} rx={4.5} ry={6.5} fill={outColor} />;
              })}
          </MaskedLiquid>
          {drip && (() => {
            const g = a.box(a.layer('gelas_rongga'));
            const b = a.box(a.layer('botol_rongga'));
            return Array.from({ length: 2 }, (_, i) => {
              const sp = (t * 1.4 + i / 2) % 1;
              return <ellipse key={`o${i}`} cx={b.x + b.width / 2} cy={lerp(b.y + b.height, g.y + 10, sp)} rx={4} ry={6} fill={outColor} />;
            });
          })()}
          {s.pour === 0 && <Tag x={a.x(450)} y={a.y(60)} text="Tekan “Tuang Air Keruh”" color="#0f172a" />}
        </g>
      ) : (
        <MissingArt x={MAIN.x} y={MAIN.y} w={470} h={MAIN.h} set="pisah-kasus-saringan" />
      )}
      {/* what each layer does */}
      <Card x={520} y={MAIN.y} w={534} h={MAIN.h}>
        <text x={546} y={MAIN.y + 40} fontSize={18} fontWeight={800} fill="#64748b" letterSpacing={1}>
          LAPISAN DARI ATAS KE BAWAH
        </text>
        {LAYER_INFO.map((l, i) => {
          const on = s.filterLayers[l.id];
          const y = MAIN.y + 70 + i * 92;
          return (
            <g key={l.id} opacity={on ? 1 : 0.45}>
              <rect x={546} y={y} width={482} height={78} rx={16} fill={on ? '#f0fdf4' : '#f8fafc'} stroke={on ? '#86efac' : '#e2e8f0'} strokeWidth={2} />
              <rect x={562} y={y + 16} width={46} height={46} rx={10} fill={l.color} />
              <text x={626} y={y + 34} fontSize={21} fontWeight={800} fill="#0f172a">
                {l.label}
              </text>
              <text x={626} y={y + 62} fontSize={18} fontWeight={600} fill="#475569">
                {on ? `Menahan/menyerap ${l.catches}` : 'Dilepas — tidak menyaring'}
              </text>
            </g>
          );
        })}
        <text x={546} y={MAIN.y + 462} fontSize={19} fontWeight={700} fill="#b45309">
          ⚠ Air hasil saringan belum tentu bebas kuman:
        </text>
        <text x={546} y={MAIN.y + 488} fontSize={19} fontWeight={600} fill="#475569">
          tetap rebus sebelum diminum.
        </text>
        <text x={546} y={MAIN.y + 540} fontSize={18} fontWeight={600} fill="#64748b">
          Lepas/pasang lapisan di Inspektor, lalu tuang lagi.
        </text>
      </Card>
      <Card {...SIDE}>
        <SideTitle text="AIR HASIL SARINGAN" />
        <text x={SIDE.x + 26} y={SIDE.y + 92} fontSize={36} fontWeight={900} fill={o.label === 'Jernih' ? '#0369a1' : o.label === 'Agak keruh' ? '#b45309' : '#92400e'}>
          {fill > 0.3 ? o.label : '—'}
        </text>
        <Meter x={SIDE.x + 26} y={SIDE.y + 140} w={SIDE.w - 52} label="Kekeruhan tersisa" value={o.turbidity} text={`${Math.round(o.turbidity * 100)}%`} color="#92400e" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 204} w={SIDE.w - 52} label="Warna & bau tersisa" value={o.color} text={`${Math.round(o.color * 100)}%`} color="#475569" />
        {microView && (
          <MiniLens
            x={SIDE.x + SIDE.w / 2}
            y={SIDE.y + 420}
            r={120}
            t={t}
            title="Lensa: air hasil"
            fill="#eff6ff"
            ring="#0284c7"
            items={[
              { mol: 'H2O', n: 10 },
              { soot: true, n: Math.round(o.turbidity * 9) },
            ]}
          />
        )}
      </Card>
      <Chain steps={topic.chain} levels={levels} tone="good" />
    </g>
  );
};

/* -------------------------------------------------------------------- Aloi */

const Lattice: React.FC<{ x: number; y: number; kind: 'baja' | 'perunggu'; pct: number; pure: boolean; t: number; title: string }> = ({ x, y, kind, pct, pure, t, title }) => {
  const cols = 7;
  const rows = 5;
  const R = 22;
  const gx = R * 2.05;
  const host = kind === 'baja' ? 'Fe' : 'Cu';
  const nForeign = pure ? 0 : kind === 'baja' ? Math.round(pct * 5) : Math.round((pct / 20) * 9);
  // sliding: pure metal rows slip under the push, alloy rows are pinned
  const push = Math.sin(t * 1.4) * 0.5 + 0.5;
  const slip = pure ? push * gx * 0.9 : push * gx * 0.08 * Math.max(0, 1 - nForeign / 4);
  const foreignSites = new Set(Array.from({ length: nForeign }, (_, i) => Math.floor(rnd(i * 13.7 + (kind === 'baja' ? 1 : 2)) * cols * rows)));
  const w = cols * gx + 30;
  return (
    <g>
      <rect x={x - 15} y={y - 50} width={w} height={rows * gx + 74} rx={18} fill="#fff" stroke="#e2e8f0" strokeWidth={2} />
      <text x={x - 15 + w / 2} y={y - 22} fontSize={20} fontWeight={800} fill="#0f172a" textAnchor="middle">
        {title}
      </text>
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const i = r * cols + c;
          const dx = r < 2 ? slip : 0;
          const cx = x + c * gx + R + (r % 2) * 0 + dx;
          const cy = y + r * gx + R;
          if (kind === 'perunggu' && foreignSites.has(i))
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={R * 1.22} fill="#9ca3af" stroke="#374151" strokeWidth={2} />
                <text x={cx} y={cy + 7} fontSize={18} fontWeight={800} fill="#fff" textAnchor="middle">
                  Sn
                </text>
              </g>
            );
          return <Atom key={i} el={host} x={cx} y={cy} r={R} label />;
        }),
      )}
      {kind === 'baja' &&
        [...foreignSites].map((i) => {
          const r = Math.min(rows - 2, Math.floor(i / cols));
          const c = Math.min(cols - 2, i % cols);
          const dx = r < 2 ? slip : 0;
          return <Atom key={`c${i}`} el="C" x={x + c * gx + R + gx / 2 + dx} y={y + r * gx + R + gx / 2} r={R * 0.55} />;
        })}
      <path d={`M${x - 8} ${y + gx * 0.9} l ${-30} 0 m 10 -10 l -10 10 l 10 10`} stroke="#dc2626" strokeWidth={4} fill="none" transform={`translate(${30 + push * 10} 0) scale(-1 1) translate(${-2 * (x - 8) + 30} 0)`} />
      <text x={x - 15 + w / 2} y={y + rows * gx + 16} fontSize={17} fontWeight={700} fill={pure ? '#b91c1c' : '#15803d'} textAnchor="middle">
        {pure ? 'Lapisan atom mudah bergeser → lunak' : nForeign ? 'Atom asing mengunci lapisan → keras' : 'Belum ada atom asing'}
      </text>
    </g>
  );
};

const Aloi: React.FC = () => {
  const s = usePisahPick('alloy', 'alloyPct');
  const t = useClock();
  const o = alloyProps(s.alloy, s.alloyPct);
  const topic = topicById('aloi');
  const maxPct = s.alloy === 'baja' ? 2 : 20;
  return (
    <g>
      <IllustrationCard id="pisah-aloi" x={MAIN.x} y={MAIN.y} w={MAIN.w} h={250} />
      <Card x={MAIN.x} y={MAIN.y + 270} w={MAIN.w} h={MAIN.h - 270}>
        <Lattice x={MAIN.x + 40} y={MAIN.y + 350} kind={s.alloy} pct={s.alloyPct} pure t={t} title={s.alloy === 'baja' ? 'Besi murni (Fe)' : 'Tembaga murni (Cu)'} />
        <Lattice
          x={MAIN.x + 560}
          y={MAIN.y + 350}
          kind={s.alloy}
          pct={s.alloyPct}
          pure={false}
          t={t}
          title={s.alloy === 'baja' ? `Baja (Fe + ${String(s.alloyPct).replace('.', ',')}% C)` : `Perunggu (Cu + ${s.alloyPct}% Sn)`}
        />
      </Card>
      <Card {...SIDE}>
        <SideTitle text="SIFAT DIBANDING LOGAM MURNI" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 92} w={SIDE.w - 52} label="Kekerasan" value={(o.hardness - 1) / (s.alloy === 'baja' ? 3.2 : 2.4)} text={`${o.hardness.toFixed(1).replace('.', ',')}×`} color="#475569" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 156} w={SIDE.w - 52} label="Kelenturan (mudah ditempa)" value={o.ductility} text={`${Math.round(o.ductility * 100)}%`} color="#0284c7" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 220} w={SIDE.w - 52} label="Tahan karat" value={o.corrosion} text={`${Math.round(o.corrosion * 100)}%`} color="#16a34a" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 284} w={SIDE.w - 52} label={s.alloy === 'baja' ? 'Kadar karbon' : 'Kadar timah'} value={s.alloyPct / maxPct} text={`${String(s.alloyPct).replace('.', ',')}%`} color="#b45309" />
        <WrapText
          x={SIDE.x + 26}
          y={SIDE.y + 372}
          width={SIDE.w - 52}
          size={19}
          text={
            s.alloy === 'baja'
              ? 'Baja untuk jembatan, rangka gedung dan perkakas. Karbon terlalu banyak (>2%) membuat besi getas (besi tuang).'
              : 'Perunggu untuk medali, lonceng dan patung: lebih keras dan lebih tahan karat daripada tembaga murni.'
          }
        />
        <text x={SIDE.x + 26} y={SIDE.y + 540} fontSize={17} fontWeight={600} fill="#64748b">
          Ubah komposisi di Inspektor.
        </text>
      </Card>
      <Chain steps={topic.chain} levels={[1, s.alloyPct > 0 ? 1 : 0.2, s.alloyPct > 0 ? 1 : 0.2, s.alloyPct > 0 ? 1 : 0.2, s.alloyPct > 0 ? 1 : 0.2]} tone="good" />
    </g>
  );
};

/* ------------------------------------------------------------------ Oralit */

const Oralit: React.FC = () => {
  const ml = usePisah((s) => s.oralitMl);
  const t = useClock();
  const o = oralitState(ml);
  const topic = topicById('oralit');
  const glassFill = clamp01(ml / 500);
  const gx = 700;
  const gy = MAIN.y + 70;
  return (
    <g>
      <IllustrationCard id="pisah-oralit" x={MAIN.x} y={MAIN.y} w={620} h={MAIN.h} />
      <Card x={664} y={MAIN.y} w={390} h={MAIN.h}>
        <text x={690} y={MAIN.y + 40} fontSize={18} fontWeight={800} fill="#64748b" letterSpacing={1}>
          TAKARAN: 1 BUNGKUS
        </text>
        {/* measuring scale (UI chart) */}
        <rect x={gx} y={gy} width={120} height={440} rx={14} fill="#f8fafc" stroke="#94a3b8" strokeWidth={3} />
        <rect x={gx + 3} y={gy + 440 - 437 * glassFill} width={114} height={437 * glassFill} rx={10} fill={`rgba(56, 189, 248, ${0.25 + 0.35 * Math.min(1.5, o.rel) / 1.5})`} />
        {[100, 200, 300, 400, 500].map((v) => (
          <g key={v}>
            <line x1={gx + 120} x2={gx + 140} y1={gy + 440 - (v / 500) * 437} y2={gy + 440 - (v / 500) * 437} stroke="#475569" strokeWidth={2} />
            <text x={gx + 148} y={gy + 446 - (v / 500) * 437} fontSize={18} fontWeight={v === 200 ? 900 : 600} fill={v === 200 ? '#15803d' : '#475569'}>
              {v} mL{v === 200 ? ' ✓' : ''}
            </text>
          </g>
        ))}
        <rect x={gx - 8} y={gy + 440 - (250 / 500) * 437} width={136} height={(90 / 500) * 437} rx={8} fill="none" stroke="#16a34a" strokeWidth={3} strokeDasharray="8 6" />
        <text x={690} y={MAIN.y + 548} fontSize={24} fontWeight={900} fill={o.good ? '#15803d' : '#b91c1c'}>
          {o.label}
        </text>
        <text x={690} y={MAIN.y + 576} fontSize={17} fontWeight={600} fill="#475569">
          {ml} mL air · {o.rel.toFixed(2).replace('.', ',')}× kepekatan anjuran
        </text>
      </Card>
      <Card {...SIDE}>
        <SideTitle text="KOMPOSISI LARUTAN" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 86} w={SIDE.w - 52} label="Ion Na⁺" value={o.na / 150} text={`${Math.round(o.na)} mmol/L`} color={o.good ? '#16a34a' : '#dc2626'} />
        <Meter x={SIDE.x + 26} y={SIDE.y + 150} w={SIDE.w - 52} label="Glukosa" value={o.glucose / 150} text={`${Math.round(o.glucose)} mmol/L`} color={o.good ? '#16a34a' : '#dc2626'} />
        <text x={SIDE.x + 26} y={SIDE.y + 214} fontSize={17} fontWeight={600} fill="#64748b">
          Anjuran WHO: Na⁺ ±75 mmol/L, glukosa ±75 mmol/L
        </text>
        <MiniLens
          x={SIDE.x + SIDE.w / 2}
          y={SIDE.y + 410}
          r={128}
          t={t}
          title="Lensa: larutan oralit"
          fill="#eff6ff"
          items={[
            { mol: 'H2O', n: 9 },
            { mol: 'Na+', n: Math.max(1, Math.round(3 * o.rel)) },
            { mol: 'Cl-', n: Math.max(1, Math.round(3 * o.rel)) },
            { glucose: true, n: Math.max(1, Math.round(3 * o.rel)) },
          ]}
        />
      </Card>
      <Chain steps={topic.chain} levels={[1, 1, 1, o.good ? 1 : 0.35, o.good ? 1 : 0.2]} tone="good" />
    </g>
  );
};

/* ------------------------------------------------------------------- Pupuk */

const Pupuk: React.FC = () => {
  const dose = usePisah((s) => s.pupukDose);
  const t = useClock();
  const o = pupukState(dose);
  const a = useArtFit('pisah-kasus-tanaman', MAIN.x + 560, MAIN.y, 470, MAIN.h);
  const topic = topicById('pupuk');
  const pale = 1 - smooth(0.5, 2.5, dose);
  const sway = Math.sin(t * 1.2) * 1.5;
  return (
    <g>
      <IllustrationCard id="pisah-pupuk" x={MAIN.x} y={MAIN.y} w={530} h={MAIN.h} />
      <Card x={MAIN.x + 550} y={MAIN.y} w={MAIN.w - 550} h={MAIN.h}>
        {a ? (
          <g transform={`rotate(${sway} ${a.x(450)} ${a.y(1000)})`}>
            <ArtBase a={a} />
            <ArtLayer a={a} id="pucat" opacity={pale} />
            <ArtLayer a={a} id="terbakar" opacity={o.burn} />
          </g>
        ) : (
          <MissingArt x={MAIN.x + 560} y={MAIN.y} w={470} h={MAIN.h} set="pisah-kasus-tanaman" />
        )}
        <Tag x={MAIN.x + 790} y={MAIN.y + 40} text={`${String(dose).replace('.', ',')} mL/L · ${o.label}`} color={o.label === 'Dosis tepat' ? '#15803d' : '#b91c1c'} />
      </Card>
      <Card {...SIDE}>
        <SideTitle text="RESPONS TANAMAN" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 86} w={SIDE.w - 52} label="Pertumbuhan" value={o.growth} text={`${Math.round(o.growth * 100)}%`} color="#16a34a" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 150} w={SIDE.w - 52} label="Daun terbakar" value={o.burn} text={`${Math.round(o.burn * 100)}%`} color="#b45309" />
        <Meter x={SIDE.x + 26} y={SIDE.y + 214} w={SIDE.w - 52} label="Sisa pupuk terbawa ke sungai" value={o.runoff} text={`${Math.round(o.runoff * 100)}%`} color="#dc2626" />
        {/* dose curve (chart) */}
        <g transform={`translate(${SIDE.x + 40} ${SIDE.y + 300})`}>
          <rect x={0} y={0} width={420} height={200} fill="#f8fafc" stroke="#e2e8f0" />
          <rect x={(1.5 / 10) * 420} y={0} width={(3 / 10) * 420} height={200} fill="#dcfce7" />
          <path
            d={Array.from({ length: 41 }, (_, i) => {
              const d = (i / 40) * 10;
              return `${i ? 'L' : 'M'}${(d / 10) * 420} ${200 - pupukState(d).growth * 180}`;
            }).join(' ')}
            stroke="#16a34a"
            strokeWidth={4}
            fill="none"
          />
          <circle cx={(dose / 10) * 420} cy={200 - o.growth * 180} r={10} fill="#0f172a" />
          <text x={0} y={228} fontSize={17} fontWeight={600} fill="#475569">
            0
          </text>
          <text x={420} y={228} fontSize={17} fontWeight={600} fill="#475569" textAnchor="end">
            10 mL/L
          </text>
          <text x={(3 / 10) * 420} y={22} fontSize={17} fontWeight={700} fill="#15803d" textAnchor="middle">
            dosis anjuran
          </text>
        </g>
      </Card>
      <Chain steps={topic.chain} levels={[1, 1, o.burn < 0.5 ? 1 : 0.3, o.label === 'Dosis tepat' ? 1 : 0.3, o.runoff]} tone={o.runoff > 0.3 ? 'bad' : 'good'} />
    </g>
  );
};

export const StudiKasus: React.FC = () => {
  const topic = usePisah((s) => s.topic);
  const t = topicById(topic);
  return (
    <g>
      <Header t={t} />
      {topic === 'sungai' && <Sungai />}
      {topic === 'polusi_udara' && <Smog />}
      {topic === 'air_bersih' && <Saringan />}
      {topic === 'aloi' && <Aloi />}
      {topic === 'oralit' && <Oralit />}
      {topic === 'pupuk' && <Pupuk />}
    </g>
  );
};
