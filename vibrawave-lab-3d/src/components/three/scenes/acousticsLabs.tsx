import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getBrushedMetalMaps, getWaterRippleMaps } from '../pbr/textures';
import {
  capGeometry,
  LcdBox,
  RetortStand,
  StandArm,
  SteelMaterial,
  StudioMonitor,
  TuningFork,
  useWood,
  WaveFront,
} from '../labParts';
import { useVibra } from '../../../store/VibraContext';
import {
  classifySoundSpectrum,
  computeAirColumnResonance,
  computeTuningForkResonance,
  MEDIUM_DESCRIPTORS,
} from '../../../physics/waveEngine';
import { soundEngine } from '../../../audio/soundEngine';

const T = TABLE_TOP_Y;
const fmt = (v: number, d = 2) => v.toFixed(d).replace('.', ',');

const glass = {
  color: '#f4f9ff',
  transmission: 0.9,
  transparent: true,
  opacity: 0.28,
  roughness: 0.05,
  ior: 1.5,
  thickness: 0.08,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  depthWrite: false,
  side: THREE.DoubleSide,
} as const;

function useTube(points: [number, number, number][], radius: number, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 48, radius, 10, false);
  }, deps);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

/* ============================================================================
 * 3B. UJI MEDIUM: one pulse sent at once into air, water and an iron bar of equal length
 * ============================================================================ */
const MR_START = -4.2;
const MR_SPAN = 8.4;
const MR_END = MR_START + MR_SPAN;
const MR_LOOP = 4.2;
/** Length the timers are calibrated for: the read-out is the real travel time over 1 m. */
const MR_LENGTH_M = 1;

const MEDIA = [
  { key: 'udara' as const, name: 'Udara', y: 1.25, color: '#38bdf8' },
  { key: 'air' as const, name: 'Air', y: 0.05, color: '#2563eb' },
  { key: 'besi' as const, name: 'Besi', y: -1.15, color: '#f59e0b' },
];

export const MediumRaceScene: React.FC = () => {
  const { mediumType, mediumPulseNonce, isPlaying, slowMo } = useVibra();
  const metal = useMemo(() => getBrushedMetalMaps([6, 1]), []);
  const water = useMemo(() => getWaterRippleMaps([6, 1]), []);
  const pulsesRef = useRef<THREE.Group[]>([]);
  const ledsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const pulseTimeRef = useRef(0);
  const arrivedRef = useRef([false, false, false]);
  const [arrived, setArrived] = useState([false, false, false]);

  useEffect(() => {
    pulseTimeRef.current = 0;
  }, [mediumPulseNonce]);

  useFrame((_, delta) => {
    if (isPlaying) pulseTimeRef.current += Math.min(0.05, delta) * slowMo;
    const tLoop = pulseTimeRef.current % MR_LOOP;
    let changed = false;
    const next = arrivedRef.current.slice();
    MEDIA.forEach((m, i) => {
      // Visual speeds keep the real ratio 340 : 1500 : 5100.
      const rel = (MEDIUM_DESCRIPTORS[m.key].speedMs / 340) * 2.2;
      const x = MR_START + tLoop * rel;
      const done = x >= MR_END;
      const g = pulsesRef.current[i];
      if (g) {
        g.visible = !done;
        g.position.x = Math.min(x, MR_END);
      }
      if (next[i] !== done) {
        next[i] = done;
        changed = true;
      }
      const led = ledsRef.current[i];
      if (led) led.emissiveIntensity = done ? 2.5 : 0;
    });
    if (changed) {
      arrivedRef.current = next;
      setArrived(next);
    }
  });

  const frameTop = MEDIA[0].y + 0.75;
  const uprights = [MR_START - 1.0, MR_END + 1.05];

  return (
    <group>
      {/* Aluminium frame: two uprights on feet */}
      {uprights.map((x) => (
        <group key={x}>
          <mesh position={[x, (T + frameTop) / 2, -0.5]} castShadow receiveShadow>
            <boxGeometry args={[0.16, frameTop - T, 0.16]} />
            <meshStandardMaterial color="#c3cad2" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[x, T + 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.24, 0.08, 1.4]} />
            <meshStandardMaterial color="#c3cad2" metalness={0.85} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {MEDIA.map((m, i) => {
        const selected = mediumType === m.key;
        const speed = MEDIUM_DESCRIPTORS[m.key].speedMs;
        const ms = ((MR_LENGTH_M / speed) * 1000).toFixed(2).replace('.', ',');
        const isBar = m.key === 'besi';
        return (
          <group key={m.key}>
            {/* Brackets from the uprights */}
            {uprights.map((x, s) => (
              <mesh key={x} position={[x + (s === 0 ? 0.22 : -0.22), m.y, -0.4]} castShadow>
                <boxGeometry args={[0.36, 0.12, 0.12]} />
                <meshStandardMaterial color="#2b3038" metalness={0.5} roughness={0.45} />
              </mesh>
            ))}

            {/* Transmitter */}
            <RoundedBox args={[0.6, 0.62, 0.72]} radius={0.05} smoothness={3} position={[MR_START - 0.45, m.y, 0]} castShadow>
              <meshPhysicalMaterial color="#2b3038" roughness={0.5} metalness={0.2} clearcoat={0.3} />
            </RoundedBox>
            <mesh position={[MR_START - 0.13, m.y, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 0.04, 32]} />
              <meshStandardMaterial color={isBar ? '#9aa1a9' : '#15171a'} metalness={isBar ? 0.9 : 0.1} roughness={0.5} />
            </mesh>

            {/* Medium */}
            {isBar ? (
              <mesh position={[MR_START + MR_SPAN / 2, m.y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.13, 0.13, MR_SPAN, 32]} />
                <meshStandardMaterial
                  color="#7d848c"
                  metalness={0.9}
                  roughness={0.42}
                  normalMap={metal.normalMap}
                  roughnessMap={metal.roughnessMap}
                />
              </mesh>
            ) : (
              <>
                {m.key === 'air' && (
                  <mesh position={[MR_START + MR_SPAN / 2, m.y, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.285, 0.285, MR_SPAN - 0.04, 40]} />
                    <meshPhysicalMaterial
                      color="#4aa3d8"
                      transmission={0.55}
                      transparent
                      opacity={0.62}
                      roughness={0.08}
                      ior={1.33}
                      normalMap={water.normalMap}
                      normalScale={new THREE.Vector2(0.3, 0.3)}
                      depthWrite={false}
                    />
                  </mesh>
                )}
                <mesh position={[MR_START + MR_SPAN / 2, m.y, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
                  <cylinderGeometry args={[0.3, 0.3, MR_SPAN, 48, 1, true]} />
                  <meshPhysicalMaterial {...glass} />
                </mesh>
                {[MR_START, MR_END].map((x) => (
                  <mesh key={x} position={[x, m.y, 0]} rotation={[0, Math.PI / 2, 0]}>
                    <torusGeometry args={[0.31, 0.035, 10, 40]} />
                    <meshStandardMaterial color="#1b1d21" roughness={0.7} />
                  </mesh>
                ))}
              </>
            )}

            {/* Travelling compression pulse */}
            <group
              ref={(el) => {
                if (el) pulsesRef.current[i] = el;
              }}
              position={[MR_START, m.y, 0]}
            >
              {isBar ? (
                <mesh rotation={[0, Math.PI / 2, 0]}>
                  <torusGeometry args={[0.17, 0.045, 12, 32]} />
                  <meshBasicMaterial color={m.color} transparent opacity={selected ? 0.95 : 0.6} depthWrite={false} />
                </mesh>
              ) : (
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.27, 0.27, 0.22, 32]} />
                  <meshBasicMaterial color={m.color} transparent opacity={selected ? 0.75 : 0.45} depthWrite={false} />
                </mesh>
              )}
            </group>

            {/* Receiver + timer */}
            <LcdBox
              position={[MR_END + 0.5, m.y, 0]}
              size={[0.72, 0.62, 0.72]}
              text={arrived[i] ? `${ms} ms` : '-,-- ms'}
              fontPx={46}
            >
              <mesh position={[0.24, 0.2, 0.362]}>
                <circleGeometry args={[0.035, 16]} />
                <meshStandardMaterial
                  ref={(el) => {
                    if (el) ledsRef.current[i] = el;
                  }}
                  color="#14532d"
                  emissive="#22c55e"
                  emissiveIntensity={0}
                />
              </mesh>
            </LcdBox>

            <LabLabel
              position={[MR_START + 1.9, m.y + (isBar ? 0.42 : 0.58), 0]}
              text={`${m.name}: v = ${speed.toLocaleString('id-ID')} m/s`}
              color={selected ? '#0369a1' : '#334155'}
              fontSize={selected ? 0.25 : 0.21}
            />
          </group>
        );
      })}

      <LabLabel
        position={[0, frameTop + 0.8, 0]}
        text="Pulsa dikirim bersamaan; timer = waktu tempuh untuk L = 1 m"
        color="#334155"
        fontSize={0.22}
      />
    </group>
  );
};

/* ============================================================================
 * 3C. SPEKTRUM BUNYI: studio monitor, signal generator and a measuring microphone
 * ============================================================================ */
const SPK_CY = T + 0.18 + 1.1;
const WAVE_MAX_R = 6.4;
const CAPS = 18;
/** Sound speed in the drawing (units/s): the same for every frequency, so λ = v / f. */
const WAVE_V = 1.5;

export const SpectrumSpeakerScene: React.FC = () => {
  const { spectrumFreq, spectrumAmp, audioEnabled, isPlaying, simTimeRef, showTools } = useVibra();
  const info = useMemo(() => classifySoundSpectrum(spectrumFreq), [spectrumFreq]);
  const zoneColor = info.zone === 'infrasonik' ? '#6366f1' : info.zone === 'audiosonik' ? '#10b981' : '#06b6d4';
  const audible = info.zone === 'audiosonik';

  const coneRef = useRef<THREE.Group>(null);
  const capsRef = useRef<THREE.Group[]>([]);
  const cap = useMemo(() => capGeometry(0.62), []);
  useEffect(() => () => cap.dispose(), [cap]);


  const cable = useTube(
    [
      [-0.66, SPK_CY - 0.7, 0],
      [-0.95, T + 0.06, 0.15],
      [-1.4, T + 0.05, 0.55],
      [-1.62, T + 0.22, 0.62],
    ],
    0.025,
    [],
  );

  const micCable = useTube(
    [
      [6.68, SPK_CY + 0.07, 0],
      [6.72, SPK_CY - 0.2, 0.02],
      [6.66, T + 0.6, 0.06],
      [6.9, T + 0.04, 0.1],
      [7.3, T + 0.04, -0.05],
      [7.36, T + 0.2, -0.2],
    ],
    0.015,
    [],
  );

  useEffect(() => {
    soundEngine.setContinuousTone(audioEnabled && isPlaying, spectrumFreq, spectrumAmp);
    return () => soundEngine.setContinuousTone(false, 440, 0);
  }, [audioEnabled, isPlaying, spectrumFreq, spectrumAmp]);

  // Wavelength on screen: log-compressed so 1 Hz and 100 kHz both stay readable.
  const lambdaVis = THREE.MathUtils.clamp(2.3 - 0.38 * Math.log10(Math.max(1, spectrumFreq)), 0.42, 2.3);

  useFrame(() => {
    const t = simTimeRef.current;
    const fVis = WAVE_V / lambdaVis;
    if (coneRef.current) coneRef.current.position.x = Math.sin(2 * Math.PI * fVis * t) * spectrumAmp * 0.05;
    const front = (t * WAVE_V) % lambdaVis;
    for (let i = 0; i < CAPS; i++) {
      const g = capsRef.current[i];
      if (!g) continue;
      const r = 0.5 + front + i * lambdaVis;
      g.visible = r < WAVE_MAX_R;
      g.scale.setScalar(r);
      const fade = 1 - r / WAVE_MAX_R;
      g.children.forEach((c, j) => {
        const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = j === 0 ? 0.035 * fade : (0.25 + 0.6 * spectrumAmp) * fade;
      });
    }
  });

  const freqText = spectrumFreq >= 1000 ? `${fmt(spectrumFreq / 1000, 1)} kHz` : `${Math.round(spectrumFreq)} Hz`;

  return (
    <group position={[-3.2, 0, 0]} rotation={[0, -0.35, 0]}>
      <group position={[0, T, 0]}>
        <StudioMonitor coneRef={coneRef} />
      </group>

      {/* Signal generator + cable */}
      <LcdBox position={[-2.1, T + 0.26, 0.62]} size={[1.0, 0.52, 0.7]} text={freqText} fontPx={44} />
      <mesh geometry={cable} castShadow>
        <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
      </mesh>

      {/* Wavefronts: same speed for every frequency, spacing = wavelength */}
      {Array.from({ length: CAPS }).map((_, i) => (
        <WaveFront
          key={i}
          geometry={cap}
          halfAngle={0.62}
          color={zoneColor}
          position={[0.7, SPK_CY, 0]}
          groupRef={(el) => {
            if (el) capsRef.current[i] = el;
          }}
        />
      ))}

      {/* Measuring microphone on a tripod stand, cabled to a sound meter */}
      <group position={[6.6, 0, 0]}>
        {/* Tripod: three legs from a hub, feet splayed out on the table */}
        {[0, 1, 2].map((k) => {
          const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
          const spread = 0.38;
          const hubY = T + 0.42;
          const len = Math.hypot(spread, hubY - T);
          const tilt = Math.atan2(spread, hubY - T);
          return (
            <group key={k} position={[0, hubY, 0]} rotation={[0, -a, 0]}>
              <mesh position={[spread / 2, -(hubY - T) / 2, 0]} rotation={[0, 0, tilt]} castShadow>
                <cylinderGeometry args={[0.018, 0.018, len, 8]} />
                <meshStandardMaterial color="#1b1c1f" metalness={0.6} roughness={0.45} />
              </mesh>
              <mesh position={[spread, -(hubY - T) + 0.015, 0]}>
                <sphereGeometry args={[0.03, 10, 8]} />
                <meshStandardMaterial color="#111" roughness={0.9} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, T + 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.1, 16]} />
          <meshStandardMaterial color="#1b1c1f" metalness={0.6} roughness={0.45} />
        </mesh>
        {/* Telescopic pole: thick lower tube, thin upper tube */}
        <mesh position={[0, (T + 0.42 + SPK_CY) / 2 - 0.4, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, SPK_CY - T - 1.2, 14]} />
          <meshStandardMaterial color="#1b1c1f" metalness={0.6} roughness={0.45} />
        </mesh>
        <mesh position={[0, SPK_CY - 0.35, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.7, 12]} />
          <SteelMaterial />
        </mesh>
        <mesh position={[0, SPK_CY - 0.74, 0]}>
          <cylinderGeometry args={[0.042, 0.042, 0.16, 14]} />
          <meshStandardMaterial color="#2a2c30" roughness={0.5} />
        </mesh>
        {/* Clip holder */}
        <mesh position={[0, SPK_CY - 0.02, 0]} castShadow>
          <boxGeometry args={[0.1, 0.1, 0.12]} />
          <meshStandardMaterial color="#1b1c1f" roughness={0.55} />
        </mesh>
        {/* Microphone body (tapered, pointing at the speaker) + foam windscreen */}
        <group position={[-0.05, SPK_CY + 0.07, 0]}>
          <mesh position={[-0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.045, 0.03, 0.55, 24]} />
            <meshPhysicalMaterial color="#c9ced4" metalness={1} roughness={0.22} clearcoat={0.4} />
          </mesh>
          <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.046, 0.046, 0.06, 20]} />
            <meshStandardMaterial color="#1b1c1f" roughness={0.6} />
          </mesh>
          <mesh position={[-0.56, 0, 0]} castShadow>
            <sphereGeometry args={[0.13, 32, 24]} />
            <meshStandardMaterial color="#202226" roughness={1} />
          </mesh>
        </group>
      </group>
      <mesh geometry={micCable} castShadow>
        <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
      </mesh>
      <LcdBox
        position={[7.75, T + 0.23, -0.35]}
        size={[1.05, 0.46, 0.62]}
        text={audible ? 'TERDENGAR' : 'TAK TERDENGAR'}
        fontPx={30}
        color={audible ? '#1f3a2c' : '#3a1f24'}
      />

      <LabLabel position={[3.2, T + 3.35, 0]} text={`${info.label.toUpperCase()}  (${freqText})`} color={zoneColor} fontSize={0.3} />
      {showTools && (
        <LabLabel
          position={[3.2, T + 2.95, 0]}
          text="Jarak antar muka gelombang = panjang gelombang (λ = v / f)"
          color="#475569"
          fontSize={0.19}
        />
      )}
    </group>
  );
};

/* ============================================================================
 * 3D. GARPU TALA KEMBAR: two forks on resonance boxes, open ends facing each other
 * ============================================================================ */
const BOX_L = 1.7;
const BOX_H = 0.8;
const BOX_D = 0.95;
const BOX_T = 0.05;
const FORK_GAP = 0.3;
const FORK_STEM = 0.45;
const FORK_PRONG = 1.3;
const FORK_Y = T + BOX_H + 0.1 + FORK_GAP / 2 + FORK_STEM;
const FORK_A_X = -2.3;
const FORK_B_X = 2.3;
const BALL_R = 0.12;
const BALL_X = FORK_B_X + FORK_GAP / 2 + 0.05 + BALL_R;
const BALL_Y = FORK_Y + FORK_PRONG * 0.72;
const BALL_PIVOT_Y = BALL_Y + 0.9;

const ResonanceBox: React.FC<{ x: number; openTo: 1 | -1; wood: THREE.Texture }> = ({ x, openTo, wood }) => {
  const mat = <meshStandardMaterial map={wood} color="#e2c49c" roughness={0.62} />;
  const cy = T + BOX_H / 2;
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, T + BOX_H - BOX_T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOX_L, BOX_T, BOX_D]} />
        {mat}
      </mesh>
      <mesh position={[0, T + BOX_T / 2 + 0.02, 0]} receiveShadow>
        <boxGeometry args={[BOX_L, BOX_T, BOX_D]} />
        {mat}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, cy + 0.01, s * (BOX_D / 2 - BOX_T / 2)]} castShadow receiveShadow>
          <boxGeometry args={[BOX_L, BOX_H - 0.02, BOX_T]} />
          {mat}
        </mesh>
      ))}
      <mesh position={[-openTo * (BOX_L / 2 - BOX_T / 2), cy + 0.01, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOX_T, BOX_H - 0.02, BOX_D]} />
        {mat}
      </mesh>
      {/* Dark interior so the open end reads as a cavity */}
      <mesh position={[-openTo * (BOX_L / 2 - BOX_T - 0.001), cy, 0]} rotation={[0, (openTo * Math.PI) / 2, 0]}>
        <planeGeometry args={[BOX_D - 2 * BOX_T, BOX_H - 2 * BOX_T]} />
        <meshStandardMaterial color="#3b2a1c" roughness={1} />
      </mesh>
      {/* Rubber feet strips */}
      {[-1, 1].map((s) => (
        <mesh key={`f${s}`} position={[s * (BOX_L / 2 - 0.2), T + 0.01, 0]}>
          <boxGeometry args={[0.18, 0.02, BOX_D * 0.9]} />
          <meshStandardMaterial color="#141414" roughness={0.9} />
        </mesh>
      ))}
      {/* Socket the fork stem sits in */}
      <mesh position={[0, T + BOX_H + 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.1, 24]} />
        <meshStandardMaterial color="#2b2e33" metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
};

export const TuningForksScene: React.FC = () => {
  const { forkFreqA, forkFreqB, forkStrikeNonce, audioEnabled, simTimeRef } = useVibra();
  const wood = useWood();
  const res = useMemo(() => computeTuningForkResonance(forkFreqA, forkFreqB), [forkFreqA, forkFreqB]);

  const aL = useRef<THREE.Group>(null);
  const aR = useRef<THREE.Group>(null);
  const bL = useRef<THREE.Group>(null);
  const bR = useRef<THREE.Group>(null);
  const ballPivotRef = useRef<THREE.Group>(null);
  const strikeTimeRef = useRef<number>(-999);
  const capsRef = useRef<THREE.Group[]>([]);
  const cap = useMemo(() => capGeometry(0.55), []);
  useEffect(() => () => cap.dispose(), [cap]);

  useEffect(() => {
    if (forkStrikeNonce === 0) return;
    strikeTimeRef.current = simTimeRef.current;
    if (audioEnabled) soundEngine.playTuningForkPing(forkFreqA, res.isResonant);
  }, [forkStrikeNonce, audioEnabled, forkFreqA, res.isResonant, simTimeRef]);

  const capFrom = FORK_A_X + BOX_L / 2;
  const capTo = FORK_B_X - BOX_L / 2;

  useFrame(() => {
    const elapsed = simTimeRef.current - strikeTimeRef.current;
    const active = elapsed >= 0 && elapsed < 4;
    const decayA = active ? Math.exp(-elapsed * 0.8) : 0;
    const s = Math.sin(elapsed * 70);
    const vibA = decayA * s * 0.03;
    if (aL.current) aL.current.rotation.z = vibA;
    if (aR.current) aR.current.rotation.z = -vibA;

    // Fork B builds up once the sound has crossed the gap, only if its natural frequency matches.
    const decayB = active && elapsed > 0.2 ? Math.exp(-(elapsed - 0.2) * 0.8) * res.sympatheticAmplitude : 0;
    const vibB = decayB * s * 0.03;
    if (bL.current) bL.current.rotation.z = vibB;
    if (bR.current) bR.current.rotation.z = -vibB;

    if (ballPivotRef.current) {
      const bounce = res.isResonant ? Math.abs(Math.sin(elapsed * 9)) * decayB * 0.45 : decayB * 0.05;
      ballPivotRef.current.rotation.z = bounce;
    }

    const lambda = 0.55;
    const front = (Math.max(0, elapsed) * 2.6) % lambda;
    for (let i = 0; i < 6; i++) {
      const g = capsRef.current[i];
      if (!g) continue;
      const r = 0.15 + front + i * lambda;
      const reach = Math.max(0, elapsed) * 2.6 + 0.15;
      g.visible = active && r < capTo - capFrom && r <= reach;
      g.scale.setScalar(r);
      const fade = decayA * (1 - r / (capTo - capFrom + 0.3));
      g.children.forEach((c, j) => {
        ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = j === 0 ? 0.06 * fade : 0.85 * fade;
      });
    }
  });

  return (
    <group>
      <ResonanceBox x={FORK_A_X} openTo={1} wood={wood} />
      <ResonanceBox x={FORK_B_X} openTo={-1} wood={wood} />

      <group position={[FORK_A_X, FORK_Y, 0]}>
        <TuningFork prongLen={FORK_PRONG} gap={FORK_GAP} stemLen={FORK_STEM} leftRef={aL} rightRef={aR} stamp={`${forkFreqA}`} />
      </group>
      <group position={[FORK_B_X, FORK_Y, 0]}>
        <TuningFork prongLen={FORK_PRONG} gap={FORK_GAP} stemLen={FORK_STEM} leftRef={bL} rightRef={bR} stamp={`${forkFreqB}`} />
      </group>

      {/* Rubber mallet resting in front of box A */}
      <group position={[FORK_A_X - 0.1, T + 0.1, 0.95]} rotation={[0, 0.3, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.03, 0.035, 1.0, 12]} />
          <meshStandardMaterial color="#b98b5a" roughness={0.6} />
        </mesh>
        <mesh position={[0.52, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.3, 24]} />
          <meshStandardMaterial color="#7c2d12" roughness={0.85} />
        </mesh>
      </group>

      {/* Sound radiated from box A's open end */}
      {Array.from({ length: 6 }).map((_, i) => (
        <WaveFront
          key={i}
          geometry={cap}
          halfAngle={0.55}
          color="#0284c7"
          position={[capFrom, T + BOX_H / 2, 0]}
          groupRef={(el) => {
            if (el) capsRef.current[i] = el;
          }}
        />
      ))}

      {/* Stand with a ping-pong ball hanging against fork B */}
      <RetortStand x={BALL_X + 1.0} z={-0.2} height={BALL_PIVOT_Y - T + 0.25} baseOffsetX={0.15} />
      <StandArm rodX={BALL_X + 1.0} rodZ={-0.2} y={BALL_PIVOT_Y} toX={BALL_X} toZ={0} />
      <group ref={ballPivotRef} position={[BALL_X, BALL_PIVOT_Y, 0]}>
        <mesh position={[0, -(BALL_PIVOT_Y - BALL_Y - BALL_R) / 2, 0]}>
          <cylinderGeometry args={[0.005, 0.005, BALL_PIVOT_Y - BALL_Y - BALL_R, 6]} />
          <meshStandardMaterial color="#f1f1f1" />
        </mesh>
        <mesh position={[0, -(BALL_PIVOT_Y - BALL_Y), 0]} castShadow>
          <sphereGeometry args={[BALL_R, 32, 24]} />
          <meshPhysicalMaterial color="#fb923c" roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.3} />
        </mesh>
      </group>

      <LabLabel position={[FORK_A_X, FORK_Y + FORK_PRONG + 0.35, 0]} text={`Garpu A (${forkFreqA} Hz)`} color="#0f172a" fontSize={0.24} />
      <LabLabel position={[FORK_B_X, FORK_Y + FORK_PRONG + 0.35, 0]} text={`Garpu B (${forkFreqB} Hz)`} color="#0f172a" fontSize={0.24} />
      <LabLabel
        position={[0, FORK_Y + FORK_PRONG + 0.95, 0]}
        text={res.isResonant ? 'Resonansi terjadi (fA = fB)' : 'Tidak resonansi (fA ≠ fB)'}
        color={res.isResonant ? '#047857' : '#be123c'}
        fontSize={0.28}
      />
    </group>
  );
};

/* ============================================================================
 * 3E. KOLOM UDARA: resonance tube with an adjustable reservoir (communicating vessels)
 * ============================================================================ */
const TUBE_R = 0.32;
const TUBE_H = 4.0; // 100 cm
const UNIT_PER_CM = TUBE_H / 100;
const TUBE_Y0 = T + 0.14;
const TUBE_TOP = TUBE_Y0 + TUBE_H;
const ROD1 = { x: -1.3, z: -0.35 };
const RES = { x: 2.4, z: 0.05, r: 0.38, h: 1.0 };
const ROD2 = { x: 3.15, z: -0.35 };

function useScaleStrip() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 2048;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = 'rgba(20,24,30,0.9)';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (let cm = 0; cm <= 100; cm++) {
        const y = Math.min(c.height - 2, (cm / 100) * c.height);
        const len = cm % 10 === 0 ? 56 : cm % 5 === 0 ? 38 : 22;
        ctx.fillRect(0, y - 1.5, len, 3);
        if (cm % 10 === 0 && cm > 0 && cm < 100) ctx.fillText(String(cm), 62, y);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

export const AirColumnScene: React.FC = () => {
  const { airColumnCm, columnFreqHz, audioEnabled, isPlaying, simTimeRef, showTools } = useVibra();
  const water = useMemo(() => getWaterRippleMaps([1, 1]), []);
  const scale = useScaleStrip();
  const colRes = useMemo(() => computeAirColumnResonance(columnFreqHz, airColumnCm), [columnFreqHz, airColumnCm]);

  const forkL = useRef<THREE.Group>(null);
  const forkR = useRef<THREE.Group>(null);
  const waveRef = useRef<THREE.Group>(null);
  const capsRef = useRef<THREE.Mesh[]>([]);
  const upCap = useMemo(() => new THREE.SphereGeometry(1, 32, 8, 0, Math.PI * 2, 0, 0.6), []);
  useEffect(() => () => upCap.dispose(), [upCap]);

  useEffect(() => {
    const vol = 0.15 + colRes.resonanceIntensity * 0.85;
    soundEngine.setContinuousTone(audioEnabled && isPlaying, columnFreqHz, vol);
    return () => soundEngine.setContinuousTone(false, 440, 0);
  }, [audioEnabled, isPlaying, columnFreqHz, colRes.resonanceIntensity]);

  const airH = airColumnCm * UNIT_PER_CM;
  const waterTop = TUBE_TOP - airH;
  const waterH = waterTop - TUBE_Y0;

  // The reservoir's water surface sits at the same height (communicating vessels).
  const resBottom = Math.max(T + 0.06, waterTop - RES.h * 0.5);
  const resWater = THREE.MathUtils.clamp(waterTop - resBottom, 0.04, RES.h - 0.05);

  const hose = useTube(
    [
      [TUBE_R + 0.14, T + 0.07, 0],
      [0.9, T + 0.05, 0.25],
      [RES.x - 0.5, T + 0.05, 0.35],
      [RES.x - 0.1, Math.max(T + 0.1, (T + resBottom) / 2 - 0.05), RES.z + 0.15],
      [RES.x, resBottom - 0.13, RES.z],
    ],
    0.05,
    [resBottom],
  );

  // Standing-wave displacement profile: node at the water, sin(k·d) upwards.
  const lambdaU = colRes.wavelengthCm * UNIT_PER_CM;
  const k = (2 * Math.PI) / lambdaU;
  const w = 0.24 * (0.3 + 0.7 * colRes.resonanceIntensity);
  const profile = useMemo(() => {
    const pts: [number, number, number][] = [];
    const env1: [number, number, number][] = [];
    const env2: [number, number, number][] = [];
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const d = (i / n) * airH;
      const p = Math.sin(k * d);
      pts.push([w * p, waterTop + d, 0]);
      env1.push([w * Math.abs(p), waterTop + d, 0]);
      env2.push([-w * Math.abs(p), waterTop + d, 0]);
    }
    return { pts, env1, env2 };
  }, [airH, k, w, waterTop]);

  useFrame(() => {
    const t = simTimeRef.current;
    const vib = Math.sin(t * 55) * 0.025;
    if (forkL.current) forkL.current.rotation.z = vib;
    if (forkR.current) forkR.current.rotation.z = -vib;
    if (waveRef.current) waveRef.current.scale.x = Math.cos(t * 7);
    const front = (t * 1.2) % 0.45;
    for (let i = 0; i < 4; i++) {
      const m = capsRef.current[i];
      if (!m) continue;
      const r = 0.3 + front + i * 0.45;
      m.scale.setScalar(r);
      m.visible = colRes.resonanceIntensity > 0.25;
      (m.material as THREE.MeshBasicMaterial).opacity = 0.18 * colRes.resonanceIntensity * (1 - r / 2.1);
    }
  });

  const forkY = TUBE_TOP + 0.32;
  const forkX = -0.95;

  return (
    <group>
      {/* Stand holding the tube and the fork */}
      <RetortStand x={ROD1.x} z={ROD1.z} height={forkY - T + 0.4} baseOffsetX={0.2} />
      {[TUBE_Y0 + 0.9, TUBE_Y0 + 3.0].map((y) => (
        <group key={y}>
          <StandArm rodX={ROD1.x} rodZ={ROD1.z} y={y} toX={-TUBE_R - 0.05} toZ={0} />
          <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[TUBE_R + 0.04, 0.03, 10, 40]} />
            <meshStandardMaterial color="#2b3038" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      ))}
      <StandArm rodX={ROD1.x} rodZ={ROD1.z} y={forkY} toX={forkX - FORK_GAP / 2 - 0.4} toZ={0} />

      {/* Base foot with the hose nozzle */}
      <mesh position={[0, T + 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[TUBE_R + 0.16, TUBE_R + 0.2, 0.14, 40]} />
        <meshStandardMaterial color="#22262c" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[TUBE_R + 0.12, T + 0.07, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 0.16, 12]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.3} />
      </mesh>

      {/* Water in the tube */}
      <mesh position={[0, TUBE_Y0 + waterH / 2, 0]}>
        <cylinderGeometry args={[TUBE_R - 0.02, TUBE_R - 0.02, waterH, 40]} />
        <meshPhysicalMaterial
          color="#5aaedc"
          transmission={0.5}
          transparent
          opacity={0.7}
          roughness={0.1}
          ior={1.33}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, waterTop, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[TUBE_R - 0.02, 40]} />
        <meshPhysicalMaterial
          color="#8fd0f2"
          roughness={0.05}
          metalness={0.1}
          normalMap={water.normalMap}
          normalScale={new THREE.Vector2(0.4, 0.4)}
          transparent
          opacity={0.85}
        />
      </mesh>

      {/* Standing wave in the air column */}
      <group ref={waveRef}>
        <Line points={profile.pts} color={colRes.activeHarmonic ? '#059669' : '#0284c7'} lineWidth={2.4} />
      </group>
      <Line points={profile.env1} color="#64748b" lineWidth={1} dashed dashSize={0.06} gapSize={0.05} />
      <Line points={profile.env2} color="#64748b" lineWidth={1} dashed dashSize={0.06} gapSize={0.05} />

      {/* Glass tube with a printed cm scale (0 at the mouth) */}
      <mesh position={[0, TUBE_Y0 + TUBE_H / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[TUBE_R, TUBE_R, TUBE_H, 48, 1, true]} />
        <meshPhysicalMaterial {...glass} />
      </mesh>
      <mesh position={[0, TUBE_TOP, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
        <torusGeometry args={[TUBE_R, 0.02, 8, 48]} />
        <meshPhysicalMaterial {...glass} opacity={0.5} />
      </mesh>
      <mesh position={[0, TUBE_Y0 + TUBE_H / 2, 0]} renderOrder={3}>
        <cylinderGeometry args={[TUBE_R + 0.003, TUBE_R + 0.003, TUBE_H, 16, 1, true, 0.15, 0.55]} />
        <meshBasicMaterial map={scale} transparent depthWrite={false} />
      </mesh>

      {/* Fork held horizontally over the mouth, prongs one above the other */}
      <group position={[forkX, forkY, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <TuningFork prongLen={1.0} gap={FORK_GAP} stemLen={0.4} prongR={0.04} leftRef={forkL} rightRef={forkR} stamp={`${columnFreqHz}`} />
      </group>

      {/* Sound leaving the mouth, loud only at resonance */}
      {Array.from({ length: 4 }).map((_, i) => (
        <mesh
          key={i}
          geometry={upCap}
          position={[0, TUBE_TOP, 0]}
          ref={(el) => {
            if (el) capsRef.current[i] = el;
          }}
        >
          <meshBasicMaterial color="#10b981" transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Reservoir on its own stand; raise/lower it to set the water level */}
      <RetortStand x={ROD2.x} z={ROD2.z} height={TUBE_TOP - T - 0.4} baseOffsetX={-0.1} />
      <StandArm rodX={ROD2.x} rodZ={ROD2.z} y={resBottom + RES.h * 0.6} toX={RES.x + RES.r + 0.04} toZ={RES.z} />
      <mesh position={[RES.x, resBottom + RES.h * 0.6, RES.z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RES.r + 0.04, 0.03, 10, 40]} />
        <meshStandardMaterial color="#2b3038" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[RES.x, resBottom + resWater / 2, RES.z]}>
        <cylinderGeometry args={[RES.r - 0.02, RES.r - 0.02, resWater, 40]} />
        <meshPhysicalMaterial color="#5aaedc" transmission={0.5} transparent opacity={0.7} roughness={0.1} depthWrite={false} />
      </mesh>
      <mesh position={[RES.x, resBottom + RES.h / 2, RES.z]} renderOrder={2}>
        <cylinderGeometry args={[RES.r, RES.r, RES.h, 48, 1, true]} />
        <meshPhysicalMaterial {...glass} />
      </mesh>
      <mesh position={[RES.x, resBottom, RES.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[RES.r, 40]} />
        <meshPhysicalMaterial {...glass} />
      </mesh>
      <mesh position={[RES.x, resBottom - 0.07, RES.z]}>
        <cylinderGeometry args={[0.05, 0.06, 0.14, 12]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.3} />
      </mesh>
      <mesh geometry={hose} castShadow>
        <meshStandardMaterial color="#b45309" roughness={0.6} />
      </mesh>

      {/* L dimension line */}
      <Line
        points={[
          [0.62, waterTop, 0],
          [0.62, TUBE_TOP, 0],
        ]}
        color="#0369a1"
        lineWidth={1.6}
      />
      {[waterTop, TUBE_TOP].map((y) => (
        <Line
          key={y}
          points={[
            [0.5, y, 0],
            [0.74, y, 0],
          ]}
          color="#0369a1"
          lineWidth={1.6}
        />
      ))}
      <LabLabel position={[1.25, (waterTop + TUBE_TOP) / 2, 0]} text={`L = ${fmt(airColumnCm, 1)} cm`} color="#0369a1" fontSize={0.24} />

      {showTools && (
        <>
          <LabLabel position={[-0.75, waterTop, 0.4]} text="Simpul (permukaan air)" color="#475569" fontSize={0.17} />
          {colRes.activeHarmonic && (
            <LabLabel position={[0.95, TUBE_TOP + 0.12, 0]} text="Perut (mulut tabung)" color="#047857" fontSize={0.17} />
          )}
        </>
      )}

      <LabLabel
        position={[0.3, forkY + 0.85, 0]}
        text={
          colRes.activeHarmonic
            ? `Resonansi ke-${colRes.activeHarmonic}: bunyi mengeras!`
            : `Cari L1 = λ/4 = ${fmt(colRes.harmonicsCm[0], 1)} cm`
        }
        color={colRes.activeHarmonic ? '#047857' : '#475569'}
        fontSize={0.26}
      />
    </group>
  );
};
