import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { FlatCard3D, SolidModel, solidDims, solidEdges } from '../../three/Solid3D';
import { Table3D } from '../../three/Table3D';
import { SOLID, isLimas, limasN, type SolidId } from '../../../math/solids';
import { FLAT } from '../../../math/shapes';
import { isSolid, itemName, pairMode, topLook, type ItemId } from '../../../math/banding';
import { useBanding, type BandingView } from '../../../store/bandingStore';
import { CameraRig, Label, PaperMat, Wood, type Shot } from './rig';

/* ============================================================================
 * 2A Meja Banding Berdampingan: two turntables (Kiri vs Kanan) on the oak
 * table. A flat shape lies on its mat like a paper cut-out; a solid stands
 * on the other. Drag on either half to turn that stage. The camera glides to
 * table level (Lihat dari Samping: the paper is as thin as a line, the solid
 * has thickness) or straight above (kubus looks like persegi, bola like
 * lingkaran).
 * ========================================================================== */

const STAGE_X = 2.3;
const MAT_R = 1.62;
const TOP = 0.1; // mat top height
const START_YAW = 0.42;

const SHOTS: Record<BandingView, Shot> = {
  miring: { target: [0, 0.5, 0.1], elev: 25, halfW: 4.3, halfH: 2.0, shiftY: 0.07 },
  samping: { target: [0, 0.14, 0], elev: 0.4, halfW: 4.5, halfH: 1.5, shiftY: 0.2 },
  atas: { target: [0, 0, 0.05], elev: 89.5, halfW: 4.2, halfH: 2.5, shiftY: 0.1, fov: 12 },
};

/** Size used on the stage for each item (twins share their face size). */
function stageSize(id: ItemId, other?: ItemId): number {
  if (id === 'balok' || id === 'persegi_panjang') return 1.02;
  // a persegi next to a limas segiempat matches its square base
  if (id === 'persegi' && other === 'limas_segiempat') return 0.62 * 1.2 * Math.SQRT2;
  return 1.2;
}

const SIDE_TINT = ['#38bdf8', '#f472b6'];

/* -------------------------------------------------------------- tags */

const Tag: React.FC<{ position: [number, number, number]; color: string; children: React.ReactNode }> = ({ position, color, children }) => (
  <Label position={position} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
    <div className="whitespace-nowrap rounded-lg px-2.5 py-1 text-[15px] font-extrabold text-white shadow-md" style={{ background: color, boxShadow: '0 2px 6px rgba(0,0,0,0.25)' }}>
      {children}
    </div>
  </Label>
);

const LONG = '#e11d48';
const SHORT = '#0284c7';

/** Box with edges coloured by length (Kubus vs Balok). */
const BoxEdges: React.FC<{ kind: 'kubus' | 'balok'; size: number }> = ({ kind, size }) => {
  const { w, h, d } = solidDims(kind, size);
  const edges = useMemo(() => solidEdges(kind, size), [kind, size]);
  return (
    <group position={[0, h / 2, 0]}>
      {edges.map((pts, i) => {
        const len = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]);
        const long = kind === 'balok' && len > w * 0.9;
        return <Line key={i} points={pts} color={long ? LONG : SHORT} lineWidth={4.2} />;
      })}
      {kind === 'kubus' ? (
        <Tag position={[0, -h / 2, d / 2 + 0.02]} color={SHORT}>
          sama panjang
        </Tag>
      ) : (
        <>
          <Tag position={[0, -h / 2, d / 2 + 0.02]} color={LONG}>
            panjang
          </Tag>
          <Tag position={[w / 2 + 0.02, 0, d / 2]} color={SHORT}>
            pendek
          </Tag>
        </>
      )}
    </group>
  );
};

/* -------------------------------------------------------------- one item */

const StageItem: React.FC<{ id: ItemId; other: ItemId; mode: 'plain' | 'edges' | 'faces' | 'apex' }> = ({ id, other, mode }) => {
  const s = stageSize(id, other);
  const t = useRef(0);
  const apex = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    t.current += dt;
    if (apex.current) apex.current.scale.setScalar(1 + 0.25 * Math.sin(t.current * 4));
  });
  if (!isSolid(id)) {
    const f = FLAT[id];
    return <FlatCard3D shape={id} size={s} color={f.color} thickness={0.018} position={[0, TOP + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} />;
  }
  const solid = id as SolidId;
  const dims = solidDims(solid, s);
  if (mode === 'edges' && (solid === 'kubus' || solid === 'balok')) {
    return (
      <group position={[0, TOP, 0]}>
        <SolidModel kind={solid} size={s} edges={false} />
        <BoxEdges kind={solid} size={s} />
      </group>
    );
  }
  if (mode === 'faces' || mode === 'apex') {
    const flats = SOLID[solid].sisiDatar;
    const pointed = solid === 'kerucut' || isLimas(solid);
    const apexIndex = isLimas(solid) ? limasN(solid) : 0;
    const note = solid === 'tabung' ? ': atas & bawah' : solid === 'kerucut' ? (mode === 'apex' ? ' + 1 lengkung' : ': alas') : '';
    return (
      <group position={[0, TOP, 0]}>
        <SolidModel kind={solid} size={s} showFaces vertices={pointed} litVertex={pointed ? apexIndex : null} />
        {pointed && (
          <>
            <mesh ref={apex} position={[0, dims.h, 0]}>
              <sphereGeometry args={[0.11, 20, 12]} />
              <meshStandardMaterial color="#e11d48" emissive="#e11d48" emissiveIntensity={0.5} transparent opacity={0.45} />
            </mesh>
            <Tag position={[0, dims.h + 0.28, 0]} color="#e11d48">
              titik puncak
            </Tag>
          </>
        )}
        <Tag position={[0, 0.05, dims.d / 2 + 0.05]} color="#2563eb">
          {flats} sisi datar{note}
        </Tag>
      </group>
    );
  }
  return <SolidModel kind={solid} size={s} position={[0, TOP, 0]} />;
};

/* -------------------------------------------------------------- turntable */

const Turntable: React.FC<{ x: number; tint: string; groupRef: React.RefObject<THREE.Group | null>; children: React.ReactNode }> = ({ x, tint, groupRef, children }) => (
  <group position={[x, 0, 0]}>
    <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[MAT_R, MAT_R + 0.04, 0.09, 72]} />
      <Wood repeat={[1.2, 3]} />
    </mesh>
    <group ref={groupRef}>
      <mesh position={[0, 0.093, 0]} receiveShadow>
        <cylinderGeometry args={[MAT_R - 0.1, MAT_R - 0.1, 0.006, 72]} />
        <PaperMat />
      </mesh>
      <mesh position={[0, 0.0975, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[MAT_R - 0.2, MAT_R - 0.14, 72]} />
        <meshStandardMaterial color={tint} roughness={0.8} />
      </mesh>
      {/* little notch so the turn is visible */}
      <mesh position={[0, 0.098, MAT_R - 0.32]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.07, 24]} />
        <meshStandardMaterial color={tint} roughness={0.8} />
      </mesh>
      {children}
    </group>
  </group>
);

/** Drag on the left / right half of the canvas to turn that stage (inertia). */
const useStageSpin = (refs: Array<React.RefObject<THREE.Group | null>>, resetKey: string, autoSpin: boolean) => {
  const { gl } = useThree();
  const st = useRef([0, 1].map(() => ({ yaw: START_YAW, v: 0 })));
  const drag = useRef<{ side: number; lx: number; id: number } | null>(null);
  useEffect(() => {
    st.current.forEach((s) => {
      s.yaw = START_YAW;
      s.v = 0;
    });
  }, [resetKey]);
  useEffect(() => {
    const el = gl.domElement;
    const down = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      drag.current = { side: e.clientX - r.left < r.width / 2 ? 0 : 1, lx: e.clientX, id: e.pointerId };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.lx;
      d.lx = e.clientX;
      const s = st.current[d.side];
      s.v = dx * 0.012;
      s.yaw += s.v;
    };
    const up = () => {
      drag.current = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [gl]);
  useFrame((_, dt) => {
    st.current.forEach((s, i) => {
      const dragging = drag.current?.side === i;
      if (!dragging) {
        s.yaw += s.v;
        s.v *= Math.pow(0.03, dt);
        if (autoSpin && Math.abs(s.v) < 0.003) s.yaw += dt * 0.45;
      }
      const g = refs[i].current;
      if (g) g.rotation.y = s.yaw;
    });
  });
};

const Stages: React.FC<{ left: ItemId; right: ItemId; spin: boolean; poseNonce: number }> = ({ left, right, spin, poseNonce }) => {
  const l = useRef<THREE.Group>(null);
  const r = useRef<THREE.Group>(null);
  useStageSpin([l, r], `${left}-${right}-${poseNonce}`, spin);
  const mode = pairMode(left, right);
  return (
    <>
      <Turntable x={-STAGE_X} tint={SIDE_TINT[0]} groupRef={l}>
        <StageItem id={left} other={right} mode={mode} />
      </Turntable>
      <Turntable x={STAGE_X} tint={SIDE_TINT[1]} groupRef={r}>
        <StageItem id={right} other={left} mode={mode} />
      </Turntable>
    </>
  );
};

/* -------------------------------------------------------------- overlay */

const kindLabel = (id: ItemId) => (isSolid(id) ? 'Bangun ruang · 3D' : 'Bangun datar · 2D');

/** What a thing looks like in a view (caption under each stage). */
function viewCaption(id: ItemId, view: BandingView): string | null {
  if (view === 'samping') return isSolid(id) ? 'Punya tebal: berisi' : 'Tipis seperti kertas: datar';
  if (view === 'atas') {
    if (!isSolid(id)) return `Tetap ${itemName(id)}`;
    return `Dari atas seperti ${topLook(id)}`;
  }
  return null;
}

const NameCard: React.FC<{ id: ItemId; side: 0 | 1 }> = ({ id, side }) => (
  <div className="pointer-events-none absolute top-5 flex justify-center" style={{ left: side === 0 ? '4%' : '54%', width: '42%' }}>
    <div className="relative rounded-md bg-white px-4 pb-2 pt-3 text-center shadow-[0_2px_3px_rgba(20,20,19,0.12),0_10px_18px_-10px_rgba(20,20,19,0.35)]" style={{ transform: `rotate(${side ? 1.2 : -1.2}deg)`, ['--tape' as string]: side ? 'rgba(244,114,182,0.72)' : 'rgba(56,189,248,0.72)' }}>
      <span className="paper-tape" />
      <div className="text-[12px] font-bold uppercase tracking-wide" style={{ color: side ? '#db2777' : '#0284c7' }}>
        {side ? 'Kanan' : 'Kiri'}
      </div>
      <div className="font-hand text-[26px] font-bold leading-none text-slate-900">{itemName(id)}</div>
      <div className="mt-1 text-[13px] font-semibold text-slate-600">{kindLabel(id)}</div>
    </div>
  </div>
);

const Caption: React.FC<{ text: string; side: 0 | 1 }> = ({ text, side }) => (
  <div className="pointer-events-none absolute bottom-4 flex justify-center" style={{ left: side === 0 ? '4%' : '54%', width: '42%' }}>
    <div key={text} className="notice-bounce rounded-lg border-2 bg-white/95 px-4 py-2 text-[17px] font-extrabold text-slate-900 shadow-md" style={{ borderColor: side ? '#f472b6' : '#38bdf8' }}>
      {text}
    </div>
  </div>
);

const MejaOverlay: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const view = useBanding((s) => s.view);
  const cl = viewCaption(left, view);
  const cr = viewCaption(right, view);
  return (
    <>
      <NameCard id={left} side={0} />
      <NameCard id={right} side={1} />
      <div className="pointer-events-none absolute left-1/2 top-9 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-white text-[17px] font-black text-slate-800 shadow-md ring-2 ring-[var(--mod)]">vs</div>
      {cl && <Caption text={cl} side={0} />}
      {cr && <Caption text={cr} side={1} />}
      {!cl && (
        <div className="font-hand pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[18px] text-slate-700/90">Seret di kiri atau kanan untuk memutar</div>
      )}
    </>
  );
};

export const MejaBanding: React.FC = () => {
  const left = useBanding((s) => s.left);
  const right = useBanding((s) => s.right);
  const view = useBanding((s) => s.view);
  const spin = useBanding((s) => s.spin);
  const poseNonce = useBanding((s) => s.poseNonce);
  return (
    <Table3D overlay={<MejaOverlay />} shadowSize={12}>
      <CameraRig shot={SHOTS[view]} speed={2.4} />
      <Stages left={left} right={right} spin={spin} poseNonce={poseNonce} />
    </Table3D>
  );
};
