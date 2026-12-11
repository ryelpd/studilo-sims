import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { bubbleAtDepth, FLUIDS, fmt } from '../../../physics/fluidEngine';
import { getBaro, setBaro, useBaro } from '../../../store/baroStore';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { Glass, GLASS_RENDER_ORDER, LIQUID_RENDER_ORDER } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';
import { BrushedSteel, FONT, getSafeGlassMaterial, rng, useCanvasTexture, useDisposable, V3 } from './airPressureKit';

/* ============================================================================
 * Sea-water column: air bubbles leave a seabed vent at 40 m and grow as they
 * rise (bubbleAtDepth). The tracked bubble's depth is written to the store
 * a few times per second for the HUD readout.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const TX = -2.1;
const TW = 2.5;
const TD = 1.5;
const GT = 0.035;
const CAB_H = 0.42;
const TANK_BOT = T + CAB_H + 0.03;
const SAND_T = 0.14;
const SEABED_Y = TANK_BOT + SAND_T;
const MAX_DEPTH = 40;
const M = 0.11; // world units per metre of depth
const WTOP = SEABED_Y + MAX_DEPTH * M;
const TANK_TOP = WTOP + 0.2;
const R_SCALE = 0.028; // world units per mm of bubble radius
const POOL = 22;
const RIPPLES = 6;
const VENT: V3 = [TX - 0.35, SEABED_Y + 0.02, 0.05];
const IW = TW - 2 * GT;
const ID = TD - 2 * GT;

const depthAt = (y: number) => Math.max(0, (WTOP - y) / M);

function drawDepthScale(ctx: CanvasRenderingContext2D, w: number, h: number, span: number) {
  ctx.clearRect(0, 0, w, h);
  const yOf = (d: number) => ((d * M + 0.1) / span) * h;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  for (let d = 0; d <= MAX_DEPTH; d++) {
    const y = yOf(d);
    const major = d % 5 === 0;
    ctx.lineWidth = major ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(major ? w * 0.38 : w * 0.2, y);
    ctx.stroke();
    if (major) {
      ctx.font = `700 ${Math.round(h * 0.022)}px ${FONT}`;
      ctx.fillText(`${d} m`, w * 0.42, y);
    }
  }
}

function drawSizeScale(ctx: CanvasRenderingContext2D, w: number, h: number, span: number) {
  ctx.clearRect(0, 0, w, h);
  const pxPerUnit = h / span;
  const yOf = (d: number) => ((d * M + 0.1) / span) * h;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  for (let d = 0; d <= MAX_DEPTH; d += 10) {
    const b = bubbleAtDepth(d);
    const y = yOf(d) + (d === 0 ? 70 : 0);
    const r = b.radiusMm * R_SCALE * pxPerUnit;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w - r - 10, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = `700 ${Math.round(h * 0.02)}px ${FONT}`;
    ctx.fillText(`${Math.round(b.pressurePa / 1000)} kPa`, w - 2 * r - 22, y - h * 0.012);
    ctx.font = `600 ${Math.round(h * 0.016)}px ${FONT}`;
    ctx.fillText(`r ${b.radiusMm.toFixed(1).replace('.', ',')} mm`, w - 2 * r - 22, y + h * 0.013);
  }
}

/* ---------------------------------------------------------------------------
 * Seabed: sand, rocks around the vent, swaying seaweed
 * ------------------------------------------------------------------------- */

function rockGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const r = rng(seed);
  const a = r() * 10;
  const b = r() * 10;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
    const n = 1 + 0.18 * Math.sin(v.x * 3.1 + a) * Math.cos(v.z * 2.7 + b) + 0.08 * Math.sin(v.y * 7 + a);
    v.multiplyScalar(n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const Seabed: React.FC = () => {
  const sand = useMemo(() => getGranularMaps('#cdb68a', 0.35, [3, 2]), []);
  const rockMaps = useMemo(() => getGranularMaps('#6d6a64', 0.4, [2, 2]), []);
  const rocks = useMemo(() => {
    const r = rng(12);
    return Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + r() * 0.3;
      const near = i < 6;
      const rad = near ? 0.13 + r() * 0.04 : 0.45 + r() * 0.3;
      return {
        geo: rockGeometry(30 + i),
        pos: [VENT[0] + Math.cos(a) * rad, SEABED_Y + 0.02, VENT[2] + Math.sin(a) * rad * 0.8] as V3,
        scale: [0.07 + r() * 0.06, 0.05 + r() * 0.06, 0.07 + r() * 0.05] as V3,
        rot: r() * 6,
      };
    });
  }, []);
  React.useEffect(() => () => rocks.forEach((k) => k.geo.dispose()), [rocks]);

  const weeds = useMemo(() => {
    const r = rng(4);
    return Array.from({ length: 7 }, (_, i) => {
      const h = 0.5 + r() * 0.7;
      const g = new THREE.PlaneGeometry(0.07, h, 1, 12).translate(0, h / 2, 0);
      return {
        geo: g,
        base: Float32Array.from(g.attributes.position.array as Float32Array),
        pos: [TX + 0.25 + r() * 0.6 - (i % 2) * 1.2, SEABED_Y, -0.4 + r() * 0.5] as V3,
        yaw: r() * Math.PI,
        phase: r() * 6,
        h,
        color: i % 3 === 0 ? '#6f7a2a' : '#3d6b2a',
      };
    });
  }, []);
  React.useEffect(() => () => weeds.forEach((w) => w.geo.dispose()), [weeds]);
  const weedRefs = useRef<THREE.Mesh[]>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    weeds.forEach((w, k) => {
      const m = weedRefs.current[k];
      if (!m) return;
      const p = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const y = w.base[i * 3 + 1];
        const f = y / w.h;
        p.setX(i, w.base[i * 3] + Math.sin(t * 1.3 + w.phase + y * 3) * 0.06 * f * f);
        p.setZ(i, Math.cos(t * 0.9 + w.phase + y * 2) * 0.04 * f * f);
      }
      p.needsUpdate = true;
    });
  });

  return (
    <group>
      <mesh position={[TX, TANK_BOT + SAND_T / 2, 0]} receiveShadow>
        <boxGeometry args={[IW - 0.004, SAND_T, ID - 0.004]} />
        <meshStandardMaterial map={sand.map} normalMap={sand.normalMap} roughness={0.95} />
      </mesh>
      {rocks.map((k, i) => (
        <mesh key={i} geometry={k.geo} position={k.pos} scale={k.scale} rotation={[0, k.rot, 0]} castShadow receiveShadow>
          <meshStandardMaterial map={rockMaps.map} normalMap={rockMaps.normalMap} roughness={0.85} color="#a9a39a" />
        </mesh>
      ))}
      <mesh position={[VENT[0], SEABED_Y + 0.004, VENT[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.07, 24]} />
        <meshStandardMaterial color="#121212" roughness={1} />
      </mesh>
      {weeds.map((w, i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) weedRefs.current[i] = el;
          }}
          geometry={w.geo}
          position={w.pos}
          rotation={[0, w.yaw, 0]}
          castShadow
        >
          <meshStandardMaterial color={w.color} roughness={0.55} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Bubbles
 * ------------------------------------------------------------------------- */

interface BubbleState {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  phase: number;
}

const TrackedLabel: React.FC<{ groupRef: React.RefObject<THREE.Group | null> }> = ({ groupRef }) => {
  const depth = useBaro((s) => s.bubbleDepthM);
  const b = bubbleAtDepth(depth);
  return (
    <group ref={groupRef}>
      <LabLabel position={[0, 0.42, 0]} text={`Kedalaman ${fmt(depth, 1)} m`} color="#0f172a" fontSize={0.21} />
      <LabLabel position={[0, 0.14, 0]} text={`P = ${fmt(b.pressurePa / 1000)} kPa`} color="#b91c1c" fontSize={0.21} />
      <LabLabel position={[0, -0.14, 0]} text={`r = ${fmt(b.radiusMm, 1)} mm`} color="#1d4ed8" fontSize={0.21} />
      <LabLabel position={[0, -0.4, 0]} text={`V = ${fmt(b.volumeRatio, 2)} x V permukaan`} color="#334155" fontSize={0.16} />
    </group>
  );
};

const Bubbles: React.FC = () => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const ripple = useRef<THREE.InstancedMesh>(null);
  const marker = useRef<THREE.Mesh>(null);
  const labelRef = useRef<THREE.Group>(null);
  const geo = useDisposable(() => new THREE.SphereGeometry(1, 24, 16), []);
  const mat = useMemo(() => getSafeGlassMaterial(0.14, '#ffffff', 0.8, '1.05, 1.1, 1.12'), []);
  const ringGeo = useDisposable(() => new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), []);
  const ringMat = useDisposable(
    () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }),
    [],
  );
  const state = useMemo(() => {
    const r = rng(99);
    return {
      bubbles: Array.from({ length: POOL }, (): BubbleState => ({ alive: false, x: 0, y: 0, z: 0, phase: 0 })),
      ripples: Array.from({ length: RIPPLES }, () => ({ age: 1, x: 0, z: 0 })),
      nextRipple: 0,
      spawnT: 0,
      tracked: -1,
      writeT: 0,
      lastWritten: -1,
      rnd: r,
    };
  }, []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const s = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    m4.makeScale(0, 0, 0);
    for (let i = 0; i < POOL; i++) im.setMatrixAt(i, m4);
    im.instanceMatrix.needsUpdate = true;
  }, [m4]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const im = mesh.current;
    const rm = ripple.current;
    if (!im || !rm) return;
    const st = state;
    st.spawnT -= dt;
    if (st.spawnT <= 0) {
      st.spawnT = 0.42 + st.rnd() * 0.25;
      const k = st.bubbles.findIndex((b) => !b.alive);
      if (k >= 0) {
        const b = st.bubbles[k];
        b.alive = true;
        b.x = VENT[0] + (st.rnd() - 0.5) * 0.06;
        b.y = VENT[1];
        b.z = VENT[2] + (st.rnd() - 0.5) * 0.06;
        b.phase = st.rnd() * 6;
        if (st.tracked < 0) st.tracked = k;
      }
    }
    for (let i = 0; i < POOL; i++) {
      const b = st.bubbles[i];
      if (!b.alive) {
        m4.makeScale(0, 0, 0);
        im.setMatrixAt(i, m4);
        continue;
      }
      const d = depthAt(b.y);
      const r = bubbleAtDepth(d).radiusMm * R_SCALE;
      const rise = 0.3 + 2.4 * r;
      b.y += rise * dt;
      b.x += Math.sin(t * 3.1 + b.phase) * 0.12 * dt;
      b.z += Math.cos(t * 2.7 + b.phase) * 0.08 * dt;
      b.x = Math.min(TX + IW / 2 - r - 0.02, Math.max(TX - IW / 2 + r + 0.02, b.x));
      if (b.y >= WTOP - r * 0.3) {
        b.alive = false;
        const rp = st.ripples[st.nextRipple];
        st.nextRipple = (st.nextRipple + 1) % RIPPLES;
        rp.age = 0;
        rp.x = b.x;
        rp.z = b.z;
        if (st.tracked === i) st.tracked = -1;
        m4.makeScale(0, 0, 0);
        im.setMatrixAt(i, m4);
        continue;
      }
      const wob = 1 + Math.sin(t * 9 + b.phase) * 0.06 * (r / 0.13);
      v.set(b.x, b.y, b.z);
      s.set(r * wob, r * 0.86 / wob, r * wob);
      m4.compose(v, q, s);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;

    for (let k = 0; k < RIPPLES; k++) {
      const rp = st.ripples[k];
      if (rp.age < 1) rp.age = Math.min(1, rp.age + dt * 1.2);
      const sc = rp.age < 1 ? 0.05 + rp.age * 0.35 : 0;
      v.set(rp.x, WTOP + 0.006, rp.z);
      s.set(sc, 1, sc);
      m4.compose(v, q, s);
      rm.setMatrixAt(k, m4);
    }
    rm.instanceMatrix.needsUpdate = true;

    // tracked bubble: marker ring, label, occasional store write
    if (st.tracked < 0) {
      // adopt the youngest bubble still near the vent
      let best = -1;
      st.bubbles.forEach((b, i) => {
        if (b.alive && (best < 0 || b.y < st.bubbles[best].y)) best = i;
      });
      st.tracked = best;
    }
    const tb = st.tracked >= 0 ? st.bubbles[st.tracked] : null;
    if (marker.current) {
      marker.current.visible = !!tb;
      if (tb) {
        const r = bubbleAtDepth(depthAt(tb.y)).radiusMm * R_SCALE;
        marker.current.position.set(tb.x, tb.y, tb.z);
        marker.current.scale.setScalar(r * 1.65);
      }
    }
    if (labelRef.current && tb) labelRef.current.position.set(TX - IW / 2 - 1.75, tb.y, 0);
    st.writeT += dt;
    if (tb && st.writeT > 0.25) {
      st.writeT = 0;
      const d = Math.round(depthAt(tb.y) * 10) / 10;
      if (d !== st.lastWritten && d !== getBaro().bubbleDepthM) {
        st.lastWritten = d;
        setBaro({ bubbleDepthM: d });
      }
    }
  });

  return (
    <group>
      <instancedMesh ref={mesh} args={[geo, mat, POOL]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 1} />
      <instancedMesh ref={ripple} args={[ringGeo, ringMat, RIPPLES]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 1} />
      <mesh ref={marker} renderOrder={GLASS_RENDER_ORDER + 2}>
        <torusGeometry args={[1, 0.06, 8, 40]} />
        <meshBasicMaterial color={[2.2, 1.0, 0.25]} toneMapped={false} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <TrackedLabel groupRef={labelRef} />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Tank
 * ------------------------------------------------------------------------- */

const SeaWater: React.FC = () => {
  const geo = useDisposable(() => {
    const h = WTOP - SEABED_Y;
    const g = new THREE.BoxGeometry(IW - 0.006, h, ID - 0.006, 1, 16, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(p.count * 3);
    const top = new THREE.Color(FLUIDS.airLaut.color).lerp(new THREE.Color('#bfe9f2'), 0.25);
    const deep = new THREE.Color('#06283d');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const f = Math.min(1, Math.max(0, (p.getY(i) + h / 2) / h));
      c.copy(deep).lerp(top, Math.pow(f, 0.8));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);
  const surf = useDisposable(() => new THREE.PlaneGeometry(IW - 0.006, ID - 0.006, 40, 28).rotateX(-Math.PI / 2), []);
  const base = useMemo(() => Float32Array.from(surf.attributes.position.array as Float32Array), [surf]);
  const surfRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = surfRef.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    const p = m.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      p.setY(i, Math.sin(x * 9 + t * 2.2) * 0.006 + Math.sin(z * 11 - t * 1.7 + x * 3) * 0.005);
    }
    p.needsUpdate = true;
    m.geometry.computeVertexNormals();
  });
  return (
    <group>
      <mesh geometry={geo} position={[TX, (SEABED_Y + WTOP) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <meshPhysicalMaterial vertexColors transparent opacity={0.72} roughness={0.08} depthWrite={false} ior={1.33} envMapIntensity={0.45} />
      </mesh>
      <mesh ref={surfRef} geometry={surf} position={[TX, WTOP, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <meshPhysicalMaterial color="#7cc7da" transparent opacity={0.45} roughness={0.03} clearcoat={1} clearcoatRoughness={0.02} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const Tank: React.FC = () => {
  const glassH = TANK_TOP - TANK_BOT;
  const midY = (TANK_TOP + TANK_BOT) / 2;
  const span = MAX_DEPTH * M + 0.2;
  const depthW = 0.5;
  const sizeW = 0.85;
  const depthTex = useCanvasTexture(Math.round((2048 * depthW) / span), 2048, (ctx, w, h) => drawDepthScale(ctx, w, h, span), []);
  const sizeTex = useCanvasTexture(Math.round((2048 * sizeW) / span), 2048, (ctx, w, h) => drawSizeScale(ctx, w, h, span), []);
  const scaleY = WTOP + 0.1 - span / 2;
  const posts: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  return (
    <group>
      {/* Cabinet */}
      <RoundedBox args={[TW + 0.3, CAB_H, TD + 0.3]} radius={0.04} smoothness={4} position={[TX, T + CAB_H / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#17191c" roughness={0.32} clearcoat={1} clearcoatRoughness={0.08} />
      </RoundedBox>
      {[-0.48, 0.48].map((x) => (
        <mesh key={x} position={[TX + x, T + CAB_H / 2, TD / 2 + 0.151]}>
          <planeGeometry args={[0.9, CAB_H - 0.12]} />
          <meshPhysicalMaterial color="#202328" roughness={0.4} clearcoat={0.8} />
        </mesh>
      ))}
      {/* Glass panes */}
      {[-1, 1].map((sz) => (
        <mesh key={`z${sz}`} position={[TX, midY, sz * (TD / 2 - GT / 2)]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[TW, glassH, GT]} />
          <Glass opacity={0.05} edge={0.35} />
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={`x${sx}`} position={[TX + sx * (TW / 2 - GT / 2), midY, 0]} renderOrder={GLASS_RENDER_ORDER}>
          <boxGeometry args={[GT, glassH, TD - 2 * GT]} />
          <Glass opacity={0.05} edge={0.35} />
        </mesh>
      ))}
      {/* Aluminium frame */}
      {posts.map(([sx, sz]) => (
        <RoundedBox key={`${sx}${sz}`} args={[0.07, glassH + 0.04, 0.07]} radius={0.012} smoothness={2} position={[TX + sx * TW / 2, midY, sz * TD / 2]} castShadow>
          <BrushedSteel color="#c5cbd2" roughness={0.3} />
        </RoundedBox>
      ))}
      {[TANK_BOT, TANK_TOP].map((y) =>
        [-1, 1].map((sz) => (
          <RoundedBox key={`r${y}${sz}`} args={[TW + 0.07, 0.06, 0.07]} radius={0.012} smoothness={2} position={[TX, y, sz * TD / 2]} castShadow>
            <BrushedSteel color="#c5cbd2" roughness={0.3} />
          </RoundedBox>
        )),
      )}
      {[TANK_BOT, TANK_TOP].map((y) =>
        [-1, 1].map((sx) => (
          <RoundedBox key={`s${y}${sx}`} args={[0.07, 0.06, TD]} radius={0.012} smoothness={2} position={[TX + sx * TW / 2, y, 0]} castShadow>
            <BrushedSteel color="#c5cbd2" roughness={0.3} />
          </RoundedBox>
        )),
      )}
      {/* Printed scales on the front pane */}
      <mesh position={[TX - TW / 2 + 0.06 + depthW / 2, scaleY, TD / 2 + 0.003]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <planeGeometry args={[depthW, span]} />
        <meshBasicMaterial map={depthTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[TX + TW / 2 - 0.06 - sizeW / 2, scaleY, TD / 2 + 0.003]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <planeGeometry args={[sizeW, span]} />
        <meshBasicMaterial map={sizeTex} transparent depthWrite={false} />
      </mesh>
    </group>
  );
};

export const BubbleView: React.FC = () => {
  const bottom = bubbleAtDepth(MAX_DEPTH);
  const ratio = 1 / bottom.volumeRatio;
  return (
    <group>
      <Tank />
      <Seabed />
      <SeaWater />
      <Bubbles />
      <LabLabel position={[TX, TANK_TOP + 0.3, 0]} text="Kolom Air Laut (kedalaman 0 - 40 m)" fontSize={0.24} />
      <LabLabel position={[VENT[0] - 0.2, SEABED_Y + 0.5, TD / 2 + 0.25]} text="celah dasar laut" color="#e2e8f0" outlineColor="#0f172a" fontSize={0.14} />
      <LabLabel position={[2.35, T + 2.3, -0.2]} text="Makin dangkal: P air makin kecil," fontSize={0.18} />
      <LabLabel position={[2.35, T + 2.02, -0.2]} text="volume gelembung makin besar" fontSize={0.18} />
      <LabLabel position={[2.35, T + 1.66, -0.2]} text={`V permukaan = ${fmt(ratio, 1)} x V di dasar`} color="#1d4ed8" fontSize={0.18} />
      <LabLabel position={[2.35, T + 1.38, -0.2]} text="(P x V tetap - Hukum Boyle)" color="#1d4ed8" fontSize={0.16} />
    </group>
  );
};
