import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { barMagnetPoles, helixPoints, pathField, polesField, traceLine, wireField } from './field';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const B = new THREE.Vector3();

describe('field models', () => {
  it('bar magnet: field leaves U and points from S to U inside along the axis outside', () => {
    const f = polesField(barMagnetPoles([0, 0, 0], [1, 0, 0], 2));
    expect(f(v(2, 0, 0), B).x).toBeGreaterThan(0); // beyond the north end: away from magnet
    expect(f(v(-2, 0, 0), B).x).toBeGreaterThan(0); // beyond the south end: into the magnet
    expect(f(v(0, 1, 0), B).x).toBeLessThan(0); // beside the middle: from U back to S
  });

  it('opposite poles facing attract field lines between them', () => {
    const f = polesField([...barMagnetPoles([-1.5, 0, 0], [1, 0, 0], 2), ...barMagnetPoles([1.5, 0, 0], [1, 0, 0], 2)]);
    expect(f(v(0, 0, 0), B).x).toBeGreaterThan(0);
  });

  it('straight wire: right-hand grip, magnitude ∝ 1/r', () => {
    const f = wireField([0, 0, 0], [0, 1, 0], 2); // current up +y
    const b1 = f(v(1, 0, 0), new THREE.Vector3());
    expect(b1.z).toBeLessThan(0); // at +x, field points −z (counter-clockwise seen from above)
    const b2 = f(v(2, 0, 0), new THREE.Vector3());
    expect(b1.length() / b2.length()).toBeCloseTo(2, 1);
    expect(wireField([0, 0, 0], [0, 1, 0], -2)(v(1, 0, 0), B).z).toBeGreaterThan(0);
  });

  it('solenoid behaves like a bar magnet along its axis', () => {
    const f = pathField(helixPoints([0, 0, 0], [1, 0, 0], 0.3, 1.2, 10), 1);
    const inside = f(v(0, 0, 0), new THREE.Vector3());
    const outside = f(v(0, 0.8, 0), new THREE.Vector3());
    expect(Math.sign(inside.x)).not.toBe(Math.sign(outside.x));
    expect(inside.length()).toBeGreaterThan(outside.length() * 3);
  });

  it('a traced line from the U pole bends back toward S', () => {
    const f = polesField(barMagnetPoles([0, 0, 0], [1, 0, 0], 2));
    const pts = traceLine(f, [0.9, 0.15, 0], { step: 0.05, maxSteps: 600, stop: (p) => p.distanceTo(v(-0.84, 0, 0)) < 0.1 });
    expect(pts[pts.length - 1].x).toBeLessThan(0);
  });
});
