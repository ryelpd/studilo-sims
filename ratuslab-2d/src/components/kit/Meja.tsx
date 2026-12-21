import React from 'react';

/* ============================================================================
 * Shared lab table (Nano Banana set `meja`: a light-oak tabletop in front of a
 * plain grey wall, like OptikaLab's bench). The wood covers the whole screen
 * below a thin wall strip behind the top HUD pills; pass MEJA_BG as the
 * Stage's `bg`. Everything in the 1600 × 1000 world lies on the wood.
 * ========================================================================== */

const href = () => `${import.meta.env.BASE_URL}assets/layers/meja/kayu.webp`;

/** CSS background: grey wall (top 92 px) + the oak tabletop covering the rest. */
export const MEJA_BG = () =>
  `url("${href()}") center 92px / cover no-repeat, linear-gradient(#cfccc6, #c4c2bc 92px, #c4c2bc)`;

/** Soft contact shadow of an object lying on the table. */
export const TableShadow: React.FC<{ x: number; y: number; w: number; h?: number; opacity?: number }> = ({ x, y, w, h = 10, opacity = 0.18 }) => (
  <ellipse cx={x + w / 2} cy={y} rx={w / 2 + 4} ry={h} fill="#3b2a14" opacity={opacity} style={{ filter: 'blur(5px)' }} pointerEvents="none" />
);
