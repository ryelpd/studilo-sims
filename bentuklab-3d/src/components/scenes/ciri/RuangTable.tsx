import React, { useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Hand } from 'lucide-react';
import { Table3D, Turntable } from '../../three/Table3D';
import { SolidModel, limasPoints, solidDims, solidEdges, solidVertices } from '../../three/Solid3D';
import { StickerImg } from '../../kit/sticker';
import { FACE_COLOR, SOLID, examplesOf, isLimas, type SolidId } from '../../../math/solids';
import { countedFaceType, faceOrder, hasNet, netSentence, solidCountSentence, type SolidCount } from '../../../math/ciri';
import { useCiri } from '../../../store/ciriStore';
import { NetModel } from './Nets3D';

/* ============================================================================
 * Sub-Lab 1B "Inspektor Bangun Ruang": the chosen solid floats over the oak
 * table on a turntable (drag to turn it 360°). Sorot Sisi colours flat faces
 * blue and curved faces orange and counts them; Hitung Rusuk / Titik Sudut
 * light edges and corners one by one with number badges; Buka Jaring unfolds
 * the net on the table. Everyday stickers stand beside it as paper cards.
 * ========================================================================== */

type V3 = [number, number, number];
const SIZE: Partial<Record<SolidId, number>> = { kubus: 1.45, balok: 1.3, tabung: 1.4, kerucut: 1.5, bola: 1.55 };
/** limas and anything new */
const sizeOf = (id: SolidId) => SIZE[id] ?? 1.4;
const SX = -0.55;
const TARGET: V3 = [-0.1, 0.75, 0];
const DIR = (() => {
  const v = [0, 4.5, 9];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l) as V3;
})();
const FOV = 30;

/** Places the camera so a halfW × halfH window around the target always fits the canvas. */
const FitCamera: React.FC<{ halfW: number; halfH: number }> = ({ halfW, halfH }) => {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const tan = Math.tan(((FOV / 2) * Math.PI) / 180);
    const aspect = size.width / Math.max(1, size.height);
    const dist = Math.max(halfH / tan, halfW / (tan * aspect));
    camera.position.set(TARGET[0] + DIR[0] * dist, TARGET[1] + DIR[1] * dist, TARGET[2] + DIR[2] * dist);
    camera.lookAt(...TARGET);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, halfW, halfH]);
  return null;
};

/* ---------------------------------------------------------------- badges */

const push = (p: V3, by: number): V3 => {
  const l = Math.hypot(p[0], p[1], p[2]) || 1;
  return [p[0] + (p[0] / l) * by, p[1] + (p[1] / l) * by, p[2] + (p[2] / l) * by];
};

function faceSpots(kind: SolidId, size: number): V3[] {
  const { w, h, d, r } = solidDims(kind, size);
  const o = 0.26;
  // the bottom face hides under the solid: its badge hangs lower so it shows below the outline
  const lo = 0.66;
  if (isLimas(kind)) {
    // centre of each triangle, pushed out; then the base (alas) below
    const { base, apex } = limasPoints(kind, size);
    const tris = base.map((a, i) => {
      const b = base[(i + 1) % base.length];
      return push([(a[0] + b[0] + apex[0]) / 3, (a[1] + b[1] + apex[1]) / 3, (a[2] + b[2] + apex[2]) / 3], o);
    });
    return [...tris, [0, -h / 2 - lo, 0]];
  }
  switch (kind) {
    case 'kubus':
    case 'balok':
      return [[w / 2 + o, 0, 0], [-w / 2 - o, 0, 0], [0, h / 2 + o, 0], [0, -h / 2 - lo, 0], [0, 0, d / 2 + o], [0, 0, -d / 2 - o]];
    case 'tabung':
      return [[0, 0, r + o], [0, h / 2 + o, 0], [0, -h / 2 - lo, 0]];
    case 'kerucut':
      return [[0, -h * 0.05, r * 0.55 + o + 0.1], [0, -h / 2 - lo, 0]];
    default:
      return [[0, 0, r + o]];
  }
}

function edgeSpots(kind: SolidId, size: number): V3[] {
  const { h, r } = solidDims(kind, size);
  if (kind === 'tabung') return [[0, -h / 2, r + 0.24], [0, h / 2, r + 0.24]];
  if (kind === 'kerucut') return [[0, -h / 2, r + 0.24]];
  return solidEdges(kind, size).map(([a, b]) => push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], 0.24));
}

const vertexSpots = (kind: SolidId, size: number): V3[] => solidVertices(kind, size).map((p) => (kind === 'kerucut' ? [p[0], p[1] + 0.3, p[2]] : push(p, 0.26)));

const Badge3D: React.FC<{ position: V3; n: number; color: string; current: boolean; tag?: string }> = ({ position, n, color, current, tag }) => (
  <Html position={position} center zIndexRange={[40, 10]} style={{ pointerEvents: 'none' }}>
    {tag && (
      <div className="font-hand absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-1.5 text-[16px] font-bold leading-tight shadow" style={{ color }}>
        {tag}
      </div>
    )}
    <div
      className={`flex items-center justify-center rounded-full bg-white font-extrabold tabular-nums shadow-md transition-transform ${current ? 'scale-125' : ''}`}
      style={{ width: 38, height: 38, fontSize: 21, color, border: `3px solid ${color}`, boxShadow: current ? `0 0 0 6px ${color}33, 0 2px 6px rgba(0,0,0,.25)` : undefined }}
    >
      {n}
    </div>
  </Html>
);

/* ---------------------------------------------------------------- the solid */

const Inspector3D: React.FC = () => {
  const solid = useCiri((s) => s.solid);
  const showFaces = useCiri((s) => s.showFaces);
  const count = useCiri((s) => s.count);
  const net = useCiri((s) => s.net) && hasNet(solid);
  const size = sizeOf(solid);
  const dims = solidDims(solid, size);
  const t = useRef(net ? 1 : 0);
  const [phase, setPhase] = useState<'solid' | 'net'>(net ? 'net' : 'solid');
  const [open, setOpen] = useState(net);
  const shownKind = useRef(solid);
  if (shownKind.current !== solid) {
    shownKind.current = solid;
    t.current = 0;
  }
  useFrame((_, dt) => {
    const goal = net ? 1 : 0;
    if (t.current !== goal) {
      const step = dt / 1.6;
      t.current = goal > t.current ? Math.min(goal, t.current + step) : Math.max(goal, t.current - step);
    }
    const ph = net || t.current > 0.001 ? 'net' : 'solid';
    if (ph !== phase) setPhase(ph);
    const o = t.current > 0.97;
    if (o !== open) setOpen(o);
  });

  const kind = count?.kind as SolidCount | undefined;
  const cur = count && !count.done ? count.upto - 1 : -1;
  const order = faceOrder(solid);
  const litFace = kind === 'sisi' && cur >= 0 ? order[cur] : null;
  const litEdge = kind === 'rusuk' && cur >= 0 ? cur : null;
  const litVertex = kind === 'titik' && cur >= 0 ? cur : null;
  const upto = count?.upto ?? 0;

  const faces = faceSpots(solid, size);
  const edges = edgeSpots(solid, size);
  const verts = vertexSpots(solid, size);

  if (phase === 'net') {
    return <NetModel kind={solid} size={size} t={t} faces={showFaces} position={[SX, 0, -1.25]} maxX={4.2} maxZ={4.2} open={open} />;
  }

  return (
    <Turntable resetKey={solid} position={[SX, dims.h / 2 + 0.32, 0]} start={[0.3, 0.62]}>
      <SolidModel kind={solid} size={size} anchor="center" showFaces={showFaces} litFace={litFace} litEdge={litEdge} vertices={kind === 'titik' || solid === 'kerucut' || isLimas(solid)} litVertex={litVertex} />
      {kind === 'sisi' &&
        Array.from({ length: upto }, (_, i) => {
          const fi = order[i];
          const type = countedFaceType(solid, i);
          return <Badge3D key={`f${i}`} position={faces[fi]} n={i + 1} color={FACE_COLOR[type]} current={i === cur} />;
        })}
      {kind === 'rusuk' && Array.from({ length: upto }, (_, i) => <Badge3D key={`e${i}`} position={edges[i]} n={i + 1} color="#a16207" current={i === cur} />)}
      {kind === 'titik' && Array.from({ length: upto }, (_, i) => <Badge3D key={`v${i}`} position={verts[i]} n={i + 1} color="#e11d48" current={i === cur} tag={(isLimas(solid) && i === verts.length - 1) || solid === 'kerucut' ? 'titik puncak' : undefined} />)}
    </Turntable>
  );
};

/* ---------------------------------------------------------------- HTML overlay */

const Overlay: React.FC = () => {
  const solid = useCiri((s) => s.solid);
  const count = useCiri((s) => s.count);
  const netOn = useCiri((s) => s.net);
  const showFaces = useCiri((s) => s.showFaces);
  const things = examplesOf(solid).slice(0, 3);
  let line: string | null = null;
  if (count?.done) line = solidCountSentence(solid, count.kind as SolidCount);
  else if (netOn) line = netSentence(solid);
  return (
    <>
      {/* name slip */}
      <div className="absolute left-5 top-4 rotate-[-1.5deg] rounded-md bg-white px-4 pb-2 pt-3 shadow-[0_2px_6px_rgba(60,40,10,.18)] paper-taped" style={{ pointerEvents: 'none' }}>
        <div className="font-hand text-[34px] font-bold leading-none text-slate-900">
          <span className="relative">
            <span className="absolute inset-x-[-4px] bottom-0.5 h-3 rounded bg-sky-300/50" />
            <span className="relative">{SOLID[solid].name}</span>
          </span>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[14px] font-semibold text-slate-500">
          <Hand className="h-4 w-4" /> geser untuk memutar 360°
        </div>
        {showFaces && (
          <div className="mt-1.5 flex gap-2 text-[13px] font-bold">
            <span className="flex items-center gap-1" style={{ color: FACE_COLOR.datar }}>
              <span className="h-3.5 w-3.5 rounded-sm" style={{ background: FACE_COLOR.datar }} /> datar
            </span>
            <span className="flex items-center gap-1" style={{ color: FACE_COLOR.lengkung }}>
              <span className="h-3.5 w-3.5 rounded-sm" style={{ background: FACE_COLOR.lengkung }} /> lengkung
            </span>
          </div>
        )}
      </div>

      {/* everyday things */}
      <div className="absolute right-4 top-1/2 flex -translate-y-1/2 flex-col items-center gap-3" style={{ pointerEvents: 'none' }}>
        <div className="font-hand text-[19px] font-bold text-slate-800 drop-shadow-[0_1px_0_rgba(255,255,255,.7)]">Benda nyata</div>
        {!things.length && (
          <div className="paper-taped relative w-[118px] rotate-[-2deg] rounded-md bg-white px-2 pb-2 pt-3 text-center shadow-[0_2px_6px_rgba(60,40,10,.2)]">
            <div className="font-hand text-[16px] font-bold leading-tight text-slate-700">contoh: hiasan atap</div>
          </div>
        )}
        {things.map((th, i) => (
          <div key={th.id} className="paper-taped relative flex w-[118px] flex-col items-center rounded-md bg-white px-2 pb-1.5 pt-2.5 shadow-[0_2px_6px_rgba(60,40,10,.2)]" style={{ transform: `rotate(${[-2.5, 2, -1][i]}deg)` }}>
            <StickerImg id={th.id} className="h-[72px] w-[72px]" title={th.name} />
            <div className="font-hand mt-0.5 text-center text-[16px] font-bold leading-tight text-slate-800">{th.name}</div>
          </div>
        ))}
      </div>

      {/* what the narrator just said */}
      {line && (
        <div className="absolute bottom-2 left-[38%] w-max max-w-[62%] -translate-x-1/2 rotate-[-0.8deg] rounded-md bg-white px-3 py-1.5 shadow-[0_2px_6px_rgba(60,40,10,.2)]" style={{ pointerEvents: 'none' }}>
          <div className="font-hand text-center text-[19px] font-bold leading-snug text-slate-900">{line}</div>
        </div>
      )}
    </>
  );
};

export const RuangTable: React.FC = () => {
  return (
    <Table3D camera={[TARGET[0], 5.2, 9]} target={TARGET} fov={FOV} liveShadows overlay={<Overlay />}>
      <FitCamera halfW={3.05} halfH={1.95} />
      <Inspector3D />
    </Table3D>
  );
};
