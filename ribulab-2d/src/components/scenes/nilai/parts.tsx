import React from 'react';
import { ArrowLeft, Hammer, Minus, Plus } from 'lucide-react';
import { blockHref } from '../../kit/blocks';
import type { PlaceId } from '../../../math/bilangan';
import { size } from './layout';

/* Small SVG pieces of the workbench: block sprites, round − / + buttons,
   the hammer badge, the shimmering Gabung pill and local keyframes. */

/** Shared defs + keyframes for the scene (rendered once). */
export const NilaiDefs: React.FC = () => (
  <>
    <defs>
      <radialGradient id="nl-shadow">
        <stop offset="0%" stopColor="#3b2a14" stopOpacity={0.34} />
        <stop offset="70%" stopColor="#3b2a14" stopOpacity={0.12} />
        <stop offset="100%" stopColor="#3b2a14" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="nl-burst">
        <stop offset="0%" stopColor="#fff7d6" stopOpacity={0.95} />
        <stop offset="45%" stopColor="#fde68a" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#fde68a" stopOpacity={0} />
      </radialGradient>
      <linearGradient id="nl-sheen" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0%" stopColor="#fff" stopOpacity={0} />
        <stop offset="50%" stopColor="#fff" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#fff" stopOpacity={0} />
      </linearGradient>
    </defs>
    <style>{`
      .nl-wiggle { animation: nl-wiggle 560ms ease-in-out; transform-box: fill-box; transform-origin: 50% 90%; }
      @keyframes nl-wiggle { 0%,100% { transform: rotate(0deg) } 18% { transform: rotate(-1.6deg) } 38% { transform: rotate(1.3deg) } 58% { transform: rotate(-0.9deg) } 78% { transform: rotate(0.5deg) } }
      .nl-pill { animation: nl-bob 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; cursor: pointer; }
      @keyframes nl-bob { 0%,100% { transform: translateY(0) scale(1) } 50% { transform: translateY(-3px) scale(1.035) } }
      .nl-pill:hover { filter: brightness(1.08); }
      .nl-sheen { animation: nl-sheen 1.8s ease-in-out infinite; transform-box: fill-box; }
      @keyframes nl-sheen { 0% { transform: translateX(-100%) } 60%,100% { transform: translateX(200%) } }
      .nl-ring { animation: nl-ring 1.4s ease-in-out infinite; }
      @keyframes nl-ring { 0%,100% { opacity: 0.25 } 50% { opacity: 0.9 } }
      .nl-btn { cursor: pointer; transition: transform 120ms; transform-box: fill-box; transform-origin: center; }
      .nl-btn:active { transform: scale(0.92); }
      .nl-block { transition: transform 420ms cubic-bezier(.2,.8,.2,1), opacity 200ms; }
      .nl-hammer { transform-box: fill-box; transform-origin: 70% 80%; }
      .nl-hammer:hover { animation: nl-tap 500ms ease-in-out; }
      @keyframes nl-tap { 0%,100% { transform: rotate(0) } 40% { transform: rotate(-24deg) } 70% { transform: rotate(8deg) } }
      .nl-twinkle { animation: nl-twinkle 1.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
      @keyframes nl-twinkle { 0%,100% { transform: scale(0.6); opacity: .4 } 50% { transform: scale(1.15); opacity: 1 } }
    `}</style>
  </>
);

/** A Dienes block sprite with a soft contact shadow; (x, y) is its top-left. */
export const BlockSprite: React.FC<{ kind: PlaceId; x: number; y: number; opacity?: number; scale?: number; shadow?: boolean }> = ({ kind, x, y, opacity = 1, scale = 1, shadow = true }) => {
  const { w, h } = size(kind);
  const sw = w * scale;
  const sh = h * scale;
  const ox = x + (w - sw) / 2;
  const oy = y + (h - sh) / 2;
  return (
    <g opacity={opacity} pointerEvents="none">
      {shadow && <ellipse cx={ox + sw / 2} cy={oy + sh - 2} rx={sw / 2 + 5} ry={Math.max(5, sw * 0.09)} fill="url(#nl-shadow)" />}
      <image href={blockHref(kind)} x={ox} y={oy} width={sw} height={sh} preserveAspectRatio="none" />
    </g>
  );
};

/** Round − or + button lying on the paper (diameter 64 world units). */
export const RoundBtn: React.FC<{ cx: number; cy: number; kind: 'plus' | 'minus'; color: string; disabled?: boolean; onClick: () => void; label: string }> = ({ cx, cy, kind, color, disabled, onClick, label }) => {
  const Icon = kind === 'plus' ? Plus : Minus;
  return (
    <g
      className="nl-btn"
      role="button"
      aria-label={label}
      data-nl-btn={label}
      opacity={disabled ? 0.38 : 1}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <circle cx={cx} cy={cy} r={32} fill={kind === 'plus' ? color : '#ffffff'} stroke={color} strokeWidth={3.5} filter="url(#soft-shadow)" />
      <Icon x={cx - 15} y={cy - 15} width={30} height={30} color={kind === 'plus' ? '#ffffff' : color} strokeWidth={3.2} />
    </g>
  );
};

/** Hammer badge on the front block: tap to break it 1 → 10. */
export const HammerBadge: React.FC<{ cx: number; cy: number; color: string; onClick: () => void; label: string }> = ({ cx, cy, color, onClick, label }) => (
  <g
    className="nl-btn"
    role="button"
    aria-label={label}
    data-nl-hammer={label}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
  >
    <title>{label}</title>
    <circle cx={cx} cy={cy} r={23} fill="#ffffff" stroke={color} strokeWidth={3} filter="url(#soft-shadow)" />
    <g className="nl-hammer">
      <Hammer x={cx - 13} y={cy - 13} width={26} height={26} color="#31302d" strokeWidth={2.4} />
    </g>
  </g>
);

/** Shimmering pill "Gabung jadi 1 Puluhan" centred at (cx, cy). */
export const GabungPill: React.FC<{ cx: number; cy: number; text: string; color: string; onClick: () => void }> = ({ cx, cy, text, color, onClick }) => {
  const w = text.length * 10.3 + 64;
  const h = 48;
  const id = `nl-pill-clip-${Math.round(cx)}`;
  return (
    <g
      className="nl-pill"
      role="button"
      aria-label={text}
      data-nl-gabung={text}
      onPointerDown={(e) => e.stopPropagation()}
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
      <rect className="nl-ring" x={cx - w / 2 - 6} y={cy - h / 2 - 6} width={w + 12} height={h + 12} rx={h / 2 + 6} fill="none" stroke={color} strokeWidth={4} />
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={h / 2} fill={color} filter="url(#soft-shadow)" />
      <g clipPath={`url(#${id})`}>
        <rect className="nl-sheen" x={cx - w / 2} y={cy - h / 2} width={w * 0.5} height={h} fill="url(#nl-sheen)" />
      </g>
      <ArrowLeft x={cx - w / 2 + 14} y={cy - 12} width={24} height={24} color="#ffffff" strokeWidth={3} />
      <Star cx={cx + w / 2 - 6} cy={cy - h / 2 + 2} r={11} fill="#fde68a" className="nl-twinkle" />
      <Star cx={cx - w / 2 + 30} cy={cy + h / 2 - 2} r={7} fill="#fde68a" className="nl-twinkle" />
      <text x={cx + 14} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={800} fill="#ffffff">
        {text}
      </text>
    </g>
  );
};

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
