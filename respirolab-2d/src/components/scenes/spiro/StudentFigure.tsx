import React from 'react';
import type { Activity, Posture } from '../../../store/recordsStore';
import { ArtPlaceholder, LayeredArt, findLayer, fitArt, useArtManifest, type ArtLayer, type Box, type LayerXf } from './LayeredArt';
import { INK, type P } from './svgUtil';

/* ============================================================================
 * 2A subject. The body itself is layered Nano Banana 3 art
 * (/assets/layers/student-<posture>/manifest.json); breathing is done by
 * scaling the chest / belly layers. Until the layers exist a neutral
 * placeholder with a breathing indicator is shown (no procedural anatomy).
 * Vector context effects (sweat, fever heat, motion lines) sit on top.
 * ========================================================================== */

export const FIGURE_ART_ID: Record<Posture, string> = {
  berdiri: 'student-berdiri',
  duduk: 'student-duduk',
  berbaring: 'student-berbaring',
};

const BOX: Record<Posture, Box> = {
  berdiri: { x: 120, y: 150, w: 480, h: 535 },
  duduk: { x: 100, y: 190, w: 520, h: 490 },
  berbaring: { x: 70, y: 320, w: 660, h: 320 },
};

export interface FigureGeom {
  /** chest point (world) for the "dada naik" callout */
  chest: P;
  /** head centre (world) for effects */
  head: P;
  headR: number;
}

const anchorOf = (anchors: Record<string, [number, number]>, ...keys: string[]) => {
  for (const k of Object.keys(anchors)) if (keys.some((q) => k.toLowerCase().includes(q))) return anchors[k];
  return undefined;
};

function breathXf(posture: Posture, fill: number) {
  return (l: ArtLayer): LayerXf | undefined => {
    const id = l.id.toLowerCase();
    const chest = /chest|dada|thorax|torso/.test(id);
    const belly = /belly|perut|abdomen/.test(id);
    if (!chest && !belly) return undefined;
    const k = chest ? 0.07 : 0.05;
    // lying on the back: the front rises upward; otherwise (side view facing right) it bulges forward
    return posture === 'berbaring' ? { sy: 1 + k * fill, sx: 1 + 0.01 * fill, ox: 0.5, oy: 1 } : { sx: 1 + k * fill, sy: 1 + 0.015 * fill, ox: 0, oy: 0.6 };
  };
}

/** Geometry used by callouts/effects (from manifest anchors when present). */
export function useFigureGeom(posture: Posture): FigureGeom {
  const m = useArtManifest(FIGURE_ART_ID[posture]);
  const box = BOX[posture];
  const fallback: FigureGeom =
    posture === 'berbaring'
      ? { chest: [box.x + box.w * 0.45, box.y + box.h * 0.45], head: [box.x + box.w * 0.15, box.y + box.h * 0.55], headR: 50 }
      : { chest: [box.x + box.w * 0.62, box.y + box.h * 0.36], head: [box.x + box.w * 0.55, box.y + box.h * 0.12], headR: 50 };
  if (!m || m === 'missing') return fallback;
  const f = fitArt(m, box);
  const chestL = findLayer(m, 'chest', 'dada', 'thorax', 'torso');
  const headL = findLayer(m, 'head', 'kepala');
  const chestA = anchorOf(m.anchors, 'chest', 'dada') ?? (chestL ? [chestL.x + chestL.w * (posture === 'berbaring' ? 0.5 : 0.9), chestL.y + chestL.h * (posture === 'berbaring' ? 0.1 : 0.4)] : undefined);
  const headA = anchorOf(m.anchors, 'head', 'kepala') ?? (headL ? [headL.x + headL.w / 2, headL.y + headL.h / 2] : undefined);
  return {
    chest: chestA ? f.toWorld(chestA) : fallback.chest,
    head: headA ? f.toWorld(headA) : fallback.head,
    headR: headL ? (Math.max(headL.w, headL.h) / 2) * f.s : fallback.headR,
  };
}

export const StudentFigure: React.FC<{
  fill: number;
  posture: Posture;
  activity: Activity;
  t: number;
  onTap?: () => void;
}> = ({ fill, posture, activity, t, onTap }) => {
  const m = useArtManifest(FIGURE_ART_ID[posture]);
  const box = BOX[posture];
  const bob = activity === 'bergerak' && posture === 'berdiri' ? Math.abs(Math.cos(t * 5.2)) * 5 : 0;
  const tap = onTap
    ? (e: React.PointerEvent) => {
        e.stopPropagation();
        onTap();
      }
    : undefined;

  if (m && m !== 'missing') {
    return (
      <g transform={`translate(0 ${-bob})`}>
        <LayeredArt manifest={m} box={box} xf={breathXf(posture, fill)} onPointerDown={tap} cursor={onTap ? 'pointer' : undefined} />
      </g>
    );
  }

  // placeholder: neutral frame + breathing indicator (until layered art exists)
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2 + 30;
  const r = 70 + 36 * fill;
  return (
    <g onPointerDown={tap} style={onTap ? { cursor: 'pointer' } : undefined}>
      <ArtPlaceholder box={box} title={m === null ? 'Memuat ilustrasi siswa…' : 'Ilustrasi siswa (lapisan Nano Banana 3)'} note={m === 'missing' ? `posisi: ${posture} · aset belum tersedia` : undefined}>
        <circle cx={cx} cy={cy} r={r} fill="#bae6fd" stroke="#0284c7" strokeWidth={4} opacity={0.9} />
        <text x={cx} y={cy + 8} fontSize={24} fontWeight={800} fill="#075985" textAnchor="middle">
          dada
        </text>
      </ArtPlaceholder>
    </g>
  );
};

/** Floor line / lane marks behind the figure (scenery, not anatomy). */
export const FigureGround: React.FC<{ posture: Posture; activity: Activity; t: number }> = ({ posture, activity, t }) => {
  const lane = activity === 'olahraga' ? '#fdba74' : activity === 'bergerak' ? '#5eead4' : '#cbd5e1';
  const floorY = posture === 'berbaring' ? 650 : 690;
  return (
    <g pointerEvents="none">
      <line x1={70} y1={floorY} x2={730} y2={floorY} stroke={lane} strokeWidth={8} strokeLinecap="round" />
      {activity !== 'istirahat' &&
        [0, 1, 2, 3, 4, 5].map((i) => {
          const off = activity === 'bergerak' && posture === 'berdiri' ? (t * 120) % 110 : 0;
          const x = 90 + ((i * 110 - off + 660) % 660);
          return <line key={i} x1={x} y1={floorY + 14} x2={x + 50} y2={floorY + 14} stroke={lane} strokeWidth={5} strokeLinecap="round" />;
        })}
    </g>
  );
};

/** Sweat drops / fever heat waves / walking motion lines (vector effects). */
export const FigureEffects: React.FC<{ geom: FigureGeom; posture: Posture; activity: Activity; feverish: boolean; t: number }> = ({ geom, posture, activity, feverish, t }) => {
  const [hx, hy] = geom.head;
  const r = geom.headR;
  return (
    <g pointerEvents="none">
      {activity === 'olahraga' &&
        [0, 1, 2].map((i) => {
          const k = (((t * 0.9 + i / 3) % 1) + 1) % 1;
          const x = hx - r * 1.1 + i * r * 0.5;
          const y = hy - r * 1.2 + k * r * 1.2;
          return (
            <path
              key={i}
              d={`M${x} ${y - 13}C${x + 9} ${y - 2} ${x + 9} ${y + 8} ${x} ${y + 8}C${x - 9} ${y + 8} ${x - 9} ${y - 2} ${x} ${y - 13}Z`}
              fill="#7dd3fc"
              stroke={INK}
              strokeWidth={3}
              opacity={1 - k * 0.6}
            />
          );
        })}
      {feverish &&
        [-1, 0, 1].map((i) => {
          const x = hx + i * r * 0.7;
          const y0 = hy - r * 1.4;
          const w = Math.sin(t * 4 + i) * 4;
          return <path key={i} d={`M${x} ${y0}q${8 + w} -12 0 -24q${-8 - w} -12 0 -24`} fill="none" stroke="#ef4444" strokeWidth={5} strokeLinecap="round" opacity={0.85} />;
        })}
      {activity === 'bergerak' && posture === 'berdiri' &&
        [0, 1, 2].map((i) => (
          <line key={i} x1={110 - i * 14} y1={330 + i * 60} x2={170 - i * 14} y2={330 + i * 60} stroke="#14b8a6" strokeWidth={7} strokeLinecap="round" opacity={0.7} />
        ))}
    </g>
  );
};
