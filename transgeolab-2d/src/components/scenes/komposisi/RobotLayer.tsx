import React, { useMemo } from 'react';
import { ROBOT_LEVELS, robotPoseAt, simulateRobot } from '../../../math/scenarios';
import { useGeo } from '../../../store/geoStore';
import { useKomp } from '../../../store/komposisiStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { COLORS, Tag } from '../../canvas/geoParts';

/* ============================================================================
 * Navigasi Robot: warehouse grid map, crates, start pad, target dock and the
 * robot executing the student's translations and 90° turns.
 * ========================================================================== */

export const RobotLayer: React.FC = () => {
  const map = usePlane();
  const levelIdx = useKomp((s) => s.robotLevel);
  const moves = useKomp((s) => s.robotMoves);
  const progress = useKomp((s) => s.progress);
  const helpers = useGeo((s) => s.showHelpers);
  const level = ROBOT_LEVELS[levelIdx] ?? ROBOT_LEVELS[0];
  const sim = useMemo(() => simulateRobot(level, moves), [level, moves]);
  const pose = robotPoseAt(sim, moves.length, progress);
  const S = map.ppu;
  const P = (x: number, y: number) => map.toPx(x, y);

  const [fx0, fy0] = P(0.5, level.h + 0.5);
  const [fx1, fy1] = P(level.w + 0.5, 0.5);

  // path through the planned positions (up to a collision)
  const pathPts = sim.poses.map((p) => P(p.x, p.y));
  const done = progress >= 1;
  const hit = sim.collision;
  const showHit = hit && progress * Math.max(1, moves.length) >= hit.move + 0.98;
  const [tx, ty] = P(level.target.x, level.target.y);
  const [sx, sy] = P(level.start.x, level.start.y);

  return (
    <g pointerEvents="none">
      {/* floor */}
      <rect x={fx0 - 6} y={fy0 - 6} width={fx1 - fx0 + 12} height={fy1 - fy0 + 12} rx={14} fill="#cbd5e1" />
      <rect x={fx0} y={fy0} width={fx1 - fx0} height={fy1 - fy0} rx={9} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={1.5} />
      {Array.from({ length: level.w }, (_, i) =>
        Array.from({ length: level.h }, (_, j) => {
          const [cx, cy] = P(i + 1, j + 1);
          return (i + j) % 2 === 0 ? <rect key={`${i}-${j}`} x={cx - S / 2} y={cy - S / 2} width={S} height={S} fill="#e2e8f0" opacity={0.7} /> : null;
        }),
      )}
      {/* start pad */}
      <circle cx={sx} cy={sy} r={S * 0.42} fill="#fff" stroke="#64748b" strokeWidth={2} strokeDasharray="5 4" />
      <text x={sx} y={sy + S * 0.42 + 14} fontSize={11} fontWeight={700} fill="#475569" textAnchor="middle" stroke="#f1f5f9" strokeWidth={3} paintOrder="stroke">
        Mulai
      </text>

      {/* target dock */}
      <TargetDock x={tx} y={ty} S={S} heading={level.targetHeading} ok={sim.success && done} />

      {/* crates */}
      {level.obstacles.map((o, i) => {
        const [cx, cy] = P(o.x, o.y);
        const s = S * 0.86;
        return (
          <g key={i}>
            <rect x={cx - s / 2} y={cy - s / 2 + 3} width={s} height={s} rx={6} fill="#92400e" opacity={0.25} />
            <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} rx={6} fill="#f59e0b" stroke="#b45309" strokeWidth={2} />
            <rect x={cx - s / 2 + 5} y={cy - s / 2 + 5} width={s - 10} height={s - 10} rx={3} fill="none" stroke="#b45309" strokeWidth={1.4} opacity={0.6} />
            <path d={`M${cx - s / 2 + 6} ${cy - s / 2 + 6}L${cx + s / 2 - 6} ${cy + s / 2 - 6}M${cx + s / 2 - 6} ${cy - s / 2 + 6}L${cx - s / 2 + 6} ${cy + s / 2 - 6}`} stroke="#b45309" strokeWidth={1.6} opacity={0.55} />
          </g>
        );
      })}

      {/* planned path */}
      {helpers && pathPts.length > 1 && (
        <g>
          <polyline points={pathPts.map((p) => p.join(',')).join(' ')} fill="none" stroke={COLORS.helper} strokeWidth={3} strokeDasharray="8 6" strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
          {sim.poses.slice(1).map((p, i) => {
            const prev = sim.poses[i];
            if (prev.x === p.x && prev.y === p.y) return null;
            const [x, y] = P(p.x, p.y);
            return (
              <g key={i}>
                <circle cx={x} cy={y} r={10} fill={COLORS.helper} stroke="#fff" strokeWidth={2} />
                <text x={x} y={y + 4} fontSize={11} fontWeight={800} fill="#fff" textAnchor="middle">
                  {i + 1}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* collision burst */}
      {hit && (showHit || helpers) && <Burst at={P(hit.at.x, hit.at.y)} strong={!!showHit} label={hit.reason === 'dinding' ? 'Menabrak dinding!' : 'Menabrak peti!'} />}

      {/* robot */}
      <Robot x={P(pose.x, pose.y)[0]} y={P(pose.x, pose.y)[1]} heading={pose.heading} S={S} />

      {sim.success && done && <Tag x={tx} y={ty - S * 0.95} text="Sampai di target!" color="#16a34a" />}
    </g>
  );
};

const TargetDock: React.FC<{ x: number; y: number; S: number; heading: number; ok: boolean }> = ({ x, y, S, heading, ok }) => {
  const r = S * 0.46;
  return (
    <g>
      <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={8} fill="#16a34a" fillOpacity={ok ? 0.35 : 0.16} stroke="#16a34a" strokeWidth={2.4} />
      <g transform={`translate(${x} ${y}) rotate(${-heading})`}>
        <path d={`M${r * 0.15} ${-r * 0.32}L${r * 0.72} 0L${r * 0.15} ${r * 0.32}Z`} fill="#16a34a" />
        <rect x={-r * 0.6} y={-r * 0.1} width={r * 0.8} height={r * 0.2} rx={2} fill="#16a34a" opacity={0.6} />
      </g>
      <text x={x} y={y + r + 14} fontSize={11} fontWeight={800} fill="#15803d" textAnchor="middle" stroke="#f1f5f9" strokeWidth={3} paintOrder="stroke">
        Target
      </text>
    </g>
  );
};

const Burst: React.FC<{ at: [number, number]; strong: boolean; label: string }> = ({ at, strong, label }) => {
  const [x, y] = at;
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    const r = i % 2 ? 7 : 15;
    return `${x + r * Math.cos(a)},${y + r * Math.sin(a)}`;
  }).join(' ');
  return (
    <g opacity={strong ? 1 : 0.55}>
      <polygon points={pts} fill="#fee2e2" stroke="#dc2626" strokeWidth={2} />
      <path d={`M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x + 4} ${y - 4}L${x - 4} ${y + 4}`} stroke="#dc2626" strokeWidth={2.4} />
      {strong && <Tag x={x} y={y - 30} text={label} color="#dc2626" />}
    </g>
  );
};

/** Friendly flat robot facing +x in its own frame, rotated to `heading`. */
const Robot: React.FC<{ x: number; y: number; heading: number; S: number }> = ({ x, y, heading, S }) => {
  const s = S * 0.36;
  return (
    <g transform={`translate(${x} ${y}) rotate(${-heading})`} filter="url(#soft-shadow)">
      {/* wheels */}
      <rect x={-s * 0.8} y={-s * 1.12} width={s * 1.6} height={s * 0.34} rx={s * 0.15} fill="#334155" />
      <rect x={-s * 0.8} y={s * 0.78} width={s * 1.6} height={s * 0.34} rx={s * 0.15} fill="#334155" />
      {/* body */}
      <rect x={-s} y={-s * 0.88} width={s * 2} height={s * 1.76} rx={s * 0.45} fill={COLORS.pre} stroke="#1e3a8a" strokeWidth={2} />
      {/* face plate */}
      <rect x={s * 0.05} y={-s * 0.62} width={s * 0.72} height={s * 1.24} rx={s * 0.3} fill="#dbeafe" />
      <circle cx={s * 0.42} cy={-s * 0.28} r={s * 0.15} fill="#0f172a" />
      <circle cx={s * 0.42} cy={s * 0.28} r={s * 0.15} fill="#0f172a" />
      <circle cx={s * 0.47} cy={-s * 0.32} r={s * 0.05} fill="#fff" />
      <circle cx={s * 0.47} cy={s * 0.24} r={s * 0.05} fill="#fff" />
      {/* antenna at the back */}
      <line x1={-s * 0.55} y1={0} x2={-s * 0.95} y2={0} stroke="#1e3a8a" strokeWidth={2} />
      <circle cx={-s * 0.55} cy={0} r={s * 0.16} fill="#facc15" stroke="#1e3a8a" strokeWidth={1.4} />
      {/* heading arrow */}
      <path d={`M${s * 1.05} ${-s * 0.32}L${s * 1.5} 0L${s * 1.05} ${s * 0.32}Z`} fill="#facc15" stroke="#a16207" strokeWidth={1.2} />
    </g>
  );
};
