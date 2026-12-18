import React from 'react';
import { convertToTenths, formatTenthsId } from '../../../engine/rationalEngine';
import { usePecah } from '../../../store/PecahContext';
import { MeasuringCup } from '../props/Cups';
import { LabelPlate } from '../props/LabelPlate';
import { BENCH_H, Flag, RulerBench, Tower, xForTenths } from '../props/NumberLine';
import { PegDoll } from '../props/PegDoll';
import { PlayMat } from '../props/PlayMat';
import { FractionBar } from '../props/Tiles';

export const MAT_DECIMAL = '#f6d776';
const BLUE = '#2f6df6';
const TEAL = '#0fb5a6';
const HAIR = ['#3a2a1e', '#8a5a22', '#1f1f1f', '#c98a2b'];

/** One emoji per thing the pupils can measure. */
const EMBLEM: Record<string, string> = {
  lj_1: '👦',
  lj_2: '👧',
  lj_3: '🧒',
  lj_4: '👩',
  tb_1: '🍈',
  tb_2: '🥭',
  tb_3: '🍉',
  tb_4: '🍊',
  vb_1: '🍼',
  vb_2: '🧃',
  vb_3: '🥤',
  vb_4: '🧴',
  bb_1: '⭐',
  bb_2: '🌈',
  bb_3: '🍀',
  bb_4: '🎈',
};

export const DecimalScene: React.FC = () => {
  const { decimalSubLab, decWhole, decFrac, convertedToTenths, decimalItems, decimalSortOrder, compareIds, showLabels } = usePecah();

  if (decimalSubLab === 'converter') {
    const conv = convertToTenths(decWhole, decFrac);
    const cols = convertedToTenths ? 10 : decFrac.den;
    const filledCols = convertedToTenths ? conv.persepuluhan : Math.round((decFrac.num / decFrac.den) * cols);
    const trays = decWhole + 1;
    const gapZ = 1.25;
    const zOf = (k: number) => (k - (trays - 1) / 2) * gapZ;

    return (
      <PlayMat width={9.4} depth={Math.max(4.4, trays * gapZ + 1.8)} color={MAT_DECIMAL}>
        <group position={[-0.9, 0, 0]}>
          {Array.from({ length: decWhole }, (_, w) => (
            <FractionBar
              key={`w-${w}`}
              position={[0, 0, zOf(w)]}
              num={1}
              den={1}
              slicerDen={1}
              length={3.2}
              color={BLUE}
              trayColor="#a9cdfb"
              label="1 utuh"
              showLabel={showLabels}
              showCuts={false}
              tileText={() => ({ top: '1' })}
            />
          ))}
          <FractionBar
            position={[0, 0, zOf(decWhole)]}
            num={filledCols}
            den={cols}
            slicerDen={cols}
            length={3.2}
            color={TEAL}
            trayColor="#a6e6dc"
            label={convertedToTenths ? `${conv.persepuluhan}/10 = 0,${conv.persepuluhan}` : `${decFrac.num}/${decFrac.den}`}
            showLabel={showLabels}
            showCuts={false}
            tileText={(n) => (convertedToTenths ? { top: '0,1' } : { top: '1', bottom: String(n) })}
          />
        </group>
        <MeasuringCup
          position={[2.95, 0, -0.1]}
          fillRatio={conv.persepuluhan / 10 || (decWhole > 0 ? 1 : 0)}
          color={TEAL}
          ticks={10}
          label={convertedToTenths ? `Desimal: ${conv.decimalId}` : `${decWhole > 0 ? `${decWhole} ` : ''}${decFrac.num}/${decFrac.den}`}
          showLabel={showLabels}
          straw
        />
      </PlayMat>
    );
  }

  // 4B: number line of tenths (0,0 … 3,0) with the things being measured
  const sortedItems =
    decimalSortOrder === 'none'
      ? decimalItems
      : [...decimalItems].sort((a, b) => (decimalSortOrder === 'asc' ? a.valueTenths - b.valueTenths : b.valueTenths - a.valueTenths));

  // flags alternate between two heights so close-together neighbours don't hide each other
  const order = [...decimalItems].sort((a, b) => a.valueTenths - b.valueTenths).map((it) => it.id);

  return (
    <PlayMat width={9.8} depth={decimalSortOrder !== 'none' ? 7.2 : 5.4} color={MAT_DECIMAL} position={[0, 0, decimalSortOrder !== 'none' ? 0.5 : -0.1]}>
      <group position={[0, 0, decimalSortOrder !== 'none' ? -1.45 : -0.1]}>
        <RulerBench />
        {decimalItems.map((item, idx) => {
          const x = xForTenths(item.valueTenths);
          const isCompared = compareIds.includes(item.id);
          const rank = order.indexOf(item.id);
          return (
            <group key={item.id}>
              <PegDoll
                position={[x, BENCH_H, -0.42 + (idx - 1.5) * 0.17]}
                color={item.color}
                hair={HAIR[idx % HAIR.length]}
                scale={1.25}
                emoji={EMBLEM[item.id]}
                highlight={isCompared}
                delay={idx * 0.08}
              />
              {showLabels && (
                <Flag
                  position={[x, BENCH_H + 0.62, -0.42 + (idx - 1.5) * 0.17]}
                  text={item.label}
                  sub={`${formatTenthsId(item.valueTenths)} ${item.unit}`.trim()}
                  accent={item.color}
                  stick={0.28 + (rank % 2) * 0.34}
                />
              )}
            </group>
          );
        })}
      </group>

      {decimalSortOrder !== 'none' &&
        sortedItems.map((item, idx) => {
          const x = (idx - (sortedItems.length - 1) / 2) * 1.6;
          const h = Math.max(0.3, (item.valueTenths / 30) * 1.3);
          return (
            <group key={`sort-${item.id}`} position={[x, 0, 1.25]}>
              <Tower position={[0, 0, 0]} height={h} color={item.color} emoji={EMBLEM[item.id]} delay={idx * 0.08} />
              {showLabels && (
                <LabelPlate
                  text={`#${idx + 1} ${item.label}`}
                  sub={`${formatTenthsId(item.valueTenths)} ${item.unit}`.trim()}
                  accent={item.color}
                  position={[0, 0, 0.7]}
                  height={0.28}
                />
              )}
            </group>
          );
        })}
    </PlayMat>
  );
};
