import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { seaLandBreeze } from '../../../physics/fluidEngine';
import { useBaro } from '../../../store/baroStore';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { LIQUID_RENDER_ORDER } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';
import { Arrow3D, canvasTexture, rng, smooth, useDisposable, V3, WoodMaterial } from './airPressureKit';

/* ============================================================================
 * Sea & land breeze: coastal cross-section diorama with sun / moon, warm and cool
 * air columns, and a convection cell of wind particles from seaLandBreeze().
 * Sea on −x, land on +x; direction +1 = surface wind from sea to land.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const X0 = -6.2;
const X1 = 4.2;
const W = X1 - X0;
const D = 2.0;
const PL_H = 0.14;
const GB = T + PL_H; // ground base
const SEA_Y = T + 0.74;
const SHORE_X = -0.8;
const SEA_X = -3.7;
const LAND_X = 2.0;
const YL = T + 1.3;
const YH = T + 3.75;
const BACK_Z = -D / 2 - 0.18;

function surfaceY(x: number) {
  if (x < SHORE_X) {
    const f = (x - X0) / (SHORE_X - X0);
    return T + 0.32 + f * f * 0.42;
  }
  if (x < 0.4) {
    const f = (x - SHORE_X) / (0.4 - SHORE_X);
    return T + 0.74 + Math.sin((f * Math.PI) / 2) * 0.22;
  }
  return T + 0.96 + Math.sin(x * 1.7) * 0.04 + Math.sin(x * 4.1 + 1) * 0.015;
}

function landGeometry() {
  const s = new THREE.Shape();
  s.moveTo(X0, GB);
  s.lineTo(X1, GB);
  const n = 160;
  for (let i = n; i >= 0; i--) {
    const x = X0 + (i / n) * W;
    s.lineTo(x, surfaceY(x));
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 4, steps: 1 });
  g.translate(0, 0, -D / 2);
  return g;
}

function surfaceTexture() {
  const t = canvasTexture(1024, 64, (ctx, w, h) => {
    const r = rng(17);
    const col = (x: number) => {
      if (x < SHORE_X - 0.1) return [150, 132, 98];
      if (x < 0.35) return [221, 201, 156];
      if (x < 0.75) return [170, 170, 100];
      return [88, 132, 58];
    };
    for (let px = 0; px < w; px++) {
      const x = X0 + (px / w) * W;
      const [cr, cg, cb] = col(x);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(px, 0, 1, h);
    }
    for (let i = 0; i < 9000; i++) {
      const px = r() * w;
      const x = X0 + (px / w) * W;
      const grass = x > 0.6;
      ctx.fillStyle = grass
        ? `rgba(${r() < 0.5 ? '40,80,30' : '140,170,80'},${0.25 + r() * 0.3})`
        : `rgba(${r() < 0.5 ? '90,70,40' : '255,245,220'},${0.15 + r() * 0.2})`;
      ctx.fillRect(px, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / W, 1 / D);
  t.offset.set(-X0 / W, 0);
  return t;
}

function strataTexture() {
  const t = canvasTexture(64, 256, (ctx, w, h) => {
    const r = rng(41);
    const bands = ['#6a4a31', '#7c5a3d', '#5d4433', '#8b6a4b', '#6f5743'];
    let y = 0;
    let k = 0;
    while (y < h) {
      const bh = 14 + r() * 30;
      ctx.fillStyle = bands[k % bands.length];
      ctx.fillRect(0, h - y - bh, w, bh);
      y += bh;
      k++;
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `rgba(${r() < 0.5 ? '255,240,220' : '20,12,6'},${0.08 + r() * 0.12})`;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.5, 1.4);
  return t;
}

function skyTexture(night: boolean) {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (night) {
      g.addColorStop(0, '#0a1430');
      g.addColorStop(1, '#2b3f6b');
    } else {
      g.addColorStop(0, '#4f9be0');
      g.addColorStop(1, '#d6ecf8');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const r = rng(night ? 3 : 8);
    if (night) {
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
        const s = r() < 0.1 ? 2.5 : 1.3;
        ctx.fillRect(r() * w, r() * h * 0.8, s, s);
      }
    } else {
      for (let c = 0; c < 6; c++) {
        const cx = r() * w;
        const cy = 60 + r() * 160;
        for (let k = 0; k < 7; k++) {
          const gr = ctx.createRadialGradient(cx + (r() - 0.5) * 120, cy + (r() - 0.5) * 24, 0, cx, cy, 40 + r() * 40);
          gr.addColorStop(0, 'rgba(255,255,255,0.55)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(cx - 160, cy - 90, 320, 180);
        }
      }
    }
  });
}

function leafTexture() {
  return canvasTexture(256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#2f5a1f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    for (let x = 6; x < w - 4; x += 7) {
      const len = (h / 2 - 2) * Math.sin((x / w) * Math.PI) ** 0.6;
      ctx.strokeStyle = x % 14 === 6 ? '#3f7a2a' : '#4c8a33';
      ctx.lineWidth = 4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, h / 2);
        ctx.lineTo(x + 10, h / 2 + s * len);
        ctx.stroke();
      }
    }
  });
}

/* ---------------------------------------------------------------------------
 * Scenery
 * ------------------------------------------------------------------------- */

const Palm: React.FC<{ position: V3; height?: number; lean?: number; seed?: number; leaf: THREE.Texture }> = ({
  position,
  height = 1.2,
  lean = 0.25,
  seed = 1,
  leaf,
}) => {
  const trunk = useDisposable(() => {
    const pts = [0, 0.33, 0.66, 1].map((f) => new THREE.Vector3(Math.sin(f * 1.4) * lean, f * height, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 10, false);
  }, [height, lean]);
  const frond = useDisposable(() => {
    const g = new THREE.PlaneGeometry(0.75, 0.2, 10, 1).translate(0.375, 0, 0);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setY(i, 0.18 * x - 0.55 * x * x);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const bark = useMemo(() => getGranularMaps('#7a5a3a', 0.4, [1, 6]), []);
  const top: V3 = [Math.sin(1.4) * lean, height, 0];
  const r = useMemo(() => rng(seed), [seed]);
  const fronds = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ yaw: (i / 9) * Math.PI * 2 + r() * 0.3, tilt: -0.15 + r() * 0.35 })), [r]);
  return (
    <group position={position}>
      <mesh geometry={trunk} castShadow>
        <meshStandardMaterial map={bark.map} normalMap={bark.normalMap} roughness={0.9} />
      </mesh>
      <group position={top}>
        {fronds.map((f, i) => (
          <group key={i} rotation={[0, f.yaw, f.tilt]}>
            <mesh geometry={frond} castShadow>
              <meshStandardMaterial map={leaf} alphaTest={0.4} side={THREE.DoubleSide} roughness={0.6} />
            </mesh>
          </group>
        ))}
        {[0, 2.1, 4.2].map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.05, -0.05, Math.sin(a) * 0.05]} castShadow>
            <sphereGeometry args={[0.04, 12, 8]} />
            <meshStandardMaterial color="#5b3f22" roughness={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

const House: React.FC<{ position: V3; yaw?: number; night: boolean; wall?: string }> = ({ position, yaw = 0, night, wall = '#f1ece2' }) => {
  const roof = useDisposable(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.32, 0);
    s.lineTo(0.32, 0);
    s.lineTo(0, 0.24);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
    g.translate(0, 0, -0.28);
    return g;
  }, []);
  const win: [number, number, number] = night ? [2.2, 1.6, 0.6] : [0.12, 0.16, 0.2];
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <RoundedBox args={[0.52, 0.34, 0.46]} radius={0.015} smoothness={2} position={[0, 0.17, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={wall} roughness={0.85} />
      </RoundedBox>
      <mesh geometry={roof} position={[0, 0.34, 0]} castShadow>
        <meshStandardMaterial color="#a8472c" roughness={0.7} />
      </mesh>
      <mesh position={[-0.12, 0.12, 0.232]}>
        <planeGeometry args={[0.1, 0.2]} />
        <meshStandardMaterial color="#5b3a22" roughness={0.7} />
      </mesh>
      {[0.08, 0.19].map((x) => (
        <mesh key={x} position={[x, 0.2, 0.232]}>
          <planeGeometry args={[0.07, 0.08]} />
          <meshBasicMaterial color={win} toneMapped={!night} />
        </mesh>
      ))}
    </group>
  );
};

const Boat: React.FC<{ position: V3 }> = ({ position }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (!ref.current) return;
    ref.current.position.y = position[1] + Math.sin(t * 1.6) * 0.015;
    ref.current.rotation.z = Math.sin(t * 1.3) * 0.05;
    ref.current.rotation.x = Math.sin(t * 1.1 + 1) * 0.03;
  });
  return (
    <group ref={ref} position={position}>
      <mesh scale={[0.55, 0.12, 0.13]} rotation={[Math.PI, 0, 0]} castShadow>
        <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#2563eb" roughness={0.4} clearcoat={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.53, 0.11, 1]}>
        <circleGeometry args={[1, 24]} />
        <meshStandardMaterial color="#c9a46a" roughness={0.8} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 0.04, s * 0.32]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.8, 8]} />
            <meshStandardMaterial color="#d9c49a" roughness={0.7} />
          </mesh>
          {[-0.2, 0.2].map((x) => (
            <mesh key={x} position={[x, 0.06, s * 0.16]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.34, 6]} />
              <meshStandardMaterial color="#6b4a2f" roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0.05, 0.32, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.014, 0.6, 8]} />
        <meshStandardMaterial color="#6b4a2f" roughness={0.7} />
      </mesh>
      <mesh position={[0.05, 0.36, 0.005]} castShadow>
        <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(0, -0.22), new THREE.Vector2(0, 0.26), new THREE.Vector2(0.34, -0.22)])]} />
        <meshStandardMaterial color="#f3efe6" roughness={0.75} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Wind particles around a convection loop
 * ------------------------------------------------------------------------- */

const WIND_N = 96;
const COOL = new THREE.Color('#3b82f6');
const WARM = new THREE.Color('#f97316');

const WindCell: React.FC<{ dirRef: React.MutableRefObject<number> }> = ({ dirRef }) => {
  const curve = useMemo(() => {
    const ym = (YL + YH) / 2;
    const pts: [number, number][] = [
      [-3.0, YL],
      [-0.8, YL - 0.05],
      [1.3, YL],
      [2.1, YL + 0.35],
      [2.35, ym],
      [2.1, YH - 0.35],
      [1.3, YH],
      [-0.8, YH + 0.05],
      [-3.0, YH],
      [-3.85, YH - 0.35],
      [-4.1, ym],
      [-3.85, YL + 0.35],
    ];
    return new THREE.CatmullRomCurve3(
      pts.map(([x, y]) => new THREE.Vector3(x, y, 0)),
      true,
      'centripetal',
    );
  }, []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => {
    const g = new THREE.ConeGeometry(0.05, 0.2, 12);
    return g;
  }, []);
  const tail = useDisposable(() => new THREE.CylinderGeometry(0.012, 0.004, 0.3, 6).translate(0, -0.22, 0), []);
  const mat = useDisposable(() => new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.12 }), []);
  const tailMesh = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: WIND_N }, (_, i) => ({ u: i / WIND_N + r() * 0.01, z: (r() - 0.5) * 1.5, off: (r() - 0.5) * 0.5, sp: 0.85 + r() * 0.3 }));
  }, []);
  const state = useMemo(() => ({ phase: 0 }), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const tg = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const col = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    [mesh.current, tailMesh.current].forEach((im) => {
      if (!im) return;
      for (let i = 0; i < WIND_N; i++) im.setColorAt(i, COOL);
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    });
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const dir = dirRef.current;
    const dayness = (dir + 1) / 2;
    state.phase += dt * 0.045 * dir;
    const im = mesh.current;
    const tm = tailMesh.current;
    if (!im || !tm) return;
    const speedScale = Math.max(0.25, Math.abs(dir));
    for (let i = 0; i < WIND_N; i++) {
      const s = seeds[i];
      const u = (((s.u + state.phase * s.sp) % 1) + 1) % 1;
      curve.getPointAt(u, p);
      curve.getTangentAt(u, tg);
      // offset across the stream
      p.x += -tg.y * s.off;
      p.y += tg.x * s.off;
      p.z = s.z;
      if (dir < 0) tg.negate();
      q.setFromUnitVectors(up, tg);
      const sc = 0.6 + 0.4 * speedScale;
      one.set(sc, sc, sc);
      m4.compose(p, q, one);
      im.setMatrixAt(i, m4);
      tm.setMatrixAt(i, m4);
      const f = Math.min(1, Math.max(0, (p.x - SEA_X) / (LAND_X - SEA_X)));
      const warmth = dayness * f + (1 - dayness) * (1 - f);
      col.copy(COOL).lerp(WARM, warmth);
      im.setColorAt(i, col);
      tm.setColorAt(i, col);
    }
    im.instanceMatrix.needsUpdate = true;
    tm.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    if (tm.instanceColor) tm.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={mesh} args={[geo, mat, WIND_N]} frustumCulled={false} castShadow={false} />
      <instancedMesh ref={tailMesh} args={[tail, mat, WIND_N]} frustumCulled={false} />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * View
 * ------------------------------------------------------------------------- */

export const BreezeView: React.FC = () => {
  const dayTime = useBaro((s) => s.dayTime);
  const showVectors = useBaro((s) => s.showVectors);
  const breeze = seaLandBreeze(dayTime);
  const night = dayTime === 'malam';

  const land = useDisposable(() => landGeometry(), []);
  const surf = useDisposable(() => surfaceTexture(), []);
  const strata = useDisposable(() => strataTexture(), []);
  const skyDay = useDisposable(() => skyTexture(false), []);
  const skyNight = useDisposable(() => skyTexture(true), []);
  const leaf = useDisposable(() => leafTexture(), []);
  const waterW = SHORE_X + 0.55 - X0;
  const waveGeo = useDisposable(() => new THREE.PlaneGeometry(waterW - 0.02, D - 0.02, 72, 12).rotateX(-Math.PI / 2), []);
  const waveBase = useMemo(() => Float32Array.from(waveGeo.attributes.position.array as Float32Array), [waveGeo]);

  const dirRef = useRef<number>(breeze.direction);
  const initialDay = useRef(night ? 0 : 1).current;
  const dayMat = useRef<THREE.MeshBasicMaterial>(null);
  const sunRef = useRef<THREE.Group>(null);
  const moonRef = useRef<THREE.Group>(null);
  const sunLight = useRef<THREE.PointLight>(null);
  const moonLight = useRef<THREE.PointLight>(null);
  const landCol = useRef<THREE.MeshStandardMaterial>(null);
  const seaCol = useRef<THREE.MeshStandardMaterial>(null);
  const waveRef = useRef<THREE.Mesh>(null);
  const tmpC = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    dirRef.current += (breeze.direction - dirRef.current) * smooth(dt, 1.2);
    const dayness = (dirRef.current + 1) / 2;
    if (dayMat.current) dayMat.current.opacity = dayness;
    sunRef.current?.scale.setScalar(Math.max(0.001, dayness));
    moonRef.current?.scale.setScalar(Math.max(0.001, 1 - dayness));
    if (sunLight.current) sunLight.current.intensity = 3 * dayness;
    if (moonLight.current) moonLight.current.intensity = 1.2 * (1 - dayness);
    if (landCol.current) {
      landCol.current.color.copy(tmpC.copy(COOL).lerp(WARM, dayness));
      landCol.current.opacity = 0.035 + 0.05 * Math.abs(dirRef.current);
    }
    if (seaCol.current) {
      seaCol.current.color.copy(tmpC.copy(WARM).lerp(COOL, dayness));
      seaCol.current.opacity = 0.035 + 0.05 * Math.abs(dirRef.current);
    }
    const wm = waveRef.current;
    if (wm) {
      const t = clock.getElapsedTime();
      const pa = wm.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        const x = waveBase[i * 3];
        const z = waveBase[i * 3 + 2];
        pa.setY(i, Math.sin(x * 5 + t * 1.8) * 0.012 + Math.sin(x * 2.3 - z * 3 + t * 1.1) * 0.01);
      }
      pa.needsUpdate = true;
      wm.geometry.computeVertexNormals();
    }
  });

  const highX = breeze.lowOver === 'darat' ? SEA_X : LAND_X;
  const lowX = breeze.lowOver === 'darat' ? LAND_X : SEA_X;
  const dirX = breeze.direction;
  const skyH = T + 5.3 - GB;

  return (
    <group>
      {/* Plinth */}
      <RoundedBox args={[W + 0.3, PL_H, D + 0.6]} radius={0.04} smoothness={3} position={[(X0 + X1) / 2, T + PL_H / 2, -0.15]} castShadow receiveShadow>
        <WoodMaterial repeat={[4, 1]} color="#7d5c3d" />
      </RoundedBox>
      {/* Backdrop: frame + painted sky (night underneath, day fades over it) */}
      <RoundedBox args={[W + 0.2, skyH + 0.1, 0.08]} radius={0.03} smoothness={3} position={[(X0 + X1) / 2, GB + skyH / 2, BACK_Z - 0.06]} castShadow receiveShadow>
        <WoodMaterial repeat={[4, 2]} color="#6b4a2f" />
      </RoundedBox>
      <mesh position={[(X0 + X1) / 2, GB + skyH / 2, BACK_Z - 0.015]}>
        <planeGeometry args={[W, skyH]} />
        <meshBasicMaterial map={skyNight} />
      </mesh>
      <mesh position={[(X0 + X1) / 2, GB + skyH / 2, BACK_Z - 0.01]}>
        <planeGeometry args={[W, skyH]} />
        <meshBasicMaterial ref={dayMat} map={skyDay} transparent opacity={initialDay} depthWrite={false} />
      </mesh>
      {/* Sun (HDR, blooms) and moon */}
      <group ref={sunRef} position={[2.6, T + 4.6, BACK_Z + 0.4]}>
        <mesh>
          <sphereGeometry args={[0.36, 32, 16]} />
          <meshBasicMaterial color={[5, 3.4, 1.4]} toneMapped={false} />
        </mesh>
        <pointLight ref={sunLight} color="#ffd9a0" intensity={0} distance={9} decay={1.5} />
      </group>
      <group ref={moonRef} position={[-4.3, T + 4.6, BACK_Z + 0.4]}>
        <mesh>
          <sphereGeometry args={[0.28, 32, 16]} />
          <meshStandardMaterial color="#d8dde4" emissive="#c9d3e2" emissiveIntensity={0.75} roughness={0.9} />
        </mesh>
        <pointLight ref={moonLight} color="#9fb4dd" intensity={0} distance={8} decay={1.5} />
      </group>

      {/* Land / sea-bed cross-section */}
      <mesh geometry={land} castShadow receiveShadow>
        <meshStandardMaterial attach="material-0" map={strata} roughness={0.92} />
        <meshStandardMaterial attach="material-1" map={surf} roughness={0.9} />
      </mesh>
      {/* Sea */}
      <mesh position={[X0 + waterW / 2, (GB + SEA_Y) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <boxGeometry args={[waterW - 0.02, SEA_Y - GB - 0.004, D - 0.02]} />
        <meshPhysicalMaterial color="#1f6f8f" transparent opacity={0.66} roughness={0.08} depthWrite={false} />
      </mesh>
      <mesh ref={waveRef} geometry={waveGeo} position={[X0 + waterW / 2, SEA_Y, 0]} renderOrder={LIQUID_RENDER_ORDER + 1}>
        <meshPhysicalMaterial color="#2d86a8" transparent opacity={0.55} roughness={0.04} clearcoat={1} clearcoatRoughness={0.03} depthWrite={false} />
      </mesh>

      {/* Scenery */}
      <Palm position={[0.35, surfaceY(0.35), -0.45]} height={1.05} lean={-0.28} seed={2} leaf={leaf} />
      <Palm position={[0.95, surfaceY(0.95), 0.45]} height={1.25} lean={-0.2} seed={5} leaf={leaf} />
      <Palm position={[3.95, surfaceY(3.95), -0.6]} height={0.95} lean={0.15} seed={9} leaf={leaf} />
      <House position={[3.0, surfaceY(3.0), -0.25]} yaw={-0.2} night={night} />
      <House position={[3.65, surfaceY(3.65), 0.5]} yaw={0.15} night={night} wall="#e9dcc4" />
      <Boat position={[-2.4, SEA_Y + 0.02, 0.35]} />

      {/* Air columns over each surface */}
      <mesh position={[LAND_X + 0.15, (SEA_Y + YH) / 2 + 0.1, 0]} renderOrder={4}>
        <cylinderGeometry args={[0.8, 0.8, YH - SEA_Y + 0.2, 40, 1, true]} />
        <meshStandardMaterial ref={landCol} transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} roughness={1} />
      </mesh>
      <mesh position={[SEA_X - 0.1, (SEA_Y + YH) / 2 + 0.1, 0]} renderOrder={4}>
        <cylinderGeometry args={[0.8, 0.8, YH - SEA_Y + 0.2, 40, 1, true]} />
        <meshStandardMaterial ref={seaCol} transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} roughness={1} />
      </mesh>

      <WindCell dirRef={dirRef} />

      {showVectors && (
        <>
          <Arrow3D from={[dirX > 0 ? -2.6 : 1.2, YL - 0.08, D / 2 + 0.15]} dir={[dirX, 0, 0]} length={3.8} color="#0ea5e9" radius={0.06} />
          <Arrow3D from={[dirX > 0 ? 1.2 : -2.6, YH + 0.25, D / 2 + 0.15]} dir={[-dirX, 0, 0]} length={3.8} color="#94a3b8" radius={0.04} />
        </>
      )}

      {/* Pressure symbols and labels */}
      <LabLabel position={[highX, YL + 0.75, 0.9]} text="H" color="#1d4ed8" fontSize={0.62} />
      <LabLabel position={[highX, YL + 0.3, 0.9]} text="Tekanan Tinggi" color="#1d4ed8" fontSize={0.2} />
      <LabLabel position={[lowX, YL + 0.75, 0.9]} text="L" color="#b91c1c" fontSize={0.62} />
      <LabLabel position={[lowX, YL + 0.3, 0.9]} text="Tekanan Rendah" color="#b91c1c" fontSize={0.2} />
      <LabLabel position={[lowX, YH - 0.6, 0.9]} text="udara hangat naik" color="#c2410c" fontSize={0.17} />
      <LabLabel position={[highX, YH - 0.6, 0.9]} text="udara sejuk turun" color="#1d4ed8" fontSize={0.17} />
      <LabLabel position={[3.2, T + 2.05, 0.9]} text={`Darat ${breeze.landC} deg C`} color="#7c2d12" fontSize={0.19} />
      <LabLabel position={[-5.0, T + 1.05, 1.0]} text={`Laut ${breeze.seaC} deg C`} color="#0c4a6e" fontSize={0.19} />
      <LabLabel
        position={[-0.9, T + 0.45, D / 2 + 1.3]}
        text={breeze.wind === 'angin laut' ? 'ANGIN LAUT (siang): laut -> darat' : 'ANGIN DARAT (malam): darat -> laut'}
        color="#0f172a"
        fontSize={0.22}
      />
      <LabLabel position={[-0.7, YH + 0.55, 0.4]} text="aliran balik di atas" color="#475569" fontSize={0.16} />
    </group>
  );
};
