import React, { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useUi } from '../../store/uiStore';

/* ============================================================================
 * Screen-space 3D callout labels rendered in a single DOM layer outside the
 * R3F Canvas (avoids React 19 <Html> root races) with everyday + IPA support.
 *
 * Each label = anchor dot on the 3D point + thin leader line + white paper tag.
 * Tags are de-overlapped every frame in screen space (deterministic relaxation
 * from the anchors, then eased) so callouts never sit on top of each other.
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
  /** Completed / chosen state → green tick tab. Auto when the text contains ✓. */
  done?: boolean;
  onClick?: () => void;
  small?: boolean;
}

interface Entry {
  props: Label3DProps;
  anchor: THREE.Object3D | null;
}

const entries = new Map<string, Entry>();
const elements = new Map<string, HTMLDivElement>();
const tags = new Map<string, HTMLDivElement>();
const lines = new Map<string, HTMLDivElement>();
const sizes = new Map<string, { w: number; h: number }>();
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

/* ------------------------------------------------------ layout solver */

interface Item {
  id: string;
  ax: number;
  ay: number;
  w: number;
  h: number;
  // desired + solved tag top-left (screen px)
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const LIFT = 22; // px between anchor dot and tag bottom (center labels)
const SIDE_GAP = 26; // px between anchor dot and tag edge (side labels)
const PAD = 6; // min gap between tags
const items: Item[] = [];
const pool: Item[] = [];
/** eased tag offsets relative to the anchor, per label */
const eased = new Map<string, { x: number; y: number }>();

function solve(width: number, height: number) {
  const n = items.length;
  for (let it = 0; it < 14; it++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const a = items[i];
      for (let j = i + 1; j < n; j++) {
        const b = items[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + PAD;
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + PAD;
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // separate along the cheaper axis (vertical preferred: tags are wide)
        if (oy <= ox * 1.6) {
          const up = a.y + a.h / 2 < b.y + b.h / 2 || (a.y + a.h / 2 === b.y + b.h / 2 && a.ay <= b.ay) ? a : b;
          const dn = up === a ? b : a;
          up.y -= oy / 2;
          dn.y += oy / 2;
        } else {
          const lf = a.x + a.w / 2 <= b.x + b.w / 2 ? a : b;
          const rt = lf === a ? b : a;
          lf.x -= ox / 2;
          rt.x += ox / 2;
        }
      }
    }
    // keep inside the viewport
    for (let i = 0; i < n; i++) {
      const a = items[i];
      a.x = Math.max(6, Math.min(width - a.w - 6, a.x));
      a.y = Math.max(6, Math.min(height - a.h - 6, a.y));
    }
    if (!moved) break;
  }
}

export const LabelProjector: React.FC = () => {
  useFrame(({ camera, size }, dt) => {
    items.length = 0;
    let used = 0;
    entries.forEach((e, id) => {
      const el = elements.get(id);
      if (!el || !e.anchor) return;
      e.anchor.getWorldPosition(v);
      v.project(camera);
      const show = v.z < 1 && v.z > -1 && visibleInTree(e.anchor);
      el.style.visibility = show ? 'visible' : 'hidden';
      if (!show) return;
      const ax = (v.x * 0.5 + 0.5) * size.width;
      const ay = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0)`;
      const sz = sizes.get(id) ?? { w: 120, h: 34 };
      const it = pool[used] ?? (pool[used] = { id: '', ax: 0, ay: 0, w: 0, h: 0, x: 0, y: 0, dx: 0, dy: 0 });
      used++;
      it.id = id;
      it.ax = ax;
      it.ay = ay;
      it.w = sz.w;
      it.h = sz.h;
      const side = e.props.side ?? 'center';
      if (side === 'right') {
        it.dx = SIDE_GAP;
        it.dy = -sz.h / 2;
      } else if (side === 'left') {
        it.dx = -SIDE_GAP - sz.w;
        it.dy = -sz.h / 2;
      } else {
        it.dx = -sz.w / 2;
        it.dy = -LIFT - sz.h;
      }
      it.x = ax + it.dx;
      it.y = ay + it.dy;
      items.push(it);
    });
    // deterministic order → stable result
    items.sort((a, b) => (a.ay === b.ay ? (a.id < b.id ? -1 : 1) : a.ay - b.ay));
    solve(size.width, size.height);

    const k = 1 - Math.exp(-Math.min(0.1, dt) * 14);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const tx = it.x - it.ax;
      const ty = it.y - it.ay;
      let cur = eased.get(it.id);
      if (!cur) {
        cur = { x: tx, y: ty };
        eased.set(it.id, cur);
      }
      cur.x += (tx - cur.x) * k;
      cur.y += (ty - cur.y) * k;
      const tag = tags.get(it.id);
      if (tag) tag.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
      const line = lines.get(it.id);
      if (line) {
        // leader to the nearest point of the tag rectangle
        const nx = Math.max(cur.x, Math.min(0, cur.x + it.w));
        const ny = Math.max(cur.y, Math.min(0, cur.y + it.h));
        const len = Math.hypot(nx, ny);
        line.style.width = `${Math.max(0, len - 3).toFixed(1)}px`;
        line.style.transform = `rotate(${Math.atan2(ny, nx).toFixed(4)}rad)`;
        line.style.opacity = len > 5 ? '1' : '0';
      }
    }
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

const GREEN = '#16a34a';

const LabelView: React.FC<Label3DProps & { id: string }> = ({
  id,
  title,
  ipa,
  sub,
  color,
  active,
  done,
  onClick,
  small,
}) => {
  const labelMode = useUi((s) => s.labelMode);
  const ref = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const tag = tagRef.current;
    const line = lineRef.current;
    if (!el || !tag || !line) return;
    elements.set(id, el);
    tags.set(id, tag);
    lines.set(id, line);
    const measure = () => sizes.set(id, { w: tag.offsetWidth, h: tag.offsetHeight });
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(tag);
    return () => {
      ro?.disconnect();
      if (elements.get(id) === el) elements.delete(id);
      if (tags.get(id) === tag) tags.delete(id);
      if (lines.get(id) === line) lines.delete(id);
      sizes.delete(id);
      eased.delete(id);
    };
  }, [id]);

  const isDone = done ?? (`${title} ${ipa ?? ''} ${sub ?? ''}`.includes('✓'));
  const accent = isDone ? GREEN : color ?? 'var(--mod)';
  const primaryText = labelMode === 'ipa' && ipa ? ipa : title;
  const secondaryIpa = labelMode === 'both' && ipa && ipa !== title ? ipa.replace(/\s*✓\s*$/, '') : undefined;

  return (
    <div ref={ref} className="absolute left-0 top-0" style={{ visibility: 'hidden', willChange: 'transform' }}>
      {/* leader line + anchor dot */}
      <div
        ref={lineRef}
        className="absolute left-0 top-0"
        style={{ height: 1.5, marginTop: -0.75, transformOrigin: '0 50%', background: accent, opacity: 0, borderRadius: 1 }}
      />
      <div
        className="absolute rounded-full"
        style={{
          left: -4.5,
          top: -4.5,
          width: 9,
          height: 9,
          background: accent,
          border: '2px solid #fff',
          boxShadow: '0 1px 3px rgba(15,23,42,0.35)',
        }}
      />
      {/* paper tag */}
      <div
        ref={tagRef}
        onClick={onClick}
        className="absolute left-0 top-0 select-none"
        style={{
          cursor: onClick ? 'pointer' : 'default',
          pointerEvents: onClick ? 'auto' : 'none',
          willChange: 'transform',
        }}
      >
        <div
          className={`flex items-stretch overflow-hidden whitespace-nowrap bg-white transition-transform ${onClick ? 'hover:-translate-y-0.5' : ''}`}
          style={{
            borderRadius: 4,
            boxShadow: active
              ? `0 0 0 2px ${accent}, 0 1px 1px rgba(20,20,19,0.12), 0 6px 12px -6px rgba(20,20,19,0.4)`
              : '0 0 0 1px rgba(15,23,42,0.08), 0 1px 1px rgba(20,20,19,0.1), 0 6px 12px -7px rgba(20,20,19,0.38)',
            fontFamily: 'var(--font-sans)',
          }}
        >
          <span
            className="flex shrink-0 items-center justify-center"
            style={{ width: isDone ? 16 : 5, background: accent, color: '#fff', fontSize: 10, fontWeight: 800 }}
          >
            {isDone ? '✓' : ''}
          </span>
          <span className={`block ${small ? 'py-[3px] pl-1.5 pr-2' : 'py-1 pl-2 pr-2.5'}`}>
            <span
              className={`block font-bold leading-tight ${small ? 'text-[12px]' : 'text-[13px]'}`}
              style={{ color: '#1e293b' }}
            >
              {primaryText}
            </span>
            {secondaryIpa && (
              <span className="block text-[10.5px] italic leading-tight" style={{ color: isDone ? GREEN : '#64748b' }}>
                {secondaryIpa}
              </span>
            )}
            {sub && <span className="block text-[10.5px] leading-tight text-slate-500">{sub}</span>}
          </span>
        </div>
      </div>
    </div>
  );
};
