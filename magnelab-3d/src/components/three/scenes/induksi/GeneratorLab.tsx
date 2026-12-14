import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Label3D } from '../../Label3D';
import { BENCH_TOP } from '../../kit/Props';
import { DYNAMO, dynamoEmf, dynamoRollerOmega, frequency, generatorEmf, generatorPeak, rpmToOmega, type Machine } from '../../../../science/induksi';
import { useUi } from '../../../../store/uiStore';
import { getInduksi, live, publishLive, setInduksi, useInduksi } from '../../../../store/induksiStore';
import { RotaryGenerator, GEN_LAMP } from './RotaryGenerator';
import { BikeDynamo } from './BikeDynamo';
import { Oscilloscope, type ScopeSetup } from './Oscilloscope';
import { Lamp } from './Lamp';

/* ============================================================================
 * Sub-Lab 3B — Mesin Induksi: one machine at a time (bicycle dynamo, AC
 * generator, DC generator) wired to a lamp and a bench oscilloscope. The
 * rotor is driven by the speed slider (motor) or by hand (crank / tyre);
 * the simulation runs in sub-steps so the scope trace stays smooth even at
 * dynamo frequencies, and "Gerak Lambat" slows simulated time 10×.
 * ========================================================================== */

const Y0 = BENCH_TOP;
export const MACHINE_X = -0.8;
const GEN_YAW = 0.42;
const SCOPE_POS: [number, number, number] = [2.6, Y0, -0.5];
const SCOPE_ROT = -0.36;
const SCOPE_SCALE = 1.18;

const SETUP: Record<Machine, Omit<ScopeSetup, 'info'>> = {
  dinamo: { vdiv: 2, tdiv: 0.02, label: 'Dinamo sepeda · AC' },
  ac: { vdiv: 2, tdiv: 0.1, label: 'Generator AC · cincin luncur' },
  dc: { vdiv: 2, tdiv: 0.1, label: 'Generator DC · komutator' },
};

const RATED_V: Record<Machine, number> = { dinamo: DYNAMO.ratedV, ac: 4, dc: 4 };

function emfOf(m: Machine, theta: number, omega: number) {
  return m === 'dinamo' ? dynamoEmf(theta, omega) : generatorEmf(m, theta, omega);
}

export const GeneratorLab: React.FC = () => {
  const machine = useInduksi((s) => s.machine);
  const xray = useUi((s) => s.xray);
  const fieldLines = useUi((s) => s.fieldLines);
  const rightHand = useUi((s) => s.rightHand);
  const hand = useRef({ active: false, pending: 0, w: 0 });
  const pubAcc = useRef(0);

  useEffect(() => {
    live.scope.n = 0;
    live.scope.i = 0;
    // start at the motor speed (no spin-up wait when the lab opens)
    const s = getInduksi();
    if (machine === 'dinamo') {
      live.wheelOmega = rpmToOmega(s.wheelRpm);
      live.omega = dynamoRollerOmega(live.wheelOmega);
    } else live.omega = rpmToOmega(s.rpm);
  }, [machine]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (dt <= 0) return;
    const s = getInduksi();
    const m = s.machine;
    const ts = s.slowmo ? 0.1 : 1;
    const simDt = dt * ts;
    const h = hand.current;
    const ratio = m === 'dinamo' ? dynamoRollerOmega(1) : 1;
    // driven quantity: wheel (dynamo) or shaft (generators)
    let delta: number;
    let wDrive = m === 'dinamo' ? live.wheelOmega : live.omega;
    if (h.active) {
      delta = h.pending;
      h.pending = 0;
      h.w += (delta / simDt - h.w) * (1 - Math.exp(-dt / 0.08));
      wDrive = h.w;
    } else {
      const target = rpmToOmega(m === 'dinamo' ? s.wheelRpm : s.rpm);
      wDrive += (target - wDrive) * (1 - Math.exp(-dt / 0.7));
      if (Math.abs(wDrive) < 1e-3 && target === 0) wDrive = 0;
      delta = wDrive * simDt;
    }
    const rotorDelta = delta * ratio;
    const rotorW = wDrive * ratio;
    const sc = live.scope;
    const N = sc.t.length;
    const n = Math.max(1, Math.min(256, Math.ceil(Math.abs(rotorDelta) / ((2 * Math.PI) / 36))));
    let e = 0;
    for (let i = 0; i < n; i++) {
      live.theta += rotorDelta / n;
      if (m === 'dinamo') live.wheelTheta += delta / n;
      live.simT += simDt / n;
      e = emfOf(m, live.theta, rotorW);
      sc.t[sc.i] = live.simT;
      sc.e[sc.i] = e;
      sc.i = (sc.i + 1) % N;
      sc.n = Math.min(N, sc.n + 1);
    }
    if (m === 'dinamo') {
      live.wheelOmega = wDrive;
      live.omega = rotorW;
      live.genPeak = DYNAMO.kV * Math.abs(rotorW);
    } else {
      live.omega = wDrive;
      live.wheelOmega = 0;
      live.genPeak = generatorPeak(wDrive);
    }
    live.genEmf = e;
    live.hand = h.active;
    // filament: heats / cools with a ~50 ms time constant (in simulated time)
    const target = Math.pow(Math.min(1, Math.abs(e) / RATED_V[m]), 1.3);
    live.glow += (target - live.glow) * (1 - Math.exp(-simDt / 0.05));

    pubAcc.current += dt;
    if (pubAcc.current >= 1 / 12) {
      pubAcc.current = 0;
      publishLive();
    }
  });

  const setup = useMemo<ScopeSetup>(() => ({ ...SETUP[machine], info: () => ({ f: frequency(live.omega), peak: live.genPeak }) }), [machine]);
  const offset: [number, number, number] = [MACHINE_X, Y0, 0];
  const spinStart = () => {
    hand.current.active = true;
    hand.current.pending = 0;
    hand.current.w = getInduksi().machine === 'dinamo' ? live.wheelOmega : live.omega;
    setInduksi({ selected: getInduksi().machine === 'dinamo' ? 'roda' : 'engkol' });
  };
  const spinEnd = () => {
    hand.current.active = false;
    if (getInduksi().machine === 'dinamo') live.wheelOmega = hand.current.w;
    else live.omega = hand.current.w;
  };
  const onSpin = (d: number) => {
    hand.current.pending += d;
  };
  const lampLocal: [number, number, number] = machine === 'dinamo' ? [1.75, 0, 0.55] : GEN_LAMP;
  // oscilloscope BNC input in the machine frame
  const k = SCOPE_SCALE;
  // machine yaw: the generators are turned so the crank faces the viewer (easier to grab)
  const yaw = machine === 'dinamo' ? 0 : GEN_YAW;
  // oscilloscope BNC input in world, then in the (rotated) machine frame
  const bx = SCOPE_POS[0] - MACHINE_X + k * (Math.cos(SCOPE_ROT) * 0.56 + Math.sin(SCOPE_ROT) * 0.52);
  const bz = SCOPE_POS[2] + k * (-Math.sin(SCOPE_ROT) * 0.56 + Math.cos(SCOPE_ROT) * 0.52);
  const bnc: [number, number, number] = [bx * Math.cos(yaw) - bz * Math.sin(yaw), 0.16 * k, bx * Math.sin(yaw) + bz * Math.cos(yaw)];

  return (
    <group>
      <group position={offset} rotation={[0, yaw, 0]}>
        {machine === 'dinamo' ? (
          <BikeDynamo xray={xray} fieldLines={fieldLines} onSpin={onSpin} onSpinStart={spinStart} onSpinEnd={spinEnd} worldOffset={offset} lampAt={lampLocal} scopeAt={bnc} />
        ) : (
          <RotaryGenerator key={machine} kind={machine} xray={xray} fieldLines={fieldLines} rightHand={rightHand} onSpin={onSpin} onSpinStart={spinStart} onSpinEnd={spinEnd} worldOffset={offset} yaw={yaw} scopeAt={bnc} />
        )}
        <Lamp position={lampLocal} scale={1.5} source={() => live.glow} onSelect={() => setInduksi({ selected: 'lampu' })} />
        <Label3D position={[lampLocal[0], 0.02, lampLocal[2] + 0.42]} side="center" title="Lampu" sub="terang ∝ kecepatan putar" small color="#92400e" onClick={() => setInduksi({ selected: 'lampu' })} />
      </group>
      <Oscilloscope setup={setup} position={SCOPE_POS} rotation={[0, SCOPE_ROT, 0]} scale={SCOPE_SCALE} onSelect={() => setInduksi({ selected: 'osiloskop' })} />
      <Label3D position={[SCOPE_POS[0], Y0 + 1.42, SCOPE_POS[2]]} title="Osiloskop" sub="grafik GGL ε terhadap waktu" small color="#0f766e" side="center" onClick={() => setInduksi({ selected: 'osiloskop' })} />
    </group>
  );
};
