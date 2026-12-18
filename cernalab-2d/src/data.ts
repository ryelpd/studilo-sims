export const names = [
  "Mulut",
  "Kerongkongan",
  "Lambung",
  "Usus halus",
  "Usus besar",
  "Rektum & anus",
  "Hati",
  "Kantung empedu",
  "Pankreas",
];
export const info = [
  [
    "Mekanik + kimiawi",
    "Gigi memotong dan menghaluskan makanan. Lidah mencampurnya dengan air liur.",
    "Amilase dalam air liur mulai memecah pati menjadi gula yang lebih kecil.",
  ],
  [
    "Mekanik",
    "Otot meremas bergantian untuk mendorong gumpalan makanan (bolus) ke lambung.",
    "Gerakan seperti gelombang ini disebut peristaltik.",
  ],
  [
    "Mekanik + kimiawi",
    "Otot mengaduk makanan menjadi bubur yang disebut kimus. Asam lambung (HCl) membantu membunuh kuman.",
    "Enzim pepsin memotong protein menjadi bagian yang lebih kecil.",
  ],
  [
    "Kimiawi + penyerapan",
    "Empedu memecah gumpalan lemak menjadi tetesan. Enzim pankreas mengurai pati, protein, dan lemak.",
    "Usus dua belas jari, usus kosong, dan usus penyerapan terlipat dalam perut. Jonjot usus (vili) menyerap zat gizi ke darah dan pembuluh limfa.",
  ],
  [
    "Penyerapan air",
    "Usus besar menyerap kembali air dan mineral. Sisa makanan menjadi lebih padat.",
    "Bakteri baik membantu mengolah sisa makanan dan menghasilkan vitamin K.",
  ],
  [
    "Pengeluaran",
    "Rektum menyimpan feses sementara. Saat buang air besar, feses keluar melalui anus.",
    "Otot berbentuk cincin mengatur bukaan anus.",
  ],
  [
    "Penghasil empedu",
    "Hati berada di kanan atas perutmu. Hati menghasilkan empedu untuk membantu pencernaan lemak.",
    "Empedu membantu enzim lipase bekerja dengan memperkecil tetesan lemak.",
  ],
  [
    "Penyimpan empedu",
    "Kantung kecil di bawah hati menyimpan dan memekatkan empedu.",
    "Saat lemak masuk ke usus dua belas jari, empedu dilepaskan ke sana.",
  ],
  [
    "Penghasil enzim",
    "Pankreas berada di belakang lambung. Getahnya mengalir ke usus dua belas jari.",
    "Amilase mengurai pati, tripsin mengurai protein, dan lipase mengurai lemak.",
  ],
];
export const cases = [
  [
    "Gigi berlubang",
    "Sering makan manis",
    "Jarang sikat gigi",
    "Bakteri mengolah gula menjadi asam yang mengikis lapisan luar gigi.",
    "Sikat gigi dua kali sehari dengan pasta gigi berfluorida. Batasi camilan manis.",
  ],
  [
    "Radang lambung",
    "Infeksi H. pylori",
    "Iritasi akibat obat tertentu",
    "Lapisan lambung meradang. Makanan pedas bisa memperparah keluhan pada sebagian orang.",
    "Cuci tangan sebelum makan. Jika perut sering sakit, beri tahu orang dewasa dan periksa ke dokter.",
  ],
  [
    "Diare",
    "Air tercemar",
    "Tangan kotor",
    "Kuman dapat mengganggu penyerapan air di usus. Feses menjadi encer dan tubuh kehilangan cairan.",
    "Cuci tangan pakai sabun dan minum air bersih. Beri tahu orang dewasa saat diare.",
  ],
  [
    "Sembelit",
    "Kurang serat",
    "Kurang minum",
    "Feses yang terlalu lama di usus besar bisa menjadi keras dan sulit dikeluarkan.",
    "Makan sayur dan buah, minum cukup air, dan jangan menahan buang air besar.",
  ],
  [
    "Radang usus buntu",
    "Apendiks tersumbat",
    "Jaringan membengkak",
    "Apendiks adalah kantong kecil di pangkal usus besar. Sumbatan dapat memicu peradangan.",
    "Jika nyeri perut makin berat, terutama di kanan bawah, segera minta orang dewasa mengantar ke IGD.",
  ],
];
export const food =
  "Nasi|Jagung|Ubi|Roti|Kentang|Ikan|Tempe|Telur|Tahu|Ayam|Bayam|Wortel|Brokoli|Tomat|Mentimun|Pepaya|Alpukat|Pisang|Jeruk|Apel|Air putih|Susu|Donat|Kentang goreng|Kacang".split(
    "|",
  );
export const groups = ["Pokok", "Lauk", "Sayur", "Buah", "Lainnya"];
export const nutrient = [
  "Karbohidrat",
  "Protein",
  "Lemak",
  "Vitamin & mineral",
  "Serat",
  "Air",
];
export const roles = [
  "Sumber energi untuk bergerak.",
  "Membantu pertumbuhan dan perbaikan jaringan.",
  "Menyimpan energi dan membantu penyerapan vitamin.",
  "Membantu organ tubuh bekerja dengan baik.",
  "Membantu melancarkan buang air besar.",
  "Mengangkut zat gizi dan menjaga suhu tubuh.",
];
export const values = [
  "810100",
  "721330",
  "710430",
  "821120",
  "710320",
  "085300",
  "274340",
  "064300",
  "153210",
  "083200",
  "120650",
  "200540",
  "120650",
  "100431",
  "100223",
  "300541",
  "205550",
  "410430",
  "200542",
  "300441",
  "000009",
  "233304",
  "504000",
  "504110",
  "255330",
];
export const group = (i: number) => (i === 24 ? 1 : Math.floor(i / 5));
