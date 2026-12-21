import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { SolidModel } from '../../three/Solid3D';
import { BASIC_SOLIDS, SOLID, type SolidId } from '../../../math/solids';
import { Label, Wood } from './rig';

/* ============================================================================
 * The tray of solids at the front of the table (2B). Tap a solid to put it
 * in the next free place, or drag it (a lifted ghost follows the finger over
 * the table) and let go above the target.
 * ========================================================================== */

export const TRAY_Z = 2.95;
/** what the tray offers: the five basic solids and two limas */
export const TRAY: SolidId[] = [...BASIC_SOLIDS, 'limas_segitiga', 'limas_segiempat'];
const STEP = 0.92;
const SIZE = 0.46;

export const trayX = (i: number, cx: number) => cx + (i - (TRAY.length - 1) / 2) * STEP;

const hit = new THREE.Vector3();

export interface TrayProps {
  cx: number;
  /** tap without moving */
  onTap: (id: SolidId) => void;
  /** let go after a drag at (x, z) on the table; return true if it was used */
  onDrop: (id: SolidId, x: number, z: number) => boolean;
  /** is (x, z) a drop target? (to tint the ghost) */
  isTarget: (x: number, z: number) => boolean;
  disabled?: boolean;
  /** height of the drag plane (match the target surface so the finger and the ghost agree) */
  planeY?: number;
  /** a solid on the tray that is in use (dimmed) */
  used?: (id: SolidId) => boolean;
}

export const Tray: React.FC<TrayProps> = ({ cx, onTap, onDrop, isTarget, disabled, used, planeY = 0.55 }) => {
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY), [planeY]);
  const [drag, setDrag] = useState<{ id: SolidId; x: number; z: number; moved: boolean; sx: number; sy: number } | null>(null);
  const ghost = useRef<THREE.Group>(null);
  const bob = useRef(0);
  useFrame((_, dt) => {
    bob.current += dt;
    if (ghost.current) ghost.current.position.y = planeY - 0.1 + Math.sin(bob.current * 6) * 0.03;
  });

  const down = (id: SolidId) => (e: ThreeEvent<PointerEvent>) => {
    if (disabled) return;
    e.stopPropagation();
    (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id, x: trayX(TRAY.indexOf(id), cx), z: TRAY_Z, moved: false, sx: e.clientX, sy: e.clientY });
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return;
    e.stopPropagation();
    if (!e.ray.intersectPlane(plane, hit)) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10;
    setDrag({ ...drag, x: hit.x, z: hit.z, moved });
  };
  const up = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return;
    e.stopPropagation();
    (e.target as unknown as Element).releasePointerCapture?.(e.pointerId);
    if (!drag.moved) onTap(drag.id);
    else onDrop(drag.id, drag.x, drag.z);
    setDrag(null);
  };

  const w = STEP * TRAY.length + 0.2;
  return (
    <group>
      {/* wooden tray */}
      <mesh position={[cx, 0.035, TRAY_Z]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.07, 1.0]} />
        <Wood repeat={[2.4, 0.6]} tint="#f3e3cf" />
      </mesh>
      <mesh position={[cx, 0.09, TRAY_Z - 0.48]} castShadow>
        <boxGeometry args={[w, 0.06, 0.05]} />
        <Wood repeat={[2.4, 0.2]} tint="#e7cfb1" />
      </mesh>
      {TRAY.map((id, i) => {
        const x = trayX(i, cx);
        const dim = used?.(id) || (drag?.id === id && drag.moved);
        return (
          <group key={id} position={[x, 0.07, TRAY_Z]}>
            <SolidModel kind={id} size={SIZE} rotation={id === 'tabung' ? [0, 0, 0] : [0, 0.5, 0]} opacity={dim ? 0.35 : 1} xray={false} />
            {/* big invisible touch target */}
            <mesh position={[0, 0.32, 0]} onPointerDown={down(id)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}>
              <boxGeometry args={[0.98, 0.9, 0.98]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <Label position={[0, -0.02, 0.5]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md bg-white/95 px-2 py-0.5 text-center text-[14px] font-extrabold leading-tight text-slate-800 shadow-sm">
                {SOLID[id].name.startsWith('Limas ') ? (
                  <>
                    Limas
                    <br />
                    {SOLID[id].name.slice(6)}
                  </>
                ) : (
                  SOLID[id].name
                )}
              </div>
            </Label>
          </group>
        );
      })}
      {drag?.moved && (
        <group ref={ghost} position={[drag.x, planeY - 0.1, drag.z]}>
          <SolidModel kind={drag.id} size={0.7} anchor="center" opacity={0.9} xray={false} rotation={drag.id === 'tabung' ? [Math.PI / 2, 0, 0] : [0, 0.4, 0]} />
          <mesh position={[0, -0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.42, 0.5, 40]} />
            <meshBasicMaterial color={isTarget(drag.x, drag.z) ? '#16a34a' : '#94a3b8'} transparent opacity={0.85} />
          </mesh>
        </group>
      )}
    </group>
  );
};
