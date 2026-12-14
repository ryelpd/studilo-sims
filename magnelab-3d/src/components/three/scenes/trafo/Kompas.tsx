import React, { useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { BENCH_TOP, LabBench } from '../../kit/Props';
import { Compass } from '../../kit/Compass';
import { Arrow3D } from '../../kit/Arrow3D';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { OKABE } from '../../kit/colors';
import { useUi } from '../../../../store/uiStore';
import { useTrafo } from '../../../../store/trafoStore';
import { compass, dirName, fmt } from '../../../../science/trafo';

/* ============================================================================
 * 4B · Kasus 4 — Navigasi kompas: deklinasi & inklinasi.
 * A topographic map on the bench (true north = −Z, printed "U" arrow), a
 * brass lab compass whose needle points to magnetic north (D east of true
 * north), a destination flag at the true bearing θ = θm + D, and a dip
 * circle aligned with the magnetic meridian whose needle tilts by I.
 * ========================================================================== */

const Y = BENCH_TOP;
const MAP_Y = Y + 0.035;
const CP: [number, number, number] = [-0.75, MAP_Y, 0.25];
const DIP: [number, number, number] = [1.55, Y, -0.25];
const rad = THREE.MathUtils.degToRad;

/** horizontal unit vector at bearing b (deg clockwise from true north = −Z) */
const bearingDir = (b: number): [number, number, number] => [Math.sin(rad(b)), 0, -Math.cos(rad(b))];

const ArcLine: React.FC<{ center: [number, number, number]; r: number; from: number; to: number; color: string; y?: number; dashed?: boolean }> = ({ center, r, from, to, color, y = 0.02, dashed }) => {
  const geom = useMemo(() => {
    const n = Math.max(4, Math.ceil(Math.abs(to - from) / 3));
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const b = from + ((to - from) * i) / n;
      const d = bearingDir(b);
      return new THREE.Vector3(center[0] + d[0] * r, center[1] + y, center[2] + d[2] * r);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.011, 6, false);
  }, [center, r, from, to, y]);
  return (
    <mesh geometry={geom} renderOrder={9}>
      <meshBasicMaterial color={color} toneMapped={false} transparent opacity={dashed ? 0.7 : 1} depthTest={false} />
    </mesh>
  );
};

let dipDial: THREE.CanvasTexture | null = null;
function dipDialTex() {
  if (dipDial) return dipDial;
  dipDial = canvasTexture(512, 512, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = '#f8f5ec';
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    for (let d = 0; d < 360; d += 5) {
      const a = (d * Math.PI) / 180;
      const r0 = d % 30 === 0 ? c * 0.78 : d % 10 === 0 ? c * 0.84 : c * 0.89;
      ctx.lineWidth = d % 30 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95);
      ctx.stroke();
    }
    ctx.fillStyle = '#1f2937';
    ctx.font = `700 ${w * 0.055}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of [0, 30, 60, 90]) {
      for (const [sx, sy] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const a = (d * Math.PI) / 180;
        ctx.fillText(String(d), c + sx * Math.cos(a) * c * 0.66, c + sy * Math.sin(a) * c * 0.66);
      }
    }
    ctx.fillStyle = '#b91c1c';
    ctx.font = `800 ${w * 0.07}px ${FONT}`;
    ctx.fillText('U', c + c * 0.5, c - c * 0.12);
  });
  return dipDial;
}

/** Dip circle (inklinometer): ring in the magnetic meridian plane, needle tilted by I. */
const DipCircle: React.FC<{ decl: number; incl: number; vectors: boolean; B: number } & ThreeElements['group']> = ({ decl, incl, vectors, B, ...rest }) => {
  const needle = useRef<THREE.Group>(null);
  const st = useRef({ a: 0, w: 0 });
  const target = rad(-incl); // +I: north end dips below horizontal
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    s.w += ((target - s.a) * 20 - s.w * 3) * dt;
    s.a += s.w * dt;
    if (needle.current) needle.current.rotation.z = s.a;
  });
  const R = 0.42;
  const H = 0.78;
  const halves = useMemo(() => {
    const mk = (sign: 1 | -1) => {
      const sh = new THREE.Shape();
      sh.moveTo(sign * R * 0.86, 0);
      sh.lineTo(0, 0.03);
      sh.lineTo(0, -0.03);
      sh.closePath();
      return new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false });
    };
    return { n: mk(1), s: mk(-1) };
  }, []);
  const L = 0.62;
  const ci = Math.cos(rad(incl));
  const si = Math.sin(rad(incl));
  return (
    <group {...rest}>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.4, 0.06, 40]} />
        <PbrMaterial tex="wood_base" roughness={0.5} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.04, 0.24, 16]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
      </mesh>
      {/* meridian plane: local +X = magnetic north */}
      <group position={[0, H, 0]} rotation={[0, Math.PI / 2 - rad(decl), 0]}>
        <mesh castShadow>
          <torusGeometry args={[R, 0.025, 14, 64]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.22} envMapIntensity={1.2} />
        </mesh>
        <mesh position={[0, -R - 0.07, 0]} castShadow>
          <boxGeometry args={[0.08, 0.16, 0.06]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.02]}>
          <circleGeometry args={[R - 0.02, 64]} />
          <meshStandardMaterial map={dipDialTex()} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
        <group ref={needle} position={[0, 0, 0.012]}>
          <mesh geometry={halves.n} castShadow>
            <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.3} />
          </mesh>
          <mesh geometry={halves.s} castShadow>
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.3} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.05, 12]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.2} />
          </mesh>
        </group>
        {vectors && (
          <>
            <Arrow3D from={[0, 0, 0.06]} dir={[ci, -si, 0]} length={L} color={OKABE.B} radius={0.016} />
            <Arrow3D from={[0, 0, 0.06]} dir={[1, 0, 0]} length={Math.max(0.05, L * Math.abs(ci))} color={OKABE.B} radius={0.015} dashed />
            <Arrow3D from={[L * ci, 0, 0.06]} dir={[0, -Math.sign(si) || 1, 0]} length={Math.max(0.02, L * Math.abs(si))} color={OKABE.B} radius={0.015} dashed />
            <Label3D position={[L * ci, -L * si, 0.06]} side="right" small color={OKABE.B} title={`B = ${fmt(B)} μT`} sub={`Bh = ${fmt(B * ci)} μT · Bv = ${fmt(B * si)} μT`} />
          </>
        )}
      </group>
    </group>
  );
};

/** Destination flag on a brass pin. */
const Flag: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    <mesh position={[0, 0.02, 0]} castShadow>
      <cylinderGeometry args={[0.06, 0.07, 0.04, 20]} />
      <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.3, 0]} castShadow>
      <cylinderGeometry args={[0.01, 0.01, 0.56, 10]} />
      <PbrMaterial tex="steel" color="#cbd5e1" metalness={1} roughness={0.25} />
    </mesh>
    <mesh position={[0.11, 0.5, 0]} castShadow>
      <boxGeometry args={[0.22, 0.13, 0.008]} />
      <meshPhysicalMaterial color="#dc2626" roughness={0.6} sheen={0.5} />
    </mesh>
  </group>
);

let northTex: THREE.CanvasTexture | null = null;
function northPrint() {
  if (northTex) return northTex;
  northTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3f2d1c';
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.08);
    ctx.lineTo(w * 0.68, h * 0.55);
    ctx.lineTo(w / 2, h * 0.45);
    ctx.lineTo(w * 0.32, h * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.font = `800 ${h * 0.3}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', w / 2, h * 0.78);
  });
  return northTex;
}

export const KompasTable: React.FC = () => {
  const ko = useTrafo((s) => s.ko);
  const fieldLines = useUi((u) => u.fieldLines);
  const high = useUi((u) => u.quality) === 'high';
  const r = compass(ko);
  const tb = r.bearingTrue;
  const dist = 1.25;
  const td = bearingDir(tb);
  const flagPos: [number, number, number] = [CP[0] + td[0] * dist, MAP_Y, CP[2] + td[2] * dist];
  const magN = bearingDir(ko.decl);
  const lift = 0.2;
  const arrowY = CP[1] + lift;
  return (
    <>
      <SceneCamera target={[0.2, 1.15, 0]} dir={[0.62, 0.8, 1]} fit={[5.2, 2.9]} minDistance={2} maxDistance={18} />
      <LabBench width={7} depth={4.2} />
      {/* map board */}
      <RoundedBox args={[4.4, 0.03, 3.0]} radius={0.01} smoothness={2} position={[-0.35, Y + 0.015, 0.1]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[2, 1.4]} roughness={0.5} />
      </RoundedBox>
      <mesh position={[-0.35, MAP_Y - 0.004, 0.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.25, 2.85]} />
        <PbrMaterial tex="trafo_topo_map" repeat={[1.5, 1]} roughness={0.85} normalScale={0.2} />
      </mesh>
      <mesh position={[-2.15, MAP_Y, -0.95]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.36, 0.36]} />
        <meshStandardMaterial map={northPrint()} transparent roughness={0.8} />
      </mesh>

      <Compass position={CP} radius={0.42} heading={Math.PI / 2 - rad(ko.decl)} glass={high} />
      <Flag position={flagPos} />

      {/* true north (geographic, printed reference) and magnetic north */}
      <Arrow3D from={[CP[0], arrowY, CP[2]]} dir={[0, 0, -1]} length={1.15} color={OKABE.v} radius={0.02} />
      <Arrow3D from={[CP[0], arrowY + 0.01, CP[2]]} dir={magN} length={1.0} color={OKABE.N} radius={0.02} />
      {/* line of sight to the destination */}
      <Arrow3D from={[CP[0] + td[0] * 0.5, arrowY - 0.08, CP[2] + td[2] * 0.5]} dir={td} length={dist - 0.62} color={OKABE.ink} radius={0.02} dashed />
      <ArcLine center={[CP[0], arrowY - 0.02, CP[2]]} r={0.62} from={0} to={tb} color={OKABE.v} />
      <ArcLine center={[CP[0], arrowY - 0.02, CP[2]]} r={0.74} from={ko.decl} to={ko.decl + ko.bearingMag} color={OKABE.N} dashed />
      {Math.abs(ko.decl) > 0.05 && <ArcLine center={[CP[0], arrowY - 0.02, CP[2]]} r={1.05} from={0} to={ko.decl} color={OKABE.B} />}

      <DipCircle position={DIP} decl={ko.decl} incl={ko.incl} vectors={fieldLines} B={ko.B} />

      <Label3D position={[CP[0], arrowY, CP[2] - 1.2]} side="left" small color={OKABE.v} title="Utara geografis" sub="(sebenarnya)" />
      <Label3D position={[CP[0] + magN[0] * 1.05, arrowY + 0.05, CP[2] + magN[2] * 1.05]} side="right" small color={OKABE.N} title="Utara magnet" sub={`D = ${fmt(Math.abs(ko.decl))}° ${dirName(ko.decl)}`} />
      <Label3D position={[flagPos[0], MAP_Y + 0.62, flagPos[2]]} side="center" small color="#b91c1c" title="Tujuan" sub={`θm = ${fmt(ko.bearingMag)}° → θ = ${fmt(tb)}°`} />
      <Label3D position={[CP[0] - 0.5, MAP_Y + 0.25, CP[2] + 0.4]} side="left" small color="#334155" title="Kompas" sub="jarum → utara magnet" />
      <Label3D position={[DIP[0], DIP[1] + 1.35, DIP[2]]} side="center" color={OKABE.v} title={`Inklinasi I = ${fmt(ko.incl)}°`} sub={ko.incl < 0 ? 'ujung utara jarum terangkat' : ko.incl > 0 ? 'ujung utara jarum menunduk' : 'jarum mendatar'} />
    </>
  );
};
