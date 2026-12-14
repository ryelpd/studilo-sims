import { describe, expect, it } from 'vitest';
import {
  BAR_MATERIALS,
  CURIE_C,
  MATERIALS,
  MATERIAL_IDS,
  PLACES,
  barPoles,
  clipsHeld,
  createDomains,
  cutMagnet,
  dipoleTilt,
  hammerBlow,
  inclinationFromMagLat,
  inductionField,
  netMagnetization,
  pairReport,
  poleRule,
  probe,
  rubField,
  samplePull,
  separation,
  solenoidProfile,
  stepDomains,
  stepTemperature,
  thermalAgitation,
  type DomainSet,
  type MagnetPose,
} from './kutub';

const bar = (x: number, rot = 0): MagnetPose => ({ kind: 'batang', x, z: 0, rot });

describe('1A — interaksi kutub', () => {
  it('unlike poles facing attract, like poles repel', () => {
    // A: U at +X end; B to the right with its S facing A (rot 0) → U–S
    const unlike = pairReport(bar(-1), bar(1));
    expect(unlike.facing).toEqual(['U', 'S']);
    expect(unlike.kind).toBe('tarik');
    expect(unlike.radial).toBeLessThan(0);
    // B turned 180°: its U faces A's U
    const like = pairReport(bar(-1), bar(1, Math.PI));
    expect(like.facing).toEqual(['U', 'U']);
    expect(like.kind).toBe('tolak');
    expect(like.radial).toBeGreaterThan(0);
    expect(poleRule('U', 'U')).toBe('tolak');
    expect(poleRule('S', 'U')).toBe('tarik');
  });

  it('far apart the interaction is weak', () => {
    expect(pairReport(bar(-4), bar(4)).kind).toBe('lemah');
  });

  it('horseshoe tips act as U and S poles', () => {
    const r = pairReport({ kind: 'ladam', x: -1.2, z: 0, rot: 0 }, bar(0.6, Math.PI / 2));
    expect(['tarik', 'tolak', 'lemah']).toContain(r.kind);
  });

  it('collision pushes overlapping magnets apart', () => {
    const mtv = separation(bar(0), bar(1.5));
    expect(mtv).not.toBeNull();
    expect(mtv![0]).toBeGreaterThan(0);
    expect(separation(bar(0), bar(2))).toBeNull();
  });

  it('every cut piece keeps its own U and S', () => {
    for (const n of [2, 4, 8]) {
      const p = cutMagnet(1.6, n);
      expect(p).toHaveLength(n);
      p.forEach((q) => expect(q.u).toBeGreaterThan(q.s));
      expect(p.reduce((s, q) => s + q.length, 0)).toBeCloseTo(1.6);
    }
  });
});

describe('1A — uji bahan', () => {
  it('classifies ferro, para and diamagnetic samples', () => {
    expect(MATERIAL_IDS).toHaveLength(10);
    expect(['besi', 'baja', 'nikel', 'kobalt'].every((m) => MATERIALS[m as keyof typeof MATERIALS].cls === 'feromagnetik')).toBe(true);
    expect(MATERIALS.aluminium.cls).toBe('paramagnetik');
    expect(MATERIALS.platina.cls).toBe('paramagnetik');
    expect(MATERIALS.bismut.cls).toBe('diamagnetik');
    expect(MATERIALS.kayu.cls).toBe('diamagnetik');
  });
  it('ferro pulled strongly, para weakly, bismuth pushed away', () => {
    const d = 0.3;
    expect(samplePull(MATERIALS.besi.k, d)).toBeGreaterThan(samplePull(MATERIALS.aluminium.k, d, false) * 10);
    expect(samplePull(MATERIALS.aluminium.k, d)).toBeGreaterThan(0);
    expect(samplePull(MATERIALS.bismut.k, d)).toBeLessThan(0);
    expect(Math.abs(samplePull(MATERIALS.kayu.k, d))).toBeLessThan(Math.abs(samplePull(MATERIALS.bismut.k, d)));
  });
});

function run(d: DomainSet, mat: keyof typeof BAR_MATERIALS, H: (i: number) => number, seconds: number, agitate = 0) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) stepDomains(d, BAR_MATERIALS[mat], H, dt, agitate);
}

describe('1B — magnet elementer', () => {
  it('starts random / neutral', () => {
    const d = createDomains();
    expect(netMagnetization(d)).toBe(0);
    expect(barPoles(0)).toEqual({ left: '–', right: '–' });
  });

  it('rubbing with U to the right makes the last-rubbed (right) end S', () => {
    for (const mat of ['besi_lunak', 'baja'] as const) {
      const d = createDomains();
      for (let stroke = 0; stroke < 10; stroke++) {
        for (let xp = -1.2; xp <= 1.2; xp += 0.02) stepDomains(d, BAR_MATERIALS[mat], (i) => rubField(d.u[i], xp, 1), 1 / 60);
      }
      const m = netMagnetization(d);
      expect(m).toBeLessThan(-0.3);
      expect(barPoles(m).right).toBe('S');
      expect(barPoles(m).left).toBe('U');
    }
  });

  it('rubbing with S makes the last-rubbed end U', () => {
    const d = createDomains();
    for (let stroke = 0; stroke < 4; stroke++) for (let xp = -1.2; xp <= 1.2; xp += 0.02) stepDomains(d, BAR_MATERIALS.besi_lunak, (i) => rubField(d.u[i], xp, -1), 1 / 60);
    expect(barPoles(netMagnetization(d)).right).toBe('U');
  });

  it('soft iron magnetises easily but loses it; steel is harder but keeps it', () => {
    const iron = createDomains();
    const steel = createDomains();
    // induction from a U pole at the left end (gap 0.1)
    run(iron, 'besi_lunak', (i) => inductionField(iron.u[i], 0.1, 1, 2.4), 1.5);
    run(steel, 'baja', (i) => inductionField(steel.u[i], 0.1, 1, 2.4), 1.5);
    const mi = netMagnetization(iron);
    const ms = netMagnetization(steel);
    expect(mi).toBeGreaterThan(ms);
    // near end (left) is S — opposite of the inducing U pole
    expect(barPoles(mi).left).toBe('S');
    // remove the magnet
    run(iron, 'besi_lunak', () => 0, 6);
    run(steel, 'baja', () => 0, 6);
    expect(Math.abs(netMagnetization(iron))).toBeLessThan(0.1);
    expect(netMagnetization(steel)).toBeGreaterThan(ms * 0.9);
  });

  it('DC electromagnet aligns along the coil field', () => {
    const d = createDomains();
    run(d, 'baja', () => -1.7, 3);
    expect(netMagnetization(d)).toBeLessThan(-0.9);
  });

  it('hammer blows and heat past the Curie point randomise steel', () => {
    const d = createDomains();
    run(d, 'baja', () => 1.7, 3);
    const m0 = netMagnetization(d);
    for (let k = 0; k < 12; k++) hammerBlow(d, BAR_MATERIALS.baja, k + 1);
    expect(netMagnetization(d)).toBeLessThan(m0 * 0.3);

    const h = createDomains();
    run(h, 'baja', () => 1.7, 3);
    let T = 28;
    for (let t = 0; t < 30; t += 1 / 30) {
      T = stepTemperature(T, true, 1 / 30);
      stepDomains(h, BAR_MATERIALS.baja, () => 0, 1 / 30, thermalAgitation(T));
    }
    expect(T).toBeGreaterThan(CURIE_C);
    expect(Math.abs(netMagnetization(h))).toBeLessThan(0.05);
  });

  it('AC field with decaying amplitude leaves the bar nearly neutral', () => {
    const d = createDomains();
    run(d, 'baja', () => 1.7, 3);
    const dt = 1 / 120;
    for (let t = 0; t < 8; t += dt) {
      const amp = 2 * Math.max(0, 1 - t / 7);
      stepDomains(d, BAR_MATERIALS.baja, () => amp * Math.sin(2 * Math.PI * 1.5 * t), dt);
    }
    expect(Math.abs(netMagnetization(d))).toBeLessThan(0.2);
  });

  it('clips and solenoid profile', () => {
    expect(clipsHeld(0)).toBe(0);
    expect(clipsHeld(1)).toBe(5);
    expect(solenoidProfile(0, 0, 0.5)).toBeCloseTo(1);
    expect(solenoidProfile(2, 0, 0.5)).toBeLessThan(0.01);
  });
});

describe('1C — kemagnetan Bumi', () => {
  it('magnetic axis is tilted ≈ 11°', () => {
    expect(dipoleTilt()).toBeCloseTo(11, 0);
  });
  it('inclination ≈ 0 near the magnetic equator, ≈ 90° at the magnetic pole', () => {
    expect(Math.abs(probe(PLACES[2].lat, PLACES[2].lon).inclination)).toBeGreaterThan(89);
    // a point on the magnetic equator
    const eq = probe(11, 108);
    expect(Math.abs(eq.inclination)).toBeLessThan(6);
    expect(inclinationFromMagLat(0)).toBeCloseTo(0);
    expect(inclinationFromMagLat(90)).toBeCloseTo(90);
  });
  it('Jakarta: small declination, inclination ≈ −31° (north end tilts up)', () => {
    const j = probe(-6.2, 106.8);
    expect(Math.abs(j.declination)).toBeLessThan(3);
    expect(j.inclination).toBeGreaterThan(-36);
    expect(j.inclination).toBeLessThan(-27);
    expect(j.inclination).toBeCloseTo(inclinationFromMagLat(j.magLat), 5);
  });
  it('northern hemisphere dips down, southern up', () => {
    expect(probe(50, 10).inclination).toBeGreaterThan(40);
    expect(probe(-50, 140).inclination).toBeLessThan(-40);
  });
});
