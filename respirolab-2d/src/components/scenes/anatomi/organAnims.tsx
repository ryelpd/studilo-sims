import React from 'react';
import type { OrganId } from '../../../data/organs';
import { Particle } from '../../canvas/parts';
import { TISSUE } from '../../../theme';
import noseManifest from '../../../data/layers/anim-hidung.json';
import throatManifest from '../../../data/layers/anim-faring.json';
import bronkusManifest from '../../../data/layers/anim-bronkus.json';

/* ============================================================================
 * Small vector animations for each organ, drawn in a 680 × 300 local box.
 * `t` is time in seconds.
 * ========================================================================== */

const W = 680;
const H = 300;
const TXT = { fontSize: 19, fontWeight: 700 } as const;

const Label: React.FC<{ x: number; y: number; children: React.ReactNode; color?: string; anchor?: 'start' | 'middle' | 'end'; size?: number }> = ({
  x,
  y,
  children,
  color = '#0f172a',
  anchor = 'start',
  size = 19,
}) => (
  <text x={x} y={y} fontSize={size} fontWeight={700} fill={color} textAnchor={anchor} paintOrder="stroke" stroke="#fff" strokeWidth={5} strokeLinejoin="round">
    {children}
  </text>
);

type Pt = readonly [number, number];
const along = (pts: readonly Pt[], u: number): Pt => {
  const segs = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let d = Math.min(1, Math.max(0, u)) * segs.reduce((x, y) => x + y, 0);
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const f = segs[i] ? Math.min(1, d / segs[i]) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    }
    d -= segs[i];
  }
  return pts[pts.length - 1];
};
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));


/* 1 — nasal cavity: hairs trap dust, mucus catches the fine dust, capillaries warm the air.
 * Nano Banana 3 layer set "anim-hidung" (1600 × 686); channel bounds measured from its masks. */
const NOSE = `${import.meta.env.BASE_URL}assets/layers/anim-hidung/`;
const NS = W / 1600; // art → box scale
const NY0 = 34; // box y of art row 60
const nx = (px: number) => px * NS;
const ny = (py: number) => (py - 60) * NS + NY0;
// free air channel (art px): x, top (lo) and bottom (hi), from the rongga/lendir masks
const NCH: readonly (readonly [number, number, number])[] = [
  [0, 222, 478], [540, 232, 470], [610, 235, 476], [660, 228, 384], [710, 250, 386], [760, 302, 416], [810, 324, 477],
  [860, 327, 483], [910, 296, 403], [960, 216, 381], [1010, 252, 390], [1060, 307, 424], [1110, 326, 474], [1160, 325, 479],
  [1210, 220, 389], [1260, 225, 373], [1310, 273, 386], [1360, 313, 425], [1410, 321, 462], [1460, 226, 465], [1600, 236, 460],
];
const channel = (x: number): [number, number] => {
  const i = Math.max(0, NCH.findIndex((c) => c[0] > x) - 1);
  const a = NCH[Math.min(i, NCH.length - 1)];
  const b = NCH[Math.min(i + 1, NCH.length - 1)];
  const f = b[0] === a[0] ? 0 : clamp01((x - a[0]) / (b[0] - a[0]));
  return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
};
// first hair the dust meets in each lane (art px y → x), from the rambut masks
const HAIR_HIT: Record<number, number> = { 250: 62, 270: 65, 290: 67, 310: 172, 330: 260, 390: 162, 410: 85, 430: 69, 450: 58 };
const DUST_LANES = [250, 290, 330, 350, 370, 410, 450, 310, 270, 390, 430, 360];
/** Where a dust grain moving straight along `y` first touches mucus (fine dust that slipped through the hairs). */
const mucusStop = (y: number): number => {
  for (let x = 560; x < 1600; x += 6) {
    const [lo, hi] = channel(x);
    if (y < lo + 10 || y > hi - 10) return x;
  }
  return 1600;
};
const MUCUS_STOP = Object.fromEntries(DUST_LANES.map((y) => [y, mucusStop(y)]));
const mixHex = (a: string, b: string, f: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * f)).join(',')})`;
};
const warmth = (px: number) => clamp01((px - 520) / 900);

const Hidung: React.FC<{ t: number }> = ({ t }) => {
  const sway = Math.sin(t * 2.6) * 4; // degrees of skew for the hairs
  const glow = 0.55 + 0.45 * (Math.sin(t * 3.2) + 1) / 2;
  const artY = ny(60);
  const artH = 560 * NS;
  return (
    <g>
      <defs>
        <clipPath id="nose-crop">
          <rect x={0} y={artY} width={W} height={artH} rx={12} />
        </clipPath>
        <filter id="nose-heat" x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation={5} />
        </filter>
        <linearGradient id="nose-temp" x1="0" x2="1">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset="0.35" stopColor="#93c5fd" />
          <stop offset="1" stopColor="#fb923c" />
        </linearGradient>
      </defs>
      <g clipPath="url(#nose-crop)">
        <image href={`${NOSE}base.webp`} x={0} y={ny(0)} width={W} height={686 * NS} preserveAspectRatio="none" />
        {/* warm blood in the capillaries */}
        <image href={`${NOSE}kapiler.webp`} {...layerBox(NOSE_L.kapiler)} filter="url(#nose-heat)" opacity={0.7 * glow} />
        <image href={`${NOSE}kapiler.webp`} {...layerBox(NOSE_L.kapiler)} opacity={0.6 + 0.4 * glow} />
        <image href={`${NOSE}lendir.webp`} {...layerBox(NOSE_L.lendir)} opacity={0.75 + 0.25 * Math.sin(t * 1.7)} />
        {/* air: cold & dry on the left, warm & humid on the right */}
        {Array.from({ length: 30 }, (_, k) => {
          const px = ((t * 150 + k * 57) % 1700) - 50;
          const lane = (k * 0.618) % 1;
          const [lo, hi] = channel(px);
          const py = lo + 18 + (hi - lo - 36) * lane + Math.sin(t * 3 + k) * 5;
          const w = warmth(px);
          return <circle key={k} cx={nx(px)} cy={ny(py)} r={4.6} fill={mixHex('#93c5fd', '#fb923c', w)} stroke="#fff" strokeWidth={1.4} opacity={0.95} />;
        })}
        {/* dust: big grains caught by hairs, fine grains caught by mucus and swept along */}
        {DUST_LANES.map((y, k) => {
          const P = 5.5;
          const u = ((t / P + k * 0.29) % 1 + 1) % 1;
          const hit = HAIR_HIT[y];
          const stop = hit ?? MUCUS_STOP[y];
          const travel = stop + 40;
          const x = -40 + Math.min(1, u / 0.45) * travel;
          const stuck = u >= 0.45;
          const drift = stuck && !hit ? (u - 0.45) * 60 : 0;
          const o = u > 0.85 ? (1 - u) / 0.15 : 1;
          const fine = !hit;
          return <Particle key={k} kind="dust" x={nx(Math.min(x, stop) + drift)} y={ny(y)} r={fine ? 8 : 12} opacity={o} />;
        })}
        {/* hairs sway (rooted on the walls) */}
        <g transform={`translate(0 ${ny(205)}) skewX(${sway}) translate(0 ${-ny(205)})`}>
          <image href={`${NOSE}rambut_atas.webp`} {...layerBox(NOSE_L.rambut_atas)} />
        </g>
        <g transform={`translate(0 ${ny(500)}) skewX(${-sway}) translate(0 ${-ny(500)})`}>
          <image href={`${NOSE}rambut_bawah.webp`} {...layerBox(NOSE_L.rambut_bawah)} />
        </g>
      </g>
      {/* temperature strip */}
      <rect x={0} y={4} width={W} height={6} rx={3} fill="url(#nose-temp)" />
      <Label x={4} y={28} size={15} color="#1d4ed8">
        Udara luar: dingin · kering · berdebu
      </Label>
      <Label x={W - 4} y={28} size={15} color="#c2410c" anchor="end">
        Udara bersih · lembap · ±37 °C
      </Label>
      {/* callouts below */}
      {(
        [
          [290, 500, 'Rambut hidung menyaring debu', '#78350f', 6, 'start'],
          [985, 388, 'Lendir menangkap debu halus', '#a16207', W / 2 + 10, 'middle'],
          [1420, 545, 'Kapiler menghangatkan', '#b91c1c', W - 4, 'end'],
        ] as const
      ).map(([px, py, text, color, lx, anchor]) => (
        <g key={text}>
          <line x1={nx(px)} y1={ny(py)} x2={nx(px)} y2={278} stroke={color} strokeWidth={2} strokeDasharray="4 3" />
          <circle cx={nx(px)} cy={ny(py)} r={4} fill={color} stroke="#fff" strokeWidth={1.5} />
          <Label x={lx} y={294} size={15} color={color} anchor={anchor}>
            {text}
          </Label>
        </g>
      ))}
    </g>
  );
};

type LayerRec = { bbox: number[] };
const NOSE_L = Object.fromEntries((noseManifest as { layers: (LayerRec & { id: string })[] }).layers.map((l) => [l.id, l])) as Record<string, LayerRec>;
const layerBox = (l: LayerRec) => ({ x: nx(l.bbox[0]), y: ny(l.bbox[1]), width: l.bbox[2] * NS, height: l.bbox[3] * NS, preserveAspectRatio: 'none' as const });

/* 2 — pharynx: epiglottis upright while breathing, folded over the larynx while swallowing.
 * Nano Banana 3 set "anim-faring" (900 × 1200): plate without epiglottis/bolus + the two
 * isolated parts; the epiglottis turns about its hinge, the bolus slides down the oesophagus. */
const THROAT = `${import.meta.env.BASE_URL}assets/layers/anim-faring/`;
const TS = 300 / 920; // art crop y 230…1150
const tx = (px: number) => (px - 60) * TS + 4;
const ty = (py: number) => (py - 230) * TS;
const EPI_HINGE: Pt = [455, 802];
const AIR_ROUTE: Pt[] = [[110, 418], [230, 345], [400, 330], [500, 392], [515, 520], [520, 660], [508, 770], [505, 850], [522, 960], [545, 1120]];
const FOOD_ROUTE: Pt[] = [[370, 492], [440, 540], [505, 600], [528, 700], [560, 770], [586, 830], [600, 950], [622, 1110]];
const CYCLE = 9; // s: 0–4.5 breathing, 4.5–9 swallowing

const Faring: React.FC<{ t: number }> = ({ t }) => {
  const c = ((t % CYCLE) + CYCLE) % CYCLE;
  const swallowing = c >= 4.5;
  const s = c - 4.5; // seconds into the swallow
  // epiglottis: closes over 0.5 s, stays shut while the bolus passes, reopens at the end
  const close = swallowing ? ease(clamp01(s / 0.5)) * (1 - ease(clamp01((s - 3.7) / 0.5))) : 0;
  const ang = 62 * close;
  const food = swallowing ? clamp01((s - 0.3) / 3.3) : 0;
  const [bx, by] = along(FOOD_ROUTE, ease(food));
  const bolus = (throatManifest as { layers: (LayerRec & { id: string })[] }).layers.find((l) => l.id === 'bolus')!.bbox;
  const epi = (throatManifest as { layers: (LayerRec & { id: string })[] }).layers.find((l) => l.id === 'epiglotis')!.bbox;
  const squash = 1 - 0.25 * Math.sin(Math.PI * clamp01((food - 0.35) / 0.65)); // squeezed through the oesophagus
  const accent = swallowing ? '#d97706' : '#0284c7';
  return (
    <g>
      <defs>
        <clipPath id="throat-crop">
          <rect x={0} y={0} width={tx(860)} height={300} rx={12} />
        </clipPath>
      </defs>
      <g clipPath="url(#throat-crop)">
        <image href={`${THROAT}polos.webp`} x={tx(0)} y={ty(0)} width={900 * TS} height={1200 * TS} preserveAspectRatio="none" />
        {/* air flows only while breathing */}
        {Array.from({ length: 16 }, (_, k) => {
          const u = ((t * 0.32 + k / 16) % 1 + 1) % 1;
          const [x, y] = along(AIR_ROUTE, u);
          const o = swallowing ? 0.18 : u < 0.05 ? u / 0.05 : u > 0.94 ? (1 - u) / 0.06 : 1;
          return <circle key={k} cx={tx(x)} cy={ty(y)} r={4.2} fill="#38bdf8" stroke="#fff" strokeWidth={1.4} opacity={o} />;
        })}
        {/* food bolus */}
        <g opacity={food >= 0.98 ? 0 : 1} transform={`translate(${tx(bx)} ${ty(by)}) scale(${1 / squash} ${squash})`}>
          <image href={`${THROAT}bolus.webp`} x={-bolus[2] * TS / 2} y={-bolus[3] * TS / 2} width={bolus[2] * TS} height={bolus[3] * TS} />
        </g>
        {/* epiglottis on its hinge */}
        <g transform={`rotate(${ang} ${tx(EPI_HINGE[0])} ${ty(EPI_HINGE[1])})`}>
          <image href={`${THROAT}epiglotis.webp`} x={tx(epi[0])} y={ty(epi[1])} width={epi[2] * TS} height={epi[3] * TS} />
        </g>
        {close > 0.05 && <circle cx={tx(505)} cy={ty(805)} r={14} fill="none" stroke="#d97706" strokeWidth={2.5} opacity={close} strokeDasharray="4 3" />}
      </g>

      {/* labels between the picture and the status card */}
      {(
        [
          [528, 610, 'Faring', 60, '#7c3aed'],
          [500, 700, 'Epiglotis', 120, '#be185d'],
          [540, 1010, 'Laring → trakea', 210, '#0369a1'],
          [612, 1060, 'Kerongkongan', 252, '#b45309'],
        ] as const
      ).map(([px, py, text, ly, color]) => (
        <g key={text}>
          <line x1={tx(px)} y1={ty(py)} x2={286} y2={ly - 5} stroke={color} strokeWidth={1.8} strokeDasharray="4 3" />
          <circle cx={tx(px)} cy={ty(py)} r={3.5} fill={color} stroke="#fff" strokeWidth={1.2} />
          <Label x={290} y={ly} size={15} color={color}>
            {text}
          </Label>
        </g>
      ))}

      {/* status card */}
      <rect x={440} y={14} width={232} height={176} rx={16} fill={swallowing ? '#fffbeb' : '#f0f9ff'} stroke={accent} strokeWidth={2.5} />
      <text x={458} y={46} fontSize={22} fontWeight={800} fill={swallowing ? '#92400e' : '#075985'}>
        {swallowing ? 'Menelan' : 'Bernapas'}
      </text>
      {(swallowing
        ? ['Epiglotis menutup laring', 'Makanan: mulut → faring', '→ kerongkongan', 'Napas berhenti sejenak']
        : ['Epiglotis tegak, laring terbuka', 'Udara: hidung → faring', '→ laring → trakea', 'Kerongkongan tertutup']
      ).map((line, i) => (
        <text key={i} x={458} y={76 + i * 26} fontSize={15} fontWeight={600} fill="#334155">
          {line}
        </text>
      ))}
      {/* cycle timeline */}
      <g>
        <rect x={440} y={212} width={114} height={10} rx={5} fill="#bae6fd" />
        <rect x={558} y={212} width={114} height={10} rx={5} fill="#fde68a" />
        <circle cx={440 + (c / CYCLE) * 232} cy={217} r={8} fill="#fff" stroke={accent} strokeWidth={3} />
        <text x={497} y={244} fontSize={13} fontWeight={700} fill="#0369a1" textAnchor="middle">
          bernapas
        </text>
        <text x={615} y={244} fontSize={13} fontWeight={700} fill="#b45309" textAnchor="middle">
          menelan
        </text>
      </g>
      <g>
        <circle cx={452} cy={272} r={5} fill="#38bdf8" stroke="#fff" strokeWidth={1.4} />
        <text x={464} y={277} fontSize={13} fontWeight={600} fill="#334155">
          udara
        </text>
        <image href={`${THROAT}bolus.webp`} x={516} y={262} width={22} height={19} />
        <text x={544} y={277} fontSize={13} fontWeight={600} fill="#334155">
          makanan
        </text>
      </g>
    </g>
  );
};

/* 3 — larynx: vocal cords open for breathing, vibrating when speaking */
const Laring: React.FC<{ t: number }> = ({ t }) => {
  const speaking = Math.floor(t / 3.5) % 2 === 1;
  const vib = speaking ? 3 * Math.sin(t * 60) : 0;
  const open = speaking ? 6 : 52;
  return (
    <g>
      <ellipse cx={250} cy={150} rx={170} ry={128} fill={TISSUE.cartilage} stroke={TISSUE.cartilageLine} strokeWidth={3} />
      <ellipse cx={250} cy={150} rx={130} ry={98} fill="#7f1d1d" opacity={0.85} />
      {/* cords: hinge at front (top), open at back (bottom) */}
      <path d={`M 250 60 L ${250 - open - vib} 240 L ${250 - open - 22 - vib} 240 L 236 60 Z`} fill="#fef2f2" stroke="#e11d48" strokeWidth={2.5} />
      <path d={`M 250 60 L ${250 + open + vib} 240 L ${250 + open + 22 + vib} 240 L 264 60 Z`} fill="#fef2f2" stroke="#e11d48" strokeWidth={2.5} />
      {speaking &&
        [0, 1, 2].map((k) => {
          const r = 30 + (((t * 120 + k * 40) % 120) as number);
          return <path key={k} d={`M ${470} ${150 - r * 0.6} q ${r * 0.4} ${r * 0.6} 0 ${r * 1.2}`} fill="none" stroke="#7c3aed" strokeWidth={4} opacity={1 - (r - 30) / 120} />;
        })}
      {!speaking &&
        Array.from({ length: 6 }, (_, k) => {
          const y = 240 - ((t * 120 + k * 40) % 200);
          return <circle key={k} cx={250 + ((k % 3) - 1) * 18} cy={y} r={6} fill="#38bdf8" stroke="#fff" strokeWidth={1.5} />;
        })}
      <rect x={490} y={70} width={180} height={110} rx={18} fill={speaking ? '#ede9fe' : '#e0f2fe'} stroke={speaking ? '#7c3aed' : '#0284c7'} strokeWidth={2.5} />
      <Label x={580} y={112} anchor="middle" color={speaking ? '#5b21b6' : '#075985'}>
        {speaking ? 'Bersuara' : 'Bernapas'}
      </Label>
      <text x={580} y={146} fontSize={15} fontWeight={600} fill="#334155" textAnchor="middle">
        {speaking ? 'Pita suara rapat & bergetar' : 'Pita suara terbuka lebar'}
      </text>
      <Label x={250} y={296} anchor="middle" color="#e11d48">
        Pita suara (tampak atas)
      </Label>
    </g>
  );
};

/* 4 — trachea: ciliated epithelium sweeping mucus + dust upward */
const Trakea: React.FC<{ t: number }> = ({ t }) => {
  const cells = 12;
  const cw = W / cells;
  return (
    <g>
      {/* mucus layer moving right = "up" toward the pharynx */}
      <path d={`M 0 70 ${Array.from({ length: 17 }, (_, k) => `Q ${k * 40 + 20 - ((t * 40) % 40)} ${62 + 5 * Math.sin(k)} ${k * 40 + 40 - ((t * 40) % 40)} 70`).join(' ')} L ${W} 120 L 0 120 Z`} fill="#fef08a" opacity={0.75} />
      {Array.from({ length: 8 }, (_, k) => {
        const x = ((t * 40 + k * 90) % 720) - 20;
        return <Particle key={k} kind={k % 3 === 0 ? 'tar' : 'dust'} x={x} y={88 + (k % 3) * 9} r={k % 3 === 0 ? 7 : 12} />;
      })}
      {/* cilia */}
      {Array.from({ length: cells * 6 }, (_, k) => {
        const x = 6 + k * (W / (cells * 6));
        const a = 0.5 * Math.sin(t * 2 * Math.PI * 1.6 - x * 0.03);
        return <line key={k} x1={x} y1={168} x2={x + 46 * Math.sin(a)} y2={168 - 46 * Math.cos(a)} stroke="#be185d" strokeWidth={3} strokeLinecap="round" />;
      })}
      {/* epithelial cells */}
      {Array.from({ length: cells }, (_, k) => (
        <g key={k}>
          <rect x={k * cw + 2} y={168} width={cw - 4} height={108} rx={12} fill="#fbcfe8" stroke={TISSUE.lungLine} strokeWidth={2} />
          <ellipse cx={k * cw + cw / 2} cy={232} rx={13} ry={18} fill="#a78bfa" />
        </g>
      ))}
      <Label x={10} y={40} color="#a16207">
        Lendir menangkap debu
      </Label>
      <Label x={W - 10} y={40} anchor="end" color="#0f172a">
        disapu ke atas, menuju faring →
      </Label>
      <Label x={10} y={154} color="#be185d" size={17}>
        Silia
      </Label>
      <Label x={10} y={296} color="#6d28d9" size={17}>
        Sel epitel bersilia
      </Label>
    </g>
  );
};

/* 5 — bronchial tree and lobes.
 * Nano Banana 3 set "anim-bronkus" (1200 × 900): colour-coded lobes cut out of the base by
 * scripts/segment_lobes.py; air routes traced on the bronchial tree of that picture. */
const BRONK = `${import.meta.env.BASE_URL}assets/layers/anim-bronkus/`;
const BS = 300 / 790; // art crop y 60…850, x 170…1030
const BX0 = (W - 860 * BS) / 2;
const bxp = (px: number) => (px - 170) * BS + BX0;
const byp = (py: number) => (py - 60) * BS;
const TRUNK: Pt[] = [[600, 70], [600, 330]];
const R_MAIN: Pt[] = [...TRUNK, [545, 355], [500, 382]];
const L_MAIN: Pt[] = [...TRUNK, [650, 350], [692, 382]];
type Lobe = 'kanan_atas' | 'kanan_tengah' | 'kanan_bawah' | 'kiri_atas' | 'kiri_bawah';
const BRANCHES: { pts: Pt[]; lobe: Lobe }[] = [
  { pts: [...R_MAIN, [470, 330], [455, 270], [425, 200]], lobe: 'kanan_atas' },
  { pts: [...R_MAIN, [420, 362], [340, 360], [296, 382]], lobe: 'kanan_atas' },
  { pts: [...R_MAIN, [466, 450], [380, 470], [292, 496]], lobe: 'kanan_tengah' },
  { pts: [...R_MAIN, [466, 450], [446, 530], [360, 570], [302, 610]], lobe: 'kanan_tengah' },
  { pts: [...R_MAIN, [466, 450], [446, 530], [432, 600], [424, 690]], lobe: 'kanan_bawah' },
  { pts: [...L_MAIN, [730, 330], [750, 270], [760, 205]], lobe: 'kiri_atas' },
  { pts: [...L_MAIN, [760, 368], [830, 332]], lobe: 'kiri_atas' },
  { pts: [...L_MAIN, [740, 420], [820, 420], [890, 410]], lobe: 'kiri_atas' },
  { pts: [...L_MAIN, [740, 420], [770, 500], [842, 530], [884, 562]], lobe: 'kiri_bawah' },
  { pts: [...L_MAIN, [740, 420], [770, 500], [790, 580], [800, 670]], lobe: 'kiri_bawah' },
];
const LOBE_SEQ: Lobe[] = ['kanan_atas', 'kanan_tengah', 'kanan_bawah', 'kiri_atas', 'kiri_bawah'];
const LOBE_INFO: Record<Lobe, { name: string; dot: string; glow: string }> = {
  kanan_atas: { name: 'Lobus atas', dot: '#f9a8d4', glow: '#db2777' },
  kanan_tengah: { name: 'Lobus tengah', dot: '#fdba74', glow: '#ea580c' },
  kanan_bawah: { name: 'Lobus bawah', dot: '#c4b5fd', glow: '#7c3aed' },
  kiri_atas: { name: 'Lobus atas', dot: '#f9a8d4', glow: '#db2777' },
  kiri_bawah: { name: 'Lobus bawah', dot: '#c4b5fd', glow: '#7c3aed' },
};
type BLayer = { id: string; file: string; bbox: number[] };
const B_L = Object.fromEntries((bronkusManifest as { layers: BLayer[] }).layers.map((l) => [l.id, l])) as Record<string, BLayer>;
const bImg = (l: BLayer, extra: React.SVGProps<SVGImageElement> = {}) => (
  <image href={`${BRONK}${l.file}`} x={bxp(l.bbox[0])} y={byp(l.bbox[1])} width={l.bbox[2] * BS} height={l.bbox[3] * BS} preserveAspectRatio="none" {...extra} />
);

const LobeColumn: React.FC<{ x: number; title: string; count: string; lobes: Lobe[]; active: Lobe; anchor: 'start' | 'end' }> = ({ x, title, count, lobes, active, anchor }) => {
  const right = anchor === 'end';
  return (
    <g>
      <text x={x} y={24} fontSize={13} fontWeight={800} letterSpacing={1} fill="#64748b" textAnchor={anchor}>
        {title}
      </text>
      <text x={x} y={58} fontSize={30} fontWeight={800} fill="#0f172a" textAnchor={anchor}>
        {count}
      </text>
      {lobes.map((l, i) => {
        const on = l === active;
        const info = LOBE_INFO[l];
        const y = 82 + i * 28;
        const w = 124;
        const rx = right ? x - w : x;
        return (
          <g key={l}>
            <rect x={rx} y={y} width={w} height={22} rx={11} fill={on ? info.glow : '#fff'} stroke={on ? info.glow : '#e2e8f0'} strokeWidth={1.5} />
            <circle cx={rx + 12} cy={y + 11} r={6} fill={info.dot} stroke={on ? '#fff' : '#cbd5e1'} strokeWidth={1.5} />
            <text x={rx + 24} y={y + 16} fontSize={13} fontWeight={700} fill={on ? '#fff' : '#334155'}>
              {info.name}
            </text>
          </g>
        );
      })}
    </g>
  );
};

const Bronkus: React.FC<{ t: number }> = ({ t }) => {
  const step = Math.floor((((t / 2.2) % 5) + 5) % 5);
  const active = LOBE_SEQ[step];
  const pulse = 0.55 + 0.45 * Math.sin(t * 4);
  return (
    <g>
      <defs>
        <filter id="lobe-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feMorphology in="SourceAlpha" operator="dilate" radius={2.2} result="fat" />
          <feFlood floodColor={LOBE_INFO[active].glow} />
          <feComposite in2="fat" operator="in" result="ring" />
          <feComponentTransfer in="SourceGraphic" result="lit">
            <feFuncR type="linear" slope={1.05} />
            <feFuncG type="linear" slope={1.05} />
            <feFuncB type="linear" slope={1.05} />
          </feComponentTransfer>
          <feFlood floodColor={LOBE_INFO[active].glow} floodOpacity={0.22} />
          <feComposite in2="SourceAlpha" operator="in" result="tint" />
          <feMerge>
            <feMergeNode in="ring" />
            <feMergeNode in="lit" />
            <feMergeNode in="tint" />
          </feMerge>
        </filter>
      </defs>
      {bImg({ id: 'base', file: 'base.webp', bbox: [0, 0, 1200, 900] })}
      {/* dim the other lobes a touch so the active one reads */}
      {LOBE_SEQ.filter((l) => l !== active).map((l) => (
        <g key={l} opacity={0.35}>
          {bImg(B_L[l], { style: { filter: 'grayscale(0.6) brightness(1.08)' } })}
        </g>
      ))}
      <g opacity={0.75 + 0.25 * pulse}>{bImg(B_L[active], { filter: 'url(#lobe-glow)' })}</g>
      {bImg(B_L.cabang)}
      {bImg(B_L.jantung)}
      {/* air down the tree; branches into the highlighted lobe carry brighter air */}
      {Array.from({ length: 30 }, (_, k) => {
        const br = BRANCHES[k % BRANCHES.length];
        const u = ((t / 3.4 + k * 0.173) % 1 + 1) % 1;
        const [x, y] = along(br.pts, u);
        const hot = br.lobe === active;
        const o = u < 0.05 ? u / 0.05 : u > 0.9 ? (1 - u) / 0.1 : 1;
        return <circle key={k} cx={bxp(x)} cy={byp(y)} r={hot ? 4.4 : 3.4} fill={hot ? '#0284c7' : '#7dd3fc'} stroke="#fff" strokeWidth={1.3} opacity={o * (hot ? 1 : 0.75)} />;
      })}

      <LobeColumn x={8} title="PARU KANAN" count="3 lobus" lobes={['kanan_atas', 'kanan_tengah', 'kanan_bawah']} active={active} anchor="start" />
      <LobeColumn x={W - 8} title="PARU KIRI" count="2 lobus" lobes={['kiri_atas', 'kiri_bawah']} active={active} anchor="end" />

      {/* tree labels */}
      <Label x={bxp(600) + 20} y={byp(130)} size={14} color="#78350f">
        Trakea
      </Label>
      {(
        [
          [[525, 366], 8, 196, 'Bronkus kanan:', 'pendek, lebar, tegak', 'start'],
          [[672, 366], W - 8, 152, 'Bronkus kiri:', 'lebih panjang & mendatar', 'end'],
          [[300, 382], 8, 250, 'Bronkiolus:', 'cabang halus tanpa', 'start'],
          [[640, 630], W - 8, 206, 'Takik jantung', 'ruang untuk jantung', 'end'],
        ] as const
      ).map(([[px, py], lx, ly, a1, a2, anchor]) => {
        const ex = anchor === 'start' ? lx + 128 : lx - 150;
        return (
          <g key={a1}>
            <line x1={bxp(px)} y1={byp(py)} x2={ex} y2={ly - 4} stroke="#92400e" strokeWidth={1.5} strokeDasharray="4 3" />
            <circle cx={bxp(px)} cy={byp(py)} r={3.5} fill="#92400e" stroke="#fff" strokeWidth={1.2} />
            <text x={lx} y={ly} fontSize={13} fontWeight={800} fill="#78350f" textAnchor={anchor}>
              {a1}
            </text>
            <text x={lx} y={ly + 16} fontSize={12.5} fontWeight={600} fill="#475569" textAnchor={anchor}>
              {a2}
            </text>
            {a1 === 'Bronkiolus:' && (
              <text x={lx} y={ly + 31} fontSize={12.5} fontWeight={600} fill="#475569" textAnchor={anchor}>
                cincin tulang rawan
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
};

/* 6 — pleura: two layers sliding over each other with fluid between */
const Pleura: React.FC<{ t: number }> = ({ t }) => {
  const k = (1 - Math.cos(t * 1.4)) / 2;
  const rx = 170 + 26 * k;
  const ry = 110 + 14 * k;
  return (
    <g>
      <rect x={20} y={10} width={W - 40} height={280} rx={40} fill="#fde7d6" stroke="#d4a27f" strokeWidth={3} />
      <ellipse cx={300} cy={150} rx={214} ry={136} fill="#ede9fe" stroke="#7c3aed" strokeWidth={5} />
      <ellipse cx={300} cy={150} rx={rx + 10} ry={ry + 10} fill="#bfdbfe" opacity={0.75} />
      <ellipse cx={300} cy={150} rx={rx} ry={ry} fill={TISSUE.lung} stroke="#a78bfa" strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + k * 0.25;
        return <circle key={i} cx={300 + rx * Math.cos(a)} cy={150 + ry * Math.sin(a)} r={4} fill="#7c3aed" />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <rect key={i} x={300 + 214 * Math.cos(a) - 4} y={150 + 136 * Math.sin(a) - 4} width={8} height={8} fill="#5b21b6" />;
      })}
      <Label x={540} y={60}>
        Pleura parietal
      </Label>
      <Label x={540} y={84} color="#475569" size={15}>
        (melapisi dinding dada)
      </Label>
      <Label x={540} y={140} color="#1d4ed8">
        Cairan pleura
      </Label>
      <Label x={540} y={200} color="#6d28d9">
        Pleura viseral
      </Label>
      <Label x={540} y={224} color="#475569" size={15}>
        (melekat pada paru)
      </Label>
      <Label x={300} y={156} anchor="middle" color={TISSUE.lungLine}>
        Paru-paru
      </Label>
    </g>
  );
};

/* 7 — alveolus: O₂ into the capillary, CO₂ out.
 * Background and red blood cells are the Nano Banana 3 layer art
 * (difusi-alveolus base, klinik-darah eritrosit); the routes below are traced
 * on that picture in its own pixel space (1600 × 686). */
const ALV_ART = `${import.meta.env.BASE_URL}assets/layers/difusi-alveolus/base.webp`;
const RBC_ART = `${import.meta.env.BASE_URL}assets/layers/klinik-darah/eritrosit.webp`;
const AS = W / 1520; // crop x 40…1560, y 30…650 of the art → 680 × 277
const ax = (px: number) => (px - 40) * AS;
const ay = (py: number) => (py - 30) * AS + 1;
const LUMEN = { y0: 510, y1: 578, yc: 544 }; // capillary lumen (art px)
const FLOW = 120; // blood speed, art px / s
const TOP: Pt = [812, 20];
const NECK: Pt = [812, 118];
/** Air routes from the bronchiole to a sac floor (last point sits on the membrane). */
const ROUTES: Pt[][] = [
  [TOP, NECK, [744, 166], [704, 236], [705, 400], [705, 466]],
  [TOP, NECK, [880, 166], [918, 236], [915, 400], [915, 466]],
  [TOP, NECK, [744, 166], [660, 200], [600, 230]],
  [TOP, NECK, [880, 166], [970, 200], [1040, 230]],
];
/** Closed sacs in this cut: their air is already inside. */
const POCKETS: Pt[][] = [
  [[504, 370], [500, 420], [504, 458]],
  [[1138, 360], [1134, 415], [1138, 456]],
];
const EXCHANGE_X = [504, 705, 915, 1138];

type Mol = { x: number; y: number; o: number; r: number };

/** One O₂ molecule: bronchiole → sac → membrane → plasma → bound to Hb. */
const o2At = (t: number, k: number): Mol | null => {
  const P = 7.5;
  const u = ((t / P + k * 0.137) % 1 + 1) % 1;
  const route = k % 5 === 4 ? POCKETS[(k >> 2) % 2] : ROUTES[k % 4];
  const toFloor = route.length > 3 && route[route.length - 1][1] > 440;
  const w = Math.sin(t * 2.3 + k * 1.7) * 9; // diffusion wobble
  if (!toFloor) {
    // stays in an upper sac (air simply fills it) or a closed pocket that does reach the floor
    const pocket = route.length === 3 && route[0][1] > 300;
    if (!pocket) {
      const [x, y] = along(route, ease(clamp01(u / 0.55)));
      return { x: x + w, y: y + w * 0.6, o: u < 0.06 ? u / 0.06 : u > 0.85 ? (1 - u) / 0.15 : 1, r: 1 };
    }
    if (u < 0.6) {
      const [x, y] = along(route, ease(u / 0.6));
      return { x: x + w * (1 - u / 0.6), y, o: u < 0.08 ? u / 0.08 : 1, r: 1 };
    }
  } else if (u < 0.6) {
    const [x, y] = along(route, ease(u / 0.6));
    return { x: x + w * (1 - u / 0.6), y, o: u < 0.04 ? u / 0.04 : 1, r: 1 };
  }
  const fx = route[route.length - 1][0];
  if (u < 0.7) {
    // crossing the respiratory membrane (alveolus wall + capillary wall)
    const f = ease((u - 0.6) / 0.1);
    return { x: fx, y: 462 + (LUMEN.yc - 462) * f, o: 1, r: 1 };
  }
  // carried with the plasma, then taken up by haemoglobin
  const v = (u - 0.7) * P;
  const f = clamp01((u - 0.82) / 0.18);
  return { x: fx + v * FLOW, y: LUMEN.yc + Math.sin(v * 3 + k) * 10, o: 1 - f, r: 1 - 0.5 * f };
};

/** One CO₂ molecule: plasma → membrane → sac → out through the bronchiole. */
const co2At = (t: number, k: number): Mol | null => {
  const P = 8;
  const u = ((t / P + k * 0.191 + 0.4) % 1 + 1) % 1;
  const pocket = k % 3 === 2;
  const route = pocket ? POCKETS[k % 2] : ROUTES[k % 2];
  const fx = route[route.length - 1][0];
  if (u < 0.22) {
    const v = (0.22 - u) * P;
    return { x: fx - v * FLOW, y: LUMEN.yc + Math.cos(v * 3 + k) * 10, o: clamp01(u / 0.05), r: 1 };
  }
  if (u < 0.32) {
    const f = ease((u - 0.22) / 0.1);
    return { x: fx, y: LUMEN.yc + (462 - LUMEN.yc) * f, o: 1, r: 1 };
  }
  const w = Math.sin(t * 2.1 + k * 2.3) * 9;
  if (pocket) {
    const [x, y] = along([...route].reverse(), ease(clamp01((u - 0.32) / 0.35)));
    return { x: x + w, y: y + w * 0.5, o: u > 0.8 ? clamp01((0.95 - u) / 0.15) : 1, r: 1 };
  }
  const [x, y] = along([...route].reverse(), ease((u - 0.32) / 0.68));
  return { x: x + w * (1 - u), y, o: u > 0.93 ? (1 - u) / 0.07 : 1, r: 1 };
};

const Alveolus: React.FC<{ t: number }> = ({ t }) => {
  const rbcs = Array.from({ length: 7 }, (_, k) => {
    const span = 1520 + 240;
    const x = ((t * FLOW + k * (span / 7)) % span) - 80;
    const sat = clamp01((x - 430) / (1180 - 430));
    return { k, x, sat };
  });
  const o2 = Array.from({ length: 22 }, (_, k) => o2At(t, k)).filter((m): m is Mol => !!m);
  const co2 = Array.from({ length: 10 }, (_, k) => co2At(t, k)).filter((m): m is Mol => !!m);
  const R = 15 * AS; // molecule size in box units ≈ 6.7
  return (
    <g>
      <defs>
        <clipPath id="alv-crop">
          <rect x={0} y={1} width={W} height={620 * AS} rx={14} />
        </clipPath>
        <filter id="alv-deoxy" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0.42 0 0 0 0.04  0 0.22 0.04 0 0.01  0.12 0.06 0.5 0 0.08  0 0 0 1 0" />
        </filter>
        <linearGradient id="alv-plasma" x1="0" x2="1">
          <stop offset="0" stopColor="#6d28d9" stopOpacity={0.22} />
          <stop offset="0.45" stopColor="#be123c" stopOpacity={0.1} />
          <stop offset="1" stopColor="#dc2626" stopOpacity={0.22} />
        </linearGradient>
        <radialGradient id="alv-pulse">
          <stop offset="0" stopColor="#fde047" stopOpacity={0.75} />
          <stop offset="1" stopColor="#fde047" stopOpacity={0} />
        </radialGradient>
      </defs>

      <g clipPath="url(#alv-crop)">
        <image href={ALV_ART} x={ax(0)} y={ay(0)} width={1600 * AS} height={686 * AS} preserveAspectRatio="none" />
        {/* blood: deoxygenated (left) → oxygenated (right) */}
        <rect x={0} y={ay(LUMEN.y0)} width={W} height={(LUMEN.y1 - LUMEN.y0) * AS} fill="url(#alv-plasma)" style={{ mixBlendMode: 'multiply' }} />
        {/* exchange zones on the respiratory membrane */}
        {EXCHANGE_X.map((x, i) => {
          const p = (Math.sin(t * 2.4 - i * 0.9) + 1) / 2;
          return <ellipse key={x} cx={ax(x)} cy={ay(488)} rx={40 * AS + p * 6} ry={14} fill="url(#alv-pulse)" opacity={0.5 + 0.5 * p} />;
        })}
        {rbcs.map(({ k, x, sat }) => {
          const w = 100 * AS;
          const h = 70 * AS;
          const cx = ax(x);
          const cy = ay(LUMEN.yc);
          const seats = Math.round(sat * 4);
          return (
            <g key={k}>
              <image href={RBC_ART} x={cx - w / 2} y={cy - h / 2} width={w} height={h} filter="url(#alv-deoxy)" />
              <image href={RBC_ART} x={cx - w / 2} y={cy - h / 2} width={w} height={h} opacity={sat} />
              {Array.from({ length: seats }, (_, j) => (
                <Particle key={j} kind="o2" x={cx - w * 0.28 + j * w * 0.19} y={cy - h * 0.05 + (j % 2 ? 4 : -4)} r={R * 0.72} />
              ))}
              {sat < 0.3 && <Particle kind="co2" x={cx} y={cy - h * 0.55} r={R * 0.7} opacity={1 - sat / 0.3} />}
            </g>
          );
        })}
        {co2.map((m, i) => (
          <Particle key={`c${i}`} kind="co2" x={ax(m.x)} y={ay(m.y)} r={R * m.r} opacity={m.o} />
        ))}
        {o2.map((m, i) => (
          <Particle key={`o${i}`} kind="o2" x={ax(m.x)} y={ay(m.y)} r={R * m.r} opacity={m.o} />
        ))}
        {/* blood flow direction */}
        <path d={`M ${W - 52} ${ay(LUMEN.yc)} l 34 0 m -10 -8 l 10 8 l -10 8`} fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        <path d={`M ${W - 52} ${ay(LUMEN.yc)} l 34 0 m -10 -8 l 10 8 l -10 8`} fill="none" stroke="#991b1b" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <rect x={0} y={1} width={W} height={620 * AS} rx={14} fill="none" stroke="#e2e8f0" strokeWidth={2} />

      {/* legend (top-left tissue) */}
      <g>
        <rect x={8} y={8} width={196} height={60} rx={12} fill="#fff" fillOpacity={0.88} stroke="#e2e8f0" />
        <Particle kind="o2" x={28} y={26} r={8} />
        <Label x={44} y={32} size={15} color="#0369a1">
          O₂ masuk ke darah ↓
        </Label>
        <Particle kind="co2" x={28} y={52} r={8} />
        <Label x={44} y={58} size={15} color="#334155">
          CO₂ keluar ke alveolus ↑
        </Label>
      </g>
      <Label x={ax(812) + 34} y={22} size={14} color="#9d174d">
        ↕ dari/ke bronkiolus
      </Label>
      <Label x={ax(1040)} y={ay(150)} size={14} color="#9d174d" anchor="middle">
        alveolus
      </Label>
      <Label x={W - 8} y={74} size={14} color="#475569" anchor="end">
        Udara alveolus:
      </Label>
      <Label x={W - 8} y={92} size={14} color="#0369a1" anchor="end">
        O₂ tinggi
      </Label>
      <Label x={W - 8} y={110} size={14} color="#334155" anchor="end">
        CO₂ rendah
      </Label>

      {/* capillary caption */}
      <Label x={4} y={293} size={14} color="#6d28d9">
        ◀ dari jantung: miskin O₂
      </Label>
      <Label x={W / 2} y={293} size={14} color="#64748b" anchor="middle">
        kapiler · dinding 1 lapis sel
      </Label>
      <Label x={W - 4} y={293} size={14} color="#b91c1c" anchor="end">
        kaya O₂ → ke jantung ▶
      </Label>
    </g>
  );
};

export const ORGAN_ANIMS: Record<OrganId, React.FC<{ t: number }>> = {
  hidung: Hidung,
  faring: Faring,
  laring: Laring,
  trakea: Trakea,
  bronkus: Bronkus,
  pleura: Pleura,
  alveolus: Alveolus,
};

export const ANIM_TITLE: Record<OrganId, string> = {
  hidung: 'Penyaringan & penghangatan udara',
  faring: 'Epiglotis saat bernapas vs menelan',
  laring: 'Pita suara saat bernapas vs bersuara',
  trakea: 'Gerak silia menyapu debu ke atas',
  bronkus: 'Percabangan & jumlah lobus',
  pleura: 'Pleura ganda saat paru mengembang',
  alveolus: 'Pertukaran O₂ dan CO₂',
};

export const ANIM_BOX = { w: W, h: H, TXT };
