import { describe, expect, it } from 'vitest';
import { addObjects, canIkat, canRatus, countSteps, digitPlaces, hitung, hopSeries, ikat, ikatSummary, lepas, looseOf, makeTable, peekCells, peekCentre, ratus, scatter, valueOf } from './papan';

describe('scatter', () => {
  it('is deterministic and inside the unit square', () => {
    const a = scatter(3, 100, 0.7);
    expect(a).toEqual(scatter(3, 100, 0.7));
    expect(a).toHaveLength(100);
    for (const s of a) {
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(1);
      expect(s.y).toBeGreaterThan(0);
      expect(s.y).toBeLessThan(1);
    }
  });
  it('gives no spot for an empty heap', () => expect(scatter(1, 0)).toEqual([]));
});

describe('meja ikat sepuluh', () => {
  it('starts with everything in the heap', () => {
    const t = makeTable(43, 1);
    expect(t.heap).toHaveLength(43);
    expect(valueOf(t)).toBe(43);
    expect(makeTable(140, 1).total).toBe(100);
    expect(makeTable(0, 1).total).toBe(1);
  });

  it('counts heap objects one at a time', () => {
    let t = makeTable(5, 1);
    t = hitung(t, 2)!;
    expect(t.counted).toBe(1);
    expect(t.heap).not.toContain(2);
    expect(hitung(t, 2)).toBeNull();
    expect(valueOf(t)).toBe(5);
  });

  it('ties ten loose objects into a bundle (heap objects when nothing is counted)', () => {
    const t = makeTable(43, 1);
    const r = ikat(t)!;
    expect(r.fromHeap).toHaveLength(10);
    expect(r.fromCounted).toEqual([]);
    expect(r.next.bundles).toBe(1);
    expect(looseOf(r.next)).toBe(33);
    expect(valueOf(r.next)).toBe(43);
  });

  it('prefers a full counted row and keeps the total', () => {
    let t = makeTable(25, 4);
    for (const id of t.heap.slice(0, 23)) t = hitung(t, id)!;
    const r = ikat(t, 1)!;
    expect(r.fromCounted).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(r.next.counted).toBe(13);
    expect(r.next.heap).toHaveLength(2);
  });

  it('mixes counted and heap objects when no row is full', () => {
    let t = makeTable(20, 4);
    for (const id of t.heap.slice(0, 4)) t = hitung(t, id)!;
    const r = ikat(t)!;
    expect(r.fromCounted).toEqual([0, 1, 2, 3]);
    expect(r.fromHeap).toHaveLength(6);
    expect(r.next.counted).toBe(0);
  });

  it('cannot tie fewer than ten', () => {
    expect(canIkat(makeTable(9, 1))).toBe(false);
    expect(ikat(makeTable(9, 1))).toBeNull();
  });

  it('unties the last bundle back into ten counted objects', () => {
    const t = ikat(makeTable(23, 1))!.next;
    const l = lepas(t)!;
    expect(l.kind).toBe('bundle');
    expect(l.next.bundles).toBe(0);
    expect(l.next.counted).toBe(10);
    expect(valueOf(l.next)).toBe(23);
    expect(lepas(makeTable(5, 1))).toBeNull();
  });

  it('turns 10 bundles into 1 ratusan at 100 and back', () => {
    let t = makeTable(100, 2);
    for (let i = 0; i < 10; i++) t = ikat(t)!.next;
    expect(t.bundles).toBe(10);
    expect(canIkat(t)).toBe(false);
    expect(canRatus(t)).toBe(true);
    t = ratus(t)!;
    expect(t.hundred).toBe(true);
    expect(valueOf(t)).toBe(100);
    const l = lepas(t)!;
    expect(l.kind).toBe('hundred');
    expect(l.next.hundred).toBe(false);
    expect(l.next.bundles).toBe(10);
  });

  it('never goes above 100 when adding', () => {
    const r = addObjects(makeTable(95, 1), 10, 9);
    expect(r.limit).toBe(true);
    expect(r.next.total).toBe(100);
    expect(r.next.heap).toHaveLength(100);
  });

  it('takes away from the heap, then the rows, then unties bundles', () => {
    let t = makeTable(23, 1);
    t = ikat(t)!.next; // 1 bundle + 13 heap
    t = hitung(t, t.heap[0])!; // 1 bundle + 1 counted + 12 heap
    let r = addObjects(t, -12, 1);
    expect(r.next.heap).toHaveLength(0);
    expect(r.next.counted).toBe(1);
    r = addObjects(r.next, -5, 1);
    expect(r.next.bundles).toBe(0);
    expect(r.next.counted).toBe(6);
    expect(valueOf(r.next)).toBe(6);
    expect(addObjects(r.next, -10, 1).next.total).toBe(1);
  });
});

describe('counting sequences', () => {
  it('counts by tens then ones: 10, 20, 30, 40, 41, 42, 43', () => {
    let t = makeTable(43, 3);
    for (let i = 0; i < 4; i++) t = ikat(t)!.next;
    expect(countSteps(t, 'puluhan').map((s) => s.value)).toEqual([10, 20, 30, 40, 41, 42, 43]);
    expect(countSteps(t, 'satu')).toHaveLength(43);
    const s = ikatSummary(t);
    expect(s.stepsSatu).toBe(43);
    expect(s.stepsPuluhan).toBe(7);
    expect(s.canTieMore).toBe(false);
  });
  it('counts the ratusan as ten tens', () => {
    let t = makeTable(100, 3);
    for (let i = 0; i < 10; i++) t = ikat(t)!.next;
    t = ratus(t)!;
    const st = countSteps(t, 'puluhan');
    expect(st.map((s) => s.value)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(st.every((s) => s.target.k === 'r')).toBe(true);
  });
});

describe('papan 100', () => {
  it('builds skip series', () => {
    expect(hopSeries(5).slice(0, 3)).toEqual([5, 10, 15]);
    expect(hopSeries(10, 7)).toEqual([7, 17, 27, 37, 47, 57, 67, 77, 87, 97]);
    expect(hopSeries(1)).toHaveLength(100);
    expect(hopSeries(2, 1).slice(0, 3)).toEqual([1, 3, 5]);
  });
  it('tags digits by place', () => {
    expect(digitPlaces(7)).toEqual([{ d: '7', place: 'satuan' }]);
    expect(digitPlaces(43).map((d) => d.place)).toEqual(['puluhan', 'satuan']);
    expect(digitPlaces(100).map((d) => d.place)).toEqual(['ratusan', 'puluhan', 'satuan']);
  });
  it('hides peek patterns', () => {
    expect(peekCells('acak', 1)).toHaveLength(24);
    expect(peekCells('baris', 1, 43)).toEqual([41, 42, 43, 44, 45, 46, 47, 48, 49, 50]);
    expect(peekCells('kolom', 1, 43)).toEqual([3, 13, 23, 33, 43, 53, 63, 73, 83, 93]);
    expect(peekCells('tetangga', 1, 45)).toEqual([35, 44, 46, 55]);
    expect(peekCentre([35, 44, 46, 55])).toBe(45);
    const edge = peekCells('tetangga', 5, 10);
    expect(edge).toHaveLength(4);
  });
});
