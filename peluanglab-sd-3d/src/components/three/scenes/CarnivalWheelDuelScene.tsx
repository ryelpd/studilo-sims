import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DUEL_PRESETS, THEME_PACKS } from '../../../data/peluangData';
import { wheelLandingDelta } from '../../../engine/wheelGeometry';
import { usePeluang } from '../../../store/PeluangContext';
import { useStickerImages } from '../pbr/stickers';
import type { LegendItem } from '../pbr/printed';
import { GachaMachine } from '../props/GachaMachine';
import { TentCard } from '../props/Paper';
import { PrizeWheel, type WheelSector } from '../props/PrizeWheel';

/** "Emas" is the winning prize in the duels, "Abu" everything else. */
export const GOLD = '#e8b120';
export const ASH = '#78818d';

const DUEL_LEGEND: LegendItem[] = [
  { label: 'Emas', color: GOLD, pattern: 'star' },
  { label: 'Abu', color: ASH, pattern: 'circle' },
];

function duelSectors(target: number, other: number): WheelSector[] {
  return [
    ...Array.from({ length: target }, () => ({ color: GOLD, pattern: 'star' as const })),
    ...Array.from({ length: other }, () => ({ color: ASH, pattern: 'circle' as const })),
  ];
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Fraction written the way the worksheet does, e.g. "2/4 = 1/2". */
function fractionText(target: number, total: number) {
  const g = gcd(target, total) || 1;
  return g > 1 ? `${target}/${total} = ${target / g}/${total / g}` : `${target}/${total}`;
}

/**
 * Angle a duel wheel eases to: after every round it lands on a random sector of
 * the colour that stand drew (gold sectors come first, then ash).
 */
function useDuelAngle(round: number, drewGold: boolean | undefined, gold: number, ash: number) {
  const [state, setState] = useState({ sig: '', value: 0 });
  const sig = `${gold}:${ash}`;
  const seen = useRef(round);
  useEffect(() => {
    if (round === seen.current) return;
    seen.current = round;
    const n = gold + ash;
    if (n <= 0 || drewGold === undefined) return;
    const wantGold = drewGold ? gold > 0 : ash === 0;
    const sector = wantGold ? Math.floor(Math.random() * gold) : gold + Math.floor(Math.random() * ash);
    setState((prev) => {
      const base = prev.sig === sig ? prev.value : 0;
      const delta = wheelLandingDelta(base, sector, n, (Math.random() - 0.5) * 0.5, 3 + Math.floor(Math.random() * 2));
      return { sig, value: base + delta };
    });
  }, [round, drewGold, gold, ash, sig]);
  return state.sig === sig ? state.value : 0;
}

/**
 * Module 2: 2A — one printed prize wheel the pupil paints sector by sector and
 * spins by clicking it; 2B — two stands (wheels or capsule machines, depending on
 * the preset) whose gold share can be compared. Clicking either stand plays one round.
 */
export const CarnivalWheelDuelScene: React.FC<{ forceSpinner?: boolean }> = ({ forceSpinner = false }) => {
  const {
    wheelSubLab,
    wheelSectors,
    wheelRotationRad,
    spinWheelOnce,
    themePackId,
    duelPresetId,
    duelTargetA,
    duelOtherA,
    duelTargetB,
    duelOtherB,
    duelLast,
    duelRound,
    runDuelBatch,
  } = usePeluang();
  const theme = THEME_PACKS[themePackId].items;
  const images = useStickerImages(theme.slice(0, 4).map((t) => t.stickerPath));

  const spinnerSectors = useMemo<WheelSector[]>(
    () => wheelSectors.map((ci) => ({ color: theme[ci].color, pattern: theme[ci].pattern, image: images[ci] })),
    [wheelSectors, theme, images],
  );
  const sectorsA = useMemo(() => duelSectors(duelTargetA, duelOtherA), [duelTargetA, duelOtherA]);
  const sectorsB = useMemo(() => duelSectors(duelTargetB, duelOtherB), [duelTargetB, duelOtherB]);
  const capsulesA = useMemo(() => sectorsA.map((s) => s.color), [sectorsA]);
  const capsulesB = useMemo(() => sectorsB.map((s) => s.color), [sectorsB]);
  const angleA = useDuelAngle(duelRound, duelLast?.a, duelTargetA, duelOtherA);
  const angleB = useDuelAngle(duelRound, duelLast?.b, duelTargetB, duelOtherB);

  if (forceSpinner || wheelSubLab === 'spinner') {
    return <PrizeWheel sectors={spinnerSectors} target={wheelRotationRad} onSpin={spinWheelOnce} hint={wheelRotationRad === 0} />;
  }

  const preset = DUEL_PRESETS.find((d) => d.id === duelPresetId) ?? DUEL_PRESETS[0];
  const totalA = duelTargetA + duelOtherA;
  const totalB = duelTargetB + duelOtherB;
  const cardA = { title: 'STAN A', big: fractionText(duelTargetA, totalA), sub: `${duelTargetA} emas dari ${totalA}`, accent: '#b3201f' };
  const cardB = { title: 'STAN B', big: fractionText(duelTargetB, totalB), sub: `${duelTargetB} emas dari ${totalB}`, accent: '#2b5aa8' };
  const playRound = () => runDuelBatch(1);
  const hint = duelRound === 0;

  if (preset.mode === 'gacha') {
    return (
      <group>
        <GachaMachine
          capsules={capsulesA}
          legend={DUEL_LEGEND}
          dispensed={duelLast ? (duelLast.a ? GOLD : ASH) : null}
          trigger={duelRound}
          position={[-2.9, 0, 0]}
          scale={0.82}
          title="STAN A"
          housing="#b3201f"
          onPull={playRound}
          hint={hint}
        />
        <GachaMachine
          capsules={capsulesB}
          legend={DUEL_LEGEND}
          dispensed={duelLast ? (duelLast.b ? GOLD : ASH) : null}
          trigger={duelRound}
          position={[2.9, 0, 0]}
          scale={0.82}
          title="STAN B"
          housing="#2b5aa8"
          onPull={playRound}
          hint={hint}
        />
        <TentCard spec={cardA} position={[-2.9, 0, 2.55]} yaw={0.1} />
        <TentCard spec={cardB} position={[2.9, 0, 2.55]} yaw={-0.1} />
      </group>
    );
  }

  return (
    <group>
      <PrizeWheel
        key={`a${duelTargetA}:${duelOtherA}`}
        sectors={sectorsA}
        target={angleA}
        position={[-3.2, 0, 0]}
        scale={0.8}
        rim="#b3201f"
        numbers={false}
        onSpin={playRound}
        hint={hint}
      />
      <PrizeWheel
        key={`b${duelTargetB}:${duelOtherB}`}
        sectors={sectorsB}
        target={angleB}
        position={[3.2, 0, 0]}
        scale={0.8}
        rim="#2b5aa8"
        numbers={false}
        onSpin={playRound}
        hint={hint}
      />
      <TentCard spec={cardA} position={[-3.2, 0, 1.9]} yaw={0.1} />
      <TentCard spec={cardB} position={[3.2, 0, 1.9]} yaw={-0.1} />
    </group>
  );
};
