import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { getLeafTissueMaps } from '../pbr/textures';
import { BrassMaterial, ChromeMaterial, Glass, GLASS_RENDER_ORDER, LIQUID_RENDER_ORDER, PaintMaterial, RubberMaterial, SteelMaterial } from '../labMaterials';

/* ============================================================================
 * Modul 2C — museum-style leaf cross-section model under a grow lamp.
 * The block keeps the old footprint (4.3 x 1.06 x 2.08, centred at its group origin) so the
 * existing energy particle paths still meet it. Front face (z = +1.04) is the cut showing
 * cuticle, epidermis, palisade (chloroplasts), spongy mesophyll, a vein and stomata.
 * ========================================================================== */

type V3 = [number, number, number];

export const LEAF_W = 4.3;
export const LEAF_H = 1.06;
export const LEAF_D = 2.08;
const FRONT = LEAF_D / 2; // cut face z
const SLAB = 0.24; // depth of the visible cell relief
const CZ = FRONT - SLAB / 2;
const HALF = LEAF_W / 2 - 0.06;
export const STOMATA_X = [1.15, -1.75];
export const VEIN_X = -0.9;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Writes a list of transforms (+ optional colours) into an InstancedMesh. */
function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, items: { p: V3; s: V3; r?: V3; c?: string }[]) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.scale.set(...it.s);
      o.rotation.set(...(it.r ?? [0, 0, 0]));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (it.c) m.setColorAt(i, col.set(it.c));
    });
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [ref, items]);
}

const nearStoma = (x: number, w = 0.2) => STOMATA_X.some((s) => Math.abs(x - s) < w);

export const LeafCrossSection: React.FC<{ rate: number; water: number; light: number; isDark: boolean }> = ({ rate, water, light, isDark }) => {
  const leafMaps = useMemo(() => getLeafTissueMaps(), []);
  const veinTop = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#4c9a3b';
    ctx.fillRect(0, 0, 1024, 512);
    const r = rng(5);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = `rgba(${30 + r() * 40},${100 + r() * 60},${30 + r() * 30},0.25)`;
      ctx.fillRect(r() * 1024, r() * 512, 3, 3);
    }
    // midrib along the leaf length + secondary veins branching toward the margins
    ctx.strokeStyle = 'rgba(200,230,150,0.85)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(1024, 256);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    for (let x = -60; x < 1024; x += 95) {
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, 256);
        ctx.quadraticCurveTo(x + 70, 256 + dir * 120, x + 150, 256 + dir * 250);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(190,225,140,0.35)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 260; i++) {
      const x = r() * 1024;
      const y = r() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => veinTop.dispose(), [veinTop]);

  const vitality = isDark ? 0.35 : 0.6 + 0.4 * (light / 100);

  /* ---------- cell layouts (deterministic) ---------- */
  const layout = useMemo(() => {
    const r = rng(11);
    const epiU: { p: V3; s: V3; r?: V3 }[] = [];
    const epiL: { p: V3; s: V3; r?: V3 }[] = [];
    for (let x = -HALF + 0.09; x < HALF; x += 0.175) {
      epiU.push({ p: [x, 0.445, CZ], s: [1, 1, 1], r: [0, 0, Math.PI / 2] });
      if (!nearStoma(x, 0.16)) epiL.push({ p: [x, -0.445, CZ], s: [1, 1, 1], r: [0, 0, Math.PI / 2] });
    }
    const pal: { p: V3; s: V3 }[] = [];
    const chl: { p: V3; s: V3; r: V3 }[] = [];
    for (let x = -HALF + 0.06; x < HALF; x += 0.118) {
      if (Math.abs(x - VEIN_X) < 0.18) continue;
      const h = 0.92 + r() * 0.12;
      pal.push({ p: [x, 0.19, CZ], s: [1, h, 1] });
      for (let k = 0; k < 9; k++) {
        const y = 0.05 + (k / 8) * 0.29 + (r() - 0.5) * 0.02;
        const dx = (k % 2 ? 1 : -1) * (0.022 + r() * 0.012);
        const zs = CZ + Math.sqrt(0.052 * 0.052 - dx * dx) - 0.003;
        chl.push({ p: [x + dx, y, zs], s: [0.02, 0.013, 0.01], r: [0, 0, r() * 3] });
      }
    }
    const spg: { p: V3; s: V3; c: string }[] = [];
    let tries = 0;
    while (spg.length < 70 && tries < 2000) {
      tries++;
      const x = (r() - 0.5) * (HALF * 2 - 0.1);
      const y = -0.33 + r() * 0.29;
      if (Math.abs(x - VEIN_X) < 0.3) continue;
      if (nearStoma(x, 0.18) && y < -0.18) continue; // air chamber above each stoma
      const rad = 0.055 + r() * 0.03;
      if (spg.some((c) => Math.hypot(c.p[0] - x, c.p[1] - y) < (c.s[0] + rad) * 0.98)) continue;
      const g = 0.75 + r() * 0.25;
      spg.push({ p: [x, y, CZ], s: [rad, rad * (0.8 + r() * 0.3), SLAB * 0.45], c: new THREE.Color('#6fb85a').multiplyScalar(g).getStyle() });
    }
    const sheath: { p: V3; s: V3 }[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      sheath.push({ p: [VEIN_X + Math.cos(a) * 0.2, -0.12 + Math.sin(a) * 0.17, CZ], s: [0.05, 0.05, SLAB * 0.45] });
    }
    return { epiU, epiL, pal, chl, spg, sheath };
  }, []);

  const epiURef = useRef<THREE.InstancedMesh>(null);
  const epiLRef = useRef<THREE.InstancedMesh>(null);
  const palRef = useRef<THREE.InstancedMesh>(null);
  const chlRef = useRef<THREE.InstancedMesh>(null);
  const spgRef = useRef<THREE.InstancedMesh>(null);
  const shRef = useRef<THREE.InstancedMesh>(null);
  useInstances(epiURef, layout.epiU);
  useInstances(epiLRef, layout.epiL);
  useInstances(palRef, layout.pal);
  useInstances(chlRef, layout.chl);
  useInstances(spgRef, layout.spg);
  useInstances(shRef, layout.sheath);

  const chlMat = useRef<THREE.MeshPhysicalMaterial>(null);
  useFrame(({ clock }) => {
    if (chlMat.current) {
      const pulse = 0.85 + 0.15 * Math.sin(clock.getElapsedTime() * 3);
      chlMat.current.emissiveIntensity = isDark ? 0 : (rate / 100) * 0.7 * pulse;
    }
  });

  const aperture = 0.012 + (water / 100) * 0.05; // guard cell turgor opens the pore

  return (
    <group>
      {/* Leaf body behind the cut: textured upper surface with waxy cuticle */}
      <mesh position={[0, 0, -SLAB / 2]} castShadow receiveShadow>
        <boxGeometry args={[LEAF_W, LEAF_H - 0.02, LEAF_D - SLAB]} />
        <meshPhysicalMaterial color="#3f8a35" roughness={0.6} sheen={0.4} sheenColor="#b5e48c" />
      </mesh>
      <mesh position={[0, LEAF_H / 2 - 0.003, -SLAB / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[LEAF_W, LEAF_D - SLAB]} />
        <meshPhysicalMaterial
          map={veinTop}
          normalMap={leafMaps.normalMap}
          normalScale={new THREE.Vector2(0.6, 0.6)}
          roughness={0.35}
          clearcoat={0.9}
          clearcoatRoughness={0.25}
          sheen={0.5}
          sheenColor="#d9f99d"
          color={new THREE.Color('#ffffff').multiplyScalar(vitality)}
        />
      </mesh>

      {/* Intercellular air spaces (pale) behind the cell relief */}
      <mesh position={[0, 0, FRONT - SLAB + 0.006]}>
        <planeGeometry args={[LEAF_W - 0.02, LEAF_H - 0.04]} />
        <meshStandardMaterial color="#d9ecc8" roughness={0.8} />
      </mesh>
      {/* Side walls of the slab */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (LEAF_W / 2 - 0.005), 0, CZ]} rotation={[0, s * Math.PI / 2, 0]}>
          <planeGeometry args={[SLAB, LEAF_H - 0.02]} />
          <meshStandardMaterial color="#4f9a42" roughness={0.6} />
        </mesh>
      ))}

      {/* Cuticles: clear wax films */}
      {[0.515, -0.515].map((y) => (
        <mesh key={y} position={[0, y, CZ]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[LEAF_W, 0.03, SLAB]} />
          <meshPhysicalMaterial color="#f0f9d0" transparent opacity={0.55} roughness={0.08} clearcoat={1} clearcoatRoughness={0.04} depthWrite={false} />
        </mesh>
      ))}

      {/* Upper & lower epidermis: flattened, translucent cells */}
      <instancedMesh ref={epiURef} args={[undefined, undefined, layout.epiU.length]} castShadow>
        <capsuleGeometry args={[0.048, 0.075, 6, 14]} />
        <meshPhysicalMaterial color="#e3f2c6" roughness={0.25} clearcoat={0.8} />
      </instancedMesh>
      <instancedMesh ref={epiLRef} args={[undefined, undefined, layout.epiL.length]} castShadow>
        <capsuleGeometry args={[0.045, 0.075, 6, 14]} />
        <meshPhysicalMaterial color="#e3f2c6" roughness={0.25} clearcoat={0.8} />
      </instancedMesh>

      {/* Palisade mesophyll: tall columnar cells packed with chloroplasts */}
      <instancedMesh ref={palRef} args={[undefined, undefined, layout.pal.length]} castShadow receiveShadow>
        <capsuleGeometry args={[0.052, 0.24, 8, 16]} />
        <meshPhysicalMaterial
          color={new THREE.Color('#7cc46a').multiplyScalar(vitality)}
          roughness={0.3}
          clearcoat={0.6}
          clearcoatRoughness={0.2}
          sheen={0.6}
          sheenColor="#d9f99d"
        />
      </instancedMesh>
      <instancedMesh ref={chlRef} args={[undefined, undefined, layout.chl.length]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshPhysicalMaterial ref={chlMat} color="#1f7a2e" emissive="#4ade80" emissiveIntensity={0.6} roughness={0.25} clearcoat={0.7} />
      </instancedMesh>

      {/* Spongy mesophyll: loose round cells with air spaces */}
      <instancedMesh ref={spgRef} args={[undefined, undefined, layout.spg.length]} castShadow receiveShadow>
        <sphereGeometry args={[1, 20, 14]} />
        <meshPhysicalMaterial roughness={0.35} clearcoat={0.5} sheen={0.4} sheenColor="#d9f99d" />
      </instancedMesh>

      {/* Vascular bundle (vein): sheath, xylem vessels (water) above phloem */}
      <instancedMesh ref={shRef} args={[undefined, undefined, layout.sheath.length]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshPhysicalMaterial color="#c9de8f" roughness={0.35} clearcoat={0.5} />
      </instancedMesh>
      {[
        [VEIN_X - 0.07, -0.06, 0.045],
        [VEIN_X + 0.06, -0.05, 0.04],
        [VEIN_X, 0.0, 0.035],
      ].map(([x, y, rad], i) => (
        <group key={i} position={[x, y, CZ]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[rad, rad, SLAB * 0.9, 20, 1, true]} />
            <meshPhysicalMaterial color="#8a6d3b" roughness={0.45} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, SLAB * 0.45]}>
            <torusGeometry args={[rad, 0.012, 8, 24]} />
            <meshPhysicalMaterial color="#a9874a" roughness={0.4} clearcoat={0.5} />
          </mesh>
          <mesh position={[0, 0, SLAB * 0.44]} renderOrder={LIQUID_RENDER_ORDER}>
            <circleGeometry args={[rad - 0.008, 24]} />
            <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.25 + (water / 100) * 0.6} roughness={0.05} clearcoat={1} />
          </mesh>
        </group>
      ))}
      {[
        [VEIN_X - 0.05, -0.2],
        [VEIN_X + 0.04, -0.21],
        [VEIN_X, -0.16],
      ].map(([x, y], i) => (
        <mesh key={`p${i}`} position={[x, y, CZ]} scale={[0.03, 0.028, SLAB * 0.45]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshPhysicalMaterial color="#e4a14a" roughness={0.35} clearcoat={0.5} />
        </mesh>
      ))}

      {/* Stomata: kidney-shaped guard cells opening with water (turgor) */}
      {STOMATA_X.map((sx) => (
        <group key={sx} position={[sx, -0.455, CZ]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (aperture + 0.045), 0, 0]} rotation={[0, 0, s > 0 ? 0 : Math.PI]} scale={[1, 1.15, 1]} castShadow>
              <capsuleGeometry args={[0.042, 0.03, 6, 14]} />
              <meshPhysicalMaterial color={new THREE.Color('#5cae4c').multiplyScalar(vitality)} roughness={0.3} clearcoat={0.7} />
            </mesh>
          ))}
          {/* substomatal air chamber */}
          <mesh position={[0, 0.12, -0.02]}>
            <circleGeometry args={[0.1, 24]} />
            <meshStandardMaterial color="#eef7e4" roughness={0.9} />
          </mesh>
        </group>
      ))}

    </group>
  );
};

/** Walnut display base with brass support posts and an engraved plaque. */
export const DisplayBase: React.FC<{ tableY: number }> = ({ tableY }) => (
  <group position={[0, tableY, 0]}>
    <RoundedBox args={[4.9, 0.16, 2.6]} radius={0.04} position={[0, 0.08, 0]} castShadow receiveShadow>
      <meshPhysicalMaterial color="#5a3620" roughness={0.42} clearcoat={0.8} clearcoatRoughness={0.2} />
    </RoundedBox>
    <RoundedBox args={[4.6, 0.04, 2.3]} radius={0.015} position={[0, 0.17, 0]} receiveShadow>
      <meshPhysicalMaterial color="#1c1f24" roughness={0.6} />
    </RoundedBox>
    {[-1.5, 1.5].map((x) => (
      <group key={x} position={[x, 0.19, -0.2]}>
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 0.04, 28]} />
          <BrassMaterial />
        </mesh>
        <mesh position={[0, 0.4, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, 0.76, 20]} />
          <BrassMaterial roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.78, 0]} castShadow>
          <boxGeometry args={[0.36, 0.04, 0.3]} />
          <BrassMaterial />
        </mesh>
      </group>
    ))}
    <group position={[-1.55, 0.09, 1.302]}>
      <mesh>
        <boxGeometry args={[1.5, 0.11, 0.01]} />
        <BrassMaterial roughness={0.25} />
      </mesh>
      <Text position={[0, 0, 0.008]} fontSize={0.055} color="#3b2a12" anchorX="center" anchorY="middle">
        MODEL PENAMPANG MELINTANG DAUN
      </Text>
    </group>
  </group>
);

/** Grow lamp on a retort stand arm, with a real spotlight and a soft beam. */
export const GrowLamp: React.FC<{ light: number; isDark: boolean; shadeGeo: THREE.BufferGeometry }> = ({ light, isDark, shadeGeo }) => {
  const k = isDark ? 0 : light / 100;
  const target = useMemo(() => new THREE.Object3D(), []);
  const beamTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,240,190,1)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => beamTex.dispose(), [beamTex]);
  return (
    <group>
      {/* Outer powder-coated shell + inner mirror reflector */}
      <mesh position={[0, 0.12, 0]} geometry={shadeGeo} rotation={[Math.PI, 0, 0]} scale={[1.15, 0.9, 1.15]} castShadow>
        <meshPhysicalMaterial color="#1f2329" metalness={0.5} roughness={0.38} clearcoat={0.7} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, 0.12, 0]} geometry={shadeGeo} rotation={[Math.PI, 0, 0]} scale={[1.13, 0.89, 1.13]}>
        <meshPhysicalMaterial color="#f8fafc" metalness={1} roughness={0.06} side={THREE.BackSide} emissive="#fff1c2" emissiveIntensity={k * 0.4} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 0.12, 20]} />
        <SteelMaterial />
      </mesh>
      {/* Bulb */}
      <mesh position={[0, -0.02, 0]}>
        <sphereGeometry args={[0.15, 24, 18]} />
        <meshStandardMaterial
          color={isDark ? '#9aa3ad' : '#fff6d6'}
          emissive={isDark ? '#000000' : '#ffd27a'}
          emissiveIntensity={0.5 + k * 4.5}
          roughness={0.15}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.02, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <sphereGeometry args={[0.19, 24, 18]} />
        <Glass opacity={0.12} edge={0.5} />
      </mesh>
      {/* Wire guard */}
      {[0.22, 0.38].map((r) => (
        <mesh key={r} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.006, 6, 40]} />
          <ChromeMaterial />
        </mesh>
      ))}
      <spotLight
        position={[0, -0.05, 0]}
        target={target}
        angle={0.62}
        penumbra={0.7}
        intensity={k * 12}
        distance={6}
        decay={1.3}
        color="#fff1c8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <primitive object={target} position={[0, -3, 0]} />
      {k > 0.02 && (
        <mesh position={[0, -0.25 - 0.55, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
          <cylinderGeometry args={[0.46, 1.2, 1.1, 40, 1, true]} />
          <meshBasicMaterial
            map={beamTex}
            color="#ffe8a3"
            transparent
            opacity={0.1 + k * 0.14}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
};

/** Water reservoir bottle feeding the leaf vein through a glass/silicone line. */
export const WaterFeed: React.FC<{ water: number; tableY: number; leafY: number; leafLeftX: number }> = ({ water, tableY, leafY, leafLeftX }) => {
  const BX = -2.85;
  const level = 0.1 + (water / 100) * 0.62;
  const H = leafY - 0.2 - tableY; // pipe height above the table
  const run = leafLeftX - BX;
  const tube = <meshPhysicalMaterial color="#d6eef8" transparent opacity={0.5} roughness={0.08} clearcoat={1} depthWrite={false} />;
  return (
    <group position={[BX, tableY, 0.35]}>
      {/* Aspirator bottle with water level following the supply slider */}
      <mesh position={[0, 0.42, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.2, 0.22, 0.84, 32, 1, true]} />
        <Glass opacity={0.1} edge={0.5} />
      </mesh>
      <mesh position={[0, level / 2 + 0.01, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <cylinderGeometry args={[0.188, 0.208, level, 32]} />
        <meshPhysicalMaterial color="#5ec7f2" transparent opacity={0.55} roughness={0.04} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[0.225, 0.225, 0.01, 32]} />
        <RubberMaterial color="#1b1d21" />
      </mesh>
      <mesh position={[0, 0.88, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.08, 20]} />
        <RubberMaterial color="#2b2f36" />
      </mesh>
      {/* Silicone line up and across into the leaf vein */}
      <mesh position={[0, (0.92 + H) / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.03, 0.03, H - 0.92, 12]} />
        {tube}
      </mesh>
      <mesh position={[0, H, 0]}>
        <sphereGeometry args={[0.032, 12, 8]} />
        {tube}
      </mesh>
      <mesh position={[run / 2, H, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.03, 0.03, run, 12]} />
        {tube}
      </mesh>
      <mesh position={[run - 0.04, H, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.08, 16]} />
        <BrassMaterial />
      </mesh>
      <Text position={[0, 0.5, 0.225]} fontSize={0.07} color="#0c4a6e" anchorX="center">
        H2O
      </Text>
    </group>
  );
};

/** CO2 generator flask (bubbling) under the stoma, and an O2 collection trough with inverted tube. */
export const GasApparatus: React.FC<{ co2: number; rate: number; isDark: boolean; tableY: number; co2X: number; o2X: number }> = ({
  co2,
  rate,
  isDark,
  tableY,
  co2X,
  o2X,
}) => {
  const flask = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0.0, 0],
          [0.26, 0],
          [0.27, 0.03],
          [0.22, 0.25],
          [0.08, 0.45],
          [0.07, 0.62],
          [0.075, 0.64],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        40,
      ),
    [],
  );
  useEffect(() => () => flask.dispose(), [flask]);
  const bubbles = useRef<THREE.Group>(null);
  const o2Bubbles = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    bubbles.current?.children.forEach((b, i) => {
      const p = (t * (0.5 + (i % 3) * 0.2) + i * 0.27) % 1;
      b.position.set(Math.sin(i * 2.3) * 0.1, 0.03 + p * 0.17, Math.cos(i * 1.7) * 0.1);
      b.visible = i < Math.round((co2 / 100) * 10);
    });
    o2Bubbles.current?.children.forEach((b, i) => {
      const p = (t * 0.45 + i * 0.33) % 1;
      b.position.set(Math.sin(i) * 0.02, 0.05 + p * 0.38, 0);
      b.visible = !isDark && i < Math.round((rate / 100) * 6);
    });
  });
  const gasFill = isDark ? 0.1 : 0.1 + (rate / 100) * 0.5;
  return (
    <group>
      {/* CO2: Erlenmeyer with baking-soda solution bubbling CO2 */}
      <group position={[co2X, tableY + 0.19, 0.35]}>
        <mesh geometry={flask} renderOrder={GLASS_RENDER_ORDER}>
          <Glass opacity={0.12} edge={0.55} />
        </mesh>
        <mesh position={[0, 0.1, 0]} renderOrder={LIQUID_RENDER_ORDER}>
          <cylinderGeometry args={[0.2, 0.255, 0.2, 32]} />
          <meshPhysicalMaterial color="#e9f5ff" transparent opacity={0.5} roughness={0.05} clearcoat={1} />
        </mesh>
        <group ref={bubbles}>
          {Array.from({ length: 10 }).map((_, i) => (
            <mesh key={i} renderOrder={LIQUID_RENDER_ORDER + 1}>
              <sphereGeometry args={[0.016 + (i % 3) * 0.006, 10, 8]} />
              <meshPhysicalMaterial color="#ffffff" transparent opacity={0.6} roughness={0} clearcoat={1} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 0.66, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.075, 0.08, 18]} />
          <RubberMaterial color="#2b2f36" />
        </mesh>
        <Text position={[0, 0.2, 0.27]} fontSize={0.06} color="#5b21b6" anchorX="center">
          CO2
        </Text>
      </group>

      {/* O2: pneumatic trough with an inverted test tube collecting gas */}
      <group position={[o2X, tableY + 0.19, 0.4]}>
        <mesh position={[0, 0.11, 0]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[0.62, 0.22, 0.42]} />
          <Glass opacity={0.1} edge={0.5} />
        </mesh>
        <mesh position={[0, 0.085, 0]} renderOrder={LIQUID_RENDER_ORDER}>
          <boxGeometry args={[0.6, 0.16, 0.4]} />
          <meshPhysicalMaterial color="#8fd6f5" transparent opacity={0.45} roughness={0.04} clearcoat={1} />
        </mesh>
        <group position={[0.05, 0.1, 0]}>
          <mesh position={[0, 0.32, 0]} renderOrder={GLASS_RENDER_ORDER}>
            <cylinderGeometry args={[0.06, 0.06, 0.6, 24, 1, true]} />
            <Glass opacity={0.14} edge={0.55} />
          </mesh>
          <mesh position={[0, 0.62, 0]} renderOrder={GLASS_RENDER_ORDER}>
            <sphereGeometry args={[0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Glass opacity={0.14} edge={0.55} />
          </mesh>
          {/* water column in the tube is displaced by collected O2 from the top down */}
          <mesh position={[0, 0.02 + (0.6 * (1 - gasFill)) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
            <cylinderGeometry args={[0.052, 0.052, 0.6 * (1 - gasFill), 20]} />
            <meshPhysicalMaterial color="#8fd6f5" transparent opacity={0.5} roughness={0.04} clearcoat={1} />
          </mesh>
          <group ref={o2Bubbles}>
            {Array.from({ length: 6 }).map((_, i) => (
              <mesh key={i} renderOrder={LIQUID_RENDER_ORDER + 1}>
                <sphereGeometry args={[0.016, 10, 8]} />
                <meshPhysicalMaterial color="#ffffff" transparent opacity={0.65} roughness={0} clearcoat={1} />
              </mesh>
            ))}
          </group>
        </group>
        {/* clamp */}
        <mesh position={[0.05, 0.6, -0.12]} castShadow>
          <boxGeometry args={[0.04, 0.04, 0.2]} />
          <PaintMaterial color="#334155" />
        </mesh>
        <Text position={[0, 0.06, 0.215]} fontSize={0.06} color="#0e7490" anchorX="center">
          O2
        </Text>
      </group>
    </group>
  );
};
