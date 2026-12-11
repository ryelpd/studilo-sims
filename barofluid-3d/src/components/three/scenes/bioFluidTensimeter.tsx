import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { CastIronMaterial, Hose, SteelMaterial } from '../labGlassware';
import { getBaro, useBaro } from '../../../store/baroStore';
import { fmt, korotkoff, KorotkoffPhase } from '../../../physics/fluidEngine';
import {
  AnalogGauge,
  Beat,
  GaugeSpec,
  MapSet,
  V3,
  bandMaps,
  clamp,
  cuffLive,
  heightToNormalCanvas,
  lerp,
  makeCanvas,
  rng,
  shellGeometry,
  smoothstep,
  tissueMaps,
  toTex,
  useDisposable,
} from './bioFluidKit';
import { colorCells, makeRbcMaterial, useRbcGeometry } from './bioFluidHeart';

/* ============================================================================
 * Sphygmomanometer on an anatomical upper-arm model (cutaway shows the
 * brachial artery under the cuff: closed / turbulent / flowing).
 * ========================================================================== */

const T = TABLE_TOP_Y;
const ARM_X = 1.45;
const ARM_L = 2.7;
const ARM_Y = T + 0.64;
const ARM_Z = 1.25;
const PSI_C = -Math.asin(0.6); // wedge faces world (y, z) = (0.6, 0.8)
const ARM_W = 0.7;
const PSI0 = PSI_C + ARM_W;
const PSI1 = PSI_C + Math.PI * 2 - ARM_W;
const CUFF_Y0 = 0.72;
const CUFF_Y1 = 1.88;
const ART_RAD = 0.15;
const ART_R0 = 0.085;

const rArm = (y: number, psi: number) => {
  const t = clamp(y / ARM_L, 0, 1);
  return (lerp(0.42, 0.33, t) + 0.035 * Math.sin(Math.PI * t) ** 2) * (1 + 0.035 * Math.cos(2 * (psi - PSI_C)));
};

/** Arm-local (axis +y) → world. The arm group is rolled -90° about z. */
const armToWorld = (y: number, r: number, psi: number): THREE.Vector3 =>
  new THREE.Vector3(ARM_X + y, ARM_Y - r * Math.sin(psi), ARM_Z + r * Math.cos(psi));

const eLocal = (psi: number) => new THREE.Vector3(Math.sin(psi), 0, Math.cos(psi));
const tLocal = (psi: number) => new THREE.Vector3(Math.cos(psi), 0, -Math.sin(psi));

function weaveMaps(base: string): MapSet {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S);
  const img = ctx.createImageData(S, S);
  const h = new Float32Array(S * S);
  const c = new THREE.Color(base);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const wx = Math.sin((x / S) * Math.PI * 2 * 32);
      const wy = Math.sin((y / S) * Math.PI * 2 * 32);
      const over = ((Math.floor((x / S) * 32) + Math.floor((y / S) * 32)) & 1) === 0;
      const v = over ? 0.5 + 0.5 * Math.abs(wx) : 0.5 + 0.5 * Math.abs(wy);
      h[y * S + x] = v;
      const k = 0.82 + 0.3 * v;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, Math.round(Math.pow(c.r * k, 1 / 2.2) * 255));
      img.data[i + 1] = Math.min(255, Math.round(Math.pow(c.g * k, 1 / 2.2) * 255));
      img.data[i + 2] = Math.min(255, Math.round(Math.pow(c.b * k, 1 / 2.2) * 255));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = toTex(canvas, true, [10, 6]);
  const normalMap = toTex(heightToNormalCanvas(h, S, S, 1.2), false, [10, 6]);
  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
    },
  };
}

const SPHYGMO: GaugeSpec = {
  min: 0,
  max: 300,
  minor: 2,
  major: 10,
  labelStep: 20,
  startDeg: -150,
  sweepDeg: 300,
  unit: 'mmHg',
  brand: 'ANEROID',
};

/* ---------------------------------------------------------------------------
 * Brachial artery: a tube whose cross-section is squeezed flat under the cuff
 * ------------------------------------------------------------------------- */

const BR_RINGS = 90;
const BR_RAD = 16;
const BR_CELLS = 90;
const BR_CELL_R = 0.028;

const cuffWindow = (y: number) => smoothstep(CUFF_Y0 - 0.06, CUFF_Y0 + 0.14, y) * (1 - smoothstep(CUFF_Y1 - 0.14, CUFF_Y1 + 0.06, y));

interface Kstate {
  open: number;
  energy: number;
  prevOpen: number;
  ring: number;
  ringT: [number, number];
  squeeze: number;
  lastCuff: number;
}

export const Tensimeter: React.FC<{ beat: React.RefObject<Beat>; systolic: number; diastolic: number }> = ({ beat, systolic, diastolic }) => {
  const cuffMmHg = useBaro((s) => s.cuffMmHg);
  const phase: KorotkoffPhase = korotkoff(cuffMmHg, systolic, diastolic);
  const bpRef = useRef({ systolic, diastolic });
  useEffect(() => {
    bpRef.current = { systolic, diastolic };
  }, [systolic, diastolic]);

  /* Materials -------------------------------------------------------------- */
  const skinMaps = useDisposable(() => tissueMaps({ base: '#d7a083', seed: 41, streaks: 6, warp: 2, contrast: 0.08, mottle: 0.16, normalStrength: 0.7, repeat: [3, 2] }), []);
  const armSection = useDisposable(
    () =>
      bandMaps(
        [
          { to: 0.07, color: '#b88a4e' },
          { to: 0.19, color: '#ebdfc4' },
          { to: 0.79, color: '#99382e', fibres: 3 },
          { to: 0.92, color: '#e0bc68' },
          { to: 1, color: '#d49c80' },
        ],
        42,
      ),
    [],
  );
  const cuffSection = useDisposable(
    () =>
      bandMaps(
        [
          { to: 0.12, color: '#1c2a46' },
          { to: 0.2, color: '#2d2d30' },
          { to: 0.8, color: '#0e0e10' },
          { to: 0.88, color: '#2d2d30' },
          { to: 1, color: '#1c2a46' },
        ],
        43,
        0.1,
        1.2,
      ),
    [],
  );
  const fabric = useDisposable(() => weaveMaps('#22355c'), []);

  const mats = useMemo(() => {
    const skin = new THREE.MeshPhysicalMaterial({
      map: skinMaps.map,
      normalMap: skinMaps.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.5,
      sheen: 0.45,
      sheenColor: new THREE.Color('#ffd6bf'),
      clearcoat: 0.2,
      clearcoatRoughness: 0.45,
      side: THREE.DoubleSide,
    });
    const section = new THREE.MeshPhysicalMaterial({
      map: armSection.map,
      normalMap: armSection.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    });
    const cuff = new THREE.MeshPhysicalMaterial({
      map: fabric.map,
      normalMap: fabric.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.78,
      sheen: 1,
      sheenColor: new THREE.Color('#7088bb'),
      sheenRoughness: 0.5,
      side: THREE.DoubleSide,
    });
    const cuffCut = new THREE.MeshPhysicalMaterial({ map: cuffSection.map, roughness: 0.6, side: THREE.DoubleSide });
    const artery = new THREE.MeshPhysicalMaterial({
      color: '#b0322a',
      roughness: 0.3,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
      sheen: 0.4,
      sheenColor: new THREE.Color('#ff9a8a'),
      emissive: new THREE.Color('#ff3a1e'),
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    });
    const vein = new THREE.MeshPhysicalMaterial({ color: '#41609e', roughness: 0.32, clearcoat: 0.7, sheen: 0.3, sheenColor: new THREE.Color('#a8bcff') });
    const nerve = new THREE.MeshPhysicalMaterial({ color: '#e8cf6a', roughness: 0.45, clearcoat: 0.4, sheen: 0.4, sheenColor: new THREE.Color('#fff4c0') });
    const rubber = new THREE.MeshPhysicalMaterial({ color: '#1f2022', roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    return { skin, section, cuff, cuffCut, artery, vein, nerve, rubber };
  }, [skinMaps, armSection, cuffSection, fabric]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  /* Geometry ---------------------------------------------------------------- */
  const armGeo = useDisposable(
    () => shellGeometry({ y0: 0, y1: ARM_L, ny: 48, psi0: PSI0, psi1: PSI1, npsi: 64, nr: 3, rOut: rArm, capBottom: true, capTop: true }),
    [],
  );

  const inflate = clamp(cuffMmHg / 180, 0, 1);
  const inflateKey = Math.round(inflate * 60);
  const cuffGeo = useDisposable(() => {
    const k = inflateKey / 60;
    const th = (y: number) => {
      const edge = smoothstep(CUFF_Y0, CUFF_Y0 + 0.09, y) * (1 - smoothstep(CUFF_Y1 - 0.09, CUFF_Y1, y));
      return (0.03 + 0.075 * k) * (0.3 + 0.7 * edge);
    };
    return shellGeometry({
      y0: CUFF_Y0,
      y1: CUFF_Y1,
      ny: 26,
      psi0: PSI0,
      psi1: PSI1,
      npsi: 64,
      nr: 2,
      rIn: (y, psi) => rArm(y, psi) + 0.006,
      rOut: (y, psi) => rArm(y, psi) + 0.006 + th(y),
      capBottom: true,
      capTop: true,
    });
  }, [inflateKey]);

  // Dynamic brachial artery tube
  const artGeo = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    const n = (BR_RINGS + 1) * (BR_RAD + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < BR_RINGS; i++) {
      for (let j = 0; j < BR_RAD; j++) {
        const a = i * (BR_RAD + 1) + j;
        const b = a + BR_RAD + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    g.setIndex(idx);
    return g;
  }, []);
  const e1 = useMemo(() => eLocal(PSI_C), []);
  const e2 = useMemo(() => tLocal(PSI_C), []);

  const sideVessels = useMemo(() => {
    const mk = (radial: number, tang: number) => {
      const c = e1.clone().multiplyScalar(radial).addScaledVector(e2, tang);
      return new THREE.LineCurve3(new THREE.Vector3(c.x, 0.02, c.z), new THREE.Vector3(c.x, ARM_L - 0.02, c.z));
    };
    return { vein: mk(0.28, 0.08), nerve: mk(0.25, -0.1) };
  }, [e1, e2]);
  const veinGeo = useDisposable(() => new THREE.TubeGeometry(sideVessels.vein, 8, 0.042, 14, false), [sideVessels]);
  const nerveGeo = useDisposable(() => new THREE.TubeGeometry(sideVessels.nerve, 8, 0.022, 10, false), [sideVessels]);

  /* Red cells in the brachial artery ---------------------------------------- */
  const rbcGeo = useRbcGeometry();
  const rbcMat = useMemo(() => makeRbcMaterial(), []);
  useEffect(() => () => rbcMat.dispose(), [rbcMat]);
  const cellsRef = useRef<THREE.InstancedMesh>(null);
  const cells = useMemo(() => {
    const r = rng(91);
    return Array.from({ length: BR_CELLS }, () => ({
      y: r() * ARM_L,
      rho: Math.sqrt(r()) * 0.85,
      ang: r() * Math.PI * 2,
      swirl: (r() - 0.5) * 14,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)),
      axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      spin: 1 + r() * 2,
      jit: r() * 100,
    }));
  }, []);

  /* Sound rings + turbulence glow -------------------------------------------- */
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const glowRef = useRef<THREE.Mesh>(null);
  const glowGeo = useDisposable(() => {
    // half-sleeve hugging the back of the distal artery (turbulence glow)
    const pos: number[] = [];
    const idx: number[] = [];
    const NY = 12;
    const NT = 16;
    for (let i = 0; i <= NY; i++) {
      const y = CUFF_Y1 - 0.05 + (i / NY) * 0.65;
      for (let j = 0; j <= NT; j++) {
        const th = Math.PI * 0.5 + (j / NT) * Math.PI;
        const r = ART_R0 * 1.3;
        pos.push(
          e1.x * ART_RAD + r * (Math.cos(th) * e1.x + Math.sin(th) * e2.x),
          y,
          e1.z * ART_RAD + r * (Math.cos(th) * e1.z + Math.sin(th) * e2.z),
        );
      }
    }
    for (let i = 0; i < NY; i++) {
      for (let j = 0; j < NT; j++) {
        const a = i * (NT + 1) + j;
        const b = a + NT + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }, [e1, e2]);

  const st = useRef<Kstate>({ open: 1, energy: 0, prevOpen: 1, ring: 0, ringT: [1, 1], squeeze: 0, lastCuff: cuffMmHg });
  const bulbRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const s = st.current;
    if (cuffMmHg > s.lastCuff + 0.5 && !getBaro().cuffDeflating) s.squeeze = 1;
    s.lastCuff = cuffMmHg;
  }, [cuffMmHg]);

  const tmp = useMemo(
    () => ({ o: new THREE.Object3D(), q: new THREE.Quaternion(), v: new THREE.Vector3(), n: new THREE.Vector3() }),
    [],
  );
  const time = useRef(0);

  useFrame((_, delta) => {
    const b = beat.current;
    if (!b) return;
    const d = Math.min(delta, 0.05);
    time.current += d;
    const s = st.current;
    const { systolic: sys, diastolic: dia } = bpRef.current;
    const cuffNow = cuffLive.value;
    const ph = korotkoff(cuffNow, sys, dia);
    const P = dia + (sys - dia) * b.pulse;
    let raw = clamp((P - cuffNow) / 12, 0, 1);
    if (ph === 'tertutup') raw = 0;
    if (ph === 'lancar') raw = Math.max(raw, 0.88);
    s.prevOpen = s.open;
    s.open += (raw - s.open) * Math.min(1, d * 18);
    if (ph === 'turbulen' && raw > 0.05) s.energy = Math.min(1, s.energy + d * 6);
    else s.energy *= Math.exp(-d * 3);
    if (ph === 'turbulen' && s.prevOpen < 0.25 && s.open >= 0.25) {
      s.ringT[s.ring] = 0;
      s.ring = 1 - s.ring;
    }

    // Artery cross-section
    const pos = artGeo.getAttribute('position') as THREE.BufferAttribute;
    const nor = artGeo.getAttribute('normal') as THREE.BufferAttribute;
    const openC = Math.max(0.06, s.open);
    for (let i = 0; i <= BR_RINGS; i++) {
      const y = 0.02 + (i / BR_RINGS) * (ARM_L - 0.04);
      const w = cuffWindow(y);
      const distal = y > CUFF_Y1 ? s.open : 1;
      const swell = 1 + 0.08 * b.pulse * distal;
      const a = ART_R0 * swell * (1 - (1 - openC) * w);
      const c2 = ART_R0 * swell * (1 + 0.38 * (1 - openC) * w);
      for (let j = 0; j <= BR_RAD; j++) {
        // back half only: the vessel is opened towards the viewer so the cells show
        const th = Math.PI * 0.42 + (j / BR_RAD) * Math.PI * 1.16;
        const ct = Math.cos(th);
        const sn = Math.sin(th);
        const k = i * (BR_RAD + 1) + j;
        const cx = e1.x * ART_RAD;
        const cz = e1.z * ART_RAD;
        pos.setXYZ(k, cx + a * ct * e1.x + c2 * sn * e2.x, y, cz + a * ct * e1.z + c2 * sn * e2.z);
        tmp.n.set((ct / a) * e1.x + (sn / c2) * e2.x, 0, (ct / a) * e1.z + (sn / c2) * e2.z).normalize();
        nor.setXYZ(k, tmp.n.x, tmp.n.y, tmp.n.z);
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    mats.artery.emissiveIntensity = s.energy * (0.25 + 0.9 * b.pulse) * 0.9;

    // Cells
    const m = cellsRef.current;
    if (m) {
      if (!m.userData.colored) colorCells(m, BR_CELLS, 5);
      const { o, q } = tmp;
      const vBase = (0.35 + 1.5 * b.flowArt) * s.open;
      for (let i = 0; i < BR_CELLS; i++) {
        const c = cells[i];
        const w = cuffWindow(c.y);
        const sq = 1 - (1 - openC) * w;
        c.y += (vBase / Math.max(0.3, sq)) * d;
        if (c.y > ARM_L - 0.03) {
          c.y = 0.03;
          c.rho = Math.sqrt(Math.random()) * 0.85;
        }
        let yy = c.y;
        if (ph === 'tertutup' && c.y < CUFF_Y0) yy += Math.sin(b.phase * Math.PI * 2) * 0.02 * b.pulse;
        const turb = c.y > CUFF_Y1 && c.y < CUFF_Y1 + 0.8 ? s.energy * (1 - (c.y - CUFF_Y1) / 0.8) : 0;
        c.ang += c.swirl * turb * d;
        const jitter = turb * 0.35 * Math.sin(time.current * 9 + c.jit);
        const rr = clamp(c.rho + jitter, 0, 0.95);
        const ra = Math.max(0, ART_R0 * sq - BR_CELL_R * 0.6) * rr;
        const rb = Math.max(0, ART_R0 * (1 + 0.38 * (1 - openC) * w) - BR_CELL_R) * rr;
        const ca = Math.cos(c.ang);
        const sa = Math.sin(c.ang);
        o.position.set(
          e1.x * ART_RAD + ca * ra * e1.x + sa * rb * e2.x,
          yy + turb * 0.03 * Math.sin(time.current * 7 + c.jit),
          e1.z * ART_RAD + ca * ra * e1.z + sa * rb * e2.z,
        );
        q.setFromAxisAngle(c.axis, time.current * c.spin * (1 + turb * 4));
        o.quaternion.copy(c.q).multiply(q);
        const flat = clamp(sq * 1.6, 0.35, 1);
        o.scale.set(BR_CELL_R, BR_CELL_R * flat, BR_CELL_R);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

    // Sound rings at the stethoscope
    for (let k = 0; k < 2; k++) {
      const r = ringRefs.current[k];
      s.ringT[k] = Math.min(1, s.ringT[k] + d * 1.6);
      if (!r) continue;
      const t = s.ringT[k];
      r.visible = t < 1;
      r.scale.setScalar(1 + t * 2.4);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }
    if (glowRef.current) {
      const gm = glowRef.current.material as THREE.MeshBasicMaterial;
      gm.opacity = s.energy * (0.15 + 0.45 * b.pulse) * s.open;
      glowRef.current.visible = gm.opacity > 0.01;
    }

    // Bulb squeeze
    s.squeeze = Math.max(0, s.squeeze - d * 3.5);
    if (bulbRef.current) {
      const k = Math.sin(s.squeeze * Math.PI) * 0.22;
      bulbRef.current.scale.set(1 - k, 1 + k * 0.25, 1 - k);
    }
  });

  /* Gauge placement & hoses -------------------------------------------------- */
  const gauge = useMemo(() => {
    const pos = new THREE.Vector3(2.85, T + 1.52, -1.3);
    const rot = new THREE.Euler(-0.32, -0.28, 0);
    const mtx = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(1, 1, 1));
    const local = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(mtx);
    return { pos, rot, nipple: local(0, -0.6, -0.04), back: local(0, 0, -0.1) };
  }, []);

  const exits = useMemo(() => {
    const psi = Math.atan2(-0.8, -0.6) + Math.PI * 2;
    const at = (y: number) => armToWorld(y, rArm(y, psi) + 0.075, psi);
    return { psi, a: at(1.12), b: at(1.5), dir: new THREE.Vector3(0, 0.8, -0.6) };
  }, []);

  const bulb = useMemo(() => {
    const pos = new THREE.Vector3(4.05, T + 0.23, 2.42);
    const dir = new THREE.Vector3(0.25, 0.14, -0.96).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return { pos, dir, q, tip: pos.clone().addScaledVector(dir, 0.82) };
  }, []);

  const hosePts = (a: THREE.Vector3, da: THREE.Vector3, b: THREE.Vector3, db: THREE.Vector3, sag: number): V3[] => {
    const m = a.clone().lerp(b, 0.5);
    m.y = Math.min(a.y, b.y) - sag;
    return [a, a.clone().addScaledVector(da, 0.25), m, b.clone().addScaledVector(db, 0.25), b].map((v) => v.toArray() as V3);
  };
  const hoseGauge = useMemo(
    () => hosePts(exits.a, exits.dir, gauge.nipple, new THREE.Vector3(0, -1, 0.15).normalize(), 0.05),
    [exits, gauge],
  );
  const hoseBulb = useMemo(() => {
    const m1 = exits.b.clone().addScaledVector(exits.dir, 0.35);
    const pts = [
      exits.b,
      m1,
      new THREE.Vector3(3.55, T + 0.12, -0.12),
      new THREE.Vector3(4.42, T + 0.1, 0.62),
      bulb.tip.clone().addScaledVector(bulb.dir, 0.3),
      bulb.tip,
    ];
    return pts.map((v) => v.toArray() as V3);
  }, [exits, bulb]);

  /* Stethoscope ---------------------------------------------------------------- */
  const steth = useMemo(() => {
    const psi = PSI1 - 0.45;
    const y = 2.32;
    const r = rArm(y, psi) + 0.005;
    const pos = armToWorld(y, r, psi);
    const dir = new THREE.Vector3(0, -Math.sin(psi), Math.cos(psi)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const stem = pos.clone().addScaledVector(dir, 0.22);
    const yPiece = new THREE.Vector3(4.2, T + 0.06, -0.55);
    const tube: V3[] = [stem, stem.clone().addScaledVector(dir, 0.25), new THREE.Vector3(4.05, T + 1.1, 0.75), new THREE.Vector3(4.3, T + 0.55, -0.05), yPiece].map(
      (v) => v.toArray() as V3,
    );
    return { pos, q, dir, tube, yPiece };
  }, []);

  const bulbGeo = useDisposable(() => {
    const p: THREE.Vector2[] = [];
    const prof: [number, number][] = [
      [0.001, 0],
      [0.06, 0.005],
      [0.13, 0.04],
      [0.19, 0.12],
      [0.215, 0.24],
      [0.2, 0.36],
      [0.155, 0.47],
      [0.095, 0.55],
      [0.062, 0.6],
      [0.055, 0.66],
    ];
    prof.forEach(([r, y]) => p.push(new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(p, 40);
  }, []);
  const bulbMaps = useDisposable(() => tissueMaps({ base: '#2a2b2e', seed: 61, streaks: 30, warp: 0.05, contrast: 0.12, mottle: 0.1, normalStrength: 2.5 }), []);

  const deflating = useBaro((s) => s.cuffDeflating);
  const phaseText: Record<KorotkoffPhase, string> = {
    tertutup: 'Arteri tertutup: darah berhenti, tidak ada bunyi',
    turbulen: 'Aliran turbulen: bunyi Korotkoff terdengar',
    lancar: 'Aliran lancar: bunyi hilang',
  };
  const phaseColor: Record<KorotkoffPhase, string> = { tertutup: '#b91c1c', turbulen: '#b45309', lancar: '#15803d' };

  const saddles = [0.35, 2.4];

  return (
    <group>
      {/* Upper-arm model (cutaway) */}
      <group position={[ARM_X, ARM_Y, ARM_Z]} rotation={[0, 0, -Math.PI / 2]}>
        <mesh geometry={armGeo} material={[mats.skin, mats.section, mats.skin]} castShadow receiveShadow />
        <mesh geometry={cuffGeo} material={[mats.cuff, mats.cuffCut, mats.cuff]} castShadow receiveShadow />
        <mesh geometry={artGeo} material={mats.artery} frustumCulled={false} />
        <mesh geometry={veinGeo} material={mats.vein} />
        <mesh geometry={nerveGeo} material={mats.nerve} />
        <instancedMesh ref={cellsRef} args={[rbcGeo, rbcMat, BR_CELLS]} frustumCulled={false} />
        <mesh ref={glowRef} geometry={glowGeo} renderOrder={6}>
          <meshBasicMaterial color={[1.6, 0.5, 0.25]} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Rubber saddles holding the arm */}
      {saddles.map((y) => {
        const r = rArm(y, PSI_C + Math.PI) + 0.03;
        return (
          <group key={y} position={[ARM_X + y, ARM_Y, ARM_Z]}>
            <mesh rotation={[0, Math.PI / 2, Math.PI]} material={mats.rubber} castShadow>
              <torusGeometry args={[r, 0.035, 12, 32, Math.PI]} />
            </mesh>
            <mesh position={[0, -(r + (ARM_Y - T - r) / 2) + 0.02, 0]} material={mats.rubber} castShadow>
              <cylinderGeometry args={[0.045, 0.06, ARM_Y - T - r, 14]} />
            </mesh>
            <mesh position={[0, T - ARM_Y + 0.02, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.2, 0.22, 0.04, 28]} />
              <CastIronMaterial color="#2b2e33" />
            </mesh>
          </group>
        );
      })}

      {/* Cuff hose connectors */}
      {[exits.a, exits.b].map((p, i) => (
        <mesh key={i} position={p} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), exits.dir)} material={mats.rubber}>
          <cylinderGeometry args={[0.035, 0.045, 0.1, 14]} />
        </mesh>
      ))}
      <Hose points={hoseGauge} radius={0.032} color="#2b2c2f" />
      <Hose points={hoseBulb} radius={0.032} color="#2b2c2f" />

      {/* Aneroid gauge on a weighted desk stand */}
      <group position={gauge.pos} rotation={gauge.rot}>
        <AnalogGauge
          spec={SPHYGMO}
          radius={0.52}
          getValue={() => {
            const b = beat.current;
            const v = cuffLive.value;
            if (!b || v < 2) return v;
            const ph = korotkoff(v, bpRef.current.systolic, bpRef.current.diastolic);
            return v + b.pulse * (ph === 'turbulen' ? 2.4 : 0.7);
          }}
        />
        <mesh position={[0, -0.6, -0.04]} material={mats.rubber}>
          <cylinderGeometry args={[0.03, 0.04, 0.12, 12]} />
        </mesh>
      </group>
      <mesh position={[2.85, T + 0.03, -1.42]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.36, 0.06, 40]} />
        <CastIronMaterial color="#25282c" />
      </mesh>
      <StandRod from={[2.85, T + 0.06, -1.42]} to={gauge.back.toArray() as V3} />

      {/* Inflation bulb with release valve */}
      <group position={bulb.pos} quaternion={bulb.q}>
        <group ref={bulbRef}>
          <mesh geometry={bulbGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#ffffff"
              map={bulbMaps.map}
              normalMap={bulbMaps.normalMap}
              roughness={0.5}
              clearcoat={0.35}
              clearcoatRoughness={0.4}
            />
          </mesh>
        </group>
        <mesh position={[0, 0.7, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.055, 0.12, 20]} />
          <SteelMaterial roughness={0.15} />
        </mesh>
        <mesh position={[0.07, 0.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.07, 16]} />
          <SteelMaterial roughness={0.25} />
        </mesh>
        <mesh position={[0.115, 0.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 18]} />
          <SteelMaterial roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.79, 0]}>
          <cylinderGeometry args={[0.022, 0.03, 0.08, 12]} />
          <SteelMaterial roughness={0.15} />
        </mesh>
        <mesh position={[0, -0.01, 0]}>
          <cylinderGeometry args={[0.045, 0.05, 0.03, 16]} />
          <SteelMaterial roughness={0.2} />
        </mesh>
      </group>

      {/* Stethoscope chest piece over the brachial artery */}
      <group position={steth.pos} quaternion={steth.q}>
        <mesh position={[0, 0.003, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.006, 32]} />
          <meshPhysicalMaterial color="#202226" roughness={0.35} clearcoat={0.6} />
        </mesh>
        <mesh position={[0, 0.03, 0]} castShadow>
          <cylinderGeometry args={[0.105, 0.125, 0.05, 36]} />
          <SteelMaterial roughness={0.1} />
        </mesh>
        <mesh position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.09, 0.06, 24]} />
          <SteelMaterial roughness={0.12} />
        </mesh>
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.026, 0.12, 12]} />
          <SteelMaterial roughness={0.15} />
        </mesh>
        {[0, 1].map((k) => (
          <mesh key={k} ref={(m) => void (ringRefs.current[k] = m)} position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
            <torusGeometry args={[0.15, 0.008, 8, 48]} />
            <meshBasicMaterial color={[2.2, 1.35, 0.35]} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Hose points={steth.tube} radius={0.026} color="#25272b" />
      <mesh position={steth.yPiece}>
        <sphereGeometry args={[0.04, 16, 12]} />
        <SteelMaterial roughness={0.15} />
      </mesh>
      {(
        [
          [3.86, T + 0.05, -1.02],
          [4.42, T + 0.05, -0.95],
        ] as V3[]
      ).map((p, i) => (
        <group key={i}>
          <StandRod from={steth.yPiece.toArray() as V3} to={p} radius={0.014} />
          <mesh position={p}>
            <sphereGeometry args={[0.035, 14, 10]} />
            <meshPhysicalMaterial color="#141517" roughness={0.45} clearcoat={0.4} />
          </mesh>
        </group>
      ))}

      {/* Labels */}
      <LabLabel position={[2.75, T + 1.62, 1.6]} text={`Manset ${fmt(cuffMmHg)} mmHg${deflating ? ' (dikempiskan)' : ''}`} fontSize={0.19} />
      <LabLabel position={[2.75, T + 1.36, 1.7]} text={phaseText[phase]} fontSize={0.12} color={phaseColor[phase]} />
      <LabLabel position={[2.85, T + 2.3, -1.3]} text="Tensimeter (mmHg)" fontSize={0.15} color="#334155" />
      <LabLabel position={[3.95, T + 1.02, 1.75]} text="Arteri brakialis" fontSize={0.1} color="#991b1b" />
      <LabLabel position={[2.75, T + 0.1, 2.6]} text="Bunyi pertama = sistolik | bunyi hilang = diastolik" fontSize={0.11} color="#334155" />
    </group>
  );
};

const StandRod: React.FC<{ from: V3; to: V3; radius?: number }> = ({ from, to, radius = 0.03 }) => {
  const { mid, len, q } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dv = b.clone().sub(a);
    return {
      mid: a.clone().add(b).multiplyScalar(0.5),
      len: dv.length(),
      q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.join(','), to.join(',')]);
  return (
    <mesh position={mid} quaternion={q} castShadow>
      <cylinderGeometry args={[radius, radius, len, 14]} />
      <SteelMaterial roughness={0.14} />
    </mesh>
  );
};
