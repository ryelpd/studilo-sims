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


## PD2131A - Implementasi Simulasi Sejarah & Warisan Budaya Daerah (JejakDaerah 2D)
- Membangun simulasi IPS Kelas V SD di `jejakdaerah-2d/` mencakup Peta Sejarah Nusantara fullscreen, Museum Budaya, Dulu vs Kini (slider tirai interaktif), Simulator Pelestarian 30 Tahun, dan Buku Cerita 4 Panel.
- Menggunakan aset 1K Gemini Nano Banana 3 dan Studilo Paper UI/UX, serta terverifikasi lulus 5/5 unit test Vitest, build produksi Vite, dan browser E2E QA.

## PD2131A - Implementasi Simulasi Harmoni dalam Ekosistem (EkoLab 2D)
- Membangun laboratorium IPAS Kelas V SD di `ekolab-2d/` untuk 4 ekosistem (`Sawah`, `Hutan Hujan`, `Sungai`, `Terumbu Karang`) lengkap dengan 84 aset 1K Gemini Nano Banana 3 (`EcosystemDiorama25D.tsx`, `EcosystemModule.tsx`, `FoodWebModule.tsx`, `EnergyFlowModule.tsx`, `EnergyDiagramModule.tsx`).
- Menerapkan kartu kertas sobek & buku catatan spiral (`index.css`), modal detail trofik, serta terverifikasi lulus 12/12 unit test Vitest (`ecosystemEngines.test.ts`), build Vite, dan browser E2E QA.

## PD2131A - Implementasi Simulasi Letak Negara Indonesia & Zamrud Khatulistiwa (NusaLab 2D)
- Membangun laboratorium IPAS Kelas V SD di `nusalab-2d/` dengan peta Leaflet *edge-to-edge* (`LeafletNusaMap.tsx`), Planet Bumi 3D Three.js (`PlanetGlobeView.tsx`), Lab Zamrud Khatulistiwa & Simulator Angin Muson (`EquatorClimateModule.tsx`), 5 Bentang Alam (`TerrainLivelihoodModule.tsx`), serta Studio Analisis Masyarakat (`SocietyAnalysisModule.tsx`).
- Menggunakan 34 aset 1K Gemini Nano Banana 3 tanpa SVG generated dan terverifikasi lulus 5/5 unit test Vitest (`nusalabEngines.test.ts`), build Vite, dan browser E2E QA.


## PD2131A - Implementasi Simulasi Rasio, Rasio Satuan & Proporsi (RasioLab 3D)
- Membangun laboratorium Matematika Kelas VI SD di `rasiolab-3d/` dengan studio PBR Three.js + `THREE.InstancedMesh` (`SceneViewport.tsx`, `CompareTrayScene.tsx`, `BeakerCafeScene.tsx`, `UnitRateScene.tsx`, `ProportionStudioScene.tsx`) dan Paper HUD (`RatioHud.tsx`).
- Mengintegrasikan 6 model 3D `.glb` dari Tripo Studio (`fruit_apple.glb`, `fruit_orange.glb`, `mini_bicycle.glb`, `mini_scooter.glb`, `miniature_school_park.glb`, `kue_klepon.glb` via `TripoModel.tsx` + `MeshoptDecoder`) serta 18 aset 2D 1K Nano Banana 3 (4 avatar ekspresif & 14 stiker RGBA).
- Terverifikasi lulus 4/4 unit test Vitest (`rasiolabEngines.test.ts`), `tsc --noEmit`, dan build produksi Vite.

## PD2131A - Implementasi Simulasi Siklus & Penghematan Air (TirtaLab 3D)
- Membangun simulasi IPAS Kelas V SD di `tirtalab-3d/` dengan diorama 3D PBR siklus air, dampak aktivitas manusia, kekeringan, dan konservasi air serta label kertas (`Label3D.tsx`) dan Paper HUD ramah anak SD.

## PD2131A - Implementasi Simulasi Sifat Cahaya, Bayangan & Warna (CahayaLab 3D)
- Membangun laboratorium IPAS Kelas V SD di `cahayalab-3d/` mencakup eksplorasi sifat cahaya, pembentukan bayangan, penguraian warna, dan pemanfaatannya dengan tekstur PBR Nano Banana 3.

## PD2131B - Integrasi Portal Terpadu & Perbaikan Build Windows (build-all.mjs & sims.config.json)
- Memperbarui `scripts/build-all.mjs` agar mendukung eksekusi `npm` dan `.bin/*.cmd` di Windows (`shell: process.platform === 'win32'`) serta mendaftarkan `ekolab-2d`, `jejakdaerah-2d`, `nusalab-2d`, `tirtalab-3d`, dan `rasiolab-3d` ke `sims.config.json`.
- Memperbaiki `assetUrl()` berbasis `import.meta.env.BASE_URL` di `nusalabData.ts` dan mem-build ulang portal terpadu `dist/index.html`.

## PD2131A - Implementasi Simulasi Karnaval Peluang & Eksplorasi Data SD (PeluangLab 3D)
- Membangun simulasi Matematika Kelas VI SD di `peluanglab-sd-3d/` dengan studio PBR Three.js (`GachaMachineScene.tsx`, `CarnivalWheelDuelScene.tsx`, `DiceRaceScene.tsx`, `WahanaDesignerScene.tsx`) dan Paper HUD (`PeluangHud.tsx`).
- Mengintegrasikan 18 stiker transparan 256×256 PNG (3 tema: *Hewan Nusantara*, *Jajanan Pasar*, *Planet & Roket*), modal **Diagram & Laporan** 3 format (*Tabel Frekuensi Turus*, *Piktogram*, *Diagram Batang*), serta ekspor Poster PNG, Cetak/PDF, dan JSON.
- Terverifikasi lulus 4/4 unit test Vitest (`peluangEngines.test.ts`), `tsc --noEmit && vite build`, serta terdaftar di `sims.config.json` dan ter-bundle ke portal (`dist/index.html`).

## PD2131B - Penyempurnaan UI Paper HUD, Animasi 3D PBR & Terminologi Edukatif (PeluangLab 3D)
- Menyamakan tipografi tulisan tangan `Kalam` (`.font-hand`), memperbaiki posisi `.paper-tape`, mengganti seluruh `<select>` bawaan dengan `PaperDropdown` kustom, serta merapikan layout responsif HUD atas dan dock bawah agar tidak tumpang tindih di layar sempit (`PeluangHud.tsx`, `index.css`).
- Meninggikan poros roda putar di `PrizeWheel.tsx` (`HUB_Y = 2.9`) dan memperhalus animasi lempar dadu/koin di `Tumble.tsx` dengan fase angkat sebelum dilempar.
- Memperbarui istilah Modul 2 menjadi bahasa edukatif ramah siswa SD (*2. Roda Putar*, *Bandingkan Stan*, *Uji Banding*).

## PD2131A - Implementasi Simulasi Pecahan & Desimal 3D PBR (PecahLab 3D)
- Membangun laboratorium Matematika Kelas VI SD di `pecahlab-3d/` dengan studio PBR Three.js + meja lab oak (`LabTable.tsx`, `SceneViewport.tsx`) dan Paper HUD (`PecahHud.tsx`).
- Mencakup 4 modul interaktif: Penjumlahan & Pengurangan Pecahan (`AddSubScene.tsx`), Perkalian Pecahan × Bilangan Asli (`MultiplyScene.tsx`), Pembagian Pecahan & Asli (`DivideScene.tsx`), serta Konverter Persepuluhan & Garis Bilangan Desimal (`DecimalScene.tsx`).
- Terverifikasi lulus 4/4 unit test Vitest (`rationalEngine.test.ts`), `tsc --noEmit && vite build`, serta terdaftar di `sims.config.json` dan ter-bundle ke portal (`dist/index.html`).

## PD2131A - Implementasi Simulasi Bilangan Cacah & Uang hingga 1.000.000 (JutaLab 2D)
- Membangun laboratorium Matematika Kelas VI SD di `jutalab-2d/` mencakup 4 modul interaktif (`PlaceValueCanvas.tsx`, `CompareOrderCanvas.tsx`, `ComposeMoneyCanvas.tsx`, `OperationsCanvas.tsx`) dan Paper HUD (`JutaHud.tsx`).
- Dilengkapi engine ejaan Bahasa Indonesia & nilai tempat (`terbilang.ts`), generator langkah bersusun/porogapit/model luas (`operationTrace.ts`), 16 stiker transparan PNG (`public/assets/stickers/`), serta ekspor PNG, Cetak/PDF, dan JSON.
- Terverifikasi lulus 4/4 unit test Vitest (`numberLab.test.ts`), `tsc --noEmit && vite build`, serta terdaftar di `sims.config.json` dan ter-bundle ke portal (`dist/index.html`).

## PD2131A - Implementasi Simulasi Pengukuran & Pengolahan Data 3D (DataLab 3D)
- Membangun laboratorium Matematika Kelas V SD di `datalab-3d/` dengan studio 3D PBR Three.js (`SceneRoot.tsx`, `Studio.tsx`, `Bench.tsx`) dan alat peraga pengukuran & pengolahan data (`Balance.tsx`, `Cylinder.tsx`, `Ruler.tsx`, `Bar.tsx`, `Board.tsx`, `Sorter.tsx`).
- Terdaftar di `sims.config.json` (`datalab-3d`) dan terintegrasi dengan aset tekstur PBR di `datalab-3d/public/`.

## PD2131A - Implementasi Simulasi Perubahan pada Diriku (TumbuhLab 2D)
- Membangun simulasi IPAS Kelas V SD di `tumbuhlab-2d/` bertema pertumbuhan dan perkembangan manusia dengan alur cerita interaktif (`Story.tsx`, `Guide.tsx`, `data.ts`) serta aset ilustrasi di `tumbuhlab-2d/public/`.
- Terdaftar di `sims.config.json` (`tumbuhlab-2d`) dengan tipografi Paper UI (`@fontsource/kalam`, `@fontsource/nunito`).

## PD2131A - Implementasi Simulasi Sistem Pencernaan & Nutrisi (CernaLab 2D)
- Membangun laboratorium IPAS Kelas VI SD di `cernalab-2d/` mencakup simulasi pencernaan makanan (`Digestion.tsx`), konsultasi nutrisi & klinik (`Clinic.tsx`), serta pemutar alur interaktif (`Player.tsx`, `data.ts`).
- Menggunakan tipografi Paper UI (`@fontsource/kalam`, `@fontsource/nunito`) dengan konfigurasi Vite + Tailwind CSS v4.

## PD2131A - Implementasi Simulasi Sejarah Perjuangan & Kemerdekaan Indonesia (MerdekaLab 2D)
- Membangun simulasi IPAS Kelas VI SD di `merdekalab-2d/` mencakup peta atlas & perjanjian (`Atlas.tsx`, `TreatyMap.tsx`, `islands.json`), taktik & sketsa pertempuran (`Tactic.tsx`, `BattleSketch.tsx`), linimasa sejarah (`Timeline.tsx`), serta alur cerita (`Story.tsx`, `history.ts`).
- Dilengkapi dukungan ekspor/manipulasi PDF (`pdf-lib`) dan tipografi Paper UI (`@fontsource/kalam`, `@fontsource/nunito`).
