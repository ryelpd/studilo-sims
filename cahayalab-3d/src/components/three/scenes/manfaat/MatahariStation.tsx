import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { KidTable, PaperTag, TABLE_TOP } from '../../kit/props';
import { Beam, LightSpot } from '../../kit/light';
import { useDrag } from '../../kit/useDrag';
import { Label3D } from '../../Label3D';
import { roomDark } from '../../Viewport';
import { getManfaat, setManfaat, useManfaat } from '../../../../store/manfaatStore';
import { cloudCover, lifeFromSun, SUN, sunAtTable } from '../../../../science/manfaat';
import { useUi } from '../../../../store/uiStore';

/* ============================================================================
 * Stasiun 4 — Cahaya Matahari untuk Kehidupan (garden outside the class).
 * Sun with an intensity slider and a draggable cloud. Sunlight on the mini
 * solar panel → electricity → garden lamp glows (solarOutput). Sunlight on
 * the water plant (Hydrilla) → photosynthesis → oxygen bubbles (bubbleRate).
 * ========================================================================== */

const T = TABLE_TOP;
const SUN_W = new THREE.Vector3(SUN.pos[0], T + SUN.pos[1], SUN.pos[2]);
const PANEL = new THREE.Vector3(-0.5, T, 0.16);
const LAMP = new THREE.Vector3(-0.06, T, 0.3);
const BEAKER = new THREE.Vector3(0.42, T, 0.06);
const POT = new THREE.Vector3(0.78, T, -0.18);
const BK = { r: 0.085, h: 0.25, water: 0.2 };

/** live sunlight that reaches the table (read inside useFrame) */
function liveSun() {
  const s = getManfaat();
  return sunAtTable(s.sun, s.cloudX);
}

/* ------------------------------------------------------------- garden */

const Garden: React.FC = () => {
  const pickets = useRef<THREE.InstancedMesh>(null);
  const sky = useRef<THREE.MeshBasicMaterial>(null);
  const N = 26;
  useLayoutEffect(() => {
    const m = pickets.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      o.position.set(-3.25 + i * 0.26, 0.45, -1.7);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  const skyCol = useMemo(() => new THREE.Color(), []);
  const day = useMemo(() => new THREE.Color('#bfe3ff'), []);
  const dusk = useMemo(() => new THREE.Color('#64748b'), []);
  const night = useMemo(() => new THREE.Color('#0f172a'), []);
  useFrame(() => {
    if (!sky.current) return;
    const s = getManfaat().sun;
    skyCol.copy(dusk).lerp(day, s).lerp(night, roomDark.k * 0.85);
    sky.current.color.copy(skyCol);
  });
  return (
    <group>
      {/* lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0.4]} receiveShadow>
        <circleGeometry args={[7, 48]} />
        <PbrMaterial tex="grass" repeat={[9, 9]} roughness={0.95} />
      </mesh>
      {/* sky backdrop behind the fence */}
      <mesh position={[0, 2.2, -2.6]}>
        <planeGeometry args={[16, 6]} />
        <meshBasicMaterial ref={sky} color="#bfe3ff" fog={false} toneMapped={false} />
      </mesh>
      {/* white picket fence */}
      <instancedMesh ref={pickets} args={[undefined, undefined, N]} castShadow receiveShadow>
        <boxGeometry args={[0.09, 0.9, 0.025]} />
        <PbrMaterial tex="painted_wood" color="#ffffff" roughness={0.5} />
      </instancedMesh>
      {[0.25, 0.7].map((y) => (
        <mesh key={y} position={[0, y, -1.72]} castShadow receiveShadow>
          <boxGeometry args={[6.9, 0.06, 0.02]} />
          <PbrMaterial tex="painted_wood" color="#f1f5f9" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
};

/* ----------------------------------------------------------- sun & cloud */

const Sun: React.FC = () => {
  const sun = useManfaat((s) => s.sun);
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useRef<THREE.Object3D>(null);
  const rays = useRef<THREE.InstancedMesh>(null);
  const spin = useRef<THREE.Group>(null);
  const core = useMemo(() => new THREE.Color('#ffd54a').multiplyScalar(1 + 2.2 * sun).lerp(new THREE.Color('#9ca3af'), sun < 0.02 ? 0.7 : 0), [sun]);
  useLayoutEffect(() => {
    if (light.current && target.current) light.current.target = target.current;
    const m = rays.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      o.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0);
      o.rotation.set(0, 0, a - Math.PI / 2);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame((_, dt) => {
    const s = liveSun();
    if (light.current) light.current.intensity = 1.8 * s;
    if (spin.current) spin.current.rotation.z += dt * 0.15;
  });
  return (
    <group>
      <group position={SUN_W}>
        <mesh>
          <sphereGeometry args={[0.11, 32, 20]} />
          <meshBasicMaterial color={core} toneMapped={false} />
        </mesh>
        <Billboard>
          <group ref={spin} scale={0.4 + 0.6 * sun}>
            <instancedMesh ref={rays} args={[undefined, undefined, 12]}>
              <coneGeometry args={[0.022, 0.07, 3]} />
              <meshBasicMaterial color={new THREE.Color('#fbbf24').multiplyScalar(0.6 + 1.6 * sun)} toneMapped={false} />
            </instancedMesh>
          </group>
          <LightSpot radius={0.28} strength={0.25 + 0.9 * sun} soft={1} color="#ffd76a" position={[0, 0, -0.02]} />
        </Billboard>
      </group>
      <directionalLight
        ref={light}
        position={SUN_W}
        color="#fff3d1"
        intensity={3}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={1.6}
        shadow-camera-bottom={-1.6}
        shadow-camera-near={0.1}
        shadow-camera-far={5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <object3D ref={target} position={[0.1, T, 0.1]} />
      <Label3D position={[SUN_W.x + 0.22, SUN_W.y + 0.02, SUN_W.z]} title="Matahari" sub={`${Math.round(sun * 100)}%`} small color="#d97706" />
    </group>
  );
};

const CLOUD_PUFFS: Array<[number, number, number, number]> = [
  [0, 0, 0, 0.1],
  [0.1, -0.02, 0.01, 0.075],
  [-0.1, -0.025, 0.0, 0.07],
  [0.05, 0.05, -0.01, 0.07],
  [-0.05, 0.04, 0.02, 0.065],
  [0.17, -0.04, 0.0, 0.05],
  [-0.17, -0.045, 0.0, 0.045],
];

const Cloud: React.FC = () => {
  const x = useManfaat((s) => s.cloudX);
  const puffs = useRef<THREE.InstancedMesh>(null);
  const y = T + SUN.cloudY;
  useLayoutEffect(() => {
    const m = puffs.current;
    if (!m) return;
    const o = new THREE.Object3D();
    CLOUD_PUFFS.forEach(([px, py, pz, r], i) => {
      o.position.set(px, py, pz);
      o.scale.setScalar(r);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, []);
  const drag = useDrag({
    axis: 'x',
    planeY: y,
    bounds: [[-1.5, 0.9]],
    getPosition: () => [getManfaat().cloudX, y, SUN.cloudZ],
    onDrag: (p) => setManfaat({ cloudX: Math.round(p.x * 100) / 100 }),
  });
  const cover = cloudCover(x);
  return (
    <group position={[x, y, SUN.cloudZ]}>
      <group {...drag.handlers}>
        <instancedMesh ref={puffs} args={[undefined, undefined, CLOUD_PUFFS.length]} castShadow>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color="#ffffff" roughness={1} emissive="#e2e8f0" emissiveIntensity={0.25} />
        </instancedMesh>
        {/* green grab ring */}
        <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.035, 0.007, 10, 32]} />
          <meshStandardMaterial color="#10b981" roughness={0.4} emissive="#10b981" emissiveIntensity={0.3} />
        </mesh>
      </group>
      <Label3D position={[0, 0.14, 0]} title="Awan" sub={cover > 0.5 ? 'menutupi matahari' : 'geser ke kiri/kanan'} small color="#475569" />
    </group>
  );
};

/* --------------------------------------------------- solar panel + lamp */

const SolarPanel: React.FC = () => {
  const tilt = useRef<THREE.Group>(null);
  // tilted up towards the sun (and a little towards the class so the cells show)
  useLayoutEffect(() => {
    const g = tilt.current;
    if (!g) return;
    const to = SUN_W.clone().sub(PANEL).setY(0).normalize();
    g.lookAt(PANEL.clone().add(new THREE.Vector3(0, 0.12, 0)).add(new THREE.Vector3(to.x * 0.45, 1, to.z * 0.2 + 0.55)));
  }, []);
  return (
    <group position={PANEL}>
      <mesh position={[0, 0.006, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.16, 0.012, 0.12]} />
        <PbrMaterial tex="painted_wood" color="#475569" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.008, 0.01, 0.1, 12]} />
        <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.85} roughness={0.3} />
      </mesh>
      <group ref={tilt} position={[0, 0.12, 0]}>
        {/* aluminium frame + solar cells, facing the sun (+Z of this group) */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.22, 0.012]} />
          <PbrMaterial tex="flashlight_metal" color="#e2e8f0" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.0065]}>
          <planeGeometry args={[0.3, 0.2]} />
          <PbrMaterial tex="solar_cell" repeat={[1.2, 0.8]} roughness={0.25} metalness={0.3} clearcoat={1} clearcoatRoughness={0.08} />
        </mesh>
      </group>
      <Label3D position={[0, 0.3, 0]} title="Panel surya mini" small color="#1d4ed8" />
    </group>
  );
};

const Wire: React.FC = () => {
  const geo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(PANEL.x + 0.02, T + 0.07, PANEL.z),
      new THREE.Vector3(PANEL.x + 0.07, T + 0.006, PANEL.z + 0.06),
      new THREE.Vector3((PANEL.x + LAMP.x) / 2, T + 0.006, PANEL.z + 0.17),
      new THREE.Vector3(LAMP.x - 0.06, T + 0.006, LAMP.z + 0.02),
      new THREE.Vector3(LAMP.x - 0.03, T + 0.012, LAMP.z),
    ]);
    return new THREE.TubeGeometry(c, 64, 0.0035, 8, false);
  }, []);
  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color="#111827" roughness={0.6} />
    </mesh>
  );
};

/** Soft glow around the lamp globe, as bright as the solar panel makes it. */
const LampHalo: React.FC<{ y: number }> = ({ y }) => {
  const sun = useManfaat((s) => s.sun);
  const cloudX = useManfaat((s) => s.cloudX);
  const p = lifeFromSun(sunAtTable(sun, cloudX)).power;
  return (
    <Billboard position={[0, y, 0]}>
      <LightSpot radius={0.09} strength={p * 0.9} soft={1} color="#ffd27a" />
    </Billboard>
  );
};

const GardenLamp: React.FC = () => {
  const globe = useRef<THREE.MeshPhysicalMaterial>(null);
  const bulb = useRef<THREE.PointLight>(null);
  const glowCol = useMemo(() => new THREE.Color('#ffcf6b'), []);
  useFrame(() => {
    const p = lifeFromSun(liveSun()).power;
    if (globe.current) {
      globe.current.emissiveIntensity = p * 4.5;
      globe.current.color.set(p > 0.02 ? '#fff7e0' : '#e5e7eb');
    }
    if (bulb.current) bulb.current.intensity = p * 1.4;
  });
  const post = 0.24;
  return (
    <group position={LAMP}>
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.024, 24]} />
        <PbrMaterial tex="painted_wood" color="#166534" roughness={0.45} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, post / 2, 0]} castShadow>
        <cylinderGeometry args={[0.008, 0.01, post, 12]} />
        <PbrMaterial tex="painted_wood" color="#15803d" roughness={0.45} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, post + 0.04, 0]}>
        <sphereGeometry args={[0.045, 32, 20]} />
        <meshPhysicalMaterial ref={globe} color="#fff7e0" emissive={glowCol} emissiveIntensity={0} roughness={0.35} transmission={0} transparent opacity={0.92} clearcoat={1} toneMapped={false} />
      </mesh>
      <mesh position={[0, post + 0.09, 0]} castShadow>
        <coneGeometry args={[0.055, 0.035, 24]} />
        <PbrMaterial tex="painted_wood" color="#15803d" roughness={0.45} clearcoat={0.5} />
      </mesh>
      <pointLight ref={bulb} position={[0, post + 0.04, 0]} color="#ffd27a" intensity={0} distance={0.9} decay={1.8} />
      <LampHalo y={post + 0.04} />
      <Label3D position={[0.05, post + 0.16, 0]} title="Lampu taman" small color="#15803d" />
    </group>
  );
};

/* ---------------------------------------------- water plant + bubbles */

const LEAVES_PER_WHORL = 4;
const STEMS: Array<{ x: number; z: number; lean: number; whorls: number }> = [
  { x: -0.02, z: 0.01, lean: -0.15, whorls: 11 },
  { x: 0.025, z: -0.012, lean: 0.18, whorls: 12 },
  { x: 0.004, z: 0.03, lean: 0.05, whorls: 10 },
  { x: -0.03, z: -0.025, lean: -0.05, whorls: 9 },
];

const Hydrilla: React.FC<{ onTips: (p: THREE.Vector3[]) => void }> = ({ onTips }) => {
  const leaves = useRef<THREE.InstancedMesh>(null);
  const stemGeos = useMemo(
    () =>
      STEMS.map((s) => {
        const top = BK.water - 0.012 - (12 - s.whorls) * 0.004;
        const c = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s.x, 0.02, s.z),
          new THREE.Vector3(s.x + s.lean * 0.15, top * 0.5, s.z),
          new THREE.Vector3(s.x + s.lean * 0.25, top, s.z + 0.01),
        ]);
        return { c, geo: new THREE.TubeGeometry(c, 24, 0.0016, 6, false) };
      }),
    [],
  );
  const count = STEMS.reduce((a, s) => a + s.whorls * LEAVES_PER_WHORL, 0);
  useLayoutEffect(() => {
    const m = leaves.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const tips: THREE.Vector3[] = [];
    let k = 0;
    STEMS.forEach((s, si) => {
      const { c } = stemGeos[si];
      for (let w = 0; w < s.whorls; w++) {
        const t = 0.12 + (w / (s.whorls - 1)) * 0.86;
        const p = c.getPoint(t);
        for (let j = 0; j < LEAVES_PER_WHORL; j++) {
          const a = (j / LEAVES_PER_WHORL) * Math.PI * 2 + w * 0.7 + si;
          const L = 0.009 * (1 - t * 0.3);
          o.position.set(p.x + Math.cos(a) * L * 0.5, p.y, p.z + Math.sin(a) * L * 0.5);
          o.rotation.set(0, -a, 0.55);
          o.scale.set(L, 0.0012, 0.0026);
          o.updateMatrix();
          m.setMatrixAt(k++, o.matrix);
          if (j === 0 && w % 2 === 1) tips.push(new THREE.Vector3(p.x + Math.cos(a) * L, p.y + 0.003, p.z + Math.sin(a) * L));
        }
      }
    });
    m.instanceMatrix.needsUpdate = true;
    onTips(tips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <group>
      {stemGeos.map((s, i) => (
        <mesh key={i} geometry={s.geo}>
          <meshStandardMaterial color="#3f7d1f" roughness={0.6} />
        </mesh>
      ))}
      <instancedMesh ref={leaves} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 10, 6]} />
        <PbrMaterial tex="leaf_surface" color="#a3e635" roughness={0.5} />
      </instancedMesh>
    </group>
  );
};

const MAX_BUBBLES = 56;

const Bubbles: React.FC<{ tips: React.RefObject<THREE.Vector3[]> }> = ({ tips }) => {
  const inst = useRef<THREE.InstancedMesh>(null);
  const st = useMemo(
    () => ({
      alive: new Uint8Array(MAX_BUBBLES),
      pos: Array.from({ length: MAX_BUBBLES }, () => new THREE.Vector3()),
      speed: new Float32Array(MAX_BUBBLES),
      size: new Float32Array(MAX_BUBBLES),
      phase: new Float32Array(MAX_BUBBLES),
      acc: 0,
      next: 0,
      o: new THREE.Object3D(),
    }),
    [],
  );
  useFrame(({ clock }, dtRaw) => {
    const m = inst.current;
    const list = tips.current;
    if (!m) return;
    const dt = Math.min(dtRaw, 0.05);
    const rate = lifeFromSun(liveSun()).rate;
    st.acc += rate * dt;
    while (st.acc >= 1 && list && list.length) {
      st.acc -= 1;
      // find a free slot
      for (let n = 0; n < MAX_BUBBLES; n++) {
        const i = (st.next + n) % MAX_BUBBLES;
        if (!st.alive[i]) {
          const tip = list[Math.floor(Math.random() * list.length)];
          st.pos[i].copy(tip);
          st.speed[i] = 0.035 + Math.random() * 0.03;
          st.size[i] = 0.0042 + Math.random() * 0.003;
          st.phase[i] = Math.random() * 6.28;
          st.alive[i] = 1;
          st.next = i + 1;
          break;
        }
      }
    }
    if (st.acc > 3) st.acc = 0;
    const o = st.o;
    for (let i = 0; i < MAX_BUBBLES; i++) {
      if (st.alive[i]) {
        const p = st.pos[i];
        p.y += st.speed[i] * dt;
        p.x += Math.sin(clock.elapsedTime * 6 + st.phase[i]) * 0.004 * dt;
        if (p.y > BK.water - 0.004) st.alive[i] = 0;
        o.position.copy(p);
        o.scale.setScalar(st.alive[i] ? st.size[i] : 0);
      } else o.scale.setScalar(0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={inst} args={[undefined, undefined, MAX_BUBBLES]} frustumCulled={false} renderOrder={3}>
      <sphereGeometry args={[1, 12, 8]} />
      <meshPhysicalMaterial color="#ffffff" roughness={0.05} metalness={0} clearcoat={1} transparent opacity={0.9} emissive="#e0f2fe" emissiveIntensity={0.6} />
    </instancedMesh>
  );
};

const Beaker: React.FC = () => {
  const balanced = useUi((s) => s.quality) === 'balanced';
  const tips = useRef<THREE.Vector3[]>([]);
  return (
    <group position={BEAKER}>
      {/* pebbles / soil on the bottom */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <cylinderGeometry args={[BK.r - 0.006, BK.r - 0.006, 0.018, 32]} />
        <PbrMaterial tex="potting_soil" repeat={[0.5, 0.2]} color="#d6c4a8" roughness={0.9} />
      </mesh>
      <Hydrilla onTips={(t) => (tips.current = t)} />
      <Bubbles tips={tips} />
      {/* water */}
      <mesh position={[0, (BK.water + 0.004) / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[BK.r - 0.004, BK.r - 0.004, BK.water - 0.004, 40, 1]} />
        <meshPhysicalMaterial color="#cdeefd" roughness={0.05} transparent opacity={0.28} depthWrite={false} clearcoat={1} />
      </mesh>
      {/* glass */}
      <mesh position={[0, BK.h / 2, 0]} renderOrder={4}>
        <cylinderGeometry args={[BK.r, BK.r, BK.h, 48, 1, true]} />
        {balanced ? (
          <meshPhysicalMaterial color="#f0f9ff" roughness={0.04} transparent opacity={0.18} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
        ) : (
          <meshPhysicalMaterial color="#f8fdff" roughness={0.03} transmission={1} thickness={0.004} ior={1.5} transparent opacity={0.6} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
        )}
      </mesh>
      <mesh position={[0, BK.h, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[BK.r, 0.003, 8, 48]} />
        <meshPhysicalMaterial color="#f8fdff" roughness={0.05} transparent opacity={0.5} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.002, 0]}>
        <cylinderGeometry args={[BK.r, BK.r, 0.004, 48]} />
        <meshPhysicalMaterial color="#e0f2fe" roughness={0.05} transparent opacity={0.4} />
      </mesh>
      <Label3D position={[0, BK.h + 0.06, 0]} title="Hydrilla (tumbuhan air)" sub="gelembung = oksigen" small color="#0e7490" />
    </group>
  );
};

/* ----------------------------------------------------------- pot plant */

const PotPlant: React.FC = () => {
  const sun = useManfaat((s) => s.sun);
  const cloudX = useManfaat((s) => s.cloudX);
  const lit = sunAtTable(sun, cloudX);
  const pot = useMemo(() => {
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.055, 0), new THREE.Vector2(0.072, 0.11), new THREE.Vector2(0.08, 0.11), new THREE.Vector2(0.08, 0.135), new THREE.Vector2(0.068, 0.135), new THREE.Vector2(0.062, 0.115)];
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const leafGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 16, 10);
    g.translate(1, 0, 0);
    return g;
  }, []);
  // leaves droop without light and perk up in the sun
  const lift = THREE.MathUtils.lerp(-0.55, 0.35, lit);
  return (
    <group position={POT}>
      <mesh geometry={pot} castShadow receiveShadow>
        <PbrMaterial tex="terracotta" repeat={[2, 0.6]} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.118, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.064, 32]} />
        <PbrMaterial tex="potting_soil" repeat={[0.3, 0.3]} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.004, 0.006, 0.17, 8]} />
        <meshStandardMaterial color="#3f6212" roughness={0.6} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group key={i} position={[0, 0.16 + (i % 3) * 0.04, 0]} rotation={[0, (i * Math.PI * 2) / 6 + i * 0.3, 0]}>
          <mesh geometry={leafGeo} rotation={[0, 0, lift + (i % 2) * 0.1]} scale={[0.04, 0.006, 0.02]} castShadow>
            <PbrMaterial tex="leaf_surface" color="#86efac" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* a flower that opens in the sunshine */}
      <group position={[0, 0.29, 0]} scale={0.6 + 0.4 * lit}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[Math.cos((i / 6) * Math.PI * 2) * 0.016, 0, Math.sin((i / 6) * Math.PI * 2) * 0.016]} scale={[0.014, 0.004, 0.01]} rotation={[0, -(i / 6) * Math.PI * 2, 0.3 * (1 - lit)]}>
            <sphereGeometry args={[1, 12, 8]} />
            <PbrMaterial tex="toy_plastic" color="#f472b6" roughness={0.5} />
          </mesh>
        ))}
        <mesh>
          <sphereGeometry args={[0.009, 14, 10]} />
          <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.5} />
        </mesh>
      </group>
      <Label3D position={[-0.05, 0.36, 0]} title="Tanaman pot" small side="left" color="#15803d" />
    </group>
  );
};

/* ------------------------------------------------------------ station */

export const MatahariStation: React.FC = () => {
  const sun = useManfaat((s) => s.sun);
  const cloudX = useManfaat((s) => s.cloudX);
  const lit = sunAtTable(sun, cloudX);
  return (
    <group>
      <Garden />
      <KidTable legColor="#22c55e" />
      <Sun />
      <Cloud />
      <SolarPanel />
      <Wire />
      <GardenLamp />
      <Beaker />
      <PotPlant />
      {/* sunbeams (Mode Jejak Sinar) onto the panel and the water plant */}
      {lit > 0.02 && (
        <>
          <Beam a={SUN_W.toArray()} b={[PANEL.x, T + 0.12, PANEL.z]} r0={0.05} r1={0.12} color="#ffe08a" strength={lit * 0.55} fadeEnd={0.6} />
          <Beam a={SUN_W.toArray()} b={[BEAKER.x, T + 0.12, BEAKER.z]} r0={0.05} r1={0.1} color="#ffe08a" strength={lit * 0.55} fadeEnd={0.6} />
        </>
      )}
      <PaperTag text="Energi Cahaya" color="#fef08a" position={[0.12, T, 0.48]} width={0.3} />
    </group>
  );
};
