import React from 'react';
import { SheetItem, getSheet } from '../../canvas/art';

/* ============================================================================
 * Station 1 · the burning-splint test for hydrogen. A lit splint (generated
 * stick + upright flickering flame) is carried to the beaker mouth, the H₂/air
 * mix ignites: flash, shock rings, sparks, a comic "POP!" bubble, the flame is
 * blown out (burnt stick + smoke) and water droplets condense on the glass.
 * Everything is driven by one clock `t` (seconds since the drop).
 * ========================================================================== */

const SET = 'm1-pop';
/** seconds until the splint reaches the mouth and the gas ignites */
export const POP_AT = 0.7;
/** length of the whole sequence; after it the splint can be relit */
export const POP_END = 4;

type Pt = { x: number; y: number };
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
const easeOutBack = (k: number) => {
  const c1 = 2.1;
  return 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function dims(id: string, size: number) {
  const it = getSheet(SET)?.items[id];
  if (!it) return { w: size * 0.1, h: size };
  const k = size / Math.max(it.w, it.h);
  return { w: it.w * k, h: it.h * k };
}

/** Upright flickering flame whose base sits at (0,0) of the current transform. */
const Flame: React.FC<{ h: number }> = ({ h }) => {
  const d = dims('api_lidi', h);
  return (
    <g>
      <ellipse cx={0} cy={-d.h * 0.32} rx={d.w * 1.1} ry={d.h * 0.75} fill="url(#pop-glow)" opacity={0.55} />
      <g>
        <animateTransform attributeName="transform" type="scale" values="1 1;0.93 1.09;1.05 0.94;0.97 1.05;1 1" dur="0.55s" repeatCount="indefinite" />
        <SheetItem set={SET} id="api_lidi" cx={0} cy={-d.h / 2 + d.h * 0.1} size={d.h} />
      </g>
    </g>
  );
};

/** Lit splint standing upright with its stick bottom at `bottom` (home rack / drag preview). */
export const LitSplint: React.FC<{ cx: number; bottom: number; h: number }> = ({ cx, bottom, h }) => (
  <g>
    <SheetItem set={SET} id="lidi_bara" cx={cx} cy={bottom - h / 2} size={h} />
    <g transform={`translate(${cx} ${bottom - h + h * 0.035})`}>
      <Flame h={h * 0.24} />
    </g>
  </g>
);
/** box (w × h) of a LitSplint of stick height h, for DragSprite */
export const litSplintBox = (h: number) => ({ w: h * 0.3, h: h * 1.2 });

export const PopGlowDefs: React.FC = () => (
  <defs>
    <radialGradient id="pop-glow">
      <stop offset="0" stopColor="#fff7c2" stopOpacity={0.95} />
      <stop offset="0.45" stopColor="#fde047" stopOpacity={0.45} />
      <stop offset="1" stopColor="#fb923c" stopOpacity={0} />
    </radialGradient>
    <radialGradient id="pop-flash">
      <stop offset="0" stopColor="#ffffff" stopOpacity={1} />
      <stop offset="0.35" stopColor="#fef3c7" stopOpacity={0.8} />
      <stop offset="1" stopColor="#fde68a" stopOpacity={0} />
    </radialGradient>
  </defs>
);

interface PopTestProps {
  t: number;
  /** centre of the beaker mouth */
  mouth: Pt;
  /** stick centre where the splint was let go */
  from: Pt;
  /** stick height */
  h: number;
  /** centre of the comic bubble */
  bubble: Pt;
}

/** Everything above the glass: travelling splint, flash, rings, sparks, bubble, smoke. */
export const PopTest: React.FC<PopTestProps> = ({ t, mouth, from, h, bubble }) => {
  if (t < 0 || t >= POP_END) return null;
  const L = h / 2 - h * 0.035;
  const dp = t - POP_AT; // time since ignition

  // --- splint pose: fly in (0 → 0.6), dip into the mouth, hold, retreat & fade
  const kIn = easeInOut(clamp01(t / 0.6));
  const dip = Math.sin(Math.PI * clamp01((t - 0.5) / 0.35)) * 12;
  const kOut = easeInOut(clamp01((t - 2.9) / 0.8));
  const angle = lerp(0, -58, kIn) + lerp(0, 25, kOut);
  const tipTarget = { x: mouth.x + 22 - dip * 0.6, y: mouth.y - 10 + dip };
  const tipFrom = { x: from.x, y: from.y - L };
  const tipBack = { x: tipTarget.x + 150, y: tipTarget.y - 70 };
  const tip = {
    x: kOut > 0 ? lerp(tipTarget.x, tipBack.x, kOut) : lerp(tipFrom.x, tipTarget.x, kIn),
    y: kOut > 0 ? lerp(tipTarget.y, tipBack.y, kOut) : lerp(tipFrom.y, tipTarget.y, kIn),
  };
  const a = (angle * Math.PI) / 180;
  const centre = { x: tip.x - L * Math.sin(a), y: tip.y + L * Math.cos(a) };
  const splintO = 1 - kOut;
  const burnt = clamp01((dp - 0.1) / 0.3);
  // flame: flares as the gas ignites, then is blown out
  const flare = dp > 0 ? Math.sin(Math.PI * clamp01(dp / 0.18)) : 0;
  const flameS = 1 + 1.4 * flare;
  const flameO = dp < 0.12 ? 1 : 1 - clamp01((dp - 0.12) / 0.16);

  // --- ignition effects
  const burst = { x: mouth.x, y: mouth.y - 44 };
  const kB = clamp01(dp / 0.34);
  const burstO = dp < 0 ? 0 : 1 - clamp01((dp - 0.14) / 0.42);
  const flashO = dp < 0 ? 0 : 0.95 * (1 - clamp01(dp / 0.32));
  const kBub = clamp01((dp - 0.04) / 0.42);
  const bubbleO = dp < 0 ? 0 : 1 - clamp01((t - 3.0) / 0.6);
  const bd = dims('gelembung_pop', 200);

  return (
    <g pointerEvents="none">
      {/* flash halo */}
      {flashO > 0.01 && <circle cx={burst.x} cy={burst.y} r={300} fill="url(#pop-flash)" opacity={flashO} />}

      {/* shock rings */}
      {dp >= 0 &&
        [0, 0.09, 0.18].map((d, i) => {
          const k = clamp01((dp - d) / 0.55);
          if (k <= 0 || k >= 1) return null;
          const r = 36 + 230 * easeOut(k);
          return <ellipse key={i} cx={burst.x} cy={burst.y + 10} rx={r} ry={r * 0.62} fill="none" stroke={i === 0 ? '#f97316' : '#fbbf24'} strokeWidth={6 * (1 - k)} opacity={0.9 * (1 - k)} />;
        })}

      {/* pop burst (generated) */}
      {burstO > 0.01 && (
        <g transform={`translate(${burst.x} ${burst.y}) rotate(${kB * 24}) scale(${0.25 + 1.05 * easeOut(kB)})`} opacity={burstO}>
          <SheetItem set={SET} id="ledakan" cx={0} cy={0} size={220} />
        </g>
      )}

      {/* sparks */}
      {dp >= 0 &&
        dp < 0.9 &&
        Array.from({ length: 12 }, (_, i) => {
          const k = clamp01(dp / 0.8);
          const ang = -Math.PI / 2 + (i - 5.5) * 0.27 + Math.sin(i * 7.3) * 0.12;
          const sp = 150 + (i % 3) * 45;
          const x = burst.x + Math.cos(ang) * sp * easeOut(k) * 1.2;
          const y = burst.y + Math.sin(ang) * sp * easeOut(k) + 160 * k * k;
          return <circle key={i} cx={x} cy={y} r={5.5 * (1 - k) + 1} fill={i % 2 ? '#fde047' : '#fb923c'} stroke="#9a3412" strokeWidth={1} opacity={1 - k} />;
        })}

      {/* splint: stick (ember → burnt) + flame + smoke */}
      {splintO > 0.01 && (
        <g opacity={splintO}>
          <g transform={`rotate(${angle} ${centre.x} ${centre.y})`}>
            <SheetItem set={SET} id="lidi_bara" cx={centre.x} cy={centre.y} size={h} opacity={1 - burnt} />
            {burnt > 0 && <SheetItem set={SET} id="lidi_padam" cx={centre.x} cy={centre.y} size={h} opacity={burnt} />}
          </g>
          {flameO > 0.01 && (
            <g transform={`translate(${tip.x} ${tip.y}) scale(${flameS})`} opacity={flameO}>
              <Flame h={h * 0.24} />
            </g>
          )}
        </g>
      )}
      {dp > 0.25 &&
        [0, 0.55, 1.1].map((d, i) => {
          const k = clamp01((dp - 0.25 - d) / 2.1);
          if (k <= 0 || k >= 1) return null;
          const sd = dims('asap', 70 + 60 * k);
          return (
            <SheetItem
              key={i}
              set={SET}
              id="asap"
              cx={tip.x + Math.sin(k * 5 + i) * 12 + 14 * k}
              cy={tip.y - sd.h / 2 - 90 * k}
              size={70 + 60 * k}
              opacity={0.75 * Math.sin(Math.PI * Math.min(1, k * 1.15))}
            />
          );
        })}

      {/* comic bubble + what happened */}
      {bubbleO > 0.01 && kBub > 0 && (
        <g opacity={bubbleO}>
          {/* little sound strokes from the mouth towards the bubble */}
          {[0, 1, 2].map((i) => {
            const k = clamp01((dp - i * 0.06) / 0.4);
            const r = 40 + i * 26;
            return <path key={i} d={`M ${burst.x - r * 0.9} ${burst.y - r * 0.15} q ${-r * 0.18} ${-r * 0.5} ${r * 0.18} ${-r * 0.9}`} fill="none" stroke="#1e3a8a" strokeWidth={5} strokeLinecap="round" opacity={k * (1 - clamp01((dp - 0.6) / 0.5))} />;
          })}
          <g transform={`translate(${bubble.x} ${bubble.y}) rotate(-9) scale(${Math.max(0.01, easeOutBack(kBub))})`}>
            <SheetItem set={SET} id="gelembung_pop" cx={0} cy={0} size={200} />
            <text x={0} y={bd.h * 0.1} textAnchor="middle" fontSize={60} fontWeight={900} fill="#b91c1c" stroke="#ffffff" strokeWidth={7} paintOrder="stroke" letterSpacing={2} fontStyle="italic">
              POP!
            </text>
          </g>
          {dp > 0.35 && (
            <g opacity={clamp01((dp - 0.35) / 0.3)} transform={`translate(${bubble.x} ${bubble.y + bd.h / 2 + 24})`}>
              <rect x={-132} y={-26} width={264} height={64} rx={16} fill="#ffffff" stroke="#fdba74" strokeWidth={2.5} />
              <text x={0} y={-3} textAnchor="middle" fontSize={17} fontWeight={700} fill="#9a3412">
                Gas H₂ terbakar dengan O₂ udara
              </text>
              <text x={0} y={25} textAnchor="middle" fontSize={21} fontWeight={800} fill="#0f172a">
                2H₂ + O₂ → 2H₂O
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
};

/** Inside the cavity: the gas pocket lights up, then water condenses on the walls (stays). */
export const PopInside: React.FC<{ t: number; cav: { x: number; y: number; w: number; h: number }; surface: number }> = ({ t, cav, surface }) => {
  if (t < POP_AT) return null;
  const dp = t - POP_AT;
  const glow = 0.75 * (1 - clamp01(dp / 0.45));
  const drops = clamp01((dp - 0.25) / 0.8);
  const top = cav.y;
  const gasH = Math.max(20, surface - top);
  return (
    <g pointerEvents="none">
      {glow > 0.01 && (
        <>
          <defs>
            <linearGradient id="pop-gas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fde68a" />
              <stop offset="0.6" stopColor="#bfdbfe" />
              <stop offset="1" stopColor="#bfdbfe" stopOpacity={0} />
            </linearGradient>
          </defs>
          <rect x={cav.x} y={top - 10} width={cav.w} height={gasH + 10} fill="url(#pop-gas)" opacity={glow} />
        </>
      )}
      {drops > 0 &&
        Array.from({ length: 22 }, (_, i) => {
          const side = i % 2 ? 1 : 0;
          const x = side ? cav.x + cav.w - 10 - ((i * 7) % 18) : cav.x + 8 + ((i * 11) % 18);
          const y = top + 14 + ((i * 37) % Math.max(30, Math.min(gasH - 10, 120)));
          const r = 2.6 + (i % 3) * 1.3;
          const show = clamp01(drops * 1.6 - (i % 5) * 0.12);
          return (
            <g key={i} opacity={show}>
              <ellipse cx={x} cy={y} rx={r} ry={r * 1.25} fill="#e0f2fe" stroke="#38bdf8" strokeWidth={1.1} />
              <circle cx={x - r * 0.35} cy={y - r * 0.4} r={r * 0.32} fill="#ffffff" />
            </g>
          );
        })}
    </g>
  );
};
