import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilMaterial } from '../../textures';
import { EXTRACT, GlassMaterial, PlasticMaterial, RubberMaterial, SAMPLE_TEX, SelectPad, SteelMaterial, WaterMaterial, roundRect, tubeGeometry, useCanvasTexture, useDisposable, vesselGeometry, SampleTag, StationTitle } from './parts';
import { PH_ANIM_SEC, getUji, setUji, sim, useUji, type PhMethod } from '../../../../store/ujiStore';
import { SAMPLES, SAMPLE_IDS, fmt, litmus, phCategory, universalColor, LITMUS_BLUE, LITMUS_RED, type SampleId } from '../../../../science/soilTests';

/* ============================================================================
 * 3B Stasiun 1 — Pengukuran pH: soil extracts in test tubes. Three methods:
 *  Indikator Universal (dropper + colour chart card), Kertas Lakmus (red/blue
 *  strips laid on a tile) and pH Meter Digital (probe dips into a beaker; LCD
 *  canvas texture).
 * ========================================================================== */

const TSP = 0.45;
const TR = 0.075;
const TH = 0.8;
const TY = 0.06; // tube bottom above bench (sits in rack)
const LIQ_TOP = 0.6;
const SED_TOP = 0.17;
const tubeX = (i: number) => (i - 1.5) * TSP - 0.25;
const RACK_Z = -0.25;

export const PhStation: React.FC<{ focused: boolean }> = ({ focused }) => {
  const sample = useUji((s) => s.sample);
  const method = useUji((s) => s.phMethod);
  const tested = useUji((s) => s.phTested);
  const running = useUji((s) => s.phRunning);
  const idx = SAMPLE_IDS.indexOf(sample);
  const sub = running ? 'Mengukur…' : `${method === 'universal' ? 'Indikator Universal' : method === 'lakmus' ? 'Kertas Lakmus' : 'pH Meter Digital'} · rentang pH 4,0 – 9,0`;
  return (
    <group>
      <StationTitle station="ph" y={1.55} title="1 · Pengukuran pH Tanah" sub={sub} color="#7c3aed" />
      <TubeRack />
      {SAMPLE_IDS.map((id, i) => (
        <ExtractTube key={id} id={id} x={tubeX(i)} selected={sample === id} universal={tested.universal.includes(id)} showLabel />
      ))}
      {/* litmus result tiles (one per tube) */}
      {SAMPLE_IDS.map((id, i) => (
        <LitmusTile key={id} x={tubeX(i)} ph={SAMPLES[id].chemical.ph} done={tested.lakmus.includes(id)} />
      ))}
      {method === 'universal' && (
        <>
          <IndicatorBottle position={[-1.75, 0, 0.45]} />
          <Dropper targetX={tubeX(idx)} running={running?.method === 'universal'} />
          <ColorChart position={[1.25, 0, 0.1]} />
        </>
      )}
      {method === 'lakmus' && (
        <>
          <LitmusVials position={[-1.72, 0, 0.42]} />
          <DippingStrips targetX={tubeX(idx)} running={running?.method === 'lakmus'} />
        </>
      )}
      {method === 'meter' && <PhMeter sample={sample} running={running?.method === 'meter'} tested={tested.meter.includes(sample)} focused={focused} />}
      {focused && <PhReadout sample={sample} x={tubeX(idx)} method={method} tested={tested[method].includes(sample)} />}
    </group>
  );
};

const PhReadout: React.FC<{ sample: SampleId; x: number; method: PhMethod; tested: boolean }> = ({ sample, x, method, tested }) => {
  if (!tested) return null;
  const ph = SAMPLES[sample].chemical.ph;
  const lm = litmus(ph);
  const title = method === 'lakmus' ? `Lakmus: ${lm.conclusion}` : method === 'universal' ? `Warna ≈ pH ${Math.round(ph)}` : `pH ${fmt(ph)}`;
  return <Label3D position={[x, 0.06, 0.45]} side="center" title={title} sub={phCategory(ph)} color="#6d28d9" small />;
};

const TubeRack: React.FC = () => (
  <group position={[-0.25, 0, RACK_Z]}>
    {[0.02, 0.42].map((y) => (
      <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.05, 0.03, 0.26]} />
        <PlasticMaterial color="#f1f5f9" rough={0.5} />
      </mesh>
    ))}
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * 1.0, 0.22, 0]} castShadow>
        <boxGeometry args={[0.04, 0.42, 0.26]} />
        <PlasticMaterial color="#f1f5f9" rough={0.5} />
      </mesh>
    ))}
    {/* hole rims */}
    {SAMPLE_IDS.map((_, i) => (
      <mesh key={i} position={[(i - 1.5) * TSP, 0.437, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[TR + 0.012, 0.008, 8, 28]} />
        <PlasticMaterial color="#cbd5e1" />
      </mesh>
    ))}
  </group>
);

const ExtractTube: React.FC<{ id: SampleId; x: number; selected: boolean; universal: boolean; showLabel: boolean }> = ({ id, x, selected, universal, showLabel }) => {
  const geom = useDisposable(() => tubeGeometry(TR, TH), []);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const capMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const vt = SAMPLE_TEX[id];
  const extract = useMemo(() => new THREE.Color(EXTRACT[id]), [id]);
  const ind = useMemo(() => new THREE.Color(universalColor(SAMPLES[id].chemical.ph)), [id]);
  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    const run = getUji().phRunning;
    let k = universal ? 1 : 0;
    if (run && run.method === 'universal' && run.sample === id) k = THREE.MathUtils.smoothstep(sim.phT, 1.15, 2.1);
    tmp.copy(extract).lerp(ind, k);
    if (mat.current) {
      mat.current.color.copy(tmp);
      mat.current.opacity = 0.55 + 0.3 * k;
    }
    if (capMat.current) {
      capMat.current.color.copy(tmp);
      capMat.current.opacity = 0.55 + 0.3 * k;
    }
  });
  const ri = TR - 0.011;
  return (
    <group position={[x, TY, RACK_Z]}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          setUji({ sample: id });
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <mesh geometry={geom} castShadow>
          <GlassMaterial />
        </mesh>
        {/* settled soil in the round bottom */}
        <mesh position={[0, TR, 0]}>
          <sphereGeometry args={[ri, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <SoilMaterial tex={vt.tex} color={vt.color} repeat={[0.6, 0.6]} />
        </mesh>
        <mesh position={[0, (TR + SED_TOP) / 2, 0]}>
          <cylinderGeometry args={[ri, ri, SED_TOP - TR, 24]} />
          <SoilMaterial tex={vt.tex} color={vt.color} repeat={[0.8, 0.3]} />
        </mesh>
        <mesh position={[0, (SED_TOP + LIQ_TOP) / 2, 0]} renderOrder={2}>
          <cylinderGeometry args={[ri, ri, LIQ_TOP - SED_TOP, 24]} />
          <meshPhysicalMaterial ref={mat} color={EXTRACT[id]} roughness={0.08} transparent opacity={0.55} depthWrite={false} clearcoat={0.5} />
        </mesh>
        <mesh position={[0, LIQ_TOP + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <circleGeometry args={[ri, 24]} />
          <meshPhysicalMaterial ref={capMat} color={EXTRACT[id]} roughness={0.05} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      </group>
      <SelectPad position={[0, 0.39, 0]} radius={TR + 0.03} active={selected} color="#8b5cf6" />
      {showLabel && <SampleTag position={[0, TH + 0.22, 0]} side="center" title={SAMPLES[id].short} color={selected ? '#6d28d9' : '#334155'} small active={selected} onClick={() => setUji({ sample: id })} />}
    </group>
  );
};

/* ------------------------------------------------- universal indicator --- */

const IndicatorBottle: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const g = useDisposable(() => vesselGeometry(0.12, 0.3, 0.012, 0.02, 0.0), []);
  return (
    <group position={position}>
      <mesh geometry={g} castShadow>
        <GlassMaterial tint="#d9a35b" />
      </mesh>
      <mesh position={[0, 0.13, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.105, 0.105, 0.22, 24]} />
        <WaterMaterial color="#3f7a3a" opacity={0.7} />
      </mesh>
      <mesh position={[0, 0.33, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.06, 20]} />
        <PlasticMaterial color="#111827" />
      </mesh>
      {/* label wrap */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.122, 0.122, 0.12, 32, 1, true]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.8} />
      </mesh>
      <Label3D position={[0, 0.5, 0]} side="center" title="Indikator Universal" color="#15803d" small />
    </group>
  );
};

const Dropper: React.FC<{ targetX: number; running: boolean }> = ({ targetX, running }) => {
  const g = useRef<THREE.Group>(null);
  const drop = useRef<THREE.Mesh>(null);
  const home = useMemo(() => new THREE.Vector3(-1.75, 0.62, 0.45), []);
  const over = useMemo(() => new THREE.Vector3(targetX, TY + TH + 0.12, RACK_Z), [targetX]);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const t = running ? sim.phT : 0;
    const go = THREE.MathUtils.smoothstep(t, 0, 0.7) * (1 - THREE.MathUtils.smoothstep(t, 1.6, PH_ANIM_SEC));
    v.copy(home).lerp(over, go);
    v.y += Math.sin(go * Math.PI) * 0.35;
    g.current?.position.copy(v);
    if (drop.current) {
      const f = THREE.MathUtils.clamp((t - 0.75) / 0.4, 0, 1);
      drop.current.visible = running && t > 0.75 && t < 1.15;
      drop.current.position.y = -0.02 - f * f * (TH + 0.12 - LIQ_TOP + 0.02);
    }
  });
  return (
    <group ref={g}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.006, 0.24, 12]} />
        <GlassMaterial />
      </mesh>
      <mesh position={[0, 0.29, 0]} castShadow>
        <capsuleGeometry args={[0.03, 0.08, 6, 14]} />
        <RubberMaterial color="#111827" />
      </mesh>
      <mesh ref={drop} visible={false}>
        <sphereGeometry args={[0.014, 10, 8]} />
        <meshPhysicalMaterial color="#3f7a3a" roughness={0.05} transparent opacity={0.85} />
      </mesh>
    </group>
  );
};

const ColorChart: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const tex = useCanvasTexture(
    1024,
    640,
    (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 50px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Bagan Warna Indikator Universal', w / 2, 80);
      const n = 11;
      const sw = (w - 120) / n;
      for (let i = 0; i < n; i++) {
        const ph = 4 + i * 0.5;
        roundRect(ctx, 60 + i * sw + 6, 140, sw - 12, 260, 18);
        ctx.fillStyle = universalColor(ph);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = `${Number.isInteger(ph) ? 800 : 600} ${Number.isInteger(ph) ? 46 : 32}px system-ui, sans-serif`;
        ctx.fillText(fmt(ph, Number.isInteger(ph) ? 0 : 1), 60 + i * sw + sw / 2, 460);
      }
      ctx.font = '600 34px system-ui, sans-serif';
      ctx.fillStyle = '#b91c1c';
      ctx.textAlign = 'left';
      ctx.fillText('← masam', 60, 560);
      ctx.fillStyle = '#15803d';
      ctx.textAlign = 'center';
      ctx.fillText('netral', w / 2, 560);
      ctx.fillStyle = '#1d4ed8';
      ctx.textAlign = 'right';
      ctx.fillText('basa →', w - 60, 560);
    },
    [],
  );
  return (
    <group position={position} rotation={[0, -0.2, 0]}>
      <mesh position={[0, 0.36, 0]} rotation={[-0.18, 0, 0]} castShadow>
        <boxGeometry args={[0.9, 0.56, 0.012]} />
        <meshStandardMaterial attach="material-0" color="#e2e8f0" />
        <meshStandardMaterial attach="material-1" color="#e2e8f0" />
        <meshStandardMaterial attach="material-2" color="#e2e8f0" />
        <meshStandardMaterial attach="material-3" color="#e2e8f0" />
        <meshPhysicalMaterial attach="material-4" map={tex} roughness={0.35} clearcoat={0.6} />
        <meshStandardMaterial attach="material-5" color="#e2e8f0" />
      </mesh>
      <mesh position={[0, 0.04, -0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.08, 0.16]} />
        <PlasticMaterial color="#334155" />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------- litmus --- */

const Strip: React.FC<{ base: string; dipped: string; dippedFrac?: number }> = ({ base, dipped, dippedFrac = 0.45 }) => {
  const L = 0.18;
  return (
    <group>
      <mesh position={[0, L * dippedFrac + (L * (1 - dippedFrac)) / 2, 0]} castShadow>
        <boxGeometry args={[0.035, L * (1 - dippedFrac), 0.003]} />
        <meshStandardMaterial color={base} roughness={0.95} />
      </mesh>
      <mesh position={[0, (L * dippedFrac) / 2, 0]} castShadow>
        <boxGeometry args={[0.035, L * dippedFrac, 0.003]} />
        <meshStandardMaterial color={dipped} roughness={0.9} />
      </mesh>
    </group>
  );
};

const LitmusTile: React.FC<{ x: number; ph: number; done: boolean }> = ({ x, ph, done }) => {
  const lm = litmus(ph);
  return (
    <group position={[x, 0, 0.22]}>
      <mesh position={[0, 0.008, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.36, 0.016, 0.24]} />
        <meshPhysicalMaterial color="#fbfbfa" roughness={0.15} clearcoat={0.8} />
      </mesh>
      {done && (
        <>
          <group position={[-0.06, 0.019, 0.09]} rotation={[-Math.PI / 2, 0, 0]}>
            <Strip base={LITMUS_RED} dipped={lm.redStrip} />
          </group>
          <group position={[0.06, 0.019, 0.09]} rotation={[-Math.PI / 2, 0, 0]}>
            <Strip base={LITMUS_BLUE} dipped={lm.blueStrip} />
          </group>
        </>
      )}
    </group>
  );
};

const LitmusVials: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {[
      [-0.09, LITMUS_RED],
      [0.09, LITMUS_BLUE],
    ].map(([dx, c]) => (
      <group key={String(dx)} position={[Number(dx), 0, 0]}>
        <mesh position={[0, 0.11, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.22, 24]} />
          <PlasticMaterial color={String(c)} rough={0.5} />
        </mesh>
        <mesh position={[0, 0.235, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.075, 0.04, 24]} />
          <PlasticMaterial color="#f8fafc" />
        </mesh>
      </group>
    ))}
    <Label3D position={[0, 0.45, 0]} side="center" title="Kertas Lakmus" sub="merah & biru" color="#b91c1c" small />
  </group>
);

const DippingStrips: React.FC<{ targetX: number; running: boolean }> = ({ targetX, running }) => {
  const g = useRef<THREE.Group>(null);
  const home = useMemo(() => new THREE.Vector3(-1.72, 0.32, 0.42), []);
  const over = useMemo(() => new THREE.Vector3(targetX, TY + TH + 0.05, RACK_Z), [targetX]);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    if (!g.current) return;
    const t = running ? sim.phT : 0;
    g.current.visible = running;
    const go = THREE.MathUtils.smoothstep(t, 0, 0.6) * (1 - THREE.MathUtils.smoothstep(t, 1.9, PH_ANIM_SEC));
    v.copy(home).lerp(over, go);
    const dip = THREE.MathUtils.smoothstep(t, 0.6, 1.0) * (1 - THREE.MathUtils.smoothstep(t, 1.4, 1.8));
    v.y -= dip * (TY + TH + 0.05 - LIQ_TOP + 0.06);
    g.current.position.copy(v);
  });
  return (
    <group ref={g} visible={false}>
      <group position={[-0.022, 0, 0]}>
        <Strip base={LITMUS_RED} dipped={LITMUS_RED} />
      </group>
      <group position={[0.022, 0, 0]}>
        <Strip base={LITMUS_BLUE} dipped={LITMUS_BLUE} />
      </group>
    </group>
  );
};

/* ------------------------------------------------------------ pH meter --- */

const BEAKER: [number, number, number] = [0.72, 0, 0.42];

const PhMeter: React.FC<{ sample: SampleId; running: boolean; tested: boolean; focused: boolean }> = ({ sample, running, tested, focused }) => {
  const beakerG = useDisposable(() => vesselGeometry(0.17, 0.38, 0.01, 0.025, 0.012), []);
  const arm = useRef<THREE.Group>(null);
  const [probeQ, setProbeQ] = useState(0);
  const [lcd, setLcd] = useState('---');
  const vt = SAMPLE_TEX[sample];
  const UP = 0.98;
  const DOWN = 0.11;
  useFrame(() => {
    const t = running ? sim.phT : 0;
    const dip = running ? THREE.MathUtils.smoothstep(t, 0.1, 0.8) * (1 - THREE.MathUtils.smoothstep(t, PH_ANIM_SEC - 0.05, PH_ANIM_SEC)) : 0;
    const y = UP + (DOWN - UP) * dip;
    if (arm.current) arm.current.position.y = y;
    const q = Math.round(dip * 25) / 25;
    if (q !== probeQ) setProbeQ(q);
    const text = running ? sim.meter.toFixed(2).replace('.', ',') : tested ? SAMPLES[sample].chemical.ph.toFixed(2).replace('.', ',') : '---';
    if (text !== lcd) setLcd(text);
  });
  const probeTop = UP + (DOWN - UP) * probeQ + 0.48;
  const stable = !running && tested;
  const cable = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.45, 0.1, 0.25),
        new THREE.Vector3(1.38, 0.35, 0.1),
        new THREE.Vector3(1.05, probeTop + 0.25, 0.2),
        new THREE.Vector3(BEAKER[0], probeTop + 0.08, BEAKER[2]),
        new THREE.Vector3(BEAKER[0], probeTop, BEAKER[2]),
      ]),
    [probeTop],
  );
  const lcdTex = useCanvasTexture(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, w, h);
      roundRect(ctx, 16, 16, w - 32, h - 32, 16);
      ctx.fillStyle = '#b7d3a8';
      ctx.fill();
      ctx.fillStyle = '#132313';
      ctx.font = '700 128px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(lcd, w - 120, 170);
      ctx.font = '800 54px system-ui, sans-serif';
      ctx.fillText('pH', w - 40, 170);
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(running ? 'mengukur…' : stable ? '■ STABIL' : 'celupkan probe', 40, 220);
      ctx.textAlign = 'right';
      ctx.fillText('25,0 °C', w - 40, 220);
    },
    [lcd, running, stable],
  );
  return (
    <group>
      {/* beaker with the selected extract */}
      <group position={BEAKER}>
        <mesh geometry={beakerG} castShadow>
          <GlassMaterial />
        </mesh>
        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.152, 0.152, 0.04, 28]} />
          <SoilMaterial tex={vt.tex} color={vt.color} repeat={[0.6, 0.2]} />
        </mesh>
        <mesh position={[0, 0.16, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.152, 0.152, 0.19, 28]} />
          <WaterMaterial color={EXTRACT[sample]} opacity={0.62} />
        </mesh>
        <SampleTag position={[0, 0.55, 0.15]} side="center" title={`Ekstrak ${SAMPLES[sample].short}`} color="#475569" small />
      </group>
      {/* electrode stand */}
      <group position={[BEAKER[0], 0, BEAKER[2] - 0.38]}>
        <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.03, 0.22]} />
          <meshStandardMaterial color="#3a4048" roughness={0.45} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.7, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 1.4, 12]} />
          <SteelMaterial />
        </mesh>
      </group>
      <group ref={arm} position={[0, UP, 0]}>
        <mesh position={[BEAKER[0], 0.42, BEAKER[2] - 0.19]} castShadow>
          <boxGeometry args={[0.04, 0.04, 0.4]} />
          <PlasticMaterial color="#1f2937" />
        </mesh>
        {/* probe: body + glass bulb */}
        <mesh position={[BEAKER[0], 0.24, BEAKER[2]]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.46, 16]} />
          <PlasticMaterial color="#e5e7eb" rough={0.3} />
        </mesh>
        <mesh position={[BEAKER[0], 0.0, BEAKER[2]]}>
          <sphereGeometry args={[0.024, 16, 12]} />
          <GlassMaterial />
        </mesh>
      </group>
      <mesh>
        <tubeGeometry args={[cable, 40, 0.008, 6, false]} />
        <RubberMaterial color="#111827" />
      </mesh>
      {/* meter body */}
      <group position={[1.5, 0.1, 0.3]} rotation={[0.42, -0.35, 0]} scale={1.25}>
        <RoundedBox args={[0.5, 0.12, 0.36]} radius={0.03} smoothness={4} position={[0, 0.06, 0]} castShadow receiveShadow>
          <PlasticMaterial color="#e2e8f0" rough={0.35} />
        </RoundedBox>
        <mesh position={[0, 0.1205, -0.03]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.38, 0.19]} />
          <meshStandardMaterial map={lcdTex} roughness={0.3} emissive="#ffffff" emissiveMap={lcdTex} emissiveIntensity={0.12} />
        </mesh>
        {[-0.12, 0, 0.12].map((bx, i) => (
          <mesh key={bx} position={[bx, 0.123, 0.12]} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 0.012, 16]} />
            <PlasticMaterial color={i === 1 ? '#2563eb' : '#475569'} />
          </mesh>
        ))}
      </group>
      {focused && <Label3D position={[1.5, 0.5, 0.2]} side="center" title="pH Meter Digital" color="#0f766e" small />}
    </group>
  );
};
