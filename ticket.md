# Daftar Ticket

## PD2131B - Perbaikan Animasi Tuas Pompa Otomatis BaroFluid 3D
- Memperbaiki animasi gerak tuas pompa hidrolik otomatis pada `barofluid-3d/src/components/three/scenes/HydroScene.tsx`.

## PD2131A - Konfigurasi Wrangler & Deploy Multi-Simulasi ke Cloudflare
- Menambahkan konfigurasi `wrangler.jsonc` pada proyek `barofluid-3d`, `biohierarchy-lab`, `materilab-3d`, `optikalab-3d`, dan `vibrawave-lab-3d` untuk kebutuhan deployment Cloudflare.

## PD2131A - Implementasi Simulasi Sistem Ekskresi 3D (ExcretaLab 3D) dengan Aset Nano Banana 3
- Membangun simulasi interaktif 3D sistem ekskresi manusia (paru-paru, ginjal/nefron, kulit, dan hati) di `excretalab-3d/`.
- Memaksimalkan generasi aset visual menggunakan Gemini Nano Banana 3 serta memperbaiki jalur aliran udara, filtrasi nefron/albuminuria, urine, keringat-suhu, dan fungsi tombol HUD.

## PD2131A - Implementasi Simulasi Usaha, Energi & Pesawat Sederhana (MekanoLab 3D)
- Membangun simulasi PBR 3D realistis untuk materi usaha, energi, katrol, tuas, bidang miring, dan roda berporos di `mekanolab-3d/`.
- Memoles model PBR, rantai/tali katrol, indikator gaya, dan animasi pengembalian troli agar mulus.

## PD2131A - Implementasi Simulasi Geometri Lingkaran 2D & 3D (SirkelLab)
- Membangun laboratorium geometri lingkaran 2D & 3D di `sirkellab/` (unsur lingkaran, pembuktian $\pi$, juring/tembereng, serta konteks roda, pizza, wiper, dan jam).
- Memperbaiki tampilan angka penggaris agar tidak tertarik (*stretched*), merapikan HUD responsif untuk resolusi `< 1920px`, serta memoles model roda, pizza, wiper, dan jam.

## PD2131A - Implementasi & Deploy Simulasi Bangun Ruang & Faktor Skala (RuangLab 3D)
- Membangun simulasi 3D interaktif di `ruanglab-3d/` yang mencakup modul Anatomi & Garis Istimewa (`AnatomyScene.tsx`), Jaring-Jaring & Luas (`NetScene.tsx`), Pembuktian Volume & Archimedes (`VolumeScene.tsx`), Faktor Skala (`ScaleScene.tsx`), dan Kontekstual (`RealWorldScene.tsx`).
- Menambahkan 19 unit test (`solidEngine.test.ts` & `netBuilder.test.ts`) yang seluruhnya lulus (`vitest run`) serta men-deploy aplikasi ke Cloudflare Pages (`https://ruanglab-3d.pages.dev`).

## PD2131A - Integrasi Rumus LaTeX (KaTeX) pada HUD dan Label 3D RuangLab 3D
- Menambahkan komponen `KatexMath.tsx` dan mengonversi rumus matematika di seluruh modul `RuangHud.tsx` menjadi rendering KaTeX.
- Meng-upgrade `LabLabel.tsx` menggunakan `@react-three/drei` `<Html>` + KaTeX dengan ukuran font `15–24px` dan `white-space: nowrap` agar pangkat, pecahan, dan $\pi$ di scene 3D tampil tajam tanpa terpotong.

## PD2131B - Perbaikan Logika Tuang Cairan, Jaring-Jaring Datar & Poles Model 3D RuangLab 3D
- Memperbaiki bug kenaikan ganda (`0 -> 2/3`) akibat efek samping di `React StrictMode` pada `RuangContext.tsx` menggunakan `pourAnimRef` dan `archAnimRef`.
- Memperbaiki orientasi `CylinderNet` dan `ConeNet` di `NetScene.tsx` agar terbuka mendatar di atas lantai (`XZ` plane) dengan garis tepi yang tegas.
- Memoles `VolumeScene.tsx` (penyangga tripod baja 3D, penanda `1/3–3/3` poligonal, aliran cairan `TubeGeometry`, dan meniskus air) serta model 3D di `RealWorldScene.tsx` (kardus kemasan, tenda & atap limas, tandon/kaleng, topi kerucut & es krim cone, serta bola tenis dalam tabung).


## PD2131B - Sinkronisasi Dependensi & Verifikasi Build/Test 9 Proyek Simulasi
- Menginstal seluruh dependensi npm pada `digest-lab`, `kongrulab-2d`, `linearlab-2d`, `materilab-2d`, `peluanglab-2d`, `respirolab-2d`, dan `transgeolab-2d` pasca `git pull`.
- Memverifikasi `npm test` dan `npm run build` pada 9 proyek (`kongrulab-2d` 74/74, `linearlab-2d` 81/81, `materilab-2d` 83/83, `peluanglab-2d` 58/58, `respirolab-2d` 62/62, `transgeolab-2d` 51/51, `excretalab-3d` 5/5, `ruanglab-3d` 19/19, serta build `digest-lab`) dengan hasil seluruhnya lulus.

## PD2131B - Penyelarasan Nama Konten, Status & Progress Simulasi di Sheet CP SMP dan 16 Proyek
- Memperbarui kolom `NAMA KONTEN` (nama deskriptif tanpa kode proyek), `STATUS` (`Staging`), dan `PROGRESS (%)` (`100%` format `0%`) untuk 15 simulasi di Google Sheet `CP SMP`.
- Menyelaraskan `<title>` pada `index.html`, `public/manifest.webmanifest`, serta header HUD di 16 proyek simulasi (`biohierarchy-lab` hingga `peluanglab-2d`), terverifikasi `npx tsc --noEmit` pada 14 proyek dan ter-push di commit `aaaaf03`.

## PD2131A - Implementasi Simulasi Hierarki Kehidupan: Sel hingga Organisme (BioHierarchy Lab)
- Membangun simulasi interaktif organisasi kehidupan dari sel, jaringan, organ, sistem organ, hingga organisme di `biohierarchy-lab/`.
- Dilengkapi modal laporan praktikum (`LabReportModal.tsx`) dan penyimpanan progres lokal (`LabContext.tsx`).

## PD2131A - Implementasi Simulasi Pemantulan, Pembiasan Cahaya & Alat Optik (OptikaLab 3D)
- Membangun simulasi 3D interaktif cahaya dan alat optik (cermin, lensa, koreksi mata, periskop, dan bangku optik bebas) di `optikalab-3d/`.
- Menyediakan panel praktikum (`FreeBenchPanel.tsx`, `EyeCorrectionPanel.tsx`, `OpticsHud.tsx`) serta ekspor tabel pengamatan (`DataLogModal.tsx`).

## PD2131A - Implementasi Simulasi Getaran, Gelombang & Resonansi Bunyi (VibraWave Lab 3D)
- Membangun simulasi PBR 3D realistis untuk materi getaran, gelombang, dan bunyi di `vibrawave-lab-3d/` beserta synthesizer audio Web Audio API (`soundEngine.ts`).
- Dilengkapi HUD kontrol (`VibraHud.tsx`), engine fisika analitik (`waveEngine.ts`), dan ekspor data pengamatan (`DataLogModal.tsx`).

## PD2131A - Implementasi Simulasi Tekanan Zat, Fluida & Hukum Pascal (BaroFluid 3D)
- Membangun simulasi PBR 3D realistis untuk tekanan zat padat, fluida statis (Pascal/Archimedes/bejana berhubungan), dan bio-fluida di `barofluid-3d/`.
- Menyediakan engine analitik (`fluidEngine.ts`), kontrol HUD (`BaroHud.tsx`), dan log pengamatan (`DataLogModal.tsx`).

## PD2131A - Implementasi Simulasi Klasifikasi Unsur, Senyawa & Campuran 3D (MateriLab 3D)
- Membangun simulasi PBR 3D interaktif untuk partikel unsur, senyawa, campuran, serta pemisahan campuran di `materilab-3d/`.
- Menyediakan engine kimia (`chemistryEngine.ts` + unit test), kontrol HUD (`MateriHud.tsx`), dan laporan pengamatan (`DataLogModal.tsx`).

## PD2131A - Implementasi Simulasi Nutrisi & Sistem Pencernaan Manusia (DigestiLab)
- Membangun simulasi interaktif 2D nutrisi piring makan, anatomi organ pencernaan, simulasi enzim pencernaan, dan klinik gangguan pencernaan di `digest-lab/`.
- Dilengkapi jurnal refleksi (`ReflectionJournalModal.tsx`) serta aset anatomi berlapis (`anatomy-layers/`, `food-layers/`).

## PD2131A - Implementasi Simulasi Klasifikasi Unsur, Senyawa & Campuran 2D (MateriLab 2D)
- Membangun laboratorium interaktif 2D layar penuh untuk partikel, senyawa, campuran, dan teknik pemisahan di `materilab-2d/`.
- Dilengkapi 83 unit test yang seluruhnya lulus serta fitur ekspor tabel pengamatan CSV/cetak (`recordsStore.ts`).

## PD2131A - Implementasi Simulasi Mekanisme Pernapasan & Kapasitas Paru (RespiroLab 2D)
- Membangun laboratorium interaktif 2D sistem pernapasan manusia (anatomi, spirometer, difusi alveolus, dan klinik paparan) di `respirolab-2d/`.
- Dilengkapi 62 unit test (`breath.test.ts`, `difusi.test.ts`, `paparan.test.ts`, `spiro.test.ts`) yang seluruhnya lulus serta ekspor spirogram PNG dan CSV.

## PD2131A - Implementasi Simulasi Grafik & Penyelesaian SPLDV (LinearLab 2D)
- Membangun laboratorium interaktif 2D Sistem Persamaan Linear Dua Variabel (SPLDV) di `linearlab-2d/`.
- Dilengkapi 81 unit test yang seluruhnya lulus serta modul metode grafik, substitusi, eliminasi, dan pemodelan kontekstual (`LinearHud.tsx`).

## PD2131A - Implementasi Simulasi Translasi, Refleksi, Rotasi & Dilatasi (TransGeoLab 2D)
- Membangun laboratorium transformasi geometri 2D (translasi, refleksi, rotasi, dilatasi, dan komposisi batik/biliar/denah/robot) di `transgeolab-2d/`.
- Dilengkapi 51 unit test (`composition.test.ts`, `scenarios.test.ts`, `transform.test.ts`) yang seluruhnya lulus (`GeoHud.tsx`).

## PD2131A - Implementasi Eksplorasi Kekongruenan Segitiga & Segi Empat (KongruLab 2D)
- Membangun laboratorium kekongruenan bangun datar dan sifat segi empat istimewa di `kongrulab-2d/` (`IstimewaScene.tsx`, `KonstruksiScene.tsx`, `SegiEmpatScene.tsx`, `SyaratScene.tsx`).
- Dilengkapi 74 unit test (`geom.test.ts`, `istimewa.test.ts`, `segiEmpat.test.ts`, `syarat.test.ts`) yang seluruhnya lulus.

## PD2131A - Implementasi Simulasi Percobaan Acak & Peluang Empiris (PeluangLab 2D)
- Membangun laboratorium peluang dan percobaan acak di `peluanglab-2d/` mencakup ruang sampel, peluang teoretis, frekuensi relatif, dan statistika.
- Dilengkapi 58 unit test yang seluruhnya lulus serta fitur ekspor CSV dan PNG (`RelatifPanel.tsx`, `StatistikaPanel.tsx`, `TeoretisPanel.tsx`).
