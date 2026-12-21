import React, { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line, RoundedBox, useTexture } from '@react-three/drei';
import { Label3D } from './Label3D';
import { Table3D } from '../../three/Table3D';
import { SolidModel } from '../../three/Solid3D';
import { stickerHref } from '../../kit/sticker';
import { DIR_LABEL, firstBreak, isThingKind, type PodiumKind } from '../../../math/kelompok';
import { SOLID, isLimas } from '../../../math/solids';
import { kelompokStore, pickObject, putObject, useKelompok } from '../../../store/kelompokStore';
import { LINE_COLORS, objDims } from './podiumGeo';

/* ============================================================================
 * 4B Podium Urutkan: 3–5 objects of one kind in different sizes wait at the
 * back of the table; the child drags (or taps, then taps a place) them onto
 * a wooden podium with numbered paper places. "Garis Ukur Tinggi" draws a
 * parallel line at the top of every object on the podium, starting at a
 * little ruler post, so the child can check the order themself.
 * ========================================================================== */

const PODIUM_Z = 1.35;
const BACK_Z = -1.75;
const BOARD_H = 0.07;
const TARGET: [number, number, number] = [0, 0.55, -0.1];

function layout(kind: PodiumKind, sizes: number[]) {
  const maxW = Math.max(...sizes.map((s) => objDims(kind, s).w));
  const gap = Math.max(1.55, maxW * 0.9 + 0.36);
  const n = sizes.length;
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);
  return { gap, xs, span: n * gap };
}

/** Camera distance that keeps the whole row in view for a canvas aspect. */
function camDistance(span: number, aspect: number, fov = 24) {
  const half = THREE.MathUtils.degToRad(fov / 2);
  const needW = span + 2.2; // row + ruler post + tags
  const needH = 4.7; // back row → podium front, with tall objects
  return Math.max(needW / 2 / (Math.tan(half) * aspect), needH / 2 / Math.tan(half)) * 1.06;
}

const FitCamera: React.FC<{ span: number }> = ({ span }) => {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = 24;
    const d = camDistance(span, size.width / Math.max(1, size.height));
    const el = THREE.MathUtils.degToRad(37);
    cam.position.set(TARGET[0], TARGET[1] + Math.sin(el) * d, TARGET[2] + Math.cos(el) * d);
    cam.lookAt(...TARGET);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, span]);
  return null;
};

const ThingCard: React.FC<{ kind: 'kaleng' | 'kotak_susu'; h: number; w: number }> = ({ kind, h, w }) => {
  const tex = useTexture(stickerHref(kind));
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <mesh position={[0, h / 2, 0]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} transparent alphaTest={0.35} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** One object on the table / podium, animated towards its spot. */
const PodiumObject: React.FC<{
  i: number;
  kind: PodiumKind;
  size: number;
  home: [number, number];
  spot: [number, number] | null;
  picked: boolean;
  onDown: (i: number, e: ThreeEvent<PointerEvent>) => void;
  dragPos: React.MutableRefObject<{ i: number; x: number; z: number; active: boolean } | null>;
}> = ({ i, kind, size, home, spot, picked, onDown, dragPos }) => {
  const g = useRef<THREE.Group>(null);
  const { h, w } = objDims(kind, size);
  const target = spot ?? home;
  const baseY = spot ? BOARD_H : 0;
  useFrame((st, dt) => {
    const o = g.current;
    if (!o) return;
    const k = 1 - Math.exp(-dt * 9);
    const d = dragPos.current;
    if (d && d.active && d.i === i) {
      o.position.x += (d.x - o.position.x) * 0.6;
      o.position.z += (d.z - o.position.z) * 0.6;
      o.position.y += (0.35 - o.position.y) * k;
    } else {
      o.position.x += (target[0] - o.position.x) * k;
      o.position.z += (target[1] - o.position.z) * k;
      const y = baseY + (picked ? 0.22 + Math.sin(st.clock.elapsedTime * 4) * 0.05 : 0);
      o.position.y += (y - o.position.y) * k;
    }
  });
  const hitR = Math.max(0.45, w / 2 + 0.08);
  return (
    <group ref={g} position={[home[0], 0, home[1]]}>
      {isThingKind(kind) ? (
        <ThingCard kind={kind} h={h} w={w} />
      ) : (
        <SolidModel kind={kind} size={size} rotation={kind === 'balok' || kind === 'kubus' ? [0, -0.32, 0] : isLimas(kind) ? [0, -0.4, 0] : undefined} />
      )}
      {picked && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[hitR * 0.92, hitR * 1.12, 48]} />
          <meshBasicMaterial color="#facc15" transparent opacity={0.9} />
        </mesh>
      )}
      {/* generous invisible hit volume (≥ 56 px on screen) */}
      <mesh position={[0, Math.max(h, 0.9) / 2, 0]} onPointerDown={(e) => onDown(i, e)} onClick={(e) => e.stopPropagation()}>
        <cylinderGeometry args={[hitR, hitR, Math.max(h, 0.9) + 0.1, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

const Ruler: React.FC<{ x: number; z: number; top: number }> = ({ x, z, top }) => {
  const ticks = Math.floor(top / 0.25);
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[0.16, top, 0.08]} radius={0.02} position={[0, top / 2, 0]} castShadow>
        <meshStandardMaterial color="#fdfaf2" roughness={0.6} />
      </RoundedBox>
      {Array.from({ length: ticks }, (_, k) => (
        <mesh key={k} position={[0.03, (k + 1) * 0.25, 0.045]}>
          <boxGeometry args={[(k + 1) % 2 ? 0.07 : 0.12, 0.012, 0.005]} />
          <meshBasicMaterial color="#44403c" />
        </mesh>
      ))}
    </group>
  );
};

const PodiumWorld: React.FC = () => {
  const kind = useKelompok((s) => s.kind);
  const sizes = useKelompok((s) => s.sizes);
  const slots = useKelompok((s) => s.slots);
  const pick = useKelompok((s) => s.pick);
  const lines = useKelompok((s) => s.lines);
  const dir = useKelompok((s) => s.dir);
  const { camera, gl, raycaster, size } = useThree();
  const L = useMemo(() => layout(kind, sizes), [kind, sizes]);
  const dragPos = useRef<{ i: number; x: number; z: number; active: boolean } | null>(null);

  // back-row homes: a fixed mixed-up order across the table
  const homes = useMemo(() => sizes.map((_, i) => [L.xs[i], BACK_Z] as [number, number]), [sizes, L]);

  const slotOf = (i: number) => slots.indexOf(i);
  const slotVals = slots.map((o) => (o == null ? null : objDims(kind, sizes[o]).h));
  const br = firstBreak(slotVals, dir);

  const onDown = (i: number, e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const el = gl.domElement;
    const sx = e.nativeEvent.clientX;
    const sy = e.nativeEvent.clientY;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const groundAt = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.ray.intersectPlane(plane, hit) ? hit.clone() : null;
    };
    const st = { moved: false };
    const move = (ev: PointerEvent) => {
      if (!st.moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 9) st.moved = true;
      if (!st.moved) return;
      const p = groundAt(ev.clientX, ev.clientY);
      if (p) dragPos.current = { i, x: THREE.MathUtils.clamp(p.x, -L.span / 2 - 0.5, L.span / 2 + 0.5), z: THREE.MathUtils.clamp(p.z, BACK_Z - 0.6, PODIUM_Z + 0.9), active: true };
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = dragPos.current;
      dragPos.current = null;
      if (!st.moved) {
        const cur = kelompokStore.get().pick;
        // tapping an object on the podium while another is picked: swap into its place
        const s = slotOf(i);
        if (cur != null && cur !== i && s >= 0) putObject(cur, s);
        else pickObject(i);
        return;
      }
      void ev;
      if (!d) return;
      if (d.z > (PODIUM_Z + BACK_Z) / 2) {
        let best = 0;
        L.xs.forEach((x, k) => {
          if (Math.abs(x - d.x) < Math.abs(L.xs[best] - d.x)) best = k;
        });
        putObject(i, best);
      } else putObject(i, null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const tapPlace = (k: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const cur = kelompokStore.get().pick;
    if (cur != null) putObject(cur, k);
  };

  const boardW = L.span + 0.2;
  // keep labels about the same size on screen however wide the row is
  const ls = Math.max(0.85, camDistance(L.span + 0.8, size.width / Math.max(1, size.height)) / 12.5);
  const rulerX = -boardW / 2 - 0.3;
  const maxH = Math.max(...sizes.map((s) => objDims(kind, s).h));
  // line tags at the right end, nudged apart so close heights stay readable
  const tagYs: number[] = [];
  {
    const ys = slots.map((o, k) => ({ k, y: o == null ? -1 : BOARD_H + objDims(kind, sizes[o]).h })).filter((t) => t.y >= 0);
    ys.sort((a, b) => a.y - b.y);
    const minGap = 0.36 * ls;
    let prev = -Infinity;
    for (const t of ys) {
      const y = Math.max(t.y, prev + minGap);
      tagYs[t.k] = y;
      prev = y;
    }
  }
  const small = dir === 'naik' ? 'Terkecil' : 'Terbesar';
  const big = dir === 'naik' ? 'Terbesar' : 'Terkecil';

  return (
    <>
      <FitCamera span={L.span + 0.8} />
      {/* table catcher: tap empty table → put the picked object back */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0005, 0]}
        onClick={(e) => {
          e.stopPropagation();
          const cur = kelompokStore.get().pick;
          if (cur == null) return;
          if (slotOf(cur) >= 0 && e.point.z < (PODIUM_Z + BACK_Z) / 2) putObject(cur, null);
          else pickObject(null);
        }}
      >
        <planeGeometry args={[30, 20]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* the podium: a wooden board with numbered paper places */}
      <RoundedBox args={[boardW, BOARD_H, 1.5]} radius={0.03} position={[0, BOARD_H / 2, PODIUM_Z]} receiveShadow castShadow>
        <meshStandardMaterial color="#b98a55" roughness={0.72} />
      </RoundedBox>
      {L.xs.map((x, k) => (
        <group key={k} position={[x, BOARD_H + 0.004, PODIUM_Z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={tapPlace(k)} receiveShadow>
            <planeGeometry args={[L.gap - 0.18, 1.3]} />
            <meshStandardMaterial color={pick != null && slots[k] == null ? '#fde68a' : '#fbfaf6'} roughness={0.9} emissive={pick != null && slots[k] == null ? '#facc15' : '#000000'} emissiveIntensity={pick != null && slots[k] == null ? 0.22 : 0} />
          </mesh>
          <Label3D kind="badge" text={String(k + 1)} position={[0, 0.1, 0.56]} height={0.34 * ls} color={slots[k] != null && lines ? LINE_COLORS[k] : '#57534e'} />
        </group>
      ))}
      {/* direction arrow along the front edge */}
      <group position={[0, 0.02, PODIUM_Z + 0.98]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[boardW - 1.2, 0.02, 0.06]} />
          <meshBasicMaterial color="#57534e" />
        </mesh>
        <mesh position={[(boardW - 1.2) / 2 + 0.12, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.14, 0.3, 3]} />
          <meshBasicMaterial color="#57534e" />
        </mesh>
        <Label3D text={small} position={[-boardW / 2 + 0.2, 0.18, 0]} height={0.32 * ls} />
        <Label3D text={big} position={[boardW / 2 + 0.1, 0.18, 0]} height={0.32 * ls} />
      </group>

      {/* waiting spots at the back */}
      {homes.map((h, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[h[0], 0.002, h[1]]}>
          <ringGeometry args={[0.5, 0.54, 40]} />
          <meshBasicMaterial color="#7c5a2e" transparent opacity={slotOf(i) >= 0 ? 0.16 : 0} />
        </mesh>
      ))}

      {sizes.map((s, i) => {
        const k = slotOf(i);
        return <PodiumObject key={`${kind}-${i}-${s}`} i={i} kind={kind} size={s} home={homes[i]} spot={k >= 0 ? [L.xs[k], PODIUM_Z] : null} picked={pick === i} onDown={onDown} dragPos={dragPos} />;
      })}

      {/* Garis Ukur Tinggi */}
      {lines && (
        <group>
          <Ruler x={rulerX} z={PODIUM_Z} top={maxH + BOARD_H + 0.25} />
          {slots.map((o, k) => {
            if (o == null) return null;
            const tagY = tagYs[k];
            const y = BOARD_H + objDims(kind, sizes[o]).h + 0.006;
            const hot = br != null && (k === br || k === br + 1);
            return (
              <group key={k}>
                <Line points={[[rulerX, y, PODIUM_Z], [boardW / 2 + 0.05, y, PODIUM_Z]]} color={LINE_COLORS[k]} lineWidth={hot ? 4.2 : 2.8} dashed dashSize={0.14} gapSize={0.08} />
                {Math.abs(tagY - y) > 0.02 && <Line points={[[boardW / 2 + 0.05, y, PODIUM_Z], [boardW / 2 + 0.12 * ls, tagY, PODIUM_Z]]} color={LINE_COLORS[k]} lineWidth={2} />}
                <Label3D kind="badge" text={String(k + 1)} position={[boardW / 2 + 0.26 * ls, tagY, PODIUM_Z]} height={0.3 * ls} color={LINE_COLORS[k]} />
              </group>
            );
          })}
        </group>
      )}
    </>
  );
};

export const PodiumScene: React.FC = () => {
  const kind = useKelompok((s) => s.kind);
  const dir = useKelompok((s) => s.dir);
  const pick = useKelompok((s) => s.pick);
  return (
    <Table3D
      target={TARGET}
      fov={30}
      liveShadows
      overlay={
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2">
          <div className="paper-taped relative font-hand whitespace-nowrap rounded-sm bg-white px-4 py-1.5 text-[20px] font-bold text-slate-800 shadow-md">
            {pick != null ? 'Sekarang ketuk tempat bernomor di podium' : `Urutkan ${isThingKind(kind) ? 'benda' : SOLID[kind].name.toLowerCase()}: ${DIR_LABEL[dir]}`}
          </div>
        </div>
      }
    >
      <Suspense fallback={null}>
        <PodiumWorld />
      </Suspense>
    </Table3D>
  );
};
