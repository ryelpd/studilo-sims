import { allArrangements, formatNumber } from '../../../math/bilangan';
import { markNumbers, trayTotal, type FormSeg } from '../../../math/masalah';

export { markNumbers };
import { formKeyOf, shelfCount, slotNumber, type MasalahState, type PhotoId, type ScenarioId, type ShelfId } from '../../../store/masalahStore';

/* ============================================================================
 * Modul 4 story content: the scenarios, their stories (numbers in {…} are
 * highlighted in place colours, [[…]] are bold labels), the sentence-
 * completion forms, gentle hints (never right/wrong) and the data items that
 * the Alat Bantu (Mini Blok Dienes, Tabel Nilai Tempat, Mini Garis Bilangan)
 * show.
 * ========================================================================== */

export const SCENARIOS: Array<{ id: ScenarioId; label: string; short: string; photo: PhotoId; no: string }> = [
  { id: 'koperasi', label: 'Koperasi & Koin Sekolah', short: 'Koperasi', photo: 'latar-koperasi', no: '1' },
  { id: 'perpus', label: 'Perpustakaan Kelas', short: 'Perpustakaan', photo: 'latar-perpus', no: '2' },
  { id: 'antrean', label: 'Nomor Antrean & Kapasitas', short: 'Antrean', photo: 'latar-antrean', no: '3' },
  { id: 'pembuat', label: 'Tantangan Pembuat Bilangan', short: 'Pembuat Bilangan', photo: 'latar-kartu', no: '4' },
  { id: 'sendiri', label: 'Buat Masalah Sendiri', short: 'Buat Sendiri', photo: 'latar-kartu', no: '+' },
];
export const SCENARIO = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<ScenarioId, (typeof SCENARIOS)[number]>;

export const PHOTOS: Array<{ id: PhotoId; label: string }> = [
  { id: 'latar-koperasi', label: 'Koperasi' },
  { id: 'latar-perpus', label: 'Perpustakaan' },
  { id: 'latar-antrean', label: 'Stasiun' },
  { id: 'latar-kartu', label: 'Kelas' },
];

export const photoHref = (id: PhotoId) => `${import.meta.env.BASE_URL}assets/layers/${id}/base.webp`;

/* koperasi price tags */
export const ITEMS: Array<{ id: string; name: string; price: number }> = [
  { id: 'buku', name: 'Buku Tulis', price: 750 },
  { id: 'pensil', name: 'Pensil', price: 350 },
  { id: 'penggaris', name: 'Penggaris', price: 460 },
  { id: 'rautan', name: 'Rautan', price: 285 },
  { id: 'penghapus', name: 'Penghapus', price: 125 },
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, (typeof ITEMS)[number]>;

export const STUDENTS: Array<{ name: string; sticker: 'siswa_putra' | 'siswa_putri'; flip?: boolean }> = [
  { name: 'Raka', sticker: 'siswa_putra' },
  { name: 'Sari', sticker: 'siswa_putri' },
  { name: 'Dimas', sticker: 'siswa_putra', flip: true },
];

export const SHELVES: Record<ShelfId, { name: string; sticker: string }> = {
  cerita: { name: 'Buku Cerita', sticker: 'buku_cerita' },
  sains: { name: 'Buku Sains', sticker: 'buku_sains' },
  komik: { name: 'Komik Edukasi', sticker: 'komik' },
  kamus: { name: 'Kamus', sticker: 'kamus' },
};

export const VEHICLES = {
  gerbong: { name: 'gerbong kereta', sticker: 'gerbong' },
  bus: { name: 'bus sekolah', sticker: 'bus_sekolah' },
} as const;

/* -------------------------------------------------------------- stories */

export interface StoryView {
  title: string;
  story: string;
  question: string;
}

export function storyOf(s: MasalahState): StoryView {
  switch (formKeyOf(s)) {
    case 'koperasi-harga': {
      const it = ITEM[s.itemId] ?? ITEMS[0];
      return {
        title: 'Membayar dengan Uang Pas',
        story: `Koperasi sekolah menjual [[${it.name}]] seharga Rp{${it.price}}. Kamu punya koin Rp{500}, Rp{200}, Rp{100}, kupon {10}, dan kupon {1}. Susun uang di nampan sampai pas dengan harganya. Bisakah kamu menemukan cara lain?`,
        question: `Bagaimana cara membayar Rp${formatNumber(it.price)} dengan uang pas?`,
      };
    }
    case 'koperasi-tabungan':
      return {
        title: 'Tabungan Tiga Sahabat',
        story: `Tiga sahabat menabung di celengan. [[${STUDENTS[0].name}]] punya Rp{${s.savings[0]}}, [[${STUDENTS[1].name}]] punya Rp{${s.savings[1]}}, dan [[${STUDENTS[2].name}]] punya Rp{${s.savings[2]}}. Siapa yang tabungannya paling banyak?`,
        question: 'Tabungan siapa yang paling banyak? Urutkan dari yang paling sedikit.',
      };
    case 'perpus': {
      const n = (id: ShelfId) => shelfCount(s, id);
      const gifts = (Object.keys(s.donasi) as ShelfId[]).filter((id) => s.donasi[id] > 0);
      const giftText = gifts.length ? ` Ada sumbangan buku baru: ${gifts.map((id) => `{${s.donasi[id]}} untuk ${SHELVES[id].name}`).join(', ')}.` : '';
      return {
        title: 'Rak Perpustakaan Kelas',
        story: `Perpustakaan kelas punya 4 rak. Rak [[Buku Cerita]] berisi {${n('cerita')}} buku, [[Buku Sains]] {${n('sains')}} buku, [[Komik Edukasi]] {${n('komik')}} buku, dan [[Kamus]] {${n('kamus')}} buku.${giftText} Rak mana yang bukunya paling banyak?`,
        question: 'Rak mana yang bukunya paling banyak? Bagaimana urutannya?',
      };
    }
    case 'antrean-antrean':
      return {
        title: 'Papan Nomor Antrean',
        story: `Di stasiun, papan antrean menunjukkan nomor {${s.qStart}}. Setiap ada penumpang baru, nomornya bertambah satu sampai {${s.qEnd}}. Perhatikan: kapan angka puluhan dan ratusan ikut berganti?`,
        question: 'Nomor berapa yang muncul setelah 399? Angka apa saja yang berganti?',
      };
    case 'antrean-kapasitas': {
      const v = VEHICLES[s.vehicle];
      return {
        title: 'Muat atau Tidak?',
        story: `Satu [[${v.name}]] muat {${s.capacity}} penumpang. Hari ini ada {${s.passengers}} penumpang yang menunggu. Apakah semua penumpang bisa naik?`,
        question: 'Apakah semua penumpang muat? Bandingkan kedua bilangannya.',
      };
    }
    case 'pembuat': {
      const [a, b, c] = s.digits;
      return {
        title: 'Tantangan Pembuat Bilangan',
        story: `Kamu punya 3 kartu angka: [[${a}]], [[${b}]], dan [[${c}]]. Susun ketiga kartu menjadi bilangan 3 angka. Bilangan berapa yang paling besar? Yang paling kecil?`,
        question: `Berapa bilangan terbesar dan terkecil dari kartu ${a}, ${b}, ${c}?`,
      };
    }
    default:
      return {
        title: 'Masalah Bilanganku',
        story: markNumbers(s.custom.story) || 'Tulis ceritamu sendiri di Langkah 1.',
        question: s.custom.title || 'Apa pertanyaanmu?',
      };
  }
}

/* --------------------------------------------------------------- forms */

export const FORMS: Record<string, FormSeg[]> = {
  'koperasi-harga': ['Untuk membayar Rp', { k: 'harga', ph: 'harga', w: 'sm' }, ', aku memakai ', { k: 'cara1', ph: 'koin 500 + …', w: 'lg' }, '. Cara lainnya: ', { k: 'cara2', ph: 'koin … + …', w: 'lg' }, '.'],
  'koperasi-tabungan': ['Tabungan paling banyak milik ', { k: 'nama', ph: 'nama' }, ', yaitu Rp', { k: 'n', ph: '…', w: 'sm' }, ', karena angka ', { k: 'tempat', ph: 'ratusan / puluhan' }, '-nya lebih besar. Urutan dari yang paling sedikit: ', { k: 'urut', ph: '…, …, …', w: 'lg' }, '.'],
  perpus: ['Buku yang paling banyak adalah ', { k: 'jenis', ph: 'jenis buku' }, ' (', { k: 'n', ph: '…', w: 'sm' }, ' buku), karena angka ratusannya ', { k: 'd', ph: '…', w: 'sm' }, '. Urutan dari yang paling sedikit: ', { k: 'urut', ph: '…, …, …, …', w: 'lg' }, '.'],
  'antrean-antrean': ['Setelah nomor 399, nomor berikutnya adalah ', { k: 'n', ph: '…', w: 'sm' }, '. Saat itu angka ', { k: 'tempat', ph: 'ratusan, puluhan, …' }, ' ikut berganti, karena ', { k: 'alasan', ph: 'alasanmu', w: 'lg' }, '.'],
  'antrean-kapasitas': ['Ada ', { k: 'p', ph: '…', w: 'sm' }, ' penumpang dan kapasitasnya ', { k: 'k', ph: '…', w: 'sm' }, '. Penumpang ', { k: 'muat', ph: 'muat / tidak muat' }, ', karena ', { k: 'alasan', ph: 'alasanmu', w: 'lg' }, '.'],
  pembuat: ['Bilangan terbesar adalah ', { k: 'besar', ph: '…', w: 'sm' }, ', karena angka terbesar ditaruh di tempat ', { k: 't1', ph: 'ratusan / …' }, '. Bilangan terkecil 3 angka adalah ', { k: 'kecil', ph: '…', w: 'sm' }, ', karena angka 0 tidak boleh di tempat ', { k: 't2', ph: '…' }, '.'],
  sendiri: ['Jawabanku: ', { k: 'jawab', ph: 'jawabanmu', w: 'lg' }, ', karena ', { k: 'alasan', ph: 'alasanmu', w: 'lg' }, '.'],
};

export const HINTS: Record<string, string[]> = {
  'koperasi-harga': ['Mulai dari koin yang paling besar dulu, yaitu Rp500.', 'Satu koin Rp200 sama dengan dua koin Rp100. Coba tukar!', 'Kupon 10 dan kupon 1 membantu untuk puluhan dan satuan.'],
  'koperasi-tabungan': ['Coba lihat angka ratusannya dulu.', 'Kalau angka ratusannya sama, lihat angka puluhannya.', 'Nyalakan Tabel Nilai Tempat supaya angkanya berjajar rapi.'],
  perpus: ['Coba lihat angka ratusannya dulu.', 'Rak dengan ratusan yang sama? Bandingkan puluhannya.', 'Geser rak supaya tanda di antaranya semua menjadi "<".'],
  'antrean-antrean': ['Perhatikan papan saat nomor 389 berganti ke 390.', 'Lihat juga saat 399 berganti ke 400. Berapa angka yang berubah?', 'Sepuluh satuan menjadi satu puluhan. Sepuluh puluhan menjadi satu ratusan.'],
  'antrean-kapasitas': ['Bandingkan angka ratusannya dulu.', 'Di Garis Bilangan, bilangan yang lebih kanan itu lebih besar.', 'Kalau penumpang lebih sedikit dari kursi, semuanya bisa duduk.'],
  pembuat: ['Taruh kartu yang paling besar di tempat ratusan.', 'Angka 0 di depan membuat bilangannya hanya 2 angka.', 'Coba semua susunan, lalu lihat di Garis Bilangan.'],
  sendiri: ['Bilangan mana yang paling besar? Lihat ratusannya dulu.', 'Nyalakan Tabel Nilai Tempat untuk membandingkan.', 'Tulis alasanmu dengan nilai tempat: ratusan, puluhan, satuan.'],
};

/* ---------------------------------------------------------- data items */

export interface DataItem {
  id: string;
  label: string;
  value: number;
}

/** Pin colours on the number line (kept away from the place colours). */
export const ITEM_COLORS = ['#be185d', '#0f766e', '#a16207', '#45433f', '#86198f', '#9f1239'];

export function dataItems(s: MasalahState): DataItem[] {
  switch (formKeyOf(s)) {
    case 'koperasi-harga': {
      const it = ITEM[s.itemId] ?? ITEMS[0];
      return [
        { id: 'harga', label: 'Harga', value: it.price },
        { id: 'tray', label: 'Di nampan', value: trayTotal(s.tray) },
      ];
    }
    case 'koperasi-tabungan':
      return STUDENTS.map((st, i) => ({ id: `s${i}`, label: st.name, value: s.savings[i] }));
    case 'perpus':
      return s.shelfOrder.map((id) => ({ id, label: SHELVES[id].name, value: shelfCount(s, id) }));
    case 'antrean-antrean':
      return [
        { id: 'now', label: 'Sekarang', value: s.qNow },
        { id: 'start', label: 'Awal', value: s.qStart },
        { id: 'end', label: 'Akhir', value: s.qEnd },
      ];
    case 'antrean-kapasitas':
      return [
        { id: 'pass', label: 'Penumpang', value: s.passengers },
        { id: 'cap', label: 'Kapasitas', value: s.capacity },
      ];
    case 'pembuat': {
      const cur = slotNumber(s);
      const shown = s.reveal.semua ? allArrangements(s.digits) : s.found;
      const items: DataItem[] = shown.map((n) => ({ id: `n${n}`, label: n === cur ? 'Di papan' : s.found.includes(n) ? `Temuan ${s.found.indexOf(n) + 1}` : 'Susunan lain', value: n }));
      if (cur !== null && !shown.includes(cur)) items.unshift({ id: 'papan', label: 'Di papan', value: cur });
      return items.slice(0, 6);
    }
    default:
      return s.custom.items.map((it, i) => ({ id: `c${i}`, label: it.label || `Bilangan ${i + 1}`, value: it.value }));
  }
}

/** The number shown with Mini Blok Dienes (the focused data item). */
export function focusItem(s: MasalahState): DataItem | null {
  const items = dataItems(s);
  if (!items.length) return null;
  const key = formKeyOf(s);
  const want = s.focus[key];
  const cur = key === 'pembuat' ? slotNumber(s) : null;
  const def = key === 'koperasi-harga' ? 'tray' : key === 'pembuat' ? (items.find((i) => i.value === cur)?.id ?? 'papan') : items[0].id;
  return items.find((i) => i.id === want) ?? items.find((i) => i.id === def) ?? items[0];
}
