/* ============================================================================
 * Modul 1A organ data: names, functions and a fact, SMP kelas VIII level.
 * `pin` is the point on the body diagram (body coordinates, see body.tsx).
 * ========================================================================== */

export type OrganId = 'hidung' | 'faring' | 'laring' | 'trakea' | 'bronkus' | 'pleura' | 'alveolus';

export interface Organ {
  id: OrganId;
  no: number;
  name: string;
  /** one-line role */
  role: string;
  functions: string[];
  fact: string;
  /** illustration id in public/assets/illustrations */
  image: string;
  /** pin on the body diagram */
  pin: [number, number];
  color: string;
}

export const ORGANS: Organ[] = [
  {
    id: 'hidung',
    no: 1,
    name: 'Rongga Hidung',
    role: 'Pintu masuk udara: menyaring, melembapkan, dan menghangatkan udara.',
    functions: [
      'Rambut hidung menyaring debu dan partikel besar.',
      'Selaput lendir melembapkan udara serta menangkap kotoran dan kuman.',
      'Konka yang kaya kapiler darah menghangatkan udara mendekati suhu tubuh.',
    ],
    fact: 'Bernapas lewat hidung lebih sehat daripada lewat mulut karena udaranya sudah disaring dan dihangatkan.',
    image: 'hidung',
    pin: [372, 182],
    color: '#0ea5e9',
  },
  {
    id: 'faring',
    no: 2,
    name: 'Faring',
    role: 'Persimpangan saluran napas dan saluran makanan.',
    functions: [
      'Dilewati udara (menuju laring) dan makanan (menuju kerongkongan).',
      'Epiglotis menutup pintu laring saat menelan agar makanan tidak masuk ke saluran napas.',
    ],
    fact: 'Tersedak terjadi bila makanan masuk ke laring karena epiglotis belum menutup sempurna, misalnya saat makan sambil tertawa.',
    image: 'faring',
    pin: [470, 232],
    color: '#8b5cf6',
  },
  {
    id: 'laring',
    no: 3,
    name: 'Laring',
    role: 'Kotak suara dari tulang rawan yang berisi pita suara.',
    functions: [
      'Pita suara bergetar ketika udara keluar sehingga menghasilkan suara.',
      'Tulang rawan tiroid (jakun) melindungi pita suara.',
    ],
    fact: 'Pita suara yang lebih panjang dan tebal bergetar lebih lambat sehingga suaranya lebih berat.',
    image: 'laring',
    pin: [463, 336],
    color: '#f59e0b',
  },
  {
    id: 'trakea',
    no: 4,
    name: 'Trakea (Batang Tenggorokan)',
    role: 'Pipa udara dari laring ke bronkus, ±10–12 cm.',
    functions: [
      'Cincin tulang rawan berbentuk huruf C menjaga trakea tetap terbuka.',
      'Bagian cincin yang terbuka menghadap kerongkongan sehingga makanan mudah lewat saat ditelan.',
      'Epitel bersilia dan lendir menyapu debu ke atas menuju faring untuk ditelan atau dibatukkan.',
    ],
    fact: 'Silia bergetar sekitar 10–20 kali per detik, seperti ombak yang mendorong lendir ke atas.',
    image: 'trakea',
    pin: [463, 450],
    color: '#d97706',
  },
  {
    id: 'bronkus',
    no: 5,
    name: 'Bronkus & Bronkiolus',
    role: 'Percabangan saluran udara ke paru-paru kanan dan kiri.',
    functions: [
      'Trakea bercabang dua menjadi bronkus kanan dan kiri; bronkus kanan lebih pendek, lebar, dan tegak.',
      'Bronkus bercabang terus menjadi bronkiolus yang dindingnya berotot polos tanpa cincin tulang rawan.',
      'Paru-paru kanan memiliki 3 lobus, paru-paru kiri 2 lobus karena ada ruang untuk jantung.',
    ],
    fact: 'Jika diurai, percabangan saluran udara dalam paru-paru panjangnya mencapai ratusan kilometer.',
    image: 'bronkus',
    pin: [418, 600],
    color: '#ea580c',
  },
  {
    id: 'pleura',
    no: 6,
    name: 'Paru-Paru & Pleura',
    role: 'Paru-paru dibungkus selaput ganda (pleura).',
    functions: [
      'Pleura viseral melekat pada paru-paru; pleura parietal melapisi dinding rongga dada.',
      'Cairan pleura di antara kedua lapisan mengurangi gesekan saat paru-paru mengembang dan mengempis.',
    ],
    fact: 'Peradangan pleura (pleuritis) membuat napas terasa nyeri karena kedua lapisan bergesekan.',
    image: 'pleura',
    pin: [252, 700],
    color: '#7c3aed',
  },
  {
    id: 'alveolus',
    no: 7,
    name: 'Alveolus',
    role: 'Kantong udara tempat pertukaran O₂ dan CO₂.',
    functions: [
      'Dindingnya sangat tipis, hanya satu lapis sel, sehingga gas mudah berdifusi.',
      'Dikelilingi jaringan kapiler darah: O₂ masuk ke darah, CO₂ keluar ke alveolus.',
      'Jumlahnya ±300–500 juta sehingga permukaannya sangat luas.',
    ],
    fact: 'Jika dibentangkan, luas seluruh alveolus sekitar 70 m², hampir seluas satu lapangan bulu tangkis (±82 m²).',
    image: 'alveolus',
    pin: [610, 700],
    color: '#e11d48',
  },
];

export const ORGAN_BY_ID = Object.fromEntries(ORGANS.map((o) => [o.id, o])) as Record<OrganId, Organ>;
