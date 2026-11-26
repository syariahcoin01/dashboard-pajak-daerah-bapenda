/* =========================================================
   glossary.js — Daftar singkatan otomatis di kaki setiap halaman.
   Memindai teks halaman yang sedang tampil, lalu menampilkan arti
   setiap singkatan yang benar-benar muncul di halaman tersebut.
   ========================================================= */
'use strict';
(function () {
  const G = [
    ['PKB', 'Pajak Kendaraan Bermotor'],
    ['BBNKB', 'Bea Balik Nama Kendaraan Bermotor'],
    ['PBBKB', 'Pajak Bahan Bakar Kendaraan Bermotor'],
    ['PAP', 'Pajak Air Permukaan'],
    ['PAB', 'Pajak Alat Berat'],
    ['MBLB', 'Mineral Bukan Logam dan Batuan (Opsen MBLB = opsen provinsi atas pajak MBLB kabupaten/kota)'],
    ['Opsen', 'pungutan tambahan pajak menurut persentase tertentu (opsen PKB 66% untuk kabupaten/kota)'],
    ['WAPU', 'Wajib Pungut (penyedia BBM yang memungut & menyetor PBBKB)'],
    ['WP', 'Wajib Pajak'],
    ['NJKB', 'Nilai Jual Kendaraan Bermotor'],
    ['NPA', 'Nilai Perolehan Air'],
    ['NIK', 'Nomor Induk Kependudukan'],
    ['UPPD', 'Unit Pelayanan Pendapatan Daerah'],
    ['Samsat', 'Sistem Administrasi Manunggal Satu Atap'],
    ['E-Samsat', 'Samsat elektronik (pembayaran PKB lewat kanal bank/daring)'],
    ['SIGNAL', 'Samsat Digital Nasional'],
    ['QRIS', 'Quick Response Code Indonesian Standard'],
    ['Bapenda', 'Badan Pendapatan Daerah'],
    ['PAD', 'Pendapatan Asli Daerah'],
    ['HKPD', 'Hubungan Keuangan antara Pemerintah Pusat dan Pemerintahan Daerah (UU 1/2022)'],
    ['UU', 'Undang-Undang'],
    ['PP', 'Peraturan Pemerintah'],
    ['Perda', 'Peraturan Daerah'],
    ['Kepgub', 'Keputusan Gubernur'],
    ['Pemprov', 'Pemerintah Provinsi'],
    ['Kalsel', 'Kalimantan Selatan'],
    ['Kab', 'Kabupaten'],
    ['kab/kota', 'kabupaten/kota'],
    ['SKPD', 'Surat Ketetapan Pajak Daerah'],
    ['STPD', 'Surat Tagihan Pajak Daerah'],
    ['SPTPD', 'Surat Pemberitahuan Pajak Daerah'],
    ['KUP', 'Ketentuan Umum dan Tata Cara Perpajakan'],
    ['SIPA', 'Surat Izin Pengambilan Air'],
    ['BPKB', 'Buku Pemilik Kendaraan Bermotor'],
    ['STNK', 'Surat Tanda Nomor Kendaraan Bermotor'],
    ['Nopol', 'Nomor Polisi (pelat kendaraan)'],
    ['nopol', 'nomor polisi (pelat kendaraan)'],
    ['SWDKLLJ', 'Sumbangan Wajib Dana Kecelakaan Lalu Lintas Jalan'],
    ['Ditlantas', 'Direktorat Lalu Lintas (Polda)'],
    ['BBM', 'Bahan Bakar Minyak'],
    ['SPBU', 'Stasiun Pengisian Bahan Bakar Umum'],
    ['PT', 'Perseroan Terbatas'],
    ['RSUD', 'Rumah Sakit Umum Daerah'],
    ['WA', 'WhatsApp'],
    ['SMS', 'Short Message Service (pesan singkat)'],
    ['YoY', 'Year-on-Year — dibanding periode yang sama tahun sebelumnya'],
    ['YTD', 'Year-to-Date — kumulatif sejak awal tahun'],
    ['HHI', 'Herfindahl–Hirschman Index — ukuran konsentrasi pangsa (> 2.500 = sangat terkonsentrasi)'],
    ['Gini', 'koefisien Gini — ukuran ketimpangan sebaran (0 = merata, 1 = terpusat)'],
    ['CV', 'Coefficient of Variation / koefisien variasi (simpangan baku ÷ rata-rata); pada nama badan usaha: Commanditaire Vennootschap'],
    ['IK95%', 'Interval Kepercayaan 95%'],
    ['p', 'p-value — peluang selisih terjadi kebetulan; < 0,05 = signifikan'],
    ['p-value', 'peluang selisih terjadi kebetulan; < 0,05 dianggap signifikan'],
    ['z-score', 'jarak suatu nilai dari rata-rata, dalam satuan simpangan baku'],
    ['P90', 'persentil ke-90'],
    ['pp', 'poin persentase (selisih antar-persentase)'],
    ['Δ', 'delta — selisih/perubahan'],
    ['Rp', 'Rupiah'],
    ['rb', 'ribu'],
    ['jt', 'juta'],
    ['M', 'miliar (pada nilai Rupiah)'],
    ['T', 'triliun (pada nilai Rupiah)'],
    ['th', 'tahun'],
    ['kL', 'kiloliter (1.000 liter)'],
    ['L', 'liter'],
    ['ID', 'identitas / kode pengenal'],
    ['N/A', 'not applicable — tidak berlaku'],
    ['XYZ', 'kode provinsi fiktif pada data latihan'],
    ['ABC', 'kode provinsi lain (fiktif) pada alamat pemilik'],
    ['S1', 'Segmen 1 penagihan — pengingat digital'],
    ['S2', 'Segmen 2 penagihan — penagihan aktif'],
    ['S3', 'Segmen 3 penagihan — jemput bola'],
    ['S4', 'Segmen 4 penagihan — verifikasi & pemutakhiran'],
    ['R01', 'kode aturan kualitas data (R01–R14; lihat katalog aturan)'],
    ['B01', 'kode uji audit aturan bisnis & regulasi (B01–B12)'],
    ['ISO 8601', 'standar format tanggal TTTT-BB-HH'],
    ['CSV', 'Comma-Separated Values — format tabel teks'],
    ['PNG', 'Portable Network Graphics — format gambar'],
    ['PDF', 'Portable Document Format'],
    ['PWA', 'Progressive Web App — aplikasi web yang dapat dipasang & berjalan offline'],
    ['HTTPS', 'protokol web terenkripsi'],
    ['CC BY-SA', 'lisensi Creative Commons Atribusi-BerbagiSerupa'],
    ['DAS', 'Daerah Aliran Sungai']
  ];
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const RX = G.map(([k, v]) => ({ k, v, re: new RegExp('(^|[^A-Za-z0-9À-ÿ_-])' + escRe(k) + '(?![A-Za-z0-9À-ÿ_])') }));
  // istilah yang hanya ditampilkan bila muncul sebagai satuan setelah angka (hindari salah deteksi)
  const UNIT = { M: /\d\s?M\b/, T: /\d\s?T\b/, L: /\d\s?\/?L\b|\/L\b/, th: /\d\s?th\b/, p: /\bp\s?(=|<)\s?\d|\bp-value\b/ };

  BK.renderGlossary = (main) => {
    if (!main) return;
    const old = main.querySelector('.glossary'); if (old) old.remove();
    const text = main.innerText || '';
    const found = RX.filter(g => UNIT[g.k] ? UNIT[g.k].test(text) : g.re.test(text));
    // gabungkan duplikat makna huruf besar/kecil (Nopol/nopol)
    const seen = new Set(), list = [];
    found.forEach(g => { const key = g.k.toLowerCase(); if (seen.has(key)) return; seen.add(key); list.push(g); });
    if (!list.length) return;
    list.sort((a, b) => a.k.localeCompare(b.k, 'id', { sensitivity: 'base' }));
    const f = document.createElement('footer');
    f.className = 'glossary';
    f.innerHTML = `<h4>Daftar istilah & singkatan di halaman ini</h4><dl>${list.map(g => `<div><dt>${BK.esc(g.k)}</dt><dd>${BK.esc(g.v)}</dd></div>`).join('')}</dl>`;
    main.appendChild(f);
  };
})();
