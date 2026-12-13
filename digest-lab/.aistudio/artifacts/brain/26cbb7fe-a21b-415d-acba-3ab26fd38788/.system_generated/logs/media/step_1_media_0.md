# Product Requirements Document (PRD): Simulasi Interaktif Sistem Pencernaan Manusia

| Atribut | Detail |
| :--- | :--- |
| **Nama Proyek (Working Title)** | **DigestiLab: Laboratorium Nutrisi & Sistem Pencernaan** |
| **Jenjang & Mata Pelajaran** | SMP (Fase D — Kelas VIII) — Ilmu Pengetahuan Alam (IPA) |
| **Topik Utama** | Nutrisi Makanan, Saluran & Kelenjar Pencernaan, Pencernaan Mekanis vs Kimiawi, Gangguan Pencernaan, dan Pola Hidup Sehat |
| **Jenis Produk** | Simulasi Laboratorium Eksplorasi Interaktif 2D (*Interactive 2D Nutritional & Digestive Sandbox* — Tanpa Kuis) |
| **Platform Target** | Web Browser (Desktop, Chromebook, Tablet, dan Smartboard) |
| **Gaya Visual & UI** | *Fullscreen Interactive 2D Canvas* + *Floating HUD* (*Light-Mode*, Ilustrasi Vektor 2D Berlapis & *Clean Anatomical Flat-Vector*) |

## 1. Tujuan Pembelajaran & Pemetaan Modul

Materi Sistem Pencernaan mencakup pemahaman lintas skala—mulai dari zat gizi pada piring makan, pemecahan fisik dan enzimatik di sepanjang saluran cerna, hingga dampak kebiasaan makan terhadap kesehatan organ. **DigestiLab** dirancang sebagai ruang praktikum visual 2D agar siswa dapat menguji kandungan nutrisi makanan, melacak perjalanan bolus dan enzim secara *real-time*, membandingkan pencernaan mekanis dan kimiawi, serta merefleksikan hasil pengamatannya secara terstruktur.

| No | Tujuan Pembelajaran (TP) | Modul Utama dalam Simulasi |
| :---: | :--- | :--- |
| 1 | Mendeskripsikan nutrisi dan fungsinya yang dibutuhkan oleh manusia | **Modul 1:** *Lab Nutrisi & Uji Bahan Makanan* |
| 2 | Mendeskripsikan saluran dan kelenjar pencernaan yang menyusun sistem pencernaan pada manusia | **Modul 2:** *Anatomi Saluran & Kelenjar Pencernaan* |
| 3 | Mengidentifikasi gangguan dan penyakit pada sistem pencernaan manusia | **Modul 4:** *Klinik Gangguan & Perawatan Pencernaan* |
| 4 | Membandingkan proses pencernaan mekanis dengan pencernaan kimiawi | **Modul 3:** *Simulator Perjalanan Makanan (Mekanis vs Kimiawi)* |
| 5 | Merefleksikan hasil kegiatan pengamatan pencernaan mekanis dan kimiawi untuk menilai pemahaman terhadap proses pencernaan manusia | **Modul 3:** *Jurnal Observasi & Refleksi Pengamatan* |
| 6 | Menjaga, merawat, dan mengelola sistem pencernaan manusia | **Modul 4:** *Klinik Gangguan & Perawatan Pencernaan* |

## 2. Konsep Produk & Core Exploration Loop

Siswa bertindak sebagai peneliti di laboratorium nutrisi dan anatomi digital 2D layar penuh. Seluruh aktivitas berfokus pada **eksperimen terbuka, pengamatan sebab-akibat, pencatatan observasi, dan refleksi mandiri** tanpa mekanisme kuis atau skor ujian.

### Core Exploration Loop

1. **Rakit & Uji Nutrisi (*Inspect Food*):** Siswa memilih bahan makanan (nasi, telur, tempe, alpukat, bayam, air), melakukan uji reagen virtual, dan melihat fungsi 6 nutrisi utama bagi tubuh.
2. **Jelajahi Anatomi (*Explore Tract*):** Siswa mengeksplorasi diagram anatomi vektor 2D berlapis (*pan & zoom*) untuk membedakan organ **saluran pencernaan** (yang dilewati makanan) dan **kelenjar pencernaan** (penghasil enzim/getah).
3. **Lacak & Bandingkan (*Simulate & Compare*):** Siswa memasukkan makanan ke mulut dan mengikuti perjalanannya hingga anus dengan mode **Split-View Mekanis vs Kimiawi** untuk mengamati perubahan ukuran partikel dan pemecahan ikatan kimia oleh enzim.
4. **Catat & Refleksikan (*Observe & Reflect*):** Siswa meninjau tabel log pengamatan otomatis dan mengisi **Kartu Refleksi Pengamatan** untuk merangkum pemahaman mereka sendiri.
5. **Uji Gangguan & Perawatan (*Diagnose & Care*):** Siswa mengeksplorasi kondisi gangguan organ pencernaan serta menguji perubahan pola makan/kebersihan harian terhadap kesehatan saluran cerna.

## 3. Spesifikasi Detail 4 Modul Simulasi

### Modul 1: *Lab Nutrisi & Uji Bahan Makanan* (TP 1)

Fokus pada identifikasi 6 kelompok nutrisi esensial (**Karbohidrat, Protein, Lemak, Vitamin, Mineral, dan Air**), sumber makanannya, serta fungsi biologisnya.

* **Stasiun 1A — Pemindai Nutrisi Piring (*Nutrient Scanner*):**
  * Siswa menyusun menu makanan ke dalam piring virtual (*Isi Piringku*) menggunakan 12+ ilustrasi bahan makanan 2D (nasi, roti, ikan, telur, tahu/tempe, minyak/alpukat, jeruk, bayam, susu, air putih).
  * Setiap bahan yang diklik memunculkan **Kartu Fungsi Nutrisi**: sumber energi utama (karbohidrat), pembangun dan perbaikan sel (protein), cadangan energi & pelarut vitamin A/D/E/K (lemak), pengatur metabolisme & imunitas (vitamin & mineral), serta pelarut dan pengatur suhu tubuh (air).
* **Stasiun 1B — Meja Uji Reagen Virtual (*Food Test Lab*):**
  * Siswa menyeret pipet dan meneteskan reagen ke tabung reaksi/ekstrak bahan makanan untuk mengamati perubahan warna secara langsung:
    * **Lugol / Iodin** $\rightarrow$ biru kehitaman (positif amilum/karbohidrat).
    * **Benedict + Pemanasan** $\rightarrow$ merah bata (positif glukosa/gula pereduksi).
    * **Biuret** $\rightarrow$ ungu (positif protein).
    * **Kertas Buram** $\rightarrow$ noda transparan (positif lemak).
  * Hasil pengamatan otomatis tercatat di **Tabel Hasil Uji Nutrisi**.

### Modul 2: *Anatomi Saluran & Kelenjar Pencernaan* (TP 2)

Fokus pada pengenalan letak, struktur, dan pembedaan jelas antara **Saluran Pencernaan** dan **Kelenjar Pencernaan** melalui diagram anatomi 2D berlapis (*Layered SVG*).

* **Diagram Anatomi Interaktif (*Cutaway & Filter View*):**
  * **Filter Lapisan Organ:** Tombol *toggle* untuk menyorot secara terpisah dengan kontras warna & opasitas:
    * **Saluran Pencernaan (*Alimentary Canal*):** Mulut (gigi, lidah), Faring, Kerongkongan (*esofagus*), Lambung (*ventrikulus*), Usus Halus (*duodenum, jejunum, ileum*), Usus Besar (*kolon*), Rektum, dan Anus.
    * **Kelenjar Pencernaan (*Accessory Glands*):** Kelenjar Ludah (*parotis, sublingualis, submandibularis*), Hati (*hepar*) & Kantong Empedu, serta Pankreas (beserta kelenjar dinding lambung & usus).
  * **Inspeksi Mikro (*2D Zoom-In*):** Ketuk organ tertentu untuk membuka jendela perbesaran 2D penampang melintang, seperti animasi gerak peristaltik kerongkongan, lipatan dinding lambung, dan **Vili (jonjot usus halus)** yang memperluas bidang penyerapan sari makanan.

### Modul 3: *Simulator Perjalanan Makanan — Mekanis vs Kimiawi & Refleksi* (TP 4 & TP 5)

Fokus pada perbandingan langsung antara pencernaan mekanis dan kimiawi di setiap organ, dilanjutkan ruang refleksi pengamatan terpandu.

* **Simulasi Perjalanan Bolus (*End-to-End Digestive Tracker*):**
  * Siswa memilih sampel makanan (mis. *Roti + Telur + Mentega*) lalu menjalankan animasi 2D dari **Mulut $\rightarrow$ Kerongkongan $\rightarrow$ Lambung $\rightarrow$ Usus Halus $\rightarrow$ Usus Besar $\rightarrow$ Anus**.
  * **Dual-View Visualisasi 2D (Mekanis vs Kimiawi):**
    * **Panel Kiri — Pencernaan Mekanis (Perubahan Fisik):** Menampilkan animasi pengunyahan oleh gigi (seri, taring, geraham), gerak peristaltik meremas di kerongkongan, pengadukan otot dinding lambung (*kimus*), dan emulsifikasi fisik lemak oleh empedu. Ukuran bongkahan mengecil tanpa mengubah struktur molekul.
    * **Panel Kanan — Pencernaan Kimiawi (Perubahan Molekul oleh Enzim):** Menampilkan animasi rantai molekul 2D yang dipotong oleh ikon enzim spesifik pada $\text{pH}$ optimalnya:
      * *Mulut:* **Amilase/Ptialin** (amilum $\rightarrow$ maltosa).
      * *Lambung:* **$\text{HCl}$** (bunuh kuman & aktifkan pepsinogen), **Pepsin** (protein $\rightarrow$ pepton), **Renin** (mengendapkan kasein susu).
      * *Usus Halus (Getah Pankreas & Usus):* **Amilase** (amilum $\rightarrow$ glukosa), **Tripsin** (pepton $\rightarrow$ asam amino), **Lipase** (lemak $\rightarrow$ asam lemak + gliserol), dibantu **Cairan Empedu** dari hati.
  * **Eksperimen *What-If*:** Siswa dapat mematikan sementara 1 mekanisme (mis. *tidak mengunyah dengan baik / mekanis dilewati* atau *enzim lipase tidak aktif*) untuk melihat dampaknya terhadap kecepatan pemecahan dan penyerapan di vili usus halus.
* **Ruang Refleksi Pengamatan (*Guided Observation & Reflection Journal* — TP 5):**
  * Setelah mengamati proses di minimal 3 organ, siswa membuka **Jurnal Refleksi Pengamatan** (non-kuis, tidak ada penalti salah/benar):
    1. **Tabel Ringkasan Otomatis:** Membandingkan kolom *Organ | Proses Mekanis | Enzim & Proses Kimiawi | Perubahan Bentuk Zat*.
    2. **Pemantik Refleksi Terpandu:** 3 pertanyaan reflektif singkat (dengan opsi pilih *tag* konsep + ketik catatan singkat 1–2 kalimat), misalnya:
       * *"Mengapa makanan tetap perlu dikunyah secara mekanis jika sudah ada enzim kimiawi di mulut dan lambung?"*
       * *"Bagian proses pencernaan mana yang paling baru kamu pahami hari ini, dan bagian mana yang ingin kamu amati ulang?"*
    3. **Ekspor Jurnal:** Siswa dapat mengunduh catatan pengamatan dan refleksinya dalam format teks/PDF sebagai bahan diskusi kelas bersama guru.

### Modul 4: *Klinik Gangguan & Perawatan Pencernaan* (TP 3 & TP 6)

Fokus pada eksplorasi gangguan/penyakit pencernaan serta simulasi pengelolaan gaya hidup untuk merawat kesehatan sistem pencernaan.

* **Sub-Modul 4A — Explorer Gangguan & Penyakit Pencernaan (TP 3):**
  Siswa memilih 1 dari 7 kondisi untuk mengamati perubahan ilustrasi 2D langsung pada organ, penyebab utama, dan gejalanya:
  1. **Maag / Gastritis & Tukak Lambung:** Iritasi/luka pada mukosa lambung akibat pola makan tidak teratur, asam lambung berlebih, atau infeksi *Helicobacter pylori*.
  2. **Diare:** Peradangan/infeksi bakteri/virus pada saluran cerna sehingga penyerapan air di usus besar terganggu (feses encer & risiko dehidrasi).
  3. **Konstipasi (Sembelit):** Gerak peristaltik usus besar melambat dan penyerapan air berlebih akibat kurang serat & kurang minum.
  4. **Apendisitis (Usus Buntu):** Peradangan dan pembengkakan pada umbai cacing akibat sumbatan kotoran/infeksi.
  5. **Karies Gigi:** Pengikisan email gigi akibat asam dari sisa makanan manis dan bakteri mulut.
  6. **Hepatitis:** Peradangan sel hati yang mengganggu produksi empedu dan detoksifikasi.
  7. **Obesitas / Malnutrisi (Gizi Kurang):** Ketidakseimbangan asupan energi & nutrisi jangka panjang.
* **Sub-Modul 4B — *Digestive Care Simulator* (TP 6):**
  Panel simulasi kebiasaan harian dengan *time-lapse* (Minggu 1 $\rightarrow$ Bulan 3) di mana siswa mengatur 6 tuas perawatan sistem pencernaan:
  * **Pola & Jadwal Makan** (teratur vs sering melewatkan sarapan/makan larut).
  * **Keseimbangan Serat & Gizi** (sayur/buah cukup vs dominan makanan ultra-proses/tinggi gula).
  * **Asupan Air Putih** ($< 1\text{ L}$ s.d. $2\text{–}2{,}5\text{ L/hari}$).
  * **Kebiasaan Mengunyah** (pelan & halus vs terburu-buru).
  * **Kebersihan Makanan & Cuci Tangan** (higienis vs jajanan terbuka tanpa cuci tangan).
  * **Kebersihan Mulut & Aktivitas Fisik** (sikat gigi rutin & bergerak aktif).
  * *Output Visual:* Menampilkan transisi ilustrasi kondisi mukosa lambung, kelancaran gerak usus besar, keseimbangan mikrobiota usus, serta **Panduan Perawatan Personal** berdasarkan kombinasi kebiasaan yang diuji.

## 4. Spesifikasi UI/UX (Fullscreen 2D Canvas & Floating HUD)

Simulasi menggunakan arsitektur **100% Fullscreen Viewport ($100\text{vw} \times 100\text{vh}$)** tanpa *sidebar* permanen agar diagram anatomi saluran pencernaan, meja uji reagen, dan tampilan *Split-View Mekanis vs Kimiawi* tampil lega di laptop, tablet, maupun Smartboard.

* **Fullscreen Interactive 2D Canvas (Layer Dasar — 100% Layar):**
  * Latar laboratorium terang bersih (*Light-Mode* `#F8FAFC`) dengan ilustrasi vektor 2D berkontras tinggi (*clean flat-vector* dengan garis tepi tegas) agar warna perubahan reagen, partikel enzim, dan lapisan organ terlihat jelas di proyektor kelas.
  * Mendukung interaksi langsung di kanvas: *drag & drop* makanan ke piring/mulut, teteskan pipet reagen, *pan/zoom* diagram anatomi 2D, dan klik langsung pada organ/kelenjar.
* **Top-Left Floating Pill:** Navigasi 4 Modul (`Nutrisi`, `Anatomi`, `Mekanis vs Kimiawi`, `Gangguan & Perawatan`) + sub-pilihan mode aktif.
* **Top-Right Floating Cluster:** Tombol **Filter Saluran/Kelenjar**, **Jurnal Refleksi**, **Reset**, **Fullscreen**, dan **Hide/Show HUD** (ikon mata untuk tampilan presentasi guru yang bersih).
* **Right Floating Inspector Card (*On-Demand & Collapsible*, maks. $330\text{ px}$):**
  * Menampilkan Kartu Fungsi Nutrisi (Modul 1), detail struktur organ/kelenjar (Modul 2), panel kontrol enzim & *What-If* (Modul 3), atau tuas perawatan harian (Modul 4).
  * Permukaan *frosted glass* putih semi-transparan (`rgba(255, 255, 255, 0.88)`, `backdrop-filter: blur(12px)`), *safe-area margin* $16\text{–}24\text{ px}$ dari tepi layar, serta otomatis berubah menjadi *Bottom Sheet* pada tablet potret.
* **Bottom-Center Floating Dock:** Kontrol simulasi kontekstual (`Play / Pause Perjalanan Bolus`, `Kecepatan 0.5x / 1x / 2x`, *timeline* organ `Mulut -> Lambung -> Usus Halus -> Usus Besar`, atau `Toggle Split-View Mekanis/Kimiawi`).

## 5. Spesifikasi Teknis & Struktur Data

### Stack & Engine Rekomendasi (100% 2D Ringan)

* **Frontend:** React + TypeScript + Tailwind CSS.
* **Visualisasi & Animasi 2D:** **Layered Interactive SVG** (untuk anatomi organ & filtrasi lapisan yang tajam di semua resolusi) + **HTML5 Canvas 2D / Framer Motion** (untuk animasi partikel enzim, tetesan reagen, dan gerak peristaltik agar stabil $60\text{ FPS}$ bahkan di Chromebook sekolah spesifikasi rendah).
* **Penyimpanan Lokal:** `localStorage` untuk menyimpan hasil tabel uji nutrisi dan catatan **Jurnal Refleksi Pengamatan** siswa, disertai tombol ekspor PDF/teks untuk diskusi kelas.

### Struktur Data Proses Pencernaan (JSON Schema Ringkas)

```json
{
  "module_id": "IPA-SMP-PENCERNAAN-2D",
  "digestive_stages": [
    {
      "organ": "Mulut",
      "category": "saluran_pencernaan",
      "accessory_gland": "Kelenjar Ludah",
      "mechanical_process": "Pengunyahan makanan oleh gigi dan pengadukan oleh lidah membentuk bolus.",
      "chemical_process": {
        "enzyme": "Amilase (Ptialin)",
        "substrate": "Amilum (Karbohidrat kompleks)",
        "product": "Maltosa (Gula sederhana)",
        "optimal_ph": 7.0
      }
    },
    {
      "organ": "Lambung",
      "category": "saluran_pencernaan",
      "accessory_gland": "Kelenjar Dinding Lambung",
      "mechanical_process": "Pengadukan dan peremasan makanan oleh otot polos dinding lambung membentuk kimus.",
      "chemical_process": {
        "enzymes": [
          { "name": "Pepsin", "substrate": "Protein", "product": "Pepton" },
          { "name": "Renin", "substrate": "Kaseinogen susu", "product": "Kasein (mengendap)" }
        ],
        "acid": "HCl (membunuh kuman & mengaktifkan pepsinogen)",
        "optimal_ph": 2.0
      }
    }
  ]
}
```