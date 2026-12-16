import React, { useId, useRef, useState } from 'react';
import { SheetItem, getSheet } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { AtomSprite, type El } from '../../kit/Molecule';

/* ============================================================================
 * Lensa Molekul (Micro-View) for the 1A stations. A generated magnifier frame
 * holds a circular window where atoms (generated spheres) are animated from a
 * "before" arrangement to an "after" arrangement:
 *   - chemical change: some bonds BREAK (red flash, fade) and new bonds FORM
 *     (green glow) → new molecules;
 *   - physical change: every bond stays, whole molecules only move apart /
 *     sink / spread.
 * Positions are in units of the atom radius `u` around the lens centre.
 * ========================================================================== */

type Bond = [number, number, (1 | 2)?];

export interface MicroAtom {
  el: El;
  a: [number, number];
  b: [number, number];
  /** charge / note printed under the atom */
  tag?: string;
}

export interface MicroScene {
  atoms: MicroAtom[];
  bondsA: Bond[];
  bondsB: Bond[];
  /** labels at the end (after): text + position (units) */
  labelsA?: Array<{ t: string; x: number; y: number }>;
  labelsB?: Array<{ t: string; x: number; y: number }>;
  /** extra sprites (e.g. a sand grain) moving a → b */
  props?: Array<{ set: string; id: string; a: [number, number]; b: [number, number]; size: number }>;
  /** jiggle amplitude (units) before / after (temperature feel) */
  jiggle?: [number, number];
  /** glow at the end (exothermic) */
  heat?: boolean;
  /** tint of the lens background before / after */
  bg?: [string, string];
}

const key = (i: number, j: number) => (i < j ? `${i}-${j}` : `${j}-${i}`);

/** Timeline of one cycle (0–1). */
function phases(q: number) {
  const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  return {
    breakA: ease((q - 0.18) / 0.14), // old bonds fade 0.18–0.32
    move: ease((q - 0.3) / 0.36), // atoms travel 0.30–0.66
    formB: ease((q - 0.62) / 0.14), // new bonds 0.62–0.76
  };
}

export const MicroLens: React.FC<{
  cx: number;
  cy: number;
  r: number;
  scene: MicroScene;
  /** idle: show "before"; run: loop before → after; done: show "after" */
  mode: 'idle' | 'run' | 'done';
  kind: 'kimia' | 'fisika';
  caption: string;
  /** atom radius in world units */
  u?: number;
  period?: number;
}> = ({ cx, cy, r, scene, mode, kind, caption, u = 20, period = 6.5 }) => {
  const clip = `lens-${useId().replace(/:/g, '')}`;
  const [t, setT] = useState(0);
  const tRef = useRef(0);
  useFrame((dt) => {
    tRef.current += dt;
    setT(tRef.current);
  });
  const q = mode === 'idle' ? 0 : mode === 'done' ? 1 : Math.min(1, ((t % period) / period) * 1.12);
  const ph = phases(q);
  const jig = scene.jiggle ? scene.jiggle[0] + (scene.jiggle[1] - scene.jiggle[0]) * ph.move : 0.06;
  const pos = scene.atoms.map((at, i) => {
    const x = at.a[0] + (at.b[0] - at.a[0]) * ph.move;
    const y = at.a[1] + (at.b[1] - at.a[1]) * ph.move;
    // molecules jiggle as a whole: group atoms by their bonded "after" partner index (cheap: use index parity)
    const jx = Math.sin(t * 5.2 + i * 1.7) * jig;
    const jy = Math.cos(t * 4.6 + i * 2.3) * jig;
    return [cx + (x + jx) * u, cy + (y + jy) * u] as const;
  });
  const setA = new Set(scene.bondsA.map(([i, j]) => key(i, j)));
  const setB = new Set(scene.bondsB.map(([i, j]) => key(i, j)));
  const bonds: Array<{ i: number; j: number; o: number; kind: 'keep' | 'break' | 'form' }> = [];
  scene.bondsA.forEach(([i, j, o = 1]) => bonds.push({ i, j, o, kind: setB.has(key(i, j)) ? 'keep' : 'break' }));
  scene.bondsB.forEach(([i, j, o = 1]) => !setA.has(key(i, j)) && bonds.push({ i, j, o, kind: 'form' }));
  const lensIt = getSheet('m1-timbangan')?.items.lensa;
  // lens hole in the generated frame: centre (245.5, 250) px, inner radius 191 px of a 616×640 sprite
  const frameScale = r / 191;
  const fw = (lensIt?.w ?? 616) * frameScale;
  const fh = (lensIt?.h ?? 640) * frameScale;
  const fx = cx - 245.5 * frameScale;
  const fy = cy - 250 * frameScale;
  const bg = scene.bg ? (q < 0.5 ? scene.bg[0] : scene.bg[1]) : kind === 'kimia' ? '#f5f3ff' : '#f0f9ff';
  const labels = q > 0.7 ? scene.labelsB : q < 0.25 ? scene.labelsA : undefined;
  const bondW = u * 0.22;
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r={r + 2} />
        </clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r + 4} fill={bg} />
      <g clipPath={`url(#${clip})`}>
        {scene.heat && ph.formB > 0 && <circle cx={cx} cy={cy} r={r * (0.4 + 0.6 * ph.formB)} fill="#fb923c" opacity={0.22 * (mode === 'done' ? 0.6 + 0.4 * Math.sin(t * 3) : 1)} />}
        {scene.props?.map((p, k) => (
          <SheetItem key={k} set={p.set} id={p.id} cx={cx + (p.a[0] + (p.b[0] - p.a[0]) * ph.move) * u} cy={cy + (p.a[1] + (p.b[1] - p.a[1]) * ph.move) * u} size={p.size * u} />
        ))}
        {bonds.map(({ i, j, o, kind: bk }, n) => {
          const A = pos[i];
          const B = pos[j];
          const op = bk === 'keep' ? 1 : bk === 'break' ? 1 - ph.breakA : ph.formB;
          if (op <= 0.01) return null;
          const dx = B[0] - A[0];
          const dy = B[1] - A[1];
          const L = Math.hypot(dx, dy) || 1;
          const nx = (-dy / L) * u * 0.17;
          const ny = (dx / L) * u * 0.17;
          const offs = o === 2 ? [-1, 1] : [0];
          const col = bk === 'break' ? (ph.breakA > 0.02 ? '#dc2626' : '#475569') : bk === 'form' ? (ph.formB < 0.98 ? '#16a34a' : '#475569') : '#475569';
          // a breaking bond splits in the middle
          const gap = bk === 'break' ? ph.breakA * 0.5 : 0;
          return (
            <g key={n} opacity={op}>
              {bk === 'form' && ph.formB < 1 && <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="#4ade80" strokeWidth={bondW * 3} strokeLinecap="round" opacity={0.45} />}
              {offs.map((f) =>
                gap > 0 ? (
                  <g key={f}>
                    <line x1={A[0] + nx * f} y1={A[1] + ny * f} x2={A[0] + dx * (0.5 - gap / 2) + nx * f} y2={A[1] + dy * (0.5 - gap / 2) + ny * f} stroke={col} strokeWidth={bondW} strokeLinecap="round" />
                    <line x1={B[0] + nx * f} y1={B[1] + ny * f} x2={B[0] - dx * (0.5 - gap / 2) + nx * f} y2={B[1] - dy * (0.5 - gap / 2) + ny * f} stroke={col} strokeWidth={bondW} strokeLinecap="round" />
                  </g>
                ) : (
                  <line key={f} x1={A[0] + nx * f} y1={A[1] + ny * f} x2={B[0] + nx * f} y2={B[1] + ny * f} stroke={col} strokeWidth={bondW} strokeLinecap="round" />
                ),
              )}
              {bk === 'break' && ph.breakA > 0.05 && ph.breakA < 0.95 && <path d={starPath((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, u * 0.55)} fill="#f97316" opacity={1 - ph.breakA} />}
            </g>
          );
        })}
        {pos
          .map((p, i) => ({ p, i }))
          .sort((m, n) => scene.atoms[m.i].el.localeCompare(scene.atoms[n.i].el))
          .map(({ p, i }) => (
            <g key={i}>
              <AtomSprite el={scene.atoms[i].el} cx={p[0]} cy={p[1]} r={u} label />
              {scene.atoms[i].tag && (
                <text x={p[0] + u * 0.9} y={p[1] - u * 0.75} fontSize={u * 0.8} fontWeight={800} fill="#0f172a" stroke="#fff" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
                  {scene.atoms[i].tag}
                </text>
              )}
            </g>
          ))}
        {labels?.filter((l) => l.t.length <= 14).map((l, k) => (
          <text key={k} x={cx + l.x * u} y={cy + l.y * u} textAnchor="middle" fontSize={19} fontWeight={800} fill="#0f172a" stroke="#ffffff" strokeWidth={4} style={{ paintOrder: 'stroke' }}>
            {l.t}
          </text>
        ))}
      </g>
      <clipPath id={`${clip}-ring`}>
        <circle cx={cx} cy={cy} r={r * 1.275} />
      </clipPath>
      {lensIt ? <image href={`${import.meta.env.BASE_URL}assets/layers/m1-timbangan/${lensIt.file}`} x={fx} y={fy} width={fw} height={fh} clipPath={`url(#${clip}-ring)`} /> : <circle cx={cx} cy={cy} r={r} fill="none" stroke="#312e81" strokeWidth={10} />}
      <g>
        <rect x={cx - r - 50} y={cy - r * 1.275 - 46} width={2 * r + 100} height={40} rx={20} fill={kind === 'kimia' ? '#6d28d9' : '#0369a1'} />
        <text x={cx} y={cy - r * 1.275 - 19} textAnchor="middle" fontSize={19} fontWeight={800} fill="#fff">
          {caption}
        </text>
      </g>
      {(() => {
        const long = (q > 0.7 ? scene.labelsB : scene.labelsA)?.filter((l) => l.t.length > 14).map((l) => l.t);
        if (!long?.length) return null;
        const yy = cy + r * 1.275 + (mode !== 'idle' ? 66 : 26);
        return (
          <text x={cx} y={yy} textAnchor="middle" fontSize={18} fontWeight={800} fill="#0f172a" stroke="#f8fafc" strokeWidth={5} style={{ paintOrder: 'stroke' }}>
            {long.join(' · ')}
          </text>
        );
      })()}
      {mode !== 'idle' && (
        <g>
          <rect x={cx - r - 50} y={cy + r * 1.275 + 8} width={2 * r + 100} height={36} rx={18} fill="#ffffff" stroke={kind === 'kimia' ? '#c4b5fd' : '#bae6fd'} strokeWidth={2} />
          <text x={cx} y={cy + r * 1.275 + 32} textAnchor="middle" fontSize={17.5} fontWeight={800} fill={kind === 'kimia' ? '#6d28d9' : '#0369a1'}>
            {kind === 'kimia' ? (q < 0.3 ? 'Ikatan lama…' : q < 0.62 ? 'Ikatan putus, atom berpindah' : 'Ikatan baru → zat baru!') : 'Molekul tetap utuh → tak ada zat baru'}
          </text>
        </g>
      )}
    </g>
  );
};

function starPath(x: number, y: number, R: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? R * 0.45 : R;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    pts.push(`${x + Math.cos(a) * rr},${y + Math.sin(a) * rr}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

/* ------------------------------------------------------------ scenes --- */

const at = (el: El, a: [number, number], b: [number, number], tag?: string): MicroAtom => ({ el, a, b, tag });

/** water molecule helper: O at (x,y), Hs at ±(0.95, 0.75) rotated by `rot` */
function water(x: number, y: number, bx: number, by: number, rot = 0, rotB = rot): MicroAtom[] {
  const r = (dx: number, dy: number, a: number): [number, number] => [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  const h1 = r(-0.95, 0.75, rot);
  const h2 = r(0.95, 0.75, rot);
  const h1b = r(-0.95, 0.75, rotB);
  const h2b = r(0.95, 0.75, rotB);
  return [at('O', [x, y], [bx, by]), at('H', [x + h1[0], y + h1[1]], [bx + h1b[0], by + h1b[1]]), at('H', [x + h2[0], y + h2[1]], [bx + h2b[0], by + h2b[1]])];
}
function waterBonds(base: number): Bond[] {
  return [
    [base, base + 1],
    [base, base + 2],
  ];
}

/** Mg + 2HCl → MgCl₂ + H₂ */
export const SC_GAS: MicroScene = {
  atoms: [
    at('Mg', [-3.4, 1.6], [0, 2.4], '2+'),
    at('H', [-0.2, -2.6], [-0.6, -3.1]),
    at('Cl', [1.5, -2.6], [-2.2, 2.4], '−'),
    at('H', [0.6, 0.8], [0.6, -3.1]),
    at('Cl', [2.3, 0.8], [2.2, 2.4], '−'),
  ],
  bondsA: [
    [1, 2],
    [3, 4],
  ],
  bondsB: [[1, 3]],
  labelsA: [
    { t: 'Mg', x: -3.4, y: 3.4 },
    { t: 'HCl', x: 1.9, y: -0.9 },
  ],
  labelsB: [
    { t: 'H₂ (gas baru)', x: 0, y: -4.4 },
    { t: 'MgCl₂', x: 0, y: 4.1 },
  ],
};

/** water boiling: liquid H₂O → vapour H₂O, every molecule intact */
export const SC_BOIL: MicroScene = {
  atoms: [...water(-1.5, 2.2, -2.8, -2.6, 0.2, -0.6), ...water(0.4, 2.6, 0.3, -0.3, -0.3, 0.9), ...water(2.0, 1.6, 2.9, -3.0, 0.5, -0.2), ...water(-0.6, 0.6, -1.2, 2.9, 2.6, 2.6)],
  bondsA: [...waterBonds(0), ...waterBonds(3), ...waterBonds(6), ...waterBonds(9)],
  bondsB: [...waterBonds(0), ...waterBonds(3), ...waterBonds(6), ...waterBonds(9)],
  jiggle: [0.08, 0.2],
  labelsA: [{ t: 'H₂O cair (rapat)', x: 0, y: -2.6 }],
  labelsB: [{ t: 'uap H₂O — tetap H₂O', x: 0, y: 4.5 }],
};

/** Pb²⁺ + 2NO₃⁻ + 2K⁺ + 2I⁻ → PbI₂(s) + 2K⁺ + 2NO₃⁻ */
function nitrate(x: number, y: number, bx: number, by: number): MicroAtom[] {
  return [at('N', [x, y], [bx, by]), at('O', [x, y - 1.25], [bx, by - 1.25]), at('O', [x - 1.1, y + 0.65], [bx - 1.1, by + 0.65]), at('O', [x + 1.1, y + 0.65], [bx + 1.1, by + 0.65])];
}
export const SC_ENDAPAN: MicroScene = {
  atoms: [
    at('Pb', [-2.6, -1.9], [0, 3.0], '2+'),
    ...nitrate(-3.0, 1.6, -3.2, -2.4),
    ...nitrate(-0.7, -0.2, 3.2, -2.4),
    at('K', [1.6, -2.7], [-1.0, -0.6], '+'),
    at('K', [3.4, 1.4], [1.2, -0.4], '+'),
    at('I', [1.0, 0.6], [-2.4, 3.0], '−'),
    at('I', [3.2, -1.0], [2.4, 3.0], '−'),
  ],
  bondsA: [
    [1, 2],
    [1, 3],
    [1, 4, 2],
    [5, 6],
    [5, 7],
    [5, 8, 2],
  ],
  bondsB: [
    [1, 2],
    [1, 3],
    [1, 4, 2],
    [5, 6],
    [5, 7],
    [5, 8, 2],
    [0, 11],
    [0, 12],
  ],
  labelsB: [{ t: 'PbI₂ padat (endapan kuning)', x: 0, y: 4.7 }],
  labelsA: [{ t: 'ion-ion bebas dalam air', x: 0, y: 4.5 }],
};

/** sand in water: grains + water, nothing changes except position */
export const SC_PASIR: MicroScene = {
  atoms: [...water(-2.6, -1.0, -2.6, -2.2, 0.3), ...water(2.4, -1.6, 2.6, -2.4, -0.5), ...water(-0.6, 2.6, -0.3, -0.4, 0.4, 0.9), ...water(2.6, 1.8, 1.0, -1.8, 2.0, 1.4)],
  bondsA: [...waterBonds(0), ...waterBonds(3), ...waterBonds(6), ...waterBonds(9)],
  bondsB: [...waterBonds(0), ...waterBonds(3), ...waterBonds(6), ...waterBonds(9)],
  props: [
    { set: 'm1-bahan', id: 'butir_pasir', a: [0, -2.4], b: [-1.6, 3.0], size: 2.6 },
    { set: 'm1-bahan', id: 'butir_pasir', a: [-2.6, 1.4], b: [1.4, 3.2], size: 2.1 },
  ],
  labelsB: [{ t: 'butir pasir (SiO₂) tetap utuh', x: 0, y: 4.9 }],
};

/** acidified permanganate: MnO₄⁻ + 8H⁺ (+5e⁻ dari asam oksalat) → Mn²⁺ + 4H₂O */
export const SC_KMNO4: MicroScene = {
  atoms: [
    at('Mn', [-1.6, 0], [0, 0]),
    at('O', [-1.6, -1.6], [-2.4, -2.4]),
    at('O', [-3.2, 0], [-3.2, 1.4]),
    at('O', [-1.6, 1.6], [0.6, 3.1]),
    at('O', [0, 0], [3.1, -0.9]),
    at('H', [1.6, -2.8], [-3.35, -1.9]),
    at('H', [2.8, -1.9], [-1.45, -1.9]),
    at('H', [1.9, 2.6], [-4.15, 1.9]),
    at('H', [3.3, 1.8], [-2.25, 1.9]),
    at('H', [0.8, 3.4], [-0.35, 3.6]),
    at('H', [3.6, -0.2], [1.55, 3.6]),
    at('H', [2.4, 0.4], [2.15, -0.4]),
    at('H', [0.6, -3.6], [4.05, -0.4]),
  ],
  bondsA: [
    [0, 1, 2],
    [0, 2, 2],
    [0, 3, 2],
    [0, 4],
  ],
  bondsB: [
    [1, 5],
    [1, 6],
    [2, 7],
    [2, 8],
    [3, 9],
    [3, 10],
    [4, 11],
    [4, 12],
  ],
  labelsA: [
    { t: 'MnO₄⁻ (ungu)', x: -1.8, y: 3.4 },
    { t: '8 H⁺', x: 2.3, y: -3.9 },
  ],
  labelsB: [{ t: 'Mn²⁺ (tak berwarna) + 4H₂O', x: 0, y: 5.1 }],
  bg: ['#f3e8ff', '#f8fafc'],
};

/** browning apple (simplified): katekol + O₂ → kuinon (cokelat) + H₂O₂ */
function ring(x: number, y: number, rr: number) {
  return Array.from({ length: 6 }, (_, i) => [x + Math.cos((i * Math.PI) / 3 + Math.PI / 6) * rr, y + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * rr] as [number, number]);
}
const R0 = ring(-1.2, 0.4, 1.6);
export const SC_APEL: MicroScene = {
  atoms: [
    ...R0.map((p) => at('C', p, p)),
    at('O', [R0[5][0] + 0.9, R0[5][1] - 1.1], [R0[5][0] + 0.9, R0[5][1] - 1.1]),
    at('O', [R0[0][0] + 1.4, R0[0][1] + 0.1], [R0[0][0] + 1.4, R0[0][1] + 0.1]),
    at('H', [R0[5][0] + 1.9, R0[5][1] - 1.7], [2.1, -3.0]),
    at('H', [R0[0][0] + 2.4, R0[0][1] + 0.7], [4.4, -1.4]),
    at('O', [2.8, -2.8], [2.4, -1.8]),
    at('O', [4.0, -2.0], [3.6, -1.4]),
  ],
  bondsA: [
    [0, 1],
    [1, 2, 2],
    [2, 3],
    [3, 4, 2],
    [4, 5],
    [5, 0, 2],
    [5, 6],
    [0, 7],
    [6, 8],
    [7, 9],
    [10, 11, 2],
  ],
  bondsB: [
    [0, 1],
    [1, 2, 2],
    [2, 3],
    [3, 4, 2],
    [4, 5],
    [5, 0],
    [5, 6, 2],
    [0, 7, 2],
    [8, 10],
    [10, 11],
    [11, 9],
  ],
  labelsA: [
    { t: 'katekol (sel apel)', x: -1.2, y: 3.4 },
    { t: 'O₂ udara', x: 3.4, y: -3.6 },
  ],
  labelsB: [{ t: 'kuinon → pigmen cokelat', x: -0.4, y: 3.6 }],
  bg: ['#fffbeb', '#fef3c7'],
};

/** syrup dilution: dye molecules spread out, unchanged */
function dye(x: number, y: number, bx: number, by: number): MicroAtom[] {
  return [at('C', [x, y], [bx, by]), at('C', [x + 1.5, y], [bx + 1.5, by]), at('O', [x - 1.4, y - 0.4], [bx - 1.4, by - 0.4]), at('O', [x + 2.9, y + 0.4], [bx + 2.9, by + 0.4])];
}
function dyeBonds(b: number): Bond[] {
  return [
    [b, b + 1, 2],
    [b, b + 2],
    [b + 1, b + 3],
  ];
}
export const SC_SIRUP: MicroScene = {
  atoms: [...dye(-1.4, -0.8, -3.4, -2.6), ...dye(-0.9, 1.0, 0.6, 2.6), ...water(2.6, -2.8, 2.9, -1.0, 0.3), ...water(-2.4, 2.8, -3.4, 1.2, -0.4)],
  bondsA: [...dyeBonds(0), ...dyeBonds(4), ...waterBonds(8), ...waterBonds(11)],
  bondsB: [...dyeBonds(0), ...dyeBonds(4), ...waterBonds(8), ...waterBonds(11)],
  labelsA: [{ t: 'zat warna rapat', x: 0, y: 3.2 }],
  labelsB: [{ t: 'zat warna sama, hanya menyebar', x: 0, y: 4.6 }],
  bg: ['#fee2e2', '#fff1f2'],
};

/** CaO + H₂O → Ca(OH)₂ (+ kalor) */
export const SC_SUHU: MicroScene = {
  atoms: [at('Ca', [-2.8, 0.4], [0, 0.4]), at('O', [-0.7, 0.4], [-1.9, 0.4]), at('O', [2.0, -0.6], [1.9, 0.4]), at('H', [1.05, 0.15], [-2.8, -0.2]), at('H', [2.95, 0.15], [2.8, -0.2])],
  bondsA: [
    [2, 3],
    [2, 4],
  ],
  bondsB: [
    [1, 3],
    [2, 4],
  ],
  labelsA: [
    { t: 'CaO', x: -1.8, y: 2.6 },
    { t: 'H₂O', x: 2.0, y: 2.0 },
  ],
  labelsB: [{ t: 'Ca(OH)₂ + kalor', x: 0, y: 3.0 }],
  jiggle: [0.06, 0.26],
  heat: true,
};

/** hot water + cold water: molecules only share their motion */
export const SC_CAMPUR: MicroScene = {
  atoms: [...water(-3.0, -1.5, -0.8, -2.4, 0.2, 1.4), ...water(-2.4, 1.6, 2.6, 0.2, -0.6, 0.3), ...water(2.0, -1.8, -2.8, 0.6, 0.4, -0.5), ...water(2.8, 1.4, 0.4, 2.6, 1.6, 2.4)],
  bondsA: [...waterBonds(0), ...waterBonds(3), ...waterBonds(6), ...waterBonds(9)],
  bondsB: [...waterBonds(0), ...waterBonds(3), ...waterBonds(6), ...waterBonds(9)],
  labelsA: [
    { t: 'panas', x: -2.6, y: 3.9 },
    { t: 'dingin', x: 2.6, y: 3.9 },
  ],
  labelsB: [{ t: 'H₂O bercampur, tetap H₂O', x: 0, y: 4.5 }],
  jiggle: [0.2, 0.14],
  bg: ['#fff7ed', '#f0f9ff'],
};
