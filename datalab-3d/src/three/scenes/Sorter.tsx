import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { itemsFor, palette, type Props } from "../../data";
import { Bench } from "../Bench";
import { flatExtrude, roundedRectShape, roundedRingShape } from "../geo";
import { useItemMaterials } from "../items/materials";
import { itemModel } from "../items/model";
import { reduce, Slide } from "../motion";
import { blobTexture, cached } from "../pbr/canvas";
import {
  GLASS_RENDER_ORDER,
  getEnamel,
  getGlass,
  useOak,
  usePaintedWood,
} from "../pbr/materials";
import { Easel } from "../props/Easel";
import { Plate } from "../props/Plate";

const PI = Math.PI;

/* ---------------------------------------------------------------- the sorting bin */

const BIN = { w: 2.81, d: 2.63, floor: 0.17, rim: 1.05 };

function merged(key: string, parts: () => T.BufferGeometry[]) {
  return cached(key, () => {
    const list = parts();
    const out = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    if (!out) throw new Error("bin: incompatible parts");
    return out;
  });
}

/** Four corner posts and the rim bars of the acrylic bin. */
const binFrame = () =>
  merged("geo:bin-frame", () => {
    const parts: T.BufferGeometry[] = [];
    const add = (
      w: number,
      h: number,
      d: number,
      r: number,
      x: number,
      y: number,
      z: number,
    ) => parts.push(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        add(0.11, 0.93, 0.11, 0.04, sx * 1.38, 0.615, sz * 1.28);
    for (const sx of [-1, 1]) add(0.085, 0.085, 2.66, 0.032, sx * 1.38, BIN.rim, 0);
    for (const sz of [-1, 1]) add(2.86, 0.085, 0.085, 0.032, 0, BIN.rim, sz * 1.28);
    return parts;
  });

/** The four clear panels. */
const binGlass = () =>
  merged("geo:bin-glass", () => {
    const parts: T.BufferGeometry[] = [];
    for (const sx of [-1, 1])
      parts.push(new T.BoxGeometry(0.05, 0.9, 2.56).translate(sx * 1.38, 0.62, 0));
    for (const sz of [-1, 1])
      parts.push(new T.BoxGeometry(2.7, 0.9, 0.05).translate(0, 0.62, sz * 1.28));
    return parts;
  });

/** The label ledge behind the bin: a slab resting on the rim, held by two posts. */
const LEDGE = { y: 1.1, z: -1.815 };
const binLedge = () =>
  merged("geo:bin-ledge", () => {
    const parts: T.BufferGeometry[] = [
      new RoundedBoxGeometry(2.79, 0.08, 1.07, 3, 0.03).translate(0, LEDGE.y - 0.04, LEDGE.z),
    ];
    for (const sx of [-1, 1])
      parts.push(new RoundedBoxGeometry(0.13, 1.02, 0.13, 2, 0.045).translate(sx * 1.3, 0.51, -2.28));
    return parts;
  });

const floorGeometry = () =>
  cached(
    "geo:bin-floor",
    () => new RoundedBoxGeometry(BIN.w, BIN.floor, BIN.d, 3, 0.06).translate(0, BIN.floor / 2, 0),
  );

function Bin({ i, p }: { i: number; p: Props }) {
  const row = p.data.find((r) => r.id === i)!,
    x = (p.data.indexOf(row) - 2) * 2.96,
    active = p.pair.includes(i);
  const body = getEnamel(active ? "#ffcc66" : "#d3e4e0", {
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
    peelStrength: 0.05,
  });
  const frame = getEnamel("#cbdfe4", {
    roughness: 0.34,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    peelStrength: 0.03,
  });
  const glass = getGlass({ tint: "#d3ebf3", opacity: 0.13, edge: 0.55 });
  const label = row.label + "   " + row.n;
  return (
    <Slide x={x}>
      <group
        position={[0, 0, -2.35]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta < 7) p.select(i);
        }}
      >
        <mesh geometry={floorGeometry()} material={body} castShadow receiveShadow />
        <mesh geometry={binFrame()} material={frame} castShadow receiveShadow />
        <mesh geometry={binLedge()} material={body} castShadow receiveShadow />
        <mesh
          geometry={binGlass()}
          material={glass}
          renderOrder={GLASS_RENDER_ORDER}
        />
        <Plate
          at={[0, LEDGE.y + 0.0265, LEDGE.z]}
          rx={-PI / 2}
          w={2.75}
          h={1.03}
          label={label}
          count={row.n}
          bg={active ? "#ffe8a0" : "#fffffb"}
        />
        {!p.ortho && (
          <Easel
            at={[0, 0, 1.54]}
            w={2.27}
            h={0.47}
            label={label}
            bg={palette[i]}
            ink="#10252d"
            base={palette[i]}
          />
        )}
      </group>
    </Slide>
  );
}

/* ---------------------------------------------------------------- the tray */

/** Painted rim round an oak floor; the objects wait here until they are picked. */
function Tray() {
  const rimWood = usePaintedWood("#7dbcad", [0.6, 0.6]);
  const floorWood = useOak([5.6, 3.1], "#dcc8a8");
  const rim = useMemo(
    () => flatExtrude(roundedRingShape(14.95, 4.56, 0.34, 0.17), 0.36, 0.055),
    [],
  );
  const floor = useMemo(
    () => flatExtrude(roundedRectShape(14.78, 4.4, 0.3), 0.155, 0.02),
    [],
  );
  return (
    <group position={[0, 0, 1.9]}>
      <mesh geometry={floor} material={floorWood} castShadow receiveShadow />
      <mesh geometry={rim} material={rimWood} castShadow receiveShadow />
    </group>
  );
}

/* ---------------------------------------------------------------- the objects */

const hitGeometry = () => cached("geo:hit", () => new T.BoxGeometry(1.26, 0.45, 1.14));
const hitMaterial = () =>
  cached("mat:hit", () => new T.MeshBasicMaterial({ visible: false }));

/** One kind of object (all its instances): slides from the tray into its bin when picked. */
function Batch({ p, k }: { p: Props; k: number }) {
  const type = p.sc * 5 + k;
  const mats = useItemMaterials(type);
  const geometry = useMemo(() => itemModel(type), [type]);
  const blob = blobTexture();
  const shades = useRef<T.InstancedMesh>(null!);
  const mesh = useRef<T.InstancedMesh>(null!);
  const objects = useMemo(
    () => itemsFor(p.sc).filter((o) => o.k === k),
    [p.sc, k],
  );
  const dummy = useMemo(() => new T.Object3D(), []);
  const current = useRef(
    objects.map(() => ({ x: 0, z: 0, t: 0, first: true })),
  );
  const index = p.data.findIndex((r) => r.id === k);

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05);
    let dirty = false;
    objects.forEach(({ id, slot }, i) => {
      const a = current.current[i],
        rank = p.picked
          .filter((other) => objects.some((o) => o.id === other))
          .indexOf(id);
      const done = rank >= 0;
      const x = done
        ? (index - 2) * 2.96 + ((rank % 3) - 1) * 0.86
        : ((slot % 10) - 4.5) * 1.43 + 0.12 * Math.sin(slot * 45);
      const z = done
        ? -2.35 + (Math.floor(rank / 3) - 1) * 0.79
        : 0.42 + Math.floor(slot / 10) * 1.47 + 0.11 * Math.cos(slot * 13);
      if (!a.first && a.x === x && a.z === z && a.t === +done) return;
      dirty = true;
      const f = reduce || a.first ? 1 : 1 - Math.exp(-dt * 8);
      const move = (m: number, n: number) =>
        Math.abs(n - m) < 0.002 ? n : m + (n - m) * f;
      a.x = move(a.x, x);
      a.z = move(a.z, z);
      a.t = move(a.t, +done);
      a.first = false;
      // arc over the bin wall: rests on the tray (y .155) or on the bin floor (y .185)
      dummy.position.set(
        a.x,
        0.155 + 0.03 * a.t + Math.sin(PI * a.t) * 1.54,
        a.z,
      );
      dummy.rotation.set(0, Math.sin(slot * 4) * 0.75 * (1 - a.t), 0);
      dummy.scale.setScalar((p.sc === 1 ? 0.95 : 1.18) - a.t * 0.49);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      // soft contact blob under it
      dummy.rotation.set(-PI / 2, 0, 0);
      dummy.position.set(a.x + 0.045, 0.165 + 0.02 * a.t, a.z - 0.045);
      const size = 1.34 - 0.58 * a.t;
      dummy.scale.set(size, k === 3 || p.sc === 1 ? 0.62 * size : size, 1);
      dummy.updateMatrix();
      shades.current.setMatrixAt(i, dummy.matrix);
    });
    if (dirty) {
      state.invalidate();
      shades.current.instanceMatrix.needsUpdate = true;
      mesh.current.instanceMatrix.needsUpdate = true;
      mesh.current.computeBoundingSphere();
    }
  });

  return (
    <>
      {objects
        .filter((o) => !p.picked.includes(o.id))
        .map((o) => (
          <mesh
            key={o.id}
            geometry={hitGeometry()}
            material={hitMaterial()}
            position={[
              ((o.slot % 10) - 4.5) * 1.43,
              0.36,
              0.42 + Math.floor(o.slot / 10) * 1.47,
            ]}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta < 6) p.pick(o.id);
            }}
          />
        ))}
      <instancedMesh
        ref={shades}
        args={[undefined, undefined, objects.length]}
        frustumCulled={false}
        raycast={() => {}}
        renderOrder={1}
      >
        <planeGeometry />
        <meshBasicMaterial map={blob} transparent depthWrite={false} />
      </instancedMesh>
      <instancedMesh
        ref={mesh}
        args={[geometry, mats, objects.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 8) return;
          const id = objects[e.instanceId!].id;
          if (p.picked.includes(id)) p.select(k);
          else p.pick(id);
        }}
      />
    </>
  );
}

/* ---------------------------------------------------------------- the scene */

export function Sorter({ p }: { p: Props }) {
  const [a, b] = p.pair.map((id) => p.data.find((r) => r.id === id)?.n ?? 0);
  return (
    <>
      <Bench w={15.66} d={9.72} z={-0.3} />
      <Tray />
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i}>
          <Bin p={p} i={i} />
          <Batch p={p} k={i} />
        </group>
      ))}
      {p.pair.length === 2 &&
        // a standing card in the gap in front of the bins; lying flat when seen from above
        (p.ortho ? (
          <Plate
            at={[0, 0.03, -0.595]}
            rx={-PI / 2}
            w={3.6}
            h={0.4}
            label={"Selisih   " + Math.abs(a - b)}
            bg="#ffebae"
          />
        ) : (
          <Easel
            at={[0, 0, -0.43]}
            w={3.4}
            h={0.5}
            label={"Selisih   " + Math.abs(a - b)}
            bg="#ffebae"
            base="#ffcc66"
          />
        ))}
    </>
  );
}
