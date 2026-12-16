import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import {
  WATER_PORTION_STEPS,
  computeDroughtTimeline,
} from '../../../science/hydrology';
import { advanceDroughtMonth, useScarcity } from '../../../store/scarcityStore';
import { SceneCamera } from '../Viewport';
import { EARTH_MAP_URL, PbrMaterial } from '../textures';
import { slabGeometry } from '../slabGeometry';
import { AnimatedWaterMaterial, WaterBody } from '../WaterSurface';
import { useSlabMaterials, useSoilMaterial } from '../terrain';
import { Label3D } from '../Label3D';
import { CloudCluster, DioramaPlinth, GrassTufts, RainField, SunOrb, TreePbr } from '../DioramaParts';
import { House, hollowCylinderGeometry, useGlassMaterial } from '../props';
import { graduationTexture, rng } from '../proceduralTextures';

/* ============================================================================
 * Modul 3: Lab Ketersediaan Air Bersih (3A) & Simulasi Kemarau 12 Bulan (3B)
 * ========================================================================== */

/* ------------------------------------------------------------ lab glassware */

/** Liquid column inside glassware: glossy body + rippling meniscus surface. */
const LiquidColumn: React.FC<{
  radius: number;
  y0: number;
  height: number;
  color: string;
  glow?: number;
  surface?: boolean;
}> = ({ radius, y0, height, color, glow = 0.06, surface = true }) => (
  <group>
    <mesh position={[0, y0 + height / 2, 0]}>
      <cylinderGeometry args={[radius, radius, Math.max(0.001, height), 48]} />
      <meshPhysicalMaterial color={color} roughness={0.12} clearcoat={1} clearcoatRoughness={0.06} emissive={color} emissiveIntensity={glow} />
    </mesh>
    {surface && (
      <mesh position={[0, y0 + height + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[radius, 48]} />
        <AnimatedWaterMaterial color={color} opacity={0.96} repeat={[0.6, 0.6]} speedX={0.03} speedY={0.02} normalScale={0.5} side={THREE.FrontSide} />
      </mesh>
    )}
  </group>
);

/** Real-glass graduated cylinder with hexagonal foot and printed scale. */
const GraduatedCylinder: React.FC<{
  r: number;
  h: number;
  maxMl: number;
  major: number;
  minor: number;
  children?: React.ReactNode;
}> = ({ r, h, maxMl, major, minor, children }) => {
  const glass = useGlassMaterial('#f6fbff');
  const footGlass = useGlassMaterial('#e8f4fb', 0.06);
  const body = useMemo(() => hollowCylinderGeometry(r, h + 0.32, 0.035, 0.1, 56), [r, h]);
  useEffect(() => () => body.dispose(), [body]);
  const scale = graduationTexture(maxMl, major, minor);
  const FOOT = 0.09;
  return (
    <group>
      <mesh position={[0, FOOT / 2, 0]} receiveShadow material={footGlass}>
        <cylinderGeometry args={[r * 1.45, r * 1.52, FOOT, 6]} />
      </mesh>
      {children}
      <mesh geometry={body} material={glass} position={[0, FOOT, 0]} renderOrder={3} />
      {/* printed scale, facing the default camera */}
      <mesh position={[0, FOOT + 0.1 + h / 2, 0]} renderOrder={4}>
        <cylinderGeometry args={[r + 0.003, r + 0.003, h, 40, 1, true, -0.28, 0.95]} />
        <meshStandardMaterial map={scale} transparent depthWrite={false} roughness={0.4} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
};

/** Fresnel atmosphere shell for the globe. */
const AtmosphereShell: React.FC<{ radius: number }> = ({ radius }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: { c: { value: new THREE.Color('#7cc4ff') } },
        vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 3.0); gl_FragColor = vec4(c * f * 1.3, f); }`,
      }),
    []
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat}>
      <sphereGeometry args={[radius, 48, 32]} />
    </mesh>
  );
};

const PortionScanner3A: React.FC = () => {
  const step = useScarcity((s) => s.portionStep);
  const earthTex = useTexture(EARTH_MAP_URL);
  const globeRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = 8;
    earthTex.needsUpdate = true;
  }, [earthTex]);

  useFrame((_, dt) => {
    if (globeRef.current) globeRef.current.rotation.y += Math.min(0.05, dt) * 0.22;
  });

  const standGeo = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0001, 0),
          new THREE.Vector2(0.86, 0),
          new THREE.Vector2(0.88, 0.05),
          new THREE.Vector2(0.8, 0.12),
          new THREE.Vector2(0.62, 0.16),
          new THREE.Vector2(0.3, 0.2),
          new THREE.Vector2(0.14, 0.26),
          new THREE.Vector2(0.0001, 0.27),
        ],
        48
      ),
    []
  );
  useEffect(() => () => standGeo.dispose(), [standGeo]);

  const info = WATER_PORTION_STEPS[Math.min(3, Math.max(0, step))];
  const cylH = 3.6;
  const cylR = 0.78;
  const saltH = (info.saltMl / 1000) * cylH;
  const topFreshH = Math.max(0.06, ((1000 - info.saltMl) / 1000) * cylH);
  const FLOOR = 0.09 + 0.1; // foot + glass base thickness
  const innerR = cylR - 0.04;

  // Zoomed 30 mL freshwater beaker on right (height represents 30 mL)
  const freshCylH = 2.6;
  const freshCylR = 0.56;
  const freshInner = freshCylR - 0.04;
  const iceH = (info.iceMl / 30) * freshCylH;
  const deepH = (info.deepGroundMl / 30) * freshCylH;
  const usableH = Math.max(0.06, (info.usableMl / 30) * freshCylH);

  return (
    <group>
      <SceneCamera target={[0, 2.0, 0]} dir={[0.22, 0.25, 1]} fit={[11.2, 6.4]} />
      <DioramaPlinth width={9.6} depth={4.4} height={0.24} title="Porsi Air di Bumi" />

      {/* 1. Rotating 3D Earth Globe on a turned wooden stand with brass meridian */}
      <group position={[-2.95, 0.24, 0]}>
        <mesh geometry={standGeo} castShadow receiveShadow>
          <PbrMaterial tex="painted_wood" color="#6b4430" roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.08, 0.6, 16]} />
          <meshStandardMaterial color="#c9a35a" metalness={1} roughness={0.28} />
        </mesh>
        <group position={[0, 1.95, 0]} rotation={[0, 0, -0.35]}>
          <mesh ref={globeRef} castShadow>
            <sphereGeometry args={[1.28, 64, 40]} />
            <meshPhysicalMaterial map={earthTex} roughness={0.5} metalness={0} clearcoat={0.8} clearcoatRoughness={0.12} />
          </mesh>
          <AtmosphereShell radius={1.31} />
          {/* brass meridian half ring + axis pins */}
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[1.38, 0.028, 10, 64, Math.PI * 1.25]} />
            <meshStandardMaterial color="#c9a35a" metalness={1} roughness={0.26} />
          </mesh>
          {[-1, 1].map((sy) => (
            <mesh key={sy} position={[0, sy * 1.34, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.12, 10]} />
              <meshStandardMaterial color="#c9a35a" metalness={1} roughness={0.26} />
            </mesh>
          ))}
        </group>
        <Label3D position={[0, 3.65, 0]} title="Bumi (~71% Air)" ipa="Total = 1.000 mL" color="#1d4ed8" small />
      </group>

      {/* 2. Main 1.000 mL glass graduated cylinder (Center) */}
      <group position={[0.25, 0.24, 0]}>
        <GraduatedCylinder r={cylR} h={cylH} maxMl={1000} major={100} minor={50}>
          {/* Saltwater Volume (970 mL or 1000 mL at step 0) */}
          <LiquidColumn radius={innerR} y0={FLOOR} height={saltH} color={step === 0 ? '#1f7fd1' : '#1d3f8f'} surface={step === 0} />
          {/* Top 3% Freshwater Band on Main Cylinder when step >= 1 */}
          {step >= 1 && <LiquidColumn radius={innerR} y0={FLOOR + saltH} height={topFreshH} color="#4cc9ea" glow={0.15} />}
        </GraduatedCylinder>

        <Label3D
          position={[0, 0.1 + saltH * 0.5, cylR + 0.18]}
          title={step === 0 ? 'Semua Air Bumi (1.000 mL)' : '97% Air Asin (970 mL)'}
          ipa={step === 0 ? '100% Hidrosfer' : 'Air Laut (Tidak Langsung Diminum)'}
          color="#1e3a8a"
          small
        />
      </group>

      {/* 3. Zoomed 30 mL Freshwater Breakdown Beaker (Right, shown at step >= 1) */}
      {step >= 1 && (
        <group position={[2.85, 0.24, 0]}>
          <GraduatedCylinder r={freshCylR} h={freshCylH} maxMl={30} major={10} minor={2}>
            {step === 1 ? (
              <LiquidColumn radius={freshInner} y0={FLOOR} height={freshCylH} color="#3fb6e6" glow={0.12} />
            ) : (
              <>
                {/* Deep Groundwater (8.6 mL) at bottom */}
                <LiquidColumn radius={freshInner} y0={FLOOR} height={deepH} color="#0f5f9c" surface={false} />
                {/* Polar Ice & Glaciers (20.6 mL) frosted white-blue */}
                <mesh position={[0, FLOOR + deepH + iceH * 0.5, 0]}>
                  <cylinderGeometry args={[freshInner, freshInner, iceH, 40]} />
                  <PbrMaterial tex="frosted_glass" color="#eaf6ff" roughness={0.3} normalScale={1.2} envMapIntensity={1.2} />
                </mesh>
                {/* Usable Liquid Freshwater (< 1% = 0.8 mL) glowing turquoise top sliver */}
                <LiquidColumn
                  radius={freshInner}
                  y0={FLOOR + deepH + iceH}
                  height={usableH}
                  color="#19c2b0"
                  glow={step === 3 ? 0.9 : 0.3}
                />
              </>
            )}
          </GraduatedCylinder>

          <Label3D
            position={[0, 0.08 + freshCylH + 0.35, 0]}
            title={step === 1 ? '3% Air Tawar (30 mL)' : 'Siap Dipakai: < 1% (0,8 mL!)'}
            ipa={step === 1 ? 'Perbesaran 30 mL' : 'Hanya ~16 Tetes dari 1 Liter!'}
            color={step === 3 ? '#0f766e' : '#0284c7'}
            active={step === 3}
            small
          />
          {step >= 2 && (
            <Label3D
              position={[freshCylR + 0.15, 0.08 + deepH + iceH * 0.5, 0]}
              title="Es Kutub & Gletser"
              ipa="20,6 mL (~2%)"
              color="#475569"
              side="right"
              small
            />
          )}
        </group>
      )}
    </group>
  );
};

/* ------------------------------------------------------------- 3B village */

const VW = 10.0;
const VD = 5.4;
const VBASE = 0.24;
const GROUND_TOP = VBASE + 1.72;
const RIVER_X = 2.6;
const WELL_X = -2.6;
const WELL_R = 0.5;
const ROCK_TOP = VBASE + 0.42;

function villageGround(x: number, z: number) {
  const channel = Math.exp(-Math.pow((x - RIVER_X) / 0.55, 2)) * 0.36;
  return GROUND_TOP - channel + Math.sin(x * 0.8 + z * 0.6) * 0.015;
}

/** Soil block sliced around a cut-away well notch at the front edge. */
const VillageTerrain: React.FC<{ wetY: number; grassColor: string }> = ({ wetY, grassColor }) => {
  const pieces = useMemo(() => {
    const mk = (x0: number, x1: number, z0: number, z1: number, segX: number, segZ: number) => {
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const g = slabGeometry(x1 - x0, z1 - z0, (x, z) => villageGround(x + cx, z + cz), () => ROCK_TOP, segX, segZ);
      return { g, p: [cx, 0, cz] as [number, number, number] };
    };
    const zf = VD / 2 - WELL_R;
    return [
      mk(-VW / 2, VW / 2, -VD / 2, zf, 80, 24),
      mk(-VW / 2, WELL_X - WELL_R, zf, VD / 2, 12, 3),
      mk(WELL_X + WELL_R, VW / 2, zf, VD / 2, 64, 3),
    ];
  }, []);
  const bedrockGeo = useMemo(() => slabGeometry(VW, VD, () => ROCK_TOP, () => VBASE, 24, 12), []);
  const capGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-WELL_R, 0);
    s.lineTo(-WELL_R, -WELL_R);
    s.lineTo(WELL_R, -WELL_R);
    s.lineTo(WELL_R, 0);
    s.absarc(0, 0, WELL_R, 0, Math.PI, true);
    return new THREE.ShapeGeometry(s, 24);
  }, []);
  useEffect(
    () => () => {
      pieces.forEach((p) => p.g.dispose());
      bedrockGeo.dispose();
      capGeo.dispose();
    },
    [pieces, bedrockGeo, capGeo]
  );

  const top = useSoilMaterial({
    tex: 'grass_top',
    color: grassColor,
    roughness: 0.95,
    normalScale: 1.1,
    sand: { y: GROUND_TOP - 0.12, tex: 'sand', color: '#dcc49c' },
  });
  const soil = useSoilMaterial({ tex: 'horizon_b', color: '#cbb39c', roughness: 0.92, normalScale: 1.3, wetY });
  const bedrock = useSoilMaterial({ tex: 'bedrock_r', color: '#c9ccd0', roughness: 0.88, normalScale: 1.4 });
  const mats = useSlabMaterials(top, soil);

  return (
    <group>
      <mesh geometry={bedrockGeo} material={bedrock} receiveShadow />
      {pieces.map((p, i) => (
        <mesh key={i} geometry={p.g} material={mats} position={p.p} receiveShadow castShadow />
      ))}
      <mesh geometry={capGeo} position={[WELL_X, GROUND_TOP + 0.002, VD / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, -1, 1]} receiveShadow>
        <PbrMaterial tex="grass_top" color={grassColor} roughness={0.95} />
      </mesh>
    </group>
  );
};

const DroughtVillage3B: React.FC = () => {
  const mode = useScarcity((s) => s.mode);
  const monthFloat = useScarcity((s) => s.monthFloat);

  const timeline = useMemo(() => computeDroughtTimeline(mode), [mode]);
  const monthIdx = Math.min(11, Math.max(0, Math.floor(monthFloat)));
  const cur = timeline[monthIdx];

  useFrame((_, dt) => {
    advanceDroughtMonth(Math.min(0.05, dt));
  });

  const aquiferH = 0.08 + (cur.wellWaterPct / 100) * 1.05;
  const tankWaterH = Math.max(0.04, (cur.tankLevelPct / 100) * 1.18);
  const riverLevel = GROUND_TOP - 0.36 + 0.03 + (cur.riverLevelPct / 100) * 0.27;
  const grassColor = useMemo(() => {
    const g = new THREE.Color('#d2e8a4');
    const dry = new THREE.Color('#e8d49a');
    return '#' + g.lerp(dry, Math.max(0, Math.min(1, 1 - cur.cropHealth))).getHexString();
  }, [cur.cropHealth]);
  const tankGlass = useGlassMaterial('#e3f1f7', 0.12);

  const tufts = useMemo(() => {
    const r = rng(4);
    const out: [number, number, number][] = [];
    const ok = (x: number, z: number) =>
      Math.abs(x - RIVER_X) > 0.6 && !(x > -1.8 && x < 1.6 && z < 0.3 && z > -1.7) && !(Math.abs(x - WELL_X) < 0.75 && z > VD / 2 - 0.75);
    for (let x = -VW / 2 + 0.08; x < VW / 2 - 0.05; x += 0.12) {
      for (const z of [VD / 2 - 0.05, -VD / 2 + 0.05]) if (ok(x, z)) out.push([x, villageGround(x, z), z]);
    }
    for (let i = 0; i < 200; i++) {
      const x = -VW / 2 + 0.1 + r() * (VW - 0.2);
      const z = (r() - 0.5) * (VD - 0.2);
      if (ok(x, z)) out.push([x, villageGround(x, z), z]);
    }
    return out;
  }, []);
  const tuftColor = useMemo(() => {
    const c = new THREE.Color('#ffffff').lerp(new THREE.Color('#e2c27a'), Math.max(0, Math.min(1, 1 - cur.cropHealth)));
    return '#' + c.getHexString();
  }, [cur.cropHealth]);

  const bucketRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (bucketRef.current) bucketRef.current.rotation.z = Math.sin(clock.elapsedTime * 1.2) * 0.04;
  });
  const wellTopY = GROUND_TOP;
  const waterTop = ROCK_TOP + aquiferH;
  const bucketY = Math.max(waterTop + 0.08, ROCK_TOP + 0.2) - wellTopY;

  return (
    <group>
      <SceneCamera target={[0, 1.85, 0]} dir={[0.32, 0.38, 1]} fit={[12.2, 7.0]} />
      <DioramaPlinth width={VW} depth={VD} height={VBASE} title="Desa di Musim Kemarau" />

      {/* Cut-away ground with saturated aquifer that rises & falls with wellWaterPct */}
      <VillageTerrain wetY={ROCK_TOP + aquiferH} grassColor={grassColor} />
      <GrassTufts points={tufts} color={tuftColor} />

      {/* 1. Cut-away Village Well (Sumur Warga) at the front edge */}
      <group position={[WELL_X, wellTopY, VD / 2]}>
        {/* shaft lining (back half) */}
        <mesh position={[0, (ROCK_TOP - wellTopY) / 2, 0]} receiveShadow>
          <cylinderGeometry args={[WELL_R, WELL_R, wellTopY - ROCK_TOP, 32, 1, true, Math.PI / 2, Math.PI]} />
          <PbrMaterial tex="concrete" repeat={[2, 2]} color="#b9b4aa" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {/* live water column + cut face */}
        <mesh position={[0, ROCK_TOP - wellTopY + aquiferH / 2, -0.001]} renderOrder={2}>
          <cylinderGeometry args={[WELL_R - 0.02, WELL_R - 0.02, aquiferH, 32, 1, false, Math.PI / 2, Math.PI]} />
          <AnimatedWaterMaterial color="#2a8fd0" opacity={0.9} repeat={[1, 1]} normalScale={0.5} />
        </mesh>
        <mesh position={[0, ROCK_TOP - wellTopY + aquiferH / 2, 0.002]} renderOrder={3}>
          <planeGeometry args={[(WELL_R - 0.02) * 2, aquiferH]} />
          <meshPhysicalMaterial color="#1d75b8" transparent opacity={0.72} roughness={0.08} clearcoat={1} depthWrite={false} />
        </mesh>
        <mesh position={[0, ROCK_TOP - wellTopY + aquiferH + 0.003, 0.002]} renderOrder={3}>
          <planeGeometry args={[(WELL_R - 0.02) * 2, 0.012]} />
          <meshBasicMaterial color="#d9f4ff" transparent opacity={0.9} />
        </mesh>
        {/* brick rim (back half) */}
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[WELL_R + 0.12, WELL_R + 0.14, 0.5, 32, 1, true, Math.PI / 2, Math.PI]} />
          <PbrMaterial tex="brick_wall" repeat={[2, 0.6]} color="#c56a4f" roughness={0.86} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[WELL_R, WELL_R + 0.15, 32, 1, Math.PI, Math.PI]} />
          <PbrMaterial tex="concrete" color="#cfc9bf" roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
        {/* wooden pulley frame + rope + bucket */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.56, 0.72, -0.28]} castShadow>
            <boxGeometry args={[0.07, 1.44, 0.07]} />
            <PbrMaterial tex="rough_wood" color="#8a5d3b" roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 1.36, -0.28]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 1.2, 12]} />
          <PbrMaterial tex="rough_wood" color="#8a5d3b" roughness={0.8} />
        </mesh>
        <group ref={bucketRef} position={[0, 1.36, -0.28]}>
          <mesh position={[0, (bucketY - 1.36) / 2, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 1.36 - bucketY, 6]} />
            <meshStandardMaterial color="#cdb48a" roughness={0.9} />
          </mesh>
          <mesh position={[0, bucketY - 1.36, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.08, 0.14, 14]} />
            <PbrMaterial tex="aluminum" color="#9aa5b1" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
        <Label3D
          position={[0, 1.82, 0]}
          title={`Sumur Warga: ${cur.wellWaterPct}%`}
          ipa={cur.wellWaterPct < 25 ? 'Hampir Kering!' : 'Cadangan Aman'}
          color={cur.wellWaterPct < 25 ? '#dc2626' : '#0284c7'}
          small
        />
      </group>

      {/* 2. Village House + Elevated Water Tank (Tandon Air) */}
      <group position={[-0.2, GROUND_TOP, -0.7]}>
        <House position={[-0.5, 0, 0]} size={[1.9, 1.05, 1.5]} />
        <group position={[1.1, 0, 0.3]}>
          {[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.5, lz]} castShadow>
              <boxGeometry args={[0.05, 1.0, 0.05]} />
              <PbrMaterial tex="aluminum" color="#7b8794" metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.05, 0.78]} />
            <PbrMaterial tex="rough_wood" color="#9a7656" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.02 + tankWaterH * 0.5, 0]}>
            <cylinderGeometry args={[0.44, 0.44, tankWaterH, 36]} />
            <meshPhysicalMaterial color="#3aa6dd" roughness={0.12} clearcoat={1} emissive="#3aa6dd" emissiveIntensity={0.05} />
          </mesh>
          <mesh position={[0, 1.68, 0]} material={tankGlass} renderOrder={3}>
            <cylinderGeometry args={[0.48, 0.48, 1.32, 36, 1, true]} />
          </mesh>
          <mesh position={[0, 2.35, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.5, 0.06, 36]} />
            <meshStandardMaterial color="#1f6fb2" roughness={0.45} />
          </mesh>
          <Label3D
            position={[0, 2.58, 0]}
            title={`Tandon: ${cur.tankLevelPct}%`}
            color={cur.tankLevelPct < 30 ? '#b45309' : '#0369a1'}
            small
          />
        </group>
      </group>

      {/* 3. Village River (narrows & exposes its sandy bed during drought) */}
      <WaterBody
        x0={RIVER_X - 1.0}
        x1={RIVER_X + 1.0}
        z0={-VD / 2}
        z1={VD / 2}
        level={riverLevel}
        ground={villageGround}
        segX={24}
        segZ={36}
        cuts={['front', 'back']}
        speed={[0.01, -0.16]}
      />
      <Label3D
        position={[2.6, VBASE + 2.25, 1.75]}
        title={`Sungai: ${cur.riverLevelPct}%`}
        color="#0284c7"
        small
      />

      {/* 4. Village Garden Trees (wilting if cropHealth is low) */}
      <TreePbr position={[3.95, GROUND_TOP - 0.02, -1.1]} scale={0.95} health={cur.cropHealth} variant={0} />
      <TreePbr position={[3.85, GROUND_TOP - 0.02, 0.8]} scale={0.82} health={cur.cropHealth} variant={1} />
      <TreePbr position={[-3.9, GROUND_TOP - 0.02, -1.2]} scale={0.9} health={cur.cropHealth} variant={2} />

      {/* Dynamic Weather: Rainy vs Hot Dry Sun */}
      {cur.season === 'Musim Hujan' ? (
        <>
          <CloudCluster position={[-1.5, 4.8, -0.5]} scale={1.3} saturation={0.85} seed={6} />
          <CloudCluster position={[1.8, 4.9, 0.1]} scale={1.4} saturation={0.88} seed={12} />
          <RainField area={[0, 4.5, 0]} spread={[8.5, 4.2]} floorY={GROUND_TOP} intensity={0.85} />
        </>
      ) : (
        <SunOrb
          position={[-3.7, 5.1, -1.5]}
          scale={cur.season === 'Kemarau Panjang' ? 1.15 : 0.85}
          strength={cur.season === 'Kemarau Panjang' ? 1 : 0.55}
        />
      )}
    </group>
  );
};

export const ScarcityScene: React.FC = () => {
  const subLab = useScarcity((s) => s.subLab);
  return subLab === '3a' ? <PortionScanner3A /> : <DroughtVillage3B />;
};
