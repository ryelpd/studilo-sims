import React, { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useUi } from '../../store/uiStore';

/* ============================================================================
 * Screen-space 3D callout labels rendered in a single DOM layer outside the
 * R3F Canvas (avoids React 19 <Html> root races) with everyday + IPA support.
 * ========================================================================== */

export interface Label3DProps {
  position: [number, number, number];
  /** Everyday Indonesian name (ramah anak SD) */
  title: string;
  /** Scientific IPA term (optional, toggled via LabelMode) */
  ipa?: string;
  /** Short extra detail line */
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

export const Label3D: React.FC<Label3DProps> = (props) => {
  const id = useId();
  const anchor = useRef<THREE.Group>(null);
  const onClick = useRef(props.onClick);
  onClick.current = props.onClick;
  const key = JSON.stringify({ ...props, onClick: !!props.onClick });
  useLayoutEffect(() => {
    entries.set(id, {
      props: { ...props, onClick: props.onClick ? () => onClick.current?.() : undefined },
      anchor: anchor.current,
    });
    emit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, key]);
  useEffect(
    () => () => {
      entries.delete(id);
      emit();
    },
    [id]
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

export const LabelLayer: React.FC = () => {
  useSyncExternalStore(subscribe, () => version);
  const showHud = useUi((s) => s.showHud);
  if (!showHud) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {Array.from(entries.entries()).map(([id, e]) => (
        <LabelView key={id} id={id} {...e.props} />
      ))}
    </div>
  );
};

const LabelView: React.FC<Label3DProps & { id: string }> = ({
  id,
  title,
  ipa,
  sub,
  color = '#222120',
  side = 'center',
  active,
  onClick,
  small,
}) => {
  const labelMode = useUi((s) => s.labelMode);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    elements.set(id, el);
    return () => {
      if (elements.get(id) === el) elements.delete(id);
    };
  }, [id]);

  const primaryText = labelMode === 'ipa' && ipa ? ipa : title;
  const secondaryIpa = labelMode === 'both' && ipa && ipa !== title ? ipa : undefined;

  return (
    <div ref={ref} className="absolute left-0 top-0" style={{ visibility: 'hidden', willChange: 'transform' }}>
      <div
        onClick={onClick}
        className={`flex items-center ${side === 'left' ? '-translate-x-full flex-row-reverse' : side === 'center' ? '-translate-x-1/2' : ''} -translate-y-1/2 select-none`}
        style={{ cursor: onClick ? 'pointer' : 'default', pointerEvents: onClick ? 'auto' : 'none' }}
      >
        {side !== 'center' && <span className="h-[2px] w-5 shrink-0" style={{ background: color }} />}
        <span
          className={`whitespace-nowrap rounded-lg border bg-white/95 shadow-sm transition ${small ? 'px-2 py-0.5' : 'px-2.5 py-1'} ${active ? 'ring-2' : ''} ${onClick ? 'hover:scale-105' : ''}`}
          style={{ borderColor: `${color}66`, ['--tw-ring-color' as string]: color }}
        >
          <span className={`block font-bold leading-tight ${small ? 'text-[11px]' : 'text-[12.5px]'}`} style={{ color }}>
            {primaryText}
          </span>
          {secondaryIpa && (
            <span className="block text-[10px] font-semibold italic leading-tight text-sky-700">{secondaryIpa}</span>
          )}
          {sub && <span className={`block leading-tight text-slate-500 ${small ? 'text-[10px]' : 'text-[10.5px]'}`}>{sub}</span>}
        </span>
      </div>
    </div>
  );
};
