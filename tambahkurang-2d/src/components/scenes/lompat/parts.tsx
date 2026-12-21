import React from 'react';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { sayText } from '../../../math/speech';

/* ============================================================================
 * Modul 2 shared scene parts: colours, the title slip and the big sentence
 * slip (tap to hear it), and a round paper button for in-world controls.
 * ========================================================================== */

/** 2A colours: the start number, the hops (+1 arrows, frog green), the result. */
export const START_C = '#ea580c';
export const HOP_C = '#16a34a';
export const INK = '#1f2937';

/** Hand-titled slip at the top-left of the table. */
export const TitleSlip: React.FC<{
  text: string;
  sub: string;
  tape?: string;
}> = ({ text, sub, tape = TAPES.biru }) => (
  <PaperSlip x={36} y={34} w={404} h={150} tilt={-1.5} tape={tape} seed={11}>
    <HandTitle x={64} y={94} text={text} size={42} color="#7dd3fc" />
    <Pencil x={64} y={150} size={28} color="#57534e">
      {sub}
    </Pencil>
  </PaperSlip>
);

export interface Piece {
  text: string;
  color: string;
  /** faded placeholder ("+ … = …") */
  ghost?: boolean;
  /** a glowing highlighter behind (the lit "=") */
  glow?: boolean;
  /** extra space before this piece (world units) */
  gap?: number;
}

/** Big maths sentence on a lined slip at the top; tapping reads it aloud. */
export const SentenceSlip: React.FC<{
  pieces: Piece[];
  under?: React.ReactNode;
  spoken: string;
  size?: number;
}> = ({ pieces, under, spoken, size = 112 }) => {
  const x = 476;
  const w = 930;
  const cx = x + w / 2;
  return (
    <g style={{ cursor: 'pointer' }} onPointerUp={() => sayText(spoken)}>
      <PaperSlip x={x} y={26} w={w} h={222} kind="lined" tape={TAPES.kuning} seed={23} tilt={0.6}>
        <text x={cx} y={114} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={800} style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: 2 }}>
          {pieces.map((p, i) => (
            <tspan key={i} fill={p.color} opacity={p.ghost ? 0.28 : 1} dx={p.gap}>
              {(i ? ' ' : '') + p.text}
            </tspan>
          ))}
        </text>
        {under}
        {/* speaker hint */}
        <g transform={`translate(${x + w - 58} 62)`} opacity={0.7}>
          <circle r={26} fill="#f1f5f9" />
          <path d="M -11 -6 h 6 l 8 -7 v 26 l -8 -7 h -6 z" fill="#334155" />
          <path d="M 7 -7 q 6 7 0 14" fill="none" stroke="#334155" strokeWidth={3} strokeLinecap="round" />
        </g>
      </PaperSlip>
    </g>
  );
};

/** A round paper button lying on the table (in-world control; the HUD has an equal one). */
export const PaperButton: React.FC<
  {
    cx: number;
    cy: number;
    r?: number;
    color: string;
    onTap?: () => void;
    children?: React.ReactNode;
    disabled?: boolean;
    label: string;
  } & Omit<React.SVGProps<SVGGElement>, 'children'>
> = ({ cx, cy, r = 54, color, onTap, children, disabled, label, ...rest }) => (
  <g role="button" aria-label={label} style={{ cursor: disabled ? 'default' : 'pointer' }} opacity={disabled ? 0.4 : 1} onPointerUp={disabled ? undefined : onTap} {...rest}>
    <circle cx={cx} cy={cy + 4} r={r} fill="#3b2a14" opacity={0.16} style={{ filter: 'blur(4px)' }} />
    <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke={color} strokeWidth={7} />
    {children}
  </g>
);
