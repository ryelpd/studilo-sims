# MerdekaLab 2D

Simulasi IPAS kelas VI dengan lini masa, peta perjuangan, perundingan dan studio cerita. Buka ikon informasi untuk sumber pembelajaran.

## Menjalankan

Gunakan Node.js 24 dan npm. Jalankan `npm ci`, lalu `npm run dev` untuk pengembangan di port 5224. Untuk mode offline, jalankan `npm run build` diikuti `npm run preview -- --port 5225`. Buka halaman satu kali sampai service worker aktif. Untuk hosting statis gunakan seluruh direktori dist melalui HTTPS atau localhost.

## Catatan untuk guru

- Gunakan tombol arah kiri dan kanan untuk berpindah peristiwa atau panel di panggung. Esc menutup tampilan khusus.
- Gambar merupakan ilustrasi. Naskah adalah transkripsi pembelajaran dengan penyorotan perbedaan utama.
- Peta menggunakan garis pantai modern. Lapisan historis menyederhanakan garis demarkasi dan kelompok pulau untuk menunjukkan perubahan relatif. Peta tidak digunakan untuk menghitung luas wilayah.
- Satu draf per profil browser dan alamat situs tersimpan di localStorage. Ekspor PNG atau PDF sebelum berganti perangkat. Reset hanya mengatur tampilan.

## Aset dan atribusi

- Lukisan, potret dan stiker dibuat dengan ImageGen untuk simulasi ini. Ikon antarmuka dari Lucide. Huruf Kalam dan Nunito dibundel melalui Fontsource.
- Data peta publik [Natural Earth 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) dikonversi ke jalur SVG di src/islands.json. Proyeksi x = (bujur − 93) × 20, y = (7 − lintang) × 20.
- Daftar rujukan sejarah tersedia di src/main.tsx dan di menu informasi.

