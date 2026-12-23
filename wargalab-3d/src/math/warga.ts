/* ============================================================================
 * What WargaLab teaches (IPAS Kelas IV, Bab 6): who does what at home, at school
 * and in the neighbourhood, what rules bring about, and who meets whom.
 * ========================================================================== */

export type LingkunganId = 'rumah' | 'sekolah' | 'masyarakat';
export const SEMUA_LINGKUNGAN: LingkunganId[] = ['rumah', 'sekolah', 'masyarakat'];
export const LINGKUNGAN: Record<LingkunganId, { nama: string; di: string; peran: string }> = {
  rumah: { nama: 'Rumah', di: 'di rumah', peran: 'Anggota Keluarga' },
  sekolah: { nama: 'Sekolah', di: 'di sekolah', peran: 'Warga Sekolah' },
  masyarakat: { nama: 'Masyarakat', di: 'di masyarakat', peran: 'Warga Masyarakat' },
};
export const sesudah = (l: LingkunganId) => SEMUA_LINGKUNGAN[(SEMUA_LINGKUNGAN.indexOf(l) + 1) % 3];
/** The child of class IV in the scenes. */
export type AkuId = 'raka' | 'nisa';
export const AKU: Record<AkuId, string> = { raka: 'Raka', nisa: 'Nisa' };

/* ------------------------------------------------- 1. roles and duties */
export type TokohId = 'ayah' | 'ibu' | 'kakak' | 'adik' | 'aku-rumah' | 'kepsek' | 'guru' | 'kebersihan' | 'pustakawan' | 'aku-sekolah' | 'rt' | 'warga' | 'ronda' | 'pedagang' | 'dokter' | 'aku-masyarakat';
export interface Peran { nama: string; di: LingkunganId; kedudukan: string; tugas: string[]; /** what the figure is doing now */ sedang: string }
export const PERAN: Record<TokohId, Peran> = {
  ayah: { nama: 'Ayah', di: 'rumah', kedudukan: 'Orang tua dan kepala keluarga', tugas: ['Melindungi dan membimbing keluarga', 'Memenuhi kebutuhan keluarga', 'Mengurus rumah bersama Ibu'], sedang: 'Ayah menyiapkan makanan untuk keluarga.' },
  ibu: { nama: 'Ibu', di: 'rumah', kedudukan: 'Orang tua dan pengasuh keluarga', tugas: ['Merawat dan mendidik anak', 'Mengatur kebutuhan keluarga', 'Mengurus rumah bersama Ayah'], sedang: 'Ibu membacakan buku untuk Adik.' },
  kakak: { nama: 'Kakak', di: 'rumah', kedudukan: 'Anak yang lebih tua', tugas: ['Membantu Ayah dan Ibu', 'Menjaga dan membimbing adik', 'Merapikan kamar sendiri'], sedang: 'Kakak mengelap meja sampai bersih.' },
  adik: { nama: 'Adik', di: 'rumah', kedudukan: 'Anak yang lebih muda', tugas: ['Menghormati orang tua dan kakak', 'Merapikan mainan setelah bermain', 'Belajar mandiri'], sedang: 'Adik mendengarkan Ibu dengan tenang.' },
  'aku-rumah': { nama: 'Aku', di: 'rumah', kedudukan: 'Anggota Keluarga', tugas: ['Membantu Ayah dan Ibu', 'Merapikan kamar sendiri', 'Menghormati orang tua dan menyayangi saudara'], sedang: 'Aku menyapu lantai rumah.' },
  kepsek: { nama: 'Kepala Sekolah', di: 'sekolah', kedudukan: 'Pemimpin sekolah', tugas: ['Memimpin dan mengatur sekolah', 'Membimbing guru dan petugas sekolah', 'Menjaga sekolah tetap aman dan nyaman'], sedang: 'Kepala Sekolah menyapa warga sekolah.' },
  guru: { nama: 'Guru', di: 'sekolah', kedudukan: 'Pendidik', tugas: ['Mengajar dan membimbing siswa', 'Menilai hasil belajar siswa', 'Memberi contoh sikap yang baik'], sedang: 'Guru menjelaskan pelajaran di papan tulis.' },
  'aku-sekolah': { nama: 'Aku', di: 'sekolah', kedudukan: 'Warga Sekolah (Peserta Didik)', tugas: ['Belajar dengan sungguh-sungguh', 'Melaksanakan piket kelas', 'Menghormati guru dan teman'], sedang: 'Aku belajar dan mencatat di kelas.' },
  kebersihan: { nama: 'Petugas Kebersihan', di: 'sekolah', kedudukan: 'Penjaga kebersihan sekolah', tugas: ['Membersihkan halaman dan ruangan', 'Merawat fasilitas sekolah', 'Mengingatkan warga sekolah menjaga kebersihan'], sedang: 'Petugas Kebersihan mengepel lantai sekolah.' },
  pustakawan: { nama: 'Pustakawan', di: 'sekolah', kedudukan: 'Pengelola perpustakaan', tugas: ['Merapikan dan merawat buku', 'Melayani peminjaman buku', 'Membantu siswa mencari buku'], sedang: 'Pustakawan merapikan buku perpustakaan.' },
  rt: { nama: 'Ketua RT', di: 'masyarakat', kedudukan: 'Pemimpin warga di RT', tugas: ['Melayani keperluan warga', 'Memimpin musyawarah warga', 'Mengajak warga kerja bakti'], sedang: 'Ketua RT menyapa dan mendata warga.' },
  warga: { nama: 'Warga', di: 'masyarakat', kedudukan: 'Penduduk lingkungan RT', tugas: ['Menjaga kebersihan dan kerukunan', 'Mengikuti kerja bakti', 'Menaati aturan bersama'], sedang: 'Warga menyapu jalan di depan rumah.' },
  ronda: { nama: 'Petugas Keamanan', di: 'masyarakat', kedudukan: 'Penjaga keamanan lingkungan', tugas: ['Berkeliling menjaga keamanan', 'Menerima laporan warga', 'Membunyikan kentongan saat ada bahaya'], sedang: 'Petugas Keamanan berjaga di pos ronda.' },
  pedagang: { nama: 'Pedagang', di: 'masyarakat', kedudukan: 'Penyedia kebutuhan warga', tugas: ['Menjual barang yang baik', 'Menimbang dengan jujur', 'Melayani pembeli dengan ramah'], sedang: 'Pedagang menawarkan buah dan sayur.' },
  dokter: { nama: 'Dokter', di: 'masyarakat', kedudukan: 'Tenaga kesehatan', tugas: ['Memeriksa dan mengobati warga', 'Memberi saran hidup sehat', 'Melayani semua warga dengan adil'], sedang: 'Dokter siap memeriksa kesehatan warga.' },
  'aku-masyarakat': { nama: 'Aku', di: 'masyarakat', kedudukan: 'Warga Masyarakat', tugas: ['Menjaga kebersihan lingkungan', 'Menyapa dan menghormati tetangga', 'Mengikuti kegiatan warga sesuai umur'], sedang: 'Aku membuang sampah pada tempatnya.' },
};
export const SEMUA_TOKOH = Object.keys(PERAN) as TokohId[];
export const tokohDi = (l: LingkunganId) => SEMUA_TOKOH.filter((t) => PERAN[t].di === l);
export const akuDi = (l: LingkunganId) => `aku-${l}` as TokohId;
export const kalimatSorot = (l: LingkunganId) => `${LINGKUNGAN[l].di[0].toUpperCase()}${LINGKUNGAN[l].di.slice(1)}, aku adalah ${LINGKUNGAN[l].peran}.`;
export const SATU_ANAK = 'Satu orang bisa punya beberapa peran, sesuai tempatnya.';

/* ------------------------------------------------- 2. rules: cause and effect */
export type AturanId = 'mainan' | 'jadwal' | 'hormat' | 'piket' | 'waktu' | 'antre' | 'sampah' | 'lalin' | 'bakti' | 'sapa';
export interface Akibat { sebab: string; akibat: string; pendek: string }
export interface Aturan { nama: string; di: LingkunganId; tertulis: boolean; /** where it is written, or how it came about */ asal: string; taat: Akibat; abai: Akibat }
export const ATURAN: Record<AturanId, Aturan> = {
  mainan: { nama: 'Merapikan mainan', di: 'rumah', tertulis: false, asal: 'Kesepakatan keluarga', taat: { sebab: 'Mainan dimasukkan ke kotak setelah bermain.', akibat: 'Rumah rapi dan nyaman. Mainan mudah ditemukan.', pendek: 'Rapi dan nyaman' }, abai: { sebab: 'Mainan dibiarkan berserakan di lantai.', akibat: 'Rumah berantakan. Mainan hilang dan orang bisa tersandung.', pendek: 'Berantakan, mainan hilang' } },
  jadwal: { nama: 'Menaati jadwal belajar', di: 'rumah', tertulis: true, asal: 'Jadwal belajar di dinding', taat: { sebab: 'Kakak belajar sesuai jadwal yang ditempel di dinding.', akibat: 'Tugas selesai dan masih ada waktu bermain.', pendek: 'Tugas selesai' }, abai: { sebab: 'Kakak terus bermain gawai saat waktunya belajar.', akibat: 'Tugas menumpuk dan sulit diselesaikan.', pendek: 'Tugas menumpuk' } },
  hormat: { nama: 'Menghormati yang lebih tua', di: 'rumah', tertulis: false, asal: 'Kebiasaan baik di keluarga', taat: { sebab: 'Aku menolong Kakek membawa barang.', akibat: 'Kakek terbantu dan keluarga makin akrab.', pendek: 'Kakek terbantu' }, abai: { sebab: 'Aku tidak peduli saat Kakek kesulitan.', akibat: 'Kakek kelelahan dan merasa sedih.', pendek: 'Kakek kelelahan' } },
  piket: { nama: 'Melaksanakan piket kelas', di: 'sekolah', tertulis: true, asal: 'Daftar piket kelas', taat: { sebab: 'Regu piket menyapu dan membuang sampah.', akibat: 'Kelas bersih dan nyaman untuk belajar.', pendek: 'Kelas bersih' }, abai: { sebab: 'Regu piket tidak melaksanakan tugasnya.', akibat: 'Kelas kotor dan belajar menjadi tidak nyaman.', pendek: 'Kelas kotor' } },
  waktu: { nama: 'Datang tepat waktu', di: 'sekolah', tertulis: true, asal: 'Tata tertib sekolah', taat: { sebab: 'Siswa sudah duduk saat pelajaran dimulai.', akibat: 'Belajar menjadi tenang dan tertib.', pendek: 'Belajar tenang' }, abai: { sebab: 'Siswa datang terlambat dan berlari ke kelas.', akibat: 'Pelajaran terganggu dan ia tertinggal penjelasan.', pendek: 'Pelajaran terganggu' } },
  antre: { nama: 'Antre di kantin', di: 'sekolah', tertulis: false, asal: 'Kebiasaan baik di sekolah', taat: { sebab: 'Siswa berbaris dan menunggu giliran.', akibat: 'Semua dilayani dengan cepat dan adil.', pendek: 'Tertib dan adil' }, abai: { sebab: 'Siswa berebut maju ke depan.', akibat: 'Antrean kacau dan makanan bisa tumpah.', pendek: 'Antrean kacau' } },
  sampah: { nama: 'Membuang sampah pada tempatnya', di: 'masyarakat', tertulis: true, asal: 'Papan peraturan warga', taat: { sebab: 'Warga membuang sampah ke tong sampah.', akibat: 'Selokan bersih dan air mengalir lancar.', pendek: 'Air mengalir lancar' }, abai: { sebab: 'Warga membuang sampah ke selokan.', akibat: 'Selokan tersumbat dan jalan kebanjiran.', pendek: 'Selokan tersumbat, banjir' } },
  lalin: { nama: 'Tertib lalu lintas', di: 'masyarakat', tertulis: true, asal: 'Rambu dan undang-undang lalu lintas', taat: { sebab: 'Mobil berhenti saat lampu merah, orang menyeberang di zebra cross.', akibat: 'Semua pengguna jalan selamat.', pendek: 'Semua selamat' }, abai: { sebab: 'Orang menyeberang sembarangan di jalan.', akibat: 'Mobil mengerem mendadak dan orang bisa celaka.', pendek: 'Bisa celaka' } },
  bakti: { nama: 'Mengikuti kerja bakti', di: 'masyarakat', tertulis: false, asal: 'Kesepakatan dan kebiasaan warga', taat: { sebab: 'Warga membersihkan taman bersama-sama.', akibat: 'Pekerjaan cepat selesai dan warga makin rukun.', pendek: 'Bersih dan rukun' }, abai: { sebab: 'Hanya satu orang yang bekerja, yang lain tidak peduli.', akibat: 'Taman tetap kotor dan warga menjadi renggang.', pendek: 'Kotor dan renggang' } },
  sapa: { nama: 'Menyapa tetangga', di: 'masyarakat', tertulis: false, asal: 'Kebiasaan baik di masyarakat', taat: { sebab: 'Aku menyapa tetangga dengan senyum.', akibat: 'Tetangga saling mengenal dan mau saling menolong.', pendek: 'Saling mengenal' }, abai: { sebab: 'Aku lewat tanpa menoleh saat disapa.', akibat: 'Tetangga merasa tidak dihargai dan menjadi asing.', pendek: 'Menjadi asing' } },
};
export const SEMUA_ATURAN = Object.keys(ATURAN) as AturanId[];
export const aturanDi = (l: LingkunganId) => SEMUA_ATURAN.filter((a) => ATURAN[a].di === l);
export const jenisAturan = (a: AturanId) => (ATURAN[a].tertulis ? 'Peraturan Tertulis' : 'Peraturan Tidak Tertulis');
export const RINGKAS: Record<LingkunganId, { taat: string; abai: string }> = {
  rumah: { taat: 'Saat aturan ditaati, rumah terasa rapi, tenang, dan akrab.', abai: 'Saat aturan diabaikan, rumah berantakan dan ada yang sedih.' },
  sekolah: { taat: 'Kelas bersih, antrean tertib, dan semua warga sekolah merasa nyaman.', abai: 'Saat aturan diabaikan, kelas kotor dan antrean kacau.' },
  masyarakat: { taat: 'Saat aturan ditaati, lingkungan bersih, aman, dan rukun.', abai: 'Saat aturan diabaikan, jalan kebanjiran dan warga menjadi renggang.' },
};

/* ------------------------------------------------- 3. social interaction */
export type JenisId = 'ii' | 'ik' | 'kk';
export const JENIS: Record<JenisId, { nama: string; pendek: string; arti: string; warna: [string, string] }> = {
  ii: { nama: 'Individu – Individu', pendek: '1 ↔ 1', arti: 'Satu orang berhubungan dengan satu orang lain.', warna: ['#2f78c4', '#2f78c4'] },
  ik: { nama: 'Individu – Kelompok', pendek: '1 ↔ Kelompok', arti: 'Satu orang berhubungan dengan sekelompok orang.', warna: ['#2f78c4', '#e07a1f'] },
  kk: { nama: 'Kelompok – Kelompok', pendek: 'Kelompok ↔ Kelompok', arti: 'Satu kelompok berhubungan dengan kelompok lain.', warna: ['#e07a1f', '#e07a1f'] },
};
export const SEMUA_JENIS: JenisId[] = ['ii', 'ik', 'kk'];
export type InteraksiId = `${LingkunganId}-${JenisId}`;
export interface Interaksi { nama: string; pihak: [string, string]; rukun: string; bentuk: string; dampak: string; selisih: string; dampakSelisih: string; /** how they make peace */ solusi: string[] }
export const INTERAKSI: Record<InteraksiId, Interaksi> = {
  'rumah-ii': { nama: 'Berbincang dengan Ibu', pihak: ['Aku', 'Ibu'], rukun: 'Aku bercerita kepada Ibu, lalu Ibu menanggapi.', bentuk: 'Komunikasi yang akrab', dampak: 'Kami saling memahami.', selisih: 'Aku membantah dan tidak mau mendengar Ibu.', dampakSelisih: 'Ibu sedih dan masalahnya tidak selesai.', solusi: ['Tenangkan diri dulu', 'Dengarkan sampai selesai', 'Minta maaf dan bicara baik-baik'] },
  'rumah-ik': { nama: 'Musyawarah keluarga', pihak: ['Ayah', 'Keluarga'], rukun: 'Ayah mengajak keluarga membahas rencana liburan.', bentuk: 'Musyawarah', dampak: 'Keputusan diterima semua anggota keluarga.', selisih: 'Semua memaksakan keinginannya sendiri.', dampakSelisih: 'Tidak ada keputusan dan semua kesal.', solusi: ['Bicara bergantian', 'Hargai setiap pendapat', 'Pilih jalan tengah bersama'] },
  'rumah-kk': { nama: 'Bersilaturahmi', pihak: ['Keluarga Raka', 'Keluarga Budi'], rukun: 'Dua keluarga saling berkunjung dan berbagi kue.', bentuk: 'Silaturahmi', dampak: 'Dua keluarga makin akrab.', selisih: 'Dua keluarga bertengkar karena suara yang bising.', dampakSelisih: 'Dua keluarga tidak saling menyapa.', solusi: ['Sampaikan keberatan dengan sopan', 'Cari jam yang disepakati', 'Saling memaafkan'] },
  'sekolah-ii': { nama: 'Meminjam buku', pihak: ['Aku', 'Teman'], rukun: 'Aku meminjam buku, lalu temanku memberikannya.', bentuk: 'Tolong-menolong', dampak: 'Kami bisa belajar dan makin akrab.', selisih: 'Kami berebut buku yang sama.', dampakSelisih: 'Buku bisa sobek dan pertemanan renggang.', solusi: ['Berhenti menarik buku', 'Pakai bergantian atau bersama', 'Ucapkan maaf dan terima kasih'] },
  'sekolah-ik': { nama: 'Guru mengajar di kelas', pihak: ['Guru', 'Siswa sekelas'], rukun: 'Guru menjelaskan, lalu siswa bertanya dan menjawab.', bentuk: 'Kerja sama dalam belajar', dampak: 'Pelajaran mudah dipahami.', selisih: 'Siswa ribut dan tidak mendengarkan Guru.', dampakSelisih: 'Pelajaran tidak dipahami siswa.', solusi: ['Berhenti ribut', 'Buat kesepakatan kelas', 'Angkat tangan untuk bertanya'] },
  'sekolah-kk': { nama: 'Pertandingan persahabatan', pihak: ['Tim Merah', 'Tim Biru'], rukun: 'Dua tim bertanding bola dengan sportif.', bentuk: 'Persaingan yang sehat', dampak: 'Badan sehat dan dua kelas makin akrab.', selisih: 'Dua tim bertengkar karena berebut giliran.', dampakSelisih: 'Permainan berhenti dan semua kecewa.', solusi: ['Dengarkan keputusan wasit', 'Main bergantian', 'Bersalaman sesudah bertanding'] },
  'masyarakat-ii': { nama: 'Tawar-menawar', pihak: ['Pembeli', 'Pedagang'], rukun: 'Pembeli menawar, lalu pedagang menyetujui harganya.', bentuk: 'Kesepakatan jual beli', dampak: 'Keduanya merasa senang.', selisih: 'Pembeli dan pedagang bertengkar soal harga.', dampakSelisih: 'Barang tidak jadi dibeli.', solusi: ['Bicara dengan sopan', 'Cari harga yang adil', 'Hormati keputusan pedagang'] },
  'masyarakat-ik': { nama: 'Rapat warga', pihak: ['Ketua RT', 'Warga'], rukun: 'Ketua RT memimpin rapat dan warga memberi usul.', bentuk: 'Musyawarah untuk mufakat', dampak: 'Warga punya keputusan bersama.', selisih: 'Warga saling memotong pembicaraan.', dampakSelisih: 'Rapat kacau dan tidak ada keputusan.', solusi: ['Angkat tangan sebelum bicara', 'Hargai pendapat orang lain', 'Ambil keputusan bersama'] },
  'masyarakat-kk': { nama: 'Kerja bakti dua RT', pihak: ['Warga RT 01', 'Warga RT 02'], rukun: 'Warga dua RT membersihkan jalan bersama.', bentuk: 'Kerja sama (gotong royong)', dampak: 'Jalan cepat bersih dan warga rukun.', selisih: 'Dua RT saling menyalahkan soal sampah.', dampakSelisih: 'Jalan tetap kotor dan warga bermusuhan.', solusi: ['Bertemu dan bermusyawarah', 'Bagi tugas dengan adil', 'Bekerja bersama lagi'] },
};
export const SEMUA_INTERAKSI = Object.keys(INTERAKSI) as InteraksiId[];
export const jenisDari = (i: InteraksiId) => i.split('-')[1] as JenisId;
export const lingkunganDari = (i: InteraksiId) => i.split('-')[0] as LingkunganId;
/** The three scenes on the table: of one setting, or of one kind. */
export const adeganTampil = (l: LingkunganId, j: JenisId | null) => SEMUA_INTERAKSI.filter((i) => (j ? jenisDari(i) === j : lingkunganDari(i) === l));

/* ------------------------------------------------- 4. the citizen's card */
export type BarisId = 'peran' | 'interaksi';
export const SEMUA_BARIS: BarisId[] = ['peran', 'interaksi'];
export const BARIS: Record<BarisId, { nama: string; tanya: string }> = {
  peran: { nama: 'Peran & Tanggung Jawab', tanya: 'Apa tanggung jawabmu' },
  interaksi: { nama: 'Interaksi Sosial Positif', tanya: 'Apa interaksi baikmu' },
};
export type SlotId = `${LingkunganId}-${BarisId}`;
export const SEMUA_SLOT = SEMUA_LINGKUNGAN.flatMap((l) => SEMUA_BARIS.map((b) => `${l}-${b}` as SlotId));
export const slotDi = (l: LingkunganId, b: BarisId) => `${l}-${b}` as SlotId;
export const bagiSlot = (s: SlotId) => s.split('-') as [LingkunganId, BarisId];
export const AKSI = {
  sapu: { slot: 'rumah-peran', teks: 'Menyapu lantai rumah' },
  mainan: { slot: 'rumah-peran', teks: 'Merapikan mainan sendiri' },
  adik: { slot: 'rumah-peran', teks: 'Menemani adik bermain' },
  siram: { slot: 'rumah-peran', teks: 'Menyiram tanaman' },
  cerita: { slot: 'rumah-interaksi', teks: 'Bercerita kepada Ibu' },
  pamit: { slot: 'rumah-interaksi', teks: 'Berpamitan kepada Ayah' },
  berbagi: { slot: 'rumah-interaksi', teks: 'Berbagi kue dengan Adik' },
  kakek: { slot: 'rumah-interaksi', teks: 'Membantu Kakek' },
  piket: { slot: 'sekolah-peran', teks: 'Melaksanakan piket kelas' },
  belajar: { slot: 'sekolah-peran', teks: 'Belajar dengan sungguh-sungguh' },
  buku: { slot: 'sekolah-peran', teks: 'Merawat buku perpustakaan' },
  tepat: { slot: 'sekolah-peran', teks: 'Datang tepat waktu' },
  pinjam: { slot: 'sekolah-interaksi', teks: 'Meminjamkan buku kepada teman' },
  salam: { slot: 'sekolah-interaksi', teks: 'Memberi salam kepada Guru' },
  kelompok: { slot: 'sekolah-interaksi', teks: 'Belajar kelompok bersama teman' },
  bola: { slot: 'sekolah-interaksi', teks: 'Bermain bola dengan sportif' },
  buang: { slot: 'masyarakat-peran', teks: 'Membuang sampah pada tempatnya' },
  bakti: { slot: 'masyarakat-peran', teks: 'Mengikuti kerja bakti' },
  seberang: { slot: 'masyarakat-peran', teks: 'Menyeberang di zebra cross' },
  taman: { slot: 'masyarakat-peran', teks: 'Merawat taman warga' },
  tetangga: { slot: 'masyarakat-interaksi', teks: 'Menyapa tetangga' },
  bawakan: { slot: 'masyarakat-interaksi', teks: 'Membantu tetangga membawa barang' },
  jajan: { slot: 'masyarakat-interaksi', teks: 'Membeli jajanan dengan sopan' },
  rukun: { slot: 'masyarakat-interaksi', teks: 'Bermain rukun dengan anak tetangga' },
} satisfies Record<string, { slot: SlotId; teks: string }>;
export type AksiId = keyof typeof AKSI;
export const SEMUA_AKSI = Object.keys(AKSI) as AksiId[];
export const aksiUntuk = (s: SlotId) => SEMUA_AKSI.filter((a) => AKSI[a].slot === s);
/** What the child chose or wrote for each place on the card. */
export interface Isi { aksi: AksiId | null; tulis: string }
export type Kartu = Record<SlotId, Isi>;
export const kartuKosong = (): Kartu => Object.fromEntries(SEMUA_SLOT.map((s) => [s, { aksi: null, tulis: '' }])) as Kartu;
export const teksSlot = (i: Isi) => i.tulis.trim() || (i.aksi ? AKSI[i.aksi].teks : '');
export const terisi = (k: Kartu) => SEMUA_SLOT.filter((s) => teksSlot(k[s])).length;
/** The next empty place after `s`, column by column; `s` itself when all are filled. */
export function slotKosong(k: Kartu, s: SlotId): SlotId {
  const a = SEMUA_SLOT.indexOf(s);
  for (let i = 1; i <= SEMUA_SLOT.length; i++) { const t = SEMUA_SLOT[(a + i) % SEMUA_SLOT.length]; if (!teksSlot(k[t])) return t; }
  return s;
}
