import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemeStickerItem } from '../../../types/probability';
import { TAU } from '../../../engine/wheelGeometry';
import { FONT_STACK, cached, makeCanvas, toTexture } from '../pbr/canvas';
import { getEnamelMaterial, getOrangePeelNormal, useMetals, usePaintedWood } from '../pbr/materials';
import { glyphPath } from '../pbr/printed';
import { flatExtrude, lathe, roundedRectShape } from './geometry';
import { HIT_MATERIAL, Halo, useHotspot } from './Hotspot';

/**
 * Tabletop prize wheel: a lacquered, printed wooden wheel with brass pegs and
 * marquee bulbs turning on a steel axle, and a red flexible pointer on an arm
 * that clicks over every peg. Modelled with the hub at the origin; the wheel
 * face looks towards +z. Sector `i` is centred `i·2π/n` clockwise from the top
 * at rest (see engine/wheelGeometry).
 */

export interface WheelSector {
  color: string;
  pattern: ThemeStickerItem['pattern'];
  /** decoded sticker drawn on the sector (optional) */
  image?: CanvasImageSource | null;
}

const R_FACE = 1.98;
const R_RIM = 2.2;
const PEG_R = 1.9;
const HUB_Y = 2.9;
const FACE_PX = 1024;

/* ------------------------------------------------------------ printed face */

function shade(hex: string, k: number) {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

function drawWheelFace(ctx: CanvasRenderingContext2D, sectors: WheelSector[], numbers: boolean) {
  const S = FACE_PX;
  const c = S / 2;
  const R = c - 2;
  const n = sectors.length;
  const sa = TAU / n;
  ctx.clearRect(0, 0, S, S);

  // ivory board under the paint
  ctx.fillStyle = '#f7f0e0';
  ctx.beginPath();
  ctx.arc(c, c, R, 0, TAU);
  ctx.fill();

  const wedgeR = R * 0.925;
  sectors.forEach((sec, i) => {
    const a0 = -Math.PI / 2 + (i - 0.5) * sa;
    const g = ctx.createRadialGradient(c, c, R * 0.08, c, c, wedgeR);
    g.addColorStop(0, shade(sec.color, 1.14));
    g.addColorStop(1, shade(sec.color, 0.9));
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, wedgeR, a0, a0 + sa);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  });

  // cream separators
  ctx.strokeStyle = '#fbf5e6';
  ctx.lineWidth = n > 8 ? 5 : 8;
  ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - 0.5) * sa;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a) * wedgeR, c + Math.sin(a) * wedgeR);
    ctx.stroke();
  }

  // printed rings
  ctx.strokeStyle = 'rgba(30,26,22,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, wedgeR, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, R * 0.992, 0, TAU);
  ctx.stroke();

  const place = (a: number, r: number, draw: () => void) => {
    ctx.save();
    ctx.translate(c + Math.cos(a) * r, c + Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    draw();
    ctx.restore();
  };

  sectors.forEach((sec, i) => {
    const a = -Math.PI / 2 + i * sa;
    // sticker on a white badge
    if (sec.image) {
      const badge = Math.min(R * 0.34, 2 * R * 0.5 * Math.sin(Math.min(sa, Math.PI) / 2) * 0.84);
      place(a, R * 0.5, () => {
        ctx.fillStyle = 'rgba(255,255,255,0.94)';
        ctx.beginPath();
        ctx.arc(0, 0, badge * 0.62, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.stroke();
        ctx.drawImage(sec.image as CanvasImageSource, -badge / 2, -badge / 2, badge, badge);
      });
    }
    // pattern mark (colour-blind safe)
    place(a, R * 0.8, () => {
      const s = Math.min(R * 0.075, R * 0.8 * Math.sin(Math.min(sa, Math.PI) / 2) * 0.5);
      glyphPath(ctx, sec.pattern, 0, 0, s);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.stroke();
    });
    // sector number on the cream band (matches the numbered buttons in the HUD)
    if (numbers) {
      place(a, R * 0.962, () => {
        ctx.fillStyle = '#2b2825';
        ctx.font = `700 ${Math.round(R * 0.065)}px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), 0, 0);
      });
    }
  });

  // hub shadow ring
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(c, c, R * 0.15, 0, TAU);
  ctx.fill();
}

/* ---------------------------------------------------------------- geometry */

function wheelGeos() {
  return cached('wheel:geos', () => {
    const rimProfile: [number, number][] = [
      [R_RIM - 0.05, -0.14],
      [R_RIM, -0.1],
      [R_RIM, 0.1],
      [R_RIM - 0.05, 0.14],
      [R_FACE + 0.05, 0.14],
      [R_FACE, 0.1],
      [R_FACE, -0.1],
      [R_FACE + 0.05, -0.14],
      [R_RIM - 0.05, -0.14],
    ];
    const pointer = new THREE.Shape();
    pointer.moveTo(-0.11, 0);
    pointer.lineTo(0.11, 0);
    pointer.lineTo(0.06, -0.5);
    pointer.quadraticCurveTo(0.03, -0.66, 0, -0.74);
    pointer.quadraticCurveTo(-0.03, -0.66, -0.06, -0.5);
    pointer.closePath();
    const pointerGeo = new THREE.ExtrudeGeometry(pointer, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    pointerGeo.translate(0, 0, -0.02);
    return {
      rim: lathe(rimProfile, 128).rotateX(Math.PI / 2),
      body: new THREE.CylinderGeometry(R_FACE + 0.01, R_FACE + 0.01, 0.22, 96).rotateX(Math.PI / 2),
      face: new THREE.CircleGeometry(R_FACE, 128),
      peg: lathe(
        [
          [0.001, 0],
          [0.05, 0],
          [0.05, 0.16],
          [0.035, 0.205],
          [0.001, 0.225],
        ],
        16,
      ).rotateX(Math.PI / 2),
      bulb: new THREE.SphereGeometry(0.062, 20, 14),
      hit: new THREE.CircleGeometry(R_RIM, 56),
      boss: lathe(
        [
          [0.001, 0],
          [0.4, 0],
          [0.4, 0.06],
          [0.33, 0.14],
          [0.2, 0.17],
          [0.001, 0.17],
        ],
        40,
      ).rotateX(Math.PI / 2),
      cap: new THREE.SphereGeometry(0.15, 28, 18, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2),
      axle: new THREE.CylinderGeometry(0.09, 0.09, 0.7, 24).rotateX(Math.PI / 2),
      plinth: flatExtrude(roundedRectShape(3.4, 1.9, 0.22), 0.32, 0.07),
      post: new THREE.CylinderGeometry(0.1, 0.13, 1, 28),
      finial: new THREE.SphereGeometry(0.15, 24, 16),
      arm: new THREE.BoxGeometry(0.15, 0.15, 0.7),
      pointer: pointerGeo,
      pin: new THREE.SphereGeometry(0.055, 16, 12),
      foot: new THREE.CylinderGeometry(0.12, 0.14, 0.06, 20),
    };
  });
}

/* ------------------------------------------------------------------ wheel */

const wrapPi = (x: number) => ((((x + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

export interface PrizeWheelProps {
  sectors: WheelSector[];
  /** clockwise wheel angle to ease towards (radians) */
  target: number;
  position?: [number, number, number];
  scale?: number;
  yaw?: number;
  rim?: string;
  numbers?: boolean;
  /** clicking the wheel spins it (no handler = not clickable) */
  onSpin?: () => void;
  /** pulse a ring round the rim until the pupil has tried it */
  hint?: boolean;
}

export const PrizeWheel: React.FC<PrizeWheelProps> = ({
  sectors,
  target,
  position = [0, 0, 0],
  scale = 1,
  yaw = 0,
  rim = '#b3201f',
  numbers = true,
  onSpin,
  hint = false,
}) => {
  const metals = useMetals();
  const { hovered, handlers } = useHotspot(onSpin);
  const geos = wheelGeos();
  const walnut = usePaintedWood('#3b2a22', [1, 1]);
  const rimMat = getEnamelMaterial(rim, { roughness: 0.34, peel: [30, 3] });
  const pointerMat = getEnamelMaterial('#d62c2a', { roughness: 0.3 });
  const bulbMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffc978'), emissiveIntensity: 2.6, roughness: 0.3 }),
    [],
  );

  // printed face: one canvas per wheel, redrawn whenever the sectors change
  const face = useMemo(() => {
    const { canvas, ctx } = makeCanvas(FACE_PX);
    const tex = toTexture(canvas, THREE.SRGBColorSpace, [1, 1], false);
    tex.anisotropy = 8;
    return { tex, ctx };
  }, []);
  const faceMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: face.tex,
        roughness: 0.3,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.07,
        normalMap: getOrangePeelNormal(),
        normalScale: new THREE.Vector2(0.05, 0.05),
        envMapIntensity: 1,
      }),
    [face],
  );
  const sectorKey = sectors.map((s) => `${s.color}${s.pattern}${s.image ? 1 : 0}`).join('|') + (numbers ? '#' : '');
  useLayoutEffect(() => {
    const redraw = () => {
      drawWheelFace(face.ctx, sectors, numbers);
      face.tex.needsUpdate = true;
    };
    redraw();
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(redraw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [face, sectorKey]);
  useEffect(
    () => () => {
      face.tex.dispose();
      faceMat.dispose();
    },
    [face, faceMat],
  );

  const n = sectors.length;
  const sa = TAU / n;
  const pegs = useMemo(
    () =>
      Array.from({ length: n }, (_, j) => {
        const a = (j + 0.5) * sa;
        return { x: Math.sin(a) * PEG_R, y: Math.cos(a) * PEG_R };
      }),
    [n, sa],
  );
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = bulbRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const BULBS = 24;
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * TAU;
      m.makeTranslation(Math.sin(a) * (R_RIM - 0.115), Math.cos(a) * (R_RIM - 0.115), 0.15);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  const wheel = useRef<THREE.Group>(null);
  const pointer = useRef<THREE.Group>(null);
  const angle = useRef(target);
  const flick = useRef(0);

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-1.55 * dt);
    angle.current += (target - angle.current) * k;
    if (Math.abs(target - angle.current) < 5e-4) angle.current = target;
    if (wheel.current) wheel.current.rotation.z = -angle.current;

    // each peg pushes the pointer sideways as it approaches, then lets it snap back
    const w = 0.13 * sa;
    let push = 0;
    for (let j = 0; j < n; j++) {
      const psi = wrapPi((j + 0.5) * sa + angle.current);
      if (psi >= -w && psi < 0) push = Math.max(push, 1 + psi / w);
    }
    flick.current += (push * 0.42 - flick.current) * (1 - Math.exp(-42 * dt));
    if (pointer.current) pointer.current.rotation.z = flick.current;
  });

  const postH = HUB_Y + 2.75 - 0.3;

  return (
    <group position={position} rotation-y={yaw} scale={scale}>
      {/* stand: plinth, post, steel axle and the pointer arm */}
      <mesh geometry={geos.plinth} material={walnut} position={[0, 0, -0.15]} castShadow receiveShadow />
      {[
        [-1.35, -0.62],
        [1.35, -0.62],
        [-1.35, 0.32],
        [1.35, 0.32],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={geos.foot} material={metals.rubber} position={[x, 0.03, z]} />
      ))}
      <mesh geometry={geos.post} material={walnut} position={[0, 0.3 + postH / 2, -0.32]} scale={[1, postH, 1]} castShadow receiveShadow />
      <mesh geometry={geos.finial} material={metals.brass} position={[0, 0.3 + postH, -0.32]} castShadow />
      <mesh geometry={geos.axle} material={metals.steel} position={[0, HUB_Y, -0.1]} castShadow />
      <mesh geometry={geos.arm} material={metals.steel} position={[0, HUB_Y + 2.62, 0.0]} castShadow />

      {/* pointer on the arm */}
      <group ref={pointer} position={[0, HUB_Y + 2.545, 0.235]}>
        <mesh geometry={geos.pointer} material={pointerMat} castShadow />
        <mesh geometry={geos.pin} material={metals.brass} position={[0, -0.02, 0.05]} />
      </group>
      <mesh geometry={geos.pin} material={metals.brass} position={[0, HUB_Y + 2.545, 0.29]} />

      {/* the wheel itself */}
      <group position={[0, HUB_Y, 0]}>
        <mesh geometry={geos.hit} material={HIT_MATERIAL} position={[0, 0, 0.4]} {...handlers} />
        <Halo radius={R_RIM + 0.14} hovered={hovered} hint={hint} position={[0, 0, 0.05]} />
        <group ref={wheel}>
          <mesh geometry={geos.body} material={walnut} castShadow receiveShadow />
          <mesh geometry={geos.face} material={faceMat} position={[0, 0, 0.115]} receiveShadow />
          <mesh geometry={geos.rim} material={rimMat} castShadow receiveShadow />
          {pegs.map((p, i) => (
            <mesh key={i} geometry={geos.peg} material={metals.brass} position={[p.x, p.y, 0.115]} castShadow />
          ))}
          <instancedMesh ref={bulbRef} args={[geos.bulb, bulbMat, 24]} frustumCulled={false} />
          <mesh geometry={geos.boss} material={metals.brass} position={[0, 0, 0.115]} castShadow />
          <mesh geometry={geos.cap} material={metals.chrome} position={[0, 0, 0.285]} castShadow />
        </group>
      </group>
    </group>
  );
};
