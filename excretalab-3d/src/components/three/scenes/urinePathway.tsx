import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useExcreta } from '../../../store/ExcretaContext';
import { ParticleStream } from '../ParticleStream';
import { LabLabel } from '../LabLabel';
import { BP3D_URL, withSphericalUV } from './torsoModel';
import { TissueUserData, makeTissueMaterial } from './torsoMaterials';

/*
 * 2A Jalur Urine on the BodyParts3D urinary tract (CC BY 4.0, see torsoModel.tsx).
 * Every particle path is a centreline measured from the actual vessel / ureter / urethra mesh,
 * so the flow always runs inside the tubes:
 *   aorta -> renal artery -> kidney (filtration) -> ureter (peristaltic boluses) -> bladder (fills)
 *   -> sphincter -> urethra (only while open, drains the bladder).
 */

/** metres -> scene units, and the BodyParts3D point placed at the scene anchor */
const S = 15;
const ORIGIN = new THREE.Vector3(0, 0.9, 0.1);
const ANCHOR = new THREE.Vector3(0, 0.15, 0);
const toScene = (p: THREE.Vector3): [number, number, number] => [
  ANCHOR.x + (p.x - ORIGIN.x) * S,
  ANCHOR.y + (p.y - ORIGIN.y) * S,
  ANCHOR.z + (p.z - ORIGIN.z) * S,
];

type Pts = [number, number, number][];

/**
 * Centreline of a tube-like mesh: vertices (optionally one body side only) are binned along an axis
 * and averaged per bin. `descending` orders bins from high to low axis value.
 */
function centreline(
  geo: THREE.BufferGeometry,
  opts: { side?: -1 | 1; axis: 'x' | 'y'; bins: number; descending?: boolean; absAxis?: boolean },
): THREE.Vector3[] {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const pick: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (opts.side && Math.sign(v.x) !== opts.side) continue;
    pick.push(v.clone());
  }
  const key = (p: THREE.Vector3) => (opts.axis === 'x' ? (opts.absAxis ? Math.abs(p.x) : p.x) : p.y);
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pick) {
    lo = Math.min(lo, key(p));
    hi = Math.max(hi, key(p));
  }
  const sums = Array.from({ length: opts.bins }, () => ({ p: new THREE.Vector3(), n: 0 }));
  for (const p of pick) {
    const b = Math.min(opts.bins - 1, Math.floor(((key(p) - lo) / (hi - lo || 1)) * opts.bins));
    sums[b].p.add(p);
    sums[b].n++;
  }
  const out = sums.filter((s) => s.n > 0).map((s) => s.p.divideScalar(s.n));
  return opts.descending ? out.reverse() : out;
}

const asPts = (a: THREE.Vector3[]): Pts => a.map((p) => [p.x, p.y, p.z]);

type Nodes = Record<string, THREE.Object3D>;
const geoOf = (nodes: Nodes, n: string) => (nodes[n] as THREE.Mesh).geometry;
const noRaycast = () => undefined;

/** Seconds for a closed bladder to fill completely, and to empty when the sphincter is open. */
const FILL_SECONDS = 26;
const DRAIN_SECONDS = 7;

export const UrinePathway3D: React.FC = () => {
  const { isPlaying, simSpeed, sphincterOpen, xrayMode } = useExcreta();
  const { nodes } = useGLTF(BP3D_URL) as unknown as { nodes: Nodes };
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const prev = gl.localClippingEnabled;
    gl.localClippingEnabled = true;
    return () => {
      gl.localClippingEnabled = prev;
    };
  }, [gl]);

  const a = useMemo(() => {
    const ureters = geoOf(nodes, 'ureters');
    const arteries = geoOf(nodes, 'renal_arteries');
    const urethraGeo = geoOf(nodes, 'urethra');
    const bladderSrc = geoOf(nodes, 'bladder');

    const ureterR = centreline(ureters, { side: -1, axis: 'y', bins: 16, descending: true });
    const ureterL = centreline(ureters, { side: 1, axis: 'y', bins: 16, descending: true });
    const arteryR = centreline(arteries, { side: -1, axis: 'x', bins: 6, absAxis: true });
    const arteryL = centreline(arteries, { side: 1, axis: 'x', bins: 6, absAxis: true });
    const urethra = centreline(urethraGeo, { axis: 'y', bins: 8, descending: true });

    bladderSrc.computeBoundingBox();
    const bb = bladderSrc.boundingBox!.clone();
    const bc = bb.getCenter(new THREE.Vector3());

    // Ureters end where they pierce the bladder wall; add the last few mm into the lumen.
    const into = (line: THREE.Vector3[]) => [...line, line[line.length - 1].clone().lerp(bc, 0.45)];
    // Urine leaves through the bladder neck: start the urethra stream inside the bladder.
    const neck = urethra[0].clone();
    const urethraPath = [neck.clone().lerp(bc, 0.5), ...urethra];
    // Arteries: begin inside the aorta, end inside the renal hilum.
    const arteryPath = (line: THREE.Vector3[], kidney: string) => {
      const k = geoOf(nodes, kidney);
      k.computeBoundingBox();
      const kc = k.boundingBox!.getCenter(new THREE.Vector3());
      return [...line, line[line.length - 1].clone().lerp(kc, 0.35)];
    };

    const urine = bladderSrc.clone();
    urine.translate(-bc.x, -bc.y, -bc.z).scale(0.9, 0.9, 0.9).translate(bc.x, bc.y, bc.z);
    urine.computeVertexNormals();

    const geo = {
      kidneyL: withSphericalUV(geoOf(nodes, 'kidney_left')),
      kidneyR: withSphericalUV(geoOf(nodes, 'kidney_right')),
      adrenals: withSphericalUV(geoOf(nodes, 'adrenals')),
      arteries: withSphericalUV(arteries),
      aorta: withSphericalUV(geoOf(nodes, 'aorta_abdominal')),
      ureters: withSphericalUV(ureters),
      bladder: withSphericalUV(bladderSrc),
      urine: withSphericalUV(urine),
      urethra: withSphericalUV(urethraGeo),
    };

    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const m = {
      kidney: makeTissueMaterial({
        kind: 'kidney',
        color: '#953a2d',
        pick: 'ginjal',
        tag: 'urine',
        repeat: [2, 1],
        normalScale: 0.5,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        emissive: '#260605',
        emissiveIntensity: 0.4,
      }),
      adrenal: makeTissueMaterial({ kind: 'liver', color: '#d79a45', pick: 'ginjal', tag: 'urine', repeat: [1, 1], normalScale: 0.5 }),
      artery: makeTissueMaterial({
        kind: 'smooth',
        color: '#c42a2c',
        pick: 'ginjal',
        tag: 'urine',
        repeat: [1, 2],
        emissive: '#300404',
        emissiveIntensity: 0.4,
        baseOpacity: 0.62,
      }),
      ureter: makeTissueMaterial({
        kind: 'muscle',
        color: '#e2b77e',
        pick: 'ureter',
        tag: 'urine',
        repeat: [1, 10],
        normalScale: 0.5,
        baseOpacity: 0.72,
      }),
      bladder: makeTissueMaterial({
        kind: 'muscle',
        color: '#e4958c',
        pick: 'kandung_kemih',
        tag: 'urine',
        repeat: [3, 2],
        normalScale: 0.7,
        clearcoat: 0.85,
        sheen: 0.5,
        baseOpacity: 0.42,
        emissive: '#2a0806',
        emissiveIntensity: 0.3,
      }),
      urine: makeTissueMaterial({
        kind: 'smooth',
        color: '#f0cf4a',
        pick: 'kandung_kemih',
        tag: 'urine',
        repeat: [1, 1],
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        emissive: '#5a4300',
        emissiveIntensity: 0.45,
        normalScale: 0.1,
      }),
      urethra: makeTissueMaterial({ kind: 'muscle', color: '#dda193', pick: 'uretra', tag: 'urine', repeat: [1, 3], baseOpacity: 0.6 }),
    };
    m.bladder.side = THREE.DoubleSide;
    m.bladder.depthWrite = false;
    m.urine.side = THREE.DoubleSide;
    m.urine.clippingPlanes = [clip];
    const aortaMat = new THREE.MeshPhysicalMaterial({ color: '#b91c1c', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });

    return {
      geo,
      m,
      aortaMat,
      clip,
      bladderBox: bb,
      paths: {
        ureterR: asPts(into(ureterR)),
        ureterL: asPts(into(ureterL)),
        arteryR: asPts(arteryPath(arteryR, 'kidney_right')),
        arteryL: asPts(arteryPath(arteryL, 'kidney_left')),
        urethra: asPts(urethraPath),
      },
      marks: {
        kidney: ureterL[0].clone().add(new THREE.Vector3(0.045, 0.01, 0)),
        ureter: ureterL[Math.floor(ureterL.length * 0.55)].clone().add(new THREE.Vector3(0.03, 0, 0)),
        bladder: new THREE.Vector3(bb.max.x + 0.042, bc.y + 0.006, bc.z),
        sphincter: neck.clone(),
        sphincterLabel: neck.clone().add(new THREE.Vector3(0.042, -0.008, 0)),
        fill: new THREE.Vector3(bb.min.x - 0.05, bc.y, bc.z),
      },
    };
  }, [nodes]);

  useEffect(
    () => () => {
      Object.values(a.geo).forEach((g) => g.dispose());
      Object.values(a.m).forEach((mat) => {
        mat.map?.dispose();
        mat.normalMap?.dispose();
        mat.roughnessMap?.dispose();
        mat.dispose();
      });
      a.aortaMat.dispose();
    },
    [a],
  );

  // Bladder fill level: rises while the sphincter is closed, drains through the urethra when open.
  const groupRef = useRef<THREE.Group>(null);
  const fillRef = useRef(0.35);
  const [fillPct, setFillPct] = useState(35);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.1) * (isPlaying ? simSpeed : 0);
    const f = fillRef.current;
    fillRef.current = sphincterOpen
      ? Math.max(0, f - d / DRAIN_SECONDS)
      : Math.min(1, f + d / FILL_SECONDS);
    const pct = Math.round(fillRef.current * 20) * 5;
    if (pct !== fillPct) setFillPct(pct);

    // Clip the urine volume at the current level (plane lives in world space)
    const bb = a.bladderBox;
    const levelLocal = THREE.MathUtils.lerp(bb.min.y + 0.002, bb.max.y - 0.002, 0.08 + 0.92 * fillRef.current);
    if (groupRef.current) {
      tmp.set(0, levelLocal, 0);
      groupRef.current.localToWorld(tmp);
      a.clip.constant = tmp.y;
    }

    for (const mat of Object.values(a.m)) {
      const ud = mat.userData as unknown as TissueUserData;
      mat.opacity = ud.baseOpacity;
      ud.uniforms.uXray.value = THREE.MathUtils.damp(ud.uniforms.uXray.value, xrayMode ? 1 : 0, 6, Math.min(dt, 0.1));
    }
  });

  const draining = sphincterOpen && fillPct > 0;
  const R = 0.0042; // bolus radius (m): slightly wider than the ureter lumen -> visible peristaltic bulge
  const flow = { isPlaying, simSpeed, fadeEnds: true } as const;

  return (
    <group>
      <group ref={groupRef} position={toScene(new THREE.Vector3())} scale={S}>
        <mesh geometry={a.geo.aorta} material={a.aortaMat} castShadow raycast={noRaycast} />
        <mesh geometry={a.geo.arteries} material={a.m.artery} renderOrder={3} castShadow />
        <mesh geometry={a.geo.kidneyR} material={a.m.kidney} castShadow receiveShadow />
        <mesh geometry={a.geo.kidneyL} material={a.m.kidney} castShadow receiveShadow />
        <mesh geometry={a.geo.adrenals} material={a.m.adrenal} castShadow />
        <mesh geometry={a.geo.ureters} material={a.m.ureter} renderOrder={4} />
        <mesh geometry={a.geo.urine} material={a.m.urine} renderOrder={2} />
        <mesh geometry={a.geo.bladder} material={a.m.bladder} renderOrder={5} />
        <mesh geometry={a.geo.urethra} material={a.m.urethra} renderOrder={4} />

        {/* Sphincter at the bladder neck */}
        <mesh position={a.marks.sphincter} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.0062, 0.0016, 12, 28]} />
          <meshStandardMaterial
            color={sphincterOpen ? '#10b981' : '#ef4444'}
            emissive={sphincterOpen ? '#059669' : '#dc2626'}
            emissiveIntensity={0.65}
            roughness={0.25}
          />
        </mesh>

        {/* 1. Blood (with urea) from the aorta through each renal artery into the kidney */}
        <ParticleStream points={a.paths.arteryR} color="#ef4444" count={5} radius={0.0032} speed={0.55} jitter={0} {...flow} />
        <ParticleStream points={a.paths.arteryL} color="#ef4444" count={5} radius={0.0032} speed={0.55} jitter={0} phaseOffset={0.5} {...flow} />

        {/* 2. Urine boluses squeezed down both ureters (peristalsis) */}
        <ParticleStream points={a.paths.ureterR} color="#eab308" count={6} radius={R} speed={0.2} jitter={0} {...flow} />
        <ParticleStream points={a.paths.ureterL} color="#eab308" count={6} radius={R} speed={0.2} jitter={0} phaseOffset={0.37} {...flow} />

        {/* 3. Voiding through the urethra while the sphincter is open and urine remains */}
        <ParticleStream
          points={a.paths.urethra}
          color="#facc15"
          count={8}
          radius={0.0034}
          speed={0.9}
          jitter={0}
          visible={draining}
          {...flow}
        />
      </group>

      <LabLabel position={toScene(a.marks.kidney)} text="Ginjal" color="#dc2626" fontSize={0.24} />
      <LabLabel position={toScene(a.marks.ureter)} text="Ureter" color="#b45309" fontSize={0.24} />
      <LabLabel position={toScene(a.marks.bladder)} text="Kandung Kemih" color="#0369a1" fontSize={0.24} />
      <LabLabel position={toScene(a.marks.fill)} text={`Urine ${fillPct}%`} color="#a16207" fontSize={0.21} />
      <LabLabel
        position={toScene(a.marks.sphincterLabel)}
        text={sphincterOpen ? (draining ? 'Uretra (Berkemih)' : 'Uretra (Kosong)') : 'Sfingter (Tertutup)'}
        color={sphincterOpen ? '#059669' : '#64748b'}
        fontSize={0.21}
      />
    </group>
  );
};
