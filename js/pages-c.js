/* =========================================================
   pages-c.js — Halaman 7 (PBBKB WAPU), 8 (Potensi PAP & PAB),
   9 (Target & Realisasi), 10 (Metodologi & Kamus)
   ========================================================= */
'use strict';
(function () {
  const { fmt, stats: S, esc, M } = BK;

  /* ================= HALAMAN 7 — PBBKB PER WAPU ================= */
  BK.state.wf = BK.state.wf || { sektor: '', wapu: '' };
  BK.pages.pbbkb = {
    num: 8, title: 'PBBKB per WAPU & Sektor', group: 'Pajak Lain',
    render(main) {
      const db = BK.db, th = BK.theme(), wf = BK.state.wf;
      if (!db.wapu.length) { main.innerHTML = '<div class="insight warn"><h3>Sheet pbbkb_wapu tidak ditemukan</h3></div>'; return; }
      const ws = M.wapuSummary(db);
      const allMonths = ws.months;
      const W = db.wapu.filter(r => (!wf.sektor || r.sektor === wf.sektor) && (!wf.wapu || r.wapu === wf.wapu) && (!wf.from || r.bulan >= wf.from) && (!wf.to || r.bulan <= wf.to));
      if (!W.length) { main.innerHTML = '<div class="insight warn"><h3>Tidak ada data pada kombinasi filter ini</h3><p><button class="btn" onclick="BK.state.wf={sektor:\'\',wapu:\'\',from:\'\',to:\'\'};BK.rerender()">Reset filter</button></p></div>'; return; }
      const months = allMonths.filter(m => (!wf.from || m >= wf.from) && (!wf.to || m <= wf.to)), sektors = S.uniq(db.wapu, 'sektor'), wapus = S.uniq(db.wapu, 'wapu').sort();
      const sum = (rs) => S.sum(rs, r => r.pbbkb);
      const monthTot = months.map(m => sum(W.filter(r => r.bulan === m)));
      const Wnm = db.wapu.filter(r => (!wf.sektor || r.sektor === wf.sektor) && (!wf.wapu || r.wapu === wf.wapu));
      const l12 = sum(Wnm.filter(r => ws.last12.includes(r.bulan))), p12 = sum(Wnm.filter(r => ws.prev12.includes(r.bulan)));
      const byWapu = wapus.map(w => { const rs = W.filter(r => r.wapu === w), rn = Wnm.filter(r => r.wapu === w); const a = sum(rn.filter(r => ws.last12.includes(r.bulan))), b = sum(rn.filter(r => ws.prev12.includes(r.bulan))); return { w, tot: sum(rs), vol: S.sum(rs, r => r.vol), yoy: b ? a / b - 1 : NaN, sekt: sektors.map(s => sum(rs.filter(r => r.sektor === s))) }; }).filter(x => x.tot > 0).sort((a, b) => b.tot - a.tot);
      const totAll = sum(W);
      // harga implisit
      const price = sektors.map(s => months.map(m => { const rs = W.filter(r => r.sektor === s && r.bulan === m); const v = S.sum(rs, r => r.vol); return v ? S.sum(rs, r => r.nilai) / (v * 1000) : null; }));
      // musiman (indeks bulan kalender)
      const cal = [...new Set(months.map(m => m.slice(5)))].sort();
      const meanAll = S.mean(monthTot);
      const seas = cal.map(c => S.mean(months.map((m, i) => m.slice(5) === c ? monthTot[i] : null).filter(v => v != null)) / meanAll);
      // anomali: z-score per seri WAPU×sektor
      const anom = [];
      S.groupBy(W, r => r.wapu + '|' + r.sektor).forEach(rs => {
        const v = rs.map(r => r.pbbkb), mu = S.mean(v), sd = S.sd(v);
        rs.forEach(r => { const z = sd ? (r.pbbkb - mu) / sd : 0; if (Math.abs(z) >= 2) anom.push({ bulan: r.bulan, wapu: r.wapu, sektor: r.sektor, pbbkb: r.pbbkb, rata: mu, z }); });
      });
      anom.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
      // tarif
      const tarifs = [...S.countBy(db.wapu, 'tarif')];
      const calcErr = db.wapu.filter(r => Math.abs(Math.round(r.nilai * r.tarif) - r.pbbkb) > 1).length;
      // rekonsiliasi
      const realP = new Map(db.real.filter(r => r.jenis === 'PBBKB').map(r => [r.bulan, r.real]));
      const rec = allMonths.filter(m => realP.has(m)).map(m => { const s = sum(db.wapu.filter(r => r.bulan === m)); return { m, wapu: s, real: realP.get(m), diff: realP.get(m) - s }; });
      const recOk = rec.length && rec.every(x => Math.abs(x.diff) < 1);
      const hhi = S.hhi(byWapu.map(x => x.tot / totAll));
      const trend = S.linreg(monthTot);
      const opt = (arr, v, all) => `<option value="">${all}</option>` + arr.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
      const maxHeat = Math.max(...wapus.flatMap(w => months.map(m => sum(W.filter(r => r.wapu === w && r.bulan === m)))));
      const shareSek = sektors.map(s => sum(W.filter(r => r.sektor === s)) / totAll);

      main.innerHTML = `
      <div class="page-head"><h1>PBBKB per WAPU & Sektor</h1>
        <p><span class="sheet-tag">pbbkb_wapu</span> ${fmt.int(db.wapu.length)} baris: ${wapus.length} wajib pungut (WAPU) × ${sektors.length} sektor × ${months.length} bulan (${fmt.month(months[0])} – ${fmt.month(months[months.length - 1])}). Analisis tren, konsentrasi, harga implisit, musiman, anomali, dan rekonsiliasi dengan realisasi.</p></div>
      <div class="filters">
        <label>Sektor<select id="fSek">${opt(sektors, wf.sektor, 'Semua sektor')}</select></label>
        <label>WAPU<select id="fWapu">${opt(wapus, wf.wapu, 'Semua WAPU')}</select></label>
        <label>Dari bulan<select id="fWFrom">${allMonths.map(m => `<option value="${m}" ${m === (wf.from || allMonths[0]) ? 'selected' : ''}>${fmt.month(m)}</option>`).join('')}</select></label>
        <label>Sampai bulan<select id="fWTo">${allMonths.map(m => `<option value="${m}" ${m === (wf.to || allMonths[allMonths.length - 1]) ? 'selected' : ''}>${fmt.month(m)}</option>`).join('')}</select></label>
        <div class="preset" id="wPre">${S.uniq(allMonths, m => m.slice(0, 4)).map(y => `<button data-y="${y}">${y}</button>`).join('')}<button data-y="12">12 bln terakhir</button></div>
        <span class="spacer"></span><button class="btn" id="fWReset">Reset filter</button>
      </div>
      <div class="kpis">
        ${BK.kpi(wf.from || wf.to ? `Total PBBKB ${fmt.month(months[0])}–${fmt.month(months[months.length - 1])}` : 'Total PBBKB (seluruh periode)', fmt.rp(totAll), `${fmt.num(S.sum(W, r => r.vol))} kL BBM`)}
        ${BK.kpi('12 bulan terakhir data', fmt.rp(l12), `YoY ${BK.delta(l12 / p12 - 1)} (tidak terpengaruh rentang bulan)`)}
        ${BK.kpi('Rata-rata per bulan', fmt.rp(S.mean(monthTot)), `tren ${trend.b >= 0 ? '+' : ''}${fmt.rp(trend.b)}/bulan`)}
        ${BK.kpi('Konsentrasi WAPU', `HHI ${fmt.int(hhi)}`, `${hhi > 2500 ? 'sangat terkonsentrasi' : hhi > 1500 ? 'terkonsentrasi sedang' : 'tidak terkonsentrasi'} · top-3 ${fmt.pct(S.sum(byWapu.slice(0, 3), x => x.tot) / totAll)}`)}
        ${BK.kpi('Rekonsiliasi vs realisasi', recOk ? BK.badge('Cocok 100%', 'good') : BK.badge('Ada selisih', 'crit'), `${rec.length} bulan dibandingkan`)}
      </div>
      <div class="grid">
        ${BK.card('trend', 'Tren bulanan PBBKB per sektor', 'Batang bertumpuk per sektor', BK.chartBox('cWTrend', 'tall'), 8)}
        ${BK.card('shr', 'Komposisi sektor', 'Pangsa PBBKB seluruh periode', BK.chartBox('cWShare', 'tall'), 4)}
        ${BK.card('rank', 'Peringkat WAPU', 'Total PBBKB per WAPU, dirinci per sektor', BK.chartBox('cWRank', 'tall'), 7)}
        ${BK.card('yoy', 'Pertumbuhan per WAPU', '12 bulan terakhir vs 12 bulan sebelumnya', BK.chartBox('cWYoy', 'tall'), 5)}
        ${BK.card('heatw', 'Peta panas WAPU × bulan', 'PBBKB (Rp); makin gelap makin besar', '<div id="heatW"></div>', 12)}
        ${BK.card('price', 'Harga jual implisit per liter', 'Nilai jual ÷ volume (Rp/L) per sektor', BK.chartBox('cPrice'), 6)}
        ${BK.card('seas', 'Indeks musiman', 'Rata-rata bulan kalender ÷ rata-rata keseluruhan (1,00 = normal)', BK.chartBox('cSeas'), 6)}
        ${BK.card('anom', 'Deteksi anomali (|z| ≥ 2)', 'Per seri WAPU × sektor; kandidat pemeriksaan SPTPD', '<div id="tblAnom"></div>', 7)}
        ${BK.card('recon', 'Rekonsiliasi Σ WAPU vs realisasi PBBKB', 'Sheet pbbkb_wapu vs realisasi_bulanan', '<div id="tblRec"></div>', 5)}
        <section class="insight span-12"><h3>Analisis deskriptif</h3>
          <p><b>Skala & tren.</b> PBBKB rata-rata ${fmt.rp(S.mean(monthTot))} per bulan dengan pertumbuhan 12 bulan terakhir ${fmt.signPct(l12 / p12 - 1)}. Tren linier ${trend.b >= 0 ? 'naik' : 'turun'} ${fmt.rp(Math.abs(trend.b))} per bulan; puncak musiman terjadi sekitar bulan ${cal[seas.indexOf(Math.max(...seas))] ? fmt.month('2000-' + cal[seas.indexOf(Math.max(...seas))]).slice(0, 3) : '-'} (indeks ${fmt.dec(Math.max(...seas), 2)}) dan titik terendah sekitar ${cal[seas.indexOf(Math.min(...seas))] ? fmt.month('2000-' + cal[seas.indexOf(Math.min(...seas))]).slice(0, 3) : '-'} (indeks ${fmt.dec(Math.min(...seas), 2)}) — pola yang perlu dimasukkan ke dalam penetapan target bulanan agar deviasi tidak dibaca sebagai kinerja.</p>
          <p><b>Struktur sektor.</b> ${sektors.map((s, i) => `${esc(s)} ${fmt.pct(shareSek[i])}`).join(', ')}. Sektor industri tambang menjadi penopang utama di samping SPBU umum, sehingga penerimaan PBBKB sensitif terhadap siklus harga batu bara dan aktivitas pertambangan.</p>
          <p><b>Konsentrasi pemungut.</b> HHI ${fmt.int(hhi)} dengan ${esc(byWapu[0] ? byWapu[0].w : '')} sebagai WAPU terbesar (${fmt.pct(byWapu[0] ? byWapu[0].tot / totAll : 0)}). ${(() => { const yy = byWapu.filter(x => isFinite(x.yoy)).sort((a, b) => a.yoy - b.yoy); if (!yy.length) return ''; const lo = yy[0], hi = yy[yy.length - 1]; return `Pertumbuhan 12 bulan terakhir per WAPU berkisar dari <b>${esc(lo.w)} ${fmt.signPct(lo.yoy)}</b> hingga ${esc(hi.w)} ${fmt.signPct(hi.yoy)}${lo.yoy < -0.15 ? ` — penurunan tajam ${esc(lo.w)} merupakan <b>red flag</b> yang perlu diklarifikasi (penurunan penjualan riil, perpindahan pelanggan ke WAPU lain/luar daerah, atau kurang setor) melalui pemeriksaan SPTPD dan pencocokan data penyaluran BBM` : ''}. `; })()}Ketergantungan pada beberapa WAPU menuntut <b>rekonsiliasi bulanan</b>, pemantauan keterlambatan setor, dan klausul pelaporan berbasis volume per sektor.</p>
          <p><b>Harga implisit.</b> SPBU umum ≈ ${fmt.rpFull(S.mean(price[sektors.indexOf('SPBU Umum')] || []))}/L, sektor industri/perkebunan/angkutan ≈ ${fmt.rpFull(S.mean([].concat(...sektors.filter(s => s !== 'SPBU Umum').map(s => price[sektors.indexOf(s)]))))}/L — selaras dengan perbedaan harga BBM penugasan/subsidi dan BBM industri. Harga implisit yang menyimpang dapat dipakai sebagai indikator <i>under-reporting</i> nilai jual.</p>
          <p><b>Tarif & kepatuhan pelaporan.</b> Seluruh baris memakai tarif ${tarifs.map(([t, n]) => fmt.pct(t, 1) + ' (' + fmt.int(n) + ' baris)').join(', ')}; perhitungan PBBKB = nilai jual × tarif ${calcErr ? `<b>tidak konsisten pada ${calcErr} baris</b>` : 'konsisten di semua baris'}. Perda Kalsel 1/2024 menetapkan tarif 10% dengan tarif kendaraan umum 50% lebih rendah; data latihan tidak membedakan BBM kendaraan umum, sehingga porsi angkutan umum pada sektor SPBU/angkutan perlu dicek agar tidak terjadi kelebihan pungut. ${anom.length} titik anomali (|z| ≥ 2) terdeteksi untuk ditindaklanjuti.</p>
          <p><b>Rekonsiliasi.</b> ${recOk ? `Jumlah PBBKB seluruh WAPU <b>identik</b> dengan realisasi PBBKB di realisasi_bulanan untuk ${rec.length} bulan — realisasi PBBKB dapat ditelusuri penuh ke tingkat WAPU–sektor.` : `Terdapat selisih antara Σ WAPU dan realisasi pada beberapa bulan (lihat tabel).`}</p>
        </section>
      </div>`;

      document.getElementById('fSek').onchange = e => { wf.sektor = e.target.value; BK.rerender(); };
      document.getElementById('fWapu').onchange = e => { wf.wapu = e.target.value; BK.rerender(); };
      document.getElementById('fWReset').onclick = () => { BK.state.wf = { sektor: '', wapu: '', from: '', to: '' }; BK.rerender(); };
      document.getElementById('fWFrom').onchange = e => { wf.from = e.target.value === allMonths[0] ? '' : e.target.value; if (wf.to && wf.from > wf.to) wf.to = ''; BK.rerender(); };
      document.getElementById('fWTo').onchange = e => { wf.to = e.target.value === allMonths[allMonths.length - 1] ? '' : e.target.value; if (wf.from && wf.from > wf.to) wf.from = ''; BK.rerender(); };
      main.querySelectorAll('#wPre button').forEach(b => b.onclick = () => { const y = b.dataset.y; if (y === '12') { wf.from = ws.last12[0]; wf.to = ''; } else { const ms = allMonths.filter(m => m.startsWith(y)); wf.from = ms[0]; wf.to = ms[ms.length - 1]; } BK.rerender(); });
      const pickWapu = e => { const w = byWapu[e.index].w; wf.wapu = wf.wapu === w ? '' : w; BK.rerender(); };
      const pickSek = s0 => { wf.sektor = wf.sektor === s0 ? '' : s0; BK.rerender(); };
      const sc = s => th.series[sektors.indexOf(s) % 8];
      BK.chart('cWTrend', { type: 'bar', data: { labels: months.map(fmt.month), datasets: sektors.map(s => ({ label: s, data: months.map(m => sum(W.filter(r => r.bulan === m && r.sektor === s))), backgroundColor: sc(s) })) }, options: { scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' }, tooltip: { callbacks: { footer: c => 'Total: ' + fmt.rp(monthTot[c[0].dataIndex]) } } } } }, { y: 'rp', onClick: e => pickSek(e.dsLabel), hint: 'Klik segmen untuk memfilter sektor' });
      BK.chart('cWShare', { type: 'bar', data: { labels: sektors, datasets: [{ label: 'Pangsa', data: shareSek, backgroundColor: sektors.map(sc) }] }, options: { plugins: { legend: { display: false } } } }, { y: 'pct', onClick: e => pickSek(sektors[e.index]) });
      BK.chart('cWRank', { type: 'bar', data: { labels: byWapu.map(x => x.w), datasets: sektors.map((s, i) => ({ label: s, data: byWapu.map(x => x.sekt[i]), backgroundColor: sc(s) })) }, options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } } }, { x: 'rp', onClick: pickWapu, hint: 'Klik WAPU untuk memfilter' });
      BK.chart('cWYoy', { type: 'bar', data: { labels: byWapu.map(x => x.w), datasets: [{ label: 'YoY', data: byWapu.map(x => x.yoy), backgroundColor: byWapu.map(x => x.yoy >= 0 ? th.series[0] : th.series[7]) }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, { x: 'pct1', onClick: pickWapu, hint: 'Klik WAPU untuk memfilter' });
      BK.heatTable('heatW', byWapu.map(x => x.w), months, (w, m) => sum(W.filter(r => r.wapu === w && r.bulan === m)), v => v ? BK.seqColor(0.08 + 0.92 * v / maxHeat) : th.mid, (v, short) => short ? fmt.dec(v / 1e9, 1) : fmt.rp(v), { corner: 'WAPU \\ bulan (Rp M)', colLabel: fmt.month, rowTotal: w => fmt.rp(sum(W.filter(r => r.wapu === w)), 1), onCell: (w, m) => { wf.wapu = w; BK.rerender(); } });
      BK.chart('cPrice', { type: 'line', data: { labels: months.map(fmt.month), datasets: sektors.map((s, i) => ({ label: s, data: price[i], borderColor: sc(s), backgroundColor: sc(s) })) }, options: { plugins: { legend: { position: 'top', align: 'start' } } } }, { y: 'int', tip: 'int' });
      BK.chart('cSeas', { type: 'bar', data: { labels: cal.map(c => fmt.month('2000-' + c).slice(0, 3)), datasets: [{ label: 'Indeks', data: seas, backgroundColor: seas.map(v => v >= 1 ? th.series[0] : th.series[1]) }] }, options: { plugins: { legend: { display: false }, annotation: { annotations: { l: { type: 'line', yMin: 1, yMax: 1, borderColor: th.text2, borderDash: [4, 4], borderWidth: 1.5 } } }, tooltip: { callbacks: { label: c => ' Indeks ' + fmt.dec(c.parsed.y, 3) } } }, scales: { y: { min: Math.min(...seas) - 0.03, ticks: { callback: v => fmt.dec(v, 2) } } } } });
      BK.table('tblAnom', anom, [
        { key: 'bulan', label: 'Bulan', fmt: v => fmt.month(v) }, { key: 'wapu', label: 'WAPU' }, { key: 'sektor', label: 'Sektor' },
        { key: 'pbbkb', label: 'PBBKB', num: true, fmt: v => fmt.rp(v) }, { key: 'rata', label: 'Rata-rata seri', num: true, fmt: v => fmt.rp(v) },
        { key: 'z', label: 'z-score', num: true, sort: r => Math.abs(r.z), fmt: v => `${BK.badge((v > 0 ? '+' : '') + fmt.dec(v, 2), Math.abs(v) >= 2.5 ? 'crit' : 'warn')}` }
      ], { pageSize: 10, filename: 'anomali_pbbkb.csv', sortKey: 5 });
      BK.table('tblRec', rec, [
        { key: 'm', label: 'Bulan', fmt: v => fmt.month(v) }, { key: 'wapu', label: 'Σ WAPU', num: true, fmt: v => fmt.rp(v) },
        { key: 'real', label: 'Realisasi', num: true, fmt: v => fmt.rp(v) }, { key: 'diff', label: 'Selisih', num: true, fmt: v => Math.abs(v) < 1 ? BK.badge('0', 'good') : BK.badge(fmt.rp(v), 'crit') }
      ], { search: false, pageSize: 12, filename: 'rekonsiliasi_pbbkb.csv' });
    }
  };

  /* ================= HALAMAN 8 — POTENSI PAP & PAB ================= */
  BK.state.pf = BK.state.pf || { sektor: '' };
  BK.pages.pappab = {
    num: 9, title: 'Potensi PAP & PAB', group: 'Pajak Lain',
    render(main) {
      const db = BK.db, th = BK.theme(), pf = BK.state.pf;
      if (!db.pap.length) { main.innerHTML = '<div class="insight warn"><h3>Sheet potensi_pap_pab tidak ditemukan</h3></div>'; return; }
      const P = db.pap.filter(r => !pf.sektor || r.sektor === pf.sektor);
      const sektors = S.uniq(db.pap, 'sektor').sort();
      const pabGap = r => (!r.regPab && r.pab > 0) ? r.pab : 0, papGap = r => (!r.regPap && r.pap > 0) ? r.pap : 0;
      const gapTot = S.sum(P, r => pabGap(r) + papGap(r));
      const bySek = sektors.map(s => { const rs = P.filter(r => r.sektor === s); return { s, n: rs.length, pabReg: S.sum(rs.filter(r => r.regPab), r => r.pab), pabGap: S.sum(rs, pabGap), papReg: S.sum(rs.filter(r => r.regPap), r => r.pap), papGap: S.sum(rs, papGap), plat: S.sum(rs, r => r.plat), alat: S.sum(rs, r => r.alat) }; }).filter(x => x.n);
      const byWil = new Map(); S.groupBy(P, 'wil').forEach((rs, k) => byWil.set(k, S.sum(rs, r => pabGap(r) + papGap(r))));
      const pabRateOk = P.filter(r => r.nja > 0).every(r => Math.abs(r.pab - Math.round(r.nja * 0.002)) <= 1);
      const papRateOk = P.filter(r => r.npa > 0).every(r => Math.abs(r.pap - Math.round(r.npa * 0.1)) <= 1);
      const zeroAlatReg = P.filter(r => r.alat === 0 && r.regPab);
      const prio = P.map(r => ({ ...r, gPab: pabGap(r), gPap: papGap(r), gap: pabGap(r) + papGap(r), aksi: [pabGap(r) ? 'Daftarkan PAB' : '', papGap(r) ? 'Daftarkan PAP' : '', r.plat >= 5 ? 'Mutasi kendaraan plat luar' : ''].filter(Boolean).join('; ') || 'Pemantauan' })).sort((a, b) => b.gap - a.gap || b.plat - a.plat);
      const realPAB = S.sum(db.real.filter(r => r.jenis === 'PAB' && r.tahun === Math.max(...db.real.map(x => x.tahun)) - 1), r => r.real);
      const realPAP = S.sum(db.real.filter(r => r.jenis === 'PAP' && r.tahun === Math.max(...db.real.map(x => x.tahun)) - 1), r => r.real);
      const opt = (arr, v, all) => `<option value="">${all}</option>` + arr.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
      const nPab = P.filter(r => r.pab > 0), nPap = P.filter(r => r.pap > 0);

      main.innerHTML = `
      <div class="page-head"><h1>Potensi Pajak Air Permukaan (PAP) & Pajak Alat Berat (PAB)</h1>
        <p><span class="sheet-tag">potensi_pap_pab</span> ${fmt.int(db.pap.length)} perusahaan (fiktif) di ${sektors.length} sektor: kepemilikan alat berat, nilai perolehan air permukaan, status pendaftaran, dan kendaraan operasional berplat luar daerah — untuk perencanaan ekstensifikasi (penjaringan WP baru).</p></div>
      <div class="filters"><label>Sektor<select id="fPs">${opt(sektors, pf.sektor, 'Semua sektor')}</select></label><span class="spacer"></span><span class="chip">${fmt.int(P.length)} perusahaan</span></div>
      <div class="kpis">
        ${BK.kpi('Potensi PAB tahunan', fmt.rp(S.sum(P, r => r.pab)), `${fmt.int(nPab.length)} WP ber-alat berat · cakupan terdaftar ${fmt.pct(nPab.filter(r => r.regPab).length / Math.max(1, nPab.length))}`)}
        ${BK.kpi('Potensi PAP tahunan', fmt.rp(S.sum(P, r => r.pap)), `${fmt.int(nPap.length)} WP pemakai air · cakupan ${fmt.pct(nPap.filter(r => r.regPap).length / Math.max(1, nPap.length))}`)}
        ${BK.kpi('Gap belum terdaftar', fmt.rp(gapTot), `PAB ${fmt.rp(S.sum(P, pabGap))} · PAP ${fmt.rp(S.sum(P, papGap))}`)}
        ${BK.kpi('Alat berat', fmt.int(S.sum(P, r => r.alat)) + ' unit', `nilai jual ${fmt.rp(S.sum(P, r => r.nja))}`)}
        ${BK.kpi('Kendaraan plat luar', fmt.int(S.sum(P, r => r.plat)) + ' unit', `di ${fmt.int(P.filter(r => r.plat > 0).length)} perusahaan`)}
      </div>
      <div class="grid">
        ${BK.card('pab', 'PAB: terdaftar vs belum terdaftar per sektor', 'Potensi tahunan = 0,2% × nilai jual alat berat', BK.chartBox('cPab'), 6)}
        ${BK.card('pap', 'PAP: terdaftar vs belum terdaftar per sektor', 'Potensi tahunan = 10% × nilai perolehan air', BK.chartBox('cPap'), 6)}
        <section class="card span-7"><div class="card-head"><div><h3>Peta potensi belum terdaftar (PAP + PAB)</h3><div class="sub">Peta skematik — wilayah fiktif</div></div></div>
          <div class="map-wrap"><div class="map-svg" id="mapPap"></div><div class="map-side"><div id="mapPapLeg"></div><div id="mapPapTop" style="margin-top:10px"></div></div></div></section>
        ${BK.card('sc', 'Jumlah vs nilai alat berat per perusahaan', 'Biru = terdaftar PAB; oranye = belum terdaftar', BK.chartBox('cSc', 'tall'), 5)}
        ${BK.card('plat', 'Kendaraan operasional plat luar per sektor', 'Peluang mutasi masuk → PKB & BBNKB', BK.chartBox('cPlat', 'short'), 5)}
        ${BK.card('cov', 'Tingkat pendaftaran per sektor', '% perusahaan berpotensi yang sudah terdaftar', BK.chartBox('cCov', 'short'), 7)}
        ${BK.card('prio', 'Daftar target ekstensifikasi', 'Diurutkan menurut potensi belum terdaftar', '<div id="tblPap"></div>', 12)}
        <section class="insight span-12"><h3>Analisis deskriptif</h3>
          <p><b>Ukuran celah.</b> Dari potensi PAB ${fmt.rp(S.sum(P, r => r.pab))} dan PAP ${fmt.rp(S.sum(P, r => r.pap))} per tahun, sebesar ${fmt.rp(gapTot)} (${fmt.pct(gapTot / Math.max(1, S.sum(P, r => r.pab + r.pap)))}) berasal dari perusahaan yang <b>belum terdaftar</b>. ${realPAB ? `Sebagai pembanding skala, realisasi PAB dan PAP tahun sebelumnya masing-masing ${fmt.rp(realPAB)} dan ${fmt.rp(realPAP)}; daftar ini adalah sampel ${fmt.int(db.pap.length)} perusahaan sehingga potensi riil seluruh provinsi kemungkinan lebih besar.` : ''}</p>
          <p><b>Sektor prioritas.</b> ${[...bySek].sort((a, b) => (b.pabGap + b.papGap) - (a.pabGap + a.papGap)).slice(0, 3).map(x => `${esc(x.s)} (${fmt.rp(x.pabGap + x.papGap)})`).join(', ')} memiliki celah terbesar. PAP hanya relevan untuk sektor yang mengambil air permukaan (tambang, perkebunan sawit, industri pengolahan); sektor konstruksi & angkutan sungai menjadi sasaran PAB.</p>
          <p><b>Kendaraan plat luar.</b> ${fmt.int(S.sum(P, r => r.plat))} kendaraan operasional berplat luar daerah—terbanyak di ${esc([...bySek].sort((a, b) => b.plat - a.plat)[0] ? [...bySek].sort((a, b) => b.plat - a.plat)[0].s : '')}—beroperasi di wilayah provinsi tetapi PKB-nya dibayar ke daerah lain. Program mutasi masuk (Kalsel 2026 memberi diskon 50% pokok PKB dua tahun pertama bagi kendaraan mutasi masuk) dapat dipadukan dengan pendataan perusahaan ini.</p>
          <p><b>Validasi rumus.</b> Potensi PAB = 0,2% × nilai jual alat berat: ${pabRateOk ? BK.badge('konsisten', 'good') : BK.badge('ada selisih', 'crit')}; potensi PAP = 10% × nilai perolehan air: ${papRateOk ? BK.badge('konsisten', 'good') : BK.badge('ada selisih', 'crit')} — sesuai tarif Perda Kalsel 1/2024. ${zeroAlatReg.length ? `Terdapat ${zeroAlatReg.length} perusahaan terdaftar PAB tetapi tidak memiliki alat berat — perlu pemutakhiran (objek dijual/dimutasi?).` : ''}</p>
          <p><b>Langkah operasional.</b> (1) Padankan daftar dengan data izin usaha pertambangan/perkebunan, SIPA (izin pengambilan air) dan data impor/dealer alat berat; (2) kunjungi perusahaan dengan celah terbesar beserta pemetaan kendaraan plat luar; (3) tetapkan SKPD jabatan bila WP tidak kooperatif; (4) pantau pembayaran tahun pertama sebagai indikator keberhasilan.</p>
        </section>
      </div>`;

      document.getElementById('fPs').onchange = e => { pf.sektor = e.target.value; BK.rerender(); };
      const pickPs = s0 => { pf.sektor = pf.sektor === s0 ? '' : s0; BK.rerender(); };
      BK.chart('cPab', { type: 'bar', data: { labels: bySek.map(x => x.s), datasets: [{ label: 'Terdaftar', data: bySek.map(x => x.pabReg), backgroundColor: th.series[0] }, { label: 'Belum terdaftar', data: bySek.map(x => x.pabGap), backgroundColor: th.series[1] }] }, options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } } }, { x: 'rp', onClick: e => pickPs(bySek[e.index].s), hint: 'Klik sektor untuk memfilter' });
      BK.chart('cPap', { type: 'bar', data: { labels: bySek.map(x => x.s), datasets: [{ label: 'Terdaftar', data: bySek.map(x => x.papReg), backgroundColor: th.series[0] }, { label: 'Belum terdaftar', data: bySek.map(x => x.papGap), backgroundColor: th.series[1] }] }, options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } } }, { x: 'rp', onClick: e => pickPs(bySek[e.index].s), hint: 'Klik sektor untuk memfilter' });
      const mm = BK.hexMap('mapPap', byWil, { fmtFn: v => fmt.rp(v, 0), title: 'Potensi belum terdaftar', extraTip: k => `${fmt.int(P.filter(r => r.wil === k).length)} perusahaan` });
      document.getElementById('mapPapLeg').innerHTML = BK.rampLegend(mm.mn, mm.mx, v => fmt.rp(v, 0));
      const topW = [...byWil].sort((a, b) => b[1] - a[1]).slice(0, 5);
      document.getElementById('mapPapTop').innerHTML = `<div class="note">Wilayah dengan celah terbesar</div><dl class="kv">${topW.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${fmt.rp(v)}</dd>`).join('')}</dl>`;
      const toPt = r => ({ x: r.alat, y: r.nja, nama: r.nama });
      BK.chart('cSc', { type: 'scatter', data: { datasets: [{ label: 'Terdaftar PAB', data: P.filter(r => r.regPab).map(toPt), backgroundColor: th.series[0], borderColor: th.surface, borderWidth: 2, pointRadius: 5 }, { label: 'Belum terdaftar', data: P.filter(r => !r.regPab).map(toPt), backgroundColor: th.series[1], borderColor: th.surface, borderWidth: 2, pointRadius: 5 }] },
        options: { plugins: { legend: { position: 'top', align: 'start' }, tooltip: { callbacks: { label: c => ` ${c.raw.nama}: ${c.raw.x} unit · ${fmt.rp(c.raw.y)}` } } }, scales: { x: { title: { display: true, text: 'Jumlah alat berat (unit)' }, grid: { display: true } }, y: { title: { display: true, text: 'Nilai jual alat berat' } } } } }, { y: 'rp' });
      BK.chart('cPlat', { type: 'bar', data: { labels: bySek.map(x => x.s), datasets: [{ label: 'Kendaraan plat luar', data: bySek.map(x => x.plat), backgroundColor: th.series[0] }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, { x: 'int', onClick: e => pickPs(bySek[e.index].s) });
      const cov = (rs, f, g) => { const p = rs.filter(f); return p.length ? p.filter(g).length / p.length : null; };
      BK.chart('cCov', { type: 'bar', data: { labels: bySek.map(x => x.s), datasets: [{ label: 'PAB terdaftar', data: bySek.map(x => cov(P.filter(r => r.sektor === x.s), r => r.pab > 0, r => r.regPab)), backgroundColor: th.series[0] }, { label: 'PAP terdaftar', data: bySek.map(x => cov(P.filter(r => r.sektor === x.s), r => r.pap > 0, r => r.regPap)), backgroundColor: th.series[2] }] }, options: { plugins: { legend: { position: 'top', align: 'start' } }, scales: { y: { max: 1 } } } }, { y: 'pct' });
      BK.table('tblPap', prio, [
        { key: 'id', label: 'ID' }, { key: 'nama', label: 'Perusahaan', fmt: (v, r) => `<a href="#" data-pap="${esc(r.id)}">${esc(v)}</a>` }, { key: 'sektor', label: 'Sektor' }, { key: 'wil', label: 'Wilayah' },
        { key: 'alat', label: 'Alat berat', num: true }, { key: 'regPab', label: 'PAB', fmt: (v, r) => r.pab > 0 ? (v ? BK.badge('Terdaftar', 'good') : BK.badge('Belum', 'crit')) : BK.badge('N/A', 'neutral'), csv: r => r.pab > 0 ? (r.regPab ? 'Terdaftar' : 'Belum') : 'N/A' },
        { key: 'regPap', label: 'PAP', fmt: (v, r) => r.pap > 0 ? (v ? BK.badge('Terdaftar', 'good') : BK.badge('Belum', 'crit')) : BK.badge('N/A', 'neutral'), csv: r => r.pap > 0 ? (r.regPap ? 'Terdaftar' : 'Belum') : 'N/A' },
        { key: 'gPab', label: 'Gap PAB', num: true, fmt: v => v ? fmt.rp(v) : '–' }, { key: 'gPap', label: 'Gap PAP', num: true, fmt: v => v ? fmt.rp(v) : '–' },
        { key: 'gap', label: 'Total gap', num: true, fmt: v => `<b>${fmt.rp(v)}</b>` }, { key: 'plat', label: 'Plat luar', num: true }, { key: 'aksi', label: 'Rekomendasi', wrap: true }
      ], { pageSize: 15, filename: 'target_ekstensifikasi_pap_pab.csv', sortKey: 9 });
      document.getElementById('tblPap').addEventListener('click', e => { const a = e.target.closest('[data-pap]'); if (!a) return; e.preventDefault(); BK.showPerusahaan(db.pap.find(r => r.id === a.dataset.pap)); });
    }
  };

  /* ================= HALAMAN 9 — TARGET & REALISASI ================= */
  BK.state.rj = BK.state.rj || '';
  BK.pages.realisasi = {
    num: 10, title: 'Target & Realisasi Pajak', group: 'Kinerja',
    render(main) {
      const db = BK.db, th = BK.theme(), R = db.real;
      if (!R.length) { main.innerHTML = '<div class="insight warn"><h3>Sheet realisasi_bulanan tidak ditemukan</h3></div>'; return; }
      const rs = M.realSummary(db), jenis = S.uniq(R, 'jenis'), months = S.uniq(R, 'bulan').sort(), years = rs.years;
      const sel = BK.state.rj || jenis[0];
      const ry = BK.state.ry;
      const monthsSel = months.filter(m => !ry || m.startsWith(ry));
      const jc = j => th.series[jenis.indexOf(j) % 8];
      // proyeksi akhir tahun
      const rem = R.filter(r => r.tahun === rs.prev && !rs.monthsLast.includes(r.bulan.slice(5)));
      const proj = rs.per.map(p => {
        const remPrev = S.sum(rem.filter(r => r.jenis === p.jenis), r => r.real);
        const growth = isFinite(p.yoy) ? p.yoy : 0;
        const monthlyT = p.target / rs.monthsLast.length;
        const annualT = monthlyT * 12;
        const pr = p.real + remPrev * (1 + growth);
        return { jenis: p.jenis, ytd: p.real, remPrev, proj: pr, annualT, capProj: pr / annualT, prevReal: p.prevReal, growthFull: pr / p.prevReal - 1 };
      });
      const projTot = { proj: S.sum(proj, x => x.proj), annualT: S.sum(proj, x => x.annualT) };
      const cvOf = j => { const v = R.filter(r => r.jenis === j).map(r => r.real); return S.sd(v) / S.mean(v); };
      const capOf = (j, m) => { const r = R.find(x => x.jenis === j && x.bulan === m); return r ? r.real / r.target : NaN; };
      const per = rs.per.map(p => Object.assign({}, p, { share: p.real / rs.tot.real, cv: cvOf(p.jenis), monthsMiss: R.filter(r => r.jenis === p.jenis && r.tahun === rs.last && r.real < r.target).length }));
      const sortedCap = [...per].sort((a, b) => b.cap - a.cap);
      const selRows = monthsSel.map(m => R.find(r => r.jenis === sel && r.bulan === m) || {});
      // kumulatif
      const cumBy = y => { let ca = 0, ct = 0; return months.filter(m => m.startsWith(String(y))).map(m => { const rr = R.filter(r => r.bulan === m && r.jenis === sel); ca += S.sum(rr, r => r.real); ct += S.sum(rr, r => r.target); return { m, ca, ct }; }); };

      main.innerHTML = `
      <div class="page-head"><h1>Target & Realisasi Pajak Daerah</h1>
        <p><span class="sheet-tag">realisasi_bulanan</span> ${jenis.length} jenis pajak provinsi (${jenis.map(esc).join(', ')}) — ${months.length} bulan (${fmt.month(months[0])} – ${fmt.month(months[months.length - 1])}). Capaian, pertumbuhan tahun-ke-tahun pada periode sebanding, volatilitas, dan proyeksi akhir tahun ${rs.last}.</p></div>
      <div class="filters">
        <label>Tahun (grafik bulanan & peta panas)<select id="selY"><option value="">Semua tahun</option>${years.map(y => `<option ${String(y) === ry ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
        <label>Jenis pajak (grafik target vs realisasi)<select id="selJ2">${jenis.map(j => `<option ${j === sel ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></label>
        <span class="spacer"></span><span class="note">Klik batang capaian atau komposisi untuk memilih jenis pajak.</span>
      </div>
      <div class="kpis">
        ${BK.kpi(`Realisasi ${rs.last} s.d. ${fmt.month(rs.lastMonth)}`, fmt.rp(rs.tot.real), `target ${fmt.rp(rs.tot.target)}`)}
        ${BK.kpi('Capaian', fmt.pct(rs.tot.cap), `${rs.prev}: ${fmt.pct(rs.tot.prevCap)} (setahun penuh)`)}
        ${BK.kpi('Pertumbuhan YoY (periode sama)', BK.delta(rs.tot.yoy), `vs ${fmt.rp(rs.tot.prevSame)} di ${rs.prev}`)}
        ${BK.kpi(`Proyeksi realisasi ${rs.last}`, fmt.rp(projTot.proj), `≈ ${fmt.pct(projTot.proj / projTot.annualT)} dari target setahun ${fmt.rp(projTot.annualT)}`)}
        ${BK.kpi('Capaian tertinggi', esc(sortedCap[0].jenis), fmt.pct(sortedCap[0].cap))}
        ${BK.kpi('Capaian terendah', esc(sortedCap[sortedCap.length - 1].jenis), fmt.pct(sortedCap[sortedCap.length - 1].cap))}
      </div>
      <div class="grid">
        ${BK.card('tbl', 'Kinerja per jenis pajak', `Periode ${rs.last}: ${rs.monthsLast.length} bulan; YoY dibandingkan bulan yang sama ${rs.prev}`, '<div id="tblReal"></div>', 12)}
        ${BK.card('cap', 'Capaian per jenis pajak per tahun', 'Garis putus = 100% target', BK.chartBox('cCapY'), 6)}
        ${BK.card('comp', 'Komposisi realisasi bulanan', 'Batang bertumpuk per jenis pajak', BK.chartBox('cComp'), 6)}
        <section class="card span-8"><div class="card-head"><div><h3>Target vs realisasi bulanan</h3><div class="sub">Jenis pajak terpilih</div></div>
          <div class="card-tools"><select id="selJ" class="btn">${jenis.map(j => `<option ${j === sel ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></div></div>${BK.chartBox('cTR')}</section>
        ${BK.card('cum', 'Kumulatif realisasi vs target', `Jenis terpilih, per tahun`, BK.chartBox('cCum'), 4)}
        ${BK.card('heatR', 'Peta panas capaian bulanan', 'Biru = di atas target, merah = di bawah target (pusat 100%)', '<div id="heatReal"></div>', 12)}
        ${BK.card('proj', `Proyeksi akhir tahun ${rs.last}`, `Realisasi s.d. ${fmt.month(rs.lastMonth)} + sisa bulan ${rs.prev} × (1 + pertumbuhan YoY); target setahun = target bulanan × 12`, '<div id="tblProj"></div>', 12)}
        <section class="insight span-12"><h3>Analisis deskriptif</h3>
          <p><b>Kinerja agregat.</b> Realisasi ${rs.last} s.d. ${fmt.month(rs.lastMonth)} mencapai ${fmt.rp(rs.tot.real)} atau ${fmt.pct(rs.tot.cap)} dari target periode berjalan, tumbuh ${fmt.signPct(rs.tot.yoy)} dibanding periode sama ${rs.prev}. ${rs.tot.yoy < 0 ? 'Meskipun capaian terhadap target positif, penurunan nominal tahun-ke-tahun menandakan target ' + rs.last + ' ditetapkan lebih rendah (konservatif) — perlu dicermati dalam penyusunan target tahun depan.' : ''}</p>
          <p><b>Per jenis.</b> ${sortedCap.map(p => `${esc(p.jenis)} ${fmt.pct(p.cap)} (YoY ${fmt.signPct(p.yoy)})`).join('; ')}. ${per.filter(p => p.cap < 1).length ? `<b>${per.filter(p => p.cap < 1).map(p => esc(p.jenis)).join(', ')}</b> konsisten di bawah target — pada ${per.filter(p => p.cap < 1).map(p => `${esc(p.jenis)} ${p.monthsMiss} dari ${rs.monthsLast.length} bulan`).join(', ')} realisasi < target, menandakan masalah struktural (basis menurun atau target terlalu tinggi), bukan fluktuasi sesaat.` : ''}</p>
          <p><b>Ketergantungan & volatilitas.</b> PBBKB menyumbang ${fmt.pct((per.find(p => p.jenis === 'PBBKB') || {}).share)} realisasi, disusul ${[...per].sort((a, b) => b.share - a.share).slice(1, 3).map(p => `${esc(p.jenis)} ${fmt.pct(p.share)}`).join(' dan ')}. Koefisien variasi bulanan tertinggi pada ${esc([...per].sort((a, b) => b.cv - a.cv)[0].jenis)} (${fmt.pct([...per].sort((a, b) => b.cv - a.cv)[0].cv)}), sehingga perencanaan kas sebaiknya memakai target bulanan berbasis pola musiman, bukan pembagian rata 1/12.</p>
          <p><b>Proyeksi.</b> Dengan asumsi November–Desember tumbuh sebesar YoY masing-masing jenis, realisasi ${rs.last} diproyeksikan ${fmt.rp(projTot.proj)} (${fmt.pct(projTot.proj / projTot.annualT)} dari target setahun). ${proj.filter(p => p.capProj < 1).length ? `Jenis yang berisiko tidak mencapai target setahun: ${proj.filter(p => p.capProj < 1).map(p => `${esc(p.jenis)} (${fmt.pct(p.capProj)})`).join(', ')}.` : 'Seluruh jenis diproyeksikan mencapai target setahun.'}</p>
          <p><b>Keterkaitan antar-sheet.</b> Realisasi PBBKB identik dengan Σ pbbkb_wapu, sedangkan realisasi PKB tidak bergerak seiring lonjakan transaksi saat program (lihat halaman Evaluasi Insentif) — dua temuan rekonsiliasi yang relevan untuk keandalan laporan.</p>
        </section>
      </div>`;

      document.getElementById('selJ').onchange = e => { BK.state.rj = e.target.value; BK.rerender(); };
      document.getElementById('selJ2').onchange = e => { BK.state.rj = e.target.value; BK.rerender(); };
      document.getElementById('selY').onchange = e => { BK.state.ry = e.target.value; BK.rerender(); };
      const pickJ = j => { BK.state.rj = j; BK.rerender(); setTimeout(() => { const c = document.getElementById('cTR'); if (c) c.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); };
      BK.table('tblReal', per, [
        { key: 'jenis', label: 'Jenis pajak' }, { key: 'target', label: `Target ${rs.last}`, num: true, fmt: v => fmt.rp(v) }, { key: 'real', label: `Realisasi ${rs.last}`, num: true, fmt: v => fmt.rp(v) },
        { key: 'cap', label: 'Capaian', num: true, fmt: v => `${v >= 1 ? BK.badge(fmt.pct(v), 'good') : BK.badge(fmt.pct(v), 'crit')}` },
        { key: 'prevSame', label: `${rs.prev} (periode sama)`, num: true, fmt: v => fmt.rp(v) }, { key: 'yoy', label: 'YoY', num: true, fmt: v => BK.delta(v) },
        { key: 'share', label: 'Kontribusi', num: true, fmt: v => `<span class="inbar" style="width:${Math.round(v * 80)}px"></span>${fmt.pct(v)}` },
        { key: 'prevCap', label: `Capaian ${rs.prev}`, num: true, fmt: v => fmt.pct(v) }, { key: 'cv', label: 'CV bulanan', num: true, fmt: v => fmt.pct(v) },
        { key: 'monthsMiss', label: 'Bulan < target', num: true }
      ], { search: false, sortKey: 2, filename: 'kinerja_jenis_pajak.csv', footer: { jenis: 'Total', target: fmt.rp(rs.tot.target), real: fmt.rp(rs.tot.real), cap: fmt.pct(rs.tot.cap), prevSame: fmt.rp(rs.tot.prevSame), yoy: BK.delta(rs.tot.yoy), share: '100%', prevCap: fmt.pct(rs.tot.prevCap) } });
      const capYear = (j, y) => { const rr = R.filter(r => r.jenis === j && r.tahun === y); return S.sum(rr, r => r.real) / S.sum(rr, r => r.target); };
      BK.chart('cCapY', { type: 'bar', data: { labels: jenis, datasets: years.map((y, i) => ({ label: String(y) + (y === rs.last ? ` (s.d. ${fmt.month(rs.lastMonth)})` : ''), data: jenis.map(j => capYear(j, y)), backgroundColor: th.series[i] })) }, options: { indexAxis: 'y', plugins: { legend: { position: 'top', align: 'start' }, annotation: { annotations: { t: { type: 'line', xMin: 1, xMax: 1, borderColor: th.text2, borderDash: [4, 4], borderWidth: 1.5 } } } }, scales: { x: { min: 0.8 } } } }, { x: 'pct', onClick: e => pickJ(jenis[e.index]), hint: 'Klik jenis pajak untuk melihat tren bulanannya' });
      BK.chart('cComp', { type: 'bar', data: { labels: monthsSel.map(fmt.month), datasets: jenis.map(j => ({ label: j, data: monthsSel.map(m => (R.find(r => r.jenis === j && r.bulan === m) || {}).real || 0), backgroundColor: jc(j) })) }, options: { scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } } }, { y: 'rp', onClick: e => pickJ(e.dsLabel), hint: 'Klik segmen untuk memilih jenis pajak' });
      BK.chart('cTR', { type: 'line', data: { labels: monthsSel.map(fmt.month), datasets: [{ label: 'Realisasi', data: selRows.map(r => r.real), borderColor: th.series[0], backgroundColor: th.series[0] }, { label: 'Target', data: selRows.map(r => r.target), borderColor: th.text2, backgroundColor: th.text2, borderDash: [5, 4] }] }, options: { plugins: { legend: { position: 'top', align: 'start' }, tooltip: { callbacks: { footer: c => { const r = selRows[c[0].dataIndex]; return r.target ? `Capaian: ${fmt.pct(r.real / r.target)}` : ''; } } } } } }, { y: 'rp' });
      const cumDs = []; years.filter(y => !ry || String(y) === ry).forEach((y) => { const i = years.indexOf(y); const cb = cumBy(y); cumDs.push({ label: `Realisasi ${y}`, data: cb.map(x => x.ca), borderColor: th.series[i], backgroundColor: th.series[i] }); cumDs.push({ label: `Target ${y}`, data: cb.map(x => x.ct), borderColor: th.series[i], backgroundColor: th.series[i], borderDash: [5, 4], borderWidth: 1.5 }); });
      BK.chart('cCum', { type: 'line', data: { labels: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], datasets: cumDs }, options: { plugins: { legend: { position: 'top', align: 'start', labels: { font: { size: 11 } } } } } }, { y: 'rp' });
      BK.heatTable('heatReal', jenis, monthsSel, capOf, v => BK.divColor(v, 1, 0.25), (v, short) => fmt.pct(v, short ? 0 : 1), { corner: 'Jenis \\ bulan', colLabel: fmt.month, rowTotal: j => { const rr = R.filter(r => r.jenis === j && monthsSel.includes(r.bulan)); return fmt.pct(S.sum(rr, r => r.real) / S.sum(rr, r => r.target)); }, rowTotalLabel: 'Total', onCell: (j) => pickJ(j) });
      BK.table('tblProj', proj, [
        { key: 'jenis', label: 'Jenis' }, { key: 'ytd', label: `Realisasi s.d. ${fmt.month(rs.lastMonth)}`, num: true, fmt: v => fmt.rp(v) },
        { key: 'remPrev', label: `Sisa bulan ${rs.prev}`, num: true, fmt: v => fmt.rp(v) }, { key: 'proj', label: `Proyeksi ${rs.last}`, num: true, fmt: v => `<b>${fmt.rp(v)}</b>` },
        { key: 'annualT', label: 'Target setahun', num: true, fmt: v => fmt.rp(v) }, { key: 'capProj', label: 'Proyeksi capaian', num: true, fmt: v => v >= 1 ? BK.badge(fmt.pct(v), 'good') : BK.badge(fmt.pct(v), 'crit') },
        { key: 'growthFull', label: `vs ${rs.prev} setahun`, num: true, fmt: v => BK.delta(v) }
      ], { search: false, filename: 'proyeksi_realisasi.csv', footer: { jenis: 'Total', proj: fmt.rp(projTot.proj), annualT: fmt.rp(projTot.annualT), capProj: fmt.pct(projTot.proj / projTot.annualT) } });
    }
  };

  /* ================= HALAMAN 10 — METODOLOGI & KAMUS ================= */
  BK.pages.metodologi = {
    num: 11, title: 'Metodologi, Regulasi & Kamus', group: 'Referensi',
    render(main) {
      const db = BK.db;
      const kamus = [...db.kamus.wilToUppd].map(([w, u]) => ({ w, u: u.join(', '), n: db.pkb.filter(r => r.kab_kota === w).length, pap: db.pap.filter(r => r.wil === w).length }));
      const dict = [
        ['wp_pkb_*', 'nik_hash', 'Hash NIK pemilik (pseudonim) — kunci pencocokan WP tanpa membuka NIK asli'],
        ['wp_pkb_*', 'njkb / bobot / tarif_pkb', 'Dasar pengenaan: NJKB × bobot (koefisien kerusakan jalan/pencemaran) × tarif'],
        ['wp_pkb_*', 'pokok_pkb', 'PKB sebelum insentif = NJKB × bobot × tarif'],
        ['wp_pkb_*', 'pokok_setelah_insentif', 'PKB terutang setelah diskon 25%'],
        ['wp_pkb_*', 'opsen_pkb', 'Opsen 66% × PKB terutang — hak kabupaten/kota (split payment)'],
        ['wp_pkb_*', 'denda', 'Sanksi administratif atas tunggakan'],
        ['wp_pkb_*', 'lama_tunggak_tahun', 'Jumlah tahun pajak yang tertunggak'],
        ['pbbkb_wapu', 'wapu', 'Wajib pungut PBBKB (penyedia BBM) yang memungut & menyetor'],
        ['pbbkb_wapu', 'volume_kl / nilai_jual_rp', 'Volume penyerahan BBM (kiloliter) & nilai jual sebagai dasar pengenaan'],
        ['potensi_pap_pab', 'potensi_pab', '0,2% × nilai jual alat berat'],
        ['potensi_pap_pab', 'potensi_pap', '10% × nilai perolehan air (NPA) tahunan'],
        ['transaksi_harian', 'pembayar_kembali_patuh', 'Penunggak yang kembali membayar pada hari tersebut'],
        ['realisasi_bulanan', 'target_rp / realisasi_rp', 'Target dan realisasi penerimaan per jenis pajak per bulan']
      ].map(([s, c, d]) => ({ s, c, d }));
      const reg = [
        { p: 'Tarif PKB kepemilikan pertama', v: 'maks. 1,2%', s: 'UU 1/2022 (HKPD) Pasal 10', d: 'Data: 1,2% (umum) & 0,5% (Dinas)' },
        { p: 'Opsen PKB & BBNKB', v: '66%', s: 'UU 1/2022 Pasal 83; berlaku 5 Jan 2025', d: 'Data: 66% × PKB terutang — sesuai' },
        { p: 'Tarif BBNKB Kalsel', v: '12%', s: 'Perda Kalsel 1/2024', d: 'Tidak ada data objek BBNKB' },
        { p: 'Tarif PAB Kalsel', v: '0,2%', s: 'Perda Kalsel 1/2024', d: 'Data: potensi_pab = 0,2% × nilai jual — sesuai' },
        { p: 'Tarif PBBKB Kalsel', v: '10%; kendaraan umum 50% lebih rendah', s: 'Perda Kalsel 1/2024', d: 'Data: 10% flat untuk semua sektor' },
        { p: 'Tarif PAP', v: '10% × NPA', s: 'UU 1/2022; Perda Kalsel 1/2024', d: 'Data: 10% — sesuai' },
        { p: 'Sanksi bunga keterlambatan', v: '1%/bulan, maks. 24 bulan', s: 'PP 35/2023', d: 'Data: hingga 132% pokok untuk tunggak 6 th — melebihi plafon' },
        { p: 'Insentif PKB Kalsel 2025', v: 'Diskon pokok 25% (pribadi), Jan–28 Jun 2025', s: 'Kepgub Kalsel 100.3.3.1/O1085/KUM/2024', d: 'Data: diskon 25% untuk semua jenis pemilik' },
        { p: 'Pemutihan PKB Kalsel 2025', v: '4 Agu – 31 Des 2025: bebas denda, bayar 1 tahun', s: 'Bapenda Kalsel (DDTCNews, 7 Agu 2025)', d: 'Data: program "Pemutihan 2025" 4 Agu–31 Des 2025 — selaras' },
        { p: 'Insentif PKB Kalsel 2026', v: '14 Agu – 30 Nov 2026: bebas denda, diskon 10%/20%, mutasi masuk 50%', s: 'Bapenda Kalsel (DDTCNews, 18 Agu 2026)', d: 'Data: "Insentif 2026" mulai 14 Agu 2026, data s.d. 21 Nov 2026' }
      ];

      main.innerHTML = `
      <div class="page-head"><h1>Metodologi, Regulasi & Kamus</h1>
        <p>Cara dashboard ini menghitung, rujukan regulasi yang dipakai sebagai pembanding, kamus wilayah & kolom, serta panduan penggunaan sebagai aplikasi offline (PWA).</p></div>
      <div class="grid">
        ${BK.card('kamus', 'Kamus wilayah & UPPD', '<span class="sheet-tag">kamus_wilayah</span> — 13 wilayah fiktif, 14 UPPD', '<div id="tblKamus"></div>', 6)}
        <section class="insight span-6"><h3>Catatan metodologi</h3>
          <ul>
            <li><b>Kepatuhan PKB</b> = Lunas ÷ (Lunas + Menunggak); objek "Belum Jatuh Tempo" dikeluarkan dari penyebut.</li>
            <li><b>Piutang</b> = pokok setelah insentif + opsen + denda untuk objek berstatus Menunggak.</li>
            <li><b>Tanggal posisi data</b> diperkirakan = sehari sebelum jatuh tempo terawal berstatus "Belum Jatuh Tempo" (${fmt.date(db.refDate)}).</li>
            <li><b>Plafon denda</b> diuji sebagai 24% × pokok terutang (1%/bulan × 24 bulan, PP 35/2023).</li>
            <li><b>Uplift program</b> = rata-rata harian program ÷ rata-rata harian periode Normal − 1; signifikansi dengan uji Welch dua sisi (α = 5%).</li>
            <li><b>YoY realisasi</b> dibandingkan pada bulan yang sama (mis. Jan–Okt vs Jan–Okt) agar adil.</li>
            <li><b>Proyeksi</b> = realisasi berjalan + realisasi sisa bulan tahun lalu × (1 + YoY jenis tersebut).</li>
            <li><b>Konsentrasi</b>: HHI = Σ(pangsa%)²; &gt; 2.500 sangat terkonsentrasi. Gini piutang 0 = merata, 1 = terkonsentrasi.</li>
            <li><b>Anomali PBBKB</b>: z-score per seri WAPU×sektor, |z| ≥ 2.</li>
            <li><b>Peta</b> berupa kartogram heksagon skematik karena wilayah dalam data fiktif; posisi tidak mewakili geografi nyata.</li>
          </ul></section>
        ${BK.card('reg', 'Rujukan regulasi & kebijakan sebagai pembanding', 'Hasil riset — dipakai untuk menguji kewajaran data latihan', '<div id="tblReg"></div>', 12)}
        ${BK.card('dict', 'Kamus kolom kunci', 'Makna kolom yang dipakai dalam analisis', '<div id="tblDict"></div>', 7)}
        <section class="insight good span-5"><h3>Cara pakai & instalasi</h3>
          <ol>
            <li><b>Offline sepenuhnya</b>: semua perhitungan berjalan di peramban; tidak ada data yang dikirim ke server.</li>
            <li><b>Muat .xlsx lain</b> (tombol di kanan atas) dengan struktur sheet yang sama — seluruh halaman, narasi & peta dihitung ulang otomatis.</li>
            <li><b>Pasang sebagai aplikasi</b>: sajikan folder melalui HTTPS atau <span class="mono">http://localhost</span> (mis. <span class="mono">python -m http.server</span>), buka di Chrome/Edge → menu → <i>Install app</i>. Service worker menyimpan aset untuk akses offline.</li>
            <li>Membuka <span class="mono">index.html</span> langsung (file://) tetap berfungsi, hanya fitur instal/offline-cache yang nonaktif.</li>
            <li>Setiap tabel dapat diurutkan, dicari, dan diunduh sebagai CSV; tombol cetak menghasilkan PDF halaman aktif.</li>
            <li><b>Kontrol interaktif:</b> cari objek/perusahaan/WAPU/wilayah dengan tombol <i>Cari</i> atau tombol <span class="mono">/</span>; klik nopol untuk membuka profil objek; grafik bertanda "⤵ klik untuk filter" dapat diklik untuk menelusuri; ikon gambar di tiap grafik mengunduh PNG; tombol tautan menyalin link yang memuat posisi filter; halaman <i>Simulasi Kebijakan</i> berisi slider what-if; batas segmen penagihan dapat diatur di halaman Tunggakan; rentang tanggal/bulan/tahun tersedia di halaman Transaksi, PBBKB, dan Realisasi.</li>
          </ol>
          <p class="note">Keterbatasan: data latihan bersifat sintetis; rujukan regulasi diringkas dari sumber publik dan bukan nasihat hukum. Verifikasi ketentuan terbaru sebelum dipakai untuk keputusan.</p>
        </section>
        <section class="insight span-12"><h3>Sumber rujukan</h3>
          <ul class="note">
            <li>DDTCNews — "Pemprov Kalsel Tetapkan Tarif Terbaru atas 7 Jenis Pajak Daerah" (Perda Kalsel 1/2024): news.ddtc.co.id/berita/daerah/1806182</li>
            <li>DDTCNews — "PP KUP Daerah Terbit, Sanksi Bunga Pajak Daerah Dirombak" (PP 35/2023): news.ddtc.co.id/berita/nasional/1795205</li>
            <li>DDTCNews — "RUU HKPD Disahkan, Tarif Maksimal Pajak Kendaraan dan BBNKB Dipangkas": news.ddtc.co.id/berita/nasional/35089</li>
            <li>DDTCNews — "Segera Bayar! Pemprov Adakan Program Diskon Pajak Kendaraan 25 Persen" (29 Apr 2025): news.ddtc.co.id/berita/daerah/1810394</li>
            <li>DDTCNews — "Hingga Desember 2025, Pemprov Kembali Gelar Pemutihan Pajak Kendaraan" (7 Agu 2025): news.ddtc.co.id/hingga-desember-2025-pemprov-kembali-gelar-pemutihan-pajak-kendaraan-1812748</li>
            <li>DDTCNews — "Pemprov Siapkan Insentif Pajak Kendaraan, Berlaku hingga 30 November" (18 Agu 2026): news.ddtc.co.id/berita/daerah/1821723</li>
          </ul></section>
      </div>`;
      BK.table('tblKamus', kamus, [{ key: 'w', label: 'Wilayah' }, { key: 'u', label: 'UPPD' }, { key: 'n', label: 'Objek PKB', num: true, fmt: v => fmt.int(v) }, { key: 'pap', label: 'Perusahaan PAP/PAB', num: true }], { search: false, pageSize: 20 });
      BK.table('tblReg', reg, [{ key: 'p', label: 'Ketentuan' }, { key: 'v', label: 'Nilai', wrap: true }, { key: 's', label: 'Dasar/sumber', wrap: true }, { key: 'd', label: 'Perbandingan dengan data latihan', wrap: true }], { search: false, pageSize: 20, filename: 'rujukan_regulasi.csv' });
      BK.table('tblDict', dict, [{ key: 's', label: 'Sheet', fmt: v => `<span class="sheet-tag">${esc(v)}</span>` }, { key: 'c', label: 'Kolom', fmt: v => `<span class="mono">${esc(v)}</span>` }, { key: 'd', label: 'Makna', wrap: true }], { search: false, pageSize: 20 });
    }
  };
})();
