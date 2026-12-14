import React, { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/* ============================================================================
 * Screen-space labels anchored to 3D points.
 *
 * Instead of one React root per label (drei <Html>, which races with scene
 * switches under React 19), every <Label3D> inside the Canvas only drops an
 * anchor Object3D and registers its props. A single <LabelLayer> outside the
 * Canvas renders all labels, and <LabelProjector> (inside the Canvas) moves
 * them every frame by projecting the anchors — respecting parent transforms,
 * parent visibility and the camera view offset.
 * ========================================================================== */

export interface Label3DProps {
  position: [number, number, number];
  title: string;
  sub?: string;
  color?: string;
  side?: 'left' | 'right' | 'center';
  active?: boolean;
  onClick?: () => void;
  small?: boolean;
}

interface Entry {
  props: Label3DProps;
  anchor: THREE.Object3D | null;
}

const entries = new Map<string, Entry>();
const elements = new Map<string, HTMLDivElement>();
let version = 0;
const listeners = new Set<() => void>();
const emit = () => {
  version++;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Anchor + registration (render inside the Canvas). */
export const Label3D: React.FC<Label3DProps> = (props) => {
  const id = useId();
  const anchor = useRef<THREE.Group>(null);
  const onClick = useRef(props.onClick);
  onClick.current = props.onClick;
  const key = JSON.stringify({ ...props, onClick: !!props.onClick });
  useLayoutEffect(() => {
    entries.set(id, { props: { ...props, onClick: props.onClick ? () => onClick.current?.() : undefined }, anchor: anchor.current });
    emit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, key]);
  useEffect(
    () => () => {
      entries.delete(id);
      emit();
    },
    [id],
  );
  return <group ref={anchor} position={props.position} />;
};

const v = new THREE.Vector3();

function visibleInTree(o: THREE.Object3D) {
  let cur: THREE.Object3D | null = o;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

/** Moves the overlay labels each frame (render inside the Canvas). */
export const LabelProjector: React.FC = () => {
  useFrame(({ camera, size }) => {
    entries.forEach((e, id) => {
      const el = elements.get(id);
      if (!el || !e.anchor) return;
      e.anchor.getWorldPosition(v);
      v.project(camera);
      const show = v.z < 1 && v.z > -1 && visibleInTree(e.anchor);
      el.style.visibility = show ? 'visible' : 'hidden';
      if (!show) return;
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });
  });
  return null;
};

/** Overlay with all labels (render once, outside the Canvas). */
export const LabelLayer: React.FC = () => {
  useSyncExternalStore(subscribe, () => version);
  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {Array.from(entries.entries()).map(([id, e]) => (
        <LabelView key={id} id={id} {...e.props} />
      ))}
    </div>
  );
};

const LabelView: React.FC<Label3DProps & { id: string }> = ({ id, title, sub, color = '#0f172a', side = 'right', active, onClick, small }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    elements.set(id, el);
    return () => {
      if (elements.get(id) === el) elements.delete(id);
    };
  }, [id]);
  return (
    <div ref={ref} className="absolute left-0 top-0" style={{ visibility: 'hidden', willChange: 'transform' }}>
      <div
        onClick={onClick}
        className={`flex items-center ${side === 'left' ? '-translate-x-full flex-row-reverse' : side === 'center' ? '-translate-x-1/2' : ''} -translate-y-1/2 select-none`}
        style={{ cursor: onClick ? 'pointer' : 'default', pointerEvents: onClick ? 'auto' : 'none' }}
      >
        {side !== 'center' && <span className="h-[2px] w-6 shrink-0" style={{ background: color }} />}
        <span
          className={`whitespace-nowrap rounded-xl border bg-white/92 shadow-md backdrop-blur ${small ? 'px-2 py-0.5' : 'px-2.5 py-1'} ${active ? 'ring-2' : ''}`}
          style={{ borderColor: `${color}55`, ['--tw-ring-color' as string]: color }}
        >
          <span className={`block font-bold leading-tight ${small ? 'text-[11px]' : 'text-[13px]'}`} style={{ color }}>
            {title}
          </span>
          {sub && <span className={`block leading-tight text-slate-500 ${small ? 'text-[10px]' : 'text-[11px]'}`}>{sub}</span>}
        </span>
      </div>
    </div>
  );
};
