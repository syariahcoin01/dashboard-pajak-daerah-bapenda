# Dashboard Analitik Pajak Daerah – Buku Kerja Latihan Bapenda (PWA v7)

**Penyusun:** Dr. R. A. E. Virgana Targa Sapanji, S.Kom., M.T.  
**Afiliasi:** Program Studi Sistem Informasi, Universitas Widyatama  
**Keperluan:** Materi Pelatihan Pengolahan Data dan Data Analytic

> ⚠️ **Catatan data:** Seluruh data dalam dashboard ini bersifat **SINTETIS** untuk keperluan latihan (Provinsi "XYZ", wilayah & perusahaan fiktif) dan **tidak mewakili kondisi riil**.

## Modul
1. Ringkasan Eksekutif
2. Kualitas & Pembersihan Data
3. Objek & Kepatuhan PKB
4. Tunggakan & Prioritas Penagihan
5. Kanal & Ketepatan Bayar
6. Transaksi Harian & Evaluasi Insentif
7. Simulasi Kebijakan (What-if)
8. PBBKB per WAPU & Sektor
9. Potensi PAP & PAB
10. Target & Realisasi Pajak
11. Metodologi, Regulasi & Kamus

## Fitur
- Animasi data dengan putar/jeda/geser waktu
- Narasi suara bahasa Indonesia mode Ringkas/Lengkap yang otomatis per halaman
- Peta skematik wilayah
- Filter & klik-grafik-untuk-filter
- Simulasi what-if dengan slider
- Pencarian global + profil objek
- Unduh CSV & PNG
- Link berbagi yang menyimpan filter
- Daftar istilah di kaki halaman
- Foto Kalimantan Selatan (Wikimedia Commons, CC BY-SA)
- Muat file .xlsx sendiri
- PWA offline

## Menjalankan secara lokal
```bash
python3 -m http.server 8000
```
Lalu buka http://localhost:8000 di browser.

## Catatan Teknis

Dashboard offline untuk menganalisis seluruh sheet *Buku Kerja Latihan Bapenda* (README, wp_pkb_kotor, wp_pkb_bersih, pbbkb_wapu, potensi_pap_pab, transaksi_harian, realisasi_bulanan, kamus_wilayah).

### Menjalankan
- **Cepat:** buka `index.html` langsung di Chrome/Edge/Firefox (semua fitur analisis berjalan).
- **Sebagai PWA (bisa di-install & offline):** sajikan folder ini lewat HTTPS atau localhost, mis.
  `python -m http.server 8080` → buka `http://localhost:8080` → menu browser → *Install app*.

### Halaman
1. Ringkasan Eksekutif  2. Kualitas & Pembersihan Data  3. Objek & Kepatuhan PKB (peta)
4. Tunggakan & Prioritas Penagihan  5. Kanal & Ketepatan Bayar  6. Transaksi Harian & Evaluasi Insentif
7. Simulasi Kebijakan (what-if)  8. PBBKB per WAPU & Sektor  9. Potensi PAP & PAB (peta)
10. Target & Realisasi  11. Metodologi, Regulasi & Kamus

### Kontrol interaktif
- Filter wilayah/jenis/pemilik, sektor, WAPU, kanal; rentang tanggal (transaksi), bulan (PBBKB), tahun (realisasi)
- Klik grafik/peta/sel peta panas untuk drill-down (ditandai "⤵ klik untuk filter")
- Simulasi what-if dengan slider + 4 skenario cepat
- Segmen penagihan & ambang prioritas dapat diatur
- Pencarian global (tombol Cari atau "/") + profil objek & perusahaan
- Unduh grafik PNG, tabel CSV; link berbagi menyimpan posisi filter di URL (#halaman?param=…)

### Data
- Data bawaan tertanam di `data/workbook.js` (hasil konversi xlsx).
- Tombol **Muat .xlsx** membaca buku kerja lain berstruktur sama langsung di perangkat (SheetJS); tidak ada data yang dikirim ke server.

### Struktur
```
index.html, manifest.webmanifest, sw.js
css/styles.css
js/core.js (utilitas, statistik, chart, tabel, peta) · js/clean.js (model, pipeline cleaning, audit)
js/pages-a.js · pages-b.js · pages-c.js (halaman) · js/app.js (navigasi, tema, PWA)
vendor/ (Chart.js 4, chartjs-plugin-annotation 3, SheetJS 0.18.5) · data/workbook.js · icons/
```
Catatan: data latihan bersifat sintetis; rujukan regulasi diringkas dari sumber publik (Perda Kalsel 1/2024, UU 1/2022, PP 35/2023, program Bapenda Kalsel 2025–2026).

### Tampilan & foto
- Tema "Banua": teal sungai, biru Barito, emas, aksen motif sasirangan; mode terang/gelap.
- Banner tiap halaman & latar transparan memakai foto Kalimantan Selatan dari Wikimedia Commons (CC BY-SA, kredit tampil di banner dan di panel **Tampilan**). Foto dimuat saat online lalu di-cache service worker untuk offline.
- Panel **Tampilan** (ikon gambar di header): matikan/nyalakan foto, atur intensitas latar, atau pakai foto sendiri (disimpan lokal di IndexedDB, bekerja offline).

### Animasi data
Setiap modul 1–10 memiliki kartu **Animasi data** (diputar otomatis sekali saat terlihat) dengan tombol putar/jeda, mundur/maju satu langkah, penggeser waktu dengan penanda peristiwa, kecepatan 0,5×–4×, dan mode ulang. Panel samping menampilkan angka & narasi yang diperbarui setiap langkah.
1. Perjalanan penerimaan bulan demi bulan · 2. Pipeline pembersihan langkah demi langkah · 3. Kepatuhan wilayah (peta + peringkat) · 4. Bola salju piutang menurut umur · 5. Pergeseran kanal bayar · 6. Replay transaksi harian · 7. Sapuan diskon 0–50% · 8. Balapan WAPU · 9. Ekstensifikasi PAP/PAB bertahap · 10. Capaian kumulatif per jenis pajak

### Daftar istilah
Setiap halaman menampilkan daftar singkatan yang muncul di halaman itu (dideteksi otomatis) di bagian paling bawah.

### Narasi suara
Tombol pengeras suara pada setiap animasi menyalakan narasi berbahasa Indonesia (Web Speech API perangkat). Mode **Ringkas** (1–2 kalimat per langkah, untuk demo) atau **Lengkap** (termasuk angka panel samping, untuk belajar mandiri); kecepatan bicara dan pilihan suara dapat diatur (juga di panel Tampilan). Setiap animasi diawali penjelasan cara membaca grafik dan ditutup kesimpulan + rekomendasi. Animasi panjang (transaksi harian, ekstensifikasi PAP/PAB) hanya dinarasikan pada momen penting. Angka, Rupiah, persen, tanggal, dan singkatan otomatis diubah ke bentuk lisan.

Narasi otomatis: setelah klik pertama (layar pembuka "Mulai dengan narasi suara"), setiap halaman yang dibuka memutar animasi beserta narasinya otomatis. Perubahan filter/slider tidak memicu narasi ulang. Dapat dimatikan di menu Tampilan ("Putar narasi otomatis saat halaman dibuka").
