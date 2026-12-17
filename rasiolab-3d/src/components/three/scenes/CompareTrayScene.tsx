import React, { useMemo } from 'react';
import { COMPARE_PAIRS } from '../../../data/ratioData';
import { simplifyRatio } from '../../../engine/ratioEngine';
import { useRatio } from '../../../store/RatioContext';
import type { ComparePairId } from '../../../types/ratio';
import { hash01 } from '../pbr/canvas';
import type { InstanceSpec } from '../InstancedParts';
import { TripoInstancedModel } from '../TripoModel';
import { InstancedBalls, InstancedCubes } from '../props/Manipulatives';
import { PottedSeedlings } from '../props/Plants';
import { BASKET_FLOOR_Y, TRAY_FLOOR_Y, WoodTray, WovenBasket } from '../props/Trays';

const TRAY_W = 3.8;
const TRAY_D = 3.2;
const TRAY_X = 3.05;
/** centre-to-centre spacing of items on a tray / in a basket */
const PITCH_X = 0.66;
const PITCH_Z = 0.62;
const BASKET_PITCH = 0.62;

/** Most compact grid (≤ maxCols × maxRows) for n items, preferring slightly wide layouts. */
function gridFor(n: number, maxCols: number, maxRows: number) {
  let best = { cols: maxCols, rows: Math.ceil(n / maxCols) };
  let bestScore = Infinity;
  for (let cols = 1; cols <= maxCols; cols++) {
    const rows = Math.ceil(n / cols);
    if (rows > maxRows) continue;
    const score = (cols * rows - n) * 2 + Math.abs(cols - rows * 1.2);
    if (score < bestScore) {
      bestScore = score;
      best = { cols, rows };
    }
  }
  return best;
}

/** Natural jitter: items are put down by hand, not by a robot. */
function jitter(pair: ComparePairId, i: number, salt: number): Partial<InstanceSpec> {
  const r = (k: number) => hash01(i, salt * 31 + k);
  switch (pair) {
    case 'fruit':
      return { yaw: r(1) * Math.PI * 2, scale: 0.94 + r(2) * 0.12, tiltX: (r(3) - 0.5) * 0.25, tiltZ: (r(4) - 0.5) * 0.25 };
    case 'ball':
      return { yaw: r(1) * Math.PI * 2, tiltX: (r(2) - 0.5) * Math.PI * 2, tiltZ: (r(3) - 0.5) * Math.PI };
    case 'seedling':
      return { yaw: r(1) * Math.PI * 2, scale: 0.93 + r(2) * 0.12 };
    default:
      return { yaw: (r(1) - 0.5) * 0.3 };
  }
}

function trayItems(pair: ComparePairId, n: number, cx: number, y: number, salt: number): InstanceSpec[] {
  const { cols, rows } = gridFor(n, 5, 4);
  const out: InstanceSpec[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const col = i % cols;
    out.push({
      x: cx + (col - (inRow - 1) / 2) * PITCH_X + (hash01(i, salt + 5) - 0.5) * 0.05,
      y,
      z: (row - (rows - 1) / 2) * PITCH_Z + (hash01(i, salt + 6) - 0.5) * 0.05,
      ...jitter(pair, i, salt),
    });
  }
  return out;
}

interface BasketPlan {
  w: number;
  d: number;
  centers: [number, number][];
}

/** k identical baskets, each holding a (back row) + b (front row) items, wrapped into rows. */
function planBaskets(k: number, a: number, b: number): BasketPlan {
  const cols = Math.max(a, b);
  const w = cols * BASKET_PITCH + 0.36;
  const d = 2 * BASKET_PITCH + 0.38;
  const gap = 0.3;
  const perRow = Math.max(1, Math.min(k, Math.floor((12.4 + gap) / (w + gap))));
  const rows = Math.ceil(k / perRow);
  const centers: [number, number][] = [];
  for (let i = 0; i < k; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, k - row * perRow);
    const col = i % perRow;
    centers.push([(col - (inRow - 1) / 2) * (w + gap), (row - (rows - 1) / 2) * (d + gap)]);
  }
  return { w, d, centers };
}

function basketItems(pair: ComparePairId, plan: BasketPlan, perBasket: number, rowZ: number, salt: number): InstanceSpec[] {
  const out: InstanceSpec[] = [];
  plan.centers.forEach(([bx, bz], bi) => {
    for (let j = 0; j < perBasket; j++) {
      const i = bi * 20 + j;
      out.push({
        x: bx + (j - (perBasket - 1) / 2) * BASKET_PITCH + (hash01(i, salt + 5) - 0.5) * 0.03,
        y: BASKET_FLOOR_Y,
        z: bz + rowZ + (hash01(i, salt + 6) - 0.5) * 0.03,
        ...jitter(pair, i, salt),
      });
    }
  });
  return out;
}

const Items: React.FC<{ pair: ComparePairId; side: 'a' | 'b'; items: InstanceSpec[] }> = ({ pair, side, items }) => {
  const meta = COMPARE_PAIRS[pair];
  if (pair === 'fruit') {
    return side === 'a' ? (
      <TripoInstancedModel fileName="fruit_apple.glb" items={items} targetSize={0.56} />
    ) : (
      <TripoInstancedModel fileName="fruit_orange.glb" items={items} targetSize={0.54} />
    );
  }
  if (pair === 'ball') return <InstancedBalls kind={side === 'a' ? 'basketball' : 'volleyball'} items={items} />;
  if (pair === 'seedling') return <PottedSeedlings kind={side === 'a' ? 'mango' : 'coconut'} items={items} />;
  return <InstancedCubes color={side === 'a' ? meta.colorA : meta.colorB} items={items} />;
};

export const CompareTrayScene: React.FC = () => {
  const { comparePairId, countA, countB, bundled } = useRatio();
  const simp = simplifyRatio(countA, countB);
  const useBaskets = bundled && simp.gcdFactor > 1;

  const layout = useMemo(() => {
    if (!useBaskets) {
      return {
        plan: null,
        a: trayItems(comparePairId, countA, -TRAY_X, TRAY_FLOOR_Y, 1),
        b: trayItems(comparePairId, countB, TRAY_X, TRAY_FLOOR_Y, 2),
      };
    }
    const plan = planBaskets(simp.gcdFactor, simp.simpleA, simp.simpleB);
    return {
      plan,
      a: basketItems(comparePairId, plan, simp.simpleA, -BASKET_PITCH / 2, 1),
      b: basketItems(comparePairId, plan, simp.simpleB, BASKET_PITCH / 2, 2),
    };
  }, [useBaskets, comparePairId, countA, countB, simp.gcdFactor, simp.simpleA, simp.simpleB]);

  return (
    <group>
      {layout.plan ? (
        layout.plan.centers.map(([x, z], i) => (
          <WovenBasket key={i} width={layout.plan!.w} depth={layout.plan!.d} position={[x, 0, z]} />
        ))
      ) : (
        <>
          <WoodTray width={TRAY_W} depth={TRAY_D} position={[-TRAY_X, 0, 0]} />
          <WoodTray width={TRAY_W} depth={TRAY_D} position={[TRAY_X, 0, 0]} />
        </>
      )}

      <Items pair={comparePairId} side="a" items={layout.a} />
      <Items pair={comparePairId} side="b" items={layout.b} />
    </group>
  );
};
