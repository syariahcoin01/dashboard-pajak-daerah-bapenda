/* =========================================================
   photos.js — Foto latar Kalimantan Selatan (Wikimedia Commons,
   lisensi Creative Commons) + panel "Tampilan".
   Foto dimuat dari Commons saat online lalu disimpan service worker
   untuk akses offline. Pengguna juga dapat memakai foto sendiri
   (disimpan lokal di IndexedDB perangkat).
   ========================================================= */
'use strict';
(function () {
  const C = f => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f) + '?width=1600';
  const P = f => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.replace(/ /g, '_'));
  BK.PHOTOS = [
    { f: 'Pasar Terapung Lok Baintan (4).jpg', t: 'Pasar Terapung Lok Baintan, Kab. Banjar', a: 'Marwan Mohamad', l: 'CC BY-SA 4.0', pos: '50% 55%' },
    { f: 'Kampung Biru Banjarmasin.jpg', t: 'Kampung Biru di tepi Sungai Martapura, Banjarmasin', a: 'Ilham Mufti Laksono', l: 'CC BY-SA', pos: '50% 50%' },
    { f: 'Sungai Martapura di Banjarmasin.jpg', t: 'Sungai Martapura, Banjarmasin', a: 'Ilham Mufti Laksono', l: 'CC BY-SA', pos: '50% 55%' },
    { f: 'Rakit bambu di sungai Martapura.jpg', t: 'Rakit bambu dari hulu Barito di Sungai Martapura', a: 'Marwan Mohamad', l: 'CC BY-SA', pos: '50% 50%' },
    { f: 'Menara Pandang Banjarmasin 001.jpg', t: 'Menara Pandang di tepi Sungai Martapura', a: 'Ilham Mufti Laksono', l: 'CC BY-SA', pos: '50% 40%' },
    { f: 'Pasar Terapung Lok Baintan penjual kue.jpg', t: 'Pedagang kue di Pasar Terapung Lok Baintan', a: 'Midori', l: 'CC BY-SA', pos: '50% 50%' },
    { f: 'Senja di Sungai Martapura 1.jpg', t: 'Senja di Sungai Martapura', a: 'Astari28', l: 'CC BY-SA', pos: '50% 60%' },
    { f: 'Meratus Kahayan.jpg', t: 'Kapal di alur Sungai Barito', a: 'Marwan Mohamad', l: 'CC BY-SA', pos: '50% 55%' },
    { f: 'Pegunungan Meratus 002.jpg', t: 'Panorama Pegunungan Meratus, Hulu Sungai Tengah', a: 'Tim WikiBanua 2.0', l: 'CC BY-SA', pos: '50% 45%' },
    { f: 'Pinggiran Sungai Martapura di Kota Banjarmasin.jpg', t: 'Pinggiran Sungai Martapura, Banjarmasin', a: 'Sam Hidayat', l: 'CC BY-SA', pos: '50% 55%' },
    { f: 'Pasar Terapung Lok Baintan Martapura.jpg', t: 'Pasar Terapung Lok Baintan', a: 'Midori', l: 'CC BY-SA', pos: '50% 50%' }
  ].map(p => Object.assign(p, { url: C(p.f), page: P(p.f) }));
  // foto per halaman (tema yang selaras dengan isi)
  BK.PAGE_PHOTO = { beranda: 0, tentang: 4, ringkasan: 10, kualitas: 1, pkb: 2, tunggakan: 3, kanal: 4, insentif: 5, simulasi: 6, pbbkb: 7, pappab: 8, realisasi: 9, metodologi: 2 };

  /* ---------- Preferensi tampilan ---------- */
  const DEF = { photos: 1, intensity: 22, own: 0 };
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('bk-look') || '{}')); } catch (e) { return Object.assign({}, DEF); } };
  BK.look = load();
  const save = () => { try { localStorage.setItem('bk-look', JSON.stringify(BK.look)); } catch (e) { } };

  /* ---------- IndexedDB untuk foto sendiri ---------- */
  const idb = () => new Promise((res, rej) => { try { const r = indexedDB.open('bk-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  async function ownList() { try { const db = await idb(); return await new Promise(res => { const q = db.transaction('p').objectStore('p').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); } catch (e) { return []; } }
  async function ownSave(items) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('p', 'readwrite'); const st = tx.objectStore('p'); st.clear(); items.forEach(x => st.put(x)); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  const resize = (file) => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.82)); }; im.onerror = rej; im.src = fr.result; };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
  let OWN = [];
  BK.initPhotos = async () => { OWN = await ownList(); if (!OWN.length && BK.look.own) { BK.look.own = 0; save(); } BK.applyLook(BK.curPage || 'ringkasan'); };

  /* ---------- Penerapan foto ke hero & latar ---------- */
  const okCache = new Map(); // url → true/false
  function probe(url) {
    if (okCache.has(url)) return Promise.resolve(okCache.get(url));
    return new Promise(res => { const im = new Image(); const to = setTimeout(() => { okCache.set(url, false); res(false); }, 9000); im.onload = () => { clearTimeout(to); okCache.set(url, true); res(true); }; im.onerror = () => { clearTimeout(to); okCache.set(url, false); res(false); }; im.src = url; });
  }
  function photoFor(pageId) {
    const i = BK.PAGE_PHOTO[pageId] ?? 0;
    if (BK.look.own && OWN.length) { const o = OWN[i % OWN.length]; return { url: o.data, t: o.name, a: 'Foto pengguna', l: '', pos: '50% 50%', own: true }; }
    return BK.PHOTOS[i % BK.PHOTOS.length];
  }
  BK.applyLook = (pageId) => {
    BK.curPage = pageId;
    const root = document.documentElement;
    root.style.setProperty('--photo-op', (BK.look.intensity / 100).toFixed(2));
    root.classList.toggle('no-photos', !BK.look.photos);
    const bg = document.getElementById('bgPhoto');
    const head = document.querySelector('#main .page-head');
    if (head) head.classList.add('hero');
    if (!BK.look.photos) { if (bg) bg.style.backgroundImage = ''; if (head) { head.style.removeProperty('--hero'); head.classList.remove('has-photo'); const c = head.querySelector('.hero-credit'); if (c) c.remove(); } return; }
    const ph = photoFor(pageId);
    const show = () => {
      if (BK.curPage !== pageId) return;
      if (bg) { bg.style.backgroundImage = `url("${ph.url}")`; bg.style.backgroundPosition = ph.pos; }
      const h = document.querySelector('#main .page-head');
      if (h) {
        h.style.setProperty('--hero', `url("${ph.url}")`); h.style.setProperty('--hero-pos', ph.pos); h.classList.add('has-photo');
        let c = h.querySelector('.hero-credit'); if (!c) { c = document.createElement('div'); c.className = 'hero-credit'; h.appendChild(c); }
        setTimeout(() => BK.renderGlossary && BK.renderGlossary(document.getElementById('main')), 0);
        c.innerHTML = ph.own ? `Foto: ${BK.esc(ph.t)}` : `Foto: ${BK.esc(ph.t)} · <a href="${ph.page}" target="_blank" rel="noopener">${BK.esc(ph.a)}</a>, Wikimedia Commons (${BK.esc(ph.l)})`;
      }
    };
    if (ph.own) show(); else probe(ph.url).then(ok => { if (ok) show(); });
  };

  /* ---------- Panel Tampilan ---------- */
  BK.openLookPanel = async () => {
    OWN = await ownList();
    const back = document.getElementById('modalBack'), m = document.getElementById('modal');
    const credits = BK.PHOTOS.map(p => `<li><a href="${p.page}" target="_blank" rel="noopener">${BK.esc(p.t)}</a> — ${BK.esc(p.a)} (${BK.esc(p.l)})</li>`).join('');
    m.innerHTML = `<div class="modal-head"><h3 style="flex:1;font-size:17px">Tampilan dashboard</h3><button class="btn" data-close>Tutup</button></div>
      <div class="modal-body">
        <div class="sim-group" style="margin-bottom:12px">
          <label class="toggle"><input type="checkbox" id="lkOn" ${BK.look.photos ? 'checked' : ''}> Tampilkan foto Kalimantan Selatan (banner halaman & latar transparan)</label>
          <div class="sim-ctl" style="margin-top:12px"><div class="row"><label for="lkInt">Intensitas foto latar</label><output id="lkIntO">${BK.look.intensity}%</output></div><input type="range" id="lkInt" min="0" max="45" step="1" value="${BK.look.intensity}"><small>Makin rendah makin tenang; banner judul tetap jelas. Disarankan 15–30%.</small></div>
        </div>
        <div class="sim-group" style="margin-bottom:12px">
          <h4>Foto sendiri <span class="note">${OWN.length ? OWN.length + ' foto tersimpan di perangkat' : 'belum ada'}</span></h4>
          <p class="note" style="margin-top:0">Pilih foto (mis. kantor UPPD, kegiatan Samsat Keliling, lanskap daerah). Foto diperkecil & disimpan hanya di peramban perangkat ini — bekerja offline dan tidak dikirim ke mana pun.</p>
          <input type="file" id="lkFiles" accept="image/*" multiple hidden>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="lkPick">Pilih foto…</button>
          ${OWN.length ? `<label class="toggle"><input type="checkbox" id="lkOwn" ${BK.look.own ? 'checked' : ''}> Pakai foto sendiri</label><button class="btn" id="lkClear">Hapus foto sendiri</button>` : ''}</div>
          ${OWN.length ? `<div class="own-grid">${OWN.map(o => `<img src="${o.data}" alt="${BK.esc(o.name)}">`).join('')}</div>` : ''}
        </div>
        <div class="sim-group" style="margin-bottom:12px">
          <h4>Narasi suara animasi</h4>
          ${BK.voice && BK.voice.supported ? `<label class="toggle"><input type="checkbox" id="vcOn" ${BK.voice.pref.on ? 'checked' : ''}> Aktifkan narasi suara</label><br><label class="toggle" style="margin-top:6px"><input type="checkbox" id="vcAuto" ${BK.voice.pref.auto ? 'checked' : ''}> Putar narasi otomatis saat halaman dibuka</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center">
            <select id="vcVoice" class="anim-sel" style="max-width:100%">${BK.voice.voices().length ? BK.voice.voices().map(v => `<option value="${BK.esc(v.voiceURI)}" ${v.voiceURI === BK.voice.pref.voiceURI ? 'selected' : ''}>${BK.esc(v.name)} (${BK.esc(v.lang)})</option>`).join('') : '<option value="">Suara Indonesia tidak ditemukan — memakai suara bawaan</option>'}</select>
            <select id="vcMode" class="anim-sel"><option value="ringkas" ${BK.voice.pref.mode === 'ringkas' ? 'selected' : ''}>Ringkas</option><option value="lengkap" ${BK.voice.pref.mode === 'lengkap' ? 'selected' : ''}>Lengkap</option></select>
            <button class="btn" id="vcTest">Coba suara</button></div>
          <p class="note">Suara memakai mesin suara perangkat. Android, iPhone/iPad, dan Windows (setelah paket suara Bahasa Indonesia dipasang) dapat bekerja offline; suara "Google Bahasa Indonesia" di Chrome desktop terdengar paling natural tetapi membutuhkan internet.</p>` : '<p class="note">Peramban ini tidak mendukung narasi suara.</p>'}
        </div>
        <details><summary class="note" style="cursor:pointer">Kredit foto bawaan (Wikimedia Commons)</summary><ul class="note">${credits}</ul>
        <p class="note">Foto bawaan dimuat dari Wikimedia Commons saat perangkat online, lalu disimpan oleh service worker sehingga tetap tampil saat offline (bila dijalankan lewat http/https). Saat offline pertama kali, latar memakai gradasi warna.</p></details>
      </div>`;
    back.hidden = false;
    back.onclick = e => { if (e.target === back) BK.closeModal(); };
    m.querySelector('[data-close]').onclick = BK.closeModal;
    m.querySelector('#lkOn').onchange = e => { BK.look.photos = e.target.checked ? 1 : 0; save(); BK.applyLook(BK.curPage); };
    m.querySelector('#lkInt').oninput = e => { BK.look.intensity = +e.target.value; m.querySelector('#lkIntO').textContent = e.target.value + '%'; save(); document.documentElement.style.setProperty('--photo-op', (BK.look.intensity / 100).toFixed(2)); };
    const fi = m.querySelector('#lkFiles');
    m.querySelector('#lkPick').onclick = () => fi.click();
    fi.onchange = async () => {
      const files = [...fi.files].slice(0, 12); if (!files.length) return;
      BK.toast('Memproses ' + files.length + ' foto…');
      try {
        const items = []; for (let i = 0; i < files.length; i++) items.push({ id: i, name: files[i].name.replace(/\.[^.]+$/, ''), data: await resize(files[i]) });
        await ownSave(items); BK.look.own = 1; BK.look.photos = 1; save(); OWN = items; BK.applyLook(BK.curPage); BK.openLookPanel(); BK.toast(items.length + ' foto disimpan di perangkat.');
      } catch (e) { BK.toast('Gagal memproses foto: ' + e.message, 6000); }
    };
    const vOn = m.querySelector('#vcOn'); if (vOn) {
      vOn.onchange = e => { BK.voice.set('on', e.target.checked ? 1 : 0); if (!e.target.checked) BK.voice.cancel(); document.querySelectorAll('.anim-card').forEach(c => c.classList.toggle('voice-on', e.target.checked)); };
      m.querySelector('#vcAuto').onchange = e => BK.voice.set('auto', e.target.checked ? 1 : 0);
      m.querySelector('#vcVoice').onchange = e => BK.voice.set('voiceURI', e.target.value);
      m.querySelector('#vcMode').onchange = e => { BK.voice.set('mode', e.target.value); document.querySelectorAll('.anim-card .seg button').forEach(b => b.classList.toggle('on', b.dataset.m === e.target.value)); };
      m.querySelector('#vcTest').onclick = () => BK.voice.speak('Halo. Realisasi pajak daerah tahun 2026 mencapai Rp 2,95 T, atau 102,0% dari target, naik +1,6% dibanding tahun lalu.');
    }
    const ow = m.querySelector('#lkOwn'); if (ow) ow.onchange = e => { BK.look.own = e.target.checked ? 1 : 0; save(); BK.applyLook(BK.curPage); };
    const cl = m.querySelector('#lkClear'); if (cl) cl.onclick = async () => { await ownSave([]); OWN = []; BK.look.own = 0; save(); BK.applyLook(BK.curPage); BK.openLookPanel(); };
  };
})();
