import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';
import { BrassMaterial, ChromeMaterial, RubberMaterial } from '../labMaterials';

/* ============================================================================
 * Modul 3 Tuas — realistic PBR office scissors and the specimen turntable.
 * Scissors local frame: pivot at the origin, blades toward +X, handles toward -X.
 * Each half is a group rotated about Z by the scene's kinematics (refs passed in).
 * ========================================================================== */

const BLADE_Z = 0.03; // half separation of the two blades (they slide past each other)
const BLADE_T = 0.034; // blade body thickness (without bevel)

/** Brushed stainless blade with tang. Cutting edge lies on y = 0. */
function bladeShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.66, -0.12);
  s.lineTo(-0.2, -0.06);
  s.quadraticCurveTo(-0.08, -0.03, 0.04, -0.008);
  s.lineTo(1.95, 0.0); // straight ground cutting edge to the tip
  s.quadraticCurveTo(1.72, 0.06, 1.2, 0.12); // tip sweeping back into the spine
  s.quadraticCurveTo(0.55, 0.17, 0.12, 0.17);
  s.quadraticCurveTo(-0.08, 0.16, -0.2, 0.1);
  s.lineTo(-0.66, 0.0);
  s.closePath();
  return s;
}

/** Narrow ground bevel running along the cutting edge (inner face only). */
function edgeBevelShape() {
  const s = new THREE.Shape();
  s.moveTo(0.1, 0.0);
  s.lineTo(1.93, 0.0);
  s.lineTo(1.6, 0.03);
  s.lineTo(0.1, 0.042);
  s.closePath();
  return s;
}

/** Overmoulded polypropylene handle: neck gripping the tang + finger loop. */
function handleShape(loopRx: number, loopRy: number, holeRx: number, holeRy: number) {
  const cx = -0.62 - loopRx;
  const cy = -0.2;
  const s = new THREE.Shape();
  // neck (from the tang) blending into the loop
  s.moveTo(-0.42, -0.02);
  s.quadraticCurveTo(-0.5, 0.04, -0.62, cy + loopRy * 0.72);
  s.absellipse(cx, cy, loopRx, loopRy, Math.PI * 0.32, Math.PI * 2 - Math.PI * 0.18, false, 0.12);
  s.quadraticCurveTo(-0.52, -0.2, -0.42, -0.14);
  s.closePath();
  const hole = new THREE.Path();
  hole.absellipse(cx - 0.02, cy - 0.01, holeRx, holeRy, 0, Math.PI * 2, true, 0.12);
  s.holes.push(hole);
  return s;
}

const ScissorHalf: React.FC<{
  inner: 1 | -1; // +1 when the inner (facing) side is +Z
  color: string;
  loop: [number, number, number, number];
  etch?: boolean;
}> = ({ inner, color, loop, etch }) => {
  const steel = useMemo(() => getBrushedMetalMaps([3, 1]), []);
  const geos = useMemo(() => {
    const blade = new THREE.ExtrudeGeometry(bladeShape(), {
      depth: BLADE_T,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 24,
    });
    blade.translate(0, 0, -BLADE_T / 2);
    const bevel = new THREE.ShapeGeometry(edgeBevelShape());
    const handle = new THREE.ExtrudeGeometry(handleShape(...loop), {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.026,
      bevelSegments: 5,
      curveSegments: 40,
    });
    handle.translate(0, 0, -0.035);
    return { blade, bevel, handle };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop.join()]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const faceZ = BLADE_T / 2 + 0.0045;
  return (
    <group>
      <mesh geometry={geos.blade} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#eef1f4"
          metalness={0.9}
          roughness={0.26}
          normalMap={steel.normalMap}
          normalScale={new THREE.Vector2(0.1, 0.1)}
          clearcoat={0.3}
          clearcoatRoughness={0.1}
          envMapIntensity={1.9}
        />
      </mesh>
      {/* Mirror-ground edge bevel on the inner face */}
      <mesh geometry={geos.bevel} position={[0, 0, inner * (faceZ + 0.0008)]}>
        <meshPhysicalMaterial color="#f4f7fa" metalness={1} roughness={0.05} envMapIntensity={1.6} side={THREE.DoubleSide} />
      </mesh>
      {/* Laser-etched mark on the outer face */}
      {etch && (
        <Text
          position={[0.62, 0.085, -inner * (faceZ + 0.001)]}
          rotation={[0, inner > 0 ? Math.PI : 0, 0]}
          fontSize={0.042}
          letterSpacing={0.12}
          color="#5b6470"
          anchorX="center"
          anchorY="middle"
        >
          STAINLESS · 210 mm
        </Text>
      )}
      {/* Soft-touch moulded handle */}
      <mesh geometry={geos.handle} castShadow receiveShadow>
        <meshPhysicalMaterial color={color} roughness={0.46} metalness={0} clearcoat={0.35} clearcoatRoughness={0.4} sheen={0.5} sheenRoughness={0.6} sheenColor="#ffffff" />
      </mesh>
    </group>
  );
};

/** Paper sheet in the jaw: the cut runs from the edge toward the pivot as the blades close. */
const PaperSpecimen: React.FC<{ alphaRef: React.RefObject<THREE.Group | null> }> = ({ alphaRef }) => {
  const X0 = 0.95;
  const X1 = 2.2;
  const HALF = 0.42;
  const flapA = useRef<THREE.Group>(null);
  const flapB = useRef<THREE.Group>(null);
  const uncut = useRef<THREE.Mesh>(null);
  const flapMeshA = useRef<THREE.Mesh>(null);
  const flapMeshB = useRef<THREE.Mesh>(null);
  const paperTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f8f5ec';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(120,150,200,0.35)';
    ctx.lineWidth = 2;
    for (let y = 24; y < 512; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = `rgba(160,150,130,${Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, []);
  useEffect(() => () => paperTex.dispose(), [paperTex]);
  const paper = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: paperTex, roughness: 0.88, sheen: 0.3, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide }),
    [paperTex],
  );
  useEffect(() => () => paper.dispose(), [paper]);

  useFrame(() => {
    const alpha = alphaRef.current?.rotation.z ?? 0.2;
    const open01 = THREE.MathUtils.clamp((alpha - 0.05) / 0.29, 0, 1);
    // closed = cut reaches far in; open = cut only at the edge
    const cutX = X0 + 0.02 + (1 - open01) * 0.95;
    const len = cutX - X0;
    for (const m of [flapMeshA.current, flapMeshB.current]) {
      if (!m) continue;
      m.scale.x = len;
      m.position.x = X0 + len / 2;
    }
    const part = 0.05 + open01 * 0.16; // blades part the flaps
    if (flapA.current) flapA.current.rotation.x = -part;
    if (flapB.current) flapB.current.rotation.x = part;
    if (uncut.current) {
      uncut.current.scale.x = X1 - cutX;
      uncut.current.position.x = cutX + (X1 - cutX) / 2;
    }
  });

  return (
    <group>
      <mesh ref={uncut} rotation={[-Math.PI / 2, 0, 0]} material={paper} castShadow receiveShadow>
        <planeGeometry args={[1, HALF * 2]} />
      </mesh>
      {/* the two halves either side of the cut, hinged at the cut line */}
      <group ref={flapA} position={[0, 0, 0.004]}>
        <mesh ref={flapMeshA} position={[0, 0, HALF / 2]} rotation={[-Math.PI / 2, 0, 0]} material={paper} castShadow receiveShadow>
          <planeGeometry args={[1, HALF - 0.004]} />
        </mesh>
      </group>
      <group ref={flapB} position={[0, 0, -0.004]}>
        <mesh ref={flapMeshB} position={[0, 0, -HALF / 2]} rotation={[-Math.PI / 2, 0, 0]} material={paper} castShadow receiveShadow>
          <planeGeometry args={[1, HALF - 0.004]} />
        </mesh>
      </group>
    </group>
  );
};

export const SteelScissors: React.FC<{
  pieceARef: React.RefObject<THREE.Group | null>;
  pieceBRef: React.RefObject<THREE.Group | null>;
}> = ({ pieceARef, pieceBRef }) => (
  <group>
    {/* Piece A (front): blade up/right, large finger loop down/left */}
    <group ref={pieceARef} position={[0, 0, BLADE_Z]}>
      <ScissorHalf inner={-1} color="#1565c0" loop={[0.3, 0.25, 0.2, 0.15]} etch />
    </group>
    {/* Piece B (back): mirrored in Y; smaller thumb loop */}
    <group ref={pieceBRef} position={[0, 0, -BLADE_Z]} scale={[1, -1, 1]}>
      <ScissorHalf inner={1} color="#c62828" loop={[0.24, 0.23, 0.15, 0.14]} />
    </group>

    {/* Pivot: domed slotted screw (front), washer, hex nut (back) */}
    <group>
      <mesh position={[0, 0, BLADE_Z + 0.024]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.072, 0.075, 0.012, 32]} />
        <ChromeMaterial roughness={0.14} />
      </mesh>
      <mesh position={[0, 0, BLADE_Z + 0.03]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.42, 1]} castShadow>
        <sphereGeometry args={[0.07, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <ChromeMaterial roughness={0.1} />
      </mesh>
      <mesh position={[0, 0, BLADE_Z + 0.052]}>
        <boxGeometry args={[0.1, 0.014, 0.02]} />
        <meshStandardMaterial color="#20242a" roughness={0.6} metalness={0.6} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, BLADE_Z * 2 + 0.05, 16]} />
        <ChromeMaterial />
      </mesh>
      <mesh position={[0, 0, -BLADE_Z - 0.026]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.012, 6]} />
        <ChromeMaterial roughness={0.18} />
      </mesh>
    </group>

    <PaperSpecimen alphaRef={pieceARef} />
  </group>
);

/* ------------------------------------------------------------------ */
/* Specimen turntable                                                  */
/* ------------------------------------------------------------------ */

export const SpecimenTurntable: React.FC<{ title: string }> = ({ title }) => {
  const slate = useMemo(() => getGranularMaps('#808080', 0.1, [10, 10]), []);
  const anodised = useMemo(() => getBrushedMetalMaps([6, 1]), []);
  const base = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0.012],
          [3.0, 0.012],
          [3.08, 0.03],
          [3.12, 0.07],
          [3.1, 0.11],
          [3.02, 0.135],
          [2.86, 0.15],
          [2.84, 0.218],
          [0, 0.218],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        128,
      ),
    [],
  );
  useEffect(() => () => base.dispose(), [base]);
  const ticks = useRef<THREE.InstancedMesh>(null);
  const TICKS = 120;
  useEffect(() => {
    const m = ticks.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < TICKS; i++) {
      const a = (i / TICKS) * Math.PI * 2;
      const major = i % 10 === 0;
      const len = major ? 0.12 : i % 5 === 0 ? 0.08 : 0.05;
      const r = 2.78 - len / 2;
      o.position.set(Math.cos(a) * r, 0.2205, Math.sin(a) * r);
      o.rotation.set(0, -a, 0);
      o.scale.set(len, 1, major ? 1.6 : 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      {/* Rubber foot ring */}
      <mesh position={[0, 0.006, 0]}>
        <cylinderGeometry args={[2.98, 2.98, 0.012, 96]} />
        <RubberMaterial color="#111317" />
      </mesh>
      {/* Satin black anodised aluminium body with chamfered rim */}
      <mesh geometry={base} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#1f242b"
          metalness={0.85}
          roughness={0.34}
          normalMap={anodised.normalMap}
          normalScale={new THREE.Vector2(0.15, 0.15)}
          clearcoat={0.5}
          clearcoatRoughness={0.25}
        />
      </mesh>
      {/* Honed slate deck */}
      <mesh position={[0, 0.2195, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.8, 128]} />
        <meshPhysicalMaterial normalMap={slate.normalMap} normalScale={new THREE.Vector2(0.12, 0.12)} roughness={0.62} metalness={0.05} color="#3c434c" clearcoat={0.25} clearcoatRoughness={0.5} />
      </mesh>
      {/* Brass bezel and degree ring */}
      <mesh position={[0, 0.222, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.83, 0.022, 12, 160]} />
        <BrassMaterial roughness={0.2} />
      </mesh>
      <instancedMesh ref={ticks} args={[undefined, undefined, TICKS]}>
        <boxGeometry args={[1, 0.002, 0.012]} />
        <meshPhysicalMaterial color="#d8b25a" metalness={1} roughness={0.3} />
      </instancedMesh>
      {/* Brass nameplate on the front of the rim */}
      <group position={[0, 0.09, 3.1]} rotation={[-0.2, 0, 0]}>
        <RoundedBox args={[1.2, 0.09, 0.012]} radius={0.004}>
          <BrassMaterial roughness={0.22} />
        </RoundedBox>
        <Text position={[0, 0, 0.008]} fontSize={0.045} letterSpacing={0.14} color="#3b2a10" anchorX="center" anchorY="middle">
          {`PESAWAT SEDERHANA · ${title}`}
        </Text>
      </group>
    </group>
  );
};
