import React, { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { Label3D } from '../../Label3D';
import { BarMagnet } from '../../kit/BarMagnet';
import { Wire } from '../../kit/Coil';
import { FieldLines } from '../../kit/FieldLines';
import { Arrow3D } from '../../kit/Arrow3D';
import { RightHand } from '../../kit/RightHand';
import { OKABE } from '../../kit/colors';
import { BENCH_TOP } from '../../kit/Props';
import { useDrag } from '../../kit/useDrag';
import { barMagnetPoles, polesField, ringSeeds, type Vec3 } from '../../../../science/field';
import { FARADAY, coilFlux, coilFluxSlope } from '../../../../science/induksi';
import { useUi } from '../../../../store/uiStore';
import { FARADAY_SCENE as SC, HIST_DT, getInduksi, live, publishLive, pushHistory, setInduksi, useInduksi, type Part } from '../../../../store/induksiStore';
import { LiveGalvanometer } from './LiveGalvanometer';

/* ============================================================================
 * Sub-Lab 3A — Percobaan Faraday. A wooden-cradled coil (bakelite former,
 * enamelled windings) sits on an aluminium rail that runs through its bore.
 * The bar magnet slides on the rail (axis-locked drag along X, or the
 * auto-oscillator). Φ (flux per turn) comes from the dipole model in
 * science/induksi.ts; ε = −N dΦ/dt drives the centre-zero galvanometer.
 * Lenz: induced current arrows on the windings, induced U/S at the coil ends,
 * a force arrow on the magnet opposing its motion.
 * ========================================================================== */

const Y0 = BENCH_TOP;
const AXIS_Y = Y0 + 0.62;
const RAIL_TOP = AXIS_Y - 0.11;
const RAIL_W = 0.28;
const RAIL_X0 = -4.0;
const RAIL_X1 = 3.6;
const FLANGE_R = 0.54;
const GALVO = { x: -1.35, z: -1.2, w: 1.5, riser: 0.34 };

/** Winding outer radius grows with the number of turns. */
const windingR = (n: number) => (n <= 50 ? 0.4 : n <= 100 ? 0.44 : 0.5);

const select = (p: Part) => (e: ThreeEvent<MouseEvent>) => {
  e.stopPropagation();
  setInduksi({ selected: p });
};

/** Coil former + windings; windings fade in X-ray so the magnet shows. */
const FaradayCoil = React.memo<{ turns: number; xray: boolean; selected: boolean }>(({ turns, xray, selected }) => {
  const rOut = windingR(turns);
  const rIn = SC.boreR + 0.025;
  const len = SC.coilLen - 0.08;
  const op = xray ? 0.18 : 1;
  return (
    <group position={[SC.coilX, AXIS_Y, 0]} onClick={select('kumparan')}>
      <group rotation={[0, 0, Math.PI / 2]}>
        {/* windings: outer skin + end faces */}
        <mesh castShadow={!xray} receiveShadow>
          <cylinderGeometry args={[rOut, rOut, len, 72, 1, true]} />
          <PbrMaterial
            tex="copper_coil"
            repeat={[5, turns / 14]}
            metalness={0.85}
            roughness={0.3}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
            color="#ffd9c2"
            emissive="#ff7a1a"
            emissiveIntensity={selected ? 0.12 : 0}
            envMapIntensity={1.2}
            transparent={xray}
            opacity={op}
            depthWrite={!xray}
            side={THREE.DoubleSide}
          />
        </mesh>
        {[1, -1].map((s) => (
          <mesh key={s} position={[0, (s * len) / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[rIn, rOut, 72]} />
            <meshStandardMaterial color="#8a3b12" metalness={0.6} roughness={0.35} transparent={xray} opacity={op} side={THREE.DoubleSide} depthWrite={!xray} />
          </mesh>
        ))}
        {/* bakelite former: bore liner + flanges */}
        <mesh receiveShadow>
          <cylinderGeometry args={[SC.boreR + 0.02, SC.boreR + 0.02, SC.coilLen, 56, 1, true]} />
          <PbrMaterial tex="bakelite" repeat={[3, 1]} roughness={0.5} side={THREE.DoubleSide} transparent={xray} opacity={xray ? 0.25 : 1} depthWrite={!xray} />
        </mesh>
        {[1, -1].map((s) => (
          <mesh key={`f${s}`} position={[0, (s * SC.coilLen) / 2, 0]} castShadow={!xray}>
            <cylinderGeometry args={[FLANGE_R, FLANGE_R, 0.05, 64, 1, false]} />
            <PbrMaterial tex="bakelite" roughness={0.45} transparent={xray} opacity={xray ? 0.3 : 1} depthWrite={!xray} />
          </mesh>
        ))}
      </group>
    </group>
  );
});

/** Bore holes are faked by drawing the flange discs with a dark bore disc in front. */
const BoreShadow: React.FC<{ xray: boolean }> = ({ xray }) =>
  xray ? null : (
    <>
      {[1, -1].map((s) => (
        <mesh key={s} position={[SC.coilX + (s * (SC.coilLen / 2 + 0.026)), AXIS_Y, 0]} rotation={[0, (s * Math.PI) / 2, 0]}>
          <circleGeometry args={[SC.boreR + 0.02, 48]} />
          <meshStandardMaterial color="#2a2522" roughness={0.9} />
        </mesh>
      ))}
    </>
  );

const Rail = React.memo(() => {
  const len = RAIL_X1 - RAIL_X0;
  const cx = (RAIL_X0 + RAIL_X1) / 2;
  return (
    <group onClick={select('rel')}>
      <RoundedBox args={[len, 0.04, RAIL_W]} radius={0.012} smoothness={2} position={[cx, RAIL_TOP - 0.02, 0]} castShadow receiveShadow>
        <PbrMaterial tex="aluminum" repeat={[len / 1.2, 0.3]} metalness={0.9} roughness={0.32} envMapIntensity={1.1} />
      </RoundedBox>
      {[1, -1].map((s) => (
        <mesh key={s} position={[cx, RAIL_TOP + 0.012, (s * (RAIL_W / 2 + 0.012))]} castShadow>
          <boxGeometry args={[len, 0.07, 0.024]} />
          <PbrMaterial tex="aluminum" repeat={[len / 1.2, 0.1]} metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      {/* posts with wooden feet (outside the coil) */}
      {[RAIL_X0 + 0.25, -1.6, RAIL_X1 - 0.25].map((x) => (
        <group key={x} position={[x, Y0, 0]}>
          <mesh position={[0, (RAIL_TOP - 0.04 - Y0) / 2, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, RAIL_TOP - 0.04 - Y0, 16]} />
            <PbrMaterial tex="steel" metalness={0.9} roughness={0.3} />
          </mesh>
          <RoundedBox args={[0.34, 0.06, 0.42]} radius={0.015} smoothness={2} position={[0, 0.03, 0]} castShadow receiveShadow>
            <PbrMaterial tex="wood_base" roughness={0.55} />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
});

const Cradles = React.memo(() => (
  <>
    {[-1, 1].map((s) => (
      <RoundedBox key={s} args={[0.2, AXIS_Y - FLANGE_R - Y0 + 0.08, 1.0]} radius={0.02} smoothness={2} position={[SC.coilX + s * (SC.coilLen / 2 - 0.1), Y0 + (AXIS_Y - FLANGE_R - Y0 + 0.08) / 2, 0]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[0.4, 0.6]} roughness={0.55} />
      </RoundedBox>
    ))}
  </>
));

const SoftIronCore = React.memo(() => {
  const x0 = SC.coilX - SC.coilLen / 2 - 0.02;
  const L = SC.coilLen + 0.5;
  return (
    <group position={[x0 + L / 2, AXIS_Y, 0]} onClick={select('inti')}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.1, 0.1, L, 40]} />
        <PbrMaterial tex="soft_iron" repeat={[1, 2]} metalness={1} roughness={0.28} envMapIntensity={1.2} />
      </mesh>
    </group>
  );
});

/** Wires from the coil's terminal posts to the galvanometer binding posts. */
const Leads = React.memo<{ turns: number }>(({ turns }) => {
  const rOut = windingR(turns);
  const gx = GALVO.x;
  const gz = GALVO.z + (GALVO.w * 0.42) / 2 + 0.08;
  const gy = Y0 + GALVO.riser + GALVO.w * 0.7 * 0.14;
  const tA: [number, number, number] = [SC.coilX - 0.32, AXIS_Y + rOut + 0.02, -0.14];
  const tB: [number, number, number] = [SC.coilX + 0.32, AXIS_Y + rOut + 0.02, -0.14];
  return (
    <>
      {[tA, tB].map((t, i) => (
        <group key={i} position={t}>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.034, 0.08, 16]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
          </mesh>
        </group>
      ))}
      <Wire
        color="#b91c1c"
        points={[
          [tA[0], tA[1] + 0.08, tA[2]],
          [tA[0] - 0.02, tA[1] + 0.16, -0.32],
          [tA[0] - 0.08, Y0 + 0.5, -0.6],
          [tA[0] - 0.3, Y0 + 0.03, -0.64],
          [gx - 0.2, Y0 + 0.03, -0.62],
          [gx - GALVO.w * 0.3, gy - 0.12, gz + 0.1],
          [gx - GALVO.w * 0.3, gy, gz],
        ]}
      />
      <Wire
        color="#1f2937"
        points={[
          [tB[0], tB[1] + 0.08, tB[2]],
          [tB[0] + 0.02, tB[1] + 0.16, -0.32],
          [tB[0] + 0.06, Y0 + 0.5, -0.62],
          [tB[0] - 0.2, Y0 + 0.03, -0.7],
          [gx + 0.75, Y0 + 0.03, -0.68],
          [gx + GALVO.w * 0.3, gy - 0.12, gz + 0.1],
          [gx + GALVO.w * 0.3, gy, gz],
        ]}
      />
    </>
  );
});

export const FaradayLab: React.FC = () => {
  const turns = useInduksi((s) => s.coil_turns);
  const core = useInduksi((s) => s.soft_iron_core);
  const northPlus = useInduksi((s) => s.northPlus);
  const selected = useInduksi((s) => s.selected);
  const range = useInduksi((s) => s.range);
  const fieldLines = useUi((s) => s.fieldLines);
  const rightHand = useUi((s) => s.rightHand);
  const xray = useUi((s) => s.xray);

  const xMax = core ? SC.xMaxCore : SC.xMaxAir;
  // restore the persisted magnet position once on mount
  useState(() => {
    live.x = THREE.MathUtils.clamp(getInduksi().magnetX, SC.xMin, xMax);
    live.v = 0;
    return 0;
  });
  const magnet = useRef<THREE.Group>(null);
  const upArrows = useRef<THREE.Group>(null);
  const downArrows = useRef<THREE.Group>(null);
  const bPlus = useRef<THREE.Group>(null);
  const bMinus = useRef<THREE.Group>(null);
  const vArrow = useRef<THREE.Group>(null);
  const fArrow = useRef<THREE.Group>(null);
  const st = useRef({ prevX: live.x, vSm: 0, histAcc: 0, pubAcc: 0, autoT: 0, wasAuto: false, hold: 0 });
  // low-rate React state for labels / field lines
  const [lenz, setLenz] = useState<{ sign: number; moving: number }>({ sign: 0, moving: 0 });
  const [fx, setFx] = useState(() => Math.round(live.x * 10) / 10);

  // keep the magnet inside the allowed range when the core toggles
  if (live.x > xMax) live.x = xMax;

  const drag = useDrag({
    axis: 'x',
    planeY: AXIS_Y,
    bounds: [[SC.xMin, xMax]],
    getPosition: () => new THREE.Vector3(live.x, AXIS_Y, 0),
    onStart: () => {
      if (getInduksi().auto) setInduksi({ auto: false });
      setInduksi({ selected: 'magnet' });
    },
    onDrag: (p) => {
      live.x = p.x;
    },
    onEnd: () => setInduksi({ magnetX: Number(live.x.toFixed(3)) }),
  });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (dt <= 0) return;
    const s = st.current;
    const sc = FARADAY.worldScale;
    const state = getInduksi();
    const xm = state.soft_iron_core ? SC.xMaxCore : SC.xMaxAir;
    let vWorld: number;
    if (state.auto) {
      const xin = state.soft_iron_core ? SC.xMaxCore : SC.coilX;
      const mid = (SC.autoFar + xin) / 2;
      const amp = (xin - SC.autoFar) / 2;
      const w = 2 * Math.PI * state.autoHz;
      if (!s.wasAuto) {
        const c = THREE.MathUtils.clamp((mid - live.x) / amp, -1, 1);
        s.autoT = Math.acos(c) / w;
      }
      s.autoT += dt;
      live.x = mid - amp * Math.cos(w * s.autoT);
      vWorld = amp * w * Math.sin(w * s.autoT);
      s.vSm = vWorld;
    } else {
      live.x = Math.min(live.x, xm);
      const raw = (live.x - s.prevX) / dt;
      s.vSm += (raw - s.vSm) * (1 - Math.exp(-dt / 0.06));
      if (Math.abs(s.vSm) < 1e-3) s.vSm = 0;
      vWorld = s.vSm;
    }
    s.wasAuto = state.auto;
    s.prevX = live.x;
    const xPhys = (live.x - SC.coilX) * sc;
    const vPhys = vWorld * sc;
    live.v = vPhys;
    live.phi = coilFlux(xPhys, 0, state.northPlus, state.soft_iron_core);
    live.emf = -state.coil_turns * coilFluxSlope(xPhys, 0, state.northPlus, state.soft_iron_core) * vPhys;
    live.current = live.emf / FARADAY.rCircuit;
    live.t += dt;

    if (magnet.current) magnet.current.position.x = live.x;

    // Lenz visuals: arrow size follows the galvanometer reading
    const k = Math.min(1, Math.abs((live.current * 1e6) / state.range) * 1.6);
    const on = k > 0.04;
    const sign = Math.sign(live.emf);
    const sz = 0.55 + 0.45 * k;
    // ε > 0 → current CCW seen from +X → on the front face (+Z) it flows down
    if (upArrows.current) {
      upArrows.current.visible = on && sign < 0;
      upArrows.current.scale.setScalar(sz);
    }
    if (downArrows.current) {
      downArrows.current.visible = on && sign > 0;
      downArrows.current.scale.setScalar(sz);
    }
    if (bPlus.current) bPlus.current.visible = on && sign > 0;
    if (bMinus.current) bMinus.current.visible = on && sign < 0;
    const moving = Math.abs(vPhys) > 0.01 ? Math.sign(vPhys) : 0;
    if (vArrow.current) {
      vArrow.current.visible = moving !== 0;
      vArrow.current.rotation.y = moving < 0 ? Math.PI : 0;
    }
    if (fArrow.current) {
      fArrow.current.visible = on && moving !== 0;
      fArrow.current.rotation.y = moving > 0 ? Math.PI : 0;
      fArrow.current.scale.setScalar(sz);
    }

    if (on) {
      live.lastSign = sign;
      s.hold = 0.25;
    } else s.hold -= dt;
    const shownSign = s.hold > 0 ? live.lastSign : 0;
    const shownMoving = on ? moving : 0;
    if (shownSign !== lenz.sign || shownMoving !== lenz.moving) setLenz({ sign: shownSign, moving: shownMoving });

    s.histAcc += dt;
    if (s.histAcc >= HIST_DT) {
      s.histAcc %= HIST_DT;
      pushHistory();
    }
    s.pubAcc += dt;
    if (s.pubAcc >= 1 / 12) {
      s.pubAcc = 0;
      publishLive();
    }
    if (getFieldOn()) {
      const q = Math.round(live.x * 10) / 10;
      if (q !== fx) setFx(q);
    }
  });
  const fieldOn = useRef(fieldLines);
  fieldOn.current = fieldLines;
  const getFieldOn = () => fieldOn.current;

  /* field lines of the bar magnet (dirty flag: rounded position) */
  const { field, seeds, stopAt } = useMemo(() => {
    const dir: Vec3 = [northPlus ? 1 : -1, 0, 0];
    const poles = barMagnetPoles([fx, AXIS_Y, 0], dir, SC.magnetLen);
    const sP = new THREE.Vector3(...poles[1].p);
    return {
      field: polesField(poles),
      seeds: [...ringSeeds(poles[0].p, 0.09, 6, [1, 0, 0]), ...ringSeeds(poles[0].p, 0.2, 4, [1, 0, 0])],
      stopAt: (p: THREE.Vector3) => p.distanceTo(sP) < 0.07 || p.y < Y0 + 0.02 || Math.abs(p.x - fx) > 3.6 || Math.abs(p.z) > 2,
    };
  }, [fx, northPlus]);

  const rOut = windingR(turns);
  const facing = lenz.sign === 0 ? null : lenz.sign > 0 ? { minus: 'S', plus: 'U' } : { minus: 'U', plus: 'S' };
  const arrowXs = [-0.26, 0, 0.26];

  return (
    <group>
      <Rail />
      <Cradles />
      <FaradayCoil turns={turns} xray={xray} selected={selected === 'kumparan'} />
      <BoreShadow xray={xray || core} />
      {core && <SoftIronCore />}
      <Leads turns={turns} />
      <RoundedBox args={[GALVO.w + 0.2, GALVO.riser, GALVO.w * 0.42 + 0.3]} radius={0.02} smoothness={2} position={[GALVO.x, Y0 + GALVO.riser / 2, GALVO.z]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[1, 0.4]} roughness={0.5} />
      </RoundedBox>
      <LiveGalvanometer
        position={[GALVO.x, Y0 + GALVO.riser, GALVO.z]}
        width={GALVO.w}
        title="GALVANOMETER"
        unit="µA"
        max={range}
        source={() => (live.current * 1e6) / getInduksi().range}
        onClick={select('galvanometer')}
      />

      {/* bar magnet (drag along the rail) */}
      <group ref={magnet} position={[live.x, AXIS_Y, 0]}>
        <BarMagnet length={SC.magnetLen} rotation={[0, northPlus ? 0 : Math.PI, 0]} glow={selected === 'magnet' ? 0.25 : 0} />
        <mesh {...drag.handlers} onClick={select('magnet')} visible={false}>
          <boxGeometry args={[SC.magnetLen + 0.1, 0.4, 0.5]} />
        </mesh>
        <group ref={vArrow} position={[0, 0.3, 0]} visible={false}>
          <Arrow3D from={[-0.35, 0, 0]} dir={[1, 0, 0]} length={0.7} color={OKABE.v} radius={0.026} />
        </group>
        <group ref={fArrow} position={[0, 0.52, 0]} visible={false}>
          <Arrow3D from={[-0.3, 0, 0]} dir={[1, 0, 0]} length={0.6} color={OKABE.F} radius={0.022} dashed />
        </group>
         <Label3D position={[-0.55, 0.16, 0.1]} title="Magnet batang" sub="seret sepanjang rel" small side="left" color="#334155" onClick={() => setInduksi({ selected: 'magnet' })} />
        {lenz.moving !== 0 && lenz.sign !== 0 && (
          <Label3D
            position={[0, 0.78, 0]}
            title={approaching(lenz.moving) ? 'Ditolak kumparan' : 'Ditarik kumparan'}
            sub="gaya Lenz melawan gerak"
            color={OKABE.F}
            small
            side="center"
          />
        )}
      </group>

      {/* induced current on the front of the windings */}
      <group ref={downArrows} position={[SC.coilX, AXIS_Y, rOut + 0.07]} visible={false}>
        {arrowXs.map((x) => (
          <Arrow3D key={x} from={[x, 0.22, 0]} dir={[0, -1, 0]} length={0.44} color={OKABE.I} radius={0.024} />
        ))}
      </group>
      <group ref={upArrows} position={[SC.coilX, AXIS_Y, rOut + 0.07]} visible={false}>
        {arrowXs.map((x) => (
          <Arrow3D key={x} from={[x, -0.22, 0]} dir={[0, 1, 0]} length={0.44} color={OKABE.I} radius={0.024} />
        ))}
      </group>
      {/* induced B of the coil (dashed = induced) */}
      <group ref={bPlus} position={[SC.coilX, AXIS_Y + 0.02, 0]} visible={false}>
        <Arrow3D from={[-0.75, 0, 0]} dir={[1, 0, 0]} length={1.5} color={OKABE.B} radius={0.022} dashed />
      </group>
      <group ref={bMinus} position={[SC.coilX, AXIS_Y + 0.02, 0]} visible={false}>
        <Arrow3D from={[0.75, 0, 0]} dir={[-1, 0, 0]} length={1.5} color={OKABE.B} radius={0.022} dashed />
      </group>
      {facing && (
        <>
          <Label3D position={[SC.coilX - SC.coilLen / 2 - 0.03, AXIS_Y + FLANGE_R + 0.02, 0]} title={`Kutub ${facing.minus}`} sub="induksi" color={facing.minus === 'U' ? OKABE.N : OKABE.S} side="left" small />
          <Label3D position={[SC.coilX + SC.coilLen / 2 + 0.03, AXIS_Y + FLANGE_R + 0.02, 0]} title={`Kutub ${facing.plus}`} sub="induksi" color={facing.plus === 'U' ? OKABE.N : OKABE.S} side="right" small />
        </>
      )}
      <Label3D position={[SC.coilX + 0.62, AXIS_Y - 0.35, rOut + 0.1]} title={`Kumparan ${turns} lilitan`} sub={core ? 'inti besi lunak' : 'inti udara'} color="#9a3412" small onClick={() => setInduksi({ selected: 'kumparan' })} />
      <Label3D position={[GALVO.x - GALVO.w / 2 - 0.05, Y0 + GALVO.riser + 0.85, GALVO.z]} side="left" title="Galvanometer" sub="jarum nol di tengah" color="#334155" small onClick={() => setInduksi({ selected: 'galvanometer' })} />

      {/* overlays */}
      {fieldLines && <FieldLines field={field} seeds={seeds} version={`${fx}:${northPlus}`} both={false} trace={{ step: 0.05, maxSteps: 260, stop: stopAt }} arrows={2} radius={0.009} opacity={0.85} />}
      {rightHand && lenz.sign !== 0 && (
        <RightHand
          mode="grip"
          thumb={[lenz.sign, 0, 0]}
          fingers={[0, 0, lenz.sign]}
          arrows={false}
          position={[SC.coilX, AXIS_Y + rOut + 0.6, 0.35]}
          scale={0.95}
        />
      )}
    </group>
  );
};

const approaching = (moving: number) => {
  // the coil is to the right of the magnet's rest zone; moving +X = toward / into the coil
  const towardCoil = Math.sign(SC.coilX - live.x) === moving || Math.abs(live.x - SC.coilX) < 0.05;
  return towardCoil;
};
