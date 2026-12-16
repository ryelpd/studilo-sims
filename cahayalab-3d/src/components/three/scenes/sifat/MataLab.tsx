import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Apple, RobotToy, RubberDuck, TABLE_TOP, ViewWindow } from '../../kit/props';
import { BeamPath, LightSpot, RayPulses } from '../../kit/light';
import { Label3D } from '../../Label3D';
import { setRoom, useUi } from '../../../../store/uiStore';
import { setSifat, useSifat, type SeeObject } from '../../../../store/sifatStore';
import { DarkBox, DeskLamp, ModelEye } from './parts';

/* ============================================================================
 * 1A — Bagaimana mata kita melihat benda? (TP 1)
 * A cardboard dark box holds a desk lamp, a toy and a model eye. Lamp off:
 * the eye's view ("Pandangan Mata") is pitch black. Lamp on: light runs from
 * the lamp → hits the toy → bounces into the eye, and the view shows the toy.
 * ========================================================================== */

const T = TABLE_TOP;
const BOX_Z = -0.12;
const LAMP: THREE.Vector3Tuple = [-0.42, T + 0.012, BOX_Z - 0.12];
/** bulb position = lamp origin + (0.16, 0.36, 0) */
const BULB: THREE.Vector3Tuple = [LAMP[0] + 0.16, LAMP[1] + 0.36 - 0.015, LAMP[2]];
const OBJ: THREE.Vector3Tuple = [-0.02, T + 0.012, BOX_Z + 0.1];
// the eye sits further back so it looks forward at the toy and we see its iris
const EYE: THREE.Vector3Tuple = [0.36, T + 0.17, BOX_Z - 0.14];

const OBJ_INFO: Record<SeeObject, { h: number; color: string; name: string }> = {
  apel: { h: 0.05, color: '#ff5a4a', name: 'Apel merah' },
  robot: { h: 0.11, color: '#ff7a8a', name: 'Robot mainan' },
  bebek: { h: 0.06, color: '#ffd84a', name: 'Bebek karet' },
};

export const MataLab: React.FC = () => {
  const lamp = useSifat((s) => s.lamp);
  const obj = useSifat((s) => s.seeObject);
  const dark = useUi((s) => s.room) === 'gelap';
  useEffect(() => {
    setRoom('gelap');
  }, []);

  const info = OBJ_INFO[obj];
  const hit: THREE.Vector3Tuple = [OBJ[0], OBJ[1] + info.h, OBJ[2]];
  // the eye looks at the toy; its model faces local +X
  const eyeYaw = Math.atan2(-(hit[2] - EYE[2]), hit[0] - EYE[0]);
  const eyePitch = Math.atan2(hit[1] - EYE[1], Math.hypot(hit[0] - EYE[0], hit[2] - EYE[2]));
  const pupil = useMemo<THREE.Vector3Tuple>(() => {
    const d = new THREE.Vector3(hit[0] - EYE[0], hit[1] - EYE[1], hit[2] - EYE[2]).normalize().multiplyScalar(0.068);
    return [EYE[0] + d.x, EYE[1] + d.y, EYE[2] + d.z];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obj]);

  // light also scatters from the toy in other directions (faint)
  const scatter = useMemo(
    () =>
      [
        [-0.7, 0.5, 0.5],
        [0.2, 0.9, -0.4],
        [-0.3, 0.6, -0.8],
        [0.8, 0.4, -0.5],
      ].map((d) => {
        const v = new THREE.Vector3(...(d as THREE.Vector3Tuple)).normalize().multiplyScalar(0.2);
        return [hit, [hit[0] + v.x, hit[1] + v.y, hit[2] + v.z] as THREE.Vector3Tuple];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [obj],
  );

  return (
    <>
      <SceneCamera target={[0, T + 0.4, BOX_Z]} dir={[0.12, 0.28, 1]} fit={[1.6, 1.05]} minDistance={0.5} maxDistance={6} />
      <DarkBox position={[0, T, BOX_Z]} w={1.15} h={0.56} d={0.62} />
      <DeskLamp position={LAMP} on={lamp} onToggle={() => setSifat({ lamp: !lamp })} />
      <Label3D position={[LAMP[0] + 0.12, LAMP[1] + 0.48, LAMP[2]]} title={lamp ? 'Lampu menyala' : 'Lampu mati'} sub="klik sakelar hijau" color="#b45309" side="center" small />

      <group position={OBJ}>
        {obj === 'apel' && <Apple />}
        {obj === 'robot' && <RobotToy scale={0.8} rotation={[0, 1.5, 0]} />}
        {obj === 'bebek' && <RubberDuck rotation={[0, 1.5, 0]} />}
      </group>

      <ModelEye position={EYE} r={0.055} look={[eyeYaw, eyePitch]} />
      <Label3D position={[EYE[0] + 0.03, EYE[1] + 0.1, EYE[2]]} title="Mata" color="#7c3aed" side="center" small />

      {lamp && (
        <>
          {/* lamp → toy */}
          <BeamPath points={[BULB, hit]} color="#fff3c4" radius={0.01} spread={0.0015} always />
          {/* toy → eye, in the colour the toy reflects */}
          {/* stops short of the pupil: the eye camera sits on this line and would see the shaft from inside */}
          <BeamPath points={[hit, [hit[0] + (pupil[0] - hit[0]) * 0.72, hit[1] + (pupil[1] - hit[1]) * 0.72, hit[2] + (pupil[2] - hit[2]) * 0.72]]} color={info.color} radius={0.007} spread={0.001} always />
          {scatter.map((s, i) => (
            <BeamPath key={i} points={s} color={info.color} radius={0.004} spread={0.002} strength={0.35} />
          ))}
          <RayPulses points={[BULB, hit, [hit[0] + (pupil[0] - hit[0]) * 0.72, hit[1] + (pupil[1] - hit[1]) * 0.72, hit[2] + (pupil[2] - hit[2]) * 0.72]]} color="#fff2a8" count={7} speed={0.35} size={0.009} />
          <LightSpot radius={0.03} color="#fff3c4" strength={0.7} position={[hit[0], hit[1] - info.h + 0.0035, hit[2]]} rotation={[-Math.PI / 2, 0, 0]} />
        </>
      )}

      <ViewWindow
        position={[-0.05, T + 0.84, BOX_Z - 0.2]}
        eye={pupil}
        look={hit}
        fov={34}
        size={[0.42, 0.28]}
        title="Pandangan Mata"
        sub={lamp || !dark ? 'mata melihat benda' : 'gelap gulita'}
        blackout={!lamp && dark}
        hudKey="mata"
        frameColor="#f59e0b"
      />
    </>
  );
};
