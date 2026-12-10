import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import {
  AlnicoBarMagnet,
  BOROSILICATE_GLASS_PROPS,
  BorosilicateBeaker,
  BunsenBurner,
  ErlenmeyerFlask,
  MicroLensBubble,
  RetortStand,
  RoundBottomFlask,
  SteelMaterial,
  TripodGauze,
} from '../labGlassware';
import { createLcdTexture, getFilterPaperMaps, getGranularMaps } from '../pbr/textures';
import { useMateri } from '../../../store/MateriContext';
import {
  evaluateImpactMetrics,
  evaluateSeparation,
  IMPACT_CASES,
  SEPARATION_CASES,
} from '../../../chemistry/chemistryEngine';

/* ============================================================================
 * 4A. FIVE SEPARATION APPARATUS SUB-SCENES
 * ============================================================================ */

const FiltrationApparatus: React.FC = () => {
  const { sepCase, sepProgress, sepRunning, microView } = useMateri();
  const cSpec = SEPARATION_CASES[sepCase];
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'filtrasi'), [sepCase]);
  const paperMaps = useMemo(() => getFilterPaperMaps(), []);

  const dropRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (dropRef.current) {
      if (sepRunning || (sepProgress > 0.05 && sepProgress < 0.98)) {
        const p = (clock.getElapsedTime() * 1.8) % 1;
        dropRef.current.visible = true;
        dropRef.current.position.y = TABLE_TOP_Y + 2.15 - p * 1.45;
      } else {
        dropRef.current.visible = false;
      }
    }
  });

  const filtrateFill = Math.min(0.65, 0.08 + sepProgress * 0.55);
  const filtrateColor = evalSep.effective ? '#d6f0ff' : cSpec.liquidHex;

  return (
    <group>
      <RetortStand x={-1.35} z={0} height={3.65} baseOffsetX={0.55} />

      {/* Ring Clamp holding funnel */}
      <mesh position={[-0.68, TABLE_TOP_Y + 2.85, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, 1.35, 12]} />
        <SteelMaterial />
      </mesh>
      <mesh position={[0, TABLE_TOP_Y + 2.85, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.56, 0.032, 12, 32]} />
        <SteelMaterial />
      </mesh>

      {/* Glass Funnel + Filter Paper */}
      <group position={[0, TABLE_TOP_Y + 2.75, 0]}>
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.64, 0.85, 36, 1, true]} />
          <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
        </mesh>
        <mesh position={[0, -0.35, 0]}>
          <cylinderGeometry args={[0.075, 0.06, 0.55, 18, 1, true]} />
          <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
        </mesh>
        {/* White Cellulose Filter Paper Cone inside funnel */}
        <mesh position={[0, 0.34, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.58, 0.78, 32, 1, true]} />
          <meshStandardMaterial
            map={paperMaps.map}
            normalMap={paperMaps.normalMap}
            roughness={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Residue left on filter paper when effective */}
        {evalSep.effective && sepProgress > 0.12 && (
          <mesh position={[0, 0.16, 0]}>
            <coneGeometry args={[0.32 * Math.min(1, sepProgress + 0.3), 0.25, 24]} />
            <meshStandardMaterial color={cSpec.solidHex} roughness={0.9} />
          </mesh>
        )}
      </group>

      {/* Animated falling droplet */}
      <mesh ref={dropRef} position={[0, TABLE_TOP_Y + 1.8, 0]} visible={false}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshPhysicalMaterial color={filtrateColor} transmission={0.5} roughness={0.05} />
      </mesh>

      {/* Receiving Erlenmeyer Flask */}
      <ErlenmeyerFlask position={[0, TABLE_TOP_Y, 0]} fillFraction={filtrateFill} liquidColor={filtrateColor} />

      <LabLabel
        position={[0, TABLE_TOP_Y + 3.95, 0]}
        text={evalSep.effective ? 'Filtrasi Efektif: Residu Tertahan' : 'Filtrasi Gagal: Partikel Lolos Pori!'}
        color={evalSep.effective ? '#059669' : '#dc2626'}
        fontSize={0.23}
      />

      {/* Micro-View Filter Pore Lens */}
      {microView && (
        <MicroLensBubble position={[2.85, TABLE_TOP_Y + 2.35, 0]} radius={0.98} title="Pori Kertas Saring (Mikro)">
          {/* Cellulose pore bars */}
          {[-0.45, 0, 0.45].map((yPos, idx) => (
            <mesh key={idx} position={[0, yPos, 0]}>
              <boxGeometry args={[1.55, 0.08, 0.08]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
            </mesh>
          ))}
          {evalSep.effective ? (
            // Large insoluble grains caught ABOVE pore bars
            [
              [-0.38, 0.58],
              [0.05, 0.6],
              [0.4, 0.56],
              [-0.18, 0.24],
              [0.24, 0.22],
            ].map(([gx, gy], idx) => (
              <mesh key={idx} position={[gx, gy, 0.06]}>
                <sphereGeometry args={[0.14, 14, 14]} />
                <meshStandardMaterial color={cSpec.solidHex} roughness={0.85} />
              </mesh>
            ))
          ) : (
            // Tiny dissolved ions slipping straight THROUGH the pores!
            [
              [-0.35, 0.4],
              [0.2, 0.3],
              [-0.2, -0.15],
              [0.35, -0.22],
              [0, -0.58],
              [-0.4, -0.62],
            ].map(([ix, iy], idx) => (
              <mesh key={idx} position={[ix, iy, 0.06]}>
                <sphereGeometry args={[0.055, 12, 12]} />
                <meshPhysicalMaterial color={idx % 2 === 0 ? '#8b5cf6' : '#10b981'} roughness={0.2} />
              </mesh>
            ))
          )}
        </MicroLensBubble>
      )}
    </group>
  );
};

const EvaporationApparatus: React.FC = () => {
  const { sepCase, sepProgress, sepRunning } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'evaporasi'), [sepCase]);
  const cSpec = SEPARATION_CASES[sepCase];
  const steamRef = useRef<THREE.Mesh[]>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < 6; i++) {
      const m = steamRef.current[i];
      if (!m) continue;
      if (sepRunning || sepProgress > 0.1) {
        const p = (t * 0.8 + i / 6) % 1;
        m.visible = true;
        m.position.set(Math.sin(t * 2 + i) * 0.22, TABLE_TOP_Y + 1.65 + p * 1.6, Math.cos(t * 1.8 + i) * 0.18);
        m.scale.setScalar(0.5 + p * 0.9);
        (m.material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.45;
      } else {
        m.visible = false;
      }
    }
  });

  const liqH = Math.max(0.02, (1 - sepProgress) * 0.22);
  const crystalScale = evalSep.effective ? Math.max(0.05, sepProgress) : 0.05;

  return (
    <group>
      <BunsenBurner position={[0, TABLE_TOP_Y, 0]} lit={sepRunning} />
      <TripodGauze position={[0, TABLE_TOP_Y, 0]} height={1.38} />

      {/* Porcelain Evaporating Dish */}
      <group position={[0, TABLE_TOP_Y + 1.42, 0]}>
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.82, 0.52, 0.32, 36]} />
          <meshPhysicalMaterial color="#ffffff" roughness={0.14} clearcoat={0.9} />
        </mesh>
        {/* Evaporating liquid */}
        {sepProgress < 0.95 && (
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.72, 0.62, liqH, 32]} />
            <meshPhysicalMaterial color={cSpec.liquidHex} transparent opacity={0.68} roughness={0.08} />
          </mesh>
        )}
        {/* Crystallizing solid residue */}
        {evalSep.effective && sepProgress > 0.15 && (
          <mesh position={[0, 0.28, 0]} scale={[crystalScale, crystalScale, crystalScale]}>
            <coneGeometry args={[0.52, 0.28, 24]} />
            <meshStandardMaterial color={cSpec.solidHex} roughness={0.55} />
          </mesh>
        )}
      </group>

      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) steamRef.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshStandardMaterial color="#f1f5f9" transparent opacity={0.4} roughness={0.95} />
        </mesh>
      ))}

      <LabLabel
        position={[0, TABLE_TOP_Y + 3.45, 0]}
        text={evalSep.effective ? 'Evaporasi: Pelarut Menguap, Kristal Tertinggal' : 'Metode Evaporasi Kurang Tepat'}
        color={evalSep.effective ? '#059669' : '#d97706'}
        fontSize={0.23}
      />
    </group>
  );
};

const DistillationApparatus: React.FC = () => {
  const { sepCase, sepProgress, sepRunning } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'destilasi'), [sepCase]);
  const cSpec = SEPARATION_CASES[sepCase];

  const currentTemp = Math.round(25 + sepProgress * (evalSep.targetTempC - 25));
  const lcdTex = useMemo(() => createLcdTexture(`${currentTemp} C`, 'TERMOMETER'), [currentTemp]);

  const dripRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (dripRef.current) {
      if (sepRunning || (sepProgress > 0.15 && sepProgress < 0.98)) {
        const p = (clock.getElapsedTime() * 2.2) % 1;
        dripRef.current.visible = true;
        dripRef.current.position.y = TABLE_TOP_Y + 1.95 - p * 0.95;
      } else {
        dripRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      {/* Left Heating Stand + Round-Bottom Flask */}
      <BunsenBurner position={[-2.6, TABLE_TOP_Y, 0]} lit={sepRunning} />
      <TripodGauze position={[-2.6, TABLE_TOP_Y, 0]} height={1.38} />
      <RoundBottomFlask
        position={[-2.6, TABLE_TOP_Y + 2.15, 0]}
        fillColor={cSpec.liquidHex}
        fillFraction={Math.max(0.2, 0.65 - sepProgress * 0.3)}
      />

      {/* Digital Thermometer LCD on Flask Top */}
      <mesh position={[-2.6, TABLE_TOP_Y + 3.45, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.7, 12]} />
        <SteelMaterial />
      </mesh>
      <group position={[-2.6, TABLE_TOP_Y + 3.92, 0]}>
        <RoundedBox args={[0.92, 0.46, 0.14]} radius={0.03} castShadow>
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.35} />
        </RoundedBox>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[0.78, 0.36]} />
          <meshStandardMaterial map={lcdTex} emissive="#ffffff" emissiveMap={lcdTex} emissiveIntensity={0.7} />
        </mesh>
      </group>

      {/* Glass Vapor Arm connecting Flask -> Liebig Condenser */}
      <mesh position={[-1.4, TABLE_TOP_Y + 2.95, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]}>
        <cylinderGeometry args={[0.07, 0.07, 2.35, 16, 1, true]} />
        <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
      </mesh>

      {/* Middle Support Stand + Angled Liebig Water Condenser */}
      <RetortStand x={0.2} z={-0.65} height={3.2} baseOffsetX={0} />
      <group position={[0.4, TABLE_TOP_Y + 2.38, 0]} rotation={[0, 0, -0.32]}>
        {/* Inner vapor tube */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.07, 0.07, 2.65, 16, 1, true]} />
          <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
        </mesh>
        {/* Outer water-cooling jacket */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.21, 0.21, 2.05, 24, 1, true]} />
          <meshPhysicalMaterial color="#dbeafe" transmission={0.82} transparent opacity={0.38} roughness={0.06} ior={1.4} />
        </mesh>
        {/* Blue coolant hoses */}
        <mesh position={[-0.75, -0.38, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.55, 12]} />
          <meshStandardMaterial color="#0284c7" roughness={0.6} />
        </mesh>
        <mesh position={[0.75, 0.38, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.55, 12]} />
          <meshStandardMaterial color="#0284c7" roughness={0.6} />
        </mesh>
      </group>

      {/* Condenser drip */}
      <mesh ref={dripRef} position={[2.25, TABLE_TOP_Y + 1.9, 0]} visible={false}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshPhysicalMaterial color="#e0f2fe" transmission={0.6} roughness={0.05} />
      </mesh>

      {/* Right Receiving Erlenmeyer Flask */}
      <ErlenmeyerFlask
        position={[2.25, TABLE_TOP_Y, 0]}
        fillFraction={evalSep.effective ? Math.min(0.65, 0.05 + sepProgress * 0.55) : 0.05}
        liquidColor="#d9f2ff"
      />

      <LabLabel
        position={[0.85, TABLE_TOP_Y + 4.45, 0]}
        text={
          evalSep.effective
            ? `Destilasi Efektif: Destilat Mendidih pada ${evalSep.targetTempC} C`
            : 'Destilasi Tidak Sesuai untuk Campuran Padat Ini'
        }
        color={evalSep.effective ? '#059669' : '#d97706'}
        fontSize={0.22}
      />
    </group>
  );
};

const ChromatographyApparatus: React.FC = () => {
  const { sepCase, sepProgress } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'kromatografi'), [sepCase]);
  const paperMaps = useMemo(() => getFilterPaperMaps(), []);

  const solventClimb = sepProgress * 1.95;

  return (
    <group>
      {/* Chromatography Chamber Jar */}
      <BorosilicateBeaker
        position={[0, TABLE_TOP_Y, 0]}
        radius={1.05}
        height={2.8}
        maxMl={500}
        fillFraction={0.18}
        liquidColor="#e0f2fe"
        liquidOpacity={0.55}
      >
        {/* Suspended Chromatography Paper Strip */}
        <mesh position={[0, 1.45, 0]} castShadow>
          <boxGeometry args={[0.72, 2.35, 0.025]} />
          <meshStandardMaterial map={paperMaps.map} normalMap={paperMaps.normalMap} roughness={0.92} />
        </mesh>

        {/* Wet Solvent Front */}
        <mesh position={[0, 0.42 + solventClimb / 2, 0.015]}>
          <planeGeometry args={[0.7, Math.max(0.05, solventClimb)]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.35} />
        </mesh>

        {/* Baseline ink dot or separated pigment bands */}
        {evalSep.effective ? (
          <>
            <mesh position={[0, 0.55 + sepProgress * 0.55, 0.02]}>
              <sphereGeometry args={[0.095, 16, 16]} />
              <meshStandardMaterial color="#db2777" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.55 + sepProgress * 1.12, 0.02]}>
              <sphereGeometry args={[0.095, 16, 16]} />
              <meshStandardMaterial color="#eab308" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.55 + sepProgress * 1.68, 0.02]}>
              <sphereGeometry args={[0.095, 16, 16]} />
              <meshStandardMaterial color="#0284c7" roughness={0.5} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 0.55, 0.02]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color={SEPARATION_CASES[sepCase].solidHex} roughness={0.7} />
          </mesh>
        )}
      </BorosilicateBeaker>

      {/* Glass Chamber Lid & Suspension Rod */}
      <mesh position={[0, TABLE_TOP_Y + 2.84, 0]} castShadow>
        <cylinderGeometry args={[1.15, 1.15, 0.1, 36]} />
        <SteelMaterial color="#334155" roughness={0.4} />
      </mesh>

      <LabLabel
        position={[0, TABLE_TOP_Y + 3.45, 0]}
        text={
          evalSep.effective
            ? 'Kromatografi Efektif: Pigmen Merah, Kuning & Biru Terpisah'
            : 'Kromatografi Gagal: Sampel Bukan Campuran Pigmen Terlarut'
        }
        color={evalSep.effective ? '#059669' : '#dc2626'}
        fontSize={0.22}
      />
    </group>
  );
};

const MagneticApparatus: React.FC = () => {
  const { sepCase, sepProgress } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'magnetik'), [sepCase]);
  const cSpec = SEPARATION_CASES[sepCase];
  const sandMaps = useMemo(() => getGranularMaps('#d6b47c', 0.25), []);
  const ironMaps = useMemo(() => getGranularMaps('#334155', 0.38), []);

  const magnetY = TABLE_TOP_Y + THREE.MathUtils.lerp(2.45, 1.45, Math.sin(sepProgress * Math.PI));
  const pulledUp = evalSep.effective && sepProgress > 0.35;

  return (
    <group>
      {/* Porcelain Watch Dish */}
      <mesh position={[0, TABLE_TOP_Y + 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.25, 0.24, 40]} />
        <meshPhysicalMaterial color="#f8fafc" roughness={0.18} clearcoat={0.85} />
      </mesh>

      {/* Sand / Liquid base inside dish */}
      <mesh position={[0, TABLE_TOP_Y + 0.26, 0]}>
        <cylinderGeometry args={[1.35, 1.38, 0.18, 36]} />
        <meshStandardMaterial
          map={sandMaps.map}
          normalMap={sandMaps.normalMap}
          color={cSpec.liquidHex}
          roughness={0.82}
        />
      </mesh>

      {/* Iron filings — physically stick to overhead magnet when besi_pasir! */}
      {sepCase === 'besi_pasir' && (
        <mesh position={[0, pulledUp ? magnetY - 0.24 : TABLE_TOP_Y + 0.36, 0]}>
          <cylinderGeometry args={[0.95, 1.1, 0.14, 28]} />
          <meshStandardMaterial
            map={ironMaps.map}
            normalMap={ironMaps.normalMap}
            metalness={0.85}
            roughness={0.35}
          />
        </mesh>
      )}

      <AlnicoBarMagnet position={[0, magnetY, 0]} length={2.2} />

      <LabLabel
        position={[0, TABLE_TOP_Y + 3.25, 0]}
        text={
          evalSep.effective
            ? 'Pemisahan Magnetik Efektif: Serbuk Besi Terangkat!'
            : 'Pemisahan Magnetik Gagal: Tidak Ada Logam Feromagnetik'
        }
        color={evalSep.effective ? '#059669' : '#dc2626'}
        fontSize={0.23}
      />
    </group>
  );
};

/* ============================================================================
 * 4B. TP 6 ENVIRONMENTAL & INDUSTRIAL IMPACT DIORAMA
 * ============================================================================ */

const ImpactDiorama: React.FC = () => {
  const { impactCase, impactIntensity, mitigationLevel } = useMateri();
  const cSpec = IMPACT_CASES[impactCase];
  const metrics = useMemo(
    () => evaluateImpactMetrics(impactCase, impactIntensity, mitigationLevel),
    [impactCase, impactIntensity, mitigationLevel],
  );

  const smogRef = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < smogRef.current.length; i++) {
      const m = smogRef.current[i];
      if (!m) continue;
      const angle = (i / 18) * Math.PI * 2 + t * 0.45;
      const r = 0.45 + (i % 4) * 0.35;
      m.position.set(Math.cos(angle) * r, TABLE_TOP_Y + 0.65 + (i % 5) * 0.32, Math.sin(angle) * r);
    }
  });

  if (impactCase === 'filter_air') {
    const outputClearness = metrics.qualityScorePct / 100;
    const outColor = new THREE.Color('#785c3a').lerp(new THREE.Color('#bae6fd'), outputClearness);
    return (
      <group>
        {/* Multi-layer Water Filter Column */}
        <BorosilicateBeaker position={[0, TABLE_TOP_Y + 1.25, 0]} radius={0.9} height={2.6} maxMl={500} fillFraction={0}>
          {/* Layers from bottom up: Cotton, Charcoal, Silica Sand, Gravel */}
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.84, 0.84, 0.42, 32]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.84, 0.84, 0.48, 32]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.22, 0]}>
            <cylinderGeometry args={[0.84, 0.84, 0.48, 32]} />
            <meshStandardMaterial color="#d6b47c" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.72, 0]}>
            <cylinderGeometry args={[0.84, 0.84, 0.48, 32]} />
            <meshStandardMaterial color="#64748b" roughness={0.88} />
          </mesh>
        </BorosilicateBeaker>
        {/* Receiving Clean Water Beaker */}
        <BorosilicateBeaker
          position={[0, TABLE_TOP_Y, 0]}
          radius={0.75}
          height={1.15}
          maxMl={250}
          fillFraction={0.72}
          liquidColor={`#${outColor.getHexString()}`}
          liquidOpacity={0.78 - outputClearness * 0.28}
        />
        <LabLabel
          position={[0, TABLE_TOP_Y + 4.35, 0]}
          text={`Penjernihan Air Berlapis — Kejernihan: ${metrics.qualityScorePct}%`}
          color="#0369a1"
          fontSize={0.24}
        />
      </group>
    );
  }

  if (impactCase === 'aloi_logam') {
    return (
      <group>
        <RoundedBox args={[2.0, 0.75, 1.1]} radius={0.05} position={[-1.6, TABLE_TOP_Y + 0.38, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#94a3b8" metalness={0.88} roughness={0.42} />
        </RoundedBox>
        <LabLabel position={[-1.6, TABLE_TOP_Y + 1.05, 0]} text="Besi Murni (Lunak/Berkarat)" color="#475569" fontSize={0.21} />

        <RoundedBox args={[2.0, 0.75, 1.1]} radius={0.05} position={[1.6, TABLE_TOP_Y + 0.38, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#e2e8f0" metalness={0.96} roughness={0.14} clearcoat={0.5} />
        </RoundedBox>
        <LabLabel
          position={[1.6, TABLE_TOP_Y + 1.05, 0]}
          text={`Aloi Baja/Krom (Kekuatan ${metrics.qualityScorePct}%)`}
          color="#059669"
          fontSize={0.21}
        />
      </group>
    );
  }

  if (impactCase === 'oralit_medis') {
    return (
      <group>
        <BorosilicateBeaker
          position={[0, TABLE_TOP_Y, 0]}
          radius={1.1}
          height={2.35}
          maxMl={500}
          fillFraction={0.7}
          liquidColor="#cffafe"
          liquidOpacity={0.55}
        />
        <LabLabel
          position={[0, TABLE_TOP_Y + 2.85, 0]}
          text={`Larutan Oralit Homogen — Ketepatan Isotonik: ${metrics.qualityScorePct}%`}
          color="#0284c7"
          fontSize={0.24}
        />
      </group>
    );
  }

  if (impactCase === 'polusi_udara') {
    const activeParticles = Math.round(((100 - metrics.qualityScorePct) / 100) * 18);
    return (
      <group>
        <mesh position={[0, TABLE_TOP_Y + 0.08, 0]} receiveShadow>
          <cylinderGeometry args={[2.2, 2.3, 0.16, 40]} />
          <meshStandardMaterial color="#334155" roughness={0.65} />
        </mesh>
        {/* Miniature city blocks */}
        {[-0.8, 0, 0.75].map((bx, i) => (
          <mesh key={i} position={[bx, TABLE_TOP_Y + 0.55 + (i % 2) * 0.25, (i - 1) * 0.3]} castShadow>
            <boxGeometry args={[0.42, 0.85 + (i % 2) * 0.5, 0.42]} />
            <meshStandardMaterial color="#64748b" roughness={0.5} />
          </mesh>
        ))}
        {/* Atmospheric Glass Dome */}
        <mesh position={[0, TABLE_TOP_Y + 0.16, 0]}>
          <sphereGeometry args={[2.1, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial {...BOROSILICATE_GLASS_PROPS} />
        </mesh>
        {Array.from({ length: 18 }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              if (el) smogRef.current[i] = el;
            }}
            visible={i < activeParticles}
          >
            <sphereGeometry args={[0.075, 10, 10]} />
            <meshStandardMaterial color="#78716c" roughness={0.9} />
          </mesh>
        ))}
        <LabLabel
          position={[0, TABLE_TOP_Y + 2.65, 0]}
          text={`Kualitas Udara: ${metrics.qualityScorePct}% (${metrics.statusLabel})`}
          color={metrics.statusColor === 'emerald' ? '#059669' : metrics.statusColor === 'amber' ? '#d97706' : '#dc2626'}
          fontSize={0.23}
        />
      </group>
    );
  }

  // Default: limbah_sungai (River Pollution Cutaway Tank)
  const cleanRatio = metrics.qualityScorePct / 100;
  const waterCol = new THREE.Color('#475544').lerp(new THREE.Color('#0ea5e9'), cleanRatio);
  const oilThickness = Math.max(0.015, (1 - cleanRatio) * 0.28);

  return (
    <group>
      {/* Riverbed */}
      <mesh position={[0, TABLE_TOP_Y + 0.15, 0]} receiveShadow>
        <boxGeometry args={[5.4, 0.3, 2.6]} />
        <meshStandardMaterial color="#786145" roughness={0.9} />
      </mesh>
      {/* River Water Volume */}
      <mesh position={[0, TABLE_TOP_Y + 1.1, 0]}>
        <boxGeometry args={[5.34, 1.6, 2.54]} />
        <meshPhysicalMaterial
          color={`#${waterCol.getHexString()}`}
          transmission={0.35 + cleanRatio * 0.45}
          transparent
          opacity={0.78 - cleanRatio * 0.3}
          roughness={0.12}
          ior={1.33}
        />
      </mesh>
      {/* Surface Oil & Detergent Slick */}
      {oilThickness > 0.025 && (
        <mesh position={[0, TABLE_TOP_Y + 1.92, 0]}>
          <boxGeometry args={[5.34, oilThickness, 2.54]} />
          <meshStandardMaterial color="#ca8a04" roughness={0.25} metalness={0.35} transparent opacity={0.85} />
        </mesh>
      )}
      <LabLabel
        position={[0, TABLE_TOP_Y + 2.55, 0]}
        text={`${cSpec.title} — Kualitas Air & Oksigen: ${metrics.qualityScorePct}%`}
        color={metrics.statusColor === 'emerald' ? '#059669' : metrics.statusColor === 'amber' ? '#d97706' : '#dc2626'}
        fontSize={0.23}
      />
    </group>
  );
};

/* ============================================================================
 * ROOT MODULE 4 SCENE
 * ============================================================================ */

export const SeparationImpactScene: React.FC = () => {
  const { m4View, sepMethod, sepRunning, setSepProgress, setSepRunning } = useMateri();

  useFrame((_, delta) => {
    if (m4View !== 'pemisahan' || !sepRunning) return;
    setSepProgress((prev) => {
      const next = prev + Math.min(0.05, delta) * 0.28;
      if (next >= 1) {
        setSepRunning(false);
        return 1;
      }
      return next;
    });
  });

  if (m4View === 'dampak') {
    return <ImpactDiorama />;
  }

  return (
    <group>
      {sepMethod === 'filtrasi' && <FiltrationApparatus />}
      {sepMethod === 'evaporasi' && <EvaporationApparatus />}
      {sepMethod === 'destilasi' && <DistillationApparatus />}
      {sepMethod === 'kromatografi' && <ChromatographyApparatus />}
      {sepMethod === 'magnetik' && <MagneticApparatus />}
    </group>
  );
};
