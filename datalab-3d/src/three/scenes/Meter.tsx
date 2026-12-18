import { useMemo } from "react";
import { Bench } from "../Bench";
import { Place } from "../motion";
import { Balance, PAN_Y } from "../props/Balance";
import { Beaker, Cylinder } from "../props/Cylinder";
import { ItemMesh } from "../props/ItemMesh";
import { Plant } from "../props/Plant";
import { Pot } from "../props/Pot";
import { CM, Ruler } from "../props/Ruler";
import { Tile } from "../props/Tile";
import { sampleLabel, samples, type Props } from "../../data";
import type { LeafKind } from "../pbr/plantGen";

const POT_TINTS = ["#ffffff", "#ffe8d6", "#f6d3c0"];

/** Chilli, tomato and bean take turns along the row, like the sample names. */
const kindOf = (i: number) => (i % 3) as LeafKind;

function BigPlant({ i, n }: { i: number; n: number }) {
  return (
    <Place key={i}>
      <Pot tint={POT_TINTS[i % 3]}>
        <Plant
          kind={kindOf(i)}
          height={n * CM}
          leaves={Math.max(5, Math.round(n * 0.8))}
          leafLength={1.4}
          r0={0.085}
          r1={0.03}
          seed={i + 1}
        />
      </Pot>
    </Place>
  );
}

const MINI = 0.3;

function MiniPlant({ i, v }: { i: number; v: number }) {
  return (
    <group scale={MINI}>
      <Pot tint={POT_TINTS[i % 3]} pebbles={false}>
        <Plant
          kind={kindOf(i)}
          height={(v * 0.042) / MINI}
          leaves={3 + (v > 15 ? 1 : 0)}
          leafLength={0.62 + v * 0.012}
          r0={0.09}
          r1={0.035}
          seed={i + 1}
          shadows={false}
        />
      </Pot>
    </group>
  );
}

/** What stands on each mass-tile and on the scale: apple, orange, mango, stone, mango, salak, apple, stone. */
const MASS_ITEMS = [0, 1, 2, 15, 2, 4, 0, 15];

export function Meter({ p }: { p: Props }) {
  const { st, sample: i } = p,
    values = samples[st],
    n = values[i];
  const row = useMemo(() => values.map((v, j) => ({ v, j })), [values]);
  return (
    <>
      <Bench w={11.25} d={5.3} z={0.5} />
      {st === 0 && (
        <group position={[0, 0, -0.5]}>
          <BigPlant i={i} n={n} />
          <Ruler steel={p.steel} cal={p.cal} />
        </group>
      )}
      {st === 1 && (
        <group position={[0, 0, -0.3]}>
          <Balance value={n} />
          <Place key={i}>
            <ItemMesh
              type={MASS_ITEMS[i]}
              position={[0, PAN_Y, 0]}
              scale={2.6 * Math.cbrt(n / 150)}
            />
          </Place>
        </group>
      )}
      {st === 2 && (
        <group position={[0, 0, -0.65]}>
          <Cylinder ml={n} />
        </group>
      )}
      {!p.ortho &&
        row.map(({ v, j }) => {
          const x = (j - (values.length - 1) / 2) * 1.01;
          return (
            <Tile
              key={j}
              at={[x, 0, 2.35]}
              color={j === i ? "#f8ba59" : p.logged.includes(j) ? "#71b796" : "#f3e9d3"}
              cardBg={j === i ? "#ffd36c" : "#ffffff"}
              label={st === 2 ? sampleLabel(st, j) : String(j + 1)}
              onClick={() => p.choose(j)}
            >
              {st === 0 && <MiniPlant i={j} v={v} />}
              {st === 1 && <ItemMesh type={MASS_ITEMS[j]} scale={0.74} />}
              {st === 2 && <Beaker level={v * 0.018} />}
            </Tile>
          );
        })}
    </>
  );
}
