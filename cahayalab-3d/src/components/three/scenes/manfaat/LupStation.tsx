import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { PaperTag, TABLE_TOP } from '../../kit/props';
import { useDrag } from '../../kit/useDrag';
import { Label3D } from '../../Label3D';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { useManfaat, setManfaat, getManfaat } from '../../../../store/manfaatStore';
import { lupView } from '../../../../science/manfaat';
import { useUi } from '../../../../store/uiStore';
import { useLiveView, viewDisc } from './common';

/* ============================================================================
 * Stasiun 3 — Kaca Pembesar / Lup. A sheet with tiny printed text + ruler and
 * a leaf with an ant. The lens shows a live top-down view whose field shrinks
 * by the magnification from magnifier(); beyond the focal length the picture
 * turns upside down and blurry (low-resolution view).
 * ========================================================================== */

const T = TABLE_TOP;
const R_LENS = 0.05;
const CAM_H = 0.25;
const PAPER = { x: -0.17, z: 0.06, w: 0.3, d: 0.21 };
const LEAF: THREE.Vector3Tuple = [0.2, T + 0.003, 0.05];

/* --------------------------------------------------------- tiny-text sheet */

function sheetTexture() {
  const W = 2400;
  const H = Math.round((W * PAPER.d) / PAPER.w);
  const px = W / (PAPER.w * 1000); // pixels per millimetre
  return canvasTexture(W, H, (c, w, h) => {
    c.fillStyle = '#ecebe4';
    c.fillRect(0, 0, w, h);
    // faint notebook lines
    c.strokeStyle = 'rgba(56,189,248,0.35)';
    c.lineWidth = 2;
    for (let y = 22 * px; y < h - 30 * px; y += 7 * px) {
      c.beginPath();
      c.moveTo(12 * px, y);
      c.lineTo(w - 12 * px, y);
      c.stroke();
    }
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#059669';
    c.font = `700 ${5.5 * px}px Kalam, ${FONT}`;
    c.fillText('Catatan Pengamatan', 14 * px, 16 * px);
    const lines = [
      'Semut kecil membawa remah roti ke sarangnya.',
      'Cahaya membantu kita melihat benda di sekitar kita.',
      'Lup membuat tulisan yang kecil tampak lebih besar.',
      'Daun hijau memakai cahaya matahari untuk membuat makanan.',
      'Periskop memakai dua cermin datar untuk mengintip.',
      'Senter memakai cermin cekung agar sinarnya jauh.',
    ];
    const colors = ['#1e293b', '#1d4ed8', '#be123c', '#047857', '#7c3aed', '#b45309'];
    c.font = `600 ${3.1 * px}px ${FONT}`;
    lines.forEach((t, i) => {
      c.fillStyle = colors[i % colors.length];
      c.fillText(t, 14 * px, (22 + i * 7 - 1.4) * px);
    });
    // a ruler along the bottom edge (millimetre ticks, 0–20 cm)
    const y0 = h - 24 * px;
    c.fillStyle = '#fde68a';
    c.fillRect(10 * px, y0, 220 * px, 16 * px);
    c.strokeStyle = '#1f2937';
    c.fillStyle = '#1f2937';
    c.font = `600 ${2.6 * px}px ${FONT}`;
    c.textAlign = 'center';
    for (let mm = 0; mm <= 200; mm++) {
      const x = 15 * px + mm * px;
      const len = mm % 10 === 0 ? 6 : mm % 5 === 0 ? 4 : 2.4;
      c.lineWidth = mm % 10 === 0 ? 3 : 1.6;
      c.beginPath();
      c.moveTo(x, y0);
      c.lineTo(x, y0 + len * px);
      c.stroke();
      if (mm % 10 === 0) c.fillText(String(mm / 10), x, y0 + 10.5 * px);
    }
    c.textAlign = 'left';
    c.font = `600 ${2 * px}px ${FONT}`;
    c.fillText('cm', 218 * px, y0 + 14 * px);
  });
}

const Sheet: React.FC = () => {
  const tex = useMemo(sheetTexture, []);
  return (
    <group position={[PAPER.x, T, PAPER.z]} rotation={[0, 0.05, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0012, 0]} receiveShadow>
        <planeGeometry args={[PAPER.w, PAPER.d]} />
        <meshStandardMaterial map={tex} roughness={0.92} />
      </mesh>
    </group>
  );
};

/* --------------------------------------------------------------- leaf + ant */

function leafGeometry(len: number, wid: number) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.bezierCurveTo(-len / 4, wid * 0.62, len / 4, wid * 0.55, len / 2, 0);
  s.bezierCurveTo(len / 4, -wid * 0.55, -len / 4, -wid * 0.62, -len / 2, 0);
  const g = new THREE.ShapeGeometry(s, 24);
  const pos = g.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / len + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / len + 0.5;
    // gentle bend: edges curl up a little
    pos.setZ(i, Math.pow(Math.abs(pos.getY(i)) / (wid / 2), 2) * 0.006);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

const Ant: React.FC = () => {
  const g = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.35;
    const x = Math.cos(t) * 0.02;
    const z = Math.sin(t) * 0.01;
    if (g.current) {
      g.current.position.set(x, 0.0035 + Math.pow(z / 0.04, 2) * 0.006, z);
      g.current.rotation.y = -Math.atan2(Math.cos(t) * 0.01, -Math.sin(t) * 0.02);
    }
    if (legs.current) legs.current.rotation.y = Math.sin(clock.elapsedTime * 14) * 0.12;
  });
  const dark = <meshPhysicalMaterial color="#1c1917" roughness={0.3} clearcoat={0.8} />;
  return (
    <group ref={g} scale={1.5}>
      {/* ant body along +X: head, thorax, abdomen */}
      <mesh position={[0.0055, 0.0018, 0]} castShadow>
        <sphereGeometry args={[0.0019, 14, 10]} />
        {dark}
      </mesh>
      <mesh position={[0.0018, 0.0016, 0]} scale={[1.4, 0.9, 0.9]} castShadow>
        <sphereGeometry args={[0.0014, 12, 8]} />
        {dark}
      </mesh>
      <mesh position={[-0.0034, 0.002, 0]} scale={[1.45, 1, 1]} castShadow>
        <sphereGeometry args={[0.0026, 16, 10]} />
        {dark}
      </mesh>
      <group ref={legs} position={[0.0018, 0.0012, 0]}>
        {[-1, 0, 1].map((i) =>
          [-1, 1].map((s) => (
            <mesh key={`${i}${s}`} position={[i * 0.0015, -0.0004, s * 0.0028]} rotation={[s * 1.0, i * 0.5 * s, 0]}>
              <cylinderGeometry args={[0.00028, 0.00028, 0.0062, 4]} />
              {dark}
            </mesh>
          )),
        )}
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.0078, 0.0032, s * 0.0011]} rotation={[s * 0.5, 0, -0.9]}>
          <cylinderGeometry args={[0.0002, 0.0002, 0.0045, 4]} />
          {dark}
        </mesh>
      ))}
    </group>
  );
};

const LeafWithAnt: React.FC = () => {
  const geo = useMemo(() => leafGeometry(0.17, 0.085), []);
  return (
    <group position={LEAF} rotation={[0, 0.35, 0]}>
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <PbrMaterial tex="leaf_surface" repeat={[1, 1]} color="#bbf7d0" roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
      {/* stalk */}
      <mesh position={[-0.098, 0.002, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.0018, 0.0024, 0.035, 8]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.6} />
      </mesh>
      <Ant />
    </group>
  );
};

/* --------------------------------------------------------- magnifying glass */

const Magnifier: React.FC = () => {
  const x = useManfaat((s) => s.lupX);
  const z = useManfaat((s) => s.lupZ);
  const h = useManfaat((s) => s.lupH);
  const balanced = useUi((s) => s.quality) === 'balanced';
  const v = lupView(h);
  const group = useRef<THREE.Group>(null);
  const y = T + h / 100;
  // the paper region seen on the lens shrinks by the magnification
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(R_LENS / v.zoom / CAM_H));
  const fbo = useLiveView(
    v.sharp ? 512 : v.size === 0 ? 10 : 22,
    (cam) => {
      cam.fov = fov;
      cam.position.set(x, T + CAM_H, z);
      cam.up.set(0, 0, -1);
      cam.lookAt(x, T, z);
    },
    group,
    { key: 'lup', rotate: !v.upright },
  );
  const disc = useMemo(() => viewDisc(R_LENS * 0.97), []);
  const dome = useMemo(() => viewDisc(R_LENS * 0.99, 0.35), []);
  const drag = useDrag({
    axis: 'xz',
    planeY: y,
    bounds: [
      [-1.05, 1.05],
      [-0.45, 0.5],
    ],
    getPosition: () => [getManfaat().lupX, y, getManfaat().lupZ],
    onDrag: (p) => setManfaat({ lupX: Math.round(p.x * 1000) / 1000, lupZ: Math.round(p.z * 1000) / 1000 }),
  });
  return (
    <group>
      <group ref={group} position={[x, y, z]}>
        <group {...drag.handlers}>
          {/* coloured plastic frame */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[R_LENS + 0.004, 0.006, 16, 64]} />
            <PbrMaterial tex="toy_plastic" color="#f43f5e" roughness={0.3} clearcoat={0.8} />
          </mesh>
          {/* handle towards the viewer */}
          <group rotation={[0, -0.55, 0]}>
            <mesh position={[0, 0, R_LENS + 0.017]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.0075, 0.0075, 0.022, 16]} />
              <PbrMaterial tex="flashlight_metal" color="#e2e8f0" metalness={0.85} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, R_LENS + 0.085]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.0105, 0.1, 8, 20]} />
              <PbrMaterial tex="toy_plastic" color="#f59e0b" roughness={0.35} clearcoat={0.7} />
            </mesh>
          </group>
        </group>
        {/* glass lens: the magnified view lives on its upper face */}
        <mesh geometry={disc} rotation={[-Math.PI / 2, 0, v.upright ? 0 : Math.PI]} position={[0, 0.0045, 0]}>
          <meshBasicMaterial map={fbo.texture} toneMapped={false} />
        </mesh>
        <mesh geometry={dome} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0005, 0]}>
          <meshPhysicalMaterial color="#e0f2fe" transparent opacity={balanced ? 0.04 : 0.05} roughness={0.02} clearcoat={0.6} clearcoatRoughness={0.02} envMapIntensity={0.5} depthWrite={false} />
        </mesh>
        <mesh geometry={dome} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.0005, 0]}>
          <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.12} roughness={0.03} clearcoat={1} depthWrite={false} />
        </mesh>
      </group>
      <Label3D position={[x + (x > 0 ? -0.07 : 0.07), y + 0.03, z - 0.04]} title="Lup" sub={`${h.toLocaleString('id-ID')} cm di atas meja`} small side={x > 0 ? 'left' : 'right'} color="#e11d48" />
    </group>
  );
};

/* -------------------------------------------------------------- station */

export const LupStation: React.FC = () => (
  <group>
    <Sheet />
    <LeafWithAnt />
    <Magnifier />
    <Label3D position={[LEAF[0] - 0.02, T + 0.03, LEAF[2] - 0.07]} title="Semut di daun" small side="left" color="#15803d" />
    <Label3D position={[PAPER.x + 0.1, T + 0.03, PAPER.z - 0.13]} title="Tulisan kecil" small color="#0369a1" />
    <PaperTag text="Kaca Pembesar" color="#fecdd3" position={[0.04, T, -0.13]} rotation={[0, -0.05, 0]} width={0.22} />
  </group>
);
