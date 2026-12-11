import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import {
  AlnicoBarMagnet,
  BorosilicateBeaker,
  BunsenBurner,
  Glass,
  GLASS_RENDER_ORDER,
  GranularPile,
  MagneticFilings,
  MagnetPull,
  MicroLensBubble,
  Puffs,
  Thermometer,
  TripodGauze,
} from '../labGlassware';
import {
  BoilBubbles,
  changeProgress,
  GauzeGlow,
  HEAT_CHANGE,
  HEAT_END,
  HEAT_IGNITE,
  heatStepAt,
  heatTemperature,
  MoltenSulfur,
  useHeatClock,
} from './heatTest';
import { useMateri } from '../../../store/MateriContext';
import { COMPOUNDS_M1, ELEMENTS_M1, evaluateQuickTest, MIXTURES_M1 } from '../../../chemistry/chemistryEngine';

const T = TABLE_TOP_Y;
const VESSEL_X: readonly number[] = [-3.6, 0, 3.6];
const BEAKER_R = 0.85;
const BEAKER_H = 1.85;
const FLOOR = 0.037; // inner floor of the beaker
const PILE_R = 0.76;
const HEAT_LIFT = 1.42;
const LENS_Y = 3.75;
const MAG_LEN = 1.0;
/** Labels sit just above the table top, in front of each vessel (vessel groups are lifted while heating). */
const LABEL_BASE = (heat: boolean) => (heat ? -HEAT_LIFT : 0);

/** Glass cover plate on a gas jar. */
const CoverPlate: React.FC = () => (
  <mesh position={[0, BEAKER_H + 0.02, 0]} renderOrder={GLASS_RENDER_ORDER}>
    <boxGeometry args={[BEAKER_R * 2.3, 0.03, BEAKER_R * 2.3]} />
    <Glass opacity={0.16} edge={0.4} />
  </mesh>
);

/** Magnet timeline: travel, dip, lift and hold over each beaker in turn (3 s per beaker). */
function magnetPose(t: number) {
  const SEG = 3;
  const cycle = t % (SEG * 3);
  const k = Math.floor(cycle / SEG);
  const s = cycle - k * SEG;
  const prev = (k + 2) % 3;
  const ease = (u: number) => {
    const c = THREE.MathUtils.clamp(u, 0, 1);
    return c * c * (3 - 2 * c);
  };
  const high = BEAKER_H + 0.18;
  const dip = FLOOR + 0.42;
  let x = VESSEL_X[k];
  let tipY = high;
  if (s < 0.7) x = THREE.MathUtils.lerp(VESSEL_X[prev], VESSEL_X[k], ease(s / 0.7));
  else if (s < 1.3) tipY = THREE.MathUtils.lerp(high, dip, ease((s - 0.7) / 0.6));
  else if (s < 1.7) tipY = dip;
  else if (s < 2.4) tipY = THREE.MathUtils.lerp(dip, high, ease((s - 1.7) / 0.7));
  return { k, x, tipY, pulling: s >= 1.05 };
}

export const ParticleComparatorScene: React.FC = () => {
  const { selectedElement, selectedCompoundM1, selectedMixtureM1, mixtureRatio, quickTest, microView, heatNonce, setHeatStep } = useMateri();

  const elem = ELEMENTS_M1[selectedElement];
  const comp = COMPOUNDS_M1[selectedCompoundM1];
  const mix = MIXTURES_M1[selectedMixtureM1];

  const elemEval = useMemo(() => evaluateQuickTest('unsur', selectedElement, quickTest), [selectedElement, quickTest]);
  const compEval = useMemo(() => evaluateQuickTest('senyawa', selectedCompoundM1, quickTest), [selectedCompoundM1, quickTest]);
  const mixEval = useMemo(() => evaluateQuickTest('campuran', selectedMixtureM1, quickTest), [selectedMixtureM1, quickTest]);

  const heat = quickTest === 'heat';
  const magnet = quickTest === 'magnet';
  const baseY = heat ? T + HEAT_LIFT : T;

  /* ---------- Heat-test timeline ---------- */
  const ht = useHeatClock(heat, `${heatNonce}|${selectedElement}|${selectedCompoundM1}|${selectedMixtureM1}`);
  const step = heat ? heatStepAt(ht) : 0;
  useEffect(() => {
    setHeatStep(step);
  }, [step, setHeatStep]);
  const u = heat ? changeProgress(ht) : 0; // 0..1 during "amati perubahan"
  const lit = heat && ht >= 0.35;
  const flameK = heat ? THREE.MathUtils.clamp((ht - 0.35) / (HEAT_IGNITE - 0.35), 0, 1) : 0;
  const hot = heat ? THREE.MathUtils.clamp((ht - HEAT_IGNITE) / (HEAT_CHANGE - HEAT_IGNITE), 0, 1) : 0;
  const showResult = heat && step === 3;
  // Compound H2O boils but stays H2O; salt water loses all its water by ~85% of the phase
  const compBoil = heat && comp.state === 'liquid' && ht >= HEAT_CHANGE - 0.4;
  const compFill = comp.state === 'liquid' ? 0.55 - (heat ? 0.22 * u : 0) : 0;
  const saltWater = selectedMixtureM1 === 'air_garam';
  const evap = saltWater && heat ? THREE.MathUtils.clamp(u / 0.85, 0, 1) : 0;
  const waterGoneAt = HEAT_CHANGE + 0.85 * (HEAT_END - HEAT_CHANGE);
  const mixFill = mix.state === 'liquid' ? 0.55 * (1 - evap) : 0;
  const mixBoil = heat && saltWater && ht >= HEAT_CHANGE - 0.4 && evap < 1;
  const melt = heat && selectedMixtureM1 === 'besi_belerang' ? THREE.MathUtils.clamp((u - 0.1) / 0.6, 0, 1) : 0;
  const tElem = Math.round(heatTemperature(ht, elem.state === 'gas' ? 'gas' : 'solid'));
  const tComp = Math.round(heatTemperature(ht, comp.state === 'liquid' ? 'water' : comp.state === 'gas' ? 'gas' : 'solid'));
  const tMix = Math.round(heatTemperature(ht, saltWater ? 'water' : mix.state === 'gas' ? 'gas' : 'solid', saltWater ? waterGoneAt : undefined));
  const status = (temp: number, changing: string, steady: string) =>
    step === 0 ? 'Menyalakan pembakar...' : step === 1 ? `Dipanaskan: ${temp} C` : step === 2 ? `${temp} C - ${changing}` : steady;

  const magnetRef = useRef<THREE.Group>(null);
  const pull0 = useRef<MagnetPull>({ on: false, x: 0, y: 0, z: 0, mode: 'tip' });
  const pull1 = useRef<MagnetPull>({ on: false, x: 0, y: 0, z: 0, mode: 'tip' });
  const pull2 = useRef<MagnetPull>({ on: false, x: 0, y: 0, z: 0, mode: 'tip' });
  const pullRefs = [pull0, pull1, pull2];

  const microElemRef = useRef<THREE.Group>(null);
  const microCompRef = useRef<THREE.Group>(null);
  const microMixRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (magnet && magnetRef.current) {
      const p = magnetPose(t);
      magnetRef.current.position.set(p.x, baseY + p.tipY + MAG_LEN / 2, 0);
      for (let i = 0; i < 3; i++) {
        const on = p.k === i && p.pulling;
        pullRefs[i].current = { on, x: p.x - VESSEL_X[i], y: p.tipY - FLOOR - 0.04, z: 0, mode: 'tip' };
      }
    } else {
      for (let i = 0; i < 3; i++) pullRefs[i].current.on = false;
    }
    // Calm in-plane thermal bobbing; hotter samples jiggle faster and wider (kinetic particle theory)
    const k = 1 + hot * 2.5;
    const f = 1 + hot * 3;
    if (microElemRef.current) {
      microElemRef.current.position.set(Math.sin(t * 1.4 * f) * 0.016 * k, Math.cos(t * 1.8 * f) * 0.016 * k, 0);
    }
    if (microCompRef.current) {
      microCompRef.current.position.set(Math.cos(t * 1.3 * f) * 0.014 * k, Math.sin(t * 1.7 * f) * 0.014 * k, 0);
    }
    if (microMixRef.current) {
      microMixRef.current.position.set(Math.sin(t * 1.5 * f) * 0.018 * k, Math.cos(t * 1.2 * f) * 0.018 * k, 0);
    }
  });

  const latticeCoords = useMemo(() => {
    const arr: [number, number][] = [];
    for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) arr.push([gx * 0.34, gy * 0.34]);
    return arr;
  }, []);

  const mixParticleCount = 12;
  const countA = Math.max(1, Math.min(mixParticleCount - 1, Math.round(mixtureRatio * mixParticleCount)));
  const filingCount = Math.round(50 + mixtureRatio * 260);

  const elemSample = (() => {
    if (selectedElement === 'Fe')
      return (
        <group position={[0, FLOOR, 0]}>
          <GranularPile radius={PILE_R} height={0.05} colors={['#4a5058', '#5d636b', '#3a3f45']} shape="filing" size={0.05} metalness={0.8} roughness={0.42} count={160} seed={3} />
          <MagneticFilings radius={PILE_R * 0.9} height={0.12} count={420} pull={pullRefs[0]} />
        </group>
      );
    if (selectedElement === 'Cu')
      return (
        <GranularPile
          position={[0, FLOOR, 0]}
          radius={PILE_R}
          height={0.3}
          colors={['#c46a34', '#d98a52', '#a85226']}
          baseColor="#a85a2d"
          shape="pellet"
          size={0.1}
          metalness={1}
          roughness={0.3}
          count={300}
          seed={5}
        />
      );
    if (selectedElement === 'C')
      return (
        <GranularPile
          position={[0, FLOOR, 0]}
          radius={PILE_R}
          height={0.34}
          colors={['#1d2024', '#2b2f34', '#141619']}
          shape="lump"
          size={0.16}
          metalness={0.25}
          roughness={0.7}
          count={170}
          seed={9}
        />
      );
    return null;
  })();

  const vesselLabel = (text: string, color: string) => (
    <LabLabel position={[0, LABEL_BASE(heat) + 0.66, 1.3]} text={text} color={color} fontSize={0.22} />
  );

  /** Heat-test status under each vessel: live temperature, then the conclusion in two lines. */
  const heatTag = (line1: string, line2: string | null, color: string) => (
    <>
      <LabLabel position={[0, LABEL_BASE(true) + 0.38, 1.3]} text={line1} color={color} fontSize={0.18} />
      {line2 && <LabLabel position={[0, LABEL_BASE(true) + 0.15, 1.3]} text={line2} color={color} fontSize={0.14} />}
    </>
  );

  return (
    <group>
      {heat &&
        VESSEL_X.map((x) => (
          <group key={x}>
            <BunsenBurner position={[x, T, 0]} lit={lit} scale={0.92 * (0.75 + 0.25 * flameK)} hoseTo={[-0.5, 0.06, -1.7]} />
            <TripodGauze position={[x, T, 0]} height={HEAT_LIFT} />
            <GauzeGlow position={[x, T + HEAT_LIFT + 0.012, 0]} strength={hot * 0.8} />
          </group>
        ))}

      {magnet && (
        <group ref={magnetRef} position={[VESSEL_X[0], T + 3, 0]}>
          <AlnicoBarMagnet position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} length={MAG_LEN} width={0.24} />
        </group>
      )}

      {/* === WADAH 1: UNSUR === */}
      <group position={[VESSEL_X[0], baseY, 0]}>
        <BorosilicateBeaker radius={BEAKER_R} height={BEAKER_H} maxMl={250}>
          {elemSample}
        </BorosilicateBeaker>
        {elem.state === 'gas' && <CoverPlate />}
        {elem.state === 'gas' && <LabLabel position={[0, 0.9, 0.95]} text="gas tak berwarna" color="#64748b" fontSize={0.16} />}
        {vesselLabel(`UNSUR: ${elem.formula}`, '#0369a1')}
        {heat && elem.state !== 'gas' && <Thermometer position={[0.42, 0.06, 0.25]} rotation={[0, 0, -0.2]} length={2.1} reading={(tElem - 15) / 300} />}
        {heat &&
          (showResult
            ? heatTag(`${elem.formula} tetap ${elem.formula}`, 'Unsur tidak bisa diuraikan lagi', '#0369a1')
            : heatTag(status(tElem, 'tidak ada perubahan zat', ''), null, '#475569'))}
        {magnet && (
          <LabLabel
            position={[0, LABEL_BASE(heat) + 0.36, 1.3]}
            text={elemEval.magneticPull ? 'Tertarik Magnet' : heat ? 'Tidak Terurai' : 'Tidak Tertarik'}
            color={elemEval.magneticPull ? '#059669' : '#475569'}
            fontSize={0.19}
          />
        )}

        {microView && (
          <MicroLensBubble position={[0, LENS_Y, -0.5]} radius={0.82} title="Lensa Partikel (Unsur)">
            <group ref={microElemRef}>
              {elem.particleType === 'diatomic'
                ? [
                    [-0.35, 0.32],
                    [0.32, 0.24],
                    [-0.18, -0.32],
                    [0.36, -0.28],
                  ].map(([px, py], i) => (
                    <group key={i} position={[px, py, 0]} rotation={[0, 0, i * 0.7]}>
                      {[-0.08, 0.08].map((dx) => (
                        <mesh key={dx} position={[dx, 0, 0]}>
                          <sphereGeometry args={[0.1, 20, 16]} />
                          <meshPhysicalMaterial color="#ef4444" roughness={0.25} clearcoat={0.8} />
                        </mesh>
                      ))}
                    </group>
                  ))
                : latticeCoords.map(([lx, ly], i) => (
                    <mesh key={i} position={[lx, ly, 0]}>
                      <sphereGeometry args={[0.13, 24, 18]} />
                      <meshPhysicalMaterial
                        color={selectedElement === 'Fe' ? '#8a939e' : elem.colorHex}
                        metalness={selectedElement === 'C' ? 0.1 : 0.85}
                        roughness={0.28}
                        clearcoat={0.5}
                      />
                    </mesh>
                  ))}
            </group>
          </MicroLensBubble>
        )}
      </group>

      {/* === WADAH 2: SENYAWA === */}
      <group position={[VESSEL_X[1], baseY, 0]}>
        <BorosilicateBeaker
          radius={BEAKER_R}
          height={BEAKER_H}
          maxMl={250}
          fillFraction={compFill}
          liquidColor="#dff3fd"
          liquidOpacity={0.4}
        >
          {comp.state === 'solid' && (
            <GranularPile
              position={[0, FLOOR, 0]}
              radius={PILE_R}
              height={0.3}
              colors={['#f8fafc', '#e8eef3', '#ffffff']}
              baseColor="#eef2f6"
              shape="cube"
              size={0.07}
              roughness={0.35}
              count={520}
              seed={21}
            />
          )}
        </BorosilicateBeaker>
        {comp.state === 'gas' && <CoverPlate />}
        {comp.state === 'gas' && <LabLabel position={[0, 0.9, 0.95]} text="gas tak berwarna" color="#64748b" fontSize={0.16} />}
        {compBoil && <BoilBubbles floor={FLOOR} level={FLOOR + compFill * BEAKER_H} radius={BEAKER_R * 0.75} intensity={0.4 + u * 0.6} />}
        {compBoil && (
          <group position={[0, BEAKER_H, 0]}>
            <Puffs active count={12} height={1.5} spread={0.4} opacity={0.35} />
          </group>
        )}
        {vesselLabel(`SENYAWA: ${comp.formula}`, '#7c3aed')}
        {heat && comp.state !== 'gas' && <Thermometer position={[0.42, 0.06, 0.25]} rotation={[0, 0, -0.2]} length={2.1} reading={(tComp - 15) / 300} />}
        {heat &&
          (showResult
            ? comp.state === 'liquid'
              ? heatTag('Mendidih: uap air tetap H2O', 'Tidak terurai menjadi H2 + O2', '#6d28d9')
              : heatTag(`${comp.formula} tetap ${comp.formula}`, 'Ikatan kimia tidak putus', '#6d28d9')
            : heatTag(status(tComp, comp.state === 'liquid' ? 'mendidih, suhu tetap 100 C' : 'tidak terurai', ''), null, '#475569'))}
        {magnet && (
          <LabLabel
            position={[0, LABEL_BASE(heat) + 0.36, 1.3]}
            text={compEval.separated ? 'Terpisah' : 'Ikatan Tetap'}
            color="#6d28d9"
            fontSize={0.19}
          />
        )}

        {microView && (
          <MicroLensBubble position={[0, LENS_Y, -0.5]} radius={0.82} title="Lensa Partikel (Senyawa)">
            <group ref={microCompRef}>
              {selectedCompoundM1 === 'H2O' &&
                [
                  [-0.36, 0.28],
                  [0.36, 0.2],
                  [-0.25, -0.32],
                  [0.3, -0.3],
                ].map(([px, py], i) => (
                  <group key={i} position={[px, py, 0]} rotation={[0, 0, i * 0.5]}>
                    <mesh>
                      <sphereGeometry args={[0.12, 20, 16]} />
                      <meshPhysicalMaterial color="#ef4444" roughness={0.25} clearcoat={0.7} />
                    </mesh>
                    {[-1, 1].map((sx) => (
                      <mesh key={sx} position={[sx * 0.12, -0.08, 0]}>
                        <sphereGeometry args={[0.075, 16, 12]} />
                        <meshPhysicalMaterial color="#f8fafc" roughness={0.25} clearcoat={0.7} />
                      </mesh>
                    ))}
                  </group>
                ))}

              {selectedCompoundM1 === 'NaCl' &&
                latticeCoords.map(([lx, ly], i) => {
                  const isNa = i % 2 === 0;
                  return (
                    <mesh key={i} position={[lx, ly, 0]}>
                      <sphereGeometry args={[isNa ? 0.11 : 0.145, 20, 16]} />
                      <meshPhysicalMaterial color={isNa ? '#8b5cf6' : '#10b981'} roughness={0.25} clearcoat={0.7} />
                    </mesh>
                  );
                })}

              {selectedCompoundM1 === 'CO2' &&
                [
                  [-0.32, 0.3],
                  [0.32, -0.22],
                  [0.02, 0.02],
                ].map(([px, py], i) => (
                  <group key={i} position={[px, py, 0]} rotation={[0, 0, i * 0.65]}>
                    <mesh>
                      <sphereGeometry args={[0.11, 20, 16]} />
                      <meshPhysicalMaterial color="#3a414a" roughness={0.3} clearcoat={0.6} />
                    </mesh>
                    {[-0.18, 0.18].map((dx) => (
                      <mesh key={dx} position={[dx, 0, 0]}>
                        <sphereGeometry args={[0.095, 18, 14]} />
                        <meshPhysicalMaterial color="#ef4444" roughness={0.25} clearcoat={0.7} />
                      </mesh>
                    ))}
                  </group>
                ))}
            </group>
          </MicroLensBubble>
        )}
      </group>

      {/* === WADAH 3: CAMPURAN === */}
      <group position={[VESSEL_X[2], baseY, 0]}>
        <BorosilicateBeaker
          radius={BEAKER_R}
          height={BEAKER_H}
          maxMl={250}
          fillFraction={mixFill}
          liquidColor="#e3f3fb"
          liquidOpacity={0.4}
        >
          {saltWater && evap > 0.25 && (
            <group position={[0, FLOOR, 0]} scale={[1, THREE.MathUtils.clamp((evap - 0.25) / 0.75, 0.05, 1), 1]}>
              <GranularPile
                radius={PILE_R}
                height={0.12}
                colors={['#ffffff', '#f1f5f9', '#e2e8f0']}
                baseColor="#f8fafc"
                shape="cube"
                size={0.05}
                roughness={0.3}
                count={360}
                seed={44}
              />
            </group>
          )}
          {mix.state === 'solid' && (
            <group position={[0, FLOOR, 0]}>
              <MoltenSulfur floor={0} radius={PILE_R} melt={melt} />
              <group scale={[1, 1 - melt * 0.7, 1]}>
              <GranularPile
                radius={PILE_R}
                height={0.3 - mixtureRatio * 0.1}
                colors={['#e8c21c', '#f2d43a', '#d4ac12']}
                baseColor="#e2bb1f"
                shape="grain"
                size={0.05}
                roughness={0.85}
                count={520}
                seed={31}
              />
              </group>
              <group position={[0, 0.02, 0]}>
                <MagneticFilings key={filingCount} radius={PILE_R * 0.92} height={0.3 - mixtureRatio * 0.1} count={filingCount} pull={pullRefs[2]} />
              </group>
            </group>
          )}
        </BorosilicateBeaker>
        {mix.state === 'gas' && <CoverPlate />}
        {mix.state === 'gas' && <LabLabel position={[0, 0.9, 0.95]} text="campuran gas tak berwarna" color="#64748b" fontSize={0.16} />}
        {mixBoil && <BoilBubbles floor={FLOOR} level={FLOOR + mixFill * BEAKER_H} radius={BEAKER_R * 0.75} intensity={0.4 + u * 0.6} />}
        {mixBoil && (
          <group position={[0, BEAKER_H, 0]}>
            <Puffs active count={12} height={1.5} spread={0.4} opacity={0.35} />
          </group>
        )}
        {vesselLabel(`CAMPURAN: ${mix.formula}`, '#059669')}
        {heat && mix.state !== 'gas' && <Thermometer position={[0.42, 0.06, 0.25]} rotation={[0, 0, -0.2]} length={2.1} reading={(tMix - 15) / 300} />}
        {heat &&
          (showResult
            ? saltWater
              ? heatTag('TERPISAH: air menguap, garam tertinggal', 'Pemisahan fisika (penguapan)', '#059669')
              : selectedMixtureM1 === 'besi_belerang'
                ? heatTag('TIDAK terpisah: belerang meleleh', 'Besi tetap tercampur, pakai magnet', '#d97706')
                : heatTag('TIDAK terpisah: gas tetap bercampur', 'Pakai metode lain', '#d97706')
            : heatTag(
                status(
                  tMix,
                  saltWater ? (evap < 1 ? 'air menguap...' : 'air habis, garam tersisa') : selectedMixtureM1 === 'besi_belerang' ? 'belerang meleleh...' : 'gas memuai',
                  '',
                ),
                null,
                '#475569',
              ))}
        {magnet && (
          <LabLabel
            position={[0, LABEL_BASE(heat) + 0.36, 1.3]}
            text={mixEval.separated ? 'TERPISAH SECARA FISIKA!' : 'Perlu Metode Lain'}
            color={mixEval.separated ? '#059669' : '#d97706'}
            fontSize={0.2}
          />
        )}

        {microView && (
          <MicroLensBubble position={[0, LENS_Y, -0.5]} radius={0.82} title="Lensa Partikel (Campuran)">
            <group ref={microMixRef}>
              {(
                [
                  [-0.38, 0.36],
                  [0.0, 0.44],
                  [0.38, 0.34],
                  [-0.48, 0.04],
                  [-0.14, 0.14],
                  [0.2, 0.1],
                  [0.48, -0.02],
                  [-0.36, -0.28],
                  [-0.04, -0.18],
                  [0.28, -0.24],
                  [-0.14, -0.48],
                  [0.18, -0.48],
                ] as const
              ).map(([bx, by], idx) => {
                const isCompA = idx < countA;
                if (saltWater && !isCompA && evap >= 1) return null;
                const colorA = selectedMixtureM1 === 'besi_belerang' ? '#7b838d' : selectedMixtureM1 === 'air_garam' ? '#10b981' : '#ef4444';
                const colorB = selectedMixtureM1 === 'besi_belerang' ? '#eab308' : selectedMixtureM1 === 'air_garam' ? '#38bdf8' : '#94a3b8';
                // When magnet pulls Fe in Fe+S, cleanly separate A upward and B downward without overlapping
                const sepY = mixEval.magneticPull
                  ? isCompA
                    ? 0.24 + (idx % 3) * 0.14
                    : -0.18 - ((idx - countA) % 3) * 0.15
                  : by + (!isCompA && evap > 0 ? evap * 1.3 * (0.6 + (idx % 3) * 0.25) : 0);
                if (!isCompA && saltWater && sepY > 0.62) return null;
                const sepX = mixEval.magneticPull
                  ? isCompA
                    ? ((idx % 4) - 1.5) * 0.24
                    : (((idx - countA) % 4) - 1.5) * 0.24
                  : bx;
                return (
                  <mesh key={idx} position={[sepX, sepY, 0]}>
                    <sphereGeometry args={[isCompA ? 0.105 : 0.095, 20, 16]} />
                    <meshPhysicalMaterial
                      color={isCompA ? colorA : colorB}
                      metalness={selectedMixtureM1 === 'besi_belerang' && isCompA ? 0.8 : 0.1}
                      roughness={0.28}
                      clearcoat={0.6}
                    />
                  </mesh>
                );
              })}
            </group>
          </MicroLensBubble>
        )}
      </group>

    </group>
  );
};
