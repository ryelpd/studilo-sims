import React, { useRef, useState } from 'react';
import { formatNum } from '../../../math/fraction';
import { FracPoint, GraphWork, fracLabel, lensFineStep } from '../../../math/methodSteps';
import { setLinear, useLinear } from '../../../store/linearStore';
import { setMethod, useMethod } from '../../../store/methodStore';
import { niceStep, usePlane } from '../../canvas/PlaneCanvas';
import { COLORS, PlaneTag, clipToRect } from '../../canvas/planeParts';
import { lensOn, toXY } from './metodeLogic';
import { workRect } from './layout';

/* ============================================================================
 * Kaca Pembesar Titik Potong — a draggable circular lens that shows the area
 * under it magnified ×4 with a finer grid. It snaps onto the intersection of
 * the student's lines; the fine grid is chosen so a fractional intersection
 * (e.g. 5/3) sits exactly on fine grid lines.
 * ========================================================================== */

const R = 96;
const MAG = 4;
const SNAP_PX = 18;
const EQ_COLORS = [COLORS.eq1, COLORS.eq2];

type P = [number, number];

export const MagnifierLens: React.FC<{ work: GraphWork }> = ({ work }) => {
  const map = usePlane();
  const lens = useMethod((s) => s.lens);
  const drag = useRef<{ id: number; ox: number; oy: number } | null>(null);
  const [active, setActive] = useState(false);
  const inter: FracPoint | null = work.inter && work.inter !== 'same' ? work.inter : null;
  const interXY = inter ? toXY(inter) : null;

  // screen limits for the lens centre (never under the inspector)
  const showHud = useLinear((s) => s.showHud);
  const rect = workRect({ w: map.w, h: map.h, freeW: map.freeW }, showHud);
  const minX = rect.x + R - 16, maxX = Math.max(minX, rect.x + rect.w - R + 16);
  const minY = rect.y + R - 24, maxY = Math.max(minY, rect.y + rect.h - R + 24);
  const clampX = (v: number) => Math.min(maxX, Math.max(minX, v));
  const clampY = (v: number) => Math.min(maxY, Math.max(minY, v));

  let centerG: P;
  if (lens) centerG = lens;
  else if (interXY) {
    const [px, py] = map.toPx(...interXY);
    centerG = map.toGraph(clampX(px + 170), clampY(py + 120));
  } else centerG = map.toGraph(clampX(map.freeW * 0.28), clampY(map.h * 0.62));
  const [rawX, rawY] = map.toPx(...centerG);
  const cx = clampX(rawX);
  const cy = clampY(rawY);
  const clamped = Math.abs(cx - rawX) > 0.5 || Math.abs(cy - rawY) > 0.5;
  const g: P = clamped ? map.toGraph(cx, cy) : centerG;
  const locked = !clamped && lensOn(lens, work.inter);

  const k = map.ppu * MAG;
  const L = (x: number, y: number): P => [cx + (x - g[0]) * k, cy - (y - g[1]) * k];
  const half = R / k;

  // fine grid step: aligned with the intersection when possible, ≥ 11 px apart
  // the lens has its own printed step (≥ 70 px apart when magnified)
  const lensMajor = niceStep(k, 70);
  let fine = inter ? lensFineStep(inter, lensMajor) : lensMajor / 5;
  if (fine * k < 11) fine *= Math.ceil(11 / (fine * k));
  const lines: string[] = [];
  const majors: string[] = [];
  const isMajor = (v: number) => Math.abs(v / lensMajor - Math.round(v / lensMajor)) < 1e-6;
  for (let i = Math.ceil((g[0] - half) / fine); i * fine <= g[0] + half && lines.length + majors.length < 120; i++) {
    const x = i * fine;
    const px = L(x, 0)[0];
    (isMajor(x) ? majors : lines).push(`M${px} ${cy - R}V${cy + R}`);
  }
  for (let i = Math.ceil((g[1] - half) / fine); i * fine <= g[1] + half && lines.length + majors.length < 240; i++) {
    const y = i * fine;
    const py = L(0, y)[1];
    (isMajor(y) ? majors : lines).push(`M${cx - R} ${py}H${cx + R}`);
  }

  const seg = (a: P, b: P): [P, P] | null => {
    const r = clipToRect([a[0] - (cx - R), a[1] - (cy - R)], [b[0] - (cx - R), b[1] - (cy - R)], 2 * R, 2 * R, true);
    return r ? [[r[0][0] + cx - R, r[0][1] + cy - R], [r[1][0] + cx - R, r[1][1] + cy - R]] : null;
  };

  const onDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = (e.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect();
    drag.current = { id: e.pointerId, ox: e.clientX - r.left - cx, oy: e.clientY - r.top - cy };
    setActive(true);
    setLinear({ dragging: true });
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const r = (e.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect();
    const nx = clampX(e.clientX - r.left - d.ox);
    const ny = clampY(e.clientY - r.top - d.oy);
    if (interXY) {
      const [ix, iy] = map.toPx(...interXY);
      if (Math.hypot(ix - nx, iy - ny) < SNAP_PX && ix >= minX && ix <= maxX && iy >= minY && iy <= maxY) {
        setMethod({ lens: interXY });
        return;
      }
    }
    setMethod({ lens: map.toGraph(nx, ny) });
  };
  const onUp = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setActive(false);
    setLinear({ dragging: false });
  };

  const decimals = Math.max(0, Math.min(4, -Math.floor(Math.log10(fine) - 0.3)));
  const below = cy + R + 34 < rect.y + rect.h + 40;
  const tagY = below ? cy + R + 26 : cy - R - 24;
  const handleA = Math.PI / 4;
  const hx = cx + Math.cos(handleA) * (R + 2);
  const hy = cy + Math.sin(handleA) * (R + 2);
  const [ox, oy] = L(0, 0);

  return (
    <g>
      <defs>
        <clipPath id="metode-lens-clip">
          <circle cx={cx} cy={cy} r={R - 2} />
        </clipPath>
        <radialGradient id="metode-lens-glass" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.55} />
          <stop offset="60%" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* soft shadow + handle (drawn under the rim) */}
      <circle cx={cx + 3} cy={cy + 6} r={R + 4} fill="#0f172a" opacity={0.12} pointerEvents="none" />
      <g
        transform={`translate(${hx} ${hy}) rotate(45)`}
        style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <rect x={0} y={-9} width={20} height={18} rx={4} fill="#475569" />
        <rect x={18} y={-11} width={64} height={22} rx={11} fill="#1e293b" />
        <rect x={26} y={-6} width={46} height={4} rx={2} fill="#ffffff" opacity={0.18} />
      </g>
      {/* magnified content */}
      <g clipPath="url(#metode-lens-clip)" pointerEvents="none">
        <rect x={cx - R} y={cy - R} width={2 * R} height={2 * R} fill="#ffffff" />
        <path d={lines.join('')} stroke="#cbd5e1" strokeWidth={1} />
        <path d={majors.join('')} stroke="#94a3b8" strokeWidth={1.5} />
        {ox >= cx - R && ox <= cx + R && <line x1={ox} x2={ox} y1={cy - R} y2={cy + R} stroke="#0f172a" strokeWidth={2.2} />}
        {oy >= cy - R && oy <= cy + R && <line x1={cx - R} x2={cx + R} y1={oy} y2={oy} stroke="#0f172a" strokeWidth={2.2} />}
        {work.eqs.map((q, i) => {
          const [p, r] = q.points;
          if (!p || !r) return null;
          const s = seg(L(...toXY(p)), L(...toXY(r)));
          if (!s) return null;
          return (
            <line
              key={i}
              x1={s[0][0]}
              y1={s[0][1]}
              x2={s[1][0]}
              y2={s[1][1]}
              stroke={EQ_COLORS[i]}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray={q.correct ? undefined : '12 8'}
            />
          );
        })}
        {work.eqs.flatMap((q, i) =>
          q.points.map((p, j) => {
            if (!p) return null;
            const [px, py] = L(...toXY(p));
            return <circle key={`${i}${j}`} cx={px} cy={py} r={7} fill={EQ_COLORS[i]} stroke="#fff" strokeWidth={2.5} />;
          }),
        )}
        {inter &&
          (() => {
            const [px, py] = L(...toXY(inter));
            if (Math.hypot(px - cx, py - cy) > R + 10) return null;
            return (
              <g>
                {locked && (
                  <>
                    <line x1={px} x2={px} y1={py} y2={cy + R} stroke={COLORS.solution} strokeWidth={2} strokeDasharray="5 4" />
                    <line x1={cx - R} x2={px} y1={py} y2={py} stroke={COLORS.solution} strokeWidth={2} strokeDasharray="5 4" />
                  </>
                )}
                <circle cx={px} cy={py} r={locked ? 9 : 7} fill="#fff" stroke={COLORS.solution} strokeWidth={3} />
                <circle cx={px} cy={py} r={locked ? 4.5 : 3.5} fill={COLORS.solution} />
              </g>
            );
          })()}
        {locked && inter && (
          <>
            <LensTag x={cx} y={cy + R - 22} text={`x = ${fracLabel(inter.x)}`} />
            <LensTag x={cx - R + 52} y={cy - 22} text={`y = ${fracLabel(inter.y)}`} />
          </>
        )}
        {!locked && (
          <g stroke="#dc2626" strokeWidth={1.6} opacity={0.8}>
            <line x1={cx - 12} x2={cx + 12} y1={cy} y2={cy} />
            <line x1={cx} x2={cx} y1={cy - 12} y2={cy + 12} />
          </g>
        )}
        <circle cx={cx} cy={cy} r={R} fill="url(#metode-lens-glass)" />
      </g>
      {/* rim (drag area) */}
      <g style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <circle cx={cx} cy={cy} r={R} fill="transparent" />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#1e293b" strokeWidth={8} />
        <circle cx={cx} cy={cy} r={R - 5} fill="none" stroke={locked ? COLORS.solution : '#ffffff'} strokeWidth={locked ? 3 : 1.5} opacity={0.9} />
        <text x={cx} y={cy - R + 16} textAnchor="middle" fontSize={11} fontWeight={800} fill="#475569" stroke="#fff" strokeWidth={3} paintOrder="stroke">
          ×{MAG}
        </text>
      </g>
      {locked && inter ? (
        <PlaneTag x={cx} y={tagY} text={`Titik potong (${fracLabel(inter.x)}, ${fracLabel(inter.y)})`} color={COLORS.solution} />
      ) : (
        <PlaneTag
          x={cx}
          y={tagY}
          text={inter ? `(${formatNum(g[0], decimals)}; ${formatNum(g[1], decimals)}) · seret ke titik potong` : `(${formatNum(g[0], decimals)}; ${formatNum(g[1], decimals)})`}
          color="#475569"
          filled={false}
          size={12}
        />
      )}
    </g>
  );
};

const LensTag: React.FC<{ x: number; y: number; text: string }> = ({ x, y, text }) => {
  const w = text.length * 7.4 + 14;
  return (
    <g>
      <rect x={x - w / 2} y={y - 11} width={w} height={22} rx={11} fill={COLORS.solution} />
      <text x={x} y={y + 4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff">
        {text}
      </text>
    </g>
  );
};
