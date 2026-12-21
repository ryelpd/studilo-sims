import { describe, expect, it } from 'vitest';
import { FLAT, INSPECT_FLATS, area, cornerAngle, edgesOf, flatSentence, regularPolygon, rotatePts } from './shapes';
import { BASIC_SOLIDS, LIMAS, SOLID, SOLIDS, examplesOf, faceTypes, solidSentence } from './solids';

describe('flat shapes', () => {
  it('have consistent features', () => {
    for (const id of INSPECT_FLATS) {
      const s = FLAT[id];
      if (s.points.length && !s.curved) {
        expect(s.points.length).toBe(s.straight);
        expect(edgesOf(s.points)).toHaveLength(s.corners);
      }
    }
    expect(FLAT.lingkaran.curved).toBe(1);
    expect(FLAT.lingkaran.corners).toBe(0);
  });
  it('builds regular polygons and keeps area under rotation', () => {
    const hex = regularPolygon(6, 1, 0);
    expect(hex).toHaveLength(6);
    expect(Math.abs(area(rotatePts(hex, 45)))).toBeCloseTo(Math.abs(area(hex)), 3);
    expect(cornerAngle(hex, 0)).toBeCloseTo(120, 1);
    expect(cornerAngle(FLAT.persegi.points, 0)).toBeCloseTo(90, 5);
  });
  it('says the features', () => {
    expect(flatSentence('segitiga')).toBe('Segitiga punya 3 sisi lurus dan 3 sudut.');
    expect(flatSentence('lingkaran')).toContain('1 sisi lengkung');
  });
});

describe('solids', () => {
  it('match the textbook features', () => {
    expect(SOLID.kubus).toMatchObject({ sisiDatar: 6, rusuk: 12, titikSudut: 8, canRoll: false });
    expect(SOLID.tabung).toMatchObject({ sisiDatar: 2, sisiLengkung: 1, rusuk: 2, canRoll: true });
    expect(SOLID.kerucut).toMatchObject({ sisiDatar: 1, sisiLengkung: 1, titikPuncak: 1 });
    expect(SOLID.bola).toMatchObject({ sisiDatar: 0, sisiLengkung: 1, rusuk: 0 });
  });
  it('has face groups that add up', () => {
    for (const id of SOLIDS) {
      const f = faceTypes(id);
      if (id === 'kubus' || id === 'balok') expect(f.filter((t) => t === 'datar')).toHaveLength(6);
      else expect(f.filter((t) => t === 'datar').length).toBe(SOLID[id].sisiDatar);
    }
  });
  it('has examples and sentences', () => {
    for (const id of BASIC_SOLIDS) expect(examplesOf(id).length).toBeGreaterThanOrEqual(2);
    // limas segilima has no everyday sticker; the other limas have at least one
    for (const id of LIMAS) if (id !== 'limas_segilima') expect(examplesOf(id).length).toBeGreaterThanOrEqual(1);
    expect(solidSentence('limas_segiempat')).toBe('Limas Segiempat punya 5 sisi datar, 8 rusuk, dan 5 titik sudut (satu di antaranya titik puncak).');
    for (const id of LIMAS) {
      const s = SOLID[id];
      expect(faceTypes(id)).toHaveLength(s.sisiDatar);
      expect(s.rusuk).toBe(2 * (s.sisiDatar - 1));
    }
    expect(SOLIDS).toHaveLength(9);
    expect(solidSentence('kubus')).toBe('Kubus punya 6 sisi datar, 12 rusuk, dan 8 titik sudut.');
    expect(solidSentence('kerucut')).toBe('Kerucut punya 2 sisi: 1 sisi datar dan 1 sisi lengkung, 1 rusuk, dan 1 titik puncak.');
    expect(solidSentence('bola')).toBe('Bola punya 1 sisi lengkung.');
  });
});
