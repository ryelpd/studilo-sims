import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import type { ThreeElements } from '@react-three/fiber';
import { PbrMaterial } from '../textures';
import { canvasTexture, FONT } from './canvasTex';

/* ============================================================================
 * PBR bar magnet (Alnico-style): red half = U (north), blue half = S, clear
 * lacquered metallic paint with brushed micro texture, engraved U / S letters.
 * Local axis: +X points from S to U. Origin = centre, sits on its bottom face
 * when placed at y = height / 2.
 * ========================================================================== */

const letterTex = new Map<string, THREE.CanvasTexture>();
export function poleLetter(l: string) {
  let t = letterTex.get(l);
  if (!t)
    letterTex.set(
      l,
      (t = canvasTexture(128, 128, (ctx, w, h) => {
        ctx.fillStyle = 'rgba(255,255,255,0.94)';
        ctx.font = `800 ${h * 0.78}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l, w / 2, h * 0.54);
      })),
    );
  return t;
}

export interface BarMagnetProps {
  length?: number;
  width?: number;
  height?: number;
  /** show U / S letters on top */
  letters?: boolean;
  /** emissive hover / selection glow */
  glow?: number;
  /** 0..1 — fade the paint (e.g. demagnetised looks the same, but X-ray ghosting) */
  opacity?: number;
}

export const BarMagnet: React.FC<BarMagnetProps & ThreeElements['group']> = ({ length = 1.6, width = 0.34, height = 0.22, letters = true, glow = 0, opacity = 1, ...rest }) => {
  const half = length / 2;
  const transparent = opacity < 1;
  const rep = useMemo<[number, number]>(() => [half / 0.6, width / 0.6], [half, width]);
  return (
    <group {...rest}>
      {[1, -1].map((s) => (
        <RoundedBox key={s} args={[half - 0.004, height, width]} radius={Math.min(0.03, height * 0.18)} smoothness={3} position={[(s * half) / 2, 0, 0]} castShadow receiveShadow>
          <PbrMaterial
            tex={s > 0 ? 'magnet_red' : 'magnet_blue'}
            repeat={rep}
            metalness={0.55}
            roughness={0.32}
            clearcoat={1}
            clearcoatRoughness={0.12}
            normalScale={0.35}
            envMapIntensity={1.1}
            emissive={s > 0 ? '#7f1d1d' : '#1e3a8a'}
            emissiveIntensity={glow * 0.8}
            transparent={transparent}
            opacity={opacity}
          />
        </RoundedBox>
      ))}
      {letters &&
        [1, -1].map((s) => (
          <mesh key={`l${s}`} position={[s * (half - Math.min(0.2, half * 0.28)), height / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[width * 0.62, width * 0.62]} />
            <meshBasicMaterial map={poleLetter(s > 0 ? 'U' : 'S')} transparent depthWrite={false} toneMapped={false} opacity={opacity} />
          </mesh>
        ))}
    </group>
  );
};

/** Neodymium coin magnet (nickel plated); +Y face = U. */
export const CoinMagnet: React.FC<{ radius?: number; thickness?: number } & ThreeElements['group']> = ({ radius = 0.18, thickness = 0.06, ...rest }) => (
  <group {...rest}>
    <mesh castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, thickness, 40]} />
      <PbrMaterial tex="nickel" metalness={1} roughness={0.22} envMapIntensity={1.3} />
    </mesh>
  </group>
);
