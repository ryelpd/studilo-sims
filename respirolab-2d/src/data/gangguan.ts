/* ============================================================================
 * Modul 4A — data 6 gangguan sistem pernapasan (TP 7).
 * Image coordinates are in the 960 × 720 px space of the illustration JPGs.
 * ========================================================================== */

export type DisorderId = 'asma' | 'bronkitis' | 'emfisema' | 'pneumonia' | 'tbc' | 'kanker';

export const DISORDER_IDS: DisorderId[] = ['asma', 'bronkitis', 'emfisema', 'pneumonia', 'tbc', 'kanker'];

export interface ImgCallout {
  /** feature point on the image (px) */
  at: [number, number];
  /** label centre on the image (px) */
  label: [number, number];
  text: string;
}

export interface CardSpec {
  image: string;
  header: string;
  callouts: ImgCallout[];
  /** pulsing highlight rings on the image (px) */
  pulses?: Array<{ at: [number, number]; r: number }>;
}

export type MechanismKind = 'asma' | 'bronkitis' | 'emfisema' | 'pneumonia' | 'tbc' | 'kanker';

export interface Disorder {
  id: DisorderId;
  name: string;
  subtitle: string;
  kind: string;
  infectious: boolean;
  color: string;
  penyebab: string;
  pemicu?: string[];
  gejala: string[];
  dampak: string;
  pencegahan: string;
  /** indicative values vs a healthy lung (100 % / SpO₂ 98 %) */
  compare: { aliran: number; difusi: number; spo2: number };
  healthy: CardSpec;
  sick: CardSpec;
  mechanismTitle: string;
}

export const HEALTHY = { aliran: 100, difusi: 100, spo2: 98 };

export const DISORDERS: Record<DisorderId, Disorder> = {
  asma: {
    id: 'asma',
    name: 'Asma',
    subtitle: 'Penyempitan saluran napas (bronkiolus)',
    kind: 'Tidak menular · kambuhan',
    infectious: false,
    color: '#e11d48',
    penyebab:
      'Saluran napas yang sangat peka bereaksi berlebihan terhadap pemicu. Ada pengaruh keturunan (bakat alergi), sehingga serangan bisa kambuh kapan saja saat terpapar pemicu.',
    pemicu: ['Alergen: debu rumah, tungau, serbuk sari, bulu hewan', 'Asap rokok & polusi', 'Udara dingin', 'Olahraga berat atau stres'],
    gejala: ['Sesak napas yang datang tiba-tiba (kambuh)', 'Napas berbunyi "ngik-ngik" (mengi)', 'Batuk, terutama malam/dini hari', 'Dada terasa berat atau tertekan'],
    dampak:
      'Otot polos di dinding bronkiolus berkontraksi, dindingnya membengkak, dan lendir menumpuk sehingga saluran menyempit. Udara sulit keluar-masuk, aliran udara turun, dan bunyi mengi muncul karena udara dipaksa melewati celah sempit. Di luar serangan, saluran bisa kembali hampir normal.',
    pencegahan: 'Kenali dan hindari pemicu, jauhi asap rokok, dan selalu bawa obat pelega (inhaler) sesuai anjuran dokter.',
    compare: { aliran: 40, difusi: 90, spo2: 92 },
    mechanismTitle: 'Aliran udara di bronkiolus',
    healthy: {
      image: 'bronkiolus-sehat',
      header: 'Sehat · Bronkiolus normal',
      callouts: [
        { at: [585, 255], label: [745, 52], text: 'Epitel bersilia' },
        { at: [318, 360], label: [215, 668], text: 'Otot polos rileks' },
        { at: [480, 360], label: [700, 668], text: 'Saluran lebar' },
      ],
    },
    sick: {
      image: 'asma',
      header: 'Asma · Bronkiolus saat serangan',
      callouts: [
        { at: [548, 300], label: [745, 52], text: 'Lendir menumpuk' },
        { at: [282, 330], label: [235, 668], text: 'Otot polos berkontraksi' },
        { at: [478, 352], label: [715, 668], text: 'Saluran menyempit' },
      ],
      pulses: [{ at: [480, 355], r: 70 }],
    },
  },
  bronkitis: {
    id: 'bronkitis',
    name: 'Bronkitis',
    subtitle: 'Peradangan dinding bronkus',
    kind: 'Akut (infeksi) atau kronis (iritan)',
    infectious: true,
    color: '#d97706',
    penyebab:
      'Infeksi virus (paling sering, misalnya setelah flu) atau bakteri; serta iritan yang terhirup terus-menerus seperti asap rokok, debu, dan polusi udara (penyebab utama bronkitis kronis).',
    gejala: ['Batuk berdahak yang lama', 'Dahak bening, kuning, atau kehijauan', 'Napas pendek dan berbunyi', 'Dada tidak nyaman, kadang demam ringan'],
    dampak:
      'Lapisan dinding bronkus meradang dan membengkak, sel goblet menghasilkan mukus (lendir) berlebih, dan silia rusak sehingga lendir tidak tersapu keluar. Saluran menyempit dan mudah terinfeksi lagi.',
    pencegahan: 'Tidak merokok, hindari asap & polusi (pakai masker), rajin cuci tangan, dan istirahat cukup saat flu.',
    compare: { aliran: 65, difusi: 90, spo2: 94 },
    mechanismTitle: 'Lendir & silia di bronkus',
    healthy: {
      image: 'bronkus-sehat',
      header: 'Sehat · Dinding bronkus normal',
      callouts: [
        { at: [480, 342], label: [480, 70], text: 'Lapisan lendir tipis' },
        { at: [282, 318], label: [170, 150], text: 'Epitel bersilia' },
        { at: [602, 362], label: [800, 640], text: 'Sel goblet' },
      ],
    },
    sick: {
      image: 'bronkitis',
      header: 'Bronkitis · Bronkus meradang',
      callouts: [
        { at: [440, 430], label: [215, 672], text: 'Mukus kental berlebih' },
        { at: [322, 300], label: [215, 38], text: 'Dinding bengkak' },
        { at: [598, 262], label: [760, 38], text: 'Silia rusak' },
      ],
      pulses: [{ at: [470, 360], r: 110 }],
    },
  },
  emfisema: {
    id: 'emfisema',
    name: 'Emfisema',
    subtitle: 'Kerusakan dinding alveolus',
    kind: 'Kronis · tidak dapat pulih',
    infectious: false,
    color: '#7c3aed',
    penyebab:
      'Terutama merokok bertahun-tahun; juga paparan polusi udara, debu, dan asap kimia dalam jangka panjang. Pada sebagian kecil orang karena kelainan bawaan (kekurangan protein alfa-1 antitripsin).',
    gejala: ['Sesak napas yang makin berat, terutama saat beraktivitas', 'Batuk kronis', 'Mudah lelah', 'Dada membulat seperti tong (kasus lanjut)'],
    dampak:
      'Dinding pemisah antar-alveolus rusak dan menyatu sehingga kantong udara melebar tetapi jumlahnya berkurang. Luas permukaan difusi menyusut drastis dan alveolus kehilangan kelenturan, sehingga udara terperangkap dan pertukaran O₂–CO₂ menurun. Kerusakan ini permanen.',
    pencegahan: 'Jangan mulai merokok (atau berhenti sedini mungkin) dan hindari polusi/asap kerja tanpa pelindung.',
    compare: { aliran: 55, difusi: 35, spo2: 89 },
    mechanismTitle: 'Luas permukaan alveolus',
    healthy: {
      image: 'alveolus',
      header: 'Sehat · Alveolus normal',
      callouts: [
        { at: [305, 455], label: [190, 672], text: 'Alveolus kecil & banyak' },
        { at: [640, 300], label: [800, 60], text: 'Kapiler darah' },
        { at: [560, 470], label: [700, 672], text: 'Dinding tipis' },
      ],
    },
    sick: {
      image: 'emfisema',
      header: 'Emfisema · Alveolus rusak',
      callouts: [
        { at: [540, 455], label: [760, 672], text: 'Kantong udara melebar' },
        { at: [466, 414], label: [200, 672], text: 'Dinding rusak' },
        { at: [380, 150], label: [190, 60], text: 'Bronkiolus' },
      ],
      pulses: [{ at: [545, 450], r: 150 }],
    },
  },
  pneumonia: {
    id: 'pneumonia',
    name: 'Pneumonia',
    subtitle: 'Radang paru (alveolus berisi cairan)',
    kind: 'Infeksi · menular',
    infectious: true,
    color: '#ca8a04',
    penyebab:
      'Infeksi bakteri (paling sering Streptococcus pneumoniae), virus (misalnya influenza, RSV), atau jamur yang masuk ke alveolus. Lebih berisiko pada balita, lansia, perokok, dan orang dengan daya tahan tubuh lemah.',
    gejala: ['Demam tinggi dan menggigil', 'Batuk berdahak (kadang kuning kehijauan)', 'Napas cepat dan sesak', 'Nyeri dada saat menarik napas'],
    dampak:
      'Alveolus meradang dan terisi cairan/nanah (berisi sel darah putih dan kuman). Oksigen harus menembus lapisan cairan yang tebal sehingga difusi O₂ ke kapiler terhambat dan kadar oksigen darah (SpO₂) turun.',
    pencegahan: 'Imunisasi (PCV, Hib, campak, influenza), gizi seimbang, cuci tangan, ventilasi rumah baik, dan jauhi asap rokok.',
    compare: { aliran: 85, difusi: 50, spo2: 88 },
    mechanismTitle: 'Difusi O₂ dari alveolus ke kapiler',
    healthy: {
      image: 'alveolus',
      header: 'Sehat · Alveolus berisi udara',
      callouts: [
        { at: [560, 470], label: [740, 672], text: 'Berisi udara' },
        { at: [640, 300], label: [800, 60], text: 'Kapiler darah' },
        { at: [305, 455], label: [190, 672], text: 'Dinding tipis' },
      ],
    },
    sick: {
      image: 'pneumonia',
      header: 'Pneumonia · Alveolus berisi cairan',
      callouts: [
        { at: [620, 478], label: [780, 672], text: 'Cairan / nanah' },
        { at: [300, 462], label: [175, 672], text: 'Kuman & sel radang' },
        { at: [470, 170], label: [700, 50], text: 'Kapiler meradang' },
      ],
      pulses: [{ at: [560, 460], r: 140 }],
    },
  },
  tbc: {
    id: 'tbc',
    name: 'TBC',
    subtitle: 'Tuberkulosis',
    kind: 'Infeksi · menular lewat udara',
    infectious: true,
    color: '#b45309',
    penyebab:
      'Infeksi bakteri Mycobacterium tuberculosis yang menular melalui percikan dahak (droplet) saat penderita batuk, bersin, atau berbicara. Mudah menular di ruangan padat, pengap, dan kurang cahaya matahari.',
    gejala: ['Batuk berdahak lebih dari 2 minggu, kadang berdarah', 'Demam ringan & berkeringat malam hari', 'Berat badan turun, nafsu makan berkurang', 'Lemas dan nyeri dada'],
    dampak:
      'Sel imun mengepung bakteri sehingga terbentuk bintil-bintil (tuberkel) di paru. Jaringan di tengah tuberkel dapat mati dan meninggalkan rongga (kavitas), sehingga jaringan paru rusak dan luas pertukaran gas berkurang.',
    pencegahan: 'Imunisasi BCG pada bayi, ventilasi & cahaya matahari cukup, etika batuk/masker, dan penderita wajib minum obat sampai tuntas (minimal 6 bulan).',
    compare: { aliran: 80, difusi: 65, spo2: 93 },
    mechanismTitle: 'Pembentukan tuberkel di jaringan paru',
    healthy: {
      image: 'paru-sehat',
      header: 'Sehat · Paru-paru normal',
      callouts: [
        { at: [330, 480], label: [150, 660], text: 'Jaringan bersih' },
        { at: [600, 330], label: [820, 150], text: 'Bronkiolus' },
        { at: [480, 180], label: [700, 60], text: 'Trakea' },
      ],
    },
    sick: {
      image: 'tbc',
      header: 'TBC · Paru dengan tuberkel',
      callouts: [
        { at: [712, 150], label: [560, 38], text: 'Bakteri M. tuberculosis' },
        { at: [300, 385], label: [140, 130], text: 'Tuberkel (bintil)' },
        { at: [345, 330], label: [150, 672], text: 'Rongga (kavitas)' },
      ],
      pulses: [
        { at: [345, 330], r: 46 },
        { at: [604, 292], r: 26 },
        { at: [312, 378], r: 16 },
        { at: [632, 330], r: 16 },
        { at: [420, 252], r: 14 },
      ],
    },
  },
  kanker: {
    id: 'kanker',
    name: 'Kanker Paru',
    subtitle: 'Pertumbuhan sel abnormal (tumor)',
    kind: 'Tidak menular · ganas',
    infectious: false,
    color: '#4c1d95',
    penyebab:
      'Sel di jaringan paru/bronkus berubah (mutasi) lalu membelah tanpa kendali. Faktor risiko utama adalah merokok (zat karsinogen dalam tar); juga asap rokok orang lain, polusi udara, asbes, dan gas radon.',
    gejala: ['Batuk yang tidak kunjung sembuh atau makin parah', 'Batuk berdarah', 'Sesak napas dan nyeri dada', 'Suara serak, berat badan turun tanpa sebab'],
    dampak:
      'Tumor tumbuh dan menekan/menyumbat bronkus sehingga udara tidak bisa masuk ke bagian paru di belakangnya. Jaringan paru sehat terdesak, fungsi paru menurun, dan sel kanker dapat menyebar (metastasis) ke organ lain.',
    pencegahan: 'Tidak merokok dan menjauhi asap rokok, kurangi paparan polusi & zat kimia berbahaya, serta periksakan diri bila batuk lama.',
    compare: { aliran: 50, difusi: 70, spo2: 91 },
    mechanismTitle: 'Tumor di dinding bronkus',
    healthy: {
      image: 'paru-sehat',
      header: 'Sehat · Paru-paru normal',
      callouts: [
        { at: [512, 318], label: [800, 160], text: 'Bronkus terbuka' },
        { at: [330, 480], label: [150, 660], text: 'Jaringan sehat' },
      ],
    },
    sick: {
      image: 'kanker',
      header: 'Kanker Paru · Tumor di bronkus',
      callouts: [
        { at: [568, 412], label: [800, 660], text: 'Tumor (sel abnormal)' },
        { at: [528, 368], label: [800, 160], text: 'Bronkus tersumbat' },
      ],
      pulses: [{ at: [566, 410], r: 62 }],
    },
  },
};
