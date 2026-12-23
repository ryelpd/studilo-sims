import { PULAU, type Gugus } from '../data/pulau';

/* ============================================================================
 * NusantaraLab: everything the four modules know, without any drawing.
 *   1  levels of biodiversity (genes, species, ecosystems)
 *   2  plants and animals of the west, the middle and the east
 *   3  natural resources: where they are and how they are grouped
 *   4  landscapes, eight kinds of business, production → distribution → consumption
 * ========================================================================== */

/* ------------------------------------------------- the map */
/** Table units per degree. */
export const SKALA = 0.5;
export const titik = (bujur: number, lintang: number): [number, number] => [(bujur - 118) * SKALA, -(lintang + 2.6) * SKALA];

export type Wilayah = 'barat' | 'tengah' | 'timur';
export const WILAYAH_ID: Wilayah[] = ['barat', 'tengah', 'timur'];
export const WILAYAH_DARI: Record<Gugus, Wilayah | null> = { sumatra: 'barat', jawa: 'barat', bali: 'barat', kalimantan: 'barat', sulawesi: 'tengah', ntb: 'tengah', ntt: 'tengah', maluku: 'tengah', papua: 'timur', tetangga: null };
export const WILAYAH: Record<Wilayah, { nama: string; sebut: string; warna: string; tinta: string; pulau: string; kata: string }> = {
  barat: { nama: 'Wilayah Barat', sebut: 'Asiatis', warna: '#7fbf6a', tinta: '#2f7a3c', pulau: 'Sumatra, Jawa, Kalimantan, Bali', kata: 'Hewannya mirip hewan di Benua Asia. Banyak yang bertubuh besar, seperti harimau dan badak.' },
  tengah: { nama: 'Wilayah Tengah', sebut: 'Peralihan', warna: '#f0b65a', tinta: '#9a5b0c', pulau: 'Sulawesi, Nusa Tenggara, Maluku', kata: 'Pertemuan hewan Asia dan Australia. Banyak hewan khas yang tidak ada di tempat lain di dunia.' },
  timur: { nama: 'Wilayah Timur', sebut: 'Australis', warna: '#b195d6', tinta: '#67459a', pulau: 'Papua dan pulau di sekitarnya', kata: 'Hewannya mirip hewan di Australia. Ada hewan berkantung dan burung berbulu indah.' },
};
/** Longitude, latitude along the two lines. */
export const GARIS: Record<'wallace' | 'weber', { nama: string; warna: string; jalur: Array<[number, number]>; kata: string }> = {
  wallace: { nama: 'Garis Wallace', warna: '#d1432b', jalur: [[115.6, -11.4], [115.75, -8.6], [116.3, -7.2], [117.9, -4.4], [118.75, -1.6], [119.1, 0.9], [120.4, 2.8], [122.6, 4.2], [126, 5]], kata: 'Garis Wallace memisahkan wilayah barat dan tengah. Garis ini lewat di antara Kalimantan dan Sulawesi, juga di antara Bali dan Lombok.' },
  weber: { nama: 'Garis Weber', warna: '#2a6fc4', jalur: [[129.6, -11.4], [128.9, -9], [127.9, -7.4], [127.75, -6.6], [126.2, -5.2], [125.7, -3.4], [126.55, -2.6], [126.65, -1.2], [126.4, 0.8], [126.8, 3], [128.6, 5.6]], kata: 'Garis Weber lewat di laut antara Sulawesi dan Maluku. Di sekitarnya, hewan Asia dan Australia hampir seimbang.' },
};
const didalam = (p: number[], x: number, y: number) => {
  let d = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) d = !d;
  return d;
};
/** Island group at a point, or null at sea. */
export const pulauDi = (bujur: number, lintang: number): Gugus | null => PULAU.find((q) => didalam(q.p, bujur * 100, lintang * 100))?.g ?? null;

/* ------------------------------------------------- Modul 1: genes and species */
export type TigaId = 'mangga' | 'padi' | 'kucing' | 'palem';
export interface Anggota { id: string; nama: string; pendek: string; beda: string; info: Array<[string, string]> }
export const TIGA: Record<TigaId, { tingkat: 'gen' | 'jenis'; nama: string; gambar: string; sama: string; samaTanda: string; kata: string; isi: [Anggota, Anggota, Anggota] }> = {
  mangga: {
    tingkat: 'gen', nama: 'Mangga', gambar: 'tempat:mangga', samaTanda: 'Biji pipih, daging tebal', sama: 'Ketiganya satu jenis, yaitu mangga (Mangifera indica). Pohon, daun, dan bijinya serupa.', kata: 'Warna, bentuk, dan rasanya berbeda karena gennya berbeda.',
    isi: [
      { id: 'harumanis', nama: 'Mangga Harumanis', pendek: 'Harumanis', beda: 'Hijau tua, lonjong', info: [['Kulit', 'hijau tua, tetap hijau saat matang'], ['Bentuk', 'lonjong'], ['Rasa', 'manis dan harum']] },
      { id: 'manalagi', nama: 'Mangga Manalagi', pendek: 'Manalagi', beda: 'Hijau muda, agak bulat', info: [['Kulit', 'hijau keabu-abuan'], ['Bentuk', 'agak bulat, lebih kecil'], ['Rasa', 'manis, dagingnya padat']] },
      { id: 'gedong', nama: 'Mangga Gedong', pendek: 'Gedong', beda: 'Jingga kemerahan, bulat', info: [['Kulit', 'jingga kemerahan'], ['Bentuk', 'bulat'], ['Rasa', 'manis sedikit asam, sangat harum']] },
    ],
  },
  padi: {
    tingkat: 'gen', nama: 'Padi', gambar: 'sda:padi', samaTanda: 'Bulir di ujung tangkai', sama: 'Ketiganya satu jenis, yaitu padi (Oryza sativa). Daunnya panjang dan bulirnya tumbuh di ujung tangkai.', kata: 'Warna beras dan harumnya berbeda karena gennya berbeda.',
    isi: [
      { id: 'rojolele', nama: 'Padi Rojolele', pendek: 'Rojolele', beda: 'Beras putih susu', info: [['Beras', 'putih susu, bulirnya gemuk'], ['Nasi', 'pulen dan harum'], ['Asal', 'Klaten, Jawa Tengah']] },
      { id: 'pandan', nama: 'Padi Pandan Wangi', pendek: 'Pandan Wangi', beda: 'Harum seperti pandan', info: [['Beras', 'putih bening, agak bulat'], ['Nasi', 'harum seperti daun pandan'], ['Asal', 'Cianjur, Jawa Barat']] },
      { id: 'merah', nama: 'Padi Merah', pendek: 'Padi Merah', beda: 'Beras merah', info: [['Beras', 'merah kecokelatan'], ['Nasi', 'lebih keras, banyak serat'], ['Asal', 'ditanam di banyak daerah']] },
    ],
  },
  kucing: {
    tingkat: 'jenis', nama: 'Keluarga kucing', gambar: 'tempat:kucingbesar', samaTanda: 'Kumis, cakar, gigi taring', sama: 'Semuanya keluarga kucing. Mereka punya kumis, cakar yang bisa disembunyikan, dan gigi taring untuk makan daging.', kata: 'Ukuran, corak bulu, dan tempat hidupnya berbeda karena jenisnya berbeda.',
    isi: [
      { id: 'kucing', nama: 'Kucing', pendek: 'Kucing', beda: 'Kecil, hidup dekat manusia', info: [['Ukuran', 'kecil, sekitar 4 kg'], ['Corak', 'bermacam-macam'], ['Hidup', 'di sekitar rumah']] },
      { id: 'harimau', nama: 'Harimau Sumatra', pendek: 'Harimau', beda: 'Besar, bercorak loreng', info: [['Ukuran', 'besar, bisa lebih dari 100 kg'], ['Corak', 'loreng hitam rapat'], ['Hidup', 'hutan Sumatra']] },
      { id: 'macan', nama: 'Macan Tutul Jawa', pendek: 'Macan Tutul', beda: 'Bercorak tutul, pandai memanjat', info: [['Ukuran', 'sedang, sekitar 50 kg'], ['Corak', 'tutul hitam'], ['Hidup', 'hutan Jawa']] },
    ],
  },
  palem: {
    tingkat: 'jenis', nama: 'Keluarga palem', gambar: 'tempat:palem', samaTanda: 'Batang tidak bercabang', sama: 'Semuanya keluarga palem. Batangnya tidak bercabang dan daunnya menyirip seperti bulu di puncak.', kata: 'Buah, batang, dan kegunaannya berbeda karena jenisnya berbeda.',
    isi: [
      { id: 'kelapa', nama: 'Kelapa', pendek: 'Kelapa', beda: 'Buah besar, batang ramping', info: [['Buah', 'besar, berisi air dan daging buah'], ['Batang', 'tinggi dan ramping'], ['Dipakai', 'santan, minyak, sabut']] },
      { id: 'aren', nama: 'Aren', pendek: 'Aren', beda: 'Batang berselimut ijuk', info: [['Buah', 'kecil bergerombol, jadi kolang-kaling'], ['Batang', 'berselimut ijuk hitam'], ['Dipakai', 'gula aren, sapu ijuk']] },
      { id: 'sawit', nama: 'Kelapa Sawit', pendek: 'Sawit', beda: 'Tandan buah jingga', info: [['Buah', 'kecil, jingga, dalam tandan padat'], ['Batang', 'pendek dan gemuk'], ['Dipakai', 'minyak goreng, sabun']] },
    ],
  },
};
export const TINGKAT = {
  gen: { nama: 'Tingkat Gen', kata: 'Satu jenis yang sama, tetapi sifatnya beragam.' },
  jenis: { nama: 'Tingkat Jenis', kata: 'Jenisnya berbeda, tetapi masih satu keluarga.' },
  ekosistem: { nama: 'Tingkat Ekosistem', kata: 'Lingkungan yang berbeda, dihuni makhluk hidup yang berbeda.' },
};

export type EkoId = 'hutan' | 'bakau' | 'savana' | 'karang';
export const EKO_ID: EkoId[] = ['hutan', 'bakau', 'savana', 'karang'];
export interface Penghuni { id: string; nama: string; hidup: boolean; /** where its tag and the arrows meet, on the plate */ at: [number, number, number] }
export const EKO: Record<EkoId, { nama: string; contoh: string; ciri: string; isi: Penghuni[]; hubungan: Array<{ dari: string; ke: string; kata: string }> }> = {
  hutan: {
    nama: 'Hutan Hujan Tropis', contoh: 'Kalimantan, Sumatra, Papua', ciri: 'Hujannya banyak, pohonnya tinggi dan rapat, udaranya lembap.',
    isi: [{ id: 'pohon', nama: 'Pohon tinggi', hidup: true, at: [-2.1, 4.3, -1.6] }, { id: 'orangutan', nama: 'Orangutan', hidup: true, at: [-0.5, 1.75, 1.5] }, { id: 'enggang', nama: 'Burung enggang', hidup: true, at: [2.45, 3.1, 0.5] }, { id: 'pakis', nama: 'Tumbuhan pakis', hidup: true, at: [2.1, 0.95, 2.1] }, { id: 'sinar', nama: 'Sinar matahari', hidup: false, at: [3.6, 5.5, -1.8] }, { id: 'air', nama: 'Air sungai', hidup: false, at: [0.7, 0.35, 0.1] }, { id: 'tanah', nama: 'Tanah subur', hidup: false, at: [-2.6, 0.35, 1.9] }],
    hubungan: [{ dari: 'pohon', ke: 'orangutan', kata: 'Orangutan makan buah dan membuat sarang di pohon.' }, { dari: 'enggang', ke: 'pohon', kata: 'Burung enggang menyebarkan biji, sehingga pohon baru tumbuh.' }, { dari: 'sinar', ke: 'pohon', kata: 'Pohon memakai sinar matahari untuk membuat makanan.' }],
  },
  bakau: {
    nama: 'Pantai dan Bakau', contoh: 'Demak, Bali, Kalimantan Timur', ciri: 'Tanahnya berlumpur dan tergenang air laut saat pasang.',
    isi: [{ id: 'bakau', nama: 'Pohon bakau', hidup: true, at: [-1.6, 3.6, -1.1] }, { id: 'kepiting', nama: 'Kepiting', hidup: true, at: [-0.7, 0.95, 2.4] }, { id: 'ikan', nama: 'Ikan kecil', hidup: true, at: [2.2, 0.55, 0.7] }, { id: 'kuntul', nama: 'Burung kuntul', hidup: true, at: [1.4, 2.45, -1.3] }, { id: 'air', nama: 'Air laut', hidup: false, at: [3, 0.35, 1.9] }, { id: 'lumpur', nama: 'Lumpur', hidup: false, at: [-2.8, 0.45, 1.6] }, { id: 'sinar', nama: 'Sinar matahari', hidup: false, at: [3.6, 5.2, -1.8] }],
    hubungan: [{ dari: 'bakau', ke: 'ikan', kata: 'Ikan kecil berlindung di sela akar bakau.' }, { dari: 'ikan', ke: 'kuntul', kata: 'Burung kuntul makan ikan kecil.' }, { dari: 'kepiting', ke: 'lumpur', kata: 'Kepiting menggali lumpur, sehingga akar bakau mendapat udara.' }],
  },
  savana: {
    nama: 'Savana', contoh: 'Baluran, Sumba, Pulau Komodo', ciri: 'Padang rumput luas dengan sedikit pohon. Hujannya jarang.',
    isi: [{ id: 'rumput', nama: 'Rumput', hidup: true, at: [0.4, 0.95, 2.6] }, { id: 'rusa', nama: 'Rusa', hidup: true, at: [-1.1, 2.75, 0.9] }, { id: 'komodo', nama: 'Komodo', hidup: true, at: [2, 1.2, 1.1] }, { id: 'lontar', nama: 'Pohon lontar', hidup: true, at: [-2.3, 4.6, -1.5] }, { id: 'sinar', nama: 'Sinar matahari', hidup: false, at: [3.4, 5.3, -1.8] }, { id: 'tanah', nama: 'Tanah kering', hidup: false, at: [-2.7, 0.35, 1.9] }, { id: 'batu', nama: 'Batu', hidup: false, at: [1.5, 1.05, -1.7] }],
    hubungan: [{ dari: 'rumput', ke: 'rusa', kata: 'Rusa makan rumput.' }, { dari: 'rusa', ke: 'komodo', kata: 'Komodo memangsa rusa.' }, { dari: 'sinar', ke: 'rumput', kata: 'Rumput tumbuh dengan bantuan sinar matahari.' }],
  },
  karang: {
    nama: 'Terumbu Karang', contoh: 'Bunaken, Raja Ampat, Wakatobi', ciri: 'Lautnya dangkal, hangat, dan jernih, sehingga sinar matahari sampai ke dasar.',
    isi: [{ id: 'karang', nama: 'Karang', hidup: true, at: [-2, 1.95, -0.9] }, { id: 'badut', nama: 'Ikan badut', hidup: true, at: [0.4, 1.75, 1.6] }, { id: 'anemon', nama: 'Anemon', hidup: true, at: [1.35, 0.95, 2.1] }, { id: 'penyu', nama: 'Penyu', hidup: true, at: [1.5, 3.15, -0.7] }, { id: 'sinar', nama: 'Sinar matahari', hidup: false, at: [3.4, 5.5, -1.8] }, { id: 'air', nama: 'Air laut jernih', hidup: false, at: [-2.6, 3.45, 0.8] }, { id: 'pasir', nama: 'Pasir', hidup: false, at: [-1.7, 0.4, 2.5] }],
    hubungan: [{ dari: 'karang', ke: 'badut', kata: 'Ikan mencari makan dan berlindung di antara karang.' }, { dari: 'anemon', ke: 'badut', kata: 'Anemon melindungi ikan badut. Ikan badut menjaga anemon tetap bersih.' }, { dari: 'sinar', ke: 'karang', kata: 'Karang butuh air jernih yang ditembus sinar matahari.' }],
  },
};

/* ------------------------------------------------- Modul 2 */
export type Status = 'kritis' | 'terancam' | 'rentan' | 'dilindungi' | 'ditanam';
export const STATUS: Record<Status, { nama: string; warna: string }> = {
  kritis: { nama: 'Sangat terancam punah', warna: '#b3261e' },
  terancam: { nama: 'Terancam punah', warna: '#c2410c' },
  rentan: { nama: 'Rentan punah', warna: '#8a6100' },
  dilindungi: { nama: 'Dilindungi', warna: '#1f6f8b' },
  ditanam: { nama: 'Banyak ditanam', warna: '#2f7a3c' },
};
export type HayatiId = 'harimau' | 'orangutan' | 'badak' | 'rafflesia' | 'jati' | 'anggrek' | 'komodo' | 'anoa' | 'babirusa' | 'maleo' | 'cendana' | 'cengkih' | 'cenderawasih' | 'kangurupohon' | 'kasuari' | 'sagu' | 'matoa';
export interface Hayati { nama: string; fauna: boolean; wilayah: Wilayah; at: [number, number]; asal: string; habitat: string; ciri: string; status: Status; jaga: string }
export const HAYATI: Record<HayatiId, Hayati> = {
  harimau: { nama: 'Harimau Sumatra', fauna: true, wilayah: 'barat', at: [102.5, -0.6], asal: 'Sumatra', habitat: 'Hutan hujan Sumatra', ciri: 'Lorengnya rapat, tubuhnya paling kecil di antara harimau.', status: 'kritis', jaga: 'Hutannya dijaga dan perburuan dilarang.' },
  orangutan: { nama: 'Orangutan', fauna: true, wilayah: 'barat', at: [112.4, -1.7], asal: 'Kalimantan dan Sumatra', habitat: 'Pohon tinggi di hutan hujan', ciri: 'Bulunya cokelat kemerahan, lengannya sangat panjang.', status: 'kritis', jaga: 'Hutan dilestarikan dan orangutan yatim dirawat di pusat rehabilitasi.' },
  badak: { nama: 'Badak Jawa', fauna: true, wilayah: 'barat', at: [106.35, -6.75], asal: 'Ujung Kulon, Banten', habitat: 'Hutan pantai Ujung Kulon', ciri: 'Culanya satu, kulitnya berlipat seperti baju zirah.', status: 'kritis', jaga: 'Hidup di Taman Nasional Ujung Kulon yang dijaga ketat.' },
  rafflesia: { nama: 'Rafflesia arnoldii', fauna: false, wilayah: 'barat', at: [103.2, -3.8], asal: 'Bengkulu dan sekitarnya', habitat: 'Lantai hutan hujan Sumatra', ciri: 'Bunga tunggal terbesar di dunia. Baunya busuk untuk memanggil lalat.', status: 'dilindungi', jaga: 'Jangan dipetik atau diinjak. Hutannya harus tetap utuh.' },
  jati: { nama: 'Pohon Jati', fauna: false, wilayah: 'barat', at: [111.5, -7.15], asal: 'Jawa', habitat: 'Hutan yang punya musim kering', ciri: 'Batangnya lurus, daunnya lebar, kayunya sangat kuat.', status: 'ditanam', jaga: 'Ditebang seperlunya, lalu ditanam lagi.' },
  anggrek: { nama: 'Anggrek Hitam', fauna: false, wilayah: 'barat', at: [115.6, 0.4], asal: 'Kalimantan Timur', habitat: 'Menempel di pohon hutan yang lembap', ciri: 'Bunganya hijau dengan bibir bunga berwarna hitam.', status: 'dilindungi', jaga: 'Tidak diambil dari hutan. Bibitnya diperbanyak di kebun.' },
  komodo: { nama: 'Komodo', fauna: true, wilayah: 'tengah', at: [120.3, -8.6], asal: 'Pulau Komodo dan Flores', habitat: 'Savana dan hutan kering', ciri: 'Kadal terbesar di dunia. Lidahnya bercabang untuk mencium bau.', status: 'terancam', jaga: 'Dijaga di Taman Nasional Komodo.' },
  anoa: { nama: 'Anoa', fauna: true, wilayah: 'tengah', at: [122.1, -3.7], asal: 'Sulawesi', habitat: 'Hutan yang sepi', ciri: 'Seperti kerbau kecil, tanduknya lurus ke belakang.', status: 'terancam', jaga: 'Perburuan dilarang dan hutannya dilindungi.' },
  babirusa: { nama: 'Babirusa', fauna: true, wilayah: 'tengah', at: [120.3, -1.5], asal: 'Sulawesi', habitat: 'Hutan dekat sungai', ciri: 'Taring atasnya tumbuh menembus moncong lalu melengkung ke belakang.', status: 'rentan', jaga: 'Tidak diburu dan hutannya dijaga.' },
  maleo: { nama: 'Burung Maleo', fauna: true, wilayah: 'tengah', at: [122.6, 0.65], asal: 'Sulawesi', habitat: 'Hutan dan pantai berpasir hangat', ciri: 'Telurnya besar dan dikubur di pasir hangat sampai menetas.', status: 'terancam', jaga: 'Telurnya tidak diambil. Pantai bertelurnya dijaga.' },
  cendana: { nama: 'Pohon Cendana', fauna: false, wilayah: 'tengah', at: [124.25, -9.75], asal: 'Nusa Tenggara Timur', habitat: 'Tanah kering berbatu', ciri: 'Kayunya sangat harum, dipakai untuk minyak wangi dan ukiran.', status: 'rentan', jaga: 'Ditanam kembali dan tidak ditebang sembarangan.' },
  cengkih: { nama: 'Pohon Cengkih', fauna: false, wilayah: 'tengah', at: [129.2, -3.05], asal: 'Kepulauan Maluku', habitat: 'Lereng pulau yang hangat dan lembap', ciri: 'Kuncup bunganya dikeringkan menjadi rempah yang harum.', status: 'ditanam', jaga: 'Pohon tua dirawat dan bibitnya ditanam lagi.' },
  cenderawasih: { nama: 'Cenderawasih', fauna: true, wilayah: 'timur', at: [138.6, -5.9], asal: 'Papua', habitat: 'Tajuk pohon hutan Papua', ciri: 'Burung jantan punya bulu hias panjang dan menari untuk menarik betina.', status: 'dilindungi', jaga: 'Tidak ditangkap. Bulunya tidak dijadikan hiasan.' },
  kangurupohon: { nama: 'Kanguru Pohon', fauna: true, wilayah: 'timur', at: [136.6, -3.75], asal: 'Papua', habitat: 'Hutan pegunungan', ciri: 'Hewan berkantung yang pandai memanjat pohon.', status: 'terancam', jaga: 'Perburuan dibatasi dan hutannya dijaga.' },
  kasuari: { nama: 'Kasuari', fauna: true, wilayah: 'timur', at: [139.9, -7.35], asal: 'Papua bagian selatan', habitat: 'Hutan dataran rendah', ciri: 'Burung besar yang tidak bisa terbang. Kepalanya bertanduk keras.', status: 'dilindungi', jaga: 'Tidak diburu, karena ia menyebarkan biji pohon hutan.' },
  sagu: { nama: 'Pohon Sagu', fauna: false, wilayah: 'timur', at: [139.7, -3.0], asal: 'Papua dan Maluku', habitat: 'Tanah rawa', ciri: 'Batangnya berisi tepung untuk membuat papeda.', status: 'ditanam', jaga: 'Rawa sagu dijaga dan tunasnya dibiarkan tumbuh.' },
  matoa: { nama: 'Matoa', fauna: false, wilayah: 'timur', at: [133.1, -1.25], asal: 'Papua', habitat: 'Hutan dataran rendah', ciri: 'Buahnya manis seperti campuran rambutan dan kelengkeng.', status: 'ditanam', jaga: 'Bijinya ditanam lagi di kebun dan halaman.' },
};
export const HAYATI_ID = Object.keys(HAYATI) as HayatiId[];
export const hayatiDi = (w: Wilayah) => HAYATI_ID.filter((i) => HAYATI[i].wilayah === w);

/* ------------------------------------------------- Modul 3 */
export type SdaId = 'padi' | 'kopi' | 'sawit' | 'ikan' | 'kayu' | 'batubara' | 'minyak' | 'gas' | 'emas' | 'timah' | 'nikel' | 'air' | 'matahari' | 'tanah' | 'udara';
export interface Sda { nama: string; pulih: boolean; hayati: boolean; guna: string; kataPulih: string; kataAsal: string; /** the best known place on the map */ di?: { at: [number, number]; nama: string } }
const TAMBANG = 'Terbentuk jutaan tahun di dalam bumi. Kalau dipakai terus, akan habis.';
const BENDA = 'Bukan makhluk hidup. Tidak bernapas dan tidak berkembang biak.';
export const SDA: Record<SdaId, Sda> = {
  padi: { nama: 'Padi', pulih: true, hayati: true, guna: 'Bahan makanan pokok', kataPulih: 'Setelah dipanen, padi bisa ditanam lagi.', kataAsal: 'Padi makhluk hidup. Ia tumbuh dari benih dan berkembang biak.', di: { at: [107.9, -6.75], nama: 'Jawa' } },
  kopi: { nama: 'Kopi', pulih: true, hayati: true, guna: 'Minuman dan barang ekspor', kataPulih: 'Pohon kopi berbuah lagi setiap tahun.', kataAsal: 'Kopi makhluk hidup, yaitu tumbuhan.', di: { at: [97, 4.5], nama: 'Dataran tinggi Gayo, Aceh' } },
  sawit: { nama: 'Kelapa Sawit', pulih: true, hayati: true, guna: 'Minyak goreng dan sabun', kataPulih: 'Pohon sawit berbuah lagi dan bisa ditanam ulang.', kataAsal: 'Kelapa sawit makhluk hidup, yaitu tumbuhan.', di: { at: [102, 0.3], nama: 'Riau' } },
  ikan: { nama: 'Ikan Laut', pulih: true, hayati: true, guna: 'Lauk yang kaya protein', kataPulih: 'Ikan bertelur dan bertambah lagi, asal tidak ditangkap berlebihan.', kataAsal: 'Ikan makhluk hidup. Ia bernapas dan bertelur.', di: { at: [130.2, -5.4], nama: 'Laut Banda, Maluku' } },
  kayu: { nama: 'Kayu Hutan', pulih: true, hayati: true, guna: 'Rumah, meja, dan kertas', kataPulih: 'Pohon bisa ditanam lagi, tetapi perlu puluhan tahun untuk besar.', kataAsal: 'Kayu berasal dari pohon, yaitu makhluk hidup.', di: { at: [112.8, -1.4], nama: 'Kalimantan Tengah' } },
  batubara: { nama: 'Batu Bara', pulih: false, hayati: false, guna: 'Bahan bakar pembangkit listrik', kataPulih: TAMBANG, kataAsal: 'Batu bara adalah bahan tambang. Sekarang bukan makhluk hidup lagi.', di: { at: [116.4, 0.2], nama: 'Kalimantan Timur' } },
  minyak: { nama: 'Minyak Bumi', pulih: false, hayati: false, guna: 'Bensin, solar, dan aspal', kataPulih: TAMBANG, kataAsal: 'Minyak bumi adalah bahan tambang, bukan makhluk hidup.', di: { at: [111.6, -7.15], nama: 'Blora dan Bojonegoro, Jawa' } },
  gas: { nama: 'Gas Alam', pulih: false, hayati: false, guna: 'Bahan bakar kompor dan pabrik', kataPulih: TAMBANG, kataAsal: 'Gas alam adalah bahan tambang, bukan makhluk hidup.', di: { at: [133.2, -1.5], nama: 'Teluk Bintuni, Papua Barat' } },
  emas: { nama: 'Emas', pulih: false, hayati: false, guna: 'Perhiasan dan alat elektronik', kataPulih: TAMBANG, kataAsal: BENDA, di: { at: [137.2, -4.15], nama: 'Mimika, Papua' } },
  timah: { nama: 'Timah', pulih: false, hayati: false, guna: 'Pelapis kaleng dan solder', kataPulih: TAMBANG, kataAsal: BENDA, di: { at: [106.1, -2.25], nama: 'Pulau Bangka' } },
  nikel: { nama: 'Nikel', pulih: false, hayati: false, guna: 'Baja tahan karat dan baterai', kataPulih: TAMBANG, kataAsal: BENDA, di: { at: [122, -3.5], nama: 'Sulawesi Tenggara' } },
  air: { nama: 'Air', pulih: true, hayati: false, guna: 'Minum, mandi, irigasi, dan listrik', kataPulih: 'Air kembali lagi lewat hujan. Kita tetap harus hemat dan menjaganya bersih.', kataAsal: 'Air bukan makhluk hidup, tetapi semua makhluk hidup membutuhkannya.', di: { at: [98.9, 2.6], nama: 'Danau Toba, Sumatra Utara' } },
  matahari: { nama: 'Sinar Matahari', pulih: true, hayati: false, guna: 'Panas, cahaya, dan listrik surya', kataPulih: 'Matahari bersinar setiap hari dan tidak habis dipakai.', kataAsal: 'Matahari bukan makhluk hidup.', di: { at: [120.05, -9.7], nama: 'Pulau Sumba, NTT' } },
  tanah: { nama: 'Tanah', pulih: true, hayati: false, guna: 'Tempat tumbuh tanaman', kataPulih: 'Tanah bisa subur lagi kalau dirawat dan diberi pupuk.', kataAsal: 'Tanah bukan makhluk hidup, walaupun ada cacing yang hidup di dalamnya.' },
  udara: { nama: 'Udara', pulih: true, hayati: false, guna: 'Bernapas dan memutar kincir angin', kataPulih: 'Udara selalu ada dan terus bergerak, asal tidak dicemari.', kataAsal: BENDA },
};
export const SDA_ID = Object.keys(SDA) as SdaId[];
export const SDA_PETA = SDA_ID.filter((i) => SDA[i].di);
/** The twelve things on the sorting table. */
export const PILAH_ID: SdaId[] = ['padi', 'batubara', 'air', 'ikan', 'minyak', 'matahari', 'kayu', 'emas', 'udara', 'gas', 'tanah', 'timah'];
export type Aturan = 'pulih' | 'asal';
export type Laci = 'ya' | 'tidak';
export const ATURAN: Record<Aturan, { nama: string; tanya: string; petunjuk: string; laci: Record<Laci, { nama: string; pendek: string }> }> = {
  pulih: { nama: 'Pemulihan', tanya: 'Bisa pulih atau habis?', petunjuk: 'Lihat lagi: setelah dipakai, apakah jumlahnya kembali?', laci: { ya: { nama: 'Dapat diperbarui', pendek: 'Dapat diperbarui' }, tidak: { nama: 'Tidak dapat diperbarui', pendek: 'Tidak dapat' } } },
  asal: { nama: 'Asal', tanya: 'Makhluk hidup atau bukan?', petunjuk: 'Lihat lagi: apakah ia tumbuh dan bertambah banyak sendiri?', laci: { ya: { nama: 'Hayati', pendek: 'Hayati' }, tidak: { nama: 'Non-hayati', pendek: 'Non-hayati' } } },
};
export const laciSda = (a: Aturan, id: SdaId): Laci => (SDA[id][a === 'pulih' ? 'pulih' : 'hayati'] ? 'ya' : 'tidak');
export const kataUji = (a: Aturan, id: SdaId) => (a === 'pulih' ? SDA[id].kataPulih : SDA[id].kataAsal);
/** How many of the five pieces are on the test plate, t seconds after the start. */
export const LAMA_UJI = 4.4;
export function sisa(a: Aturan, id: SdaId, t: number): number {
  const jalan = (dari: number, ke: number, t0: number, t1: number) => dari + (ke - dari) * Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  if (a === 'asal') return SDA[id].hayati ? jalan(1, 5, 0.8, 3.8) : 3;
  if (id === 'matahari') return 5;
  return t < 2 ? jalan(5, 1, 0.6, 1.8) : SDA[id].pulih ? jalan(1, 5, 2.3, 4) : 1;
}

/* ------------------------------------------------- Modul 4 */
export type UsahaId = 'pertanian' | 'perkebunan' | 'peternakan' | 'perikanan' | 'pertambangan' | 'perindustrian' | 'perdagangan' | 'jasa';
export const USAHA: Record<UsahaId, { nama: string; arti: string }> = {
  pertanian: { nama: 'Pertanian', arti: 'Menanam tanaman pangan, seperti padi, jagung, dan sayur.' },
  perkebunan: { nama: 'Perkebunan', arti: 'Menanam tanaman tahunan di lahan luas, seperti teh, kopi, dan sawit.' },
  peternakan: { nama: 'Peternakan', arti: 'Memelihara hewan untuk diambil daging, telur, atau susunya.' },
  perikanan: { nama: 'Perikanan', arti: 'Menangkap atau membudidayakan ikan dan hasil laut.' },
  pertambangan: { nama: 'Pertambangan', arti: 'Menggali bahan dari dalam bumi, seperti batu dan emas.' },
  perindustrian: { nama: 'Perindustrian', arti: 'Mengolah bahan mentah menjadi barang jadi.' },
  perdagangan: { nama: 'Perdagangan', arti: 'Menjual dan membeli barang.' },
  jasa: { nama: 'Jasa', arti: 'Melayani orang lain dengan keahlian, bukan menjual barang.' },
};
export const USAHA_ID = Object.keys(USAHA) as UsahaId[];
export type BentangId = 'pantai' | 'rendah' | 'tinggi' | 'kota';
export const BENTANG_ID: BentangId[] = ['pantai', 'rendah', 'tinggi', 'kota'];
export interface Tempat { id: string; usaha: UsahaId; gambar: string; nama: string; siapa: string; kata: string }
export const BENTANG: Record<BentangId, { nama: string; ciri: string; isi: [Tempat, Tempat, Tempat, Tempat] }> = {
  pantai: {
    nama: 'Pantai dan Laut', ciri: 'Dekat laut, udaranya panas, dan banyak ikan.',
    isi: [
      { id: 'nelayan', usaha: 'perikanan', gambar: 'usaha:perikanan', nama: 'Menangkap ikan', siapa: 'Nelayan', kata: 'Laut yang luas menyediakan banyak ikan.' },
      { id: 'asin', usaha: 'perindustrian', gambar: 'sda:ikan', nama: 'Mengolah ikan asin', siapa: 'Pengolah ikan', kata: 'Ikan digarami lalu dijemur di bawah matahari pantai supaya awet.' },
      { id: 'lapak', usaha: 'perdagangan', gambar: 'tempat:ikanlaut', nama: 'Pasar ikan', siapa: 'Penjual ikan', kata: 'Ikan segar langsung dijual di dekat tempat perahu berlabuh.' },
      { id: 'wisata', usaha: 'jasa', gambar: 'usaha:wisata', nama: 'Wisata perahu', siapa: 'Pemandu wisata', kata: 'Pantai yang indah menarik wisatawan.' },
    ],
  },
  rendah: {
    nama: 'Dataran Rendah', ciri: 'Tanahnya datar dan subur, airnya mudah didapat.',
    isi: [
      { id: 'sawah', usaha: 'pertanian', gambar: 'usaha:pertanian', nama: 'Menanam padi', siapa: 'Petani', kata: 'Sawah butuh tanah datar yang mudah diairi.' },
      { id: 'ayam', usaha: 'peternakan', gambar: 'sda:ayam', nama: 'Beternak ayam', siapa: 'Peternak', kata: 'Pakan ayam, seperti jagung dan dedak, mudah didapat dari sawah.' },
      { id: 'giling', usaha: 'perindustrian', gambar: 'usaha:pabrik', nama: 'Penggilingan padi', siapa: 'Pekerja penggilingan', kata: 'Padi diolah menjadi beras di dekat sawah.' },
      { id: 'pasar', usaha: 'perdagangan', gambar: 'usaha:pasar', nama: 'Pasar tradisional', siapa: 'Pedagang', kata: 'Jalannya datar, jadi mudah membawa hasil panen ke pasar.' },
    ],
  },
  tinggi: {
    nama: 'Dataran Tinggi', ciri: 'Udaranya sejuk, tanahnya miring, dan banyak hujan.',
    isi: [
      { id: 'teh', usaha: 'perkebunan', gambar: 'usaha:perkebunan', nama: 'Kebun teh', siapa: 'Pemetik teh', kata: 'Teh tumbuh baik di lereng yang sejuk.' },
      { id: 'sapi', usaha: 'peternakan', gambar: 'usaha:peternakan', nama: 'Beternak sapi perah', siapa: 'Peternak', kata: 'Sapi perah betah di udara sejuk dan rumputnya banyak.' },
      { id: 'tambang', usaha: 'pertambangan', gambar: 'usaha:pertambangan', nama: 'Menambang batu', siapa: 'Penambang', kata: 'Gunung menyimpan batu dan logam. Bekas tambang harus ditanami lagi.' },
      { id: 'pemandu', usaha: 'jasa', gambar: 'tempat:tinggi', nama: 'Wisata gunung', siapa: 'Pemandu gunung', kata: 'Pemandangan gunung mengundang orang untuk berkemah.' },
    ],
  },
  kota: {
    nama: 'Perkotaan', ciri: 'Penduduknya padat, banyak jalan dan bangunan.',
    isi: [
      { id: 'toko', usaha: 'perdagangan', gambar: 'usaha:perdagangan', nama: 'Toko', siapa: 'Pedagang', kata: 'Banyak penduduk berarti banyak pembeli.' },
      { id: 'sekolah', usaha: 'jasa', gambar: 'usaha:guru', nama: 'Sekolah', siapa: 'Guru', kata: 'Guru memberi jasa dengan mengajar.' },
      { id: 'sakit', usaha: 'jasa', gambar: 'usaha:jasa', nama: 'Klinik', siapa: 'Dokter', kata: 'Dokter memberi jasa dengan mengobati orang sakit.' },
      { id: 'pabrik', usaha: 'perindustrian', gambar: 'usaha:perindustrian', nama: 'Pabrik pakaian', siapa: 'Pekerja pabrik', kata: 'Kain diolah menjadi baju. Pekerjanya banyak dan jalannya mudah.' },
    ],
  },
};

export type KomoditasId = 'beras' | 'ikan' | 'teh' | 'batik';
export const KOMODITAS_ID: KomoditasId[] = ['beras', 'ikan', 'teh', 'batik'];
export type Tahap = 'produksi' | 'distribusi' | 'konsumsi';
export const TAHAP_ID: Tahap[] = ['produksi', 'distribusi', 'konsumsi'];
export const TAHAP: Record<Tahap, { nama: string; arti: string; warna: string; tinta: string }> = {
  produksi: { nama: 'Produksi', arti: 'menghasilkan barang', warna: '#4f9a52', tinta: '#2f7a3c' },
  distribusi: { nama: 'Distribusi', arti: 'menyalurkan barang', warna: '#d98324', tinta: '#9a5b0c' },
  konsumsi: { nama: 'Konsumsi', arti: 'memakai barang', warna: '#3f78c2', tinta: '#26477d' },
};
export const KOMODITAS: Record<KomoditasId, { nama: string; gambar: string; tahap: Record<Tahap, { siapa: string; kata: string }> }> = {
  beras: { nama: 'Beras', gambar: 'tempat:beras', tahap: { produksi: { siapa: 'Petani', kata: 'Petani memanen padi di sawah, lalu padinya digiling menjadi beras.' }, distribusi: { siapa: 'Truk', kata: 'Truk mengantar karung beras ke pasar dan toko.' }, konsumsi: { siapa: 'Keluarga', kata: 'Keluarga membeli beras, memasaknya, lalu makan nasi.' } } },
  ikan: { nama: 'Ikan Laut', gambar: 'tempat:ikanlaut', tahap: { produksi: { siapa: 'Nelayan', kata: 'Nelayan menangkap ikan di laut.' }, distribusi: { siapa: 'Truk es', kata: 'Truk berisi es mengantar ikan ke pasar supaya tetap segar.' }, konsumsi: { siapa: 'Keluarga', kata: 'Keluarga membeli ikan, memasaknya, lalu makan bersama.' } } },
  teh: { nama: 'Teh Pegunungan', gambar: 'tempat:teh', tahap: { produksi: { siapa: 'Pemetik teh', kata: 'Pemetik teh memetik pucuk daun, lalu pabrik mengeringkannya.' }, distribusi: { siapa: 'Kapal', kata: 'Kapal membawa peti teh ke pulau lain.' }, konsumsi: { siapa: 'Keluarga', kata: 'Keluarga menyeduh teh dan meminumnya hangat-hangat.' } } },
  batik: { nama: 'Baju Batik', gambar: 'tempat:batik', tahap: { produksi: { siapa: 'Pembatik', kata: 'Pembatik melukis kain dengan malam, lalu kainnya dijahit menjadi baju.' }, distribusi: { siapa: 'Mobil antar', kata: 'Mobil antar membawa baju batik ke toko.' }, konsumsi: { siapa: 'Keluarga', kata: 'Keluarga membeli batik dan memakainya ke acara.' } } },
};
/** The order in which the three pieces lie in front: never already right. */
export const ACAK: Record<KomoditasId, Tahap[]> = { beras: ['konsumsi', 'produksi', 'distribusi'], ikan: ['distribusi', 'konsumsi', 'produksi'], teh: ['konsumsi', 'produksi', 'distribusi'], batik: ['distribusi', 'konsumsi', 'produksi'] };
