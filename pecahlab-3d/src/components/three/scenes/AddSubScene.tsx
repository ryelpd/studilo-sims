import React from 'react';
import { addSubOutcome, formatMixed, formatRational, lcm } from '../../../engine/rationalEngine';
import { usePecah } from '../../../store/PecahContext';
import { CAKE_R, RoundCake } from '../props/Cake';
import { MeasuringCup } from '../props/Cups';
import { OpSign, type OpKind } from '../props/OpSign';
import { PlayMat } from '../props/PlayMat';
import { FractionBar } from '../props/Tiles';

export const COLOR_A = '#2f6df6';
export const COLOR_B = '#ff8a1f';
export const COLOR_RESULT = '#21a85a';
export const COLOR_TAKEN = '#a3b8de';
export const COLOR_SHORT = '#e5484d';
export const TRAY_A = '#a9cdfb';
export const TRAY_B = '#ffd0a1';
export const TRAY_TAKEN = '#cdd8ee';
export const TRAY_RESULT = '#b2e5c1';
export const MAT_ADDSUB = '#9ed9c4';

/** x positions that centre `n` things `gap` apart */
const spread = (n: number, gap: number) => Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * gap);

export const AddSubScene: React.FC = () => {
  const { visualTool, addSubOp, fracA, fracB, slicerDen, addSubCombined, addSubSimplified, showLabels } = usePecah();

  const isSub = addSubOp === 'sub';
  const common = lcm(fracA.den, fracB.den);
  const { calc, resDen, wholeCount, remNum, pieces, takenNum, shortfall } = addSubOutcome(addSubOp, fracA, fracB, addSubSimplified);
  const aligned = slicerDen === common;
  const labelA = aligned ? `${calc.scaledA.num}/${common}` : formatRational(fracA);
  const labelB = aligned ? `${calc.scaledB.num}/${common}` : formatRational(fracB);

  /** + or − between the quantities, and what the second one is doing to the first */
  const opKind: OpKind = isSub ? 'minus' : 'plus';
  const colorB = isSub ? COLOR_TAKEN : COLOR_B;
  const subB = isSub ? 'diambil' : 'ditambah';

  /** the answer plate: what is left / the total, or a warning when B is more than A */
  const answer = formatMixed(calc.simplified);
  const resultText = shortfall ? 'Tidak cukup' : answer;
  const resultSub = shortfall ? `kurang ${formatMixed({ num: -calc.simplified.num, den: calc.simplified.den })}` : isSub ? 'sisa' : 'jumlah';
  const resultAccent = shortfall ? COLOR_SHORT : COLOR_RESULT;

  /**
   * The answer laid out in as many vessels as it needs: each whole one, then what is left over
   * (or just the one vessel when the answer is below one). Their plates read like the written sum.
   */
  const resultPieces = Array.from({ length: pieces }, (_, k) => {
    const whole = wholeCount >= 1 && k < wholeCount;
    if (pieces === 1) return { whole, text: resultText, sub: resultSub, accent: resultAccent };
    const last = k === pieces - 1;
    return {
      whole,
      text: whole ? '1 utuh' : `${remNum}/${resDen}`,
      sub: last ? `= ${answer}` : whole ? `(${resDen}/${resDen})` : undefined,
      accent: COLOR_RESULT,
    };
  });

  if (visualTool === 'cake') {
    const n = addSubCombined ? 2 + pieces : 2;
    // a longer row of cakes gets slightly smaller ones so the table still holds it
    const radius = n >= 4 ? 0.78 : CAKE_R;
    const gap = n >= 4 ? 2.25 : 2.55;
    const xs = spread(n, gap);
    const cakeZ = -0.2;
    const signZ = cakeZ + radius + 0.55;
    return (
      <PlayMat width={Math.max(7.6, n * gap + 2.2)} depth={4.6} color={MAT_ADDSUB}>
        <RoundCake
          position={[xs[0], 0, cakeZ]}
          num={fracA.num}
          den={fracA.den}
          slicerDen={slicerDen}
          color={COLOR_A}
          radius={radius}
          label={labelA}
          showLabel={showLabels}
        />
        <RoundCake
          position={[xs[1], 0, cakeZ]}
          num={fracB.num}
          den={fracB.den}
          slicerDen={slicerDen}
          color={isSub ? COLOR_TAKEN : COLOR_B}
          ghost={isSub}
          radius={radius}
          label={labelB}
          labelSub={subB}
          showLabel={showLabels}
        />
        <OpSign key={opKind} kind={opKind} position={[(xs[0] + xs[1]) / 2, 0, signZ]} />
        {addSubCombined &&
          resultPieces.map((piece, k) => (
            <React.Fragment key={k}>
              <RoundCake
                position={[xs[2 + k], 0, cakeZ]}
                num={piece.whole ? resDen : remNum}
                den={resDen}
                slicerDen={resDen}
                takenNum={takenNum}
                color={COLOR_RESULT}
                radius={radius}
                label={piece.text}
                labelSub={piece.sub}
                labelAccent={piece.accent}
                showLabel={showLabels}
              />
              <OpSign kind={k === 0 ? 'equals' : 'plus'} position={[(xs[1 + k] + xs[2 + k]) / 2, 0, signZ]} delay={0.1 + k * 0.05} />
            </React.Fragment>
          ))}
      </PlayMat>
    );
  }

  if (visualTool === 'beaker') {
    const n = addSubCombined ? 2 + pieces : 2;
    const xs = spread(n, 1.95);
    const cupZ = -0.1;
    const signZ = cupZ + 0.52 + 0.5;
    return (
      <PlayMat width={Math.max(7.6, n * 1.95 + 2.4)} depth={4.2} color={MAT_ADDSUB}>
        <MeasuringCup
          position={[xs[0], 0, cupZ]}
          fillRatio={fracA.num / fracA.den}
          color={COLOR_A}
          ticks={slicerDen}
          label={formatRational(fracA)}
          showLabel={showLabels}
          straw
        />
        <MeasuringCup
          position={[xs[1], 0, cupZ]}
          fillRatio={fracB.num / fracB.den}
          color={colorB}
          ticks={slicerDen}
          label={formatRational(fracB)}
          labelSub={subB}
          showLabel={showLabels}
          straw
        />
        <OpSign key={opKind} kind={opKind} position={[(xs[0] + xs[1]) / 2, 0, signZ]} />
        {addSubCombined &&
          resultPieces.map((piece, k) => (
            <React.Fragment key={k}>
              <MeasuringCup
                position={[xs[2 + k], 0, cupZ]}
                fillRatio={piece.whole ? 1 : remNum / resDen}
                takenRatio={takenNum / resDen}
                color={COLOR_RESULT}
                ticks={resDen}
                label={piece.text}
                labelSub={piece.sub}
                labelAccent={piece.accent}
                showLabel={showLabels}
                straw
              />
              <OpSign kind={k === 0 ? 'equals' : 'plus'} position={[(xs[1 + k] + xs[2 + k]) / 2, 0, signZ]} delay={0.1 + k * 0.05} />
            </React.Fragment>
          ))}
      </PlayMat>
    );
  }

  return (
    <PlayMat width={9} depth={6.4} color={MAT_ADDSUB} position={[0, 0, 0.35]}>
      <group position={[0.7, 0, 0]}>
        <FractionBar
          position={[0, 0, -1.95]}
          num={fracA.num}
          den={fracA.den}
          slicerDen={slicerDen}
          color={COLOR_A}
          trayColor={TRAY_A}
          label={labelA}
          showLabel={showLabels}
        />
        <FractionBar
          position={[0, 0, -0.75]}
          num={fracB.num}
          den={fracB.den}
          slicerDen={slicerDen}
          color={colorB}
          trayColor={isSub ? TRAY_TAKEN : TRAY_B}
          label={labelB}
          labelSub={subB}
          showLabel={showLabels}
          dimmed={isSub}
          sign={opKind}
        />

        {addSubCombined && (
          <group position={[0, 0, 0.7]}>
            {resultPieces.map((piece, k) => (
              <FractionBar
                key={k}
                position={[0, 0, k * 1.2]}
                num={piece.whole ? resDen : remNum}
                den={resDen}
                slicerDen={resDen}
                takenNum={takenNum}
                color={COLOR_RESULT}
                trayColor={shortfall ? TRAY_TAKEN : TRAY_RESULT}
                label={piece.text}
                labelSub={piece.sub}
                labelAccent={piece.accent}
                showLabel={showLabels}
                sign={k === 0 ? 'equals' : 'plus'}
              />
            ))}
          </group>
        )}
      </group>
    </PlayMat>
  );
};
