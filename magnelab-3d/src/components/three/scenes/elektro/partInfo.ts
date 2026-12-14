/* Descriptions for clickable parts in Modul 2 (shown in the inspector). */

export const PART_INFO: Record<string, { title: string; desc: string }> = {
  // 2A
  psu: { title: 'Catu daya DC', desc: 'Sumber arus searah. Arus konvensional keluar dari kutub (+) merah, melewati penghantar, lalu kembali ke kutub (−) hitam. Tombol Balik Polaritas menukar kedua kutub.' },
  kawat: { title: 'Kawat tembaga lurus', desc: 'Saat dialiri arus, di sekeliling kawat muncul medan magnet berbentuk lingkaran-lingkaran sepusat. Makin besar arus, makin kuat medannya; makin jauh dari kawat, makin lemah.' },
  papan: { title: 'Papan kaca + serbuk besi', desc: 'Serbuk besi menjadi magnet-magnet kecil yang menyusun diri mengikuti garis gaya magnet, sehingga pola medan yang tak kasatmata dapat dilihat.' },
  kompas: { title: 'Kompas', desc: 'Jarum kompas adalah magnet kecil. Tanpa arus ia menunjuk utara Bumi. Medan magnet kawat berarus membelokkan jarum — inilah percobaan Oersted (1820).' },
  loop: { title: 'Kawat melingkar', desc: 'Garis gaya di sekitar setiap bagian kawat saling memperkuat di pusat lingkaran, sehingga medan magnet terpusat dan lurus menembus bagian tengah cincin.' },
  solenoida: { title: 'Solenoida (kumparan)', desc: 'Banyak lilitan yang berderet membuat medan di dalamnya kuat dan seragam. Di luar, polanya mirip magnet batang: satu ujung menjadi kutub U, ujung lain kutub S.' },
  // 2B
  paku: { title: 'Inti besi lunak (paku)', desc: 'Besi lunak mudah dimagnetkan: magnet elementernya cepat searah saat arus mengalir, sehingga medan kumparan diperkuat ratusan kali — dan cepat hilang lagi saat arus diputus.' },
  sedotan: { title: 'Inti udara (selongsong plastik)', desc: 'Tanpa inti besi, kumparan tetap menjadi magnet, tetapi jauh lebih lemah.' },
  kumparan: { title: 'Kumparan kawat email', desc: 'Kawat tembaga berlapis email (isolator) dililitkan rapat. Makin banyak lilitan (N) dan makin besar arus (I), makin kuat elektromagnetnya.' },
  klip: { title: 'Klip kertas (baja)', desc: 'Klip tertarik oleh elektromagnet dan ikut menjadi magnet sementara, sehingga dapat menarik klip lain dan membentuk rantai. Jumlah klip terangkat = ukuran kekuatan elektromagnet.' },
  sakelar: { title: 'Sakelar pisau', desc: 'Menutup (ON) atau membuka (OFF) rangkaian. Elektromagnet hanya bersifat magnet selama sakelar tertutup.' },
  bel: { title: 'Bel listrik', desc: 'Arus → elektromagnet menarik jangkar → pemukul mengenai lonceng → kontak pemutus terbuka → arus putus → pegas menarik jangkar kembali → kontak tertutup lagi. Siklus berulang sangat cepat.' },
  'bel-kontak': { title: 'Kontak pemutus (sekrup kontak)', desc: 'Ujung pegas jangkar menyentuh sekrup kontak. Saat jangkar tertarik, sentuhan lepas dan rangkaian terputus — kunci agar bel berdering berulang.' },
  'bel-jangkar': { title: 'Jangkar besi lunak + pemukul', desc: 'Lempeng besi lunak pada pegas daun. Ditarik elektromagnet, ujungnya (pemukul) mengenai lonceng.' },
  relai: { title: 'Relai elektromagnetik', desc: 'Arus kecil pada kumparan relai menarik jangkar yang menutup kontak sakelar di rangkaian lain berdaya besar. Rangkaian kecil dan besar terpisah secara listrik.' },
  lampu: { title: 'Lampu rangkaian daya besar', desc: 'Lampu ini memerlukan arus besar. Ia menyala hanya jika kontak relai tertutup.' },
  katrol: { title: 'Elektromagnet pengangkat', desc: 'Piringan baja berisi kumparan besar di sekeliling inti besi. Saat sakelar ON, piringan menjadi magnet sangat kuat dan mengangkat besi tua. Saat OFF, magnetnya hilang dan muatan dilepas.' },
  rongsokan: { title: 'Besi tua', desc: 'Besi dan baja (feromagnetik) terangkat. Aluminium dan tembaga tidak ikut terangkat — itulah cara memilah logam di tempat daur ulang.' },
  // 2C
  batang: { title: 'Batang aluminium', desc: 'Penghantar ringan yang dapat menggelinding di atas rel. Arus yang melewatinya di dalam medan magnet mengalami gaya Lorentz F = B·I·L.' },
  rel: { title: 'Rel tembaga', desc: 'Dua rel penghantar membawa arus dari catu daya ke batang aluminium. Jarak rel menentukan panjang kawat L yang berada di medan.' },
  ladam: { title: 'Magnet ladam (U)', desc: 'Medan magnet di antara kutub hampir seragam, arahnya dari kutub U ke kutub S. Membalik magnet membalik arah B.' },
  motor: { title: 'Motor listrik DC', desc: 'Kumparan berarus di antara kutub magnet mengalami gaya Lorentz berlawanan arah pada kedua sisinya → kumparan berputar. Komutator cincin belah membalik arus tiap setengah putaran agar putaran searah terus.' },
  komutator: { title: 'Komutator cincin belah + sikat', desc: 'Dua setengah cincin tembaga ikut berputar; sikat karbon diam menempel padanya. Tiap setengah putaran, sikat berpindah ke belahan lain sehingga arah arus dalam kumparan berbalik.' },
  speaker: { title: 'Pengeras suara (speaker)', desc: 'Kumparan suara berada di celah magnet. Arus sinyal audio bolak-balik → gaya Lorentz bolak-balik → kumparan dan membran (kerucut) bergetar maju-mundur → udara bergetar = bunyi.' },
  galvano: { title: 'Galvanometer kumparan putar', desc: 'Kumparan berarus di antara kutub magnet berputar karena gaya Lorentz, ditahan pegas spiral. Simpangan jarum sebanding dengan kuat arus.' },
  // 2D
  baterai: { title: 'Baterai 1,5 V', desc: 'Sumber arus searah. Kutub (+) di ujung yang bertonjolan.' },
  magnetkoin: { title: 'Magnet koin neodimium', desc: 'Magnet kuat dengan kutub di permukaan datarnya. Medannya di atas magnet hampir tegak lurus ke atas/bawah.' },
  peniti: { title: 'Peniti (penyangga)', desc: 'Peniti logam menghantar arus dari kutub baterai ke ujung kawat kumparan sekaligus menjadi bantalan poros kumparan.' },
  kumparanmotor: { title: 'Kumparan kawat email', desc: 'Lapisan email adalah isolator. Ujung kawat harus diamplas agar tembaga bersentuhan dengan peniti dan arus dapat mengalir.' },
  amplas: { title: 'Kertas amplas', desc: 'Mengelupas lapisan email pada ujung kawat. Cara mengamplas (tidak, penuh, setengah sisi) menentukan apakah motor berputar.' },
};
