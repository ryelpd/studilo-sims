import React from 'react';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { divIntByRational, divRationalByInt, formatMixed, formatRational } from '../../../engine/rationalEngine';
import { usePecah } from '../../../store/PecahContext';
import { cached } from '../pbr/canvas';
import { useMetals } from '../pbr/materials';
import { Boing } from '../props/Boing';
import { useCakeMaterials } from '../props/Cake';
import { MeasuringCup } from '../props/Cups';
import { LabelPlate } from '../props/LabelPlate';
import { PegDoll } from '../props/PegDoll';
import { PlayMat } from '../props/PlayMat';
import { ToyTray } from '../props/Tiles';

export const MAT_DIVIDE = '#c9b8f0';
const BERRY = '#d81b60';
const AMBER = '#ffab00';
const KIDS = [
  { color: '#ef4444', hair: '#3a2a1e' },
  { color: '#3b82f6', hair: '#8a5a22' },
  { color: '#22c55e', hair: '#1f1f1f' },
  { color: '#a855f7', hair: '#c98a2b' },
];

const SPONGE_H = 0.13;
const ICING_H = 0.075;

function getBlock(w: number, h: number, d: number) {
  return cached(`geo:sheet-block:${w.toFixed(3)}:${h}:${d.toFixed(3)}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(0.05, w * 0.3, d * 0.3, h * 0.45));
    g.translate(0, h / 2, 0);
    return g;
  });
}

/** One block of the sheet cake: sponge with icing on top. */
const SheetBlock: React.FC<{ x: number; z: number; w: number; d: number; kind: 'berry' | 'amber' | 'vanilla'; delay: number }> = ({ x, z, w, d, kind, delay }) => {
  const berry = useCakeMaterials(BERRY);
  const amber = useCakeMaterials(AMBER);
  const icing = kind === 'berry' ? berry.picked : kind === 'amber' ? amber.picked : berry.vanilla;
  return (
    <Boing position={[x, 0, z]} delay={delay}>
      <mesh geometry={getBlock(w, SPONGE_H, d)} material={berry.spongeMat} castShadow receiveShadow />
      <mesh geometry={getBlock(w + 0.012, ICING_H, d + 0.012)} position={[0, SPONGE_H - 0.004, 0]} material={icing} castShadow receiveShadow />
    </Boing>
  );
};

export const DivideScene: React.FC = () => {
  const { divideSubLab, divFrac, divWhole, divCrossSliced, pouredCups, showLabels } = usePecah();
  const metals = useMetals();

  if (divideSubLab === 'partitive') {
    // 3A: (a/b) ÷ n — cross-slicing a sheet cake into b columns and n rows, one row per child
    const cols = divFrac.den;
    const filledCols = Math.min(cols, divFrac.num);
    const rows = divCrossSliced ? divWhole : 1;
    const panW = 3.4;
    const panD = 2.2;
    const cellW = panW / cols;
    const cellD = panD / rows;
    const res = divRationalByInt(divFrac, divWhole);
    const dollX = -(panW / 2 + 1.25);

    return (
      <PlayMat width={9} depth={5.6} color={MAT_DIVIDE}>
        <group position={[0.5, 0, -0.2]}>
          <ToyTray width={panW + 0.6} depth={panD + 0.6} frameColor="#ffd3e4" floorColor="#fff4e0">
            {Array.from({ length: rows }, (_, r) =>
              Array.from({ length: cols }, (_, c) => {
                const isFilled = c < filledCols;
                const kind = !isFilled ? 'vanilla' : divCrossSliced && r === 0 ? 'amber' : 'berry';
                return (
                  <SheetBlock
                    key={`${rows}-${cols}-${r}-${c}`}
                    x={-panW / 2 + (c + 0.5) * cellW}
                    z={-panD / 2 + (r + 0.5) * cellD}
                    w={Math.max(0.08, cellW - 0.05)}
                    d={Math.max(0.08, cellD - 0.05)}
                    kind={kind}
                    delay={(r * cols + c) * 0.03}
                  />
                );
              }),
            )}
            {/* cake slicers standing through the cake between the rows */}
            {divCrossSliced &&
              Array.from({ length: rows - 1 }, (_, r) => (
                <mesh key={`blade-${r}`} position={[0, 0.17, -panD / 2 + ((r + 1) / rows) * panD]} material={metals.steel} castShadow>
                  <boxGeometry args={[panW + 0.34, 0.3, 0.028]} />
                </mesh>
              ))}
          </ToyTray>

          {/* the children waiting for their share */}
          {Array.from({ length: divWhole }, (_, k) => {
            const z = divCrossSliced ? -panD / 2 + (k + 0.5) * cellD : -panD / 2 + ((k + 0.5) / divWhole) * panD;
            const kid = KIDS[k % KIDS.length];
            return (
              <PegDoll
                key={k}
                position={[dollX, 0, z]}
                color={kid.color}
                hair={kid.hair}
                scale={1.55}
                highlight={divCrossSliced && k === 0}
                delay={k * 0.08}
              />
            );
          })}

          {showLabels && (
            <LabelPlate
              text={divCrossSliced ? `1 anak dapat ${formatRational(res.raw)} = ${formatRational(res.simplified)} loyang` : `Kue awal: ${formatRational(divFrac)} loyang`}
              sub={divCrossSliced ? undefined : `dibagi rata ke ${divWhole} anak`}
              accent={BERRY}
              position={[0, 0, panD / 2 + 0.85]}
              height={0.4}
            />
          )}
        </group>
      </PlayMat>
    );
  }

  // 3B: n ÷ (a/b) — pouring from the n-litre pitcher into a/b-litre cups
  const exactTotalCups = (divWhole * divFrac.den) / Math.max(1, divFrac.num);
  const res = divIntByRational(divWhole, divFrac);
  const cupCapacityRatio = divFrac.num / divFrac.den;
  const maxCupSlots = Math.ceil(exactTotalCups);
  const pouredRatio = Math.min(divWhole, pouredCups * cupCapacityRatio);
  const pitcherRemainingRatio = Math.max(0, (divWhole - pouredRatio) / divWhole);

  const cols = Math.min(8, maxCupSlots);
  const rows = Math.ceil(maxCupSlots / cols);
  const gapX = 0.95;
  const gapZ = 1.15;
  const gridW = cols * gapX;
  const totalW = 2.6 + gridW;
  const pitcherX = -totalW / 2 + 1.0;
  const gridX = totalW / 2 - gridW / 2;

  return (
    <PlayMat width={totalW + 2.6} depth={Math.max(4.6, rows * gapZ + 3.0)} color={MAT_DIVIDE}>
      <MeasuringCup
        position={[pitcherX, 0, -0.2]}
        fillRatio={pitcherRemainingRatio}
        color="#ffab00"
        radius={0.72}
        height={1.95}
        ticks={divWhole}
        scaleMode="liter"
        label={`Teko ${divWhole} L`}
        showLabel={showLabels}
      />
      {Array.from({ length: maxCupSlots }, (_, i) => {
        let cupFill = 0;
        if (i < pouredCups) {
          cupFill = i === maxCupSlots - 1 && exactTotalCups % 1 !== 0 ? (exactTotalCups % 1) * cupCapacityRatio : cupCapacityRatio;
        }
        const col = i % cols;
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? maxCupSlots - cols * (rows - 1) : cols;
        return (
          <MeasuringCup
            key={`${maxCupSlots}-${i}`}
            position={[gridX + (col - (inRow - 1) / 2) * gapX, 0, (row - (rows - 1) / 2) * gapZ - 0.2]}
            fillRatio={cupFill}
            color="#ff8a1f"
            radius={0.34}
            height={1.0}
            ticks={divFrac.den}
            straw={i < pouredCups}
            delay={i * 0.03}
          />
        );
      })}
      {showLabels && (
        <LabelPlate
          text={`${divWhole} ÷ ${formatRational(divFrac)} = ${formatMixed(res.simplified)} gelas`}
          sub={`${pouredCups} gelas sudah dituang • sisa ${(divWhole - pouredRatio).toFixed(2).replace('.', ',')} L`}
          accent="#e5a100"
          position={[0, 0, Math.max(2.1, (rows * gapZ) / 2 + 1.4)]}
          height={0.4}
        />
      )}
    </PlayMat>
  );
};
