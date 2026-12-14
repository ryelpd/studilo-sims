import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { BENCH_TOP, Statif } from '../../kit/Props';
import { BarMagnet } from '../../kit/BarMagnet';
import { Compass } from '../../kit/Compass';
import { Arrow3D } from '../../kit/Arrow3D';
import { useDrag } from '../../kit/useDrag';
import { barMagnetPoles, polesField, traceLine, type Vec3 } from '../../../../science/field';
import { BAR } from '../../../../science/kutub';
import { useUi } from '../../../../store/uiStore';
import { kutubLive, useKutub } from '../../../../store/kutubStore';
import { MergedLines, Thread } from './parts';

/* ============================================================================
 * 1A · Magnet gantung: a bar magnet hangs from a statif on a cotton thread.
 * The Earth's horizontal field gives a restoring torque, so after a push it
 * swings (damped) and settles with U pointing to geographic north (−Z).
 * Drag the magnet to turn it, release to let it swing.
 * ========================================================================== */

const PIVOT_Y = BENCH_TOP + 1.95;
const HANG_Y = BENCH_TOP + 0.95;
const NORTH = Math.PI / 2; // yaw at which local +X (U) points to −Z

export const GantungLab: React.FC = () => {
  const kick = useKutub((s) => s.hangKick);
  const overlay = useUi((s) => s.fieldLines);
  const st = useRef({ th: NORTH + 2.2, w: 0, held: false, grab: 0, t: 0, live: 0 });
  const g = useRef<THREE.Group>(null);
  const sway = useRef<THREE.Group>(null);

  useEffect(() => {
    if (kick === 0) return;
    const s = st.current;
    s.th = NORTH + (Math.random() > 0.5 ? 1 : -1) * (1.6 + Math.random() * 1.2);
    s.w = (Math.random() - 0.5) * 2;
  }, [kick]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.04);
    const s = st.current;
    s.t += dt;
    if (!s.held) {
      // τ = −k·sin(θ − θ_utara) − c·ω  (Earth's field on the magnet's poles)
      const a = -3.4 * Math.sin(s.th - NORTH) - 0.8 * s.w;
      s.w += a * dt;
      s.th += s.w * dt;
    }
    if (g.current) g.current.rotation.y = s.th;
    if (sway.current) {
      // tiny pendulum wobble that dies out with the swing
      sway.current.rotation.x = Math.sin(s.t * 3.1) * Math.min(0.05, Math.abs(s.w) * 0.03);
    }
    s.live += dt;
    if (s.live > 0.12) {
      s.live = 0;
      let dev = ((s.th - NORTH) * 180) / Math.PI;
      dev = ((((dev + 180) % 360) + 360) % 360) - 180;
      kutubLive.set({ hangDeg: dev, hangSettled: !s.held && Math.abs(s.w) < 0.03 && Math.abs(dev) < 3 });
    }
  });

  const drag = useDrag({
    axis: 'xz',
    planeY: HANG_Y,
    onStart: () => {
      st.current.held = true;
      st.current.w = 0;
    },
    onDrag: (p) => {
      const a = Math.atan2(-p.z, p.x);
      const s = st.current;
      // keep the end under the cursor: choose the pole end nearest to the pointer
      const d1 = Math.atan2(Math.sin(a - s.th), Math.cos(a - s.th));
      const d2 = Math.atan2(Math.sin(a + Math.PI - s.th), Math.cos(a + Math.PI - s.th));
      s.th += Math.abs(d1) < Math.abs(d2) ? d1 : d2;
    },
    onEnd: () => {
      st.current.held = false;
    },
  });

  // the magnet's own field lines in its horizontal plane (local frame, rotate with it)
  const localLines = useMemo(() => {
    const poles = barMagnetPoles([0, 0, 0], [1, 0, 0], BAR.length);
    const f = polesField(poles);
    const out: THREE.Vector3[][] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.3;
      const s: Vec3 = [poles[0].p[0] + Math.cos(a) * 0.08, 0, poles[0].p[2] + Math.sin(a) * 0.08];
      out.push(traceLine(f, s, { step: 0.03, maxSteps: 260, planeY: 0, stop: (p) => p.distanceTo(new THREE.Vector3(...poles[1].p)) < 0.06 || p.length() > 2.3 }));
    }
    return out;
  }, []);

  const earthLines = useMemo(
    () =>
      [-2.6, -1.9, 1.9, 2.6].map((x) => [new THREE.Vector3(x, BENCH_TOP + 0.03, 1.75), new THREE.Vector3(x, BENCH_TOP + 0.03, 0.4), new THREE.Vector3(x, BENCH_TOP + 0.03, -1.75)]),
    [],
  );

  return (
    <group>
      <SceneCamera target={[0, BENCH_TOP + 0.85, 0]} dir={[0.35, 0.55, 1]} fit={[6.2, 3.4]} minDistance={2.5} maxDistance={18} />
      <Statif position={[-1.0, BENCH_TOP, 0]} height={2.15} armY={1.95} arm={1.15} />
      <mesh position={[0, PIVOT_Y - 0.03, 0]} castShadow>
        <torusGeometry args={[0.03, 0.007, 8, 20]} />
        <meshStandardMaterial color="#9ca3af" metalness={1} roughness={0.3} />
      </mesh>
      <Thread from={new THREE.Vector3(0, PIVOT_Y - 0.06, 0)} to={new THREE.Vector3(0, HANG_Y + 0.215, 0)} />
      <group ref={sway} position={[0, PIVOT_Y - 0.06, 0]}>
        <group ref={g} position={[0, HANG_Y - PIVOT_Y + 0.06, 0]}>
          {/* wire stirrup holding the magnet */}
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.215, 0.007, 8, 40]} />
            <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.25} />
          </mesh>
          <BarMagnet />
          <mesh {...drag.handlers} visible={false}>
            <boxGeometry args={[BAR.length + 0.1, 0.4, 0.5]} />
          </mesh>
          {overlay && <MergedLines lines={localLines} radius={0.008} />}
        </group>
      </group>
      <Label3D position={[0, PIVOT_Y + 0.12, 0]} title="Magnet gantung" sub="seret magnet untuk memutar, lalu lepaskan" side="center" small />
      {/* geographic north marker and reference compass */}
      <Compass position={[2.2, BENCH_TOP, 0.9]} heading={NORTH} radius={0.34} />
      <Label3D position={[2.2, BENCH_TOP + 0.25, 1.35]} title="Kompas acuan" side="center" small />
      <Arrow3D from={[-2.3, BENCH_TOP + 0.02, 1.4]} dir={[0, 0, -1]} length={1.6} color="#334155" radius={0.018} />
      <Label3D position={[-2.3, BENCH_TOP + 0.1, -0.3]} title="Utara geografis (U)" side="center" small color="#334155" />
      {overlay && (
        <group>
          <MergedLines lines={earthLines} color="#56B4E9" radius={0.007} arrows={3} flow={0.06} />
          <Label3D position={[2.6, BENCH_TOP + 0.08, -1.6]} title="Medan magnet Bumi" sub="komponen mendatar → utara" side="left" small color="#0072B2" />
        </group>
      )}
    </group>
  );
};
