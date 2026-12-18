import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { cached } from '../pbr/canvas';
import { getEnamelMaterial } from '../pbr/materials';
import { getLabelPlate, getLabelPlateAspect } from '../pbr/printed';

const TILT = THREE.MathUtils.degToRad(35);
const RUN = Math.cos(TILT);
const RISE = Math.sin(TILT);

/** Unit wedge (slope length 1, width 1) the plate leans on. */
function getWedge() {
  return cached('geo:plate-wedge', () => {
    const s = new THREE.Shape();
    s.moveTo(RUN / 2, 0);
    s.lineTo(-RUN / 2, 0);
    s.lineTo(-RUN / 2, RISE);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(0.5, 0, 0);
    return g;
  });
}

const unitPlane = () => cached('geo:plate-plane', () => new THREE.PlaneGeometry(1, 1));

/** How wide a plate with this text comes out, so neighbours can leave room for it. */
export function labelPlateWidth(text: string, sub?: string, height = 0.4) {
  return (sub ? height * 1.3 : height) * getLabelPlateAspect(text, sub);
}

/**
 * A paper name plate leaning on a little wooden wedge: readable from the front,
 * the iso and the top view alike. `position` is where it stands on the table.
 */
export const LabelPlate: React.FC<{
  text: string;
  sub?: string;
  accent?: string;
  position: [number, number, number];
  yaw?: number;
  /** length of the plate along its slope (world units) */
  height?: number;
  /** which edge of the plate `position` refers to */
  anchor?: 'center' | 'left' | 'right';
}> = ({ text, sub, accent = '#2e5797', position, yaw = 0, height = 0.4, anchor = 'center' }) => {
  const plate = getLabelPlate(text, sub, accent);
  const h = sub ? height * 1.3 : height;
  const w = h * plate.aspect;
  const paper = useMemo(
    () => new THREE.MeshStandardMaterial({ map: plate.tex, alphaTest: 0.5, roughness: 0.82, envMapIntensity: 0.5 }),
    [plate.tex],
  );
  useEffect(() => () => paper.dispose(), [paper]);
  const dark = useMemo(() => new THREE.Color(accent).multiplyScalar(0.72), [accent]);
  const shift = anchor === 'right' ? -w / 2 : anchor === 'left' ? w / 2 : 0;

  return (
    <group position={[position[0] + shift, position[1], position[2]]} rotation-y={yaw}>
      <mesh geometry={getWedge()} material={getEnamelMaterial(dark, { roughness: 0.5, clearcoat: 0.5 })} scale={[w * 0.96, h, h]} castShadow receiveShadow />
      <mesh
        geometry={unitPlane()}
        material={paper}
        position={[0, (h * RISE) / 2 + 0.006, 0.004]}
        rotation-x={-(Math.PI / 2 - TILT)}
        scale={[w, h, 1]}
        castShadow
        receiveShadow
      />
    </group>
  );
};
