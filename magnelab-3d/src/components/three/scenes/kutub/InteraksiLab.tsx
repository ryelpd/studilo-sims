import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { BENCH_TOP } from '../../kit/Props';
import { IronFilings } from '../../kit/IronFilings';
import { Arrow3D } from '../../kit/Arrow3D';
import { OKABE } from '../../kit/colors';
import { useDrag } from '../../kit/useDrag';
import { polesField, sumFields, traceLine, uniformField, type FieldFn, type Pole, type Vec3 } from '../../../../science/field';
import { footprint, magnetPoles, obb, pairReport, separation, type MagnetPose } from '../../../../science/kutub';
import { useUi } from '../../../../store/uiStore';
import { getKutub, kutubLive, setKutub, useKutub } from '../../../../store/kutubStore';
import { AcrylicPlate, CompassGrid, MagnetBody, MergedLines } from './parts';

/* ============================================================================
 * 1A · Interaksi kutub: two magnets (bar / horseshoe) slide on the bench.
 * Drag one (XZ, orbit locked) — the other is pushed or pulled by the real
 * pole forces (gentle sliding with friction, no overlap). A grid of mini
 * compasses follows the summed field (plus the weak Earth field), a frosted
 * plate with 3D iron filings and traced field lines show the pattern.
 * ========================================================================== */

const Y = BENCH_TOP + 0.11;
const PLATE_Y = BENCH_TOP + 0.235;
const BOUNDS: [[number, number], [number, number]] = [
  [-3.7, 3.7],
  [-1.65, 1.75],
];
const PLATE: [number, number] = [5.2, 2.5];
const PLATE_C: [number, number] = [0, 0.1];
const EARTH: Vec3 = [0, 0, -0.025];

const GRID = (() => {
  const pts: Array<[number, number]> = [];
  for (let x = -3.85; x <= 3.86; x += 0.55) for (let z = -1.75; z <= 1.86; z += 0.52) pts.push([+x.toFixed(2), +z.toFixed(2)]);
  return pts;
})();

function inside(m: MagnetPose, x: number, z: number, pad: number) {
  const o = obb(m);
  const dx = x - o.c[0];
  const dz = z - o.c[1];
  const a = dx * o.ax[0][0] + dz * o.ax[0][1];
  const b = dx * o.ax[1][0] + dz * o.ax[1][1];
  return Math.abs(a) < o.h[0] + pad && Math.abs(b) < o.h[1] + pad;
}

function traceLines(poles: Pole[], planeY: number): THREE.Vector3[][] {
  const f = polesField(poles.map((p) => ({ ...p, p: [p.p[0], planeY, p.p[2]] as Vec3 })));
  const out: THREE.Vector3[][] = [];
  const souths = poles.filter((p) => p.q < 0);
  for (const pole of poles) {
    if (pole.q <= 0) continue;
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.13;
      const s: Vec3 = [pole.p[0] + Math.cos(a) * 0.09, planeY, pole.p[2] + Math.sin(a) * 0.09];
      const line = traceLine(f, s, {
        step: 0.035,
        maxSteps: 320,
        planeY,
        stop: (p) => Math.abs(p.x) > 4.2 || p.z < -2.05 || p.z > 2.05 || souths.some((q) => Math.hypot(p.x - q.p[0], p.z - q.p[2]) < 0.07),
      });
      out.push(line);
    }
  }
  return out;
}

export const InteraksiLab: React.FC = () => {
  const magA = useKutub((s) => s.magA);
  const magB = useKutub((s) => s.magB);
  const fieldView = useKutub((s) => s.fieldView);
  const compasses = useKutub((s) => s.compasses);
  const selected = useKutub((s) => s.selected);
  const overlay = useUi((s) => s.fieldLines);

  const pose = useRef<{ A: MagnetPose; B: MagnetPose }>({ A: { ...magA }, B: { ...magB } });
  const vel = useRef({ A: new THREE.Vector2(), B: new THREE.Vector2() });
  const held = useRef<'A' | 'B' | null>(null);
  const gA = useRef<THREE.Group>(null);
  const gB = useRef<THREE.Group>(null);
  const [ver, setVer] = useState(0);
  const lastVer = useRef('');
  const clock = useRef({ ver: 0, live: 0, settle: 0 });
  const [report, setReport] = useState(() => pairReport(magA, magB, Y));

  // store → live poses (rotate / swap type / reset from the HUD)
  useEffect(() => {
    pose.current.A = { ...magA };
    vel.current.A.set(0, 0);
    setVer((v) => v + 1);
  }, [magA]);
  useEffect(() => {
    pose.current.B = { ...magB };
    vel.current.B.set(0, 0);
    setVer((v) => v + 1);
  }, [magB]);

  const fieldRef = useRef<FieldFn>(uniformField(EARTH));
  const hideRef = useRef<(x: number, z: number) => boolean>(() => false);
  const showFilings = overlay && fieldView !== 'garis';
  const showLines = overlay && fieldView !== 'serbuk';

  const poles = useMemo(() => [...magnetPoles(pose.current.A, Y), ...magnetPoles(pose.current.B, Y)], [ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const magnetField = useMemo(() => polesField(poles), [poles]);
  // keep the plate clear right above the magnets so they stay visible under the frosted sheet
  const holes = useMemo<Array<[number, number, number, number]>>(
    () =>
      [pose.current.A, pose.current.B].map((m) => {
        const o = obb(m);
        const ex = Math.abs(o.ax[0][0]) * o.h[0] + Math.abs(o.ax[1][0]) * o.h[1] + 0.03;
        const ez = Math.abs(o.ax[0][1]) * o.h[0] + Math.abs(o.ax[1][1]) * o.h[1] + 0.03;
        return [o.c[0] - PLATE_C[0] - ex, o.c[1] - PLATE_C[1] - ez, o.c[0] - PLATE_C[0] + ex, o.c[1] - PLATE_C[1] + ez];
      }),
    [ver], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lines = useMemo(() => (showLines ? traceLines(poles, showFilings ? PLATE_Y + 0.012 : Y) : []), [poles, showLines, showFilings]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.04);
    const P = pose.current;
    const V = vel.current;
    // forces (equal and opposite)
    const rep = pairReport(P.A, P.B, Y);
    const forces = { A: new THREE.Vector2(-rep.fB[0], -rep.fB[1]), B: new THREE.Vector2(rep.fB[0], rep.fB[1]) };
    let moving = false;
    (['A', 'B'] as const).forEach((k) => {
      if (held.current === k) {
        V[k].set(0, 0);
        return;
      }
      const F = forces[k];
      const v = V[k];
      const STATIC = 0.32;
      if (v.lengthSq() < 1e-4 && F.length() < STATIC) {
        v.set(0, 0);
        return;
      }
      // kinetic friction + viscous damping → gentle sliding
      const fr = v.lengthSq() > 1e-6 ? v.clone().normalize().multiplyScalar(-0.22) : new THREE.Vector2();
      v.addScaledVector(F.add(fr), dt * 1.6);
      v.multiplyScalar(Math.exp(-3.2 * dt));
      if (v.length() > 1.1) v.setLength(1.1);
      P[k].x += v.x * dt;
      P[k].z += v.y * dt;
      moving = moving || v.lengthSq() > 1e-4;
    });
    // no overlap
    const mtv = separation(P.A, P.B, 0.004);
    if (mtv) {
      const share = held.current === 'A' ? [0, 1] : held.current === 'B' ? [1, 0] : [0.5, 0.5];
      P.A.x -= mtv[0] * share[0];
      P.A.z -= mtv[1] * share[0];
      P.B.x += mtv[0] * share[1];
      P.B.z += mtv[1] * share[1];
      // n pushes B away from A: cancel the approaching velocity components
      const n = new THREE.Vector2(mtv[0], mtv[1]).normalize();
      const va = V.A.dot(n);
      if (va > 0) V.A.addScaledVector(n, -va);
      const vb = V.B.dot(n);
      if (vb < 0) V.B.addScaledVector(n, -vb);
    }
    (['A', 'B'] as const).forEach((k) => {
      const f = footprint(P[k].kind);
      const r = Math.max(f.hx, f.hz) * 0.6;
      P[k].x = THREE.MathUtils.clamp(P[k].x, BOUNDS[0][0] + r, BOUNDS[0][1] - r);
      P[k].z = THREE.MathUtils.clamp(P[k].z, BOUNDS[1][0] + 0.2, BOUNDS[1][1] - 0.2);
    });
    gA.current?.position.set(P.A.x, Y, P.A.z);
    gB.current?.position.set(P.B.x, Y, P.B.z);
    if (gA.current) gA.current.rotation.y = P.A.rot;
    if (gB.current) gB.current.rotation.y = P.B.rot;

    // live compass field + hide compasses under magnets / plate
    const pl = [...magnetPoles(P.A, Y), ...magnetPoles(P.B, Y)];
    fieldRef.current = sumFields([polesField(pl), uniformField(EARTH)]);
    const plateOn = showFilings;
    hideRef.current = (x, z) =>
      inside(P.A, x, z, 0.16) || inside(P.B, x, z, 0.16) || (plateOn && Math.abs(x - PLATE_C[0]) < PLATE[0] / 2 + 0.12 && Math.abs(z - PLATE_C[1]) < PLATE[1] / 2 + 0.12);

    // dirty flag for filings / lines (≈ 10 Hz while things move)
    const c = clock.current;
    c.ver += dt;
    c.live += dt;
    const key = [P.A.x, P.A.z, P.B.x, P.B.z].map((v) => v.toFixed(2)).join(',');
    if (key !== lastVer.current && c.ver > 0.1) {
      lastVer.current = key;
      c.ver = 0;
      setVer((v) => v + 1);
    }
    if (c.live > 0.15) {
      c.live = 0;
      kutubLive.set({ pair: rep });
      setReport(rep);
    }
    // persist when everything has settled
    if (!moving && !held.current) {
      c.settle += dt;
      const s = getKutub();
      if (c.settle > 0.3 && (Math.abs(s.magA.x - P.A.x) > 0.005 || Math.abs(s.magA.z - P.A.z) > 0.005 || Math.abs(s.magB.x - P.B.x) > 0.005 || Math.abs(s.magB.z - P.B.z) > 0.005)) {
        setKutub({ magA: { ...P.A }, magB: { ...P.B } });
      }
    } else c.settle = 0;
  });

  const mkDrag = (k: 'A' | 'B') => ({
    axis: 'xz' as const,
    planeY: Y,
    bounds: BOUNDS,
    getPosition: () => new THREE.Vector3(pose.current[k].x, Y, pose.current[k].z),
    onStart: () => {
      held.current = k;
      if (getKutub().selected !== k) setKutub({ selected: k });
    },
    onDrag: (p: THREE.Vector3) => {
      pose.current[k].x = p.x;
      pose.current[k].z = p.z;
    },
    onEnd: () => {
      held.current = null;
    },
  });
  const dragA = useDrag(mkDrag('A'));
  const dragB = useDrag(mkDrag('B'));

  const P = pose.current;
  const mid: [number, number, number] = [(P.A.x + P.B.x) / 2, Y + 0.55, (P.A.z + P.B.z) / 2];
  const tone = report.kind === 'tarik' ? '#047857' : report.kind === 'tolak' ? '#b45309' : '#475569';
  const title = report.kind === 'tarik' ? 'Tarik-menarik' : report.kind === 'tolak' ? 'Tolak-menolak' : 'Interaksi lemah';
  const fMag = Math.hypot(report.fB[0], report.fB[1]);
  const fLen = Math.min(0.9, 0.18 + Math.log10(1 + fMag * 3) * 0.55);

  return (
    <group>
      <SceneCamera target={[0, BENCH_TOP + 0.1, 0.15]} dir={[0, 1.05, 0.82]} fit={[8.2, 4.4]} minDistance={3} maxDistance={22} />
      {(['A', 'B'] as const).map((k) => {
        const m = k === 'A' ? magA : magB;
        const drag = k === 'A' ? dragA : dragB;
        const f = footprint(m.kind);
        return (
          <group key={k} ref={k === 'A' ? gA : gB} position={[P[k].x, Y, P[k].z]} rotation={[0, P[k].rot, 0]}>
            <MagnetBody kind={m.kind} glow={selected === k ? 0.25 : 0} />
            <mesh {...drag.handlers} position={[f.cx, 0, 0]} visible={false}>
              <boxGeometry args={[f.hx * 2 + 0.08, 0.34, f.hz * 2 + 0.08]} />
            </mesh>
            <Label3D position={[f.cx, 0.32, 0]} title={`Magnet ${k}`} sub={m.kind === 'batang' ? 'batang' : 'ladam (U)'} side="center" small color={selected === k ? '#1d4ed8' : '#334155'} />
          </group>
        );
      })}
      {report.kind !== 'lemah' && (
        <>
          <Label3D position={mid} title={title} sub={`kutub ${report.facing[0]} – ${report.facing[1]} berhadapan`} side="center" color={tone} />
          <Arrow3D from={[P.B.x, Y + 0.3, P.B.z]} dir={[report.fB[0], 0, report.fB[1]]} length={fLen} color={OKABE.F} radius={0.022} />
          <Arrow3D from={[P.A.x, Y + 0.3, P.A.z]} dir={[-report.fB[0], 0, -report.fB[1]]} length={fLen} color={OKABE.F} radius={0.022} />
        </>
      )}
      {compasses && <CompassGrid points={GRID} y={BENCH_TOP} radius={0.12} field={fieldRef} hidden={hideRef} />}
      {showFilings && (
        <group>
          <AcrylicPlate size={PLATE} position={[PLATE_C[0], PLATE_Y - 0.006, PLATE_C[1]]} />
          <IronFilings field={magnetField} version={ver} size={PLATE} center={[PLATE_C[0], PLATE_Y, PLATE_C[1]]} ref0={1.6} holes={holes} />
        </group>
      )}
      {showLines && <MergedLines lines={lines} radius={0.009} arrows={2} />}
    </group>
  );
};
