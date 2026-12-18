import React from 'react';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cached } from '../pbr/canvas';
import { getEnamelMaterial } from '../pbr/materials';
import { Boing } from './Boing';
import { lathe } from './geometry';

export type OpKind = 'plus' | 'minus' | 'equals';

/** Radius of the sign token, for scenes that have to leave room for it. */
export const SIGN_R = 0.27;
const SIGN_H = 0.12;

/** Pink plus, violet minus, navy equals: the operation is readable at a glance, whatever else is on the mat. */
const SIGN_COLOR: Record<OpKind, string> = {
  plus: '#ff4f8b',
  minus: '#7c4dff',
  equals: '#2b3a67',
};

function getTokenGeometry() {
  return cached('geo:sign-token', () =>
    lathe(
      [
        [0, 0],
        [SIGN_R - 0.05, 0],
        [SIGN_R - 0.014, 0.02],
        [SIGN_R, 0.052],
        [SIGN_R, SIGN_H - 0.04],
        [SIGN_R - 0.03, SIGN_H - 0.012],
        [SIGN_R - 0.075, SIGN_H],
        [0, SIGN_H],
      ],
      56,
    ),
  );
}

/** A bar of the glyph, lying on the token's face. */
function getBarGeometry(length: number, thick: number) {
  return cached(`geo:sign-bar:${length}:${thick}`, () => {
    const g = new RoundedBoxGeometry(length, 0.05, thick, 3, Math.min(0.022, thick * 0.4));
    g.translate(0, 0.025, 0);
    return g;
  });
}

const LONG = SIGN_R * 1.25;

/**
 * A chunky toy token with a raised + , − or = on it. It sits flat on the mat,
 * pops up when it appears and stands between the things it joins.
 */
export const OpSign: React.FC<{ kind: OpKind; position: [number, number, number]; delay?: number }> = ({ kind, position, delay = 0 }) => {
  const body = getEnamelMaterial(SIGN_COLOR[kind], { roughness: 0.28 });
  const glyph = getEnamelMaterial('#ffffff', { roughness: 0.3 });
  const thick = kind === 'equals' ? 0.07 : 0.085;
  return (
    <Boing position={position} delay={delay}>
      <mesh geometry={getTokenGeometry()} material={body} castShadow receiveShadow />
      <group position={[0, SIGN_H - 0.006, 0]}>
        {kind === 'plus' && (
          <>
            <mesh geometry={getBarGeometry(LONG, thick)} material={glyph} castShadow />
            <mesh geometry={getBarGeometry(thick, LONG)} material={glyph} castShadow />
          </>
        )}
        {kind === 'minus' && <mesh geometry={getBarGeometry(LONG, thick)} material={glyph} castShadow />}
        {kind === 'equals' && (
          <>
            <mesh geometry={getBarGeometry(LONG, thick)} material={glyph} position={[0, 0, -0.075]} castShadow />
            <mesh geometry={getBarGeometry(LONG, thick)} material={glyph} position={[0, 0, 0.075]} castShadow />
          </>
        )}
      </group>
    </Boing>
  );
};
