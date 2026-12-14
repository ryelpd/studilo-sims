import { describe, expect, it } from 'vitest';
import { RECEPTORS_MAX, RECEPTORS_MIN, feelingOf, feltPerUse, neuro, toleranceOf } from './mekanisme';

const base = { exposed: false, dose: 0, uses: 0, cleanDays: 0, stopped: false };

describe('mekanisme adiksi', () => {
  it('aktivitas sehat = dopamin & sinyal normal, semua reseptor', () => {
    const s = neuro(base);
    expect(s.phase).toBe('sehat');
    expect(s.dopamine).toBe(100);
    expect(s.signal).toBe(100);
    expect(s.receptors).toBe(RECEPTORS_MAX);
    expect(s.craving).toBe(0);
  });

  it('paparan membanjiri celah sinapsis jauh di atas normal dan menghambat transporter', () => {
    const s = neuro({ ...base, exposed: true, dose: 1 });
    expect(s.phase).toBe('paparan');
    expect(s.dopamine).toBeGreaterThanOrEqual(900);
    expect(s.blocked).toBeGreaterThan(0.8);
  });

  it('toleransi: pemakaian berulang mengurangi reseptor dan efek yang terasa', () => {
    const curve = feltPerUse(1, 30);
    expect(curve[0].felt).toBeGreaterThan(curve[29].felt * 1.8);
    for (let i = 1; i < curve.length; i++) expect(curve[i].felt).toBeLessThanOrEqual(curve[i - 1].felt);
    expect(curve[29].doseNeeded).toBeGreaterThan(2);
    expect(neuro({ ...base, exposed: true, dose: 1, uses: 40 }).receptors).toBe(RECEPTORS_MIN);
  });

  it('putus zat: sinyal di bawah normal → gejala; pulih seiring hari bersih', () => {
    const w0 = neuro({ ...base, uses: 25, stopped: true, cleanDays: 0 });
    expect(w0.phase).toBe('putus');
    expect(w0.signal).toBeLessThan(60);
    expect(w0.withdrawal).toBeGreaterThan(0.5);
    expect(feelingOf(w0, false)).toBe('sakau');
    const w90 = neuro({ ...base, uses: 25, stopped: true, cleanDays: 90 });
    expect(w90.withdrawal).toBeLessThan(w0.withdrawal);
    expect(w90.receptors).toBeGreaterThan(w0.receptors);
    expect(toleranceOf(25, 365)).toBeLessThan(0.01);
  });

  it('craving tumbuh bersama pemakaian', () => {
    expect(neuro({ ...base, exposed: true, dose: 0.6, uses: 2 }).craving).toBeLessThan(neuro({ ...base, exposed: true, dose: 0.6, uses: 20 }).craving);
  });
});
