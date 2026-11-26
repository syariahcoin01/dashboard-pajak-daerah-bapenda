/* =========================================================
   pages-a.js — metrik bersama + Halaman 1 (Ringkasan),
   2 (Kualitas Data), 3 (Objek & Kepatuhan PKB)
   ========================================================= */
'use strict';
(function () {
  const { fmt, stats: S, esc } = BK;
  const M = BK.M = {};

  /* ================= METRIK BERSAMA ================= */
  M.pkbAgg = (rows) => {
    const n = rows.length, lunas = rows.filter(r => r.lunas).length, tunggak = rows.filter(r => r.menunggak).length;
    return {
      n, lunas, tunggak, bjt: n - lunas - tunggak,
      kepatuhan: (lunas + tunggak) ? lunas / (lunas + tunggak) : NaN,
      pokok: S.sum(rows, r => r.pokok_pkb), terutang: S.sum(rows, r => r.pokok_setelah_insentif), opsen: S.sum(rows, r => r.opsen_pkb),
      denda: S.sum(rows, r => r.denda), piutang: S.sum(rows, r => r.piutang), insentif: S.sum(rows, r => r.insentif_rp),
      terutangLunas: S.sum(rows.filter(r => r.lunas), r => r.pokok_setelah_insentif),
      njkb: S.mean(rows, r => r.njkb), umur: S.mean(rows, r => r.umur),
      digital: (() => { const p = rows.filter(r => r.kanal_bayar); return p.length ? p.filter(r => r.digital).length / p.length : NaN; })()
    };
  };
  M.realSummary = (db) => {
    const R = db.real; if (!R.length) return null;
    const years = S.uniq(R, 'tahun').sort(); const last = years[years.length - 1], prev = years[years.length - 2];
    const monthsLast = S.uniq(R.filter(r => r.tahun === last), r => r.bulan.slice(5)).sort();
    const jenis = S.uniq(R, 'jenis');
    const per = jenis.map(j => {
      const L = R.filter(r => r.jenis === j && r.tahun === last), P = R.filter(r => r.jenis === j && r.tahun === prev);
      const Psame = P.filter(r => monthsLast.includes(r.bulan.slice(5)));
      const t = S.sum(L, r => r.target), re = S.sum(L, r => r.real), pre = S.sum(Psame, r => r.real), pt = S.sum(P, r => r.target), pr = S.sum(P, r => r.real);
      return { jenis: j, target: t, real: re, cap: re / t, prevSame: pre, yoy: pre ? re / pre - 1 : NaN, prevTarget: pt, prevReal: pr, prevCap: pr / pt };
    });
    const tot = { target: S.sum(per, x => x.target), real: S.sum(per, x => x.real), prevSame: S.sum(per, x => x.prevSame), prevReal: S.sum(per, x => x.prevReal), prevTarget: S.sum(per, x => x.prevTarget) };
    tot.cap = tot.real / tot.target; tot.yoy = tot.real / tot.prevSame - 1; tot.prevCap = tot.prevReal / tot.prevTarget;
    return { years, last, prev, monthsLast, per, tot, lastMonth: R.filter(r => r.tahun === last).map(r => r.bulan).sort().pop() };
  };
  M.trxProgram = (db, rowsIn) => {
    const T = rowsIn || db.trx; if (!T.length) return null;
    const progs = S.uniq(T, 'program');
    const base = T.filter(r => /normal/i.test(r.program));
    const res = progs.map(p => {
      const rows = T.filter(r => r.program === p);
      const o = { program: p, hari: rows.length, mulai: rows[0].tanggal, akhir: rows[rows.length - 1].tanggal, n: S.mean(rows, r => r.n), nilai: S.mean(rows, r => r.nilai), tiket: S.sum(rows, r => r.nilai) / S.sum(rows, r => r.n), rate: S.sum(rows, r => r.patuh) / S.sum(rows, r => r.n), patuh: S.mean(rows, r => r.patuh), totN: S.sum(rows, r => r.n), totNilai: S.sum(rows, r => r.nilai), totPatuh: S.sum(rows, r => r.patuh) };
      if (base.length && rows !== base && !/normal/i.test(p)) {
        const w = S.welch(rows.map(r => r.nilai), base.map(r => r.nilai));
        const wn = S.welch(rows.map(r => r.n), base.map(r => r.n));
        o.upliftN = o.n / S.mean(base, r => r.n) - 1; o.upliftNilai = o.nilai / S.mean(base, r => r.nilai) - 1;
        o.p = w.p; o.pN = wn.p; o.ciNilai = w.ci; o.tambahanNilai = (o.nilai - S.mean(base, r => r.nilai)) * o.hari; o.tambahanN = (o.n - S.mean(base, r => r.n)) * o.hari;
        o.upliftPatuh = o.patuh / S.mean(base, r => r.patuh) - 1;
      }
      return o;
    });
    return { progs, res, base };
  };
  M.wapuSummary = (db) => {
    const W = db.wapu; if (!W.length) return null;
    const months = S.uniq(W, 'bulan').sort();
    const byMonth = months.map(m => S.sum(W.filter(r => r.bulan === m), r => r.pbbkb));
    const last12 = months.slice(-12), prev12 = months.slice(-24, -12);
    const sumM = ms => S.sum(W.filter(r => ms.includes(r.bulan)), r => r.pbbkb);
    const t12 = sumM(last12), p12 = prev12.length === 12 ? sumM(prev12) : NaN;
    const byWapu = [...S.groupBy(W, 'wapu')].map(([k, rs]) => ({ wapu: k, pbbkb: S.sum(rs, r => r.pbbkb), vol: S.sum(rs, r => r.vol) })).sort((a, b) => b.pbbkb - a.pbbkb);
    const tot = S.sum(W, r => r.pbbkb);
    const shares = byWapu.map(x => x.pbbkb / tot);
    return { months, byMonth, t12, p12, yoy: t12 / p12 - 1, byWapu, tot, hhi: S.hhi(shares), top3: shares.slice(0, 3).reduce((a, b) => a + b, 0), vol: S.sum(W, r => r.vol), last12, prev12 };
  };
  M.papSummary = (db) => {
    const P = db.pap; if (!P.length) return null;
    const pabGap = P.filter(r => !r.regPab && r.pab > 0), papGap = P.filter(r => !r.regPap && r.pap > 0);
    return {
      n: P.length, pabTot: S.sum(P, r => r.pab), papTot: S.sum(P, r => r.pap),
      pabGap: S.sum(pabGap, r => r.pab), papGap: S.sum(papGap, r => r.pap), nPabGap: pabGap.length, nPapGap: papGap.length,
      plat: S.sum(P, r => r.plat), nPlat: P.filter(r => r.plat > 0).length,
      pabCover: P.filter(r => r.pab > 0 && r.regPab).length / P.filter(r => r.pab > 0).length,
      papCover: P.filter(r => r.pap > 0 && r.regPap).length / P.filter(r => r.pap > 0).length
    };
  };

  /* ---------- Filter PKB (dipakai halaman 3–5) ---------- */
  BK.state.f = BK.state.f || { wil: '', jenis: '', pemilik: '' };
  BK.pkbFiltered = () => {
    const f = BK.state.f;
    return BK.db.pkb.filter(r => (!f.wil || r.kab_kota === f.wil) && (!f.jenis || r.jenis_kendaraan === f.jenis) && (!f.pemilik || r.jenis_pemilik === f.pemilik));
  };
  BK.pkbFilterBar = (onChange) => {
    const db = BK.db, f = BK.state.f;
    const opt = (arr, v, all) => `<option value="">${all}</option>` + arr.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const html = `<div class="filters" id="pkbFilters">
      <label>Wilayah<select data-f="wil">${opt(db.wilayahList, f.wil, 'Semua wilayah')}</select></label>
      <label>Jenis kendaraan<select data-f="jenis">${opt(S.uniq(db.pkb, 'jenis_kendaraan').sort(), f.jenis, 'Semua jenis')}</select></label>
      <label>Jenis pemilik<select data-f="pemilik">${opt(S.uniq(db.pkb, 'jenis_pemilik').sort(), f.pemilik, 'Semua pemilik')}</select></label>
      <span class="spacer"></span>
      <span class="chip" id="fCount"></span>
      <button class="btn" id="fReset">Reset filter</button>
    </div>`;
    setTimeout(() => {
      const bar = document.getElementById('pkbFilters'); if (!bar) return;
      bar.querySelectorAll('select').forEach(s => s.addEventListener('change', () => { BK.state.f[s.dataset.f] = s.value; onChange(); }));
      bar.querySelector('#fReset').addEventListener('click', () => { BK.state.f = { wil: '', jenis: '', pemilik: '' }; onChange(); });
      document.getElementById('fCount').textContent = fmt.int(BK.pkbFiltered().length) + ' objek';
    });
    return html;
  };
  BK.rerender = () => BK.router && BK.router();

  /* ================= HALAMAN 1 — RINGKASAN EKSEKUTIF ================= */
  BK.pages.ringkasan = {
    num: 1, title: 'Ringkasan Eksekutif', group: 'Ikhtisar',
    render(main) {
      const db = BK.db, a = M.pkbAgg(db.pkb), rs = M.realSummary(db), tp = M.trxProgram(db), ws = M.wapuSummary(db), ps = M.papSummary(db), cl = db.clean;
      const inv = db.order.map(n => {
        const rows = db.raw.sheets[n] || []; const cols = rows[0] ? Object.keys(rows[0]).length : 0;
        const rd = (db.readme.find(r => r.sheet === n) || {}).keterangan || (n === 'README' ? 'Daftar isi buku kerja' : '');
        return { sheet: n, baris: rows.length, kolom: cols, ket: rd, periode: periodOf(n) };
      });
      function periodOf(n) {
        if (n === 'transaksi_harian' && db.trx.length) return fmt.date(db.trx[0].tanggal) + ' – ' + fmt.date(db.trx[db.trx.length - 1].tanggal);
        if (n === 'pbbkb_wapu' && ws) return fmt.month(ws.months[0]) + ' – ' + fmt.month(ws.months[ws.months.length - 1]);
        if (n === 'realisasi_bulanan' && db.real.length) { const m = S.uniq(db.real, 'bulan').sort(); return fmt.month(m[0]) + ' – ' + fmt.month(m[m.length - 1]); }
        if (/wp_pkb/.test(n)) return 'Jatuh tempo 2026';
        return '–';
      }
      const ins = tp && tp.res.filter(x => x.upliftNilai != null);
      const bestIns = ins && ins.sort((x, y) => y.upliftNilai - x.upliftNilai)[0];
      const auditCrit = db.audit.filter(x => x.sev === 'crit' || x.sev === 'serious');
      const capAudit = db.audit.find(x => x.id === 'B04');

      main.innerHTML = `
      <div class="page-head"><h1>Ringkasan Eksekutif</h1>
        <p>Data bersifat <b>sintetis untuk latihan</b> (Provinsi "XYZ", wilayah & perusahaan fiktif); angka tidak mewakili kondisi riil Kalimantan Selatan. Posisi data diperkirakan per <b>${fmt.date(db.refDate)}</b>.</p></div>
      <div class="kpis">
        ${BK.kpi('Objek PKB (data bersih)', fmt.int(a.n), `${fmt.int(a.lunas)} lunas · ${fmt.int(a.tunggak)} menunggak`)}
        ${BK.kpi('Tingkat kepatuhan PKB', fmt.pct(a.kepatuhan), 'Lunas ÷ (Lunas + Menunggak)')}
        ${BK.kpi('Piutang PKB + opsen + denda', fmt.rp(a.piutang), `${fmt.int(a.tunggak)} objek menunggak`)}
        ${rs ? BK.kpi(`Realisasi ${rs.last} (s.d. ${fmt.month(rs.lastMonth)})`, fmt.rp(rs.tot.real), `Capaian ${fmt.pct(rs.tot.cap)} · YoY ${BK.delta(rs.tot.yoy)}`) : ''}
        ${ws ? BK.kpi('PBBKB 12 bulan terakhir', fmt.rp(ws.t12), `YoY ${BK.delta(ws.yoy)} · ${ws.byWapu.length} WAPU`) : ''}
        ${ps ? BK.kpi('Potensi PAP + PAB belum terdaftar', fmt.rp(ps.pabGap + ps.papGap), `${ps.nPabGap} WP PAB · ${ps.nPapGap} WP PAP`) : ''}
        ${bestIns ? BK.kpi(`Uplift transaksi ${esc(bestIns.program)}`, fmt.signPct(bestIns.upliftNilai), 'nilai PKB per hari vs periode Normal') : ''}
        ${cl ? BK.kpi('Isu kualitas data (kotor)', fmt.int(cl.log.length), `${fmt.int(cl.rowsWithIssue)} baris terdampak (${fmt.pct(cl.rowsWithIssue / cl.nIn)})`) : ''}
      </div>
      <div class="grid">
        <section class="insight span-7">
          <h3>Temuan utama</h3>
          <ol>
            ${rs ? `<li><b>Penerimaan ${rs.last} melampaui target secara agregat</b> (${fmt.pct(rs.tot.cap)} dari target ${rs.monthsLast.length} bulan), tumbuh ${fmt.signPct(rs.tot.yoy)} dibanding periode yang sama ${rs.prev}. Namun ${rs.per.filter(x => x.cap < 1).map(x => esc(x.jenis)).join(', ') || 'tidak ada jenis pajak'} masih di bawah target, ${rs.per.filter(x => x.yoy < 0).length ? 'sementara ' + rs.per.filter(x => x.yoy < 0).map(x => esc(x.jenis)).join(', ') + ' turun dibanding tahun lalu.' : 'meski seluruh jenis pajak tetap tumbuh secara nominal dibanding tahun lalu.'}</li>` : ''}
            ${rs ? `<li><b>Struktur penerimaan sangat bergantung pada PBBKB</b> (${fmt.pct((rs.per.find(x => x.jenis === 'PBBKB') || {}).real / rs.tot.real)} dari realisasi ${rs.last}). ${ws ? `Basis PBBKB terkonsentrasi: 3 WAPU terbesar menyumbang ${fmt.pct(ws.top3)} (HHI ${fmt.int(ws.hhi)}), sehingga gangguan pada satu-dua pemungut berdampak sistemik.` : ''}</li>` : ''}
            <li><b>Kepatuhan PKB ${fmt.pct(a.kepatuhan)}</b>: ${fmt.int(a.tunggak)} objek menunggak dengan piutang ${fmt.rp(a.piutang)} (termasuk opsen ${fmt.rp(S.sum(db.pkb.filter(r => r.menunggak), r => r.opsen_pkb))} milik kabupaten/kota). ${fmt.pct(db.pkb.filter(r => r.lama_tunggak_tahun >= 3).length / Math.max(1, a.tunggak))} penunggak sudah ≥ 3 tahun — segmen yang kian sulit ditagih.</li>
            ${capAudit && capAudit.n ? `<li><b>Risiko kepatuhan regulasi:</b> ${fmt.int(capAudit.n)} ketetapan denda melebihi batas sanksi bunga 1%/bulan maksimum 24 bulan (PP 35/2023), dengan kelebihan ${fmt.rp(capAudit.nilai)}. Rumus denda pada data perlu dikoreksi sebelum dipakai untuk SKPD/STPD.</li>` : ''}
            ${bestIns ? `<li><b>Program keringanan efektif mendorong arus pembayaran:</b> ${tp.res.filter(x => x.upliftNilai != null).map(x => `${esc(x.program)} ${fmt.signPct(x.upliftNilai)} nilai/hari & tingkat pembayar-kembali-patuh ${fmt.pct(x.rate)} (Normal ${fmt.pct(tp.res.find(y => /normal/i.test(y.program)).rate)})`).join('; ')}.</li>` : ''}
            ${ps ? `<li><b>Ekstensifikasi PAP/PAB:</b> ${ps.nPabGap} perusahaan berpotensi PAB dan ${ps.nPapGap} berpotensi PAP belum terdaftar, dengan potensi tahunan ${fmt.rp(ps.pabGap + ps.papGap)}. Selain itu ${fmt.int(ps.plat)} kendaraan operasional berplat luar daerah merupakan peluang mutasi masuk (PKB/BBNKB).</li>` : ''}
            ${cl ? `<li><b>Kualitas data objek PKB:</b> sheet kotor memuat ${fmt.int(cl.removed.length)} duplikat, ${fmt.int((cl.ruleSummary.find(r => r.id === 'R06') || {}).n)} tanggal berformat campuran, ${fmt.int((cl.ruleSummary.find(r => r.id === 'R08') || {}).n + (cl.ruleSummary.find(r => r.id === 'R09') || {}).n)} NJKB bermasalah, dan ${fmt.int((cl.ruleSummary.find(r => r.id === 'R07') || {}).n)} tahun buat tidak valid. Pipeline pembersihan di dashboard ini memulihkan sebagian besar secara otomatis.</li>` : ''}
          </ol>
        </section>
        <section class="insight good span-5">
          <h3>Rekomendasi strategis</h3>
          <ol>
            <li><b>Penagihan berbasis segmen umur tunggakan</b>: pengingat digital untuk tunggakan 1 tahun, penagihan aktif/jemput bola untuk 2–3 tahun, dan verifikasi keberadaan objek untuk ≥ 4 tahun sebelum tindakan lanjutan (blokir/penghapusan).</li>
            <li><b>Koreksi parameter denda</b> pada sistem agar sesuai PP 35/2023 (1%/bulan, maks. 24 bulan) dan pastikan keterlambatan bayar ≤ 1 bulan tetap dikenai sanksi atau dicatat sebagai bagian program.</li>
            <li><b>Diversifikasi & pengawasan PBBKB</b>: rekonsiliasi bulanan per WAPU–sektor, pemantauan anomali volume, dan uji tarif khusus kendaraan umum.</li>
            <li><b>Pendataan aktif PAP/PAB</b> pada sektor tambang, perkebunan & industri pengolahan; padankan dengan data izin dan kendaraan plat luar.</li>
            <li><b>Desain insentif berbasis bukti</b>: bandingkan uplift penerimaan dengan biaya fiskal (diskon & penghapusan denda) serta efek "menunggu program" pada periode Normal.</li>
            <li><b>Tata kelola data</b>: validasi di titik input (format nopol, tanggal ISO, kamus wilayah), kunci unik objek, dan audit rutin aturan bisnis.</li>
          </ol>
        </section>
        ${BK.card('inv', 'Inventaris sheet', 'Struktur buku kerja yang dianalisis', '<div id="tblInv"></div>', 12)}
        ${rs ? BK.card('rcap', `Capaian realisasi per jenis pajak — ${rs.last}`, `Realisasi ÷ target, ${rs.monthsLast.length} bulan pertama; garis = 100%`, BK.chartBox('cRcap'), 6) : ''}
        ${BK.card('mapk', 'Peta kepatuhan PKB per wilayah', 'Peta skematik — wilayah fiktif, posisi ilustratif', '<div class="map-svg" id="mapRing"></div><div id="mapRingLeg"></div>', 6)}
      </div>`;

      BK.table('tblInv', inv, [
        { key: 'sheet', label: 'Sheet', fmt: v => `<span class="sheet-tag">${esc(v)}</span>` },
        { key: 'baris', label: 'Baris', num: true, fmt: v => fmt.int(v) },
        { key: 'kolom', label: 'Kolom', num: true },
        { key: 'periode', label: 'Cakupan' },
        { key: 'ket', label: 'Keterangan (README)', wrap: true }
      ], { search: false, pageSize: 20 });

      if (rs) {
        const th = BK.theme(); const per = [...rs.per].sort((x, y) => y.cap - x.cap);
        BK.chart('cRcap', {
          type: 'bar',
          data: { labels: per.map(x => x.jenis), datasets: [{ label: 'Capaian', data: per.map(x => x.cap), backgroundColor: per.map(x => x.cap >= 1 ? th.series[0] : th.series[1]) }] },
          options: { indexAxis: 'y', plugins: { legend: { display: false }, annotation: { annotations: { t: { type: 'line', xMin: 1, xMax: 1, borderColor: th.text2, borderDash: [4, 4], borderWidth: 1.5, label: { display: true, content: 'Target', position: 'start', backgroundColor: 'transparent', color: th.text2, font: { size: 11 } } } } } }, scales: { x: { min: Math.min(0.8, ...per.map(x => x.cap)) - 0.05 } } }
        }, { x: 'pct', onClick: e => { BK.state.rj = per[e.index].jenis; location.hash = '#realisasi'; }, hint: 'Klik jenis pajak untuk membuka detail realisasi' });
      }
      const byW = new Map(); S.groupBy(db.pkb, 'kab_kota').forEach((rs2, k) => byW.set(k, M.pkbAgg(rs2).kepatuhan));
      const mm = BK.hexMap('mapRing', byW, { fmtFn: v => fmt.pct(v), title: 'Kepatuhan', onClick: k => { BK.state.f.wil = k; location.hash = '#pkb'; } });
      document.getElementById('mapRingLeg').innerHTML = BK.rampLegend(mm.mn, mm.mx, v => fmt.pct(v)) + '<p class="note">Klik wilayah untuk membuka analisis objek PKB wilayah tersebut.</p>';
    }
  };

  /* ================= HALAMAN 2 — KUALITAS DATA ================= */
  BK.pages.kualitas = {
    num: 2, title: 'Kualitas & Pembersihan Data', group: 'Data PKB',
    render(main) {
      const db = BK.db, cl = db.clean;
      if (!cl) { main.innerHTML = '<div class="insight warn"><h3>Sheet wp_pkb_kotor tidak ditemukan</h3><p>Halaman ini membutuhkan sheet data kotor.</p></div>'; return; }
      const rsum = cl.ruleSummary;
      const dims = ['Kelengkapan', 'Validitas', 'Konsistensi', 'Akurasi', 'Keunikan'];
      const dimScore = dims.map(d => { const rows = new Set(cl.log.filter(l => (rsum.find(r => r.id === l.rule) || {}).dim === d).map(l => l.id)); return { d, n: rows.size, score: 1 - rows.size / cl.nIn }; });
      const overall = 1 - cl.rowsWithIssue / cl.nIn;
      const acc = cl.accuracy;
      const fixedable = rsum.filter(r => /Perbaiki|Pulihkan|Hapus/.test(r.action)).reduce((s, r) => s + r.n, 0);

      main.innerHTML = `
      <div class="page-head"><h1>Kualitas & Pembersihan Data PKB</h1>
        <p><span class="sheet-tag">wp_pkb_kotor</span><span class="sheet-tag">wp_pkb_bersih</span><span class="sheet-tag">kamus_wilayah</span> Profiling otomatis atas data objek PKB "kotor", pipeline pembersihan ${BK.DQ_RULES.length} aturan yang dijalankan langsung di peramban, validasi terhadap kunci jawaban, serta audit aturan bisnis & regulasi pada data bersih.</p></div>
      <div class="kpis">
        ${BK.kpi('Baris data kotor', fmt.int(cl.nIn), `${fmt.int(cl.out.length)} baris setelah deduplikasi`)}
        ${BK.kpi('Total temuan isu', fmt.int(cl.log.length), `${fmt.int(fixedable)} dapat diperbaiki otomatis`)}
        ${BK.kpi('Baris bebas isu', fmt.pct(overall), `${fmt.int(cl.nIn - cl.rowsWithIssue)} dari ${fmt.int(cl.nIn)} baris`)}
        ${BK.kpi('Duplikat dihapus', fmt.int(cl.removed.length), 'ID bersufiks "D" / NIK+nopol kembar')}
        ${BK.kpi('Variasi nama wilayah', `${cl.rawUnique.kab_kota} → ${cl.cleanUnique.kab_kota}`, 'nilai unik sebelum → sesudah')}
        ${acc ? BK.kpi('Akurasi rata-rata vs kunci', fmt.pct(S.mean(acc, x => x.after)), `naik dari ${fmt.pct(S.mean(acc, x => x.before))} · ${fmt.int(acc.common)} ID sepadan`) : ''}
      </div>
      <div class="grid">
        ${BK.card('dqdim', 'Skor kualitas per dimensi', 'Persentase baris tanpa isu pada dimensi tersebut', BK.chartBox('cDim', 'short'), 5)}
        ${BK.card('dqrule', 'Jumlah temuan per aturan', 'Jumlah sel/baris yang terkena aturan', BK.chartBox('cRule', 'short'), 7)}
        ${BK.card('rules', 'Katalog aturan pembersihan & hasilnya', 'Contoh diambil dari temuan pertama setiap aturan', '<div id="tblRules"></div>', 12, `<button class="btn" id="dlClean">Unduh data hasil bersih (CSV)</button><button class="btn" id="dlLog">Unduh log isu (CSV)</button>`)}
        ${acc ? BK.card('acc', 'Validasi hasil pembersihan terhadap kunci jawaban', `Dibandingkan pada ${fmt.int(acc.common)} id_objek yang ada di kedua sheet`, BK.chartBox('cAcc', 'tall'), 7) : ''}
        <section class="insight span-${acc ? 5 : 12}">
          <h3>Analisis kualitas data</h3>
          <p>Sheet kotor berisi <b>${fmt.int(cl.nIn)} baris</b>, ${fmt.pct(cl.rowsWithIssue / cl.nIn)} di antaranya memiliki minimal satu isu. Masalah terbanyak bersifat <b>format</b> — nomor polisi (${fmt.int((rsum.find(r => r.id === 'R02') || {}).n)}) dan tanggal jatuh tempo (${fmt.int((rsum.find(r => r.id === 'R06') || {}).n)}) — yang tidak mengubah makna tetapi menggagalkan pencocokan (join) dan agregasi per bulan bila tidak dibakukan.</p>
          <p>Isu yang <b>berdampak langsung pada nilai pajak</b> adalah NJKB: ${fmt.int((rsum.find(r => r.id === 'R08') || {}).n)} NJKB bernilai nol dapat dipulihkan secara deterministik dari pokok PKB (pokok ÷ bobot ÷ tarif), dan ${fmt.int((rsum.find(r => r.id === 'R09') || {}).n)} NJKB pencilan ±1.000× median merek—indikasi salah satuan—dikoreksi. Sebaliknya, ${fmt.int((rsum.find(r => r.id === 'R07') || {}).n)} tahun buat "199" <b>tidak dapat dipulihkan</b> dari data lain dan harus diverifikasi ke dokumen kendaraan.</p>
          ${acc ? `<p>Validasi pada ID yang sama menunjukkan akurasi kolom naik dari rata-rata ${fmt.pct(S.mean(acc, x => x.before))} menjadi ${fmt.pct(S.mean(acc, x => x.after))}. Selisih yang tersisa terutama pada <i>${acc.filter(x => x.after < 0.999).map(x => x.col).join(', ') || '—'}</i>. Catatan: kedua sheet bukan sampel identik — hanya ${fmt.int(acc.common)} ID yang beririsan — sehingga distribusi agregat keduanya wajar sedikit berbeda.</p>` : ''}
        </section>
        ${BK.card('before', 'Sebelum vs sesudah: kategori wilayah', 'Nilai unik kolom kab_kota pada data kotor (varian → kanonik)', '<div id="tblVar"></div>', 6)}
        ${BK.card('fmtd', 'Format tanggal jatuh tempo pada data kotor', 'Hasil deteksi pola oleh parser', BK.chartBox('cFmt', 'short'), 6)}
        ${BK.card('audit', 'Audit aturan bisnis & regulasi (data bersih)', 'Uji konsistensi rumus dan kepatuhan terhadap ketentuan', '<div id="tblAudit"></div>', 12)}
        <section class="insight crit span-12">
          <h3>Catatan audit untuk pengambil keputusan</h3>
          ${auditNarr(db)}
        </section>
      </div>`;

      const th = BK.theme();
      BK.chart('cDim', { type: 'bar', data: { labels: dimScore.map(x => x.d), datasets: [{ label: 'Baris tanpa isu', data: dimScore.map(x => x.score), backgroundColor: th.series[0] }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { min: Math.max(0, Math.min(...dimScore.map(x => x.score)) - 0.05), max: 1 } } } }, { x: 'pct1' });
      const rr = rsum.filter(r => r.n > 0).sort((a, b) => b.n - a.n);
      BK.chart('cRule', { type: 'bar', data: { labels: rr.map(r => r.id + ' ' + r.col), datasets: [{ label: 'Temuan', data: rr.map(r => r.n), backgroundColor: th.series[0] }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, { x: 'int' });

      const sevOf = r => r.id === 'R07' ? BK.badge('Tidak terpulihkan', 'crit') : /Tandai/.test(r.action) ? BK.badge('Perlu tinjauan', 'warn') : BK.badge('Otomatis', 'good');
      BK.table('tblRules', rsum, [
        { key: 'id', label: 'Kode' }, { key: 'dim', label: 'Dimensi' }, { key: 'col', label: 'Kolom', fmt: v => `<span class="mono">${esc(v)}</span>` },
        { key: 'rule', label: 'Aturan / deteksi', wrap: true }, { key: 'n', label: 'Temuan', num: true, fmt: v => fmt.int(v) },
        { key: 'pct', label: '% baris', num: true, sort: r => r.rows, fmt: (v, r) => fmt.pct(r.rows / cl.nIn, 2), csv: r => (r.rows / cl.nIn).toFixed(4) },
        { key: 'action', label: 'Tindakan', wrap: true }, { key: 'status', label: 'Status', fmt: (v, r) => sevOf(r), csv: r => r.action },
        { key: 'ex', label: 'Contoh (sebelum → sesudah)', fmt: v => `<span class="mono">${esc(v)}</span>` }
      ], { search: false, pageSize: 20, filename: 'katalog_aturan_dq.csv' });

      document.getElementById('dlClean').onclick = () => BK.downloadCSV('wp_pkb_hasil_pembersihan.csv', cl.out, Object.keys(cl.out[0]).filter(k => !k.startsWith('_')));
      document.getElementById('dlLog').onclick = () => BK.downloadCSV('log_isu_kualitas_data.csv', cl.log, ['rule', 'id', 'col', 'before', 'after']);

      if (acc) {
        BK.chart('cAcc', {
          type: 'bar', data: { labels: acc.map(x => x.col), datasets: [{ label: 'Sebelum dibersihkan', data: acc.map(x => x.before), backgroundColor: th.series[1] }, { label: 'Sesudah dibersihkan', data: acc.map(x => x.after), backgroundColor: th.series[0] }] },
          options: { indexAxis: 'y', plugins: { legend: { position: 'top', align: 'start' } }, scales: { x: { min: Math.max(0, Math.min(...acc.map(x => x.before)) - 0.02), max: 1 } } }
        }, { x: 'pct1' });
      }
      // varian wilayah
      const dirty = db.raw.sheets.wp_pkb_kotor || [];
      const vc = S.countBy(dirty, 'kab_kota');
      const varRows = [...vc].map(([raw, n]) => { const can = cl.log.find(l => l.rule === 'R04' && l.before === String(raw)); return { raw, n, can: can ? can.after : raw, fix: !!can }; }).sort((a, b) => a.can.localeCompare(b.can) || b.n - a.n);
      BK.table('tblVar', varRows, [
        { key: 'raw', label: 'Nilai mentah', fmt: v => `<span class="mono">"${esc(v)}"</span>` }, { key: 'n', label: 'Baris', num: true, fmt: v => fmt.int(v) },
        { key: 'can', label: 'Nilai kanonik' }, { key: 'fix', label: 'Status', fmt: v => v ? BK.badge('Dibakukan', 'warn') : BK.badge('Sudah baku', 'good') }
      ], { pageSize: 12, search: true });
      const fm = S.countBy(dirty, r => BK.parseDateAny(r.tgl_jatuh_tempo).fmt);
      const fmArr = [...fm].sort((a, b) => b[1] - a[1]);
      BK.chart('cFmt', { type: 'bar', data: { labels: fmArr.map(x => `${x[0]} (${fmt.int(x[1])})`), datasets: [{ label: 'Baris', data: fmArr.map(x => x[1]), backgroundColor: fmArr.map(x => x[0] === 'YYYY-MM-DD' ? th.series[0] : th.series[1]) }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, { x: 'int' });

      const sevBadge = { crit: ['Pelanggaran', 'crit'], serious: ['Risiko tinggi', 'serious'], warn: ['Perlu tinjauan', 'warn'], good: ['Sesuai', 'good'], neutral: ['Informasi', 'neutral'] };
      BK.table('tblAudit', db.audit, [
        { key: 'id', label: 'Kode' }, { key: 'kategori', label: 'Kategori' }, { key: 'uraian', label: 'Uji', wrap: true },
        { key: 'n', label: 'Objek', num: true, fmt: v => fmt.int(v) }, { key: 'nilai', label: 'Nilai terkait', num: true, fmt: v => v == null ? '–' : fmt.rp(v) },
        { key: 'sev', label: 'Hasil', fmt: v => BK.badge(...sevBadge[v]), csv: r => sevBadge[r.sev][0] }, { key: 'rujukan', label: 'Rujukan', wrap: true }
      ], { search: false, pageSize: 20, filename: 'audit_aturan_bisnis.csv' });
    }
  };
  function auditNarr(db) {
    const g = id => db.audit.find(x => x.id === id) || { n: 0, nilai: 0 };
    const b4 = g('B04'), b5 = g('B05'), b6 = g('B06'), b7 = g('B07'), b11 = g('B11'), b9 = g('B09');
    const ratio = S.groupBy(db.pkb.filter(r => r.menunggak && r.pokok_setelah_insentif > 0), 'lama_tunggak_tahun');
    const rtxt = [...ratio].sort((a, b) => a[0] - b[0]).map(([k, rs]) => `${k} th → ${fmt.pct(S.median(rs.map(r => r.denda / r.pokok_setelah_insentif)), 0)}`).join(', ');
    return `<ul>
      <li>Rumus pokok, insentif 25% dan opsen 66% <b>konsisten</b> di seluruh baris (B01–B03), sehingga data bersih layak dipakai untuk simulasi penerimaan.</li>
      <li><b>Denda (B04):</b> rasio denda ÷ pokok per lama tunggakan adalah ${rtxt}. Pola ini setara 1% × 12 × (2n − 1) bulan, sehingga tunggakan ≥ 2 tahun melampaui plafon 24 bulan. ${fmt.int(b4.n)} objek terdampak dengan kelebihan ${fmt.rp(b4.nilai)} — bila ditagihkan apa adanya berpotensi menimbulkan keberatan wajib pajak.</li>
      <li><b>Keterlambatan tanpa sanksi (B05):</b> ${fmt.int(b5.n)} objek lunas melewati jatuh tempo (maks. ±20 hari) tanpa denda. Perlu dipastikan apakah ada kebijakan masa tenggang; jika tidak, ini kebocoran sanksi administratif.</li>
      <li><b>Tarif & insentif (B06–B07):</b> ${fmt.int(b6.n)} objek non-Dinas memakai tarif 0,5% (selisih pokok ${fmt.rp(b6.nilai)}), dan diskon 25% ikut dinikmati ${fmt.int(b7.n)} kendaraan Badan/Dinas senilai ${fmt.rp(b7.nilai)} — padahal diskon Kalsel 2025 ditujukan bagi kepemilikan pribadi.</li>
      <li><b>Data objek (B09, B11):</b> ${fmt.int(b11.n)} objek berstatus hilang/rusak/lelang/hibah/ditarik leasing masih menunggak (${fmt.rp(b11.nilai)}) — kandidat pemutakhiran status atau penghapusan piutang; ${fmt.int(b9.n)} tanggal bayar tercatat sesudah tanggal posisi data.</li>
    </ul>`;
  }

  /* ================= HALAMAN 3 — OBJEK & KEPATUHAN PKB ================= */
  BK.state.mapMetric = BK.state.mapMetric || 'kepatuhan';
  BK.pages.pkb = {
    num: 3, title: 'Objek & Kepatuhan PKB', group: 'Data PKB',
    render(main) {
      const db = BK.db, rows = BK.pkbFiltered(), a = M.pkbAgg(rows), f = BK.state.f, th = BK.theme();
      const all = M.pkbAgg(db.pkb);
      const metrics = {
        kepatuhan: { label: 'Tingkat kepatuhan', f: v => fmt.pct(v), get: g => g.kepatuhan },
        objek: { label: 'Jumlah objek', f: v => fmt.int(v), get: g => g.n },
        piutang: { label: 'Piutang tunggakan', f: v => fmt.rp(v, 1), get: g => g.piutang },
        terutang: { label: 'PKB terutang', f: v => fmt.rp(v, 1), get: g => g.terutang },
        digital: { label: 'Pangsa kanal digital', f: v => fmt.pct(v), get: g => g.digital },
        njkb: { label: 'Rata-rata NJKB', f: v => fmt.rp(v, 1), get: g => g.njkb }
      };
      const mk = metrics[BK.state.mapMetric];
      // agregat per wilayah — mengikuti filter jenis & pemilik, tetapi semua wilayah ditampilkan di peta
      const rowsNoWil = db.pkb.filter(r => (!f.jenis || r.jenis_kendaraan === f.jenis) && (!f.pemilik || r.jenis_pemilik === f.pemilik));
      const byWil = [...S.groupBy(rowsNoWil, 'kab_kota')].map(([k, rs]) => Object.assign({ wil: k, uppd: (db.kamus.wilToUppd.get(k) || []).join(', ') }, M.pkbAgg(rs))).sort((x, y) => y.n - x.n);
      const mapData = new Map(byWil.map(x => [x.wil, mk.get(x)]));
      const best = [...byWil].sort((x, y) => y.kepatuhan - x.kepatuhan), worst = best[best.length - 1];
      const jenisList = S.uniq(rows, 'jenis_kendaraan');
      const statusOrder = ['Lunas', 'Menunggak', 'Belum Jatuh Tempo'];

      main.innerHTML = `
      <div class="page-head"><h1>Objek & Kepatuhan PKB</h1>
        <p><span class="sheet-tag">wp_pkb_bersih</span> Profil ${fmt.int(db.pkb.length)} objek kendaraan: sebaran wilayah, komposisi kendaraan & pemilik, nilai jual, status pembayaran, dan kontribusi opsen ke kabupaten/kota. Gunakan filter atau klik peta untuk menelusuri.</p></div>
      ${BK.pkbFilterBar(() => BK.rerender())}
      <div class="kpis">
        ${BK.kpi('Objek', fmt.int(a.n), f.wil || f.jenis || f.pemilik ? `${fmt.pct(a.n / all.n)} dari total` : 'seluruh data')}
        ${BK.kpi('Kepatuhan', fmt.pct(a.kepatuhan), `${fmt.pp(a.kepatuhan - all.kepatuhan)} vs rata-rata`)}
        ${BK.kpi('Pokok PKB (sebelum insentif)', fmt.rp(a.pokok), `Terutang ${fmt.rp(a.terutang)}`)}
        ${BK.kpi('Opsen PKB (hak kab/kota)', fmt.rp(a.opsen), '66% × PKB terutang')}
        ${BK.kpi('Biaya fiskal diskon 25%', fmt.rp(a.insentif), 'pokok − pokok setelah insentif')}
        ${BK.kpi('Rata-rata umur kendaraan', fmt.dec(a.umur, 1) + ' th', `NJKB rata-rata ${fmt.rp(a.njkb)}`)}
      </div>
      <div class="grid">
        <section class="card span-12">
          <div class="card-head"><div><h3>Peta tematik wilayah</h3><div class="sub">Peta skematik heksagon — 13 wilayah fiktif pada kamus_wilayah; posisi ilustratif, bukan batas administrasi.</div></div>
          <div class="card-tools"><select id="mapMetric" class="btn">${Object.entries(metrics).map(([k, m]) => `<option value="${k}" ${k === BK.state.mapMetric ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div></div>
          <div class="map-wrap"><div class="map-svg" id="mapPkb"></div>
            <div class="map-side"><div id="mapLeg"></div>
              <div id="mapDetail" style="margin-top:12px"></div></div></div>
        </section>
        ${BK.card('wtab', 'Rekap per wilayah & UPPD', 'Klik judul kolom untuk mengurutkan', '<div id="tblWil"></div>', 12)}
        ${BK.card('jk', 'Status pembayaran per jenis kendaraan', 'Proporsi objek (100%)', BK.chartBox('cJk'), 6)}
        ${BK.card('own', 'Kepatuhan per jenis pemilik', 'Pribadi, Badan, Dinas', BK.chartBox('cOwn'), 6)}
        ${BK.card('umur', 'Sebaran umur kendaraan', 'Jumlah objek per kelompok umur & kepatuhannya', BK.chartBox('cUmur'), 7)}
        ${BK.card('stobj', 'Status objek', 'Objek non-aktif yang masih tercatat dalam basis data', BK.chartBox('cStObj'), 5)}
        ${BK.card('merek', 'Merek/tipe terbanyak & kontribusi pokok', '15 merek/tipe teratas berdasarkan pokok PKB', BK.chartBox('cMerek', 'tall'), 7)}
        ${BK.card('njkb', 'Distribusi NJKB', 'Jumlah objek per kelas nilai jual kendaraan', BK.chartBox('cNjkb', 'tall'), 5)}
        <section class="insight span-12"><h3>Analisis deskriptif</h3>${pkbNarr(rows, a, all, byWil, best, worst)}</section>
      </div>`;

      document.getElementById('mapMetric').onchange = e => { BK.state.mapMetric = e.target.value; BK.rerender(); };
      const mm = BK.hexMap('mapPkb', mapData, { fmtFn: mk.f, title: mk.label, selected: f.wil, onClick: k => { BK.state.f.wil = BK.state.f.wil === k ? '' : k; BK.rerender(); }, extraTip: k => { const g = byWil.find(x => x.wil === k); return g ? `${fmt.int(g.n)} objek · kepatuhan ${fmt.pct(g.kepatuhan)}` : ''; } });
      document.getElementById('mapLeg').innerHTML = `<div class="note">${mk.label}</div>` + BK.rampLegend(mm.mn, mm.mx, mk.f);
      const sel = byWil.find(x => x.wil === f.wil);
      document.getElementById('mapDetail').innerHTML = sel ? `<h4 style="margin-bottom:6px">${esc(sel.wil)} <span class="note">(${esc(sel.uppd)})</span></h4><dl class="kv">
        <dt>Objek</dt><dd>${fmt.int(sel.n)}</dd><dt>Kepatuhan</dt><dd>${fmt.pct(sel.kepatuhan)}</dd><dt>Menunggak</dt><dd>${fmt.int(sel.tunggak)}</dd>
        <dt>Piutang</dt><dd>${fmt.rp(sel.piutang)}</dd><dt>Opsen ke kab/kota</dt><dd>${fmt.rp(sel.opsen)}</dd><dt>Kanal digital</dt><dd>${fmt.pct(sel.digital)}</dd></dl>
        <p class="note">Klik wilayah lagi untuk melepas filter.</p>` : `<p class="note">Klik heksagon untuk memfilter seluruh halaman pada wilayah tersebut. Wilayah dengan kepatuhan tertinggi: <b>${esc(best[0].wil)}</b> (${fmt.pct(best[0].kepatuhan)}); terendah: <b>${esc(worst.wil)}</b> (${fmt.pct(worst.kepatuhan)}).</p>`;

      BK.table('tblWil', byWil, [
        { key: 'wil', label: 'Wilayah' }, { key: 'uppd', label: 'UPPD' },
        { key: 'n', label: 'Objek', num: true, fmt: v => fmt.int(v) },
        { key: 'lunas', label: 'Lunas', num: true, fmt: v => fmt.int(v) }, { key: 'tunggak', label: 'Menunggak', num: true, fmt: v => fmt.int(v) },
        { key: 'kepatuhan', label: 'Kepatuhan', num: true, fmt: v => `<span class="inbar" style="width:${Math.round(v * 60)}px"></span>${fmt.pct(v)}` },
        { key: 'terutang', label: 'PKB terutang', num: true, fmt: v => fmt.rp(v) }, { key: 'opsen', label: 'Opsen', num: true, fmt: v => fmt.rp(v) },
        { key: 'piutang', label: 'Piutang', num: true, fmt: v => fmt.rp(v) }, { key: 'digital', label: '% digital', num: true, fmt: v => fmt.pct(v) }
      ], { sortKey: 2, pageSize: 20, filename: 'rekap_pkb_wilayah.csv', search: false, footer: { wil: 'Total', n: fmt.int(S.sum(byWil, x => x.n)), lunas: fmt.int(S.sum(byWil, x => x.lunas)), tunggak: fmt.int(S.sum(byWil, x => x.tunggak)), kepatuhan: fmt.pct(M.pkbAgg(rowsNoWil).kepatuhan), terutang: fmt.rp(S.sum(byWil, x => x.terutang)), opsen: fmt.rp(S.sum(byWil, x => x.opsen)), piutang: fmt.rp(S.sum(byWil, x => x.piutang)) } });

      const stColor = { 'Lunas': th.good, 'Menunggak': th.crit, 'Belum Jatuh Tempo': th.neutral };
      BK.chart('cJk', {
        type: 'bar', data: { labels: jenisList, datasets: statusOrder.map(s => ({ label: s, data: jenisList.map(j => { const rr = rows.filter(r => r.jenis_kendaraan === j); return rr.filter(r => r.status_bayar === s).length / rr.length; }), backgroundColor: stColor[s] })) },
        options: { indexAxis: 'y', scales: { x: { stacked: true, max: 1 }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } }
      }, { x: 'pct', onClick: e => { const j = jenisList[e.index]; BK.state.f.jenis = BK.state.f.jenis === j ? '' : j; BK.rerender(); }, hint: 'Klik jenis kendaraan untuk memfilter halaman' });
      const owners = S.uniq(rows, 'jenis_pemilik');
      BK.chart('cOwn', {
        type: 'bar', data: { labels: owners.map(o => `${o} (${fmt.int(rows.filter(r => r.jenis_pemilik === o).length)})`), datasets: statusOrder.map(s => ({ label: s, data: owners.map(o => { const rr = rows.filter(r => r.jenis_pemilik === o); return rr.filter(r => r.status_bayar === s).length / rr.length; }), backgroundColor: stColor[s] })) },
        options: { indexAxis: 'y', scales: { x: { stacked: true, max: 1 }, y: { stacked: true } }, plugins: { legend: { position: 'top', align: 'start' } } }
      }, { x: 'pct', onClick: e => { const o = owners[e.index]; BK.state.f.pemilik = BK.state.f.pemilik === o ? '' : o; BK.rerender(); }, hint: 'Klik jenis pemilik untuk memfilter halaman' });
      const bins = [[0, 2], [3, 5], [6, 8], [9, 11], [12, 15], [16, 20], [21, 99]];
      const bl = bins.map(b => b[1] === 99 ? `> ${b[0] - 1} th` : `${b[0]}–${b[1]} th`);
      const bRows = bins.map(b => rows.filter(r => r.umur != null && r.umur >= b[0] && r.umur <= b[1]));
      BK.chart('cUmur', {
        type: 'bar', data: { labels: bl, datasets: [{ label: 'Jumlah objek', data: bRows.map(x => x.length), backgroundColor: th.series[0] }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => ` Kepatuhan: ${fmt.pct(M.pkbAgg(bRows[c.dataIndex]).kepatuhan)}` } } } }
      }, { y: 'int' });
      const so = [...S.countBy(rows.filter(r => r.status_objek !== 'Aktif'), 'status_objek')].sort((x, y) => y[1] - x[1]);
      BK.chart('cStObj', {
        type: 'bar', data: { labels: so.map(x => x[0]), datasets: [{ label: 'Objek', data: so.map(x => x[1]), backgroundColor: th.series[1] }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => { const rr = rows.filter(r => r.status_objek === so[c.dataIndex][0]); return ` Menunggak: ${fmt.int(rr.filter(r => r.menunggak).length)} · piutang ${fmt.rp(S.sum(rr, r => r.piutang))}`; } } } } }
      }, { x: 'int' });
      const mer = [...S.groupBy(rows, 'merek_tipe')].map(([k, rs]) => ({ k, n: rs.length, pokok: S.sum(rs, r => r.pokok_pkb) })).sort((x, y) => y.pokok - x.pokok).slice(0, 15);
      BK.chart('cMerek', {
        type: 'bar', data: { labels: mer.map(x => x.k), datasets: [{ label: 'Pokok PKB', data: mer.map(x => x.pokok), backgroundColor: th.series[0] }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => ` ${fmt.int(mer[c.dataIndex].n)} objek` } } } }
      }, { x: 'rp' });
      const nb = [[0, 5e6], [5e6, 10e6], [10e6, 20e6], [20e6, 50e6], [50e6, 100e6], [100e6, 200e6], [200e6, 400e6], [400e6, 1e13]];
      const nl = ['< 5 jt', '5–10 jt', '10–20 jt', '20–50 jt', '50–100 jt', '100–200 jt', '200–400 jt', '> 400 jt'];
      BK.chart('cNjkb', {
        type: 'bar', data: { labels: nl, datasets: [{ label: 'Objek', data: nb.map(b => rows.filter(r => r.njkb >= b[0] && r.njkb < b[1]).length), backgroundColor: th.series[0] }] },
        options: { plugins: { legend: { display: false } } }
      }, { y: 'int' });
    }
  };
  function pkbNarr(rows, a, all, byWil, best, worst) {
    const motor = rows.filter(r => r.jenis_kendaraan === 'Sepeda Motor');
    const mobil = rows.filter(r => r.jenis_kendaraan !== 'Sepeda Motor');
    const pm = S.sum(motor, r => r.pokok_pkb) / Math.max(1, a.pokok);
    const conc = byWil.length ? byWil[0] : null;
    const old = rows.filter(r => r.umur > 10), young = rows.filter(r => r.umur != null && r.umur <= 5);
    const nonAktif = rows.filter(r => r.status_objek !== 'Aktif');
    const spread = best.length > 1 ? best[0].kepatuhan - worst.kepatuhan : 0;
    return `<p><b>Komposisi.</b> Sepeda motor mendominasi jumlah objek (${fmt.pct(motor.length / Math.max(1, rows.length))}) tetapi hanya menyumbang ${fmt.pct(pm)} pokok PKB; sebaliknya mobil, truk dan bus (${fmt.pct(mobil.length / Math.max(1, rows.length))} objek) menghasilkan ${fmt.pct(1 - pm)} pokok. Implikasinya, <b>strategi penagihan berbasis nilai</b> perlu memprioritaskan roda empat ke atas, sedangkan strategi berbasis jumlah (edukasi, kanal digital) relevan untuk roda dua.</p>
      ${conc ? `<p><b>Sebaran wilayah.</b> ${esc(conc.wil)} adalah basis terbesar (${fmt.pct(conc.n / Math.max(1, S.sum(byWil, x => x.n)))} objek, dilayani ${esc(conc.uppd)}). Rentang kepatuhan antarwilayah ${fmt.pp(spread)}: tertinggi ${esc(best[0].wil)} (${fmt.pct(best[0].kepatuhan)}) dan terendah ${esc(worst.wil)} (${fmt.pct(worst.kepatuhan)}). Rentang yang ${spread < 0.05 ? 'sempit menandakan masalah kepatuhan bersifat struktural (perilaku umum WP), bukan semata kinerja UPPD tertentu' : 'cukup lebar menandakan ada perbedaan kinerja layanan/penagihan antar-UPPD yang layak dibandingkan (benchmarking)'}.</p>` : ''}
      <p><b>Umur & nilai.</b> Kendaraan berumur > 10 tahun berjumlah ${fmt.int(old.length)} dengan kepatuhan ${fmt.pct(M.pkbAgg(old).kepatuhan)}, dibanding ${fmt.pct(M.pkbAgg(young).kepatuhan)} pada kendaraan ≤ 5 tahun. ${M.pkbAgg(old).kepatuhan < M.pkbAgg(young).kepatuhan ? 'Kendaraan tua cenderung lebih sering ditinggalkan pemiliknya (dijual tanpa balik nama, rusak, atau tidak dipakai) sehingga kepatuhan lebih rendah — kandidat verifikasi lapangan.' : 'Tidak terlihat penurunan kepatuhan pada kendaraan tua; faktor lain (lokasi, kepemilikan) lebih menentukan.'}</p>
      <p><b>Kualitas basis objek.</b> ${fmt.int(nonAktif.length)} objek berstatus non-aktif (hilang, rusak berat, ditarik leasing, lelang, hibah) masih berada di basis data; ${fmt.int(nonAktif.filter(r => r.menunggak).length)} di antaranya tercatat menunggak. Objek seperti ini menurunkan angka kepatuhan secara semu dan membebani target — pemutakhiran status objek akan memperbaiki akurasi indikator kinerja.</p>
      <p><b>Kontribusi ke kabupaten/kota.</b> Opsen PKB yang melekat pada objek terpilih mencapai ${fmt.rp(a.opsen)}. Karena opsen dipungut bersamaan dengan PKB (split payment), setiap rupiah tunggakan PKB juga berarti tertundanya pendapatan kabupaten/kota — argumen kuat untuk penagihan bersama provinsi–kabupaten/kota.</p>`;
  }
})();
