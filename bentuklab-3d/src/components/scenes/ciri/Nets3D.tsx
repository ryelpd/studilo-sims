import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, Html, Line } from '@react-three/drei';
import { INK3, limasPoints, solidDims } from '../../three/Solid3D';
import { FACE_COLOR, SOLID, isLimas, limasN, type SolidId } from '../../../math/solids';
import { boxNetExtent, coneHalfAngle, coneNet, limasAlas } from '../../../math/ciri';

/* ============================================================================
 * "Buka Jaring": the solid unfolds into its net on the table.
 *  - kubus / balok: 5 panels hinge open around the bottom face, the lid
 *    rides on the back panel (a cross of 6 squares / rectangles);
 *  - tabung: lies on its side, the curved skin unrolls into a rectangle while
 *    the two circles hinge down;
 *  - kerucut: the curved skin flattens into a sector (juring) and the base
 *    circle flips out over the rim.
 * `t` (a ref, 0 folded → 1 flat) is driven by the parent every frame.
 * ========================================================================== */

type V3 = [number, number, number];
const TH = 0.026;
const HALF_PI = Math.PI / 2;
/** 0 before a, 1 after b, smooth between (lets the lids move after the skin). */
const smooth = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Fit the open net into maxX × maxZ table units. */
function fitScale(x: number, z: number, maxX: number, maxZ: number) {
  return Math.min(1, maxX / x, maxZ / z);
}

const paperMat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });

/** Small paper label lying on a net panel once the net is flat. */
const NetLabel: React.FC<{ position: V3; text: string; color: string; show: boolean; big?: boolean }> = ({ position, text, color, show, big }) => (
  <Html position={position} center zIndexRange={[30, 10]} style={{ pointerEvents: 'none', transition: 'opacity 0.35s', opacity: show ? 1 : 0 }}>
    <div className={`font-hand whitespace-nowrap rounded-lg bg-white/95 px-2 font-bold leading-tight shadow-sm ${big ? 'py-0.5 text-[22px]' : 'py-0.5 text-[16px]'}`} style={{ color, border: `2px solid ${color}` }}>
      {text}
    </div>
  </Html>
);

/* ---------------------------------------------------------------- box */

const BoxNet: React.FC<{ kind: 'kubus' | 'balok'; size: number; t: React.MutableRefObject<number>; faces: boolean; maxX: number; maxZ: number; open: boolean }> = ({ kind, size, t, faces, maxX, maxZ, open }) => {
  const { w, h, d } = solidDims(kind, size);
  const base = SOLID[kind].color;
  const col = faces ? FACE_COLOR.datar : base;
  const mat = useMemo(() => paperMat(col), [col]);
  const front = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const ext = boxNetExtent(w, h, d);
  const fit = fitScale(ext.x, ext.zMax - ext.zMin, maxX, maxZ);
  useFrame(() => {
    const k = t.current;
    const a = HALF_PI * (1 - k);
    if (front.current) front.current.rotation.x = -a;
    if (back.current) back.current.rotation.x = a;
    if (lid.current) lid.current.rotation.x = a;
    if (right.current) right.current.rotation.z = a;
    if (left.current) left.current.rotation.z = -a;
    if (root.current) {
      const s = 1 + (fit - 1) * k;
      root.current.scale.setScalar(s);
      root.current.position.z = (d / 2) * k * s;
    }
  });
  const panel = (pw: number, pd: number, pos: V3) => (
    <mesh position={pos} material={mat} castShadow receiveShadow>
      <boxGeometry args={[pw, TH, pd]} />
      <Edges color={INK3} threshold={20} lineWidth={2.2} />
    </mesh>
  );
  return (
    <group ref={root}>
      {panel(w, d, [0, TH / 2, 0])}
      <group ref={front} position={[0, 0, d / 2]}>
        {panel(w, h, [0, TH / 2, h / 2])}
        <NetLabel position={[0, 0.05, h / 2]} text="2" color={col} show={open} big />
      </group>
      <group ref={back} position={[0, 0, -d / 2]}>
        {panel(w, h, [0, TH / 2, -h / 2])}
        <NetLabel position={[0, 0.05, -h / 2]} text="5" color={col} show={open} big />
        <group ref={lid} position={[0, 0, -h]}>
          {panel(w, d, [0, TH / 2, -d / 2])}
          <NetLabel position={[0, 0.05, -d / 2]} text="6" color={col} show={open} big />
        </group>
      </group>
      <group ref={right} position={[w / 2, 0, 0]}>
        {panel(h, d, [h / 2, TH / 2, 0])}
        <NetLabel position={[h / 2, 0.05, 0]} text="3" color={col} show={open} big />
      </group>
      <group ref={left} position={[-w / 2, 0, 0]}>
        {panel(h, d, [-h / 2, TH / 2, 0])}
        <NetLabel position={[-h / 2, 0.05, 0]} text="4" color={col} show={open} big />
      </group>
      <NetLabel position={[0, 0.05, 0]} text="1" color={col} show={open} big />
    </group>
  );
};

/* ---------------------------------------------------------------- tabung */

const SEG = 72;

const CylNet: React.FC<{ size: number; t: React.MutableRefObject<number>; faces: boolean; maxX: number; maxZ: number; open: boolean }> = ({ size, t, faces, maxX, maxZ, open }) => {
  const { h, r } = solidDims('tabung', size);
  const L = 2 * Math.PI * r;
  const base = SOLID.tabung.color;
  const skinCol = faces ? FACE_COLOR.lengkung : base;
  const capCol = faces ? FACE_COLOR.datar : base;
  const skinMat = useMemo(() => paperMat(skinCol), [skinCol]);
  const capMat = useMemo(() => paperMat(capCol), [capCol]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array((SEG + 1) * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const idx: number[] = [];
    for (let i = 0; i < SEG; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    return g;
  }, []);
  const rimA = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const rimB = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const seamA = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const seamB = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const capF = useRef<THREE.Group>(null);
  const capB = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const fit = fitScale(L, h + 4 * r, maxX, maxZ);
  const circle = useMemo(() => Array.from({ length: 65 }, (_, i) => [Math.cos((i / 64) * Math.PI * 2) * r, 0.016, Math.sin((i / 64) * Math.PI * 2) * r] as V3), [r]);
  const last = useRef(-1);
  const bend = (k: number) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const rho = k > 0.995 ? Infinity : r / (1 - k);
    const ra: number[] = [];
    const rb: number[] = [];
    for (let i = 0; i <= SEG; i++) {
      const u = -L / 2 + (L * i) / SEG;
      let x = u;
      let y = 0;
      if (Number.isFinite(rho)) {
        const ph = u / rho;
        x = rho * Math.sin(ph);
        y = rho * (1 - Math.cos(ph));
      }
      y += 0.012;
      pos.setXYZ(i * 2, x, y, -h / 2);
      pos.setXYZ(i * 2 + 1, x, y, h / 2);
      ra.push(x, y + 0.004, -h / 2);
      rb.push(x, y + 0.004, h / 2);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    rimA.current?.geometry?.setPositions(ra);
    rimB.current?.geometry?.setPositions(rb);
    seamA.current?.geometry?.setPositions([ra[0], ra[1], ra[2], rb[0], rb[1], rb[2]]);
    const e = ra.length - 3;
    seamB.current?.geometry?.setPositions([ra[e], ra[e + 1], ra[e + 2], rb[e], rb[e + 1], rb[e + 2]]);
  };
  useLayoutEffect(() => bend(t.current)); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => {
    const k = t.current;
    if (k !== last.current) {
      last.current = k;
      bend(k);
    }
    const a = HALF_PI * (1 - k);
    if (capF.current) capF.current.rotation.x = -a;
    if (capB.current) capB.current.rotation.x = a;
    if (root.current) root.current.scale.setScalar(1 + (fit - 1) * k);
  });
  const init = useMemo(() => Array.from({ length: SEG + 1 }, (_, i) => [i, 0, 0] as V3), []);
  return (
    <group ref={root}>
      <mesh geometry={geo} material={skinMat} castShadow receiveShadow />
      <Line ref={rimA} points={init} color={INK3} lineWidth={2.4} />
      <Line ref={rimB} points={init} color={INK3} lineWidth={2.4} />
      <Line ref={seamA} points={[[0, 0, 0], [1, 0, 0]]} color={INK3} lineWidth={1.4} />
      <Line ref={seamB} points={[[0, 0, 0], [1, 0, 0]]} color={INK3} lineWidth={1.4} />
      <group ref={capF} position={[0, 0, h / 2]}>
        <group position={[0, 0, r]}>
          <mesh rotation={[-HALF_PI, 0, 0]} position={[0, 0.012, 0]} material={capMat} castShadow receiveShadow>
            <circleGeometry args={[r, 64]} />
          </mesh>
          <Line points={circle} color={INK3} lineWidth={2.4} />
          <NetLabel position={[0, 0.05, 0]} text="lingkaran" color={capCol} show={open} />
        </group>
      </group>
      <group ref={capB} position={[0, 0, -h / 2]}>
        <group position={[0, 0, -r]}>
          <mesh rotation={[-HALF_PI, 0, 0]} position={[0, 0.012, 0]} material={capMat} castShadow receiveShadow>
            <circleGeometry args={[r, 64]} />
          </mesh>
          <Line points={circle} color={INK3} lineWidth={2.4} />
          <NetLabel position={[0, 0.05, 0]} text="lingkaran" color={capCol} show={open} />
        </group>
      </group>
      <NetLabel position={[0, 0.06, 0]} text="persegi panjang" color={skinCol} show={open} big />
    </group>
  );
};

/* ---------------------------------------------------------------- kerucut */

const RS = 10;
const AS = 64;

const ConeNetModel: React.FC<{ size: number; t: React.MutableRefObject<number>; faces: boolean; maxX: number; maxZ: number; open: boolean }> = ({ size, t, faces, maxX, maxZ, open }) => {
  const { h, r } = solidDims('kerucut', size);
  const { s, theta } = coneNet(r, h);
  const base = SOLID.kerucut.color;
  const skinCol = faces ? FACE_COLOR.lengkung : base;
  const capCol = faces ? FACE_COLOR.datar : base;
  const skinMat = useMemo(() => paperMat(skinCol), [skinCol]);
  const capMat = useMemo(() => paperMat(capCol), [capCol]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RS + 1) * (AS + 1) * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < RS; i++)
      for (let j = 0; j < AS; j++) {
        const a = i * (AS + 1) + j;
        const b = a + AS + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    g.setIndex(idx);
    return g;
  }, []);
  const rim = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const seamA = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const seamB = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const cap = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const halfX = Math.max(s * Math.sin(Math.min(Math.PI / 2, theta / 2)), r);
  const zLen = s + 2 * r - Math.min(0, s * Math.cos(theta / 2));
  const fit = fitScale(2 * halfX, zLen, maxX, maxZ);
  // drawn upside down: the cap flips over the rim, so -y ends up on top
  const circle = useMemo(() => Array.from({ length: 65 }, (_, i) => [Math.cos((i / 64) * Math.PI * 2) * r, -0.018, Math.sin((i / 64) * Math.PI * 2) * r] as V3), [r]);
  const last = useRef(-1);
  const shape = (k: number) => {
    const psi = 2 * Math.PI + (theta - 2 * Math.PI) * k;
    const beta = coneHalfAngle(theta, psi);
    const sb = Math.sin(beta);
    const cb = Math.cos(beta);
    const top = s * cb;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const pt = (rho: number, al: number): V3 => {
      const ps = HALF_PI + (al - theta / 2) * (psi / theta);
      return [rho * sb * Math.cos(ps), top - rho * cb + 0.012, rho * sb * Math.sin(ps)];
    };
    for (let i = 0; i <= RS; i++)
      for (let j = 0; j <= AS; j++) {
        const p = pt((s * i) / RS, (theta * j) / AS);
        pos.setXYZ(i * (AS + 1) + j, p[0], p[1], p[2]);
      }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const rimPts: number[] = [];
    for (let j = 0; j <= AS; j++) rimPts.push(...pt(s, (theta * j) / AS));
    rim.current?.geometry?.setPositions(rimPts);
    seamA.current?.geometry?.setPositions([...pt(0, 0), ...pt(s, 0)]);
    seamB.current?.geometry?.setPositions([...pt(0, theta), ...pt(s, theta)]);
    // base circle hinges on the rim point facing the camera
    const rr = s * sb;
    if (cap.current) {
      cap.current.position.set(0, 0, rr);
      cap.current.rotation.x = Math.PI * smooth(0.45, 1, k);
    }
  };
  useLayoutEffect(() => shape(t.current)); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => {
    const k = t.current;
    if (k !== last.current) {
      last.current = k;
      shape(k);
    }
    if (root.current) {
      const sc = 1 + (fit - 1) * k;
      root.current.scale.setScalar(sc);
      root.current.position.z = (-zLen / 2) * k * sc;
    }
  });
  const init2 = useMemo(() => [[0, 0, 0], [1, 0, 0]] as V3[], []);
  const initRim = useMemo(() => Array.from({ length: AS + 1 }, (_, i) => [i, 0, 0] as V3), []);
  return (
    <group ref={root}>
      <mesh geometry={geo} material={skinMat} castShadow receiveShadow />
      <Line ref={rim} points={initRim} color={INK3} lineWidth={2.4} />
      <Line ref={seamA} points={init2} color={INK3} lineWidth={1.4} />
      <Line ref={seamB} points={init2} color={INK3} lineWidth={1.4} />
      <group ref={cap}>
        <group position={[0, 0, -r]}>
          <mesh rotation={[-HALF_PI, 0, 0]} position={[0, -0.014, 0]} material={capMat} castShadow receiveShadow>
            <circleGeometry args={[r, 64]} />
          </mesh>
          <Line points={circle} color={INK3} lineWidth={2.4} />
          <NetLabel position={[0, -0.05, 0]} text="lingkaran" color={capCol} show={open} />
        </group>
      </group>
      <NetLabel position={[0, 0.06, s * 0.62]} text="juring" color={skinCol} show={open} big />
    </group>
  );
};

/* ---------------------------------------------------------------- limas */

/**
 * Limas: the base polygon stays on the table, each triangle hinges on its
 * base edge and swings outward until the net lies flat like a star.
 */
const LimasNet: React.FC<{ kind: SolidId; size: number; t: React.MutableRefObject<number>; faces: boolean; maxX: number; maxZ: number; open: boolean }> = ({ kind, size, t, faces, maxX, maxZ, open }) => {
  const n = isLimas(kind) ? limasN(kind) : 4;
  const { h } = solidDims(kind, size);
  const { base } = useMemo(() => limasPoints(kind, size), [kind, size]);
  const col = faces ? FACE_COLOR.datar : SOLID[kind].color;
  const mat = useMemo(() => paperMat(col), [col]);
  // edges: midpoint, outward yaw, half length; triangle slant height
  const sides = useMemo(
    () =>
      base.map((a, i) => {
        const b = base[(i + 1) % n];
        const m: V3 = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
        const inr = Math.hypot(m[0], m[2]);
        return { m, yaw: Math.atan2(m[0], m[2]), e: Math.hypot(b[0] - a[0], b[2] - a[2]), inr, sl: Math.hypot(h, inr), fold: Math.PI - Math.atan2(h, inr) };
      }),
    [base, n, h],
  );
  const triGeo = useMemo(
    () =>
      sides.map(({ e, sl }) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-e / 2, TH / 2, 0, e / 2, TH / 2, 0, 0, TH / 2, sl]), 3));
        g.setIndex([0, 2, 1]);
        g.computeVertexNormals();
        return g;
      }),
    [sides],
  );
  const baseGeo = useMemo(() => {
    const sh = new THREE.Shape(base.map((p) => new THREE.Vector2(p[0], -p[2])));
    return new THREE.ShapeGeometry(sh);
  }, [base]);
  const hinges = useRef<Array<THREE.Group | null>>([]);
  const root = useRef<THREE.Group>(null);
  const reach = Math.max(...sides.map((sd) => sd.inr + sd.sl));
  const fit = fitScale(2 * reach, 2 * reach, maxX, maxZ);
  useFrame(() => {
    const k = t.current;
    sides.forEach((sd, i) => {
      const g = hinges.current[i];
      if (g) g.rotation.x = -sd.fold * (1 - k);
    });
    if (root.current) root.current.scale.setScalar(1 + (fit - 1) * k);
  });
  const outline = useMemo(() => [...base, base[0]].map((p) => [p[0], TH + 0.004, p[2]] as V3), [base]);
  return (
    <group ref={root}>
      <mesh geometry={baseGeo} material={mat} rotation={[-HALF_PI, 0, 0]} position={[0, TH / 2, 0]} castShadow receiveShadow />
      <Line points={outline} color={INK3} lineWidth={2.4} />
      {sides.map((sd, i) => (
        <group key={i} position={sd.m} rotation={[0, sd.yaw, 0]}>
          <group ref={(g) => void (hinges.current[i] = g)}>
            <mesh geometry={triGeo[i]} material={mat} castShadow receiveShadow />
            <Line points={[[-sd.e / 2, TH + 0.004, 0], [0, TH + 0.004, sd.sl], [sd.e / 2, TH + 0.004, 0]]} color={INK3} lineWidth={2.4} />
            <NetLabel position={[0, 0.05, sd.sl * 0.36]} text={`${i + 1}`} color={col} show={open} big />
          </group>
        </group>
      ))}
      <Html position={[0, 0.06, 0]} center zIndexRange={[30, 10]} style={{ pointerEvents: 'none', transition: 'opacity 0.35s', opacity: open ? 1 : 0 }}>
        <div className="font-hand whitespace-nowrap rounded-lg bg-white/95 px-2 py-0.5 text-center font-bold leading-tight shadow-sm" style={{ color: col, border: `2px solid ${col}` }}>
          <div className="text-[18px]">alas: {limasAlas(n)}</div>
          <div className="text-[15px]">+ {n} segitiga</div>
        </div>
      </Html>
    </group>
  );
};

/* ---------------------------------------------------------------- switch */

export const NetModel: React.FC<{ kind: SolidId; size: number; t: React.MutableRefObject<number>; faces: boolean; position?: V3; maxX: number; maxZ: number; open: boolean }> = ({ kind, position, ...p }) => (
  <group position={position}>
    {(kind === 'kubus' || kind === 'balok') && <BoxNet kind={kind} {...p} />}
    {kind === 'tabung' && <CylNet {...p} />}
    {kind === 'kerucut' && <ConeNetModel {...p} />}
    {isLimas(kind) && <LimasNet kind={kind} {...p} />}
  </group>
);
