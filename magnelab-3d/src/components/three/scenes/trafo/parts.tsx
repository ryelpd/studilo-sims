import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeElements, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { OKABE } from '../../kit/colors';

/* ============================================================================
 * Modul 4 transformer parts (PBR):
 *  - acClock: one slowed-down AC phase shared by every animated part
 *    (50 Hz shown at ~0.5 Hz so students can follow the reversal).
 *  - <LaminatedCore>: real stacked silicon-steel laminations (instanced
 *    plates with insulation gaps, interleaved U-I joints at the corners).
 *  - <Winding>: bobbin + layered winding with a cutaway quadrant, an outer
 *    real helix whose visible turns scale with N, and AC current markers.
 *  - <FluxPath>: unlit overlay of the alternating flux loop in the core.
 * ========================================================================== */

export const acClock = { phase: 0, t: 0, freq: 0.5 };

/** Advance the shared AC phase once per frame (mount once per scene). */
export const AcClock: React.FC<{ running?: boolean }> = ({ running = true }) => {
  useFrame((_, dt) => {
    acClock.t += Math.min(dt, 0.05);
    if (running) acClock.phase = (acClock.phase + Math.min(dt, 0.05) * acClock.freq * Math.PI * 2) % (Math.PI * 2);
  });
  return null;
};

/* ------------------------------------------------------------------------- */
/* Laminated core                                                             */
/* ------------------------------------------------------------------------- */

export interface CoreProps {
  /** outer width (x), height (y), depth (z) */
  w: number;
  h: number;
  d: number;
  /** limb / yoke thickness */
  t: number;
  plates?: number;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  opacity?: number;
}

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Core-type (U-I) square core, origin = bottom centre. Laminations stack along Z. */
export const LaminatedCore: React.FC<CoreProps & ThreeElements['group']> = ({ w, h, d, t, plates = 16, onClick, opacity = 1, ...rest }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = plates * 4;
  const edge = usePbrMaps('laminated_steel', [1, 1]);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const pitch = d / plates;
    const thick = pitch * 0.84;
    let k = 0;
    for (let i = 0; i < plates; i++) {
      const z = -d / 2 + pitch * (i + 0.5);
      const odd = i % 2 === 1;
      // odd plates: yokes run full width; even plates: limbs run full height (interleaved joints)
      const parts: Array<[number, number, number, number]> = odd
        ? [
            [0, t / 2, w, t],
            [0, h - t / 2, w, t],
            [-(w - t) / 2, h / 2, t, h - 2 * t],
            [(w - t) / 2, h / 2, t, h - 2 * t],
          ]
        : [
            [-(w - t) / 2, h / 2, t, h],
            [(w - t) / 2, h / 2, t, h],
            [0, t / 2, w - 2 * t, t],
            [0, h - t / 2, w - 2 * t, t],
          ];
      for (const [x, y, sx, sy] of parts) {
        _p.set(x, y, z);
        _s.set(sx, sy, thick);
        _m.compose(_p, _q, _s);
        im.setMatrixAt(k, _m);
        const v = 0.86 + ((i * 37 + k * 11) % 9) * 0.018;
        im.setColorAt(k, _c.setRGB(v, v * 1.01, v * 1.04));
        k++;
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [w, h, d, t, plates]);
  const face = usePbrMaps('soft_iron', [0.8, 0.8]);
  const coreBox = useMemo(() => {
    // one draw per material: faces ±x ±y = lamination edges (group 0), ±z = sheet faces (group 1)
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.clearGroups();
    g.addGroup(0, 24, 0);
    g.addGroup(24, 12, 1);
    return g;
  }, []);
  const mats = useMemo(() => {
    const transparent = opacity < 1;
    const e = new THREE.MeshStandardMaterial({ ...edge, color: '#d5dce4', metalness: 0.45, roughness: 0.5, envMapIntensity: 1.2, transparent, opacity });
    const f = new THREE.MeshStandardMaterial({ ...face, color: '#bcc5cf', metalness: 0.8, roughness: 0.38, envMapIntensity: 1.1, transparent, opacity, normalScale: new THREE.Vector2(0.4, 0.4) });
    return [e, f];
  }, [edge, face, opacity]);
  useLayoutEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  return (
    <group {...rest}>
      <instancedMesh ref={ref} args={[undefined, undefined, count]} material={mats} castShadow onClick={onClick}>
        <primitive object={coreBox} attach="geometry" />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------------------------- */
/* Winding with cutaway                                                       */
/* ------------------------------------------------------------------------- */

export interface WindingProps {
  /** physical turns (visual turns scale with it) */
  turns: number;
  height: number;
  rIn: number;
  rOut: number;
  /** cutaway: open quadrant centred on this angle (rad, 0 = +Z) */
  cutAt?: number;
  /** current markers: amplitude 0..1 (0 = none) */
  current?: number;
  /** which waveform drives the markers: primary (sin) or secondary (cos, Lenz) */
  phase?: 'sin' | 'cos' | 'dc';
  /** warm emissive glow (heating) 0..1 */
  heat?: number;
  /** x-ray: translucent copper */
  ghost?: boolean;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  /** visual-turn divisor (N / div turns shown) */
  div?: number;
  flange?: boolean;
}

const CUT = Math.PI / 2;

export function visualTurns(N: number, div = 20) {
  return Math.round(THREE.MathUtils.clamp(N / div, 4, 80));
}

/** Coil around the local +Y axis, origin = coil centre. */
export const Winding: React.FC<WindingProps & ThreeElements['group']> = ({ turns, height, rIn, rOut, cutAt = 0, current = 0, phase = 'sin', heat = 0, ghost = false, onClick, div = 20, flange = true, ...rest }) => {
  const vt = visualTurns(turns, div);
  const pitch = height / vt;
  const wireR = Math.min(0.026, pitch * 0.42);
  const rHelix = rOut + wireR * 0.6;
  const thetaStart = cutAt + CUT / 2;
  const thetaLen = Math.PI * 2 - CUT;

  const helix = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < vt; k++) {
      const pts: THREE.Vector3[] = [];
      const n = 28;
      for (let i = 0; i <= n; i++) {
        const f = i / n;
        const th = thetaStart + f * thetaLen;
        const y = -height / 2 + pitch * (k + 0.5) + ((th - thetaStart) / (Math.PI * 2)) * pitch - pitch * 0.4;
        pts.push(new THREE.Vector3(rHelix * Math.sin(th), y, rHelix * Math.cos(th)));
      }
      parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wireR, 7, false));
    }
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return g;
  }, [vt, height, pitch, rHelix, wireR, thetaStart, thetaLen]);

  // winding cross-section faces at the cut
  const cutFaces = useMemo(() => {
    const mk = (th: number) => {
      const g = new THREE.PlaneGeometry(rOut - rIn, height);
      g.translate((rIn + rOut) / 2, 0, 0);
      // plane lies in XY (normal +Z); rotate so its +X runs along the radius at angle th
      g.rotateY(th - Math.PI / 2);
      return g;
    };
    const a = mk(thetaStart);
    const b = mk(thetaStart + thetaLen);
    // flip normals of the second face so both look out of the cut
    const g = mergeGeometries([a, b]);
    a.dispose();
    b.dispose();
    return g;
  }, [rIn, rOut, height, thetaStart, thetaLen]);

  const bobbin = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(rIn, rIn, height + 0.06, 40, 1, true, thetaStart, thetaLen)];
    if (flange)
      for (const sy of [-1, 1]) {
        const f = new THREE.CylinderGeometry(rOut + 0.07, rOut + 0.07, 0.036, 48, 1, false, thetaStart, thetaLen);
        f.translate(0, sy * (height / 2 + 0.018), 0);
        parts.push(f);
      }
    const g = mergeGeometries(parts);
    parts.forEach((x) => x.dispose());
    return g;
  }, [rIn, rOut, height, thetaStart, thetaLen, flange]);

  const markers = useRef<THREE.InstancedMesh>(null);
  const M = Math.min(26, vt * 2 + 6);
  const st = useRef({ s: 0 });
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), sc: new THREE.Vector3() }), []);
  useFrame((_, dtRaw) => {
    const im = markers.current;
    if (!im) return;
    const dt = Math.min(dtRaw, 0.05);
    const w = phase === 'dc' ? 1 : phase === 'sin' ? Math.sin(acClock.phase) : Math.cos(acClock.phase);
    const amp = current * w;
    // ~0.7 turn per second at full current, reversing with the AC sign; DC creeps steadily
    const ds = (phase === 'dc' ? current * 0.35 : amp * 0.7) / vt;
    st.current.s = (st.current.s + dt * ds + 1) % 1;
    const total = vt * Math.PI * 2;
    for (let i = 0; i < M; i++) {
      const s = (st.current.s + i / M) % 1;
      const th = thetaStart + s * total;
      const local = (((th - thetaStart) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const inCut = local > thetaLen;
      const y = -height / 2 + s * height;
      const r = rHelix + wireR * 2.2;
      tmp.p.set(r * Math.sin(th), y, r * Math.cos(th));
      const dir = amp >= 0 ? 1 : -1;
      tmp.t.set(Math.cos(th) * dir, (height / total) * dir, -Math.sin(th) * dir).normalize();
      tmp.q.setFromUnitVectors(tmp.up, tmp.t);
      const size = inCut || Math.abs(amp) < 0.04 ? 0 : 0.6 + 0.4 * Math.min(1, Math.abs(amp) * 1.3);
      tmp.sc.setScalar(size);
      _m.compose(tmp.p, tmp.q, tmp.sc);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
  });

  const copper = ghost ? 0.28 : 1;
  const cRep = useMemo<[number, number]>(() => [3, Math.max(0.25, Math.round((turns / 512) * 4) / 4)], [turns]);
  return (
    <group {...rest}>
      {/* bobbin tube + flanges (one mesh) */}
      <mesh geometry={bobbin} onClick={onClick} castShadow receiveShadow>
        <PbrMaterial tex="bakelite" color="#33373e" roughness={0.52} side={THREE.DoubleSide} transparent={ghost} opacity={ghost ? 0.28 : 1} depthWrite={!ghost} />
      </mesh>
      {/* inner winding layers (dense) */}
      <mesh onClick={onClick} castShadow receiveShadow>
        <cylinderGeometry args={[rOut - 0.004, rOut - 0.004, height, 48, 1, true, thetaStart, thetaLen]} />
        <PbrMaterial tex="copper_coil" repeat={cRep} metalness={0.85} roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.15} color="#e0a080" emissive="#ff5a14" emissiveIntensity={heat * 0.8} transparent={ghost} opacity={copper} depthWrite={!ghost} />
      </mesh>
      <mesh geometry={cutFaces} onClick={onClick}>
        <PbrMaterial tex="copper_coil" repeat={[0.4, cRep[1]]} metalness={0.7} roughness={0.42} color="#c98663" emissive="#ff5a14" emissiveIntensity={heat * 0.8} side={THREE.DoubleSide} transparent={ghost} opacity={copper} depthWrite={!ghost} />
      </mesh>
      {/* outer layer: real enamelled wire */}
      <mesh geometry={helix} onClick={onClick} castShadow>
        <PbrMaterial tex="copper" metalness={1} roughness={0.2} clearcoat={0.9} clearcoatRoughness={0.08} color="#ffc6a6" envMapIntensity={1.3} emissive="#ff6a1a" emissiveIntensity={heat * 0.7} transparent={ghost} opacity={copper} depthWrite={!ghost} />
      </mesh>
      <instancedMesh ref={markers} args={[undefined, undefined, M]} frustumCulled={false} renderOrder={12}>
        <coneGeometry args={[0.028, 0.08, 10]} />
        <meshBasicMaterial color={OKABE.I} toneMapped={false} />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------------------------- */
/* Flux overlay                                                               */
/* ------------------------------------------------------------------------- */

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number, z: number) {
  const pts: THREE.Vector3[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
    }
  };
  // counter-clockwise seen from +Z starting bottom-right … we want: up the left limb, right along top, down the right limb
  corner(x0 + r, y0 + r, Math.PI); // bottom-left (from left going down → we'll reverse later)
  corner(x1 - r, y0 + r, Math.PI * 1.5);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  // that sequence runs bottom-left → bottom-right → top-right → top-left (counter-clockwise seen from +Z);
  // reverse it so the loop goes up the left limb and down the right limb (clockwise seen from +Z)
  return pts.reverse();
}

export interface FluxPathProps {
  /** loop centre-line rectangle (core local coords) */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** flux amplitude 0..1; 'dc' = constant flux (no change) */
  amp: number;
  mode: 'ac' | 'dc' | 'off';
  loops?: number;
  spread?: number;
}

/** Unlit alternating flux loop drawn through the core (depthTest off). */
export const FluxPath: React.FC<FluxPathProps & ThreeElements['group']> = ({ x0, y0, x1, y1, amp, mode, loops = 3, spread = 0.09, ...rest }) => {
  const curves = useMemo(() => {
    const out: THREE.CatmullRomCurve3[] = [];
    for (let i = 0; i < loops; i++) {
      const o = (i - (loops - 1) / 2) * spread;
      out.push(new THREE.CatmullRomCurve3(roundedRect(x0 - o, y0 - o, x1 + o, y1 + o, 0.12 + Math.max(0, o), 0), true, 'centripetal'));
    }
    return out;
  }, [x0, y0, x1, y1, loops, spread]);
  const tubes = useMemo(() => curves.map((c) => ({ core: new THREE.TubeGeometry(c, 120, 0.01, 6, true), rim: new THREE.TubeGeometry(c, 120, 0.017, 6, true) })), [curves]);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const heads = useRef<THREE.InstancedMesh>(null);
  const per = 5;
  const st = useRef({ u: 0 });
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), s: new THREE.Vector3() }), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const w = mode === 'ac' ? Math.sin(acClock.phase) : mode === 'dc' ? 1 : 0;
    const a = amp * w;
    if (mode === 'ac') st.current.u = (st.current.u + dt * a * 0.12 + 1) % 1;
    const vis = mode === 'off' ? 0 : 0.25 + 0.75 * Math.min(1, Math.abs(a));
    mats.current.forEach((m) => m && (m.opacity = vis));
    const im = heads.current;
    if (!im) return;
    let k = 0;
    curves.forEach((c) => {
      for (let i = 0; i < per; i++) {
        const u = (st.current.u + i / per) % 1;
        c.getPointAt(u, tmp.p);
        c.getTangentAt(u, tmp.t);
        if (a < 0) tmp.t.negate();
        tmp.q.setFromUnitVectors(tmp.up, tmp.t);
        tmp.s.setScalar(mode === 'off' || Math.abs(a) < 0.05 ? 0 : 0.55 + 0.45 * Math.min(1, Math.abs(a)));
        _m.compose(tmp.p, tmp.q, tmp.s);
        im.setMatrixAt(k++, _m);
      }
    });
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <group {...rest}>
      {tubes.map((g, i) => (
        <group key={i}>
          <mesh geometry={g.rim} renderOrder={20} visible={mode !== 'off'}>
            <meshBasicMaterial color="#0b1220" transparent opacity={0.4} depthTest={false} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh geometry={g.core} renderOrder={21}>
            <meshBasicMaterial ref={(m) => void (mats.current[i] = m!)} color={OKABE.B} transparent depthTest={false} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={heads} args={[undefined, undefined, curves.length * per]} renderOrder={22} frustumCulled={false}>
        <coneGeometry args={[0.045, 0.12, 12]} />
        <meshBasicMaterial color={OKABE.B} depthTest={false} toneMapped={false} />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------------------------- */
/* Small PBR props                                                            */
/* ------------------------------------------------------------------------- */

/** Brass binding post with a coloured insulating cap, origin on the board. */
export const BindingPost: React.FC<{ color?: string } & ThreeElements['group']> = ({ color = '#b91c1c', ...rest }) => (
  <group {...rest}>
    <mesh position={[0, 0.03, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.05, 0.06, 20]} />
      <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.7} />
    </mesh>
    <mesh position={[0, 0.09, 0]} castShadow>
      <cylinderGeometry args={[0.018, 0.018, 0.08, 12]} />
      <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.12, 0]} castShadow>
      <cylinderGeometry args={[0.036, 0.036, 0.04, 6]} />
      <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
    </mesh>
  </group>
);

/** Several binding posts in 3 draw calls (instanced). */
export const BindingPosts: React.FC<{ posts: Array<{ p: [number, number, number]; color: string }> }> = ({ posts }) => {
  const caps = useRef<THREE.InstancedMesh>(null);
  const pins = useRef<THREE.InstancedMesh>(null);
  const nuts = useRef<THREE.InstancedMesh>(null);
  const key = JSON.stringify(posts);
  useLayoutEffect(() => {
    posts.forEach((b, i) => {
      const set = (im: THREE.InstancedMesh | null, dy: number) => {
        if (!im) return;
        _m.makeTranslation(b.p[0], b.p[1] + dy, b.p[2]);
        im.setMatrixAt(i, _m);
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
      };
      set(caps.current, 0.03);
      set(pins.current, 0.09);
      set(nuts.current, 0.12);
      caps.current?.setColorAt(i, _c.set(b.color));
    });
    if (caps.current?.instanceColor) caps.current.instanceColor.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const n = posts.length;
  return (
    <group>
      <instancedMesh ref={caps} args={[undefined, undefined, n]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.06, 20]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.35} clearcoat={0.7} />
      </instancedMesh>
      <instancedMesh ref={pins} args={[undefined, undefined, n]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 0.08, 12]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
      </instancedMesh>
      <instancedMesh ref={nuts} args={[undefined, undefined, n]} castShadow>
        <cylinderGeometry args={[0.036, 0.036, 0.04, 6]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
      </instancedMesh>
    </group>
  );
};

/** Many insulated leads merged per colour (one draw call per colour). */
export const LeadSet: React.FC<{ leads: Array<{ points: Array<[number, number, number]>; color: string; radius?: number }> }> = ({ leads }) => {
  const key = JSON.stringify(leads);
  const groups = useMemo(() => {
    const by = new Map<string, THREE.BufferGeometry[]>();
    for (const l of leads) {
      const curve = new THREE.CatmullRomCurve3(l.points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      const g = new THREE.TubeGeometry(curve, Math.max(24, l.points.length * 18), l.radius ?? 0.016, 8, false);
      by.set(l.color, [...(by.get(l.color) ?? []), g]);
    }
    return Array.from(by.entries()).map(([color, gs]) => {
      const g = mergeGeometries(gs);
      gs.forEach((x) => x.dispose());
      return { color, g };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useLayoutEffect(() => () => groups.forEach((x) => x.g.dispose()), [groups]);
  return (
    <group>
      {groups.map(({ color, g }) => (
        <mesh key={color} geometry={g} castShadow>
          <meshPhysicalMaterial color={color} roughness={0.4} clearcoat={0.6} clearcoatRoughness={0.3} />
        </mesh>
      ))}
    </group>
  );
};

/** Insulated lead wire as a smooth sagging tube between points. */
export const Lead: React.FC<{ points: Array<[number, number, number]>; color?: string; radius?: number }> = ({ points, color = '#b91c1c', radius = 0.016 }) => {
  const geom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    return new THREE.TubeGeometry(curve, Math.max(24, points.length * 18), radius, 8, false);
  }, [points, radius]);
  return (
    <mesh geometry={geom} castShadow>
      <meshPhysicalMaterial color={color} roughness={0.4} clearcoat={0.6} clearcoatRoughness={0.3} />
    </mesh>
  );
};
