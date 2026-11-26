/* =========================================================
   pages-d.js — Pencarian global + profil objek (modal),
   Halaman Simulasi Kebijakan (what-if)
   ========================================================= */
'use strict';
(function () {
  const { fmt, stats: S, esc, M } = BK;

  /* ================= PENCARIAN GLOBAL ================= */
  const ns = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  BK.buildSearchIndex = () => {
    const db = BK.db, idx = [];
    db.pkb.forEach((r, i) => idx.push({ t: 'objek', i, key: ns(r.id_objek) + '|' + ns(r.nopol) + '|' + ns(r.nama_pemilik), main: `${r.nopol} · ${r.nama_pemilik}`, sub: `${r.id_objek} · ${r.merek_tipe} · ${r.kab_kota} · ${r.status_bayar}` }));
    db.pap.forEach((r, i) => idx.push({ t: 'perusahaan', i, key: ns(r.id) + '|' + ns(r.nama), main: r.nama, sub: `${r.id} · ${r.sektor} · ${r.wil}` }));
    S.uniq(db.wapu, 'wapu').forEach(w => idx.push({ t: 'wapu', w, key: ns(w), main: w, sub: 'Wajib pungut PBBKB' }));
    db.wilayahList.forEach(w => idx.push({ t: 'wilayah', w, key: ns(w) + '|' + ns((db.kamus.wilToUppd.get(w) || []).join(' ')), main: w, sub: (db.kamus.wilToUppd.get(w) || []).join(', ') }));
    BK.searchIdx = idx;
  };
  BK.closeModal = () => { const b = document.getElementById('modalBack'); if (b && !b.hidden) { b.hidden = true; if (document.activeElement && b.contains(document.activeElement)) document.activeElement.blur(); } };
  function openModal(html) {
    const back = document.getElementById('modalBack'), m = document.getElementById('modal');
    m.innerHTML = html; back.hidden = false;
    back.onclick = e => { if (e.target === back) BK.closeModal(); };
    m.querySelectorAll('[data-close]').forEach(b => b.onclick = BK.closeModal);
    return m;
  }
  BK.openSearch = (initial = '') => {
    const m = openModal(`<div class="modal-head"><input id="sq" type="search" placeholder="Ketik nopol (XZ 1234 AB), ID objek, nama pemilik, perusahaan, WAPU, atau wilayah…" autocomplete="off" value="${esc(initial)}"><button class="btn" data-close>Tutup</button></div>
      <div class="modal-body"><div class="note" id="sinfo">Minimal 2 karakter. Gunakan ↑ ↓ lalu Enter.</div><div class="sres" id="sres"></div></div>`);
    const inp = m.querySelector('#sq'), res = m.querySelector('#sres'), info = m.querySelector('#sinfo');
    let hits = [], cur = 0;
    const run = () => {
      const q = ns(inp.value);
      if (q.length < 2) { res.innerHTML = ''; info.textContent = 'Minimal 2 karakter. Gunakan ↑ ↓ lalu Enter.'; hits = []; return; }
      hits = [];
      for (const e of BK.searchIdx) { if (e.key.includes(q)) { hits.push(e); if (hits.length >= 40) break; } }
      // prioritaskan kecocokan awal
      hits.sort((a, b) => (a.key.startsWith(q) ? 0 : 1) - (b.key.startsWith(q) ? 0 : 1));
      cur = 0;
      info.textContent = hits.length ? `${hits.length}${hits.length >= 40 ? '+' : ''} hasil` : 'Tidak ada hasil.';
      res.innerHTML = hits.map((h, i) => `<button data-i="${i}" class="${i === 0 ? 'focus' : ''}"><span class="stype">${h.t}</span><span><div class="smain">${esc(h.main)}</div><div class="ssub">${esc(h.sub)}</div></span></button>`).join('');
      res.querySelectorAll('button').forEach(b => b.onclick = () => pick(hits[+b.dataset.i]));
    };
    const pick = h => {
      if (!h) return;
      if (h.t === 'objek') BK.showObjek(BK.db.pkb[h.i]);
      else if (h.t === 'perusahaan') BK.showPerusahaan(BK.db.pap[h.i]);
      else if (h.t === 'wapu') { BK.closeModal(); BK.state.wf.wapu = h.w; location.hash = '#pbbkb'; BK.rerender(); }
      else if (h.t === 'wilayah') { BK.closeModal(); BK.state.f.wil = h.w; location.hash = '#pkb'; BK.rerender(); }
    };
    inp.addEventListener('input', run);
    inp.addEventListener('keydown', e => {
      const bs = res.querySelectorAll('button');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!bs.length) return; bs[cur].classList.remove('focus'); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length; bs[cur].classList.add('focus'); bs[cur].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') pick(hits[cur]);
    });
    inp.focus(); setTimeout(() => inp.focus(), 30);
    if (initial) run();
  };

  /* ---------- Profil objek PKB ---------- */
  BK.showObjek = (r) => {
    const db = BK.db, wilRows = db.pkb.filter(x => x.kab_kota === r.kab_kota), wa = M.pkbAgg(wilRows);
    const flags = [];
    if (r.menunggak && r.pokok_setelah_insentif > 0 && r.denda / r.pokok_setelah_insentif > 0.2400001) flags.push(['crit', `Denda ${fmt.pct(r.denda / r.pokok_setelah_insentif)} dari pokok — melebihi plafon 24% (PP 35/2023); kelebihan ${fmt.rpFull(r.denda - 0.24 * r.pokok_setelah_insentif)}`]);
    if (r.lunas && r.late > 0 && !r.denda) flags.push(['warn', `Dibayar ${r.late} hari setelah jatuh tempo tanpa denda`]);
    if (r.jenis_pemilik !== 'Dinas' && r.tarif_pkb < 0.012) flags.push(['warn', `Tarif 0,5% padahal pemilik ${r.jenis_pemilik}`]);
    if (r.jenis_pemilik !== 'Pribadi' && r.insentif_rp > 0) flags.push(['serious', `Menerima diskon 25% (${fmt.rpFull(r.insentif_rp)}) meski bukan kendaraan pribadi`]);
    if (r.status_objek !== 'Aktif' && r.menunggak) flags.push(['serious', `Objek berstatus "${r.status_objek}" masih menunggak — kandidat pemutakhiran/penghapusan`]);
    if (r.provinsi_alamat && r.provinsi_alamat !== 'XYZ') flags.push(['neutral', `Pemilik beralamat di provinsi ${r.provinsi_alamat}`]);
    if (r.tgl_by && r.tgl_by > db.refDate) flags.push(['warn', `Tanggal bayar ${fmt.date(r.tgl_by)} sesudah tanggal posisi data`]);
    const dq = db.clean ? db.clean.log.filter(l => l.id === r.id_objek || l.id === r.id_objek + 'D') : [];
    const seg = BK.segOf ? BK.segOf(r) : null;
    const m = openModal(`<div class="modal-head"><div style="flex:1"><div class="note">Profil objek PKB · ${esc(r.id_objek)}</div><h3 style="font-size:18px">${esc(r.nopol)} — ${esc(r.nama_pemilik)}</h3></div><button class="btn" id="backSearch">← Cari</button><button class="btn" data-close>Tutup</button></div>
      <div class="modal-body">
        <div>${r.lunas ? BK.badge('Lunas', 'good') : r.menunggak ? BK.badge(`Menunggak ${r.lama_tunggak_tahun} th`, 'crit') : BK.badge('Belum jatuh tempo', 'neutral')} ${r.status_objek !== 'Aktif' ? BK.badge(r.status_objek, 'serious') : ''} ${seg && r.menunggak ? BK.badge(seg.id + ' ' + seg.nama, 'warn') : ''}</div>
        <div class="prof-grid">
          <dl class="kv"><dt>Pemilik</dt><dd>${esc(r.jenis_pemilik)}</dd><dt>Wilayah</dt><dd>${esc(r.kab_kota)}</dd><dt>UPPD</dt><dd>${esc(r.uppd)}</dd><dt>Alamat prov.</dt><dd>${esc(r.provinsi_alamat)}</dd><dt>NIK (hash)</dt><dd class="mono">${esc(r.nik_hash)}</dd></dl>
          <dl class="kv"><dt>Kendaraan</dt><dd>${esc(r.jenis_kendaraan)}</dd><dt>Merek/tipe</dt><dd>${esc(r.merek_tipe)}</dd><dt>Tahun buat</dt><dd>${r.tahun_buat ?? '–'} (${r.umur ?? '–'} th)</dd><dt>NJKB</dt><dd>${fmt.rpFull(r.njkb)}</dd><dt>Bobot × tarif</dt><dd>${fmt.dec(r.bobot, 2)} × ${fmt.pct(r.tarif_pkb, 1)}</dd></dl>
          <dl class="kv"><dt>Pokok PKB</dt><dd>${fmt.rpFull(r.pokok_pkb)}</dd><dt>Setelah insentif</dt><dd>${fmt.rpFull(r.pokok_setelah_insentif)}</dd><dt>Opsen (kab/kota)</dt><dd>${fmt.rpFull(r.opsen_pkb)}</dd><dt>Denda</dt><dd>${fmt.rpFull(r.denda)}</dd><dt><b>Total piutang</b></dt><dd><b>${fmt.rpFull(r.piutang)}</b></dd></dl>
          <dl class="kv"><dt>Jatuh tempo</dt><dd>${fmt.date(r.tgl_jt)}</dd><dt>Tanggal bayar</dt><dd>${fmt.date(r.tgl_by)}</dd><dt>Selisih hari</dt><dd>${r.late == null ? '–' : (r.late > 0 ? '+' : '') + r.late}</dd><dt>Kanal</dt><dd>${esc(r.kanal_bayar || '–')}</dd></dl>
        </div>
        <h4 style="margin-top:6px">Temuan pada objek ini</h4>
        ${flags.length ? `<ul class="flag-list">${flags.map(([k, t]) => `<li>${BK.badge(k === 'crit' ? 'Pelanggaran' : k === 'serious' ? 'Risiko' : k === 'warn' ? 'Tinjau' : 'Info', k)} ${esc(t)}</li>`).join('')}</ul>` : '<p class="note">Tidak ada temuan aturan bisnis.</p>'}
        ${dq.length ? `<h4>Isu kualitas data pada sheet kotor</h4><ul class="flag-list">${dq.map(l => `<li><span class="mono">${esc(l.rule)}</span> ${esc(l.col)}: <span class="mono">${esc(l.before)}</span> → <span class="mono">${esc(l.after)}</span></li>`).join('')}</ul>` : ''}
        <h4>Konteks wilayah ${esc(r.kab_kota)}</h4>
        <p class="note">Kepatuhan wilayah ${fmt.pct(wa.kepatuhan)} (provinsi ${fmt.pct(M.pkbAgg(db.pkb).kepatuhan)}); rata-rata NJKB ${fmt.rp(wa.njkb)}; ${fmt.int(wa.tunggak)} objek menunggak dengan piutang ${fmt.rp(wa.piutang)}.${r.menunggak ? ` Piutang objek ini berada di persentil ${fmt.int(100 * db.pkb.filter(x => x.menunggak && x.piutang <= r.piutang).length / Math.max(1, db.pkb.filter(x => x.menunggak).length))} di antara seluruh penunggak.` : ''}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" id="goWil">Analisis wilayah ${esc(r.kab_kota)}</button>${r.menunggak ? `<button class="btn primary" id="goTg">Lihat di daftar penagihan</button>` : ''}</div>
      </div>`);
    m.querySelector('#backSearch').onclick = () => BK.openSearch(r.nopol);
    m.querySelector('#goWil').onclick = () => { BK.closeModal(); BK.state.f.wil = r.kab_kota; location.hash = '#pkb'; BK.rerender(); };
    const g = m.querySelector('#goTg'); if (g) g.onclick = () => { BK.closeModal(); BK.state.f = { wil: r.kab_kota, jenis: '', pemilik: '' }; BK.state.tg = { lama: String(r.lama_tunggak_tahun), wil: '' }; location.hash = '#tunggakan'; BK.rerender(); };
  };

  /* ---------- Profil perusahaan PAP/PAB ---------- */
  BK.showPerusahaan = (r) => {
    const gPab = (!r.regPab && r.pab > 0) ? r.pab : 0, gPap = (!r.regPap && r.pap > 0) ? r.pap : 0;
    const peers = BK.db.pap.filter(x => x.sektor === r.sektor);
    const m = openModal(`<div class="modal-head"><div style="flex:1"><div class="note">Profil perusahaan · ${esc(r.id)}</div><h3 style="font-size:18px">${esc(r.nama)}</h3></div><button class="btn" id="backSearch">← Cari</button><button class="btn" data-close>Tutup</button></div>
      <div class="modal-body">
        <div class="prof-grid">
          <dl class="kv"><dt>Sektor</dt><dd>${esc(r.sektor)}</dd><dt>Wilayah</dt><dd>${esc(r.wil)}</dd><dt>Kendaraan plat luar</dt><dd>${fmt.int(r.plat)} unit</dd></dl>
          <dl class="kv"><dt>Alat berat</dt><dd>${fmt.int(r.alat)} unit</dd><dt>Nilai jual alat berat</dt><dd>${fmt.rp(r.nja)}</dd><dt>Potensi PAB (0,2%)</dt><dd>${fmt.rpFull(r.pab)}</dd><dt>Terdaftar PAB</dt><dd>${r.pab > 0 ? (r.regPab ? BK.badge('Ya', 'good') : BK.badge('Belum', 'crit')) : BK.badge('N/A', 'neutral')}</dd></dl>
          <dl class="kv"><dt>Nilai perolehan air</dt><dd>${fmt.rp(r.npa)}</dd><dt>Potensi PAP (10%)</dt><dd>${fmt.rpFull(r.pap)}</dd><dt>Terdaftar PAP</dt><dd>${r.pap > 0 ? (r.regPap ? BK.badge('Ya', 'good') : BK.badge('Belum', 'crit')) : BK.badge('N/A', 'neutral')}</dd><dt><b>Celah belum terdaftar</b></dt><dd><b>${fmt.rpFull(gPab + gPap)}</b></dd></dl>
        </div>
        <p class="note">Dibanding ${peers.length} perusahaan ${esc(r.sektor)}: rata-rata alat berat ${fmt.dec(S.mean(peers, x => x.alat), 1)} unit, rata-rata potensi PAB ${fmt.rp(S.mean(peers, x => x.pab))}, PAP ${fmt.rp(S.mean(peers, x => x.pap))}.</p>
        <p><b>Rekomendasi:</b> ${[gPab ? 'terbitkan pendaftaran/SKPD jabatan PAB' : '', gPap ? 'verifikasi izin pengambilan air & daftarkan PAP' : '', r.plat >= 5 ? `dorong mutasi masuk ${r.plat} kendaraan berplat luar` : '', r.alat === 0 && r.regPab ? 'mutakhirkan status PAB (tidak ada alat berat tercatat)' : ''].filter(Boolean).join('; ') || 'pemantauan rutin'}.</p>
        <button class="btn" id="goSek">Analisis sektor ${esc(r.sektor)}</button>
      </div>`);
    m.querySelector('#backSearch').onclick = () => BK.openSearch(r.nama);
    m.querySelector('#goSek').onclick = () => { BK.closeModal(); BK.state.pf.sektor = r.sektor; location.hash = '#pappab'; BK.rerender(); };
  };

  /* ================= HALAMAN SIMULASI KEBIJAKAN ================= */
  const PRESETS = {
    data: { label: 'Sesuai data', v: { disk: 25, diskT: 'semua', bunga: 1, cap: 0, t1: 40, t2: 25, t3: 10, t4: 2, porsiUmum: 0, tarifUmum: 5, progHari: 0, progUp: 0 } },
    regulasi: { label: 'Patuh regulasi', v: { disk: 25, diskT: 'pribadi', bunga: 1, cap: 1, t1: 40, t2: 25, t3: 10, t4: 2, porsiUmum: 30, tarifUmum: 5, progHari: 0, progUp: 0 } },
    agresif: { label: 'Penagihan intensif', v: { disk: 25, diskT: 'pribadi', bunga: 1, cap: 1, t1: 70, t2: 45, t3: 20, t4: 5, porsiUmum: 30, tarifUmum: 5, progHari: 0, progUp: 0 } },
    program: { label: 'Program insentif 90 hari', v: { disk: 25, diskT: 'pribadi', bunga: 1, cap: 1, t1: 40, t2: 25, t3: 10, t4: 2, porsiUmum: 30, tarifUmum: 5, progHari: 90, progUp: 40 } }
  };
  const CTL = [
    { g: 'A. Insentif pokok PKB', k: 'disk', label: 'Diskon pokok PKB', min: 0, max: 50, step: 1, f: v => v + '%', help: 'Data latihan memakai 25%. Diskon mengurangi PKB terutang & opsen (66% × PKB terutang).' },
    { g: 'B. Sanksi administratif', k: 'bunga', label: 'Bunga keterlambatan per bulan', min: 0, max: 2, step: 0.1, f: v => fmt.dec(v, 1) + '%', help: 'PP 35/2023: 1% per bulan. Jumlah bulan diturunkan dari denda di data.' },
    { g: 'C. Tingkat tertagih tunggakan', k: 't1', label: 'Segmen S1 (pengingat digital)', min: 0, max: 100, step: 1, f: v => v + '%', help: '% piutang segmen ini yang diperkirakan tertagih dalam setahun.' },
    { g: 'C. Tingkat tertagih tunggakan', k: 't2', label: 'Segmen S2 (penagihan aktif)', min: 0, max: 100, step: 1, f: v => v + '%' },
    { g: 'C. Tingkat tertagih tunggakan', k: 't3', label: 'Segmen S3 (jemput bola)', min: 0, max: 100, step: 1, f: v => v + '%' },
    { g: 'C. Tingkat tertagih tunggakan', k: 't4', label: 'Segmen S4 (verifikasi)', min: 0, max: 100, step: 1, f: v => v + '%' },
    { g: 'D. PBBKB kendaraan umum', k: 'porsiUmum', label: 'Porsi BBM kendaraan umum', min: 0, max: 60, step: 1, f: v => v + '%', help: 'Porsi volume SPBU Umum & Angkutan/Logistik yang dipakai kendaraan umum (data tidak memisahkan).' },
    { g: 'D. PBBKB kendaraan umum', k: 'tarifUmum', label: 'Tarif PBBKB kendaraan umum', min: 0, max: 10, step: 0.5, f: v => fmt.dec(v, 1) + '%', help: 'Perda Kalsel 1/2024: 50% lebih rendah dari tarif kendaraan pribadi (10% → 5%).' },
    { g: 'E. Program insentif/pemutihan', k: 'progHari', label: 'Durasi program (hari kerja)', min: 0, max: 150, step: 5, f: v => v + ' hari', help: 'Pemutihan 2025 berlangsung 129 hari kerja; Insentif 2026 86 hari (s.d. data).' },
    { g: 'E. Program insentif/pemutihan', k: 'progUp', label: 'Uplift nilai transaksi per hari', min: 0, max: 100, step: 1, f: v => v + '%', help: 'Data: Pemutihan 2025 +62%, Insentif 2026 +38% terhadap periode Normal.' }
  ];

  function simulate(sim) {
    const db = BK.db, seg = BK.segOf;
    const d = sim.disk / 100;
    let baseTer = 0, scTer = 0, baseOps = 0, scOps = 0, baseTerL = 0, scTerL = 0, baseOpsL = 0, scOpsL = 0;
    let baseDen = 0, scDen = 0, basePiut = 0, scPiut = 0;
    const coll = { S1: { n: 0, prov: 0, kab: 0, piut: 0 }, S2: { n: 0, prov: 0, kab: 0, piut: 0 }, S3: { n: 0, prov: 0, kab: 0, piut: 0 }, S4: { n: 0, prov: 0, kab: 0, piut: 0 } };
    const rate = { S1: sim.t1 / 100, S2: sim.t2 / 100, S3: sim.t3 / 100, S4: sim.t4 / 100 };
    const byWil = new Map();
    for (const r of db.pkb) {
      const apply = sim.diskT === 'semua' || r.jenis_pemilik === 'Pribadi';
      const same = apply && sim.disk === 25; // identik dengan kondisi data → pakai nilai data (hindari selisih pembulatan)
      const ter = same ? r.pokok_setelah_insentif : Math.round(r.pokok_pkb * (apply ? 1 - d : 1)), ops = same ? r.opsen_pkb : Math.round(ter * 0.66);
      baseTer += r.pokok_setelah_insentif; scTer += ter; baseOps += r.opsen_pkb; scOps += ops;
      if (r.lunas) { baseTerL += r.pokok_setelah_insentif; scTerL += ter; baseOpsL += r.opsen_pkb; scOpsL += ops; }
      if (r.menunggak) {
        const months = r.pokok_setelah_insentif > 0 ? Math.round(r.denda / (0.01 * r.pokok_setelah_insentif)) : 0;
        const mEff = sim.cap ? Math.min(months, 24) : months;
        const den = Math.round(ter * sim.bunga / 100 * mEff);
        baseDen += r.denda; scDen += den; basePiut += r.piutang;
        const p = ter + ops + den; scPiut += p;
        const s = seg(r).id; const c = coll[s]; c.n++; c.piut += p; c.prov += (ter + den) * rate[s]; c.kab += ops * rate[s];
        const w = byWil.get(r.kab_kota) || { wil: r.kab_kota, n: 0, piutBase: 0, piut: 0, prov: 0, kab: 0 };
        w.n++; w.piutBase += r.piutang; w.piut += p; w.prov += (ter + den) * rate[s]; w.kab += ops * rate[s]; byWil.set(r.kab_kota, w);
      }
    }
    // PBBKB 12 bulan terakhir
    const ws = M.wapuSummary(db);
    let pbBase = 0, pbDelta = 0;
    if (ws) {
      db.wapu.filter(r => ws.last12.includes(r.bulan)).forEach(r => {
        pbBase += r.pbbkb;
        if (/SPBU|Angkutan/i.test(r.sektor)) pbDelta += r.nilai * (sim.porsiUmum / 100) * (sim.tarifUmum / 100 - r.tarif);
      });
    }
    // Program
    const tp = M.trxProgram(db), normal = tp ? tp.res.find(x => /normal/i.test(x.program)) : null;
    const ref = tp ? tp.res.find(x => /pemutihan/i.test(x.program)) || tp.res.find(x => x.upliftNilai != null) : null;
    const progAdd = normal ? normal.nilai * sim.progUp / 100 * sim.progHari : 0;
    const patuhPerUp = (ref && normal && ref.upliftNilai) ? (ref.patuh - normal.patuh) / ref.upliftNilai : 0;
    const progPatuh = patuhPerUp * sim.progUp / 100 * sim.progHari;
    const collProv = S.sum(Object.values(coll), c => c.prov), collKab = S.sum(Object.values(coll), c => c.kab);
    return { baseTer, scTer, baseOps, scOps, baseTerL, scTerL, baseOpsL, scOpsL, baseDen, scDen, basePiut, scPiut, coll, collProv, collKab, byWil: [...byWil.values()], pbBase, pbDelta, progAdd, progPatuh, normal };
  }

  BK.simulate = (sim) => simulate(sim);
  BK.pages.simulasi = {
    num: 7, title: 'Simulasi Kebijakan (What-if)', group: 'Kebijakan',
    render(main) {
      const sim = BK.state.sim;
      const groups = [...new Set(CTL.map(c => c.g))];
      main.innerHTML = `
      <div class="page-head"><h1>Simulasi Kebijakan (What-if)</h1>
        <p>Geser slider untuk menguji dampak kebijakan terhadap penerimaan: besaran & sasaran diskon PKB, bunga dan plafon denda, efektivitas penagihan per segmen, tarif PBBKB kendaraan umum, serta program insentif. Semua angka dihitung ulang seketika dari data objek PKB, pbbkb_wapu, dan transaksi_harian.</p></div>
      <div class="filters"><span class="note">Skenario cepat:</span><div class="preset" id="presets">${Object.entries(PRESETS).map(([k, p]) => `<button data-p="${k}">${p.label}</button>`).join('')}</div><span class="spacer"></span><span class="note">Segmen penagihan mengikuti pengaturan di halaman Tunggakan (S1 ≤ ${BK.state.seg.a} th, S2 ≤ ${BK.state.seg.b} th, S3 ≤ ${BK.state.seg.c} th).</span></div>
      <div class="grid">
        <section class="span-12"><div class="sim-grid">
          ${groups.map(g => `<div class="sim-group"><h4>${g}${g.startsWith('A') ? `<select id="diskT" class="btn"><option value="semua" ${sim.diskT === 'semua' ? 'selected' : ''}>Semua pemilik</option><option value="pribadi" ${sim.diskT === 'pribadi' ? 'selected' : ''}>Hanya pribadi</option></select>` : g.startsWith('B') ? `<label class="toggle"><input type="checkbox" id="capT" ${sim.cap ? 'checked' : ''}> Plafon 24 bulan</label>` : ''}</h4>
            ${CTL.filter(c => c.g === g).map(c => `<div class="sim-ctl"><div class="row"><label for="sl-${c.k}">${c.label}</label><output id="o-${c.k}">${c.f(sim[c.k])}</output></div><input type="range" id="sl-${c.k}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" value="${sim[c.k]}">${c.help ? `<small>${c.help}</small>` : ''}</div>`).join('')}</div>`).join('')}
        </div></section>
        <div class="span-12" id="simOut"></div>
      </div>`;
      const out = document.getElementById('simOut');
      let tm = null;
      const update = () => { BK.destroyCharts(); BK.stopAnims(); const g = document.getElementById('simAnimGrid'); if (g) g.remove(); renderOut(out); BK._pageEntry = false; if (BK.ANIM.simulasi) BK.ANIM.simulasi(main); const qs = BK.stateToQuery(); BK._lastHash = 'simulasi' + (qs ? '?' + qs : ''); try { history.replaceState(null, '', '#' + BK._lastHash); } catch (e) { } };
      main.querySelectorAll('input[type=range]').forEach(inp => inp.addEventListener('input', () => {
        const c = CTL.find(x => x.k === inp.dataset.k); sim[c.k] = +inp.value; document.getElementById('o-' + c.k).textContent = c.f(sim[c.k]);
        clearTimeout(tm); tm = setTimeout(update, 120);
      }));
      document.getElementById('diskT').onchange = e => { sim.diskT = e.target.value; update(); };
      document.getElementById('capT').onchange = e => { sim.cap = e.target.checked ? 1 : 0; update(); };
      main.querySelectorAll('#presets button').forEach(b => b.onclick = () => { Object.assign(sim, PRESETS[b.dataset.p].v); BK.rerender(); });
      renderOut(out);
    }
  };

  function renderOut(out) {
    const sim = BK.state.sim, r = simulate(sim), th = BK.theme();
    const dDisk = (r.scTerL - r.baseTerL);            // perubahan PKB provinsi dari objek lunas (realisasi)
    const dOpsL = (r.scOpsL - r.baseOpsL);
    const dDen = r.scDen - r.baseDen;
    const comps = [
      { k: 'PKB dari objek lunas (perubahan diskon)', v: dDisk, note: 'provinsi' },
      { k: 'Opsen dari objek lunas (perubahan diskon)', v: dOpsL, note: 'kab/kota' },
      { k: 'Tagihan tunggakan tertagih — provinsi', v: r.collProv, note: 'pokok + denda' },
      { k: 'Tagihan tunggakan tertagih — opsen', v: r.collKab, note: 'kab/kota' },
      { k: 'PBBKB: tarif kendaraan umum', v: r.pbDelta, note: '12 bulan' },
      { k: 'Program insentif: tambahan transaksi', v: r.progAdd, note: 'kotor' }
    ];
    const netProv = dDisk + r.collProv + r.pbDelta + r.progAdd, netKab = dOpsL + r.collKab;
    const segIds = ['S1', 'S2', 'S3', 'S4'];
    out.innerHTML = `
      <div class="kpis">
        ${BK.kpi('Dampak bersih — provinsi', `<span class="${netProv >= 0 ? 'delta-up' : 'delta-down'}">${netProv >= 0 ? '+' : ''}${fmt.rp(netProv)}</span>`, 'perubahan diskon + tunggakan tertagih + PBBKB + program')}
        ${BK.kpi('Dampak bersih — kab/kota (opsen)', `<span class="${netKab >= 0 ? 'delta-up' : 'delta-down'}">${netKab >= 0 ? '+' : ''}${fmt.rp(netKab)}</span>`, 'opsen objek lunas + opsen tunggakan tertagih')}
        ${BK.kpi('Biaya fiskal diskon (semua objek)', fmt.rp(BK.db.pkb.reduce((s, x) => s + x.pokok_pkb, 0) - r.scTer), `data: ${fmt.rp(BK.db.pkb.reduce((s, x) => s + x.pokok_pkb, 0) - r.baseTer)}`)}
        ${BK.kpi('Total denda tunggakan', fmt.rp(r.scDen), `data ${fmt.rp(r.baseDen)} · ${BK.delta(r.scDen / r.baseDen - 1, 1, true)}`)}
        ${BK.kpi('Piutang tunggakan (skenario)', fmt.rp(r.scPiut), `data ${fmt.rp(r.basePiut)}`)}
        ${BK.kpi('Perkiraan tertagih', fmt.rp(r.collProv + r.collKab), `${fmt.pct((r.collProv + r.collKab) / Math.max(1, r.scPiut))} dari piutang skenario`)}
      </div>
      <div class="grid">
        ${BK.card('wf', 'Komponen dampak terhadap penerimaan', 'Biru = menambah, merah = mengurangi. Komponen diskon dihitung terhadap kondisi data (diskon 25% ke semua pemilik). Panjang batang relatif terhadap komponen terbesar.', `<div class="dbars">${(() => { const mx = Math.max(1, ...comps.map(c => Math.abs(c.v))); return comps.map(c => `<div class="dbar"><div class="dlab">${esc(c.k)}<span class="note"> · ${esc(c.note)}</span></div><div class="dtrack"><span class="dneg">${c.v < 0 ? `<i style="width:${Math.max(c.v ? 0.6 : 0, 100 * Math.abs(c.v) / mx)}%;background:${th.series[7]}"></i>` : ''}</span><span class="dpos">${c.v > 0 ? `<i style="width:${Math.max(0.6, 100 * c.v / mx)}%;background:${th.series[0]}"></i>` : ''}</span></div><div class="dval ${c.v > 0 ? 'delta-up' : c.v < 0 ? 'delta-down' : ''}">${c.v > 0 ? '+' : ''}${fmt.rp(c.v)}</div></div>`).join(''); })()}</div>`, 7)}
        ${BK.card('sc', 'Perkiraan tertagih per segmen', 'Piutang skenario × tingkat tertagih; dirinci provinsi vs opsen kab/kota', BK.chartBox('cSimSeg'), 5)}
        ${BK.card('sw', 'Perkiraan tertagih per wilayah', 'Diurutkan dari terbesar — bahan alokasi target per UPPD', '<div id="tblSimW"></div>', 12)}
        <section class="insight span-12"><h3>Interpretasi skenario</h3>
          <ul>
            <li><b>Diskon ${sim.disk}% untuk ${sim.diskT === 'semua' ? 'semua pemilik' : 'kendaraan pribadi saja'}:</b> ${dDisk === 0 ? 'sama dengan kondisi data.' : `${dDisk > 0 ? 'menambah' : 'mengurangi'} PKB provinsi dari objek yang sudah lunas sebesar ${fmt.rp(Math.abs(dDisk))} dan opsen kab/kota ${fmt.rp(Math.abs(dOpsL))} dibanding kondisi data.`} Setiap 1 poin persen diskon setara ≈ ${fmt.rp(BK.db.pkb.filter(x => x.lunas && (sim.diskT === 'semua' || x.jenis_pemilik === 'Pribadi')).reduce((s, x) => s + x.pokok_pkb, 0) / 100)} PKB objek lunas.</li>
            <li><b>Denda:</b> bunga ${fmt.dec(sim.bunga, 1)}%/bulan ${sim.cap ? 'dengan plafon 24 bulan' : 'tanpa plafon'} menghasilkan denda ${fmt.rp(r.scDen)} (${BK.delta(r.scDen / r.baseDen - 1, 1, true)} vs data). ${sim.cap ? 'Angka ini lebih realistis untuk proyeksi karena sesuai PP 35/2023.' : 'Tanpa plafon, ketetapan berisiko dibatalkan/dikeberatani.'}</li>
            <li><b>Penagihan:</b> dengan asumsi tertagih ${segIds.map(s => `${s} ${sim['t' + s.slice(1)]}%`).join(', ')}, perkiraan tertagih ${fmt.rp(r.collProv + r.collKab)}, dengan ${fmt.pct(r.coll.S1.prov / Math.max(1, r.collProv))} bagian provinsi berasal dari segmen S1 — memperkuat argumen otomasi pengingat untuk tunggakan baru.</li>
            <li><b>PBBKB kendaraan umum:</b> ${sim.porsiUmum ? `bila ${sim.porsiUmum}% BBM sektor SPBU & angkutan dipakai kendaraan umum dengan tarif ${fmt.dec(sim.tarifUmum, 1)}%, penerimaan 12 bulan berubah ${fmt.rp(r.pbDelta)} (${fmt.signPct(r.pbDelta / Math.max(1, r.pbBase))} dari ${fmt.rp(r.pbBase)}). Ini mengukur besarnya potensi kelebihan pungut bila tarif khusus tidak diterapkan.` : 'atur porsi BBM kendaraan umum untuk melihat dampak penerapan tarif khusus.'}</li>
            <li><b>Program insentif:</b> ${sim.progHari && sim.progUp ? `program ${sim.progHari} hari dengan uplift ${sim.progUp}% diperkirakan menambah transaksi ${fmt.rp(r.progAdd)} dan mengembalikan ≈ ${fmt.int(r.progPatuh)} penunggak menjadi pembayar patuh (dikalibrasi dari Pemutihan 2025). Angka kotor — belum dikurangi denda yang dihapus.` : 'atur durasi dan uplift untuk memperkirakan tambahan penerimaan program.'}</li>
          </ul>
          <p class="note">Simulasi bersifat ilustratif (data sintetis, efek dianggap independen & tidak saling memengaruhi). Gunakan untuk diskusi kebijakan, bukan sebagai angka target resmi.</p>
        </section>
      </div>`;
    BK.chart('cSimSeg', { type: 'bar', data: { labels: segIds.map(s => `${s} (${fmt.int(r.coll[s].n)})`), datasets: [{ label: 'Provinsi (pokok + denda)', data: segIds.map(s => r.coll[s].prov), backgroundColor: th.series[0] }, { label: 'Opsen kab/kota', data: segIds.map(s => r.coll[s].kab), backgroundColor: th.series[2] }] }, options: { scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } } }, { y: 'rp' });
    BK.table('tblSimW', r.byWil.map(w => Object.assign(w, { tot: w.prov + w.kab, rate: (w.prov + w.kab) / w.piut })), [
      { key: 'wil', label: 'Wilayah' }, { key: 'n', label: 'Penunggak', num: true, fmt: v => fmt.int(v) },
      { key: 'piutBase', label: 'Piutang (data)', num: true, fmt: v => fmt.rp(v) }, { key: 'piut', label: 'Piutang (skenario)', num: true, fmt: v => fmt.rp(v) },
      { key: 'prov', label: 'Tertagih provinsi', num: true, fmt: v => fmt.rp(v) }, { key: 'kab', label: 'Tertagih opsen', num: true, fmt: v => fmt.rp(v) },
      { key: 'tot', label: 'Total tertagih', num: true, fmt: v => `<b>${fmt.rp(v)}</b>` }, { key: 'rate', label: '% tertagih', num: true, fmt: v => fmt.pct(v) }
    ], { search: false, sortKey: 6, pageSize: 15, filename: 'simulasi_tertagih_wilayah.csv' });
  }
})();
