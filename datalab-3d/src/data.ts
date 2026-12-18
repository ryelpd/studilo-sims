export type Row = { label: string; n: number; id: number };
export const palette = [
  "#db5251",
  "#eb9226",
  "#65a443",
  "#e1b628",
  "#95533d",
  "#487bc7",
  "#9665bd",
  "#379996",
  "#d95f83",
  "#778695",
];
export const groups = [
  ["Apel", "Jeruk", "Mangga", "Pisang", "Salak"],
  ["Pensil", "Penghapus", "Penggaris", "Buku", "Rautan"],
  ["Sepak bola", "Basket", "Voli", "Kok", "Kerucut"],
];
export const collections = [
  "Buah Nusantara",
  "Koperasi sekolah",
  "Gudang olahraga",
];
export const stations = ["Tinggi bibit", "Massa benda", "Volume hujan"];
export const units = ["cm", "g", "mL"];
export const samples = [
  [12, 15, 15, 18, 12, 15, 20, 15, 18, 10],
  [150, 100, 200, 150, 250, 100, 150, 200],
  [30, 50, 20, 60, 30, 40],
];
export function sampleLabel(st: number, i: number) {
  return st === 0
    ? ["Cabai", "Tomat", "Kacang"][i % 3] + " " + (i + 1)
    : st === 1
      ? ["Apel", "Jeruk", "Mangga", "Batu", "Mangga", "Salak", "Apel", "Batu"][
          i
        ] +
        " " +
        (i + 1)
      : ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][i];
}
export function rows(labels: string[], values: number[]): Row[] {
  return labels.map((label, id) => ({ label, id, n: values[id] }));
}
export const examples = [
  rows(["130 cm", "135 cm", "140 cm", "145 cm", "150 cm"], [3, 7, 10, 8, 2]),
  rows(["Cabai", "Tomat", "Terung", "Bayam", "Jagung"], [15, 24, 12, 20, 9]),
  rows(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"], [25, 40, 30, 15, 20]),
];
export const sources = [
  "Hasil pilah",
  "Frekuensi pengukuran",
  "Nilai ukur langsung",
  "Tinggi badan kelas V",
  "Panen kebun (kg)",
  "Buku dipinjam",
  "Data bebas",
];
export function frequency(raw: Row[], unit: string) {
  const values = [...new Set(raw.map((r) => r.n))].sort((a, b) => a - b);
  return rows(
    values.map((n) => n + " " + unit),
    values.map((n) => raw.filter((r) => r.n === n).length),
  );
}
export const order = ["Urutan awal", "Terkecil dulu", "Terbesar dulu"];
export function sortRows(data: Row[], sort: number) {
  return sort
    ? [...data].sort((a, b) => (a.n - b.n) * (sort === 1 ? 1 : -1))
    : data;
}
export function tokens(n: number, scale: number) {
  return Array.from({ length: Math.ceil(n / scale) }, (_, i) =>
    Math.min(1, n / scale - i),
  );
}
export function summary(data: Row[]) {
  const ns = data.map((r) => r.n),
    max = Math.max(0, ...ns),
    min = ns.length ? Math.min(...ns) : 0;
  const labels = (x: number) =>
    data
      .filter((r) => r.n === x)
      .map((r) => r.label)
      .join(", ");
  return {
    max,
    min,
    high: labels(max),
    low: labels(min),
    total: ns.reduce((a, b) => a + b, 0),
  };
}
export function compare(a: Row, b: Row, unit: string) {
  return a.n === b.n
    ? a.label + " dan " + b.label + " sama banyak (" + a.n + " " + unit + ")."
    : a.label +
        " (" +
        a.n +
        ") lebih " +
        (a.n > b.n ? "banyak" : "sedikit") +
        " " +
        Math.abs(a.n - b.n) +
        " " +
        unit +
        " daripada " +
        b.label +
        " (" +
        b.n +
        ").";
}
export function itemsFor(s: number) {
  const counts = [
    [8, 6, 5, 7, 4],
    [6, 8, 4, 5, 7],
    [5, 4, 7, 8, 6],
  ][s];
  return counts
    .flatMap((n, k) => Array.from({ length: n }, (_, j) => ({ k, j })))
    .map((it, id) => ({
      ...it,
      id,
      slot:
        ([
          8, 23, 16, 29, 4, 10, 27, 12, 1, 17, 24, 9, 3, 20, 14, 25, 5, 7, 18,
          21, 2, 26, 13, 19, 6, 22, 11, 15, 28, 0,
        ][id] +
          s * 7) %
        30,
    }));
}
export type Props = {
  mod: number;
  data: Row[];
  sc: number;
  st: number;
  sample: number;
  logged: number[];
  cal: number;
  steel: boolean;
  picked: number[];
  pick: (id: number) => void;
  pair: number[];
  select: (id: number) => void;
  ortho: boolean;
  high: boolean;
  labels: boolean;
  scale: number;
  horizontal: boolean;
  axis: number;
  extreme: boolean;
  title: string;
  unit: string;
  choose: (n: number) => void;
  reset: number;
};
