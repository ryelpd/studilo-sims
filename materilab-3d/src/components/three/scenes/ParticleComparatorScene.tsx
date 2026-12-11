import React, { useMemo, useRef } from 'react';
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
  TripodGauze,
} from '../labGlassware';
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
  const { selectedElement, selectedCompoundM1, selectedMixtureM1, mixtureRatio, quickTest, microView } = useMateri();

  const elem = ELEMENTS_M1[selectedElement];
  const comp = COMPOUNDS_M1[selectedCompoundM1];
  const mix = MIXTURES_M1[selectedMixtureM1];

  const elemEval = useMemo(() => evaluateQuickTest('unsur', selectedElement, quickTest), [selectedElement, quickTest]);
  const compEval = useMemo(() => evaluateQuickTest('senyawa', selectedCompoundM1, quickTest), [selectedCompoundM1, quickTest]);
  const mixEval = useMemo(() => evaluateQuickTest('campuran', selectedMixtureM1, quickTest), [selectedMixtureM1, quickTest]);

  const heat = quickTest === 'heat';
  const magnet = quickTest === 'magnet';
  const baseY = heat ? T + HEAT_LIFT : T;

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
    // Calm, physically accurate in-plane thermal bobbing (zero Y-axis spin so nothing clips the lens!)
    if (microElemRef.current) {
      microElemRef.current.position.set(Math.sin(t * 1.4) * 0.016, Math.cos(t * 1.8) * 0.016, 0);
    }
    if (microCompRef.current) {
      microCompRef.current.position.set(Math.cos(t * 1.3) * 0.014, Math.sin(t * 1.7) * 0.014, 0);
    }
    if (microMixRef.current) {
      microMixRef.current.position.set(Math.sin(t * 1.5) * 0.018, Math.cos(t * 1.2) * 0.018, 0);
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
    <LabLabel position={[0, -0.35 + (heat ? -HEAT_LIFT + 0.05 : 0), 1.25]} text={text} color={color} fontSize={0.24} />
  );

  return (
    <group>
      {heat &&
        VESSEL_X.map((x) => (
          <group key={x}>
            <BunsenBurner position={[x, T, 0]} lit scale={0.92} hoseTo={[-0.5, 0.06, -1.7]} />
            <TripodGauze position={[x, T, 0]} height={HEAT_LIFT} />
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
        {quickTest !== 'none' && (
          <LabLabel
            position={[0, -0.7 + (heat ? -HEAT_LIFT + 0.05 : 0), 1.25]}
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
          fillFraction={comp.state === 'liquid' ? (heat ? 0.45 : 0.55) : 0}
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
        {heat && comp.state === 'liquid' && (
          <group position={[0, BEAKER_H, 0]}>
            <Puffs active count={10} height={1.3} spread={0.35} opacity={0.3} />
          </group>
        )}
        {vesselLabel(`SENYAWA: ${comp.formula}`, '#7c3aed')}
        {quickTest !== 'none' && (
          <LabLabel
            position={[0, -0.7 + (heat ? -HEAT_LIFT + 0.05 : 0), 1.25]}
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
          fillFraction={mix.state === 'liquid' ? (mixEval.evaporatesSolvent ? 0.1 : 0.55) : 0}
          liquidColor="#e3f3fb"
          liquidOpacity={0.4}
          sedimentLevel={mixEval.evaporatesSolvent ? 0.35 : 0}
          sedimentColor="#f4f6f8"
        >
          {mix.state === 'solid' && (
            <group position={[0, FLOOR, 0]}>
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
              <group position={[0, 0.02, 0]}>
                <MagneticFilings key={filingCount} radius={PILE_R * 0.92} height={0.3 - mixtureRatio * 0.1} count={filingCount} pull={pullRefs[2]} />
              </group>
            </group>
          )}
        </BorosilicateBeaker>
        {mix.state === 'gas' && <CoverPlate />}
        {mix.state === 'gas' && <LabLabel position={[0, 0.9, 0.95]} text="campuran gas tak berwarna" color="#64748b" fontSize={0.16} />}
        {heat && mix.state === 'liquid' && (
          <group position={[0, BEAKER_H, 0]}>
            <Puffs active count={10} height={1.3} spread={0.35} opacity={0.3} />
          </group>
        )}
        {vesselLabel(`CAMPURAN: ${mix.formula}`, '#059669')}
        {quickTest !== 'none' && (
          <LabLabel
            position={[0, -0.7 + (heat ? -HEAT_LIFT + 0.05 : 0), 1.25]}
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
                const colorA = selectedMixtureM1 === 'besi_belerang' ? '#7b838d' : selectedMixtureM1 === 'air_garam' ? '#10b981' : '#ef4444';
                const colorB = selectedMixtureM1 === 'besi_belerang' ? '#eab308' : selectedMixtureM1 === 'air_garam' ? '#38bdf8' : '#94a3b8';
                // When magnet pulls Fe in Fe+S, cleanly separate A upward and B downward without overlapping
                const sepY = mixEval.magneticPull
                  ? isCompA
                    ? 0.24 + (idx % 3) * 0.14
                    : -0.18 - ((idx - countA) % 3) * 0.15
                  : by;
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
