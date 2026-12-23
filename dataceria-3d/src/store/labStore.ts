import { createStore } from './createStore';
import { notify, registerReset } from './uiStore';
import { MAKS, NAMA, SURVEI, TEMA, TEMAS, acakBanyak, baca, kalimat, numberWord, spokenOf, type KatId, type Kumpulan, type Lensa, type SurveiId, type TemaId } from '../math/data';
import { sayText } from '../math/speech';
import { gores, lonceng, pop } from '../math/sfx';

/* One collection of objects feeds modules 1–3; each module remembers which objects it has already used. */

export interface Benda {
  id: string;
  /** index of its kind */
  c: number;
}
type Modul = 'pilah' | 'hitung' | 'susun';
export interface LabState {
  tema: TemaId;
  counts: number[];
  /** the objects in their mixed places on the table */
  items: Benda[];
  /** used objects per module, in order of use */
  pilah: string[];
  hitung: string[];
  susun: string[];
  /** last object that moved (its picture waits for the flight) */
  baru: string | null;
}
function kocok(counts: number[]): Benda[] {
  const xs = counts.flatMap((n, c) => Array.from({ length: n }, (_, i) => ({ id: `${c}-${i}`, c })));
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}
const kosong = { pilah: [] as string[], hitung: [] as string[], susun: [] as string[], baru: null };
export const lab = createStore<LabState>({ tema: 'buah', counts: TEMA.buah.awal, items: kocok(TEMA.buah.awal), ...kosong });
export const isi = (tema: TemaId): Kumpulan => TEMA[tema];

/** Used objects of each kind, in order of use. */
export const perJenis = (s: LabState, m: Modul): string[][] => {
  const out: string[][] = s.counts.map(() => []);
  for (const id of s[m]) out[Number(id.split('-')[0])].push(id);
  return out;
};

let timers: number[] = [];
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
function berhenti() {
  timers.forEach((t) => clearTimeout(t));
  timers = [];
}

export function setTema(tema: TemaId) {
  berhenti();
  lab.set({ tema, counts: TEMA[tema].awal, items: kocok(TEMA[tema].awal), ...kosong });
  tutup();
  pop();
  sayText(TEMA[tema].judul);
}
export const gantiTema = () => setTema(TEMAS[(TEMAS.indexOf(lab.get().tema) + 1) % TEMAS.length]);
export function kumpulanBaru() {
  berhenti();
  const counts = acakBanyak();
  lab.set({ counts, items: kocok(counts), ...kosong });
  tutup();
  pop();
}

const nama = (c: number) => NAMA[TEMA[lab.get().tema].cats[c]];
const sisa = (m: Modul, c?: number) => lab.get().items.filter((b) => !lab.get()[m].includes(b.id) && (c === undefined || b.c === c));

/** Use one object: into the list, as a tally mark, or as a picture in the diagram. */
export function pakai(m: Modul, id: string) {
  const s = lab.get();
  if (s[m].includes(id)) return;
  const c = Number(id.split('-')[0]);
  lab.set({ [m]: [...s[m], id], baru: id });
  diagram.set({ lensa: null, hitung: 0 });
  const n = perJenis(lab.get(), m)[c].length;
  if (m === 'hitung') {
    gores();
    sayText(n % 5 ? numberWord(n) : n === 5 ? 'Lima! Satu ikat turus berisi lima.' : 'Sepuluh! Dua ikat turus.');
  } else {
    pop();
    sayText(`${nama(c)}, ${numberWord(n)}`);
  }
  if (!sisa(m).length) later(900, () => {
    lonceng();
    sayText(m === 'pilah' ? 'Semua sudah masuk daftar!' : m === 'hitung' ? 'Semua sudah dihitung!' : 'Diagram gambarnya sudah jadi!');
  });
}
/** The next object of a kind (tap on a row or column). */
export function pakaiJenis(m: Modul, c: number) {
  const b = sisa(m, c)[0];
  if (b) return pakai(m, b.id);
  notify(`Semua ${nama(c).toLowerCase()} sudah masuk!`);
  sayText(`Semua ${nama(c).toLowerCase()} sudah masuk!`);
}
/** Dropped on a row / column; on another kind's place it goes back, with a hint. */
export function taruh(m: Modul, id: string, c: number | null) {
  const own = Number(id.split('-')[0]);
  if (c === null) return;
  if (c === own) return pakai(m, id);
  notify(`Ini ${nama(own).toLowerCase()}. Cari tempat ${nama(own).toLowerCase()}, ya!`);
  sayText(`Ini ${nama(own).toLowerCase()}. Cari tempat ${nama(own).toLowerCase()}, ya!`);
}
export function kembali(m: Modul, id?: string) {
  const s = lab.get();
  const x = id ?? s[m][s[m].length - 1];
  if (!x) return;
  berhenti();
  pop();
  lab.set({ [m]: s[m].filter((y) => y !== x), baru: null });
  diagram.set({ lensa: null, hitung: 0 });
}
export function semua(m: Modul) {
  berhenti();
  const rest = sisa(m).sort((a, b) => a.c - b.c);
  rest.forEach((b, i) => later(i * (m === 'hitung' ? 420 : 260), () => pakai(m, b.id)));
}
export const satuLagi = (m: Modul) => {
  const b = sisa(m).sort((p, q) => p.c - q.c)[0];
  if (b) pakai(m, b.id);
};
const ulang = (m: Modul) => () => {
  berhenti();
  lab.set({ [m]: [], baru: null });
  tutup();
};
registerReset('daftar', ulang('pilah'));
registerReset('tabel', ulang('hitung'));
registerReset('diagram', ulang('susun'));

/* ------------------------------------------------- Modul 2: the numbers */
export const tabel = createStore<{ sembunyi: boolean; buka: number[] }>({ sembunyi: false, buka: [] });
export function setSembunyi(sembunyi: boolean) {
  tabel.set({ sembunyi, buka: [] });
}
export function bukaAngka(c: number, n: number) {
  const { buka } = tabel.get();
  tabel.set({ buka: buka.includes(c) ? buka.filter((x) => x !== c) : [...buka, c] });
  pop();
  if (!buka.includes(c)) sayText(numberWord(n));
}

/* ------------------------------------------------- Modul 3: the diagram */
export type Arah = 'tegak' | 'mendatar';
export interface DiagramState {
  tab: 'gambar' | 'benda';
  arah: Arah;
  lensa: Lensa | null;
  /** pictures counted so far while "Jumlah Semua" runs */
  hitung: number;
  /** turn of the 3D rack (0 = exactly from the front) */
  putar: number;
}
export const PUTAR = -0.62;
export const diagram = createStore<DiagramState>({ tab: 'gambar', arah: 'tegak', lensa: null, hitung: 0, putar: PUTAR });
function tutup() {
  diagram.set({ lensa: null, hitung: 0 });
  tabel.set({ buka: [] });
  survei.set({ lensa: null, hitung: 0 });
}
export function setDiagramTab(tab: DiagramState['tab']) {
  diagram.set({ tab, putar: PUTAR });
  sayText(tab === 'gambar' ? 'Diagram gambar' : 'Rak benda. Putar raknya, lalu lihat dari depan.');
}
export function setArah(arah: Arah) {
  diagram.set({ arah });
  sayText(arah === 'tegak' ? 'Diagram tegak' : 'Diagram mendatar. Datanya tetap sama.');
}
export function putar(p: number) {
  diagram.set({ putar: Math.max(-1.05, Math.min(1.05, p)) });
}
export function dariDepan() {
  const { putar: p } = diagram.get();
  diagram.set({ putar: p === 0 ? PUTAR : 0 });
  if (p !== 0) sayText('Dari depan, rak benda terlihat seperti diagram gambar.');
}

/** Lensa Baca Data on the diagram of module 3 or 4. */
function sorot(store: { set: (p: { lensa: Lensa | null; hitung: number }) => void; get: () => { lensa: Lensa | null } }, l: Lensa, m: Kumpulan, c: number[]) {
  berhenti();
  if (store.get().lensa === l) return store.set({ lensa: null, hitung: 0 });
  store.set({ lensa: l, hitung: 0 });
  const text = spokenOf(kalimat(l, m, c));
  if (l !== 'total') {
    lonceng();
    return sayText(text);
  }
  const { total } = baca(c);
  const step = total > 20 ? 330 : 520;
  for (let i = 1; i <= total; i++)
    later(i * step, () => {
      store.set({ lensa: l, hitung: i });
      pop();
      if (total <= 20) sayText(numberWord(i));
    });
  later((total + 1.4) * step, () => {
    lonceng();
    sayText(text);
  });
}
export const lensaDiagram = (l: Lensa) => sorot(diagram, l, isi(lab.get().tema), perJenis(lab.get(), 'susun').map((x) => x.length));
export const lensaSurvei = (l: Lensa) => {
  const s = survei.get();
  survei.set({ tab: 'diagram' });
  sorot(survei, l, kumpulanSurvei(s), suara(s));
};

/* ------------------------------------------------- Modul 4: class survey */
export interface SurveiState {
  tpl: SurveiId;
  bebas: KatId[];
  /** one entry per child: index of the chosen kind */
  votes: number[];
  tab: 'daftar' | 'tabel' | 'diagram';
  lensa: Lensa | null;
  hitung: number;
}
export const survei = createStore<SurveiState>({ tpl: 'buah', bebas: SURVEI.bebas.cats, votes: [], tab: 'daftar', lensa: null, hitung: 0 });
export const kumpulanSurvei = (s: SurveiState): Kumpulan => (s.tpl === 'bebas' ? { ...SURVEI.bebas, cats: s.bebas } : SURVEI[s.tpl]);
export const suara = (s: SurveiState) => kumpulanSurvei(s).cats.map((_, i) => s.votes.filter((v) => v === i).length);
const mulai = { votes: [] as number[], lensa: null, hitung: 0 };
export function setSurvei(tpl: SurveiId) {
  berhenti();
  survei.set({ tpl, ...mulai });
  pop();
  sayText(SURVEI[tpl].judul);
}
export function pilihSuara(c: number) {
  berhenti();
  const s = survei.get();
  const n = suara(s)[c];
  if (n >= MAKS) {
    notify('Sudah sepuluh, barisnya penuh!');
    return sayText('Sudah sepuluh, barisnya penuh!');
  }
  pop();
  survei.set({ votes: [...s.votes, c], lensa: null, hitung: 0 });
  sayText(`${NAMA[kumpulanSurvei(s).cats[c]]}, ${numberWord(n + 1)}`);
}
export function batalSuara() {
  berhenti();
  pop();
  survei.set({ votes: survei.get().votes.slice(0, -1), lensa: null, hitung: 0 });
}
const TAB_TEXT = { daftar: 'Daftar', tabel: 'Tabel dan turus', diagram: 'Diagram gambar' };
export function setSurveiTab(tab: SurveiState['tab']) {
  berhenti();
  survei.set({ tab, lensa: null, hitung: 0 });
  sayText(TAB_TEXT[tab]);
}
export function ketukBebas(k: KatId) {
  const { bebas } = survei.get();
  const on = bebas.includes(k);
  if (on ? bebas.length <= 2 : bebas.length >= 4) return notify(on ? 'Paling sedikit 2 pilihan, ya!' : 'Paling banyak 4 pilihan, ya!');
  pop();
  survei.set({ bebas: on ? bebas.filter((x) => x !== k) : [...bebas, k], ...mulai });
  sayText(NAMA[k]);
}
registerReset('survei', () => {
  berhenti();
  survei.set(mulai);
});
