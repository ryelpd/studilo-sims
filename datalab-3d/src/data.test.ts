import { describe, it, expect } from "vitest";
import {
  itemsFor,
  rows,
  samples,
  frequency,
  tokens,
  sortRows,
  summary,
  compare,
} from "./data";
describe("DataLab", () => {
  it("places 30 objects into unique tray positions for each collection", () => {
    for (const s of [0, 1, 2]) {
      const items = itemsFor(s);
      expect(items).toHaveLength(30);
      expect(new Set(items.map((o) => o.slot)).size).toBe(30);
      for (let k = 0; k < 5; k++)
        expect(items.filter((o) => o.k === k).length).toBeLessThanOrEqual(9);
    }
  });
  it("summarizes measured values without losing duplicates", () => {
    const raw = rows(samples[0].map(String), samples[0]);
    const values = frequency(raw, "cm");
    expect(values.map((v) => v.n)).toEqual([1, 2, 4, 2, 1]);
    expect(summary(values)).toMatchObject({
      total: 10,
      high: "15 cm",
      low: "10 cm, 20 cm",
    });
    expect(raw).toHaveLength(10);
  });
  it("preserves totals across scales including partial tokens", () => {
    expect(tokens(25, 10)).toEqual([1, 1, 0.5]);
    expect(tokens(7, 2)).toEqual([1, 1, 1, 0.5]);
    for (const s of [1, 2, 5, 10])
      for (let i = 0; i <= 250; i++)
        expect(tokens(i, s).reduce((a, b) => a + b, 0) * s).toBeCloseTo(i);
  });
  it("keeps category identity after sorting and comparing", () => {
    const data = rows(["Jeruk", "Mangga"], [9, 14]);
    const ordered = sortRows(data, 2);
    expect(ordered[0].id).toBe(1);
    expect(data[0].id).toBe(0);
    expect(compare(ordered[0], ordered[1], "buah")).toContain(
      "lebih banyak 5 buah",
    );
    expect(summary([]).total).toBe(0);
  });
});
