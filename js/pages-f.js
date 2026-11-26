/* =========================================================
   pages-f.js — Beranda (homepage) & Tentang (about),
   serta kaki situs "Dikembangkan oleh" di setiap halaman.
   ========================================================= */
'use strict';
(function () {
  const { fmt, stats: S, esc, M } = BK;
  const DEV = {
    nama: 'Dr. R. A. E. Virgana Targa Sapanji, S.Kom., M.T.',
    afiliasi: 'Program Studi Sistem Informasi, Fakultas Teknik, Universitas Widyatama, Bandung, Indonesia'
  };
  BK.DEV = DEV;
  const VERSION = 'v8';
  const logo = (cls = '') => `<picture class="uw-logo ${cls}"><img class="lg-light" src="img/logo-widyatama-si.png" alt="Universitas Widyatama — Program Studi Sistem Informasi" width="910" height="153"><img class="lg-dark" src="img/logo-widyatama-si-light.png" alt="" aria-hidden="true" width="910" height="153"></picture>`;
  const ICON = {
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
    voice: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a4.5 4.5 0 0 1 0 7M19 6a8 8 0 0 1 0 12"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    offline: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    clean: '<path d="M4 20l7-7M14 4l6 6-7 7-6-6z"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'
  };
  const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  const MODDESC = {
    ringkasan: ['Gambaran seluruh sheet: temuan utama, rekomendasi, peta kepatuhan.', 'Semua sheet'],
    kualitas: ['Profiling data kotor, 14 aturan pembersihan, validasi terhadap kunci, audit regulasi.', 'wp_pkb_kotor · wp_pkb_bersih'],
    pkb: ['Profil objek kendaraan, peta tematik wilayah, kepatuhan per UPPD.', 'wp_pkb_bersih'],
    tunggakan: ['Aging piutang, konsentrasi, plafon denda, segmen & daftar prioritas penagihan.', 'wp_pkb_bersih'],
    kanal: ['Kanal digital vs loket, ketepatan waktu bayar, pola bulanan.', 'wp_pkb_bersih'],
    insentif: ['Replay transaksi harian, uji statistik dampak pemutihan & insentif.', 'transaksi_harian'],
    simulasi: ['Slider what-if: diskon, denda, tingkat tertagih, tarif PBBKB, program.', 'Gabungan'],
    pbbkb: ['Tren, konsentrasi WAPU, harga implisit, musiman, anomali, rekonsiliasi.', 'pbbkb_wapu'],
    pappab: ['Potensi pajak air permukaan & alat berat yang belum terdaftar.', 'potensi_pap_pab'],
    realisasi: ['Capaian target, pertumbuhan, volatilitas, proyeksi akhir tahun.', 'realisasi_bulanan'],
    metodologi: ['Rumus, rujukan regulasi, kamus wilayah & kolom.', 'kamus_wilayah']
  };
  const MODORDER = ['ringkasan', 'kualitas', 'pkb', 'tunggakan', 'kanal', 'insentif', 'simulasi', 'pbbkb', 'pappab', 'realisasi', 'metodologi'];

  /* ================= BERANDA ================= */
  BK.pages.beranda = {
    num: '⌂', title: 'Beranda', group: 'Umum',
    render(main) {
      const db = BK.db, a = M.pkbAgg(db.pkb), rs = M.realSummary(db);
      const nAnim = MODORDER.filter(k => BK.ANIM && BK.ANIM[k]).length;
      main.innerHTML = `
      <div class="page-head hero hero-xl">
        <div class="hero-logo">${logo('on-dark')}</div>
        <h1>Dashboard Analitik Pajak Daerah</h1>
        <p>Aplikasi analitik interaktif untuk <b>Buku Kerja Latihan Bapenda</b>: menelusuri kualitas data, kepatuhan dan tunggakan PKB, kanal pembayaran, PBBKB per WAPU, potensi PAP & PAB, evaluasi insentif, hingga target dan realisasi pajak daerah — lengkap dengan animasi data dan narasi suara.</p>
        <div class="hero-cta">
          <a class="btn hero-btn primary" href="#ringkasan">Mulai jelajah</a>
          <button class="btn hero-btn" id="heroVoice">${ic('voice')} Tur dengan narasi suara</button>
          <a class="btn hero-btn ghost" href="#tentang">Tentang aplikasi</a>
        </div>
      </div>
      <div class="kpis">
        ${BK.kpi('Sheet dianalisis', fmt.int(db.order.length), 'seluruh tab buku kerja')}
        ${BK.kpi('Objek PKB', fmt.int(a.n), `kepatuhan ${fmt.pct(a.kepatuhan)}`)}
        ${rs ? BK.kpi(`Realisasi ${rs.last}`, fmt.rp(rs.tot.real), `capaian ${fmt.pct(rs.tot.cap)} dari target`) : ''}
        ${BK.kpi('Modul analisis', '11', `${nAnim} dengan animasi bernarasi`)}
      </div>
      <div class="grid">
        <section class="card span-12">
          <div class="card-head"><div><h3>Modul analisis</h3><div class="sub">Klik kartu untuk membuka modul. Setiap modul memiliki filter, grafik interaktif, analisis tertulis, dan daftar istilah.</div></div></div>
          <div class="mod-grid">${MODORDER.map((k, i) => { const p = BK.pages[k]; const d = MODDESC[k]; return `<a class="mod-card" href="#${k}" style="--k:var(${['--teal', '--river', '--gold', '--rose', '--leaf', '--violet'][i % 6]})"><span class="mod-num">${p.num}</span><span class="mod-title">${esc(p.title)}</span><span class="mod-desc">${esc(d[0])}</span><span class="mod-meta"><span class="sheet-tag">${esc(d[1])}</span>${BK.ANIM && BK.ANIM[k] ? '<span class="mod-anim">▶ animasi + narasi</span>' : ''}</span></a>`; }).join('')}</div>
        </section>
        <section class="card span-7">
          <div class="card-head"><div><h3>Fitur utama</h3></div></div>
          <div class="feat-grid">
            ${[['play', 'Animasi data', 'Putar/jeda, geser waktu, kecepatan 0,5×–4×, penanda peristiwa.'], ['voice', 'Narasi suara', 'Bahasa Indonesia, mode Ringkas atau Lengkap, otomatis saat halaman dibuka.'], ['sliders', 'Simulasi what-if', 'Uji dampak diskon, denda, penagihan, dan tarif terhadap penerimaan.'], ['search', 'Pencarian & profil', 'Cari nopol, objek, perusahaan, atau WAPU; buka profil lengkapnya.'], ['clean', 'Kualitas data', 'Pembersihan otomatis, log isu, dan audit aturan bisnis & regulasi.'], ['map', 'Peta & drill-down', 'Peta wilayah, klik grafik untuk memfilter, link berbagi posisi filter.'], ['offline', 'PWA offline', 'Dapat dipasang sebagai aplikasi; data diproses di perangkat.'], ['book', 'Daftar istilah', 'Arti setiap singkatan tercantum di kaki halaman.']].map(([k, t, d]) => `<div class="feat"><span class="feat-ic">${ic(k)}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
          </div>
        </section>
        <section class="card span-5">
          <div class="card-head"><div><h3>Cara memakai</h3></div></div>
          <ol class="steps">
            <li><b>Pilih modul</b> di menu kiri atau kartu di atas.</li>
            <li><b>Tonton animasi</b> di bagian atas modul; narasi menjelaskan cara membaca grafik, temuan, kesimpulan, dan rekomendasi.</li>
            <li><b>Telusuri</b> dengan filter, klik grafik, atau pencarian (tombol <i>Cari</i> / tekan <span class="mono">/</span>).</li>
            <li><b>Unduh</b> tabel (CSV) dan grafik (PNG), atau salin link berbagi.</li>
            <li><b>Muat .xlsx</b> lain berstruktur sama untuk menganalisis data Anda sendiri — diproses di perangkat, tidak dikirim ke mana pun.</li>
          </ol>
          <p class="note">Data dalam aplikasi ini bersifat sintetis untuk keperluan latihan dan tidak mewakili kondisi riil daerah mana pun.</p>
        </section>
        <section class="card span-12 dev-strip">
          <div class="dev-logo">${logo()}</div>
          <div class="dev-text"><div class="note">Dikembangkan oleh</div><div class="dev-name">${esc(DEV.nama)}</div><div>${esc(DEV.afiliasi)}</div></div>
          <a class="btn" href="#tentang">Selengkapnya</a>
        </section>
      </div>`;
      document.getElementById('heroVoice').onclick = () => {
        if (BK.voice) { BK.voice.set('on', 1); BK.voice.set('auto', 1); }
        location.hash = '#ringkasan';
        setTimeout(() => { const an = BK.anims[0]; if (an) an.narrate(); }, 400);
      };
    }
  };

  /* ================= TENTANG ================= */
  BK.pages.tentang = {
    num: 'i', title: 'Tentang', group: 'Informasi',
    render(main) {
      const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
      const year = new Date().getFullYear();
      const hist = [
        ['v1', 'Dashboard 10 modul analitik: kualitas data, PKB, tunggakan, kanal, insentif, PBBKB, PAP/PAB, realisasi, metodologi; peta skematik; PWA offline.'],
        ['v2', 'Kontrol interaktif: simulasi what-if, filter periode, klik-grafik-untuk-filter, segmen penagihan yang dapat diatur, pencarian global & profil objek, unduh PNG, link berbagi.'],
        ['v3', 'Tema warna "Banua" dan foto Kalimantan Selatan transparan di latar & banner halaman.'],
        ['v4', 'Animasi data di modul 1–10 dengan putar/jeda, geser waktu, kecepatan, dan penanda peristiwa.'],
        ['v5', 'Daftar istilah & singkatan otomatis di kaki setiap halaman.'],
        ['v6–v7', 'Narasi suara bahasa Indonesia (Ringkas/Lengkap) dengan pembuka, kesimpulan & rekomendasi; narasi otomatis saat halaman dibuka.'],
        ['v8', 'Halaman Beranda dan Tentang, identitas pengembang, dan logo Universitas Widyatama.']
      ];
      main.innerHTML = `
      <div class="page-head hero"><h1>Tentang aplikasi</h1>
        <p>Informasi pengembang, tujuan, teknologi, riwayat versi, serta kredit dan lisensi komponen yang digunakan.</p></div>
      <div class="grid">
        <section class="card span-12 about-dev">
          <div class="about-logo">${logo()}</div>
          <div class="about-body">
            <div class="note">Pengembang</div>
            <h2>${esc(DEV.nama)}</h2>
            <p class="about-aff">${esc(DEV.afiliasi)}</p>
            <p>Dashboard ini dirancang dan dikembangkan sebagai sarana pembelajaran dan praktik <b>pengolahan data dan data analytic</b> untuk pajak daerah — mulai dari pembersihan data, analisis kepatuhan dan tunggakan, evaluasi kebijakan insentif, hingga perencanaan ekstensifikasi — dengan pendekatan visual, interaktif, dan bernarasi.</p>
            <dl class="kv about-kv">
              <dt>Program studi</dt><dd>Sistem Informasi (S1)</dd>
              <dt>Fakultas</dt><dd>Fakultas Teknik</dd>
              <dt>Institusi</dt><dd>Universitas Widyatama</dd>
              <dt>Alamat</dt><dd>Gedung B Lantai 2, Jl. Cikutra No. 204A, Bandung 40125, Indonesia</dd>
              <dt>Telepon</dt><dd>(+62 22) 7255855 Ext. 120</dd>
              <dt>Email</dt><dd><a href="mailto:si@widyatama.ac.id">si@widyatama.ac.id</a></dd>
              <dt>Situs</dt><dd><a href="https://si.widyatama.ac.id/" target="_blank" rel="noopener">si.widyatama.ac.id</a></dd>
            </dl>
          </div>
        </section>
        <section class="card span-6"><div class="card-head"><div><h3>Tentang aplikasi</h3></div></div>
          <dl class="kv about-kv">
            <dt>Nama</dt><dd>Dashboard Analitik Pajak Daerah</dd>
            <dt>Versi</dt><dd>${VERSION} (${year})</dd>
            <dt>Jenis</dt><dd>Progressive Web App (PWA), berjalan penuh di sisi klien</dd>
            <dt>Sumber data</dt><dd>Buku kerja latihan Bapenda — ${BK.db.order.length} sheet</dd>
            <dt>Modul</dt><dd>11 modul analisis + Beranda & Tentang</dd>
            ${url ? `<dt>Alamat daring</dt><dd><a href="${esc(url)}">${esc(url.replace(/^https?:\/\//, ''))}</a></dd>` : ''}
          </dl>
          <p class="note" style="margin-top:10px">Seluruh perhitungan dilakukan di peramban pengguna. Berkas .xlsx yang dimuat tidak dikirim ke server mana pun. Data bawaan bersifat sintetis untuk latihan (Provinsi "XYZ", wilayah & perusahaan fiktif).</p>
        </section>
        <section class="card span-6"><div class="card-head"><div><h3>Teknologi</h3></div></div>
          <ul class="tech-list">
            <li><b>HTML, CSS, JavaScript</b> murni — tanpa server, tanpa framework</li>
            <li><b>Chart.js 4</b> & <b>chartjs-plugin-annotation 3</b> — grafik interaktif (lisensi MIT)</li>
            <li><b>SheetJS 0.18.5</b> — membaca berkas .xlsx di perangkat (lisensi Apache-2.0)</li>
            <li><b>Web Speech API</b> — narasi suara bahasa Indonesia dari mesin suara perangkat</li>
            <li><b>Service Worker & Web App Manifest</b> — instalasi dan mode offline</li>
            <li><b>IndexedDB / localStorage</b> — preferensi tampilan & foto latar milik pengguna</li>
          </ul>
        </section>
        <section class="card span-7"><div class="card-head"><div><h3>Riwayat versi</h3></div></div>
          <ol class="timeline">${hist.map(([v, d]) => `<li><span class="tl-v">${v}</span><span>${esc(d)}</span></li>`).join('')}</ol>
        </section>
        <section class="card span-5"><div class="card-head"><div><h3>Kredit & lisensi</h3></div></div>
          <ul class="tech-list">
            <li><b>Logo</b> Universitas Widyatama & Program Studi Sistem Informasi — milik Universitas Widyatama.</li>
            <li><b>Foto Kalimantan Selatan</b> — Wikimedia Commons, lisensi CC BY-SA; nama fotografer tercantum di banner setiap halaman dan di menu <i>Tampilan</i>.</li>
            <li><b>Rujukan regulasi</b> — UU 1/2022 (HKPD), PP 35/2023, Perda Kalsel 1/2024, serta program Bapenda Kalsel 2025–2026 (lihat modul Metodologi).</li>
          </ul>
          <h4 style="margin:14px 0 6px">Cara mengutip</h4>
          <div class="formula" id="citeTxt">Sapanji, R. A. E. V. T. (${year}). <i>Dashboard Analitik Pajak Daerah: Buku Kerja Latihan Bapenda</i> (Versi ${VERSION.slice(1)}) [Aplikasi web PWA]. Program Studi Sistem Informasi, Fakultas Teknik, Universitas Widyatama.${url ? ' ' + esc(url) : ''}</div>
          <button class="btn" id="copyCite" style="margin-top:8px">Salin kutipan</button>
        </section>
      </div>`;
      document.getElementById('copyCite').onclick = async () => { try { await navigator.clipboard.writeText(document.getElementById('citeTxt').textContent); BK.toast('Kutipan disalin.'); } catch (e) { BK.toast('Salin manual teks kutipan di atas.'); } };
    }
  };

  /* ---------- Kaki situs di setiap halaman ---------- */
  BK.renderSiteFooter = (main) => {
    if (!main) return;
    const old = main.querySelector('.site-foot'); if (old) old.remove();
    const f = document.createElement('footer');
    f.className = 'site-foot';
    f.innerHTML = `<img class="lg-light" src="img/logo-widyatama-emblem.png" alt="" width="165" height="153"><div><span class="note">Dikembangkan oleh</span> <b>${esc(DEV.nama)}</b><br><span class="note">${esc(DEV.afiliasi)}</span></div><a href="#tentang" class="note">Tentang aplikasi →</a>`;
    main.appendChild(f);
  };
})();
