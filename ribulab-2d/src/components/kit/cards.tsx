import React from 'react';
import { PLACE, PLACES, decompose, formatNumber, type PlaceId } from '../../math/bilangan';
import { useUi } from '../../store/uiStore';

/* ============================================================================
 * Place-value arrow cards (Montessori), digits coloured by place.
 * A card for 300 is three digit cells wide, 50 is two, 5 is one; stacked cards
 * share their right edge, so "5" lands exactly on the last zero of "300".
 * ========================================================================== */

export const INK = '#222120';

/** Colour of a place (ink when colour coding is off). */
export function usePlaceColor(): (p: PlaceId) => string {
  const on = useUi((s) => s.colorCode);
  return (p) => (on ? PLACE[p].color : INK);
}

export function placeOfCard(v: number): PlaceId {
  return v >= 1000 ? 'ribuan' : v >= 100 ? 'ratusan' : v >= 10 ? 'puluhan' : 'satuan';
}

/** Digit cells of a card value: 1000 → 4, 300 → 3, 50 → 2, 5 → 1. */
export const cellsOf = (v: number) => String(v).length;

export interface CardGeom {
  /** width of one digit cell */
  d: number;
  /** card height */
  h: number;
}

/**
 * One arrow card whose RIGHT edge is at `right` and top at `y`. The coloured
 * arrow tab points right (towards the ones), like real arrow cards.
 */
export const ArrowCard: React.FC<{ value: number; right: number; y: number; g: CardGeom; lifted?: boolean; dim?: boolean; selected?: boolean } & Omit<React.SVGProps<SVGGElement>, 'y'>> = ({ value, right, y, g, lifted, dim, selected, ...rest }) => {
  const color = usePlaceColor();
  const place = placeOfCard(value);
  const cells = cellsOf(value);
  const pad = g.d * 0.28;
  const w = cells * g.d + pad;
  const x = right - w;
  const text = value >= 1000 ? formatNumber(value) : String(value);
  const c = color(place);
  return (
    <g {...rest} opacity={dim ? 0.45 : 1} style={{ transition: 'transform 420ms cubic-bezier(.2,.8,.2,1)', cursor: rest.onClick || rest.onPointerDown ? 'pointer' : undefined, ...(rest.style ?? {}) }}>
      <rect x={x} y={y} width={w + g.d * 0.32} height={g.h} rx={4} fill="#ffffff" stroke={selected ? c : '#141413'} strokeOpacity={selected ? 1 : 0.1} strokeWidth={selected ? 3 : 1.2} filter={lifted ? 'url(#card-shadow)' : 'url(#soft-shadow)'} />
      {/* arrow tab on the right */}
      <path d={`M ${right} ${y + 2} L ${right + g.d * 0.3} ${y + g.h / 2} L ${right} ${y + g.h - 2} Z`} fill={c} opacity={0.9} />
      {/* place colour strip along the top */}
      <rect x={x + 3} y={y + 3} width={w - 6} height={6} rx={3} fill={c} opacity={0.85} />
      <text x={right - g.d * 0.12} y={y + g.h * 0.6} textAnchor="end" dominantBaseline="middle" fontSize={g.h * 0.56} fontWeight={800} fill={c} style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: value >= 1000 ? '-0.02em' : `${g.d * 0.14}px` }}>
        {text}
      </text>
    </g>
  );
};

/** The cards that make up n in standard form: 305 → [300, 5] (zeros have no card). */
export function cardsOf(n: number): number[] {
  if (n >= 1000) return [1000];
  const d = decompose(n);
  return [d.ratusan * 100, d.puluhan * 10, d.satuan].filter((v) => v > 0);
}

/** Large coloured numeral (digits tinted by place), right-aligned at `right`. */
export const PlaceNumeral: React.FC<{ n: number; right: number; y: number; size: number; onDigit?: (p: PlaceId) => void; active?: PlaceId | null }> = ({ n, right, y, size, onDigit, active }) => {
  const color = usePlaceColor();
  const places = n >= 1000 ? PLACES : PLACES.slice(1);
  const digits = n >= 1000 ? '1000'.split('') : String(n).padStart(1, '0').split('');
  // for n < 100 show only the digits it has (no leading zeros)
  const shown = places.slice(places.length - digits.length);
  const cw = size * 0.62;
  const dot = n >= 1000 ? size * 0.24 : 0;
  return (
    <g>
      {digits.map((dg, i) => {
        const p = shown[i].id;
        const fromRight = digits.length - 1 - i;
        const cx = right - cw / 2 - fromRight * cw - (n >= 1000 && i === 0 ? dot : 0);
        return (
          <g key={i} onClick={onDigit ? () => onDigit(p) : undefined} style={{ cursor: onDigit ? 'pointer' : undefined }}>
            {onDigit && <rect x={cx - cw / 2} y={y - size * 0.55} width={cw} height={size * 1.1} rx={6} fill={active === p ? PLACE[p].tint : 'transparent'} stroke={active === p ? PLACE[p].color : 'none'} strokeWidth={2.5} />}
            <text x={cx} y={y} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={800} fill={color(p)} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {dg}
            </text>
          </g>
        );
      })}
      {n >= 1000 && (
        <text x={right - 3 * cw - dot / 2} y={y} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={800} fill={color('ribuan')}>
          .
        </text>
      )}
    </g>
  );
};
