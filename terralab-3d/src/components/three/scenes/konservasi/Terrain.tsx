import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { SoilMaterial, useSoilMaps, type TexId } from '../../textures';
import { slabGeometry } from '../../soil/slabGeometry';
import { aBottomY, bBottomY, PLOT_D, PLOT_W, shapeKey, surfaceGeometry, surfaceY, type Shape } from './heightmap';

/* ============================================================================
 * The cut-away land block: three textured slabs (topsoil A, subsoil B,
 * parent material C) whose top follows the heightmap, plus thin overlay
 * "skins" on the surface that fade in/out: humus-rich soil, compost, dolomite
 * powder, straw mulch and the glossy runoff water film.
 * ========================================================================== */

export interface TerrainLook {
  topTex: TexId;
  topTint: string;
  aTex: TexId;
  aTint: string;
  bTex: TexId;
  bTint?: string;
  cTex: TexId;
  cTint?: string;
  /** humus-rich overlay */
  goodTex: TexId;
  good: number;
  compost: number;
  dolomite: number;
  mulch: number;
  /** water film (runoff / wet sheen) */
  wet: number;
}

const noRaycast = () => null;

export const TerrainBlock: React.FC<{
  shape: Shape;
  look: TerrainLook;
  meshRef?: React.RefObject<THREE.Mesh | null>;
  onHover?: (p: THREE.Vector3 | null) => void;
  onPick?: (p: THREE.Vector3) => void;
  interactive?: boolean;
}> = ({ shape, look, meshRef, onHover, onPick, interactive }) => {
  const key = shapeKey(shape);
  const geoms = useMemo(() => {
    const s = shape;
    const a = slabGeometry(PLOT_W, PLOT_D, (x, z) => surfaceY(s, x, z), (x, z) => aBottomY(s, x, z), 120, 46);
    const b = slabGeometry(PLOT_W, PLOT_D, (x, z) => aBottomY(s, x, z), (x, z) => bBottomY(s, x, z), 72, 20);
    const c = slabGeometry(PLOT_W, PLOT_D, (x, z) => bBottomY(s, x, z), () => 0, 72, 10);
    const skin = surfaceGeometry(s, 120, 46, 0.004);
    return { a, b, c, skin };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(
    () => () => {
      geoms.a.dispose();
      geoms.b.dispose();
      geoms.c.dispose();
      geoms.skin.dispose();
    },
    [geoms],
  );

  const handle = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const p = e.point;
    const inside = Math.abs(p.x) < PLOT_W / 2 - 0.2 && Math.abs(p.z) < PLOT_D / 2 - 0.2 && p.y > surfaceY(shape, p.x, p.z) - 0.12;
    return inside ? p.clone() : null;
  };

  return (
    <group>
      <mesh
        ref={meshRef}
        geometry={geoms.a}
        castShadow
        receiveShadow
        onPointerMove={
          interactive
            ? (e) => {
                e.stopPropagation();
                onHover?.(handle(e));
              }
            : undefined
        }
        onPointerOut={interactive ? () => onHover?.(null) : undefined}
        onClick={
          interactive
            ? (e) => {
                if (e.delta > 6) return;
                e.stopPropagation();
                const p = handle(e);
                if (p) onPick?.(p);
              }
            : undefined
        }
      >
        {[0, 1, 2, 3, 4, 5].map((face) => (
          <SoilMaterial key={face} attach={`material-${face}`} tex={face === 2 ? look.topTex : look.aTex} color={face === 2 ? look.topTint : look.aTint} normalScale={face === 2 ? 1.1 : 0.9} />
        ))}
      </mesh>
      <mesh geometry={geoms.b} castShadow receiveShadow>
        <SoilMaterial tex={look.bTex} color={look.bTint ?? '#ffffff'} normalScale={0.9} />
      </mesh>
      <mesh geometry={geoms.c} castShadow receiveShadow>
        <SoilMaterial tex={look.cTex} color={look.cTint ?? '#ffffff'} normalScale={0.9} />
      </mesh>

      <Skin geom={geoms.skin} tex={look.goodTex} target={look.good} order={1} speed={2} tint="#d9cfc4" />
      <Skin geom={geoms.skin} tex="compost" target={look.compost} order={2} speed={3} />
      <Skin geom={geoms.skin} tex="dolomite" target={look.dolomite} order={3} speed={3} roughness={0.95} />
      <Skin geom={geoms.skin} tex="mulch" target={look.mulch} order={4} speed={3} tint="#f2e2bd" />
      <WaterFilm geom={geoms.skin} target={look.wet} />
    </group>
  );
};

/** Fading textured overlay on the land surface. */
const Skin: React.FC<{ geom: THREE.BufferGeometry; tex: TexId; target: number; order: number; speed?: number; tint?: string; roughness?: number }> = ({ geom, tex, target, order, speed = 3, tint = '#ffffff', roughness = 1 }) => {
  const maps = useSoilMaps(tex, [1, 1]);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const mesh = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    if (mat.current) mat.current.opacity = 0;
  }, []);
  useFrame((_, dt) => {
    const m = mat.current;
    if (!m || !mesh.current) return;
    m.opacity += (target - m.opacity) * (1 - Math.exp(-dt * speed));
    if (Math.abs(target - m.opacity) < 0.002) m.opacity = target;
    mesh.current.visible = m.opacity > 0.01;
  });
  return (
    <mesh ref={mesh} geometry={geom} raycast={noRaycast} renderOrder={order} receiveShadow visible={false}>
      <meshStandardMaterial
        ref={mat}
        {...maps}
        color={tint}
        roughness={roughness}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-order}
        polygonOffsetUnits={-order * 4}
        envMapIntensity={0.7}
      />
    </mesh>
  );
};

/** Thin glossy water sheet (runoff during rain). */
const WaterFilm: React.FC<{ geom: THREE.BufferGeometry; target: number }> = ({ geom, target }) => {
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const mesh = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    if (mat.current) mat.current.opacity = 0;
  }, []);
  useFrame((_, dt) => {
    const m = mat.current;
    if (!m || !mesh.current) return;
    m.opacity += (target - m.opacity) * (1 - Math.exp(-dt * 2.5));
    mesh.current.visible = m.opacity > 0.01;
  });
  return (
    <mesh ref={mesh} geometry={geom} raycast={noRaycast} renderOrder={6} visible={false}>
      <meshPhysicalMaterial ref={mat} color="#8b7457" roughness={0.06} metalness={0} clearcoat={1} clearcoatRoughness={0.05} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-6} polygonOffsetUnits={-24} />
    </mesh>
  );
};
