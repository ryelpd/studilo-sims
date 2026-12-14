import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../soil/noise';

/* ============================================================================
 * Soil micro-fauna for the magnified diorama: springtail (Collembola), mite
 * (tungau), ant (semut) as single merged PBR meshes walking over the litter,
 * and rod-shaped bacteria as instanced capsules.
 * ========================================================================== */

export type BugKind = 'springtail' | 'mite' | 'ant';

const up = new THREE.Vector3(0, 1, 0);

function part(g: THREE.BufferGeometry, pos: [number, number, number], scale: [number, number, number] = [1, 1, 1], dir?: THREE.Vector3) {
  const m = new THREE.Matrix4();
  const q = dir ? new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()) : new THREE.Quaternion();
  m.compose(new THREE.Vector3(...pos), q, new THREE.Vector3(...scale));
  g.applyMatrix4(m);
  return g;
}

/** Thin limb from a to b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r * 0.7, r, d.length(), 5);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return part(g, [mid.x, mid.y, mid.z], [1, 1, 1], d);
}

function ell(rx: number, ry: number, rz: number, pos: [number, number, number], seg = 14) {
  return part(new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.7))), pos, [rx, ry, rz]);
}

/** Three-segment leg (coxa → knee → ankle → foot) on both sides. */
function legPair(x: number, y: number, hipZ: number, len: number, r: number, out: THREE.BufferGeometry[], fwd = 0) {
  for (const s of [-1, 1]) {
    const hip = new THREE.Vector3(x, y, s * hipZ);
    const knee = new THREE.Vector3(x + fwd * len * 0.25, y + len * 0.32, s * (hipZ + len * 0.45));
    const ankle = new THREE.Vector3(x + fwd * len * 0.5, y * 0.35, s * (hipZ + len * 0.85));
    const foot = new THREE.Vector3(x + fwd * len * 0.62, 0.003, s * (hipZ + len * 1.0));
    out.push(limb(hip, knee, r), limb(knee, ankle, r * 0.8), limb(ankle, foot, r * 0.55));
  }
}

/** Elbowed antenna pair. */
function antennae(base: THREE.Vector3, len: number, r: number, out: THREE.BufferGeometry[], elbow = 0.4) {
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(base.x, base.y, s * base.z);
    const b = new THREE.Vector3(base.x + len * 0.45, base.y + len * elbow, s * (base.z + len * 0.2));
    const c = new THREE.Vector3(base.x + len * 0.95, base.y + len * (elbow * 0.6), s * (base.z + len * 0.45));
    out.push(limb(a, b, r), limb(b, c, r * 0.75), part(new THREE.SphereGeometry(r * 1.1, 6, 5), [c.x, c.y, c.z]));
  }
}

/** Facing +x, standing on y = 0. */
export function bugGeometry(kind: BugKind) {
  const g: THREE.BufferGeometry[] = [];
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  if (kind === 'springtail') {
    // segmented, slightly hairy Collembola with furcula folded under the tail
    g.push(ell(0.046, 0.036, 0.036, [0.125, 0.06, 0]));
    const segs = [0.072, 0.038, 0.004, -0.03, -0.062, -0.092, -0.118];
    segs.forEach((x, i) => {
      const r = 0.041 - i * 0.0026;
      g.push(ell(0.026, r, r * 0.95, [x, 0.058 + Math.sin(i * 0.7) * 0.002, 0], 12));
    });
    g.push(ell(0.008, 0.008, 0.008, [0.15, 0.078, 0.028], 6), ell(0.008, 0.008, 0.008, [0.15, 0.078, -0.028], 6));
    antennae(v(0.16, 0.074, 0.014), 0.12, 0.0055, g, 0.35);
    legPair(0.07, 0.04, 0.025, 0.075, 0.0065, g, 0.5);
    legPair(0.035, 0.04, 0.027, 0.08, 0.0065, g, 0.05);
    legPair(0.0, 0.04, 0.027, 0.08, 0.0065, g, -0.45);
    g.push(limb(v(-0.125, 0.03, 0.008), v(-0.04, 0.012, 0.016), 0.0055), limb(v(-0.125, 0.03, -0.008), v(-0.04, 0.012, -0.016), 0.0055));
    g.push(limb(v(-0.14, 0.06, 0), v(-0.125, 0.03, 0), 0.007));
  } else if (kind === 'mite') {
    // oribatid mite: glossy armoured dome + small prodorsum, 8 legs
    g.push(ell(0.072, 0.054, 0.064, [-0.01, 0.066, 0], 20));
    g.push(ell(0.034, 0.028, 0.032, [0.072, 0.056, 0]));
    g.push(ell(0.012, 0.01, 0.01, [0.104, 0.05, 0], 8));
    g.push(limb(v(0.06, 0.08, 0.02), v(0.075, 0.11, 0.035), 0.003), limb(v(0.06, 0.08, -0.02), v(0.075, 0.11, -0.035), 0.003));
    legPair(0.055, 0.05, 0.035, 0.085, 0.0068, g, 0.9);
    legPair(0.025, 0.05, 0.05, 0.09, 0.0068, g, 0.3);
    legPair(-0.012, 0.05, 0.052, 0.09, 0.0068, g, -0.35);
    legPair(-0.045, 0.05, 0.045, 0.085, 0.0068, g, -0.9);
  } else {
    // ant: head with mandibles, thorax, petiole node, gaster; elbowed antennae
    g.push(ell(0.042, 0.037, 0.038, [0.15, 0.072, 0], 16));
    g.push(limb(v(0.185, 0.06, 0.014), v(0.205, 0.055, 0.004), 0.006), limb(v(0.185, 0.06, -0.014), v(0.205, 0.055, -0.004), 0.006));
    g.push(ell(0.05, 0.026, 0.024, [0.075, 0.07, 0], 14));
    g.push(ell(0.014, 0.018, 0.012, [0.02, 0.068, 0], 8));
    g.push(ell(0.066, 0.048, 0.052, [-0.055, 0.074, 0], 18));
    antennae(v(0.172, 0.09, 0.016), 0.13, 0.0048, g, 0.55);
    legPair(0.095, 0.058, 0.018, 0.12, 0.0062, g, 0.55);
    legPair(0.075, 0.058, 0.02, 0.125, 0.0062, g, 0);
    legPair(0.055, 0.058, 0.02, 0.135, 0.0062, g, -0.6);
  }
  const merged = mergeGeometries(
    g.map((x) => (x.index ? x.toNonIndexed() : x)),
    false,
  );
  g.forEach((x) => x.dispose());
  merged.computeVertexNormals();
  return merged;
}

const BUG_LOOK: Record<BugKind, { color: string; rough: number; clear: number; scale: number; sheen: number; irid: number }> = {
  springtail: { color: '#5f5b68', rough: 0.5, clear: 0.25, scale: 1.35, sheen: 0.9, irid: 0.55 },
  mite: { color: '#4a1f10', rough: 0.28, clear: 1, scale: 1.2, sheen: 0, irid: 0.1 },
  ant: { color: '#2a1911', rough: 0.32, clear: 0.85, scale: 1.25, sheen: 0.2, irid: 0.2 },
};

export interface BugSpec {
  kind: BugKind;
  center: [number, number, number];
  radius: [number, number];
  speed: number;
  phase: number;
}

/** Arthropods walking loops over the litter; `alive` = how many of each list are shown. */
export const Arthropods: React.FC<{ bugs: BugSpec[]; alive: number; glow: boolean; mapY?: (y: number) => number }> = ({ bugs, alive, glow, mapY }) => {
  const geoms = useMemo(() => ({ springtail: bugGeometry('springtail'), mite: bugGeometry('mite'), ant: bugGeometry('ant') }), []);
  useEffect(() => () => Object.values(geoms).forEach((g) => g.dispose()), [geoms]);
  const mats = useMemo(() => {
    const out = {} as Record<BugKind, THREE.MeshPhysicalMaterial>;
    (Object.keys(BUG_LOOK) as BugKind[]).forEach((k) => {
      const l = BUG_LOOK[k];
      out[k] = new THREE.MeshPhysicalMaterial({ color: l.color, roughness: l.rough, clearcoat: l.clear, clearcoatRoughness: 0.18, sheen: l.sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color('#b9c2e8'), iridescence: l.irid, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420 });
    });
    return out;
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  useEffect(() => {
    Object.values(mats).forEach((m) => {
      m.emissive.set(glow ? '#f59e0b' : '#000000');
      m.emissiveIntensity = glow ? 0.35 : 0;
    });
  }, [glow, mats]);
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    bugs.forEach((b, i) => {
      const m = refs.current[i];
      if (!m) return;
      const a = b.phase + t.current * b.speed;
      const x = b.center[0] + Math.cos(a) * b.radius[0];
      const z = b.center[2] + Math.sin(a) * b.radius[1];
      const y = b.center[1] + Math.abs(Math.sin(t.current * 14 + i)) * 0.006;
      m.position.set(x, mapY ? mapY(y) : y, z);
      // heading = tangent of the ellipse
      m.rotation.y = -Math.atan2(Math.cos(a) * b.radius[1], -Math.sin(a) * b.radius[0]);
    });
  });
  const counts: Record<BugKind, number> = { springtail: 0, mite: 0, ant: 0 };
  return (
    <group>
      {bugs.map((b, i) => {
        counts[b.kind]++;
        const totalKind = bugs.filter((x) => x.kind === b.kind).length;
        const visible = counts[b.kind] <= Math.round(totalKind * alive);
        return <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={geoms[b.kind]} material={mats[b.kind]} scale={BUG_LOOK[b.kind].scale} visible={visible} castShadow />;
      })}
    </group>
  );
};

const bm = new THREE.Matrix4();
const bq = new THREE.Quaternion();
const be = new THREE.Euler();
const bs = new THREE.Vector3();
const bp = new THREE.Vector3();

/**
 * Bacteria as small biofilm colonies: rods (bacil) + cocci in muted natural
 * colours inside a faint slime film. `amount` 0–1 of the colonies shown.
 */
export const Bacteria: React.FC<{ centers: THREE.Vector3[]; amount: number; glow: boolean; perColony?: number }> = ({ centers, amount, glow, perColony = 14 }) => {
  const rods = useRef<THREE.InstancedMesh>(null);
  const cocci = useRef<THREE.InstancedMesh>(null);
  const film = useRef<THREE.InstancedMesh>(null);
  const shown = useRef(amount);
  const cells = useMemo(() => {
    const r = mulberry32(centers.length * 7 + 1);
    const palette = ['#b8ab8c', '#a9a283', '#c4b79c', '#9d957a', '#b49a86', '#a7ab92'];
    return centers.map((c) =>
      Array.from({ length: perColony }, (_, i) => ({
        p: c.clone().add(new THREE.Vector3((r() - 0.5) * 0.12, (r() - 0.5) * 0.035, (r() - 0.5) * 0.1)),
        rot: new THREE.Euler(r() * 3, r() * 3, Math.PI / 2 + (r() - 0.5) * 0.8),
        rod: i % 3 !== 0,
        ph: r() * 6,
        c: palette[Math.floor(r() * palette.length)],
      })),
    );
  }, [centers, perColony]);
  const rodCount = cells.reduce((a, l) => a + l.filter((c) => c.rod).length, 0);
  const cocCount = cells.reduce((a, l) => a + l.filter((c) => !c.rod).length, 0);
  useEffect(() => {
    const col = new THREE.Color();
    let ri = 0;
    let ci = 0;
    cells.flat().forEach((c) => {
      if (c.rod) rods.current?.setColorAt(ri++, col.set(c.c));
      else cocci.current?.setColorAt(ci++, col.set(c.c));
    });
    [rods.current, cocci.current].forEach((m) => m?.instanceColor && (m.instanceColor.needsUpdate = true));
  }, [cells]);
  useFrame(({ clock }, dt) => {
    shown.current += (amount - shown.current) * (1 - Math.exp(-dt * 6));
    const nCol = Math.round(cells.length * Math.max(0, Math.min(1, shown.current)));
    const t = clock.elapsedTime;
    let ri = 0;
    let ci = 0;
    for (let k = 0; k < nCol; k++) {
      for (const c of cells[k]) {
        be.set(c.rot.x + Math.sin(t * 1.5 + c.ph) * 0.15, c.rot.y, c.rot.z);
        bq.setFromEuler(be);
        bp.copy(c.p);
        bp.y += Math.sin(t * 2 + c.ph) * 0.002;
        bm.compose(bp, bq, bs.setScalar(1));
        if (c.rod) rods.current?.setMatrixAt(ri++, bm);
        else cocci.current?.setMatrixAt(ci++, bm);
      }
      bm.compose(centers[k], bq.identity(), bs.set(0.1, 0.03, 0.085));
      film.current?.setMatrixAt(k, bm);
    }
    if (rods.current) {
      rods.current.count = ri;
      rods.current.instanceMatrix.needsUpdate = true;
    }
    if (cocci.current) {
      cocci.current.count = ci;
      cocci.current.instanceMatrix.needsUpdate = true;
    }
    if (film.current) {
      film.current.count = nCol;
      film.current.instanceMatrix.needsUpdate = true;
    }
  });
  const em = glow ? '#a855f7' : '#000000';
  return (
    <group>
      <instancedMesh ref={rods} args={[undefined, undefined, Math.max(1, rodCount)]} frustumCulled={false}>
        <capsuleGeometry args={[0.0085, 0.026, 3, 8]} />
        <meshPhysicalMaterial roughness={0.4} clearcoat={0.5} clearcoatRoughness={0.3} emissive={em} emissiveIntensity={glow ? 0.6 : 0} />
      </instancedMesh>
      <instancedMesh ref={cocci} args={[undefined, undefined, Math.max(1, cocCount)]} frustumCulled={false}>
        <sphereGeometry args={[0.011, 10, 8]} />
        <meshPhysicalMaterial roughness={0.4} clearcoat={0.5} clearcoatRoughness={0.3} emissive={em} emissiveIntensity={glow ? 0.6 : 0} />
      </instancedMesh>
      <instancedMesh ref={film} args={[undefined, undefined, Math.max(1, centers.length)]} frustumCulled={false}>
        <sphereGeometry args={[1, 16, 10]} />
        <meshPhysicalMaterial color="#e6dfc8" roughness={0.15} transparent opacity={0.22} clearcoat={1} depthWrite={false} />
      </instancedMesh>
    </group>
  );
};
