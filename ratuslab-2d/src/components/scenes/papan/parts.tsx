import React from 'react';

/* Small shared SVG pieces of Modul 1: defs + keyframes, sparkle star, a
   shimmering pill button lying on the paper, a round icon button. */

export const PapanDefs: React.FC = () => (
  <>
    <defs>
      <radialGradient id="pp-burst">
        <stop offset="0%" stopColor="#fff7d6" stopOpacity={0.95} />
        <stop offset="45%" stopColor="#fde68a" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#fde68a" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="pp-glow">
        <stop offset="0%" stopColor="#ffffff" stopOpacity={0.9} />
        <stop offset="60%" stopColor="#fef3c7" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#fef3c7" stopOpacity={0} />
      </radialGradient>
      <linearGradient id="pp-sheen" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0%" stopColor="#fff" stopOpacity={0} />
        <stop offset="50%" stopColor="#fff" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#fff" stopOpacity={0} />
      </linearGradient>
    </defs>
    <style>{`
      .pp-btn { cursor: pointer; transition: transform 120ms; transform-box: fill-box; transform-origin: center; }
      .pp-btn:active { transform: scale(0.93); }
      .pp-pill { animation: pp-bob 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; cursor: pointer; }
      @keyframes pp-bob { 0%,100% { transform: translateY(0) scale(1) } 50% { transform: translateY(-3px) scale(1.03) } }
      .pp-sheen { animation: pp-sheen 1.8s ease-in-out infinite; transform-box: fill-box; }
      @keyframes pp-sheen { 0% { transform: translateX(-100%) } 60%,100% { transform: translateX(220%) } }
      .pp-ring { animation: pp-ring 1.4s ease-in-out infinite; }
      @keyframes pp-ring { 0%,100% { opacity: 0.3 } 50% { opacity: 0.95 } }
      .pp-twinkle { animation: pp-twinkle 1.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
      @keyframes pp-twinkle { 0%,100% { transform: scale(0.6); opacity: .4 } 50% { transform: scale(1.15); opacity: 1 } }
      .pp-obj { transition: transform 460ms cubic-bezier(.2,.8,.2,1); }
      .pp-bounce { animation: pp-bounce 620ms cubic-bezier(.2,.8,.2,1); transform-box: view-box; transform-origin: 50% 100%; }
      @keyframes pp-bounce { 0%,100% { transform: translateY(0) } 25% { transform: translateY(-14px) } 50% { transform: translateY(0) } 70% { transform: translateY(-6px) } }
      .pp-tag { animation: pp-tag 1500ms ease-out both; transform-box: fill-box; transform-origin: 50% 100%; }
      @keyframes pp-tag { 0% { transform: translateY(10px) scale(.6); opacity: 0 } 15% { transform: translateY(0) scale(1.08); opacity: 1 } 25% { transform: scale(1) } 80% { opacity: 1 } 100% { opacity: 0; transform: translateY(-8px) } }
      .pp-flap-open { animation: pp-flap 520ms cubic-bezier(.3,.7,.3,1) both; transform-box: fill-box; transform-origin: 50% 0%; }
      @keyframes pp-flap { 0% { transform: rotateX(0) translateY(0); opacity: 1 } 100% { transform: translateY(-26px) scale(1.12) rotate(-8deg); opacity: 0 } }
      .pp-cell-pop { animation: pp-cell 420ms cubic-bezier(.2,.8,.2,1); transform-box: fill-box; transform-origin: center; }
      @keyframes pp-cell { 0% { transform: scale(.7) } 60% { transform: scale(1.12) } 100% { transform: scale(1) } }
      .pp-series { transition: opacity 260ms, transform 260ms; transform-box: fill-box; transform-origin: center; }
    `}</style>
  </>
);

/** Four-point sparkle star. */
export const Star: React.FC<{ cx: number; cy: number; r: number; fill?: string; opacity?: number; className?: string }> = ({ cx, cy, r, fill = '#facc15', opacity = 1, className }) => (
  <path
    className={className}
    opacity={opacity}
    d={`M ${cx} ${cy - r} Q ${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy} Q ${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r} Q ${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy} Q ${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r} Z`}
    fill={fill}
    pointerEvents="none"
  />
);

const stop = (e: React.PointerEvent) => e.stopPropagation();

/** A shimmering pill button lying on the table (cx, cy centre). */
export const Pill: React.FC<{ cx: number; cy: number; text: string; color: string; onClick: () => void; icon?: React.ReactNode; h?: number; size?: number; still?: boolean; label?: string }> = ({ cx, cy, text, color, onClick, icon, h = 58, size = 22, still, label }) => {
  const w = text.length * size * 0.56 + (icon ? 70 : 44);
  const id = `pp-pill-${Math.round(cx)}-${Math.round(cy)}`;
  return (
    <g
      className={still ? 'pp-btn' : 'pp-pill'}
      role="button"
      aria-label={label ?? text}
      data-pp-pill={text}
      onPointerDown={stop}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <defs>
        <clipPath id={id}>
          <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={h / 2} />
        </clipPath>
      </defs>
      {!still && <rect className="pp-ring" x={cx - w / 2 - 6} y={cy - h / 2 - 6} width={w + 12} height={h + 12} rx={h / 2 + 6} fill="none" stroke={color} strokeWidth={4} />}
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={h / 2} fill={color} filter="url(#soft-shadow)" />
      {!still && (
        <g clipPath={`url(#${id})`}>
          <rect className="pp-sheen" x={cx - w / 2} y={cy - h / 2} width={w * 0.45} height={h} fill="url(#pp-sheen)" />
        </g>
      )}
      {icon && <g transform={`translate(${cx - w / 2 + 20} ${cy - 13})`}>{icon}</g>}
      <text x={cx + (icon ? 14 : 0)} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={800} fill="#ffffff">
        {text}
      </text>
      {!still && <Star cx={cx + w / 2 - 8} cy={cy - h / 2 + 3} r={11} fill="#fde68a" className="pp-twinkle" />}
    </g>
  );
};

/** Round button lying on the paper. */
export const RoundBtn: React.FC<{ cx: number; cy: number; r?: number; color: string; onClick: () => void; label: string; children: React.ReactNode; filled?: boolean }> = ({ cx, cy, r = 30, color, onClick, label, children, filled }) => (
  <g
    className="pp-btn"
    role="button"
    aria-label={label}
    data-pp-btn={label}
    onPointerDown={stop}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
  >
    <title>{label}</title>
    <circle cx={cx} cy={cy} r={r} fill={filled ? color : '#ffffff'} stroke={color} strokeWidth={3} filter="url(#soft-shadow)" />
    {children}
  </g>
);

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (v: number) => {
  v = clamp01(v);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
export const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
