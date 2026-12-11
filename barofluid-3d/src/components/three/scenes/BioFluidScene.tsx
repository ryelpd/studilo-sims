import React, { useMemo, useRef } from 'react';
import { ScaledFrame } from '../scaledFrame';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { BrassMaterial } from '../labGlassware';
import { getBaro, setBaro, useBaro } from '../../../store/baroStore';
import { bloodPressure, fmt } from '../../../physics/fluidEngine';
import { V3, cuffLive, useBeat } from './bioFluidKit';
import { ART_L, ArterySegment, DisplayPlinth, HeartModel, SupportRod, plaqueBump } from './bioFluidHeart';
import { Tensimeter } from './bioFluidTensimeter';
import { XylemLab } from './bioFluidXylem';

/* ============================================================================
 * Modul 5 — Bio-fluida
 *   5A darah: cutaway heart + magnified artery (plaque, red cells, Pascal arrows)
 *             and a sphygmomanometer on an upper-arm model (Korotkoff phases)
 *   5B xilem: potted plant, sun lamp, hygrometer and a magnified xylem model
 * ========================================================================== */

const T = TABLE_TOP_Y;

/** Owns the cuff deflation (~3 mmHg/s) and smooths the live cuff pressure for the needle. */
const CuffDriver: React.FC = () => {
  const acc = useRef(0);
  const lastWritten = useRef<number | null>(null);
  useFrame((_, delta) => {
    const s = getBaro();
    const d = Math.min(delta, 0.1);
    if (s.cuffDeflating) {
      // Someone moved the slider during deflation: adopt their value
      if (lastWritten.current !== null && Math.abs(s.cuffMmHg - lastWritten.current) > 0.5) cuffLive.value = s.cuffMmHg;
      cuffLive.value = Math.max(0, cuffLive.value - 3 * d);
      acc.current += d;
      if (cuffLive.value <= 0) {
        lastWritten.current = 0;
        acc.current = 0;
        setBaro({ cuffMmHg: 0, cuffDeflating: false });
      } else if (acc.current >= 0.2) {
        acc.current = 0;
        const v = Math.round(cuffLive.value * 10) / 10;
        lastWritten.current = v;
        setBaro({ cuffMmHg: v });
      }
    } else {
      lastWritten.current = null;
      cuffLive.value += (s.cuffMmHg - cuffLive.value) * Math.min(1, d * 6);
      if (Math.abs(s.cuffMmHg - cuffLive.value) < 0.01) cuffLive.value = s.cuffMmHg;
    }
  });
  return null;
};

/* Heart placement (world) */
const HEART_POS: V3 = [-5.0, T + 2.52, -0.3];
const HEART_ROT: V3 = [-0.08, -0.06, 0];
const HEART_S = 1.05;
/* Artery segment placement (axis along +x) */
const ART_X0 = -3.35;
const ART_Y = T + 1.02;
const ART_Z = 0.35;

const DarahLab: React.FC = () => {
  const plaquePct = useBaro((s) => s.plaquePct);
  const heartRate = useBaro((s) => s.heartRate);
  const showVectors = useBaro((s) => s.showVectors);
  const bp = useMemo(() => bloodPressure(plaquePct, heartRate), [plaquePct, heartRate]);
  const beat = useBeat(heartRate);

  const heartToWorld = useMemo(() => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...HEART_POS),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...HEART_ROT)),
      new THREE.Vector3(HEART_S, HEART_S, HEART_S),
    );
    return (p: V3) => new THREE.Vector3(...p).applyMatrix4(m);
  }, []);

  const guide = useMemo(() => {
    const a = heartToWorld([0.86, -1.05, -0.86]);
    const b = new THREE.Vector3(ART_X0 - 0.05, ART_Y + 0.3, ART_Z - 0.2);
    return Array.from({ length: 16 }, (_, i) => a.clone().lerp(b, i / 15).toArray() as V3);
  }, [heartToWorld]);

  const rodTop = useMemo(() => heartToWorld([0.05, -0.45, -0.72]).toArray() as V3, [heartToWorld]);
  const saddles = [0.55, ART_L - 0.45];
  const plaqueX = ART_X0 + ART_L * 0.55;
  const narrowed = bp.lumenFraction < 0.995;

  return (
    <group>
      <DisplayPlinth width={7.5} depth={3.0} position={[-2.6, T, -0.05]} />
      {/* Brass name plate on the front edge */}
      <group position={[-4.6, T + 0.19, 1.43]} rotation={[-0.55, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.3, 0.2, 0.02]} />
          <BrassMaterial />
        </mesh>
        <Text position={[0, 0, 0.012]} fontSize={0.085} color="#3b2a10" anchorX="center" anchorY="middle">
          MODEL JANTUNG DAN ARTERI
        </Text>
      </group>

      {/* Heart on its stand */}
      <SupportRod from={[rodTop[0], T + 0.22, rodTop[2]]} to={rodTop} />
      <group position={HEART_POS} rotation={HEART_ROT} scale={HEART_S}>
        <HeartModel beat={beat} />
      </group>

      {/* Dotted callout: aorta -> magnified artery segment */}
      {guide.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.018, 8, 6]} />
          <meshStandardMaterial color="#d97706" roughness={0.5} />
        </mesh>
      ))}

      {/* Magnified artery segment on two cradles */}
      <group position={[ART_X0, ART_Y, ART_Z]}>
        <ArterySegment beat={beat} lumenFraction={bp.lumenFraction} speedRatio={bp.speedRatio} showVectors={showVectors} />
        {saddles.map((u) => (
          <group key={u} position={[u, 0, 0]}>
            <mesh rotation={[0, Math.PI / 2, Math.PI]} castShadow>
              <torusGeometry args={[0.52, 0.03, 12, 40, Math.PI]} />
              <meshPhysicalMaterial color="#dfe6ec" roughness={0.12} clearcoat={1} transparent opacity={0.85} />
            </mesh>
            <mesh position={[0, -(0.52 + (ART_Y - T - 0.22 - 0.52) / 2), 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.05, ART_Y - T - 0.22 - 0.52, 14]} />
              <meshPhysicalMaterial color="#dfe6ec" roughness={0.12} clearcoat={1} />
            </mesh>
          </group>
        ))}
      </group>

      <Tensimeter beat={beat} systolic={bp.systolic} diastolic={bp.diastolic} />

      {/* Labels */}
      <LabLabel position={[HEART_POS[0], T + 4.68, HEART_POS[2]]} text="Jantung (potongan 4 ruang)" fontSize={0.18} color="#7f1d1d" />
      <LabLabel position={[HEART_POS[0], T + 4.43, HEART_POS[2]]} text={`Denyut ${fmt(heartRate)} kali/menit`} fontSize={0.13} color="#334155" />
      <LabLabel position={[-1.25, T + 2.65, ART_Z]} text={`Sistolik ${fmt(bp.systolic)} mmHg | Diastolik ${fmt(bp.diastolic)} mmHg`} fontSize={0.19} color="#7f1d1d" />
      <LabLabel
        position={[-1.25, T + 2.38, ART_Z]}
        text={`Kategori: ${bp.category} | Rata-rata ${fmt(bp.map)} mmHg`}
        fontSize={0.14}
        color={bp.category === 'Normal' ? '#15803d' : bp.category === 'Hipertensi' ? '#b91c1c' : '#b45309'}
      />
      <LabLabel
        position={[-1.25, T + 2.13, ART_Z]}
        text={narrowed ? `Lumen ${fmt(bp.lumenFraction * 100)} % | darah ${fmt(bp.speedRatio, 1)}x lebih cepat di penyempitan` : 'Lumen terbuka penuh (100 %)'}
        fontSize={0.13}
        color="#334155"
      />
      <LabLabel position={[-1.25, T + 1.86, ART_Z]} text="Arteri (potongan diperbesar)" fontSize={0.15} color="#0f172a" />
      {narrowed && plaqueBump(ART_L * 0.55) > 0 && (
        <LabLabel position={[plaqueX, ART_Y - 0.15, ART_Z - 0.75]} text="Plak (lemak/kolesterol)" fontSize={0.12} color="#92400e" />
      )}
      <LabLabel position={[ART_X0 + 1.2, T + 0.42, 1.42]} text="Dinding: intima | media | adventisia" fontSize={0.11} color="#475569" />
      {showVectors && (
        <LabLabel position={[ART_X0 + 2.6, T + 0.42, 1.42]} text="Panah: tekanan ke segala arah (Pascal)" fontSize={0.11} color="#b45309" />
      )}
    </group>
  );
};

export const BioFluidScene: React.FC = () => {
  const bioSub = useBaro((s) => s.bioSub);
  return (
    <group>
      <CuffDriver />
      {bioSub === 'darah' ? (
        <ScaledFrame scale={1.2} pivotX={3}>
          <DarahLab />
        </ScaledFrame>
      ) : (
        <XylemLab />
      )}
    </group>
  );
};
