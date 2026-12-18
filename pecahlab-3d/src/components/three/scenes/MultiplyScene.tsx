import React from 'react';
import { formatMixed, formatRational, mulRationalByInt } from '../../../engine/rationalEngine';
import { usePecah } from '../../../store/PecahContext';
import { Cookie } from '../props/Cookie';
import { MeasuringCup } from '../props/Cups';
import { LabelPlate } from '../props/LabelPlate';
import { PlayMat } from '../props/PlayMat';
import { ToyTray } from '../props/Tiles';

export const MAT_MULTIPLY = '#9cc9ee';
const ORANGE = '#ff8a1f';
const GREEN = '#21a85a';

/** Grid layout shared by the cup rows: at most six to a row, centred. */
export function cupGrid(n: number, gapX: number, gapZ: number) {
  const cols = n <= 6 ? Math.max(1, n) : Math.ceil(n / 2);
  const rows = Math.ceil(n / cols);
  const pts = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - cols * (rows - 1) : cols;
    const col = i % cols;
    return { x: (col - (inRow - 1) / 2) * gapX, z: (row - (rows - 1) / 2) * gapZ };
  });
  return { cols, rows, pts };
}

/** Cookie tray metrics for the "take a part of the set" lab. */
const COOKIE_R = 0.27;
const CELL = 0.64;

export const MultiplyScene: React.FC = () => {
  const { multiplySubLab, mulWhole, mulFrac, mulPoured, mulGrouped, showLabels } = usePecah();
  const res = mulRationalByInt(mulFrac, mulWhole);
  const wholeRes = Math.floor(res.simplified.num / res.simplified.den);
  const remRes = res.simplified.num % res.simplified.den;

  if (multiplySubLab === 'scale') {
    if (mulPoured) {
      const count = Math.max(1, wholeRes + (remRes > 0 ? 1 : 0));
      const grid = cupGrid(count, 1.6, 1.9);
      return (
        <PlayMat width={grid.cols * 1.6 + 2.6} depth={grid.rows * 1.9 + 2.6} color={MAT_MULTIPLY}>
          {grid.pts.map((p, i) => {
            const isFull = i < wholeRes;
            return (
              <MeasuringCup
                key={`${count}-${i}`}
                position={[p.x, 0, p.z - 0.2]}
                fillRatio={isFull ? 1 : remRes / res.simplified.den}
                color={GREEN}
                ticks={res.simplified.den}
                label={isFull ? '1 Liter utuh' : `${remRes}/${res.simplified.den} L`}
                showLabel={showLabels}
                straw
                delay={i * 0.05}
              />
            );
          })}
          {showLabels && (
            <LabelPlate
              text={`Total: ${mulWhole} × ${formatRational(mulFrac)} = ${formatMixed(res.simplified)} Liter`}
              accent={GREEN}
              position={[0, 0, grid.rows * 0.95 + 1.0]}
              height={0.44}
            />
          )}
        </PlayMat>
      );
    }

    const grid = cupGrid(mulWhole, 1.6, 1.9);
    return (
      <PlayMat width={grid.cols * 1.6 + 2.6} depth={grid.rows * 1.9 + 2.4} color={MAT_MULTIPLY}>
        {grid.pts.map((p, i) => (
          <MeasuringCup
            key={`${mulWhole}-${i}`}
            position={[p.x, 0, p.z - 0.1]}
            fillRatio={mulFrac.num / mulFrac.den}
            color={ORANGE}
            ticks={mulFrac.den}
            label={mulWhole <= 4 ? `Gelas ${i + 1}: ${formatRational(mulFrac)} L` : `${formatRational(mulFrac)} L`}
            showLabel={showLabels}
            straw
            delay={i * 0.04}
          />
        ))}
      </PlayMat>
    );
  }

  // 2B — take a part of a set of things (a/b × n)
  const b = mulFrac.den;
  const a = Math.min(b, mulFrac.num);
  const perGroup = Math.floor(mulWhole / b);
  const isCleanGroup = mulWhole % b === 0;

  if (mulGrouped && isCleanGroup) {
    const cols = Math.min(2, perGroup);
    const rows = Math.ceil(perGroup / cols);
    const trayW = cols * CELL + 0.5;
    const trayD = rows * CELL + 0.5;
    const perRow = Math.min(b, 4);
    const trayRows = Math.ceil(b / perRow);
    const gapX = trayW + 0.4;
    const gapZ = trayD + 0.75;
    return (
      <PlayMat width={Math.max(7.6, perRow * gapX + 1.6)} depth={trayRows * gapZ + 1.4} color={MAT_MULTIPLY}>
        {Array.from({ length: b }, (_, g) => {
          const row = Math.floor(g / perRow);
          const inRow = row === trayRows - 1 ? b - perRow * (trayRows - 1) : perRow;
          const picked = g < a;
          const x = ((g % perRow) - (inRow - 1) / 2) * gapX;
          const z = (row - (trayRows - 1) / 2) * gapZ - 0.15;
          return (
            <group key={g} position={[x, 0, z]}>
              <ToyTray width={trayW} depth={trayD} frameColor={picked ? '#ffcf5c' : '#d3dbe8'}>
                {Array.from({ length: perGroup }, (_, k) => {
                  const col = k % cols;
                  const r = Math.floor(k / cols);
                  return (
                    <Cookie
                      key={k}
                      position={[(col - (cols - 1) / 2) * CELL, 0, (r - (rows - 1) / 2) * CELL]}
                      radius={COOKIE_R}
                      chips={picked}
                      delay={g * 0.06 + k * 0.03}
                    />
                  );
                })}
              </ToyTray>
              {showLabels && (
                <LabelPlate
                  text={`Kelompok ${g + 1}`}
                  sub={picked ? 'Diambil' : undefined}
                  accent={picked ? '#e5a100' : '#8a97ad'}
                  position={[0, 0, trayD / 2 + 0.3]}
                  height={0.3}
                />
              )}
            </group>
          );
        })}
      </PlayMat>
    );
  }

  // whole cookies (cut into b parts of which a are picked once grouped)
  const cols = Math.min(4, mulWhole);
  const rows = Math.ceil(mulWhole / cols);
  return (
    <PlayMat width={Math.max(7.6, cols * 1.3 + 2.8)} depth={rows * 1.3 + 2.6} color={MAT_MULTIPLY}>
      {Array.from({ length: mulWhole }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? mulWhole - cols * (rows - 1) : cols;
        return (
          <Cookie
            key={`${mulWhole}-${i}`}
            position={[(col - (inRow - 1) / 2) * 1.3, 0, (row - (rows - 1) / 2) * 1.3 - 0.2]}
            radius={0.5}
            chips
            slices={mulGrouped ? b : 1}
            picked={a}
            delay={i * 0.05}
          />
        );
      })}
      {showLabels && (
        <LabelPlate
          text={`${formatRational(mulFrac)} × ${mulWhole} = ${formatMixed(res.simplified)}`}
          accent="#e5a100"
          position={[0, 0, rows * 0.65 + 0.75]}
          height={0.42}
        />
      )}
    </PlayMat>
  );
};
