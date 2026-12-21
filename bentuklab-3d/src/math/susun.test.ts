import { describe, expect, it } from 'vitest';
import {
  CUT_SHAPES,
  CUT_SHAPE,
  PATTERNS,
  PIECE,
  PIECE_KINDS,
  classify,
  cutPieces,
  cutSentence,
  joinSentence,
  mean,
  patternFill,
  pieceCorners,
  polyArea,
  sameCorners,
  seatInSlot,
  slotWorld,
  snapDelta,
  splitConvex,
  tally,
  validCut,
  type Piece,
  type PieceKind,
} from './susun';
import type { Pt } from './shapes';

const names = (shape: Parameters<typeof cutPieces>[0], cuts: string[]) =>
  tally(cutPieces(shape, cuts))
    .map((t) => `${t.count} ${t.name}`)
    .join(' + ');

/** Find a rotation/flip/position that puts a piece exactly on a slot. */
function solve(kind: PieceKind, slot: Pt[], id: number): Piece | null {
  for (const flip of [false, true])
    for (let rot = 0; rot < 360; rot += 45) {
      const p: Piece = { id, kind, x: 0, y: 0, rot, flip };
      const c = pieceCorners(p);
      const d = [mean(slot)[0] - mean(c)[0], mean(slot)[1] - mean(c)[1]];
      const q = { ...p, x: d[0], y: d[1] };
      if (sameCorners(pieceCorners(q), slot)) return q;
    }
  return null;
}

describe('tangram pieces', () => {
  it('have the right number of corners and positive area', () => {
    for (const k of PIECE_KINDS) {
      const p = PIECE[k];
      expect(p.corners.length).toBe(k === 'setengah_lingkaran' ? 2 : classify(p.corners) === 'segitiga' || classify(p.corners) === 'segitiga_siku' ? 3 : 4);
      expect(polyArea(p.outline)).toBeGreaterThan(1);
    }
    expect(classify(PIECE.segitiga_siku.corners)).toBe('segitiga_siku');
    expect(classify(PIECE.trapesium.corners)).toBe('trapesium');
    expect(classify(PIECE.jajar_genjang.corners)).toBe('jajar_genjang');
  });

  it('snaps a corner to a nearby target first, else to the grid', () => {
    expect(snapDelta([[10, 10]], [[20, 14]], { x: 0, y: 0, g: 60 })).toEqual([10, 4]);
    expect(snapDelta([[70, 50]], [], { x: 0, y: 0, g: 60 })).toEqual([-10, 10]);
  });
});

describe('guided patterns', () => {
  it('every slot of every option can be filled by its piece (45° turns + flip)', () => {
    for (const pat of PATTERNS)
      pat.options.forEach((opt) =>
        opt.forEach((s) => {
          expect(solve(s.kind, slotWorld(s, [0, 0]), 1), `${pat.id} ${s.kind}`).not.toBeNull();
        }),
      );
  });

  it('slots of an option cover the outline area exactly', () => {
    for (const pat of PATTERNS)
      for (const opt of pat.options) {
        const sum = opt.reduce((a, s) => a + polyArea(s.pts), 0);
        expect(sum).toBeCloseTo(polyArea(pat.outline), 5);
      }
  });

  it('reports a full pattern and the segi enam both ways', () => {
    for (const pat of PATTERNS)
      pat.options.forEach((opt, oi) => {
        const pieces = opt.map((s, i) => solve(s.kind, slotWorld(s, [300, 300]), i)!);
        const f = patternFill(pat.id, pieces, [300, 300]);
        expect(f.complete).toBe(oi);
        expect(patternFill(pat.id, pieces.slice(1), [300, 300]).complete).toBe(-1);
      });
  });

  it('seats a nearly placed piece into its slot', () => {
    const pat = PATTERNS.find((p) => p.id === 'rumah')!;
    const slot = pat.options[0][0];
    const exact = solve(slot.kind, slotWorld(slot, [0, 0]), 1)!;
    const seat = seatInSlot({ ...exact, x: exact.x + 20, y: exact.y - 15 }, 'rumah', [0, 0], new Set());
    expect(seat).not.toBeNull();
    expect(seat!.x).toBeCloseTo(exact.x, 5);
    expect(seat!.y).toBeCloseTo(exact.y, 5);
  });
});

describe('gunting ajaib', () => {
  it('every cut line is a valid chord', () => {
    for (const s of CUT_SHAPES) for (const l of s.lines) expect(validCut(s, l), `${s.id} ${l.id}`).toBe(true);
  });

  it('cut pieces keep the whole area', () => {
    for (const s of CUT_SHAPES)
      for (const r of s.recipes) {
        const total = cutPieces(s.id, r.lines).reduce((a, p) => a + polyArea(p), 0);
        expect(total).toBeCloseTo(polyArea(s.pts), 6);
      }
  });

  it('names the pieces of the good cut sets', () => {
    expect(names('persegi', ['d1'])).toBe('2 Segitiga Siku-siku');
    expect(names('persegi', ['v'])).toBe('2 Persegi Panjang');
    expect(names('persegi', ['d1', 'd2'])).toBe('4 Segitiga Siku-siku');
    expect(names('persegi', ['v', 'h'])).toBe('4 Persegi');
    expect(names('persegi_panjang', ['d1'])).toBe('2 Segitiga Siku-siku');
    expect(names('persegi_panjang', ['v'])).toBe('2 Persegi');
    expect(names('persegi_panjang', ['d1', 'd2'])).toBe('4 Segitiga');
    expect(names('trapesium', ['v1', 'v2'])).toBe('2 Segitiga Siku-siku + 1 Persegi Panjang');
    expect(names('trapesium', ['h'])).toBe('2 Trapesium');
    expect(names('trapesium', ['d'])).toBe('2 Segitiga');
    expect(names('segi_enam', ['a', 'b', 'c'])).toBe('6 Segitiga');
    expect(names('segi_enam', ['a'])).toBe('2 Trapesium');
    expect(names('segi_enam', ['k1', 'k2'])).toBe('2 Segitiga + 1 Persegi Panjang');
    expect(names('rumah', ['atap'])).toBe('1 Persegi + 1 Segitiga');
    expect(names('rumah', ['v'])).toBe('2 Trapesium');
    expect(names('rumah', ['atap', 'd1'])).toBe('2 Segitiga Siku-siku + 1 Segitiga');
  });

  it('splitting along an outline edge keeps the shape whole', () => {
    const sq: Pt[] = [[0, 0], [4, 0], [4, 4], [0, 4]];
    expect(splitConvex(sq, [0, 0], [4, 0])).toHaveLength(1);
  });

  it('builds the narrator sentences', () => {
    expect(cutSentence('persegi_panjang', ['d1']).text).toBe('1 Persegi Panjang terurai menjadi 2 Segitiga Siku-siku.');
    expect(cutSentence('persegi_panjang', ['v']).text).toBe('1 Persegi Panjang terurai menjadi 2 Persegi.');
    expect(cutSentence('persegi', []).text).toBe('1 Persegi masih utuh.');
    expect(cutSentence('trapesium', ['v1', 'v2']).text).toBe('1 Trapesium terurai menjadi 2 Segitiga Siku-siku dan 1 Persegi Panjang.');
    expect(cutSentence('persegi', ['d1']).speech).toContain('dua segitiga siku-siku');
    expect(joinSentence('persegi', ['d1']).text).toBe('2 Segitiga Siku-siku disatukan lagi menjadi 1 Persegi.');
    expect(CUT_SHAPE.rumah.name).toBe('Rumah');
  });
});

describe('chordIn', () => {
  it('clips a line to a convex piece', async () => {
    const { chordIn } = await import('./susun');
    const sq: Pt[] = [[0, 0], [4, 0], [4, 4], [0, 4]];
    const c = chordIn(sq, [2, -5], [2, 9])!;
    expect(c[0][1]).toBeCloseTo(0);
    expect(c[1][1]).toBeCloseTo(4);
    expect(chordIn(sq, [6, 0], [6, 4])).toBeNull();
    expect(chordIn(sq, [0, 0], [4, 0])).toBeNull();
  });
});
