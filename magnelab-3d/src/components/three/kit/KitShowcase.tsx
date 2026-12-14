import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import { SceneCamera } from '../Viewport';
import { barMagnetPoles, polesField, ringSeeds, wireField, type Vec3 } from '../../../science/field';
import { BarMagnet, CoinMagnet } from './BarMagnet';
import { Compass } from './Compass';
import { Galvanometer } from './Galvanometer';
import { Coil, CoilBlock, Wire } from './Coil';
import { FieldLines } from './FieldLines';
import { IronFilings } from './IronFilings';
import { RightHand } from './RightHand';
import { Arrow3D } from './Arrow3D';
import { OKABE } from './colors';
import { BENCH_TOP, Battery, Bulb, LabBench, Nail, Paperclip, PowerSupply, Statif } from './Props';
import { useDrag } from './useDrag';

/* Dev-only kit gallery: open the app with ?kit (or ?kit=x,z,width to zoom) to inspect every shared part. */
const focus = (() => {
  const v = new URLSearchParams(window.location.search).get('kit');
  const n = v ? v.split(',').map(Number) : [];
  return n.length === 3 && n.every(Number.isFinite) ? n : [0, 0, 9];
})();

export const KitShowcase: React.FC = () => {
  const [mx, setMx] = useState(-1.2);
  const y = BENCH_TOP;
  const poles = useMemo(() => barMagnetPoles([mx, y + 0.11, 0.6], [1, 0, 0], 1.6), [mx, y]);
  const field = useMemo(() => polesField(poles), [poles]);
  const drag = useDrag({ axis: 'x', planeY: y + 0.11, bounds: [[-3, 1]], getPosition: () => new THREE.Vector3(mx, y + 0.11, 0.6), onDrag: (p) => setMx(p.x) });
  const seeds = useMemo<Vec3[]>(() => ringSeeds(poles[0].p, 0.12, 10, [1, 0, 0]), [poles]);
  const wf = useMemo(() => wireField([2.6, 0, -1], [0, 1, 0], 3), []);
  return (
    <>
      <SceneCamera target={[focus[0], y + 0.3, focus[1]]} dir={[0.25, 0.8, 1]} fit={[focus[2], focus[2] / 2]} />
      <LabBench />
      <group>
        <mesh {...drag.handlers} position={[mx, y + 0.11, 0.6]} visible={false}>
          <boxGeometry args={[1.7, 0.3, 0.4]} />
        </mesh>
        <BarMagnet position={[mx, y + 0.11, 0.6]} />
        <FieldLines field={field} seeds={seeds} version={mx.toFixed(2)} trace={{ step: 0.04, maxSteps: 300, stop: (p) => p.distanceTo(new THREE.Vector3(...poles[1].p)) < 0.08 }} />
        <IronFilings field={field} version={mx.toFixed(2)} size={[4, 1.2]} center={[-1, y + 0.002, 1.6]} />
        <Compass position={[1.4, y, 0.6]} field={field} />
        {[-2.4, -1.8, -1.2, -0.6, 0, 0.6].map((x) => (
          <Compass key={x} mini position={[x, y, -0.1]} radius={0.14} field={field} />
        ))}
      </group>
      <Galvanometer position={[-3.4, y, -1]} value={Math.sin(mx * 2)} />
      <Coil position={[-1.4, y + 0.4, -1.2]} />
      <CoilBlock position={[0.4, y + 0.35, -1.2]} radius={0.3} inner={0.18} length={0.7} />
      <PowerSupply position={[3.4, y, -1.3]} volts={6} amps={1.2} />
      <Battery position={[1.8, y + 0.07, 1.6]} />
      <Bulb position={[2.6, y, 1.6]} glow={0.8} />
      <Paperclip position={[3.2, y + 0.008, 1.6]} />
      <Nail position={[3.4, y + 0.02, 1.2]} />
      <CoinMagnet position={[3.9, y + 0.03, 1.6]} />
      <Statif position={[-3.9, y, 1.3]} />
      <Wire points={[[2.6, y, -1], [2.6, y + 1.2, -1]]} radius={0.02} insulated={false} />
      <FieldLines field={wf} seeds={[0.25, 0.45, 0.7].map((r) => [2.6 + r, y + 0.6, -1] as Vec3)} version="w" trace={{ step: 0.04, maxSteps: 120, planeY: y + 0.6 }} color={OKABE.B} />
      <RightHand mode="grip" thumb={[0, 1, 0]} fingers={[0, 0, -1]} position={[2.6, y + 0.9, -1]} scale={0.7} />
      <RightHand mode="flat" thumb={[0, 1, 0]} fingers={[1, 0, 0]} position={[4.3, y + 0.8, 0.3]} scale={0.7} />
      <Arrow3D from={[-3, y + 1.4, 0]} dir={[1, 0, 0]} length={1} color={OKABE.F} />
      <Arrow3D from={[-3, y + 1.7, 0]} dir={[1, 0, 0]} length={1} color={OKABE.e} dashed />
    </>
  );
};
