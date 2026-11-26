/* =========================================================
   pages-b.js — Halaman 4 (Tunggakan & Penagihan), 5 (Kanal & Ketepatan Bayar),
   6 (Transaksi Harian & Evaluasi Insentif)
   ========================================================= */
'use strict';
(function () {
  const { fmt, stats: S, esc, M } = BK;

  // Segmen penagihan — batas tahun dapat diatur pengguna (BK.state.seg)
  const getSEG = () => {
    const g = BK.state.seg;
    return [
      { id: 'S1', nama: 'Pengingat digital', krit: `Tunggak ≤ ${g.a} th, objek aktif`, aksi: 'Notifikasi WA/SMS/e-Samsat, tautan bayar QRIS, insentif tepat waktu', test: r => r.status_objek === 'Aktif' && r.lama_tunggak_tahun <= g.a },
      { id: 'S2', nama: 'Penagihan aktif', krit: `Tunggak ${g.a + 1 === g.b ? g.b : (g.a + 1) + '–' + g.b} th, objek aktif`, aksi: 'Surat teguran/STPD, Samsat Keliling, razia gabungan dengan Ditlantas', test: r => r.status_objek === 'Aktif' && r.lama_tunggak_tahun > g.a && r.lama_tunggak_tahun <= g.b },
      { id: 'S3', nama: 'Jemput bola', krit: `Tunggak ${g.b + 1 === g.c ? g.c : (g.b + 1) + '–' + g.c} th, objek aktif`, aksi: 'Kunjungan door-to-door, kerja sama kelurahan/desa, pemutihan bersyarat', test: r => r.status_objek === 'Aktif' && r.lama_tunggak_tahun > g.b && r.lama_tunggak_tahun <= g.c },
      { id: 'S4', nama: 'Verifikasi & pemutakhiran', krit: `Tunggak > ${g.c} th atau objek non-aktif`, aksi: 'Verifikasi keberadaan objek, blokir/penghapusan registrasi sesuai ketentuan, usulan penghapusan piutang', test: r => true }
    ];
  };
  let SEG = getSEG();
  const segOf = r => (SEG.find(s => s.test(r)) || SEG[3]);
  BK.segOf = r => { SEG = getSEG(); return segOf(r); };

  /* ================= HALAMAN 4 — TUNGGAKAN & PENAGIHAN ================= */
  BK.pages.tunggakan = {
    num: 4, title: 'Tunggakan & Prioritas Penagihan', group: 'Data PKB',
    render(main) {
      const db = BK.db, rows = BK.pkbFiltered(), T = rows.filter(r => r.menunggak), th = BK.theme();
      SEG = getSEG(); const sg = BK.state.seg, tg = BK.state.tg;
      const piut = S.sum(T, r => r.piutang), pokok = S.sum(T, r => r.pokok_setelah_insentif), ops = S.sum(T, r => r.opsen_pkb), den = S.sum(T, r => r.denda);
      const lamaKeys = S.uniq(T, 'lama_tunggak_tahun').sort((a, b) => a - b);
      const byLama = lamaKeys.map(k => { const rs = T.filter(r => r.lama_tunggak_tahun === k); return { k, n: rs.length, piut: S.sum(rs, r => r.piutang), pokok: S.sum(rs, r => r.pokok_setelah_insentif), opsen: S.sum(rs, r => r.opsen_pkb), denda: S.sum(rs, r => r.denda), cap: S.sum(rs, r => Math.min(r.denda, 0.24 * r.pokok_setelah_insentif)) }; });
      const capEx = S.sum(byLama, x => x.denda - x.cap);
      const p90 = S.quantile(T.map(r => r.piutang), sg.p / 100);
      const Tp = T.filter(r => (tg.lama === '' || String(r.lama_tunggak_tahun) === String(tg.lama)) && (!tg.wil || r.kab_kota === tg.wil));
      const sorted = [...T].sort((a, b) => b.piutang - a.piutang);
      let cum = 0; const cumArr = sorted.map(r => (cum += r.piutang) / piut);
      const top10 = cumArr[Math.max(0, Math.ceil(sorted.length * 0.1) - 1)] || 0, top20 = cumArr[Math.max(0, Math.ceil(sorted.length * 0.2) - 1)] || 0;
      const gini = S.gini(T.map(r => r.piutang));
      const segs = SEG.map(s => { const rs = T.filter(r => segOf(r) === s); return Object.assign({}, s, { n: rs.length, piut: S.sum(rs, r => r.piutang), avg: S.mean(rs, r => r.piutang), mobil: rs.filter(r => r.jenis_kendaraan !== 'Sepeda Motor').length }); });
      const wils = db.wilayahList.filter(w => T.some(r => r.kab_kota === w));
      const hv = (w, k) => S.sum(T.filter(r => r.kab_kota === w && r.lama_tunggak_tahun === k), r => r.piutang);
      const maxH = Math.max(...wils.flatMap(w => lamaKeys.map(k => hv(w, k))));

      main.innerHTML = `
      <div class="page-head"><h1>Tunggakan & Prioritas Penagihan</h1>
        <p><span class="sheet-tag">wp_pkb_bersih</span> Analisis umur tunggakan (aging), konsentrasi piutang, kewajaran denda terhadap plafon PP 35/2023, segmentasi tindakan penagihan, dan daftar prioritas objek.</p></div>
      ${BK.pkbFilterBar(() => BK.rerender())}
      <div class="filters" id="segCtl">
        <span class="note"><b>Atur segmen:</b></span>
        <label>S1 ≤ (th)<input type="number" min="1" max="10" data-s="a" value="${sg.a}"></label>
        <label>S2 ≤ (th)<input type="number" min="1" max="10" data-s="b" value="${sg.b}"></label>
        <label>S3 ≤ (th)<input type="number" min="1" max="10" data-s="c" value="${sg.c}"></label>
        <label>★ Prioritas ≥ persentil<input type="number" min="50" max="99" data-s="p" value="${sg.p}"></label>
        <span class="spacer"></span><button class="btn" id="segReset">Default (1/3/5, P90)</button>
      </div>
      <div class="kpis">
        ${BK.kpi('Objek menunggak', fmt.int(T.length), `${fmt.pct(T.length / Math.max(1, rows.length))} dari objek terpilih`)}
        ${BK.kpi('Total piutang', fmt.rp(piut), `Pokok ${fmt.rp(pokok)} · opsen ${fmt.rp(ops)} · denda ${fmt.rp(den)}`)}
        ${BK.kpi('Rata-rata lama tunggak', fmt.dec(S.mean(T, r => r.lama_tunggak_tahun), 2) + ' th', `${fmt.pct(T.filter(r => r.lama_tunggak_tahun >= 3).length / Math.max(1, T.length))} sudah ≥ 3 tahun`)}
        ${BK.kpi('Konsentrasi piutang', fmt.pct(top20), `dipegang 20% penunggak terbesar · Gini ${fmt.dec(gini, 2)}`)}
        ${BK.kpi('Denda di atas plafon 24 bln', fmt.rp(capEx), `${fmt.pct(capEx / Math.max(1, den))} dari total denda tercatat`)}
      </div>
      <div class="grid">
        ${BK.card('agingN', 'Aging tunggakan — komposisi piutang', 'Pokok terutang, opsen & denda per lama tunggakan (tumpuk)', BK.chartBox('cAging'), 7)}
        ${BK.card('agingC', 'Jumlah objek per lama tunggakan', 'Jumlah objek & rata-rata piutang per objek', BK.chartBox('cAgingN'), 5)}
        ${BK.card('heat', 'Peta panas piutang: wilayah × lama tunggakan', 'Nilai piutang (Rp); makin gelap makin besar. Klik sel untuk memfilter daftar prioritas.', '<div id="heatTg"></div>', 12)}
        ${BK.card('pareto', 'Kurva konsentrasi (Pareto) piutang', 'Pangsa kumulatif piutang vs pangsa kumulatif penunggak (diurutkan dari terbesar)', BK.chartBox('cPareto'), 6)}
        ${BK.card('denda', 'Denda tercatat vs plafon PP 35/2023', 'Plafon: 1%/bulan × maks. 24 bulan = 24% pokok terutang', BK.chartBox('cDenda'), 6)}
        ${BK.card('seg', 'Segmentasi strategi penagihan', 'Aturan segmen dapat diadaptasi sesuai SOP Bapenda', '<div id="tblSeg"></div>', 12)}
        ${BK.card('prio', 'Daftar prioritas penagihan', `Diurutkan menurut nilai piutang; ★ = di atas persentil-${sg.p} (${fmt.rp(p90)}). Klik grafik aging / sel peta panas untuk memfilter tabel ini.`, `<div class="chips">${tg.lama !== '' ? `<span class="chip">Lama: ${esc(tg.lama)} th<button data-clr="lama" title="Hapus">✕</button></span>` : ''}${tg.wil ? `<span class="chip">Wilayah: ${esc(tg.wil)}<button data-clr="wil" title="Hapus">✕</button></span>` : ''}</div><div id="tblPrio"></div>`, 12)}
        <section class="insight span-12"><h3>Analisis deskriptif</h3>
          <p><b>Profil umur.</b> ${byLama.length ? `Tunggakan 1 tahun mendominasi jumlah objek (${fmt.pct((byLama[0] || {}).n / Math.max(1, T.length))}), namun piutang menumpuk pada tunggakan panjang karena denda bertambah dan pokok diakumulasikan: objek ≥ 4 tahun hanya ${fmt.pct(T.filter(r => r.lama_tunggak_tahun >= 4).length / Math.max(1, T.length))} objek tetapi memegang ${fmt.pct(S.sum(T.filter(r => r.lama_tunggak_tahun >= 4), r => r.piutang) / Math.max(1, piut))} piutang.` : ''} Pola ini khas portofolio piutang pajak kendaraan: peluang tertagih menurun tajam setelah tahun kedua, sehingga intervensi <b>paling hemat biaya</b> ada di segmen 1 tahun.</p>
          <p><b>Konsentrasi.</b> 10% penunggak terbesar memegang ${fmt.pct(top10)} piutang dan 20% terbesar memegang ${fmt.pct(top20)}. Penagihan terarah ke ${fmt.int(Math.ceil(T.length * 0.2))} objek bernilai tinggi—umumnya roda empat, truk dan bus—memberi hasil per kunjungan jauh lebih besar dibanding pendekatan merata.</p>
          <p><b>Kewajaran denda.</b> Denda tercatat ${fmt.rp(den)}; bila dibatasi plafon 24 bulan, nilainya menjadi ${fmt.rp(den - capEx)} (selisih ${fmt.rp(capEx)}). Proyeksi penerimaan dari denda sebaiknya memakai angka setelah plafon agar target tidak terlalu tinggi (<i>overstated</i>) dan ketetapan tidak cacat hukum.</p>
          <p><b>Tindakan.</b> Segmen <i>${esc(segs[0].nama)}</i> (${fmt.int(segs[0].n)} objek, ${fmt.rp(segs[0].piut)}) cocok untuk otomasi notifikasi; segmen <i>${esc(segs[3].nama)}</i> (${fmt.int(segs[3].n)} objek, ${fmt.rp(segs[3].piut)}) lebih tepat ditangani dengan pemutakhiran data dan prosedur penghapusan, bukan penagihan agresif.</p>
        </section>
      </div>`;

      main.querySelectorAll('#segCtl input').forEach(inp => inp.addEventListener('change', () => {
        const v = Math.round(+inp.value); if (isNaN(v)) return; const n = Object.assign({}, sg, { [inp.dataset.s]: v });
        if (!(n.a < n.b && n.b < n.c) || n.p < 50 || n.p > 99) { BK.toast('Batas segmen harus naik: S1 < S2 < S3; persentil 50–99.'); inp.value = sg[inp.dataset.s]; return; }
        BK.state.seg = n; BK.rerender();
      }));
      document.getElementById('segReset').onclick = () => { BK.state.seg = { a: 1, b: 3, c: 5, p: 90 }; BK.rerender(); };
      main.querySelectorAll('[data-clr]').forEach(b => b.onclick = () => { BK.state.tg[b.dataset.clr] = ''; BK.rerender(); });
      const pickLama = e => { const k = String(byLama[e.index].k); BK.state.tg.lama = BK.state.tg.lama === k ? '' : k; BK.rerender(); setTimeout(() => document.getElementById('card-prio').scrollIntoView({ behavior: 'smooth' }), 50); };
      BK.chart('cAging', {
        type: 'bar', data: { labels: byLama.map(x => x.k + ' th'), datasets: [
          { label: 'Pokok terutang', data: byLama.map(x => x.pokok), backgroundColor: th.series[0] },
          { label: 'Opsen', data: byLama.map(x => x.opsen), backgroundColor: th.series[2] },
          { label: 'Denda', data: byLama.map(x => x.denda), backgroundColor: th.series[1] }] },
        options: { scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } }
      }, { y: 'rp', onClick: pickLama, hint: 'Klik batang untuk memfilter daftar prioritas' });
      BK.chart('cAgingN', {
        type: 'bar', data: { labels: byLama.map(x => x.k + ' th'), datasets: [{ label: 'Objek', data: byLama.map(x => x.n), backgroundColor: th.series[0] }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => ` Rata-rata piutang: ${fmt.rp(byLama[c.dataIndex].piut / byLama[c.dataIndex].n)}` } } } }
      }, { y: 'int', onClick: pickLama, hint: 'Klik batang untuk memfilter daftar prioritas' });
      BK.heatTable('heatTg', wils, lamaKeys, hv, v => v ? BK.seqColor(0.08 + 0.92 * Math.sqrt(v / maxH)) : th.mid, (v, short) => short ? fmt.num(v, 0) : fmt.rp(v), { corner: 'Wilayah \\ lama', colLabel: c => c + ' th', rowTotal: w => fmt.rp(S.sum(T.filter(r => r.kab_kota === w), r => r.piutang), 1), rowTotalLabel: 'Total', onCell: (w, k) => { BK.state.tg = { lama: String(k), wil: w }; BK.rerender(); setTimeout(() => document.getElementById('card-prio').scrollIntoView({ behavior: 'smooth' }), 50); } });
      const step = Math.max(1, Math.floor(sorted.length / 100));
      const pts = []; for (let i = 0; i < sorted.length; i += step) pts.push({ x: (i + 1) / sorted.length, y: cumArr[i] }); if (sorted.length) pts.push({ x: 1, y: 1 });
      BK.chart('cPareto', {
        type: 'line', data: { datasets: [{ label: 'Kumulatif piutang', data: pts, borderColor: th.series[0], backgroundColor: th.series[0], fill: false }, { label: 'Distribusi merata', data: [{ x: 0, y: 0 }, { x: 1, y: 1 }], borderColor: th.text2, borderDash: [4, 4], borderWidth: 1.5 }] },
        options: { parsing: false, scales: { x: { type: 'linear', min: 0, max: 1, ticks: { callback: v => fmt.pct(v, 0) }, title: { display: true, text: 'Pangsa kumulatif penunggak' }, grid: { display: true } }, y: { min: 0, max: 1, title: { display: true, text: 'Pangsa kumulatif piutang' } } }, plugins: { legend: { position: 'top', align: 'start' }, tooltip: { callbacks: { title: c => `${fmt.pct(c[0].parsed.x, 0)} penunggak terbesar`, label: c => ` ${fmt.pct(c.parsed.y)} piutang` } } } }
      }, { y: 'pct' });
      BK.chart('cDenda', {
        type: 'bar', data: { labels: byLama.map(x => x.k + ' th'), datasets: [{ label: 'Denda tercatat', data: byLama.map(x => x.denda), backgroundColor: th.series[1] }, { label: 'Denda sesuai plafon', data: byLama.map(x => x.cap), backgroundColor: th.series[0] }] },
        options: { plugins: { legend: { position: 'top', align: 'start' } } }
      }, { y: 'rp', onClick: pickLama, hint: 'Klik batang untuk memfilter daftar prioritas' });
      BK.table('tblSeg', segs, [
        { key: 'id', label: 'Segmen' }, { key: 'nama', label: 'Nama' }, { key: 'krit', label: 'Kriteria', wrap: true },
        { key: 'n', label: 'Objek', num: true, fmt: v => fmt.int(v) }, { key: 'mobil', label: 'Roda ≥ 4', num: true, fmt: v => fmt.int(v) },
        { key: 'piut', label: 'Piutang', num: true, fmt: v => fmt.rp(v) }, { key: 'avg', label: 'Rata-rata/objek', num: true, fmt: v => fmt.rp(v) },
        { key: 'aksi', label: 'Rekomendasi tindakan', wrap: true }
      ], { search: false, pageSize: 10, filename: 'segmen_penagihan.csv', footer: { id: 'Total', n: fmt.int(T.length), piut: fmt.rp(piut) } });
      BK.table('tblPrio', [...Tp].sort((a, b) => b.piutang - a.piutang).map(r => Object.assign({}, r, { seg: segOf(r).id + ' ' + segOf(r).nama, star: r.piutang >= p90 })), [
        { key: 'star', label: '★', fmt: v => v ? '★' : '', csv: r => r.star ? 'Ya' : '' },
        { key: 'id_objek', label: 'ID objek', fmt: v => `<span class="mono">${esc(v)}</span>` }, { key: 'nopol', label: 'Nopol', fmt: (v, r) => `<a href="#" data-obj="${esc(r.id_objek)}" title="Buka profil objek">${esc(v)}</a>` }, { key: 'nama_pemilik', label: 'Pemilik' },
        { key: 'kab_kota', label: 'Wilayah' }, { key: 'uppd', label: 'UPPD' }, { key: 'jenis_kendaraan', label: 'Jenis' }, { key: 'merek_tipe', label: 'Merek' },
        { key: 'lama_tunggak_tahun', label: 'Lama (th)', num: true }, { key: 'pokok_setelah_insentif', label: 'Pokok', num: true, fmt: v => fmt.rpFull(v) },
        { key: 'opsen_pkb', label: 'Opsen', num: true, fmt: v => fmt.rpFull(v) }, { key: 'denda', label: 'Denda', num: true, fmt: v => fmt.rpFull(v) },
        { key: 'piutang', label: 'Total piutang', num: true, fmt: v => `<b>${fmt.rpFull(v)}</b>` }, { key: 'status_objek', label: 'Status objek' }, { key: 'seg', label: 'Segmen' }
      ], { sortKey: 12, pageSize: 25, filename: 'prioritas_penagihan_pkb.csv' });
    }
  };

  /* ================= HALAMAN 5 — KANAL & KETEPATAN BAYAR ================= */
  BK.pages.kanal = {
    num: 5, title: 'Kanal & Ketepatan Bayar', group: 'Data PKB',
    render(main) {
      const db = BK.db, rows = BK.pkbFiltered(), th = BK.theme(), kn = BK.state.kn;
      const Pall = rows.filter(r => r.kanal_bayar), P = kn.kanal ? Pall.filter(r => r.kanal_bayar === kn.kanal) : Pall;
      const kanal = [...S.groupBy(Pall, 'kanal_bayar')].map(([k, rs]) => ({ k, n: rs.length, nilai: S.sum(rs, r => r.pokok_setelah_insentif + r.opsen_pkb), digital: BK.DIGITAL.has(k), late: S.mean(rs, r => r.late), pLate: rs.filter(r => r.late > 0).length / rs.length, tiket: S.mean(rs, r => r.pokok_setelah_insentif + r.opsen_pkb) })).sort((a, b) => b.n - a.n);
      const dig = Pall.filter(r => r.digital), konv = Pall.filter(r => !r.digital);
      const lateArr = P.map(r => r.late).filter(v => v != null);
      const pLate = lateArr.filter(v => v > 0).length / Math.max(1, lateArr.length);
      const byW = [...S.groupBy(Pall, 'kab_kota')].map(([k, rs]) => ({ k, d: rs.filter(r => r.digital).length / rs.length, n: rs.length })).sort((a, b) => b.d - a.d);
      const months = S.uniq(Pall.filter(r => r.bulan_bayar), 'bulan_bayar').sort();
      const lo = Math.min(...lateArr), hi = Math.max(...lateArr);
      const hist = []; for (let d = lo; d <= hi; d++) hist.push({ d, n: lateArr.filter(v => v === d).length });
      const jenis = S.uniq(Pall, 'jenis_kendaraan');
      const kanalNames = kanal.map(x => x.k);

      main.innerHTML = `
      <div class="page-head"><h1>Kanal & Ketepatan Bayar</h1>
        <p><span class="sheet-tag">wp_pkb_bersih</span> Kanal pembayaran (konvensional vs digital), selisih hari tanggal bayar terhadap jatuh tempo, dan pola pembayaran bulanan — bahan untuk strategi digitalisasi layanan Samsat.</p></div>
      ${BK.pkbFilterBar(() => BK.rerender())}
      ${kn.kanal ? `<div class="chips"><span class="chip">Kanal: ${esc(kn.kanal)} — memfilter histogram, tren & matriks<button id="knClr" title="Hapus">✕</button></span></div>` : ''}
      <div class="kpis">
        ${BK.kpi('Pembayaran tercatat', fmt.int(Pall.length), `${kanal.length} kanal`)}
        ${BK.kpi('Pangsa kanal digital', fmt.pct(dig.length / Math.max(1, Pall.length)), 'E-Samsat, QRIS, m-Banking, SIGNAL')}
        ${BK.kpi('Kanal terbesar', esc(kanal[0] ? kanal[0].k : '–'), kanal[0] ? fmt.pct(kanal[0].n / Pall.length) + ' transaksi' : '')}
        ${BK.kpi('Bayar setelah jatuh tempo' + (kn.kanal ? ' (' + esc(kn.kanal) + ')' : ''), fmt.pct(pLate), `median selisih ${fmt.dec(S.median(lateArr), 0)} hari`)}
        ${BK.kpi('Rata-rata tiket (PKB+opsen)', fmt.rp(S.mean(P, r => r.pokok_setelah_insentif + r.opsen_pkb)), `digital ${fmt.rp(S.mean(dig, r => r.pokok_setelah_insentif + r.opsen_pkb))} · konv. ${fmt.rp(S.mean(konv, r => r.pokok_setelah_insentif + r.opsen_pkb))}`)}
      </div>
      <div class="grid">
        ${BK.card('kshare', 'Pangsa transaksi per kanal', 'Biru = digital, oranye = konvensional', BK.chartBox('cKanal'), 6)}
        ${BK.card('kval', 'Nilai PKB + opsen per kanal', 'Total nilai pembayaran', BK.chartBox('cKanalVal'), 6)}
        ${BK.card('kwil', 'Adopsi kanal digital per wilayah', 'Pangsa transaksi digital (%) — garis = rata-rata', BK.chartBox('cKwil', 'tall'), 6)}
        ${BK.card('late', 'Selisih tanggal bayar terhadap jatuh tempo', 'Negatif = bayar lebih awal; positif = terlambat', BK.chartBox('cLate', 'tall'), 6)}
        ${BK.card('kmon', 'Tren bulanan pembayaran: digital vs konvensional', 'Berdasarkan bulan tanggal bayar', BK.chartBox('cKmon'), 8)}
        ${BK.card('klate', 'Ketepatan waktu per kanal', '% bayar setelah jatuh tempo', BK.chartBox('cKlate'), 4)}
        ${BK.card('kj', 'Matriks kanal × jenis kendaraan', '% baris (pangsa kanal dalam tiap jenis kendaraan)', '<div id="heatKj"></div>', 12)}
        <section class="insight span-12"><h3>Analisis deskriptif</h3>
          <p><b>Peta kanal.</b> ${esc(kanal[0] ? kanal[0].k : '')} masih menjadi kanal dominan (${fmt.pct(kanal[0] ? kanal[0].n / Pall.length : 0)}), sementara kanal digital secara kolektif menangani ${fmt.pct(dig.length / Math.max(1, Pall.length))} transaksi. Ketergantungan pada loket fisik berarti biaya layanan per transaksi dan antrean tetap tinggi; pergeseran ke kanal digital adalah tuas efisiensi terbesar.</p>
          <p><b>Variasi wilayah.</b> Adopsi digital tertinggi di ${esc(byW[0] ? byW[0].k : '')} (${fmt.pct(byW[0] ? byW[0].d : 0)}) dan terendah di ${esc(byW[byW.length - 1] ? byW[byW.length - 1].k : '')} (${fmt.pct(byW[byW.length - 1] ? byW[byW.length - 1].d : 0)}). Wilayah berpangsa digital rendah menjadi sasaran sosialisasi QRIS/e-Samsat dan kemitraan bank daerah.</p>
          <p><b>Ketepatan waktu.</b> ${fmt.pct(pLate)} pembayaran dilakukan setelah jatuh tempo (rentang ${lo}…${hi} hari). Perbedaan antar-kanal ${Math.max(...kanal.map(x => x.pLate)) - Math.min(...kanal.map(x => x.pLate)) < 0.03 ? 'kecil, sehingga keterlambatan lebih dipengaruhi perilaku WP daripada kanal' : 'cukup terasa sehingga kanal tertentu dapat didorong sebagai kanal "tepat waktu"'}. Karena data tidak mencatat denda bagi keterlambatan ini (lihat audit B05), pengingat otomatis H-7 dan H-1 jatuh tempo berpotensi mengurangi keterlambatan tanpa biaya penagihan.</p>
        </section>
      </div>`;

      const kc = kanal.map(x => (x.digital ? th.series[0] : th.series[1]) + (kn.kanal && kn.kanal !== x.k ? '55' : ''));
      const pickK = e => { const k = kanalNames[e.index]; BK.state.kn.kanal = BK.state.kn.kanal === k ? '' : k; BK.rerender(); };
      const clr = document.getElementById('knClr'); if (clr) clr.onclick = () => { BK.state.kn.kanal = ''; BK.rerender(); };
      BK.chart('cKanal', { type: 'bar', data: { labels: kanalNames, datasets: [{ label: 'Pangsa', data: kanal.map(x => x.n / Pall.length), backgroundColor: kc }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => ` ${fmt.int(kanal[c.dataIndex].n)} transaksi · ${kanal[c.dataIndex].digital ? 'digital' : 'konvensional'}` } } } } }, { x: 'pct', onClick: pickK, hint: 'Klik kanal untuk memfilter histogram & matriks' });
      BK.chart('cKanalVal', { type: 'bar', data: { labels: kanalNames, datasets: [{ label: 'Nilai', data: kanal.map(x => x.nilai), backgroundColor: kc }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => ` Rata-rata tiket ${fmt.rp(kanal[c.dataIndex].tiket)}` } } } } }, { x: 'rp', onClick: pickK });
      const avgD = dig.length / Math.max(1, P.length);
      BK.chart('cKwil', { type: 'bar', data: { labels: byW.map(x => x.k), datasets: [{ label: 'Pangsa digital', data: byW.map(x => x.d), backgroundColor: th.series[0] }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, annotation: { annotations: { a: { type: 'line', xMin: avgD, xMax: avgD, borderColor: th.text2, borderDash: [4, 4], borderWidth: 1.5 } } } }, scales: { x: { min: Math.max(0, Math.min(...byW.map(x => x.d)) - 0.05) } } } }, { x: 'pct', onClick: e => { BK.state.f.wil = BK.state.f.wil === byW[e.index].k ? '' : byW[e.index].k; BK.rerender(); }, hint: 'Klik wilayah untuk memfilter halaman' });
      BK.chart('cLate', { type: 'bar', data: { labels: hist.map(x => x.d), datasets: [{ label: 'Transaksi', data: hist.map(x => x.n), backgroundColor: hist.map(x => x.d > 0 ? th.series[1] : th.series[0]), borderRadius: 2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { title: c => `${c[0].label} hari` } } }, scales: { x: { title: { display: true, text: 'hari (bayar − jatuh tempo)' } } } } }, { y: 'int' });
      BK.chart('cKmon', {
        type: 'line', data: { labels: months.map(fmt.month), datasets: [
          { label: 'Digital', data: months.map(m => dig.filter(r => r.bulan_bayar === m).length), borderColor: th.series[0], backgroundColor: th.series[0] },
          { label: 'Konvensional', data: months.map(m => konv.filter(r => r.bulan_bayar === m).length), borderColor: th.series[1], backgroundColor: th.series[1] }] },
        options: { plugins: { legend: { position: 'top', align: 'start' } } }
      }, { y: 'int' });
      BK.chart('cKlate', { type: 'bar', data: { labels: kanalNames, datasets: [{ label: '% terlambat', data: kanal.map(x => x.pLate), backgroundColor: kc }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { min: Math.max(0, Math.min(...kanal.map(x => x.pLate)) - 0.05) } } } }, { x: 'pct', onClick: pickK });
      const kjVal = (j, k) => { const rs = P.filter(r => r.jenis_kendaraan === j); return rs.length ? rs.filter(r => r.kanal_bayar === k).length / rs.length : NaN; };
      const mx = Math.max(...jenis.flatMap(j => kanalNames.map(k => kjVal(j, k) || 0)));
      BK.heatTable('heatKj', jenis, kanalNames, kjVal, v => isNaN(v) ? th.mid : BK.seqColor(0.08 + 0.92 * v / mx), v => fmt.pct(v), { corner: 'Jenis \\ kanal', rowTotal: j => fmt.int(P.filter(r => r.jenis_kendaraan === j).length) + ' trx' });
    }
  };

  /* ================= HALAMAN 6 — TRANSAKSI HARIAN & INSENTIF ================= */
  BK.pages.insentif = {
    num: 6, title: 'Transaksi Harian & Evaluasi Insentif', group: 'Kebijakan',
    render(main) {
      const db = BK.db, th = BK.theme(), tr = BK.state.tr;
      if (!db.trx.length) { main.innerHTML = '<div class="insight warn"><h3>Sheet transaksi_harian tidak ditemukan</h3></div>'; return; }
      const dMin = db.trx[0].tanggal, dMax = db.trx[db.trx.length - 1].tanggal;
      const T = db.trx.filter(r => (!tr.from || r.tanggal >= tr.from) && (!tr.to || r.tanggal <= tr.to));
      if (!T.length) { main.innerHTML = '<div class="insight warn"><h3>Tidak ada transaksi pada rentang tanggal ini</h3><p><button class="btn" onclick="BK.state.tr={from:\'\',to:\'\'};BK.rerender()">Reset rentang</button></p></div>'; return; }
      const tp = M.trxProgram(db, T), res = tp.res;
      if (!res.some(x => /normal/i.test(x.program))) res.forEach(x => { x.upliftN = x.upliftNilai = x.p = x.pN = x.tambahanNilai = null; x.ciNilai = [NaN, NaN]; });
      const progColor = {}; S.uniq(db.trx, 'program').forEach((p, i) => progColor[p] = th.series[i % 8]); // warna mengikuti program, bukan urutan filter
      const normal = res.find(x => /normal/i.test(x.program)) || res[0];
      const nonNormal = res.filter(x => x !== normal && x.upliftNilai != null);
      // rata-rata bergerak 7 hari
      const ma = T.map((r, i) => { const s = T.slice(Math.max(0, i - 6), i + 1); return S.mean(s, x => x.nilai); });
      // periode program sebagai anotasi kotak
      const labels = T.map(r => r.tanggal);
      const ann = {}; nonNormal.forEach((p, i) => { ann['b' + i] = { type: 'box', xMin: p.mulai, xMax: p.akhir, backgroundColor: (progColor[p.program] || th.series[1]) + '22', borderWidth: 0, label: { display: true, content: p.program, position: 'start', color: th.text2, font: { size: 11, weight: '600' } } }; });
      // bulanan
      const months = S.uniq(T, 'bulan').sort();
      // rekonsiliasi vs realisasi PKB
      const realPKB = new Map(db.real.filter(r => r.jenis === 'PKB').map(r => [r.bulan, r.real]));
      const recM = months.filter(m => realPKB.has(m));
      // normal tahun ke tahun (efek pasca-program)
      const nY = S.groupBy(T.filter(r => /normal/i.test(r.program)), r => r.tanggal.slice(0, 4));
      const years = [...nY.keys()].sort();
      const dowN = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
      const dows = S.uniq(T, 'dow').sort();
      const insentifCost = M.pkbAgg(db.pkb).insentif;

      main.innerHTML = `
      <div class="page-head"><h1>Transaksi Harian & Evaluasi Insentif</h1>
        <p><span class="sheet-tag">transaksi_harian</span><span class="sheet-tag">realisasi_bulanan</span> Evaluasi dampak program <b>${nonNormal.map(x => esc(x.program)).join('</b> dan <b>')}</b> terhadap jumlah transaksi, nilai PKB harian, dan kembalinya penunggak menjadi pembayar patuh — dengan uji statistik (Welch t-test) terhadap periode Normal.</p></div>
      <div class="filters">
        <label>Dari tanggal<input type="date" id="trFrom" min="${dMin}" max="${dMax}" value="${tr.from || dMin}"></label>
        <label>Sampai tanggal<input type="date" id="trTo" min="${dMin}" max="${dMax}" value="${tr.to || dMax}"></label>
        <div class="preset" id="trPre">
          <button data-r="all" class="${!tr.from && !tr.to ? 'on' : ''}">Semua</button>
          ${S.uniq(db.trx, r => r.tanggal.slice(0, 4)).map(y => `<button data-r="y${y}" class="${tr.from === y + '-01-01' && tr.to === y + '-12-31' ? 'on' : ''}">${y}</button>`).join('')}
          <button data-r="90">90 hari terakhir</button>
          ${S.uniq(db.trx, 'program').filter(p => !/normal/i.test(p)).map(p => `<button data-r="p:${esc(p)}">${esc(p)} + Normal sebelumnya</button>`).join('')}
        </div>
        <span class="spacer"></span><span class="chip">${fmt.int(T.length)} hari</span>
      </div>
      <div class="kpis">
        ${BK.kpi('Hari transaksi', fmt.int(T.length), `${fmt.date(T[0].tanggal)} – ${fmt.date(T[T.length - 1].tanggal)}`)}
        ${BK.kpi('Total transaksi', fmt.int(S.sum(T, r => r.n)), `nilai ${fmt.rp(S.sum(T, r => r.nilai))}`)}
        ${BK.kpi('Baseline Normal / hari', fmt.int(normal.n) + ' trx', fmt.rp(normal.nilai) + ' per hari')}
        ${!normal || !/normal/i.test(normal.program) ? BK.kpi('Uplift', '–', 'rentang tidak memuat periode Normal sebagai pembanding') : ''}
        ${nonNormal.map(p => BK.kpi(`Uplift ${esc(p.program)}`, fmt.signPct(p.upliftNilai), `nilai/hari · p ${p.p < 0.001 ? '< 0,001' : '= ' + fmt.dec(p.p, 3)} · tambahan ≈ ${fmt.rp(p.tambahanNilai)}`)).join('')}
        ${BK.kpi('Pembayar kembali patuh', fmt.int(S.sum(T, r => r.patuh)), `${fmt.pct(S.sum(res.filter(x => !/normal/i.test(x.program)), p => p.totPatuh) / S.sum(T, r => r.patuh))} terjadi saat program`)}
      </div>
      <div class="grid">
        ${BK.card('daily', 'Nilai PKB harian & periode program', 'Garis tipis = harian; garis tebal = rata-rata bergerak 7 hari; area berwarna = masa program', BK.chartBox('cDaily', 'tall'), 12)}
        ${BK.card('cmp', 'Perbandingan program vs Normal', 'Rata-rata per hari; uji beda Welch (α = 5%)', '<div id="tblProg"></div>', 12)}
        ${BK.card('rate', 'Tingkat pembayar-kembali-patuh', 'Pembayar kembali patuh ÷ jumlah transaksi', BK.chartBox('cRate', 'short'), 4)}
        ${BK.card('tiket', 'Nilai rata-rata per transaksi', 'Tiket stabil → kenaikan penerimaan berasal dari volume', BK.chartBox('cTiket', 'short'), 4)}
        ${BK.card('dow', 'Pola hari dalam sepekan', 'Rata-rata transaksi per hari', BK.chartBox('cDow', 'short'), 4)}
        ${BK.card('mon', 'Nilai transaksi bulanan per program', 'Total nilai PKB (Rp). Klik batang untuk memperbesar ke bulan tersebut.', BK.chartBox('cMon'), 7)}
        ${BK.card('rec', 'Rekonsiliasi: transaksi harian vs realisasi PKB', 'Dua sumber, satuan sama (Rp) — selisih besar menandakan perbedaan cakupan/waktu pencatatan', BK.chartBox('cRec'), 5)}
        <section class="insight span-12"><h3>Analisis evaluasi kebijakan</h3>
          ${nonNormal.map(p => `<p><b>${esc(p.program)}</b> (${fmt.date(p.mulai)} – ${fmt.date(p.akhir)}, ${p.hari} hari kerja): rata-rata ${fmt.int(p.n)} transaksi/hari (${fmt.signPct(p.upliftN)} vs Normal) dan ${fmt.rp(p.nilai)}/hari (${fmt.signPct(p.upliftNilai)}; IK95% selisih ${fmt.rp(p.ciNilai[0])} s.d. ${fmt.rp(p.ciNilai[1])}; ${p.p < 0.05 ? '<b>signifikan</b>' : 'tidak signifikan'} secara statistik). Rata-rata ${fmt.int(p.patuh)} penunggak per hari kembali membayar — ${fmt.dec(p.patuh / normal.patuh, 1)}× baseline — dengan tingkat ${fmt.pct(p.rate)} dari transaksi. Tambahan penerimaan kotor selama program ≈ <b>${fmt.rp(p.tambahanNilai)}</b>.</p>`).join('')}
          <p><b>Mekanisme dampak.</b> Nilai per transaksi relatif tidak berubah (${res.map(x => `${esc(x.program)} ${fmt.rp(x.tiket)}`).join(', ')}), sehingga kenaikan penerimaan hampir seluruhnya didorong <b>volume</b> — terutama penunggak yang kembali. Ini konsisten dengan desain pemutihan Kalsel (bebas denda, cukup bayar 1 tahun) yang menurunkan "harga masuk" bagi penunggak.</p>
          ${years.length >= 2 ? `<p><b>Efek pasca-program.</b> Rata-rata nilai harian periode Normal ${years.map(y => `${y}: ${fmt.rp(S.mean(nY.get(y), r => r.nilai))}`).join(' vs ')} (${fmt.signPct(S.mean(nY.get(years[1]), r => r.nilai) / S.mean(nY.get(years[0]), r => r.nilai) - 1)}). ${Math.abs(S.mean(nY.get(years[1]), r => r.nilai) / S.mean(nY.get(years[0]), r => r.nilai) - 1) < 0.03 ? 'Tidak tampak penurunan berarti setelah pemutihan 2025 — tanda efek "tarik ke depan" (pull-forward) terbatas, namun juga tidak ada kenaikan basis kepatuhan permanen.' : 'Terdapat perubahan basis setelah program yang perlu dicermati.'}</p>` : ''}
          <p><b>Rekonsiliasi.</b> Pada bulan Normal, nilai transaksi harian sejalan dengan realisasi PKB (rasio ≈ 0,9–1,1), tetapi pada bulan program rasio naik hingga ${fmt.dec(Math.max(...recM.map(m => S.sum(T.filter(r => r.bulan === m), r => r.nilai) / realPKB.get(m))), 2)}×. Artinya lonjakan transaksi <b>tidak tercermin</b> di realisasi PKB bulanan — kemungkinan nilai transaksi mencakup komponen lain (opsen, tunggakan tahun lalu, SWDKLLJ) atau realisasi dicatat dengan basis berbeda. Ini temuan penting untuk diklarifikasi sebelum menyimpulkan dampak fiskal neto.</p>
          <p><b>Biaya fiskal & catatan metodologi.</b> Diskon pokok 25% pada data objek PKB setara ${fmt.rp(insentifCost)} penerimaan yang dilepas; ditambah penghapusan denda selama program. Perbandingan before–after ini belum mengendalikan musiman (program jatuh di Agustus–Desember) dan kemungkinan WP menunda bayar menunggu program (<i>moral hazard</i>). Disarankan desain evaluasi yang lebih kuat: pembanding bulan yang sama tahun sebelumnya, atau difference-in-differences antarwilayah.</p>
        </section>
      </div>`;

      const setTr = (f, t) => { BK.state.tr = { from: f || '', to: t || '' }; BK.rerender(); };
      document.getElementById('trFrom').onchange = e => setTr(e.target.value === dMin ? '' : e.target.value, tr.to);
      document.getElementById('trTo').onchange = e => setTr(tr.from, e.target.value === dMax ? '' : e.target.value);
      main.querySelectorAll('#trPre button').forEach(b => b.onclick = () => {
        const r = b.dataset.r;
        if (r === 'all') return setTr('', '');
        if (r[0] === 'y') return setTr(r.slice(1) + '-01-01', r.slice(1) + '-12-31');
        if (r === '90') { const d = new Date(Date.parse(dMax + 'T00:00:00Z') - 90 * 864e5).toISOString().slice(0, 10); return setTr(d, ''); }
        if (r.startsWith('p:')) { const p = r.slice(2), rows = db.trx.filter(x => x.program === p); const st = rows[0].tanggal; const pre = db.trx.filter(x => x.tanggal < st && /normal/i.test(x.program)); const f = pre.length ? pre[Math.max(0, pre.length - rows.length)].tanggal : st; return setTr(f, rows[rows.length - 1].tanggal); }
      });
      BK.chart('cDaily', {
        type: 'line', data: { labels, datasets: [
          { label: 'Nilai harian', data: T.map(r => r.nilai), borderColor: th.series[0] + '66', borderWidth: 1, backgroundColor: th.series[0] },
          { label: 'Rata-rata 7 hari', data: ma, borderColor: th.series[0], borderWidth: 2.5, backgroundColor: th.series[0] }] },
        options: { scales: { x: { ticks: { maxTicksLimit: 12, callback: function (v) { const l = this.getLabelForValue(v); return fmt.month(l.slice(0, 7)); } } } }, plugins: { legend: { position: 'top', align: 'start' }, annotation: { annotations: ann }, tooltip: { callbacks: { title: c => { const r = T[c[0].dataIndex]; return `${fmt.date(r.tanggal)} · ${r.program}`; }, afterBody: c => { const r = T[c[0].dataIndex]; return ` ${fmt.int(r.n)} transaksi · ${fmt.int(r.patuh)} kembali patuh`; } } } } }
      }, { y: 'rp' });
      BK.table('tblProg', res, [
        { key: 'program', label: 'Program' }, { key: 'mulai', label: 'Periode', fmt: (v, r) => `${fmt.date(r.mulai)} – ${fmt.date(r.akhir)}` },
        { key: 'hari', label: 'Hari', num: true }, { key: 'n', label: 'Trx/hari', num: true, fmt: v => fmt.int(v) },
        { key: 'upliftN', label: 'Δ trx', num: true, fmt: v => v == null ? 'baseline' : BK.delta(v) },
        { key: 'nilai', label: 'Nilai/hari', num: true, fmt: v => fmt.rp(v) }, { key: 'upliftNilai', label: 'Δ nilai', num: true, fmt: v => v == null ? 'baseline' : BK.delta(v) },
        { key: 'p', label: 'p-value', num: true, fmt: v => v == null ? '–' : (v < 0.001 ? '< 0,001' : fmt.dec(v, 3)) },
        { key: 'sig', label: 'Kesimpulan', fmt: (v, r) => r.p == null ? BK.badge('Pembanding', 'neutral') : r.p < 0.05 ? BK.badge('Signifikan', 'good') : BK.badge('Tidak signifikan', 'warn'), csv: r => r.p == null ? 'Pembanding' : r.p < 0.05 ? 'Signifikan' : 'Tidak signifikan' },
        { key: 'tiket', label: 'Nilai/trx', num: true, fmt: v => fmt.rp(v) }, { key: 'patuh', label: 'Kembali patuh/hari', num: true, fmt: v => fmt.int(v) },
        { key: 'rate', label: '% patuh', num: true, fmt: v => fmt.pct(v) }, { key: 'tambahanNilai', label: 'Tambahan nilai', num: true, fmt: v => v == null ? '–' : fmt.rp(v) }
      ], { search: false, filename: 'evaluasi_program_insentif.csv' });
      const pc = res.map(x => progColor[x.program]);
      BK.chart('cRate', { type: 'bar', data: { labels: res.map(x => x.program), datasets: [{ label: '% kembali patuh', data: res.map(x => x.rate), backgroundColor: pc }] }, options: { plugins: { legend: { display: false } } } }, { y: 'pct' });
      BK.chart('cTiket', { type: 'bar', data: { labels: res.map(x => x.program), datasets: [{ label: 'Nilai per transaksi', data: res.map(x => x.tiket), backgroundColor: pc }] }, options: { plugins: { legend: { display: false } } } }, { y: 'rp' });
      BK.chart('cDow', { type: 'bar', data: { labels: dows.map(d => dowN[d]), datasets: tp.progs.map(p => ({ label: p, data: dows.map(d => S.mean(T.filter(r => r.program === p && r.dow === d), r => r.n)), backgroundColor: progColor[p] })) }, options: { plugins: { legend: { position: 'top', align: 'start' } } } }, { y: 'int' });
      BK.chart('cMon', { type: 'bar', data: { labels: months.map(fmt.month), datasets: tp.progs.map(p => ({ label: p, data: months.map(m => S.sum(T.filter(r => r.bulan === m && r.program === p), r => r.nilai)), backgroundColor: progColor[p] })) }, options: { scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } } }, { y: 'rp', onClick: e => { const m = months[e.index]; const last = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10); BK.state.tr = { from: m + '-01', to: last }; BK.rerender(); }, hint: 'Klik bulan untuk memperbesar rentang' });
      BK.chart('cRec', { type: 'line', data: { labels: recM.map(fmt.month), datasets: [
        { label: 'Σ transaksi harian', data: recM.map(m => S.sum(T.filter(r => r.bulan === m), r => r.nilai)), borderColor: th.series[0], backgroundColor: th.series[0] },
        { label: 'Realisasi PKB', data: recM.map(m => realPKB.get(m)), borderColor: th.series[1], backgroundColor: th.series[1] }] },
        options: { plugins: { legend: { position: 'top', align: 'start' }, tooltip: { callbacks: { footer: c => { const m = recM[c[0].dataIndex]; return `Rasio: ${fmt.dec(S.sum(T.filter(r => r.bulan === m), r => r.nilai) / realPKB.get(m), 2)}×`; } } } } } }, { y: 'rp' });
    }
  };
})();
