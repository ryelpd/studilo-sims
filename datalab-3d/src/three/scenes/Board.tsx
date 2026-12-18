import { useEffect, useMemo, useState } from "react";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { collections, type Props } from "../../data";
import { drawPlot } from "../../plot";
import { contactTexture } from "../Bench";
import { cached, whenFontsReady } from "../pbr/canvas";
import { useCardboard } from "../pbr/materials";
import { Bar } from "../props/Bar";
import { Chips, Models, Segment } from "../props/Chips";
import { Sheet } from "../props/Sheet";
import { Tape } from "../props/Tape";

const BOARD = { w: 16.4, h: 9.4, d: 0.32 };

/** Cardboard the chart paper is taped to. */
function Backing() {
  const card = useCardboard([3, 2]);
  const geo = cached(
    "geo:board",
    () => new RoundedBoxGeometry(BOARD.w, BOARD.h, BOARD.d, 4, 0.16),
  );
  return (
    <>
      <mesh
        geometry={geo}
        material={card}
        position={[0, 4.5, -0.01 - BOARD.d / 2]}
        castShadow
        receiveShadow
      />
      {/* the board hovers over the notebook page: a soft shadow below and behind it */}
      <mesh position={[0.25, 4.1, -0.62]} renderOrder={-1}>
        <planeGeometry args={[BOARD.w * 1.1 + 0.8, BOARD.h * 1.18 + 0.8]} />
        <meshBasicMaterial
          map={contactTexture()}
          transparent
          opacity={0.42}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

const TAPES: { at: [number, number, number]; rz: number; color: string }[] = [
  { at: [-7.95, 8.95, 0.03], rz: -0.7, color: "#9fd8c4" },
  { at: [7.95, 8.95, 0.03], rz: 0.7, color: "#ffc9a8" },
  { at: [-7.95, 0.05, 0.03], rz: 0.7, color: "#ffe08a" },
  { at: [7.95, 0.05, 0.03], rz: -0.7, color: "#f7b6c8" },
];

export function Board({ p }: { p: Props }) {
  const [laser, hover] = useState(-1);
  const [fonts, setFonts] = useState(false);
  useEffect(() => {
    whenFontsReady().then(() => setFonts(true));
  }, []);
  const key =
    p.title + p.scale + p.axis + p.horizontal + JSON.stringify(p.data);
  const flags = [p.mod, p.labels, p.extreme, p.unit, ...p.pair].join();
  const { c, bars, coins } = useMemo(
    () => drawPlot(p, laser),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, flags, laser, fonts],
  );
  const whole = coins.filter((t) => t.f === 1);
  const models = p.mod === 2 && p.scale === 1 && p.title === collections[p.sc];
  return (
    <>
      <Backing />
      <Sheet canvas={c.canvas} />
      {TAPES.map((t, i) => (
        <Tape key={i} {...t} />
      ))}
      {bars.map((b) => (
        <Bar key={key + b.id} b={b} p={p} hover={hover} />
      ))}
      {models
        ? p.data
            .filter((r) => r.n)
            .map((r) => (
              <Models
                key={key + r.id}
                kind={p.sc * 5 + r.id}
                list={coins.filter((t) => t.id === r.id && t.f === 1)}
              />
            ))
        : whole.length > 0 && <Chips key={key} list={whole} />}
      {coins
        .filter((t) => t.f < 1)
        .map((t) => (
          <Segment key={key + t.id} {...t} />
        ))}
    </>
  );
}
