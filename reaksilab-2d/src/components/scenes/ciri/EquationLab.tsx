import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SheetItem, getSheet } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { parseFormula, SvgFormula } from '../../chem/Formula';
import { Vessel, vesselGeom } from '../../kit/Vessel';
import { AtomSprite, Molecule, type El } from '../../kit/Molecule';
import { useUi } from '../../../store/uiStore';
import { currentCoefs, setCiri, setCoef, useCiri, type EqInspect, type EqPart } from '../../../store/ciriStore';
import { COEF_MAX, COEF_MIN, STATE_INFO, balanceReport, getReaction, subscriptLesson, type Reaction } from '../../../science/ciri';
import { M1_MOLECULES, specExtent } from './molecules';
import { NamePill, Shadow, SmallBoard, Tray, WhiteBoard, smallBoardInner, whiteBoardInner, type Box } from './kit';
import { BENCH, LabBackdrop, StandItem } from '../../kit/LabBench';

/* ============================================================================
 * Sub-Lab 1B — Dekoder Reaktan, Produk & Penyetaraan, on the shared lab bench:
 *   wall left : generated whiteboard with the interactive equation
 *               (coefficients ±, click-to-inspect parts, padlocked indices)
 *   wall right: small whiteboard with the reaction / clicked-part notes
 *               (locked index demo)
 *   bench left: the active test tube standing in a rack (or the Bunsen flame)
 *   bench mid : molecule models laid out in a tray, count = coefficient
 *   bench right: Timbangan Jumlah Atom (generated balance, atoms on its pans)
 * ========================================================================== */

const F = 62; // equation font size (world units)

/* ------------------------------------------------------- text measuring --- */

let ctx: CanvasRenderingContext2D | null = null;
let family = 'sans-serif';
function measure(text: string, size: number, weight = 700): number {
  if (typeof document === 'undefined') return text.length * size * 0.6;
  if (!ctx) {
    ctx = document.createElement('canvas').getContext('2d');
    family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  }
  if (!ctx) return text.length * size * 0.6;
  ctx.font = `${weight} ${size}px ${family}`;
  return ctx.measureText(text).width;
}

/** re-measure once the web font is ready */
function useFontsReady() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => live && setN((k) => k + 1));
    return () => {
      live = false;
    };
  }, []);
  return n;
}

/* --------------------------------------------------------- layout model --- */

interface TokBox {
  kind: 'el' | 'sub' | 'txt';
  v: string;
  x: number;
  w: number;
  tok: number;
}
interface SpeciesBox {
  sp: number;
  side: 'L' | 'R';
  x0: number;
  coefX: number;
  toks: TokBox[];
  stateX: number;
  stateW: number;
  x1: number;
}
interface EqLayout {
  species: SpeciesBox[];
  plus: Array<{ x: number; side: 'L' | 'R' }>;
  arrow: { x0: number; x1: number };
  width: number;
}

const COEF_W = 66;
const GAP = 14;

function layoutEquation(rx: Reaction): EqLayout {
  const all = [...rx.reactants.map((s) => ({ s, side: 'L' as const })), ...rx.products.map((s) => ({ s, side: 'R' as const }))];
  const species: SpeciesBox[] = [];
  const plus: EqLayout['plus'] = [];
  let x = 0;
  let arrow = { x0: 0, x1: 0 };
  all.forEach(({ s, side }, i) => {
    if (i > 0) {
      if (side === 'R' && all[i - 1].side === 'L') {
        arrow = { x0: x + 10, x1: x + 130 };
        x += 140;
      } else {
        plus.push({ x: x + 30, side });
        x += 60;
      }
    }
    const x0 = x;
    const coefX = x;
    x += COEF_W + GAP;
    const toks: TokBox[] = [];
    parseFormula(s.f).forEach((t, k) => {
      const size = t.t === 'sub' ? F * 0.62 : F;
      const w = measure(t.v, size, 800);
      toks.push({ kind: t.t === 'sub' ? 'sub' : t.t === 'el' ? 'el' : 'txt', v: t.v, x, w, tok: k });
      x += w + (t.t === 'sub' ? 2 : 0);
    });
    const stateW = measure(`(${s.state})`, F * 0.5, 700);
    const stateX = x + 4;
    x = stateX + stateW;
    species.push({ sp: i, side, x0, coefX, toks, stateX, stateW, x1: x });
  });
  return { species, plus, arrow, width: x };
}

/* ------------------------------------------------------------ the lab --- */

export const EquationLab: React.FC = () => {
  const reactionId = useCiri((s) => s.reactionId);
  const coefsKey = useCiri((s) => currentCoefs(s).join(','));
  const inspect = useCiri((s) => s.inspect);
  const fontsN = useFontsReady();
  const rx = getReaction(reactionId);
  const coefs = coefsKey.split(',').map(Number);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lay = useMemo(() => layoutEquation(rx), [rx, fontsN]);
  const rep = balanceReport(rx, coefs);
  return (
    <g>
      <LabBackdrop />
      {/* a few lab things stored on the wall shelf */}
      <StandItem set="lab-alat" id="kotak_sarung" cx={130} bottom={BENCH.shelf} size={110} />
      <StandItem set="lab-alat" id="tisu" cx={270} bottom={BENCH.shelf} size={104} />
      <StandItem set="m1-papan" id="kacamata" cx={1460} bottom={BENCH.shelf} size={118} />
      <ComponentCard rx={rx} inspect={inspect} coefs={coefs} />
      <EquationCard rx={rx} lay={lay} coefs={coefs} inspect={inspect} balanced={rep.balanced} simplest={rep.simplest} />
      <ActiveTube rx={rx} />
      <MoleculeCard rx={rx} coefs={coefs} inspect={inspect} />
      <AtomScale rx={rx} coefs={coefs} />
    </g>
  );
};

/* ----------------------------------------------------------- equation --- */

/** the big whiteboard on the wall (equation) and its writing area */
const EQB: Box = { x: 14, y: 296, w: 1066, h: 284 };
const EQI = whiteBoardInner(EQB);
const BTN_R = 17;

/** scale + baseline that fit the equation (and its ± buttons / bracket labels) on the whiteboard */
function eqFrame(lay: EqLayout) {
  const s = Math.min(0.86, (EQI.w - 40) / lay.width);
  const ox = EQI.x + (EQI.w - lay.width * s) / 2;
  const zoneTop = EQI.y + 46;
  const zoneH = EQI.y + EQI.h - 2 - zoneTop;
  const topOff = 60 * s + 2 * BTN_R + 6;
  // world offsets below the baseline: "−" buttons, bracket line, bracket label
  const btnBot = 12 * s + 2 * BTN_R + 6;
  const brk = Math.max(62 * s, btnBot + 4);
  const lbl = Math.max(94 * s, brk + 28);
  const botOff = lbl + 4;
  const base = zoneTop + (zoneH - topOff - botOff) / 2 + topOff;
  return { s, ox, base, brk: brk / s, lbl: lbl / s };
}

const sideTint = (side: 'L' | 'R') => (side === 'L' ? '#0ea5e9' : '#f59e0b');

function isLit(inspect: EqInspect | null, sp: SpeciesBox, nr: number) {
  if (!inspect) return false;
  if (inspect.part === 'reaktan') return sp.side === 'L';
  if (inspect.part === 'produk') return sp.side === 'R';
  void nr;
  return false;
}

const EquationCard: React.FC<{ rx: Reaction; lay: EqLayout; coefs: number[]; inspect: EqInspect | null; balanced: boolean; simplest: boolean }> = ({ rx, lay, coefs, inspect, balanced, simplest }) => {
  const { s: scale, ox, base, brk, lbl } = eqFrame(lay);
  const nr = rx.reactants.length;
  const pick = (part: EqPart, sp?: number, tok?: number) => (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    setCiri({ inspect: { part, sp, tok } });
  };
  const L = lay.species.filter((s) => s.side === 'L');
  const R = lay.species.filter((s) => s.side === 'R');
  const span = (arr: SpeciesBox[]) => ({ x0: arr[0].x0, x1: arr[arr.length - 1].x1 });
  const sl = span(L);
  const sr = span(R);
  const litL = inspect?.part === 'reaktan';
  const litR = inspect?.part === 'produk';
  const pillW = balanced && !simplest ? 300 : 200;
  const wx = (x: number) => ox + x * scale;
  return (
    <g>
      <ellipse cx={EQB.x + EQB.w / 2} cy={EQB.y + EQB.h + 2} rx={EQB.w * 0.46} ry={6} fill="#0f172a" opacity={0.06} pointerEvents="none" />
      <WhiteBoard {...EQB} />
      <text x={EQI.x + 18} y={EQI.y + 28} fontSize={16} fontWeight={800} fill="#475569" letterSpacing={1} pointerEvents="none">
        PERSAMAAN KIMIA — ketuk setiap bagian
      </text>
      <g transform={`translate(${EQI.x + EQI.w - 14} ${EQI.y + 22})`} pointerEvents="none">
        <rect x={-pillW} y={-17} width={pillW} height={34} rx={17} fill={balanced ? '#dcfce7' : '#fef3c7'} stroke={balanced ? '#16a34a' : '#d97706'} strokeWidth={2} />
        <text x={-pillW / 2} y={6} textAnchor="middle" fontSize={17} fontWeight={800} fill={balanced ? '#15803d' : '#b45309'}>
          {balanced ? (simplest ? '✓ Setara' : '✓ Setara (bisa disederhanakan)') : 'Belum setara'}
        </text>
      </g>
      <g transform={`translate(${ox} ${base}) scale(${scale}) translate(0 ${-base})`}>
        <g>
          {/* side brackets */}
          {[
            { s: sl, lit: litL, side: 'L' as const, label: 'REAKTAN', part: 'reaktan' as EqPart },
            { s: sr, lit: litR, side: 'R' as const, label: 'PRODUK', part: 'produk' as EqPart },
          ].map(({ s, lit, side, label, part }) => (
            <g key={side} onPointerDown={pick(part)} style={{ cursor: 'pointer' }}>
              <rect x={s.x0 - 12} y={base - 98} width={s.x1 - s.x0 + 24} height={98 + brk} rx={20} fill={sideTint(side)} opacity={lit ? 0.12 : 0} />
              <path d={`M ${s.x0} ${base + brk} v 10 H ${s.x1} v -10`} fill="none" stroke={sideTint(side)} strokeWidth={lit ? 4 : 2.5} opacity={lit ? 1 : 0.6} />
              <text x={(s.x0 + s.x1) / 2} y={base + lbl} textAnchor="middle" fontSize={Math.max(18, 16 / scale)} fontWeight={800} fill={sideTint(side)} letterSpacing={1.5}>
                {label} ({side === 'L' ? 'kiri panah' : 'kanan panah'})
              </text>
            </g>
          ))}
          {/* arrow */}
          <g onPointerDown={pick('panah')} style={{ cursor: 'pointer' }}>
            <rect x={lay.arrow.x0 - 6} y={base - 52} width={lay.arrow.x1 - lay.arrow.x0 + 12} height={60} rx={14} fill={inspect?.part === 'panah' ? '#ede9fe' : 'transparent'} />
            <line x1={lay.arrow.x0} y1={base - 20} x2={lay.arrow.x1 - 14} y2={base - 20} stroke="#0f172a" strokeWidth={5} strokeLinecap="round" />
            <path d={`M ${lay.arrow.x1 - 22} ${base - 34} L ${lay.arrow.x1} ${base - 20} L ${lay.arrow.x1 - 22} ${base - 6} Z`} fill="#0f172a" />
          </g>
          {lay.plus.map((p, i) => (
            <g key={i} onPointerDown={pick('plus')} style={{ cursor: 'pointer' }}>
              <rect x={p.x - 24} y={base - 52} width={48} height={60} rx={12} fill={inspect?.part === 'plus' ? '#ede9fe' : 'transparent'} />
              <text x={p.x} y={base} textAnchor="middle" fontSize={F} fontWeight={700} fill="#334155">
                +
              </text>
            </g>
          ))}
          {lay.species.map((sp) => {
            const s = sp.sp < nr ? rx.reactants[sp.sp] : rx.products[sp.sp - nr];
            const c = coefs[sp.sp];
            const coefLit = inspect?.part === 'koefisien' && (inspect.sp === undefined || inspect.sp === sp.sp);
            const stateLit = inspect?.part === 'wujud' && inspect.sp === sp.sp;
            const lit = isLit(inspect, sp, nr);
            return (
              <g key={sp.sp}>
                {/* coefficient box (the ± buttons are drawn unscaled below) */}
                <g>
                  <rect x={sp.coefX} y={base - 60} width={COEF_W} height={72} rx={14} fill={coefLit ? '#ede9fe' : '#f8fafc'} stroke={coefLit ? '#7c3aed' : '#cbd5e1'} strokeWidth={coefLit ? 3.5 : 2} onPointerDown={pick('koefisien', sp.sp)} style={{ cursor: 'pointer' }} />
                  <text x={sp.coefX + COEF_W / 2} y={base} textAnchor="middle" fontSize={F} fontWeight={800} fill={c === 1 ? '#94a3b8' : '#6d28d9'} pointerEvents="none">
                    {c}
                  </text>
                </g>
                {/* formula tokens */}
                <g onPointerDown={pick(sp.side === 'L' ? 'reaktan' : 'produk', sp.sp)} style={{ cursor: 'pointer' }}>
                  <rect x={sp.toks[0].x - 4} y={base - 58} width={sp.toks[sp.toks.length - 1].x + sp.toks[sp.toks.length - 1].w - sp.toks[0].x + 8} height={76} fill="transparent" />
                  {sp.toks
                    .filter((t) => t.kind !== 'sub')
                    .map((t) => (
                      <text key={t.tok} x={t.x} y={base} fontSize={F} fontWeight={800} fill={lit ? sideTint(sp.side) : '#0f172a'} pointerEvents="none">
                        {t.v}
                      </text>
                    ))}
                </g>
                {sp.toks
                  .filter((t) => t.kind === 'sub')
                  .map((t) => {
                    const subLit = inspect?.part === 'indeks' && inspect.sp === sp.sp && inspect.tok === t.tok;
                    return (
                      <g key={t.tok} onPointerDown={pick('indeks', sp.sp, t.tok)} style={{ cursor: 'pointer' }}>
                        <rect x={t.x - 4} y={base - 14} width={t.w + 8} height={36} rx={8} fill={subLit ? '#fee2e2' : '#f1f5f9'} stroke={subLit ? '#dc2626' : '#cbd5e1'} strokeWidth={subLit ? 2.5 : 1.2} />
                        <text x={t.x} y={base + 16} fontSize={F * 0.62} fontWeight={800} fill={subLit ? '#b91c1c' : '#334155'} pointerEvents="none">
                          {t.v}
                        </text>
                        <Padlock x={t.x + t.w / 2} y={base + 34} s={0.9} red={subLit} />
                      </g>
                    );
                  })}
                {/* state symbol */}
                <g onPointerDown={pick('wujud', sp.sp)} style={{ cursor: 'pointer' }}>
                  <rect x={sp.stateX - 4} y={base - 30} width={sp.stateW + 8} height={42} rx={10} fill={stateLit ? '#dcfce7' : 'transparent'} stroke={stateLit ? '#16a34a' : 'none'} strokeWidth={2.5} />
                  <text x={sp.stateX} y={base} fontSize={F * 0.5} fontWeight={700} fill={stateLit ? '#15803d' : '#64748b'} pointerEvents="none">
                    ({s.state})
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      </g>
      {/* ± buttons at a fixed, touch-friendly size above / below every coefficient */}
      {lay.species.map((sp) => {
        const c = coefs[sp.sp];
        const bx = wx(sp.coefX + COEF_W / 2);
        return (
          <g key={`b${sp.sp}`}>
            <CoefBtn x={bx} y={base - 60 * scale - BTN_R - 4} sign="+" disabled={c >= COEF_MAX} onPress={() => setCoef(sp.sp, c + 1)} />
            <CoefBtn x={bx} y={base + 12 * scale + BTN_R + 4} sign="−" disabled={c <= COEF_MIN} onPress={() => setCoef(sp.sp, c - 1)} />
          </g>
        );
      })}
    </g>
  );
};

const CoefBtn: React.FC<{ x: number; y: number; sign: '+' | '−'; disabled?: boolean; onPress: () => void }> = ({ x, y, sign, disabled, onPress }) => (
  <g
    onPointerDown={(e) => {
      e.stopPropagation();
      if (!disabled) onPress();
    }}
    style={{ cursor: disabled ? 'not-allowed' : 'pointer' }}
    opacity={disabled ? 0.35 : 1}
  >
    <circle cx={x} cy={y} r={BTN_R} fill={sign === '+' ? '#7c3aed' : '#ffffff'} stroke="#7c3aed" strokeWidth={2.5} />
    <text x={x} y={y + 8} textAnchor="middle" fontSize={25} fontWeight={900} fill={sign === '+' ? '#ffffff' : '#7c3aed'} pointerEvents="none">
      {sign}
    </text>
  </g>
);

const Padlock: React.FC<{ x: number; y: number; s?: number; red?: boolean }> = ({ x, y, s = 1, red }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} pointerEvents="none">
    <path d="M -5 0 v -5 a 5 5 0 0 1 10 0 v 5" fill="none" stroke={red ? '#dc2626' : '#64748b'} strokeWidth={2.2} />
    <rect x={-7.5} y={-1} width={15} height={11} rx={2.5} fill={red ? '#dc2626' : '#64748b'} />
  </g>
);

/* ------------------------------------------------------ molecule model --- */

/** the molecule-model tray on the bench (between the tube rack and the balance) */
const MT = { x: 322, bottom: 852, w: 764, h: 176 };

const MoleculeCard: React.FC<{ rx: Reaction; coefs: number[]; inspect: EqInspect | null }> = ({ rx, coefs, inspect }) => {
  const micro = useUi((s) => s.micro);
  const nr = rx.reactants.length;
  const all = [...rx.reactants, ...rx.products];
  const n = all.length;
  // columns across the tray floor; a gap with the arrow between reactants and products
  const x0 = MT.x + 44;
  const x1 = MT.x + MT.w - 44;
  const ARW = 56;
  const gap = 8;
  const colW = (x1 - x0 - ARW - gap * (n - 2)) / n;
  const bounds = all.map((_, i) => {
    const l = x0 + i * (colW + gap) + (i >= nr ? ARW - gap : 0);
    return [l, l + colW] as const;
  });
  const arrowX = x0 + nr * (colW + gap) - gap + ARW / 2 - (gap / 2) * 0;
  const top = MT.bottom - MT.h - 56; // tall stacks may rise above the rim
  const floor = MT.bottom - MT.h * 0.3; // models rest on the tray floor
  const hh = floor - top;
  const lab1 = MT.bottom - MT.h * 0.2;
  return (
    <g>
      <ellipse cx={MT.x + MT.w / 2} cy={MT.bottom - 4} rx={MT.w * 0.49} ry={11} fill="#0f172a" opacity={0.09} pointerEvents="none" />
      <Tray x={MT.x} bottom={MT.bottom} w={MT.w} h={MT.h} />
      <g transform={`translate(${arrowX} ${floor - 26})`} pointerEvents="none">
        <circle r={20} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={2} />
        <path d="M -9 0 H 7 M 1 -6 L 8 0 L 1 6" fill="none" stroke="#475569" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {all.map((s, i) => {
        const [l, r] = bounds[i];
        const cw0 = r - l;
        const k = coefs[i];
        const spec = M1_MOLECULES[s.f];
        const ext = spec ? specExtent(spec) : { w: 2, h: 2, cx: 0, cy: 0 };
        // pick the grid (columns × rows) that gives the biggest models
        const fitR = (c: number) => Math.min(24, (cw0 / c) * 0.86 / ext.w, (hh / Math.ceil(k / c)) * 0.86 / ext.h);
        let cols = 1;
        for (let c = 2; c <= Math.min(k, 4); c++) if (fitR(c) > fitR(cols) + 0.5) cols = c;
        const rows = Math.ceil(k / cols);
        const cw = cw0 / cols;
        const ch = hh / rows;
        const ru = fitR(cols);
        const rowH = Math.min(ch, ext.h * ru + 12);
        const side = i < nr ? 'L' : 'R';
        const lit = (inspect?.part === 'reaktan' && side === 'L') || (inspect?.part === 'produk' && side === 'R') || (inspect?.sp === i && inspect?.part !== 'panah' && inspect?.part !== 'plus');
        const counts = Object.entries(countOne(s.f)).map(([el, m]) => `${m * k} ${el}`);
        return (
          <g key={i} pointerEvents="none">
            {lit && <rect x={l - 4} y={floor - 8 - rowH * rows} width={cw0 + 8} height={MT.bottom - floor + 2 + rowH * rows} rx={16} fill={sideTint(side)} opacity={0.12} />}
            {Array.from({ length: k }, (_, j) => {
              const cx = l + cw * ((j % cols) + 0.5);
              const cy = floor - 4 - rowH * (rows - 1 - Math.floor(j / cols) + 0.5);
              return spec ? <Molecule key={j} spec={spec} cx={cx - ext.cx * ru} cy={cy - ext.cy * ru} r={ru} labels={micro || ru > 11} /> : null;
            })}
            {/* label on the tray's front wall */}
            <text x={(l + r) / 2} y={lab1} textAnchor="middle" fontSize={18} fontWeight={800} fill="#0f172a">
              <tspan fill="#6d28d9">{k} ×</tspan> <SvgFormula f={s.f} size={18} />
            </text>
            <text x={(l + r) / 2} y={lab1 + 19} textAnchor="middle" fontSize={14} fontWeight={700} fill="#475569">
              {counts.join(' · ')}
            </text>
          </g>
        );
      })}
      <NamePill cx={MT.x + MT.w / 2} y={MT.bottom + 12} text={micro ? 'model molekul — Lensa Molekul: label atom tampil' : 'model molekul 2D — jumlah model = koefisien'} on={micro} />
    </g>
  );
};

function countOne(f: string): Record<string, number> {
  const out: Record<string, number> = {};
  // reuse the parser via the science helper
  const rep = balanceReport({ id: 'x', title: '', reactants: [{ f, state: 's', name: '' }], products: [], balanced: [1], context: '' }, [1]);
  for (const [el, n] of Object.entries(rep.left)) out[el] = n;
  return out;
}

/* --------------------------------------------------------- active tube --- */

/** tube rack on the bench (left); the active tube stands in its second hole */
const RACK = { cx: 160, bottom: 852, w: 290 };
const RACK_H = (RACK.w * 223) / 386;
const RACK_TOP = RACK.bottom - RACK_H;
const TUBE_W = RACK.w * 0.467;
const TUBE_H = (TUBE_W * 1600) / 900;

const ActiveTube: React.FC<{ rx: Reaction }> = ({ rx }) => {
  const [t, setT] = useState(0);
  useFrame((dt) => setT((v) => v + dt));
  const tw = TUBE_W;
  const tx = RACK.cx - RACK.w / 2 + RACK.w * 0.402 - tw * 0.4994;
  const ty = RACK_TOP + RACK_H * 0.76 - TUBE_H * 0.9175;
  const g = vesselGeom('tabung', tx, ty, tw)!;
  const cx = tx + tw / 2;
  let body: React.ReactNode;
  if (rx.id === 'ch4_o2') {
    const bd = { h: 160 };
    const it = getSheet('alat')?.items.bunsen;
    const w = it ? (bd.h * it.w) / it.h : 160;
    const bunCx = RACK.cx + (0.5 - 0.357) * w;
    body = (
      <g>
        <Shadow cx={RACK.cx + 20} y={RACK.bottom} w={170} />
        <SheetItem set="m1-bahan" id="api" cx={RACK.cx} cy={RACK.bottom - bd.h - 46 + Math.sin(t * 9) * 1.5} size={100} />
        <SheetItem set="alat" id="bunsen" cx={bunCx} cy={RACK.bottom - bd.h / 2} size={bd.h} />
      </g>
    );
  } else {
    const p =
      rx.id === 'mg_hcl'
        ? { level: 0.42, color: '#e0f2fe', opacity: 0.4, bubbles: 14 }
        : rx.id === 'h2_o2'
          ? { level: 0.0, color: '#e0f2fe', opacity: 0.3, bubbles: 0, frost: 0.5 }
          : rx.id === 'pb_ki'
            ? { level: 0.5, color: '#fde68a', opacity: 0.55, precipitate: { amount: 0.9, color: '#eab308' }, cloudy: 0.2 }
            : rx.id === 'caco3_hcl'
              ? { level: 0.45, color: '#e0f2fe', opacity: 0.4, bubbles: 12, precipitate: { amount: 0.5, color: '#f1f5f9' } }
              : { level: 0.45, color: '#f1f5f9', opacity: 0.6, cloudy: 0.6, precipitate: { amount: 0.4, color: '#f8fafc' } };
    body = (
      <g>
        <Shadow cx={RACK.cx} y={RACK.bottom} w={RACK.w * 0.9} />
        {rx.id === 'h2_o2' && <SheetItem set="m1-bahan" id="lidi" cx={cx + 30} cy={g.cav.y - 22} size={96} transform={`rotate(28 ${cx + 30} ${g.cav.y - 22})`} />}
        <Vessel kind="tabung" x={tx} y={ty} w={tw} {...p}>
          {rx.id === 'mg_hcl' && <SheetItem set="m1-bahan" id="pita_mg" cx={cx + 3} cy={g.cav.y + g.cav.h - 22} size={40} />}
        </Vessel>
        <StandItem set="alat" id="rak" cx={RACK.cx} bottom={RACK.bottom} size={RACK.w} />
        {rx.id === 'h2_o2' && Math.sin(t * 2) > 0.3 && (
          <text x={cx + 58} y={g.cav.y - 34} fontSize={26} fontWeight={900} fill="#c2410c" stroke="#ffffff" strokeWidth={5} paintOrder="stroke">
            pop!
          </text>
        )}
        {rx.id === 'cao_h2o' && <SheetItem set="m1-bahan2" id="uap" cx={cx} cy={g.cav.y - 40} size={80} opacity={0.6 + 0.2 * Math.sin(t * 2)} />}
      </g>
    );
  }
  return (
    <g pointerEvents="none">
      {body}
      <NamePill cx={RACK.cx} y={RACK.bottom + 12} text={rx.id === 'ch4_o2' ? 'nyala Bunsen (CH₄)' : 'tabung reaksi aktif'} />
    </g>
  );
};

/* ------------------------------------------------------ component card --- */

/** the small whiteboard on the right of the wall: reaction notes / clicked-part explanation */
const CCB: Box = { x: 1096, y: 296, w: 490, h: 284 };
const CC = smallBoardInner(CCB);

export const PART_INFO: Record<EqPart, { title: string; color: string; text: string }> = {
  reaktan: { title: 'Reaktan', color: '#0284c7', text: 'Zat-zat awal yang bereaksi. Ditulis di KIRI tanda panah.' },
  produk: { title: 'Produk', color: '#d97706', text: 'Zat-zat baru hasil reaksi. Ditulis di KANAN tanda panah.' },
  panah: { title: 'Tanda panah (→)', color: '#6d28d9', text: 'Dibaca "bereaksi menjadi / menghasilkan": arah reaksi dari reaktan ke produk.' },
  koefisien: { title: 'Koefisien', color: '#6d28d9', text: 'Angka besar di depan rumus = jumlah molekul/partikel. Boleh diubah untuk menyetarakan; angka 1 biasanya tidak ditulis.' },
  indeks: { title: 'Indeks (subskrip) — TERKUNCI', color: '#dc2626', text: 'Angka kecil di kanan bawah lambang = jumlah atom dalam SATU molekul. Mengubahnya berarti menulis zat lain.' },
  wujud: { title: 'Simbol wujud zat', color: '#16a34a', text: '(s) padat · (l) cair · (g) gas · (aq) larut dalam air.' },
  plus: { title: 'Tanda tambah (+)', color: '#334155', text: 'Memisahkan zat. Di kiri: "direaksikan dengan"; di kanan: "dan".' },
};

function wrap(text: string, max: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      lines.push(cur.trim());
      cur = w;
    } else cur += ' ' + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

const ComponentCard: React.FC<{ rx: Reaction; inspect: EqInspect | null; coefs: number[] }> = ({ rx, inspect, coefs }) => {
  const nr = rx.reactants.length;
  const all = [...rx.reactants, ...rx.products];
  const sp = inspect?.sp !== undefined ? all[inspect.sp] : undefined;
  const lockShake = useRef(0);
  const [shake, setShake] = useState(0);
  useEffect(() => {
    if (inspect?.part === 'indeks') {
      lockShake.current = 0.6;
      setShake(0.6);
    }
  }, [inspect]);
  useFrame(
    (dt) => {
      lockShake.current = Math.max(0, lockShake.current - dt);
      setShake(lockShake.current);
    },
    shake > 0,
  );
  const info = inspect ? PART_INFO[inspect.part] : null;
  const x = CC.x + 14;
  const infoLines = info ? wrap(info.text, 52) : [];
  const Y2 = CC.y + 64 + infoLines.length * 21 + 6;
  return (
    <g>
      <ellipse cx={CCB.x + CCB.w / 2} cy={CCB.y + CCB.h + 2} rx={CCB.w * 0.44} ry={6} fill="#0f172a" opacity={0.06} pointerEvents="none" />
      <SmallBoard {...CCB} />
      {info && <rect x={CC.x + 2} y={CC.y + 2} width={CC.w - 4} height={CC.h - 4} rx={8} fill="none" stroke={info.color} strokeWidth={2.5} opacity={0.7} pointerEvents="none" />}
      {!info ? (
        <g pointerEvents="none">
          <text x={x} y={CC.y + 26} fontSize={14} fontWeight={800} fill="#64748b" letterSpacing={1}>
            REAKSI AKTIF
          </text>
          <text x={x} y={CC.y + 56} fontSize={22} fontWeight={800} fill="#0f172a">
            {rx.title}
          </text>
          {wrap(rx.context, 50)
            .slice(0, 3)
            .map((l, i) => (
              <text key={i} x={x} y={CC.y + 84 + i * 21} fontSize={16} fontWeight={600} fill="#334155">
                {l}
              </text>
            ))}
          {wrap('Reaktan: ' + rx.reactants.map((s) => s.name).join(' + '), 54).map((l, i) => (
            <text key={i} x={x} y={CC.y + 158 + i * 19} fontSize={15} fontWeight={800} fill="#0284c7">
              {l}
            </text>
          ))}
          {wrap('Produk: ' + rx.products.map((s) => s.name).join(' + '), 54).map((l, i) => (
            <text key={i} x={x} y={CC.y + 158 + (wrap('Reaktan: ' + rx.reactants.map((s) => s.name).join(' + '), 54).length + i) * 19} fontSize={15} fontWeight={800} fill="#b45309">
              {l}
            </text>
          ))}
          <text x={x} y={CC.y + CC.h - 18} fontSize={15} fontWeight={700} fill="#7c3aed">
            👆 Ketuk bagian persamaan untuk melihat fungsinya
          </text>
        </g>
      ) : (
        <g>
          <g pointerEvents="none">
            <rect x={x} y={CC.y + 10} width={measure(info.title, 18, 800) + 28} height={34} rx={17} fill={info.color} />
            <text x={x + 14} y={CC.y + 33} fontSize={18} fontWeight={800} fill="#fff">
              {info.title}
            </text>
            {infoLines.map((l, i) => (
              <text key={i} x={x} y={CC.y + 66 + i * 21} fontSize={16} fontWeight={600} fill="#1e293b">
                {l}
              </text>
            ))}
            {inspect?.part === 'indeks' && sp && <LockLesson f={sp.f} x={CC.x} y={Y2} w={CC.w} h={CC.y + CC.h - Y2} shake={shake} />}
            {inspect?.part === 'wujud' && sp && (
              <g>
                <text x={x} y={Y2 + 26} fontSize={26} fontWeight={800} fill="#0f172a">
                  <SvgFormula f={sp.f} size={26} />
                  <tspan fill="#16a34a"> ({sp.state})</tspan>
                  <tspan fontSize={17} fill="#15803d">
                    {'  '}= {STATE_INFO[sp.state].label}
                  </tspan>
                </text>
                {wrap(STATE_INFO[sp.state].desc + ' — ' + sp.name + '.', 54)
                  .slice(0, 3)
                  .map((l, i) => (
                    <text key={i} x={x} y={Y2 + 52 + i * 20} fontSize={15} fontWeight={600} fill="#334155">
                      {l}
                    </text>
                  ))}
              </g>
            )}
            {inspect?.part === 'koefisien' && inspect.sp !== undefined && sp && (
              <g>
                <text x={x} y={Y2 + 26} fontSize={26} fontWeight={800} fill="#0f172a">
                  <tspan fill="#6d28d9">{coefs[inspect.sp]}</tspan>
                  <SvgFormula f={sp.f} size={26} />
                </text>
                {wrap(`artinya ada ${coefs[inspect.sp]} ${coefs[inspect.sp] > 1 ? 'molekul/partikel' : 'molekul/partikel (angka 1 tidak ditulis)'} ${sp.name}. Gunakan tombol + / − untuk mengubahnya.`, 54)
                  .slice(0, 3)
                  .map((l, i) => (
                    <text key={i} x={x} y={Y2 + 52 + i * 20} fontSize={15} fontWeight={600} fill="#334155">
                      {l}
                    </text>
                  ))}
              </g>
            )}
            {(inspect?.part === 'reaktan' || inspect?.part === 'produk') && (
              <g>
                {(inspect.part === 'reaktan' ? rx.reactants : rx.products).map((s, i) => (
                  <g key={i}>
                    <text x={x} y={Y2 + 24 + i * 30} fontSize={21} fontWeight={800} fill={PART_INFO[inspect.part].color}>
                      <SvgFormula f={s.f} size={21} state={s.state} />
                    </text>
                    <text x={x + 150} y={Y2 + 24 + i * 30} fontSize={15} fontWeight={600} fill="#334155">
                      {s.name.length > 34 ? s.name.slice(0, 34) + '…' : s.name}
                    </text>
                  </g>
                ))}
              </g>
            )}
            {inspect?.part === 'panah' && (
              <g>
                <text x={x} y={Y2 + 24} fontSize={17} fontWeight={700} fill="#334155">
                  {rx.reactants.map((s) => s.name.split(' (')[0]).join(' + ')} →
                </text>
                <text x={x} y={Y2 + 48} fontSize={17} fontWeight={700} fill="#334155">
                  {rx.products.map((s) => s.name.split(' (')[0]).join(' + ')}
                </text>
              </g>
            )}
          </g>
          <g onPointerDown={(e) => (e.stopPropagation(), setCiri({ inspect: null }))} style={{ cursor: 'pointer' }}>
            <circle cx={CC.x + CC.w - 22} cy={CC.y + 26} r={16} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={1.2} />
            <path d={`M ${CC.x + CC.w - 28} ${CC.y + 20} l 12 12 M ${CC.x + CC.w - 16} ${CC.y + 20} l -12 12`} stroke="#475569" strokeWidth={2.6} strokeLinecap="round" />
          </g>
          {void nr}
        </g>
      )}
    </g>
  );
};

/** "H₂O → H₂O₂?" — why the index is locked, shown with molecule models (fits the note board) */
const LockLesson: React.FC<{ f: string; x: number; y: number; w: number; h: number; shake: number }> = ({ f, x, y, w, h, shake }) => {
  const lesson = subscriptLesson(f);
  const specA = M1_MOLECULES[f];
  const specB = M1_MOLECULES[lesson.changed];
  const meaning = wrap(lesson.meaning, 58).slice(0, 2);
  const molH = Math.max(28, h - 4 - 20 - 20 - meaning.length * 17 - 8);
  const cxA = x + w * 0.22;
  const cxB = x + w * 0.78;
  const cy = y + 4 + molH / 2;
  const fit = (spec: typeof specA) => {
    if (!spec) return { r: 12, ext: { w: 2, h: 2, cx: 0, cy: 0 } };
    const ext = specExtent(spec);
    return { r: Math.min(17, 150 / ext.w, (molH * 0.92) / ext.h), ext };
  };
  const A = fit(specA);
  const B = fit(specB);
  const dx = Math.sin(shake * 40) * 6 * (shake / 0.6);
  const fy = y + 4 + molH + 20;
  return (
    <g>
      <rect x={x + 6} y={y} width={w - 12} height={h - 2} rx={12} fill="#fef2f2" />
      {specA && <Molecule spec={specA} cx={cxA - A.ext.cx * A.r} cy={cy - A.ext.cy * A.r} r={A.r} labels />}
      {specB ? <Molecule spec={specB} cx={cxB - B.ext.cx * B.r} cy={cy - B.ext.cy * B.r} r={B.r} labels /> : <text x={cxB} y={cy + 12} textAnchor="middle" fontSize={32} fontWeight={900} fill="#dc2626">?</text>}
      <text x={cxA} y={fy} textAnchor="middle" fontSize={19} fontWeight={800} fill="#0f172a">
        <SvgFormula f={f} size={19} />
      </text>
      <text x={cxB} y={fy} textAnchor="middle" fontSize={19} fontWeight={800} fill="#b91c1c" textDecoration={specB ? undefined : 'line-through'}>
        <SvgFormula f={lesson.changed} size={19} />
      </text>
      <g transform={`translate(${x + w / 2 + dx} ${cy})`}>
        <circle r={17} fill="#dc2626" />
        <Padlock x={0} y={-2} s={1.05} />
      </g>
      <text x={x + w / 2} y={fy} textAnchor="middle" fontSize={22} fontWeight={900} fill="#dc2626">
        ≠
      </text>
      {meaning.map((l, i) => (
        <text key={i} x={x + w / 2} y={fy + 20 + i * 17} textAnchor="middle" fontSize={14.5} fontWeight={700} fill="#991b1b">
          {l}
        </text>
      ))}
    </g>
  );
};

/* ------------------------------------------------------------- balance --- */

/** the balance stands on the bench, right (base = bottom of its stand) */
const SC = { cx: 1338, base: 852, standH: 240, beamW: 380 };

const AtomScale: React.FC<{ rx: Reaction; coefs: number[] }> = ({ rx, coefs }) => {
  const rep = balanceReport(rx, coefs);
  const target = Math.max(-13, Math.min(13, ((rep.massRight - rep.massLeft) / Math.max(rep.massLeft, rep.massRight, 1)) * 40));
  const ang = useRef(target);
  const [, force] = useState(0);
  useFrame(
    (dt) => {
      const d = target - ang.current;
      ang.current += d * Math.min(1, dt * 4);
      force((n) => (n + 1) % 1e6);
    },
    Math.abs(target - ang.current) > 0.02,
  );
  const sheet = getSheet('m1-timbangan');
  const ti = sheet?.items.tiang;
  const le = sheet?.items.lengan;
  const pi = sheet?.items.piring;
  if (!ti || !le || !pi) return null;
  const standW = (SC.standH * ti.w) / ti.h;
  const standTop = SC.base - SC.standH;
  const pivot: [number, number] = [SC.cx, standTop + SC.standH * 0.045];
  const beamW = SC.beamW;
  const beamH = (beamW * le.h) / le.w;
  const hub: [number, number] = [beamW * 0.5, beamH * 0.235];
  const hookL: [number, number] = [beamW * 0.075, beamH * 0.44];
  const hookR: [number, number] = [beamW * 0.925, beamH * 0.44];
  const a = (ang.current * Math.PI) / 180;
  const rot = (p: [number, number]): [number, number] => {
    const dx = p[0] - hub[0];
    const dy = p[1] - hub[1];
    return [pivot[0] + dx * Math.cos(a) - dy * Math.sin(a), pivot[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  const panH = (196 * SC.standH) / 320;
  const panW = (panH * pi.w) / pi.h;
  const pans = [rot(hookL), rot(hookR)];
  const tallies = [rep.left, rep.right];
  return (
    <g pointerEvents="none">
<Shadow cx={SC.cx} y={SC.base} w={standW * 1.1} />
      <image href={`${import.meta.env.BASE_URL}assets/layers/m1-timbangan/${ti.file}`} x={SC.cx - standW * 0.497} y={standTop} width={standW} height={SC.standH} />
      <g transform={`rotate(${ang.current} ${pivot[0]} ${pivot[1]})`}>
        <image href={`${import.meta.env.BASE_URL}assets/layers/m1-timbangan/${le.file}`} x={pivot[0] - hub[0]} y={pivot[1] - hub[1]} width={beamW} height={beamH} />
      </g>
      {pans.map((p, i) => {
        const tally = tallies[i];
        const atoms: El[] = [];
        Object.entries(tally).forEach(([el, n]) => {
          for (let k = 0; k < n; k++) atoms.push(el as El);
        });
        const shown = atoms.slice(0, 30);
        const perRow = 5;
        const ar = 10.5;
        const dishY = p[1] + panH * 0.74;
        return (
          <g key={i}>
            <image href={`${import.meta.env.BASE_URL}assets/layers/m1-timbangan/${pi.file}`} x={p[0] - panW / 2} y={p[1] - panH * 0.04} width={panW} height={panH} />
            {shown.map((el, k) => {
              const row = Math.floor(k / perRow);
              const col = k % perRow;
              const nInRow = Math.min(perRow, shown.length - row * perRow);
              return <AtomSprite key={k} el={el} cx={p[0] + (col - (nInRow - 1) / 2) * ar * 2.05} cy={dishY - ar - row * ar * 1.8} r={ar * 0.95} />;
            })}
            {atoms.length > shown.length && (
              <text x={p[0]} y={dishY - ar - 5 * ar * 1.8} textAnchor="middle" fontSize={16} fontWeight={800} fill="#0f172a">
                +{atoms.length - shown.length}
              </text>
            )}
          </g>
        );
      })}
      {/* per-element tallies + masses: small pills on the bench front edge */}
      {[0, 1].map((i) => {
        const gx = i === 0 ? SC.cx - 150 : SC.cx + 140;
        const els = rep.elements;
        const per = 3;
        const pw = 68;
        return (
          <g key={i}>
            <text x={gx} y={SC.base + 26} textAnchor="middle" fontSize={14} fontWeight={800} fill={i === 0 ? '#0284c7' : '#b45309'}>
              {i === 0 ? 'KIRI (reaktan)' : 'KANAN (produk)'}
            </text>
            {els.map((e, k) => {
              const row = Math.floor(k / per);
              const nIn = Math.min(per, els.length - row * per);
              const px = gx + ((k % per) - (nIn - 1) / 2) * (pw + 5);
              const py = SC.base + 34 + row * 28;
              return (
                <g key={e.el}>
                  <rect x={px - pw / 2} y={py} width={pw} height={24} rx={12} fill={e.ok ? '#dcfce7' : '#fef3c7'} stroke={e.ok ? '#16a34a' : '#d97706'} strokeWidth={1.4} />
                  <text x={px} y={py + 17} textAnchor="middle" fontSize={14} fontWeight={800} fill="#0f172a">
                    {e.el}: {i === 0 ? e.left : e.right}
                    {e.ok ? ' ✓' : ''}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
      <NamePill cx={SC.cx} y={SC.base + 98} text={`timbangan atom · massa kiri ${fmt(rep.massLeft)} u · kanan ${fmt(rep.massRight)} u`} />
    </g>
  );
};

const fmt = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
