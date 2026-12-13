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
