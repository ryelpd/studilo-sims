import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { palette } from "../../data";
import type { drawPlot } from "../../plot";
import { useItemMaterials } from "../items/materials";
import { itemModel } from "../items/model";
import { reduce } from "../motion";
import { cached } from "../pbr/canvas";
import { SHEET_TOP } from "./Sheet";

export type Token = ReturnType<typeof drawPlot>["coins"][number];

const PI = Math.PI;
const UNIT = 120;
/** Thickness of a chip relative to its radius. */
const THICK = 0.3;

/** Glossy moulded game-chip plastic in any colour (instanced chips tint it per instance). */
function plastic(color: string) {
  return cached(
    `chip:${color}`,
    () =>
      new T.MeshPhysicalMaterial({
        color,
        roughness: 0.3,
        metalness: 0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
        sheen: 0.25,
        sheenColor: new T.Color("#ffffff"),
        envMapIntensity: 1.1,
      }),
  );
}

/**
 * A unit game chip (radius 1, axis along z): bevelled rim, recessed face and a raised
 * star in the middle, built as one merged geometry.
 */
function chipGeometry() {
  return cached("geo:chip", () => {
    const profile: [number, number][] = [
      [0, -0.15],
      [0.9, -0.15],
      [0.96, -0.14],
      [0.995, -0.11],
      [1, -0.08],
      [1, 0.08],
      [0.995, 0.11],
      [0.96, 0.14],
      [0.9, 0.15],
      [0.78, 0.15],
      [0.772, 0.118],
      [0.7, 0.112],
      [0, 0.112],
    ];
    const body = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      44,
    ).toNonIndexed();
    const star = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = PI / 2 + (i * PI) / 5,
        r = i % 2 ? 0.2 : 0.5;
      const x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      if (i) star.lineTo(x, y);
      else star.moveTo(x, y);
    }
    star.closePath();
    const top = new T.ExtrudeGeometry(star, {
      depth: 0.04,
      bevelEnabled: false,
    });
    top.rotateX(-PI / 2);
    top.translate(0, 0.112, 0);
    const out = mergeGeometries([body, top]);
    body.dispose();
    top.dispose();
    if (!out) throw new Error("chip: incompatible parts");
    out.rotateX(PI / 2);
    return out;
  });
}

/** Grows every token out of nothing in about half a second. */
function useGrowIn(
  ref: RefObject<T.InstancedMesh>,
  list: Token[],
  layout: (d: T.Object3D, t: Token, g: number) => void,
) {
  const progress = useRef(0);
  const dummy = useMemo(() => new T.Object3D(), []);
  useFrame((state, dt) => {
    if (progress.current === 1 || !ref.current) return;
    dt = Math.min(dt, 0.05);
    progress.current = reduce ? 1 : Math.min(1, progress.current + dt * 2.2);
    const g = 1 - (1 - progress.current) ** 3;
    list.forEach((t, i) => {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      layout(dummy, t, g);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    state.invalidate();
  });
}

/** Whole pictogram tokens: a game chip per unit, in the category colour. */
export function Chips({ list }: { list: Token[] }) {
  const ref = useRef<T.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const c = new T.Color();
    list.forEach((t, i) => ref.current.setColorAt(i, c.set(palette[t.id])));
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [list]);
  useGrowIn(ref, list, (d, { x, y, r }, g) => {
    const s = (r / UNIT) * g;
    d.position.set((x - 960) / UNIT, (1080 - y) / UNIT, SHEET_TOP + 0.15 * s + 0.002);
    d.scale.setScalar(s);
  });
  return (
    <instancedMesh
      ref={ref}
      args={[chipGeometry(), plastic("#ffffff"), list.length]}
      frustumCulled={false}
      castShadow
      receiveShadow
    />
  );
}

/** Whole pictogram tokens drawn as the real objects (fruit, school supplies, balls) leaning on the sheet. */
export function Models({ list, kind }: { list: Token[]; kind: number }) {
  const ref = useRef<T.InstancedMesh>(null!);
  const mats = useItemMaterials(kind);
  useGrowIn(ref, list, (d, { x, y, r }, g) => {
    const s = ((1.58 * r) / UNIT) * g;
    d.position.set(
      (x - 960) / UNIT,
      (1080 - y) / UNIT - (r / UNIT) * 0.55,
      SHEET_TOP + 0.17,
    );
    d.rotation.x = 0.78;
    d.scale.setScalar(s);
  });
  return (
    <instancedMesh
      ref={ref}
      args={[itemModel(kind), mats, list.length]}
      frustumCulled={false}
      castShadow
      receiveShadow
    />
  );
}

/** A part-token (a fraction of a chip), as a circular segment with the chip's rim. */
export function Segment({ f, r, x, y, id }: Token) {
  const geo = useMemo(() => {
    // Find the chord whose circular segment occupies exactly f of a disk.
    const path = new T.Shape();
    let lo = 0,
      hi = PI;
    for (let j = 0; j < 24; j++) {
      const t = (lo + hi) / 2;
      if ((t - Math.sin(t) * Math.cos(t)) / PI < f) lo = t;
      else hi = t;
    }
    const a = PI - (lo + hi) / 2;
    const R = r / UNIT;
    path.absarc(0, 0, R, a, 2 * PI - a, false);
    path.closePath();
    const bevel = Math.min(0.014, R * 0.12);
    return new T.ExtrudeGeometry(path, {
      depth: Math.max(0.002, THICK * R - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
      curveSegments: 20,
    });
  }, [r, f]);
  useEffect(() => () => geo.dispose(), [geo]);
  const bevel = Math.min(0.014, r / UNIT * 0.12);
  return (
    <mesh
      geometry={geo}
      material={plastic(palette[id])}
      position={[(x - 960) / UNIT, (1080 - y) / UNIT, SHEET_TOP + bevel + 0.002]}
      castShadow
      receiveShadow
    />
  );
}
