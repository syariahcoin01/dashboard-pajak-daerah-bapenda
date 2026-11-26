/* =========================================================
   app.js — navigasi, routing hash, tema, unggah xlsx, PWA
   ========================================================= */
'use strict';
(function () {
  const ORDER = ['beranda', 'ringkasan', 'kualitas', 'pkb', 'tunggakan', 'kanal', 'insentif', 'simulasi', 'pbbkb', 'pappab', 'realisasi', 'metodologi', 'tentang'];
  if (window['chartjs-plugin-annotation']) { try { Chart.register(window['chartjs-plugin-annotation']); } catch (e) { } }

  function buildNav() {
    const nav = document.getElementById('sidenav');
    let html = '', grp = '';
    ORDER.forEach(id => {
      const p = BK.pages[id]; if (!p) return;
      if (p.group !== grp) { grp = p.group; html += `<div class="nav-group-label">${grp}</div>`; }
      html += `<button class="nav-item" data-id="${id}"><span class="nav-num">${p.num}</span>${p.title}</button>`;
    });
    nav.innerHTML = html + '<div class="side-foot">Data latihan sintetis · Foto: Kalimantan Selatan, Wikimedia Commons (CC BY-SA). Atur di tombol <b>Tampilan</b>.</div>';
    nav.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => { location.hash = '#' + b.dataset.id; nav.classList.remove('open'); }));
  }

  let lastId = null;
  function router() {
    const full = (location.hash || '#beranda').slice(1);
    const qi = full.indexOf('?');
    const id = qi >= 0 ? full.slice(0, qi) : full;
    // terapkan parameter URL hanya bila berasal dari luar (link dibagikan / bookmark), bukan dari tulisan router sendiri
    if (qi >= 0 && full !== BK._lastHash) BK.queryToState(full.slice(qi + 1));
    const page = BK.pages[id] || BK.pages.beranda;
    const pid = BK.pages[id] ? id : 'beranda';
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.id === pid));
    const main = document.getElementById('main');
    const keepScroll = lastId === pid ? window.scrollY : 0;
    if (BK.stopAnims) BK.stopAnims();
    BK._pageEntry = lastId !== pid;
    BK.destroyCharts(); BK.tip.hide();
    BK.applyChartDefaults();
    try { page.render(main); if (BK.ANIM && BK.ANIM[pid]) { try { BK.ANIM[pid](main); } catch (ae) { console.error('Animasi gagal:', ae); } } if (BK.renderGlossary) BK.renderGlossary(main); if (BK.renderSiteFooter) BK.renderSiteFooter(main); }
    catch (e) { console.error(e); main.innerHTML = `<div class="insight crit"><h3>Halaman gagal dirender</h3><p>${BK.esc(e.message)}</p><p class="note">Periksa apakah struktur sheet sesuai dengan buku kerja latihan.</p></div>`; }
    document.title = `${page.title} — Dashboard Analitik Pajak Daerah`;
    if (BK.applyLook) BK.applyLook(pid);
    // simpan posisi filter di URL (dapat dibagikan / di-bookmark)
    const qs = BK.stateToQuery();
    BK._lastHash = pid + (qs ? '?' + qs : '');
    try { history.replaceState(null, '', '#' + BK._lastHash); } catch (e) { }
    window.scrollTo(0, keepScroll);
    lastId = pid;
  }
  BK.router = router;

  function setSource() {
    // label sumber di header sengaja tidak ditampilkan (permintaan pengguna)
  }

  function load(raw) {
    const t0 = performance.now();
    BK.db = BK.buildModel(raw);
    console.info('Model dibangun dalam', Math.round(performance.now() - t0), 'ms');
    setSource();
  }

  function init() {
    buildNav();
    // tema
    document.getElementById('themeBtn').onclick = () => {
      const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', cur);
      try { localStorage.setItem('bk-theme', cur); } catch (e) { }
      router();
    };
    document.getElementById('menuBtn').onclick = () => document.getElementById('sidenav').classList.toggle('open');
    document.getElementById('printBtn').onclick = () => window.print();
    document.getElementById('lookBtn').onclick = () => BK.openLookPanel();
    // unggah
    const fi = document.getElementById('fileInput');
    document.getElementById('uploadBtn').onclick = () => fi.click();
    fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      const loader = document.getElementById('loader'); document.getElementById('loaderText').textContent = `Membaca ${f.name}…`; loader.style.display = 'grid';
      try {
        const raw = await BK.readXlsxFile(f);
        BK.resetState(); BK.buildSearchIndex();
        load(raw); router(); BK.toast(`Buku kerja "${f.name}" dimuat: ${raw.order.length} sheet.`);
      } catch (e) { console.error(e); BK.toast('Gagal membaca file: ' + e.message, 6000); }
      finally { loader.style.display = 'none'; fi.value = ''; }
    };
    window.addEventListener('hashchange', router);
    // salin link berbagi
    document.getElementById('linkBtn').onclick = async () => {
      const url = location.href;
      try { await navigator.clipboard.writeText(url); BK.toast('Link dengan posisi filter saat ini disalin ke clipboard.'); }
      catch (e) { BK.toast('Salin manual: ' + url, 9000); }
    };
    // klik nopol di tabel mana pun → profil objek
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-obj]'); if (!a) return; e.preventDefault();
      const r = BK.db.pkb.find(x => x.id_objek === a.dataset.obj); if (r) BK.showObjek(r);
    });
    // pencarian global
    document.getElementById('searchBtn').onclick = () => BK.openSearch();
    document.addEventListener('keydown', e => {
      if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); BK.openSearch(); }
      if (e.key === 'Escape') BK.closeModal();
    });
    // re-render saat ukuran berubah signifikan (peta & tabel menyesuaikan sendiri; chart responsif)
    // data awal
    try {
      if (!window.EMBEDDED_WORKBOOK) throw new Error('Data tertanam tidak ditemukan');
      load(BK.decodeEmbedded(window.EMBEDDED_WORKBOOK));
      BK.buildSearchIndex();
      router();
    } catch (e) {
      console.error(e);
      document.getElementById('main').innerHTML = `<div class="insight warn"><h3>Data belum dimuat</h3><p>${BK.esc(e.message)}. Gunakan tombol <b>Muat .xlsx</b> untuk memilih buku kerja.</p></div>`;
    }
    document.getElementById('loader').style.display = 'none';
    if (BK.initPhotos) BK.initPhotos();
    showSplash();
  }

  // Layar pembuka: klik pertama membuka izin suara browser, lalu animasi + narasi diputar otomatis
  function showSplash() {
    const V = BK.voice;
    if (!V || !V.supported || !V.pref.on || !V.pref.auto || V.activated()) return;
    try { if (sessionStorage.getItem('bk-splash')) return; } catch (e) { }
    const back = document.getElementById('modalBack'), m = document.getElementById('modal');
    m.innerHTML = `<div class="splash">
            <img src="img/logo-widyatama-si.png" alt="Universitas Widyatama — Program Studi Sistem Informasi" class="splash-logo lg-light"><img src="img/logo-widyatama-si-light.png" alt="" class="splash-logo lg-dark">
      <h2>Dashboard Analitik Pajak Daerah</h2>
      <p>Setiap modul dilengkapi animasi data dengan <b>narasi suara</b> yang menjelaskan cara membaca grafik, temuan tiap langkah, serta kesimpulan dan rekomendasi.</p>
      <div class="splash-btns"><button class="btn primary" id="spStart"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Mulai dengan narasi suara</button><button class="btn" id="spMute">Tanpa suara</button></div>
      <p class="note">Dikembangkan oleh ${BK.esc(BK.DEV ? BK.DEV.nama : '')} — ${BK.esc(BK.DEV ? BK.DEV.afiliasi : '')}</p>
      <p class="note">Mode narasi: <b>${V.pref.mode === 'lengkap' ? 'Lengkap' : 'Ringkas'}</b> — dapat diubah pada tombol di bawah setiap animasi atau menu Tampilan.</p>
    </div>`;
    back.hidden = false; back.classList.add('splash-back');
    const close = () => { back.hidden = true; back.classList.remove('splash-back'); try { sessionStorage.setItem('bk-splash', '1'); } catch (e) { } };
    back.onclick = null;
    m.querySelector('#spStart').onclick = () => {
      close();
      const a = BK.anims[0];
      if (a) { const card = document.querySelector('.anim-card'); if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' }); a.narrate(); }
      else { location.hash = '#ringkasan'; } // Beranda tidak berisi animasi → buka Ringkasan, narasi berjalan otomatis
    };
    m.querySelector('#spMute').onclick = () => { close(); BK.voice.set('auto', 0); BK.toast('Narasi otomatis dimatikan. Tekan putar pada animasi bila ingin mendengar narasi; aktifkan lagi di menu Tampilan.', 6000); };
  }

  // PWA: service worker (hanya di http/https) & tombol instal
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW gagal:', e)));
  }
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; const b = document.getElementById('installBtn'); b.hidden = false; b.onclick = async () => { deferred.prompt(); await deferred.userChoice; deferred = null; b.hidden = true; }; });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0)); else setTimeout(init, 0);
})();
