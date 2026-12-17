import React, { useMemo } from 'react';
import * as THREE from 'three';
import { evaluateCafeMix } from '../../../engine/ratioEngine';
import { useRatio } from '../../../store/RatioContext';
import { GraduatedBeaker, SyrupBottle, WaterPitcher } from '../props/Glassware';
import { TentCard } from '../props/Paper';

const REF_SYRUP = 2;
const REF_WATER = 3;

const IDEAL = new THREE.Color('#e8345a');
const WATERY = new THREE.Color('#fbd3dc');
const DARK = new THREE.Color('#7a0f2e');

/** Pale pink (watery) → strawberry pink at the 2 : 3 recipe (40 % syrup) → dark crimson (too sweet). */
function drinkColor(syrup: number, water: number) {
  const ratio = syrup / Math.max(1, syrup + water);
  const c = new THREE.Color();
  if (Math.abs(ratio - 0.4) < 0.01) c.copy(IDEAL);
  else if (ratio < 0.4) c.copy(WATERY).lerp(IDEAL, ratio / 0.4);
  else c.copy(IDEAL).lerp(DARK, Math.min(1, (ratio - 0.4) / 0.45));
  return `#${c.getHexString()}`;
}

const STATUS_ACCENT = {
  equivalent: '#2f7a4f',
  too_sweet: '#be123c',
  too_watery: '#3f6aae',
} as const;

export const BeakerCafeScene: React.FC = () => {
  const { syrupCount, waterCount } = useRatio();
  const status = evaluateCafeMix(syrupCount, waterCount, REF_SYRUP, REF_WATER).status;
  const refColor = useMemo(() => drinkColor(REF_SYRUP, REF_WATER), []);
  const mixColor = useMemo(() => drinkColor(syrupCount, waterCount), [syrupCount, waterCount]);

  return (
    <group>
      {/* Reference recipe: 2 takar sirup + 3 takar air */}
      <GraduatedBeaker position={[-2.6, 0, 0]} takar={REF_SYRUP + REF_WATER} color={refColor} />
      <TentCard position={[-2.6, 0, 1.72]} spec={{ title: 'PATOKAN', big: `${REF_SYRUP} : ${REF_WATER}`, sub: 'sirup : air', accent: '#26477d' }} />

      <SyrupBottle position={[-4.65, 0, -1.25]} />
      <WaterPitcher position={[4.75, 0, -1.15]} />

      {/* Student's mix */}
      <GraduatedBeaker position={[2.4, 0, 0]} takar={syrupCount + waterCount} color={mixColor} />
      <TentCard
        position={[2.4, 0, 1.72]}
        spec={{ title: 'PERCOBAANMU', big: `${syrupCount} : ${waterCount}`, sub: 'sirup : air', accent: STATUS_ACCENT[status] }}
      />
    </group>
  );
};
