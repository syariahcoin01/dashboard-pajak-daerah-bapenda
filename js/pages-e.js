/* =========================================================
   pages-e.js — Animasi data per modul (dipasang setelah halaman
   dirender). Setiap animasi: putar/jeda, geser waktu, kecepatan.
   ========================================================= */
'use strict';
(function () {
  const { fmt, stats: S, esc, M } = BK;
  BK.ANIM = {};
  const mEnd = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10);
  const progEvents = (labelsMonths) => {
    const db = BK.db, ev = [];
    if (!db.trx.length) return ev;
    S.uniq(db.trx, 'program').filter(p => !/normal/i.test(p)).forEach(p => {
      const rs = db.trx.filter(r => r.program === p); const m0 = rs[0].tanggal.slice(0, 7);
      const i = labelsMonths.indexOf(m0); if (i >= 0) ev.push({ i, label: p + ' dimulai', short: p });
    });
    return ev;
  };
  const progOfMonth = m => { const db = BK.db; const rs = db.trx.filter(r => r.bulan === m && !/normal/i.test(r.program)); return rs.length ? rs[0].program : null; };
  const lineCfg = (labels, datasets, extra = {}) => ({ type: 'line', data: { labels, datasets }, options: Object.assign({ animation: { duration: 300 }, plugins: { legend: { position: 'top', align: 'start' } } }, extra) });

  /* ============ 1. RINGKASAN — perjalanan penerimaan ============ */
  BK.ANIM.ringkasan = (main) => {
    const db = BK.db, R = db.real; if (!R.length) return;
    const months = S.uniq(R, 'bulan').sort(), jenis = S.uniq(R, 'jenis'), th = BK.theme();
    const col = j => th.series[jenis.indexOf(j) % 8];
    const get = (j, m) => R.find(r => r.jenis === j && r.bulan === m) || { real: 0, target: 0 };
    const tot = months.map(m => ({ real: S.sum(R.filter(r => r.bulan === m), r => r.real), target: S.sum(R.filter(r => r.bulan === m), r => r.target) }));
    const ev = [{ i: months.findIndex(m => m.endsWith('-01') && m > months[0]), label: 'Tahun anggaran baru', short: 'Jan ' + (months.find(m => m.endsWith('-01') && m > months[0]) || '').slice(2, 4) }].filter(e => e.i > 0).concat(progEvents(months));
    const card = BK.animCard({
      id: 'ring',
      intro: 'Animasi ini memutar perjalanan penerimaan pajak daerah dari bulan ke bulan. Di sebelah kiri, batang menunjukkan realisasi kumulatif tahun berjalan untuk setiap jenis pajak, dengan capaian terhadap target tertulis di bawah namanya. Di sebelah kanan, garis biru adalah realisasi bulanan dan garis putus-putus adalah target. Area berwarna menandai masa program keringanan pajak.',
      outro: () => { const rs = M.realSummary(db); const under = rs.per.filter(x => x.cap < 1).map(x => x.jenis); const pb = rs.per.find(x => x.jenis === 'PBBKB'); return `Kesimpulan. Hingga ${fmt.month(rs.lastMonth)}, realisasi tahun ${rs.last} mencapai ${fmt.rp(rs.tot.real)} atau ${fmt.pct(rs.tot.cap)} dari target, tumbuh ${fmt.signPct(rs.tot.yoy)} dibanding periode yang sama tahun lalu. ${pb ? `PBBKB tetap menjadi penyumbang terbesar dengan porsi ${fmt.pct(pb.real / rs.tot.real)}. ` : ''}${under.length ? `Jenis pajak yang masih di bawah target adalah ${under.join(', ')}. ` : ''}Rekomendasi. Tinjau ulang dasar penetapan target dan rencana intensifikasi untuk jenis pajak yang tertinggal, sambil mengurangi ketergantungan pada PBBKB.`; }, title: 'Perjalanan penerimaan daerah, bulan demi bulan',
      sub: 'Kiri: realisasi kumulatif tahun berjalan per jenis pajak (urutan berubah mengikuti besaran; label kecil = capaian terhadap target). Kanan: realisasi vs target bulanan.',
      frames: months.map(fmt.month), interval: 1100, events: ev,
      stageHTML: `<div class="anim-split"><div><p class="anim-sublab">Realisasi kumulatif tahun berjalan</p><div id="rRace"></div></div><div><p class="anim-sublab">Realisasi vs target per bulan (semua jenis)</p><div class="anim-chart"><canvas id="rLine"></canvas></div></div></div>`,
      init() {
        const race = BK.race(document.getElementById('rRace'), { fmt: v => fmt.rp(v, 1), colorOf: col, rowH: 34 });
        const ann = {}; S.uniq(db.trx, 'program').filter(p => !/normal/i.test(p)).forEach((p, k) => { const rs = db.trx.filter(r => r.program === p); const a = months.indexOf(rs[0].bulan), b = months.indexOf(rs[rs.length - 1].bulan); if (a >= 0) ann['p' + k] = { type: 'box', xMin: a - 0.5, xMax: (b >= 0 ? b : months.length - 1) + 0.5, backgroundColor: th.series[2 + k] + '1f', borderWidth: 0, label: { display: true, content: p, position: 'start', color: th.text2, font: { size: 10, weight: '600' } } }; });
        const ch = BK.chart('rLine', lineCfg(months.map(fmt.month), [
          { label: 'Realisasi', data: [], borderColor: th.series[0], backgroundColor: th.series[0] + '33', fill: true, pointRadius: 2 },
          { label: 'Target', data: [], borderColor: th.text2, borderDash: [5, 4], backgroundColor: th.text2, pointRadius: 0 }], { plugins: { legend: { position: 'top', align: 'start' }, annotation: { annotations: ann } }, scales: { y: { suggestedMin: Math.min(...tot.map(t => Math.min(t.real, t.target))) * 0.92, suggestedMax: Math.max(...tot.map(t => Math.max(t.real, t.target))) * 1.03 }, x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } } } }), { y: 'rp' });
        return { race, ch };
      },
      draw(i, c) {
        const m = months[i], y = m.slice(0, 4), ytdM = months.filter(x => x.startsWith(y) && x <= m);
        const items = jenis.map(j => { const re = S.sum(ytdM, x => get(j, x).real), tg = S.sum(ytdM, x => get(j, x).target); return { k: j, v: re, sub: `capaian ${fmt.pct(re / tg, 1)}` }; });
        c.race.update(items);
        c.ch.data.datasets[0].data = tot.map((t, k) => k <= i ? t.real : null);
        c.ch.data.datasets[1].data = tot.map((t, k) => k <= i ? t.target : null);
        c.ch.update();
        const ytdR = S.sum(items, x => x.v), ytdT = S.sum(ytdM, x => tot[months.indexOf(x)].target);
        const prevM = (+y - 1) + m.slice(4), pi = months.indexOf(prevM);
        const caps = jenis.map(j => ({ j, c: get(j, m).real / get(j, m).target })).sort((a, b) => b.c - a.c);
        const prog = progOfMonth(m);
        return {
          stats: [['Realisasi bulan ini', tot[i].real, v => fmt.rp(v)], ['Capaian bulan ini', fmt.pct(tot[i].real / tot[i].target)], [`Kumulatif ${y}`, ytdR, v => fmt.rp(v)], ['Capaian kumulatif', fmt.pct(ytdR / ytdT)], ['YoY bulan ini', pi >= 0 ? BK.delta(tot[i].real / tot[pi].real - 1) : '–']],
          caption: `${m.endsWith('-01') && i > 0 ? '<b>Tahun anggaran baru</b> — kumulatif dimulai ulang. ' : ''}Capaian tertinggi bulan ini <b>${esc(caps[0].j)}</b> (${fmt.pct(caps[0].c)}), terendah <b>${esc(caps[caps.length - 1].j)}</b> (${fmt.pct(caps[caps.length - 1].c)}). ${caps.filter(x => x.c < 1).length} dari ${jenis.length} jenis pajak di bawah target bulan ini.${prog ? ` <b>${esc(prog)}</b> sedang berjalan.` : ''}`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 2. KUALITAS — pipeline pembersihan ============ */
  BK.ANIM.kualitas = (main) => {
    const cl = BK.db.clean; if (!cl) return;
    const rules = cl.ruleSummary.filter(r => r.n > 0);
    const total = cl.log.length, th = BK.theme();
    const auto = r => !/Tandai/.test(r.action);
    const frames = ['Data mentah'].concat(rules.map(r => r.id + ' · ' + r.col.split(' ')[0]));
    const card = BK.animCard({
      id: 'dq',
      intro: 'Animasi ini menjalankan aturan pembersihan data satu per satu pada sheet data kotor. Setiap batang adalah jumlah isu yang masih terbuka untuk satu aturan. Isu yang dapat diperbaiki otomatis akan turun ke nol, sedangkan isu yang perlu ditinjau manusia diberi warna kuning. Empat kotak di atas menghitung isu terbuka, isu yang diperbaiki, isu yang ditandai, dan baris duplikat yang dihapus.',
      outro: () => { const fx = S.sum(rules.filter(auto), r => r.n), fl = S.sum(rules.filter(r => !auto(r)), r => r.n), r7 = rules.find(r => r.id === 'R07'); return `Kesimpulan. Dari ${fmt.int(total)} isu, ${fmt.int(fx)} diperbaiki otomatis dan ${fmt.int(fl)} ditandai untuk ditinjau, serta ${fmt.int(cl.removed.length)} baris duplikat dihapus. Masalah terbanyak adalah format nomor polisi dan tanggal. Rekomendasi. Pasang validasi format di titik input data, gunakan kamus wilayah sebagai pilihan baku, dan verifikasi ${r7 ? fmt.int(r7.n) : 'seluruh'} tahun pembuatan yang tidak valid ke dokumen kendaraan.`; }, title: 'Pipeline pembersihan data, langkah demi langkah',
      sub: 'Setiap langkah menjalankan satu aturan pada sheet wp_pkb_kotor. Batang = isu yang masih terbuka per aturan; isu yang diperbaiki otomatis turun ke nol, isu yang perlu ditinjau ditandai.',
      frames, interval: 1400,
      stageHTML: `<div class="anim-chips" id="dqChips">${rules.map(r => `<span class="anim-chip" data-r="${r.id}">${r.id}</span>`).join('')}</div>
        <div class="anim-big"><div><small>Isu terbuka</small><strong id="dqOpen"></strong></div><div><small>Diperbaiki otomatis</small><strong id="dqFix"></strong></div><div><small>Ditandai untuk ditinjau</small><strong id="dqFlag"></strong></div><div><small>Baris dihapus (duplikat)</small><strong id="dqDel"></strong></div></div>
        <p class="anim-sublab">Isu terbuka per aturan</p><div id="dqRace"></div>`,
      init() { return { race: BK.race(document.getElementById('dqRace'), { fmt: v => fmt.int(v), rowH: 28, maxBars: 14, fixedMax: Math.max(...rules.map(r => r.n)), colorOf: (k, it) => it.state === 'flag' ? th.series[3] : th.series[1] }) }; },
      draw(i, c) {
        const done = rules.slice(0, i);
        const fixed = S.sum(done.filter(auto), r => r.n), flagged = S.sum(done.filter(r => !auto(r)), r => r.n);
        c.race.update(rules.map((r, k) => ({ k: r.id, label: `${r.id} ${r.col.split(' ')[0]}`, v: k < i && auto(r) ? 0 : r.n, state: k < i && !auto(r) ? 'flag' : 'open', sub: k < i ? (auto(r) ? '✓ diperbaiki' : '⚑ ditandai') : r.dim, hl: k === i - 1 })));
        document.querySelectorAll('#dqChips .anim-chip').forEach((el, k) => { el.classList.toggle('done', k < i - 1 || (k < i && i === 0)); el.classList.toggle('now', k === i - 1); if (k < i - 1) el.classList.add('done'); if (k >= i) el.classList.remove('done'); });
        BK.tween(document.getElementById('dqOpen'), total - fixed - flagged, v => fmt.int(v));
        BK.tween(document.getElementById('dqFix'), fixed, v => fmt.int(v));
        BK.tween(document.getElementById('dqFlag'), flagged, v => fmt.int(v));
        BK.tween(document.getElementById('dqDel'), i >= 1 && rules[0].id === 'R01' ? cl.removed.length : 0, v => fmt.int(v));
        const r = rules[i - 1];
        return {
          stats: [['Langkah', `${i} / ${rules.length}`], ['Baris data', fmt.int(cl.nIn - (i >= 1 && rules[0].id === 'R01' ? cl.removed.length : 0))], ['Isu teratasi', fmt.pct((fixed + flagged) / total)], ['Dimensi', r ? esc(r.dim) : '–'], ['Temuan aturan ini', r ? fmt.int(r.n) : '–']],
          caption: r ? `<b>${esc(r.id)} — ${esc(r.col)}</b><br>${esc(r.rule)}.<br>Tindakan: <i>${esc(r.action)}</i>${r.ex ? `<br>Contoh: <span class="mono">${esc(r.ex)}</span>` : ''}` : `Sheet kotor berisi <b>${fmt.int(cl.nIn)} baris</b> dengan <b>${fmt.int(total)} isu</b> pada ${fmt.int(cl.rowsWithIssue)} baris. Tekan putar untuk menjalankan ${rules.length} aturan secara berurutan.`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 3. PKB — kepatuhan wilayah sepanjang tahun ============ */
  BK.ANIM.pkb = (main) => {
    const db = BK.db, rows = BK.pkbFiltered().filter(r => r.bulan_jt && (r.lunas || r.menunggak));
    const months = S.uniq(rows, 'bulan_jt').filter(m => m <= db.refDate.slice(0, 7)).sort();
    if (months.length < 2) return;
    const wils = db.wilayahList.filter(w => rows.some(r => r.kab_kota === w));
    const series = months.map(m => { const rs = rows.filter(r => r.bulan_jt <= m); const by = new Map(); wils.forEach(w => { const x = rs.filter(r => r.kab_kota === w); by.set(w, x.length ? x.filter(r => r.lunas).length / x.length : NaN); }); return { by, prov: rs.filter(r => r.lunas).length / rs.length, n: rs.length, tunggak: rs.filter(r => r.menunggak).length, piut: S.sum(rs, r => r.piutang) }; });
    const all = series.flatMap(s => [...s.by.values()]).filter(v => !isNaN(v)); const dom = [Math.min(...all), Math.max(...all)];
    const card = BK.animCard({
      id: 'pkb',
      intro: 'Animasi ini menunjukkan tingkat kepatuhan pembayaran pajak kendaraan di setiap wilayah sepanjang tahun berjalan. Warna peta yang makin gelap berarti kepatuhan makin tinggi. Di sebelah kanan, wilayah diurutkan dari yang paling patuh, dan garis putus-putus adalah rata-rata provinsi. Angka kecil di bawah nama wilayah adalah perubahan dibanding bulan sebelumnya.',
      outro: () => { const s0 = series[series.length - 1]; const srt = wils.map(w => ({ w, v: s0.by.get(w) })).filter(x => !isNaN(x.v)).sort((a, b) => b.v - a.v); return `Kesimpulan. Pada akhir periode, kepatuhan provinsi ${fmt.pct(s0.prov)}. Wilayah paling patuh adalah ${srt[0].w} dengan ${fmt.pct(srt[0].v)}, dan yang terendah ${srt[srt.length - 1].w} dengan ${fmt.pct(srt[srt.length - 1].v)}, selisih ${fmt.pp(srt[0].v - srt[srt.length - 1].v)}. Rekomendasi. Jadikan praktik UPPD di wilayah terbaik sebagai acuan bagi wilayah terendah, dan prioritaskan pemutakhiran data objek di wilayah dengan kepatuhan rendah.`; }, title: 'Kepatuhan PKB per wilayah sepanjang tahun berjalan',
      sub: 'Kepatuhan kumulatif objek yang jatuh tempo s.d. bulan tersebut (Lunas ÷ (Lunas + Menunggak)); mengikuti filter halaman. Skala warna peta tetap sepanjang animasi.',
      frames: months.map(fmt.month), interval: 1300,
      stageHTML: `<div class="anim-split map"><div><p class="anim-sublab">Peta skematik kepatuhan</p><div class="map-svg" id="pkbMap"></div><div id="pkbLeg"></div></div><div><p class="anim-sublab">Peringkat wilayah (garis putus = provinsi)</p><div id="pkbRace"></div></div></div>`,
      init() {
        document.getElementById('pkbLeg').innerHTML = BK.rampLegend(dom[0], dom[1], v => fmt.pct(v));
        return { race: BK.race(document.getElementById('pkbRace'), { fmt: v => fmt.pct(v), rowH: 27, maxBars: 13, fixedMax: dom[1] * 1.02, colorOf: () => BK.theme().series[2] }) };
      },
      draw(i, c) {
        const s = series[i], prev = series[i - 1];
        BK.hexMapUpdate('pkbMap', s.by, { fmtFn: v => fmt.pct(v), domain: dom, title: 'Kepatuhan' });
        const items = wils.map(w => ({ k: w, v: s.by.get(w) || 0, sub: prev ? fmt.pp(s.by.get(w) - prev.by.get(w)) : '' }));
        c.race.update(items);
        const ref = document.querySelector('#pkbRace .race-ref'); if (ref) { ref.hidden = false; ref.style.left = `calc(var(--race-lab) + (100% - var(--race-lab) - 84px) * ${(s.prov / (dom[1] * 1.02)).toFixed(4)})`; ref.querySelector('span').textContent = 'Provinsi ' + fmt.pct(s.prov); }
        const srt = items.filter(x => x.v).sort((a, b) => b.v - a.v);
        const mv = prev ? [...wils].map(w => ({ w, d: s.by.get(w) - prev.by.get(w) })).sort((a, b) => b.d - a.d) : null;
        return {
          stats: [['Objek jatuh tempo', s.n, v => fmt.int(v)], ['Menunggak', s.tunggak, v => fmt.int(v)], ['Kepatuhan provinsi', fmt.pct(s.prov)], ['Piutang', s.piut, v => fmt.rp(v)], ['Selisih tertinggi–terendah', fmt.pp(srt[0].v - srt[srt.length - 1].v)]],
          caption: `Tertinggi <b>${esc(srt[0].k)}</b> (${fmt.pct(srt[0].v)}), terendah <b>${esc(srt[srt.length - 1].k)}</b> (${fmt.pct(srt[srt.length - 1].v)}).${mv ? ` Kenaikan terbesar bulan ini: <b>${esc(mv[0].w)}</b> (${fmt.pp(mv[0].d)}); penurunan terbesar: <b>${esc(mv[mv.length - 1].w)}</b> (${fmt.pp(mv[mv.length - 1].d)}).` : ' Animasi dimulai dari objek yang jatuh tempo di bulan pertama.'}`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 4. TUNGGAKAN — bola salju piutang ============ */
  BK.ANIM.tunggakan = (main) => {
    const T = BK.pkbFiltered().filter(r => r.menunggak); if (!T.length) return;
    const ks = S.uniq(T, 'lama_tunggak_tahun').sort((a, b) => a - b), th = BK.theme();
    const wils = S.uniq(T, 'kab_kota');
    const by = ks.map(k => { const rs = T.filter(r => r.lama_tunggak_tahun === k); return { k, pokok: S.sum(rs, r => r.pokok_setelah_insentif), opsen: S.sum(rs, r => r.opsen_pkb), denda: S.sum(rs, r => r.denda), cap: S.sum(rs, r => Math.min(r.denda, 0.24 * r.pokok_setelah_insentif)), n: rs.length, ratio: S.median(rs.filter(r => r.pokok_setelah_insentif > 0).map(r => r.denda / r.pokok_setelah_insentif)) }; });
    const maxW = Math.max(...wils.map(w => S.sum(T.filter(r => r.kab_kota === w), r => r.piutang)));
    const card = BK.animCard({
      id: 'tg',
      intro: 'Animasi ini menumpuk piutang menurut umur tunggakan, mulai dari tunggakan satu tahun hingga yang paling lama. Batang di sebelah kiri adalah piutang kumulatif per wilayah. Grafik di sebelah kanan memecah piutang menjadi pokok, opsen, dan denda, sedangkan garis putus-putus menunjukkan total bila denda dibatasi paling lama dua puluh empat bulan sesuai PP 35/2023.',
      outro: () => { const piut = S.sum(T, r => r.piutang), ex = S.sum(by, b => b.denda - b.cap), s3 = S.sum(T.filter(r => r.lama_tunggak_tahun >= 3), r => r.piutang) / piut; const first = by.find(b => b.ratio > 0.24); return `Kesimpulan. Total piutang ${fmt.rp(piut)}, dan ${fmt.pct(s3)} di antaranya berasal dari tunggakan tiga tahun atau lebih. ${first ? `Denda mulai melampaui batas pada tunggakan ${first.k} tahun, dengan kelebihan total ${fmt.rp(ex)}. ` : ''}Rekomendasi. Koreksi perhitungan denda di sistem agar sesuai PP 35/2023, dan dahulukan penagihan tunggakan satu tahun yang paling mudah dan murah ditagih.`; }, title: 'Bola salju piutang: bagaimana tunggakan menumpuk menurut umur',
      sub: 'Setiap langkah menambahkan satu kelompok umur tunggakan. Kiri: piutang kumulatif per wilayah. Kanan: komposisi pokok–opsen–denda; garis putus = denda bila dibatasi plafon 24 bulan.',
      frames: ks.map(k => `≤ ${k} tahun`), interval: 1600,
      stageHTML: `<div class="anim-split"><div><p class="anim-sublab">Piutang kumulatif per wilayah</p><div id="tgRace"></div></div><div><p class="anim-sublab">Komposisi piutang per umur tunggakan</p><div class="anim-chart"><canvas id="tgBar"></canvas></div></div></div>`,
      init() {
        const race = BK.race(document.getElementById('tgRace'), { fmt: v => fmt.rp(v, 1), rowH: 27, maxBars: 13, fixedMax: maxW, colorOf: () => BK.theme().series[1] });
        const ch = BK.chart('tgBar', { type: 'bar', data: { labels: ks.map(k => k + ' th'), datasets: [
          { type: 'bar', label: 'Pokok', data: [], backgroundColor: th.series[0], stack: 's' }, { type: 'bar', label: 'Opsen', data: [], backgroundColor: th.series[2], stack: 's' }, { type: 'bar', label: 'Denda', data: [], backgroundColor: th.series[1], stack: 's' },
          { type: 'line', label: 'Pokok + opsen + denda sesuai plafon', data: [], borderColor: th.text, borderDash: [5, 4], pointRadius: 3, backgroundColor: th.text }] },
          options: { animation: { duration: 450 }, scales: { x: { stacked: true }, y: { stacked: true, max: Math.max(...by.map(b => b.pokok + b.opsen + b.denda)) * 1.08 } }, plugins: { legend: { position: 'top', align: 'start', labels: { font: { size: 11 } } } } } }, { y: 'rp' });
        return { race, ch };
      },
      draw(i, c) {
        const k = ks[i], rs = T.filter(r => r.lama_tunggak_tahun <= k);
        c.race.update(wils.map(w => ({ k: w, v: S.sum(rs.filter(r => r.kab_kota === w), r => r.piutang) })));
        const d = c.ch.data.datasets;
        d[0].data = by.map((b, j) => j <= i ? b.pokok : null); d[1].data = by.map((b, j) => j <= i ? b.opsen : null); d[2].data = by.map((b, j) => j <= i ? b.denda : null);
        d[3].data = by.map((b, j) => j <= i ? b.pokok + b.opsen + b.cap : null); c.ch.update();
        const piut = S.sum(rs, r => r.piutang), den = S.sum(rs, r => r.denda), ex = S.sum(by.slice(0, i + 1), b => b.denda - b.cap);
        return {
          stats: [['Objek menunggak', rs.length, v => fmt.int(v)], ['Piutang kumulatif', piut, v => fmt.rp(v)], ['Porsi denda', fmt.pct(den / piut)], [`Denda ÷ pokok (${k} th)`, fmt.pct(by[i].ratio, 0)], ['Kelebihan di atas plafon', ex, v => fmt.rp(v)]],
          caption: `Kelompok <b>${k} tahun</b>: ${fmt.int(by[i].n)} objek, piutang ${fmt.rp(by[i].pokok + by[i].opsen + by[i].denda)}. Denda tercatat setara <b>${fmt.pct(by[i].ratio, 0)}</b> pokok ${by[i].ratio > 0.24 ? `— <b>melampaui plafon 24%</b> (PP 35/2023), kelebihan ${fmt.rp(by[i].denda - by[i].cap)}` : '— masih dalam plafon 24%'}. ${i === ks.length - 1 ? `Secara keseluruhan ${fmt.pct(S.sum(T.filter(r => r.lama_tunggak_tahun >= 3), r => r.piutang) / piut)} piutang berasal dari tunggakan ≥ 3 tahun.` : ''}`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 5. KANAL — pergeseran kanal pembayaran ============ */
  BK.ANIM.kanal = (main) => {
    const P = BK.pkbFiltered().filter(r => r.kanal_bayar && r.bulan_bayar); if (!P.length) return;
    const months = S.uniq(P, 'bulan_bayar').filter(m => m <= BK.db.refDate.slice(0, 7)).sort(), kanal = S.uniq(P, 'kanal_bayar'), th = BK.theme();
    const share = months.map(m => { const rs = P.filter(r => r.bulan_bayar === m); return rs.length ? rs.filter(r => r.digital).length / rs.length : null; });
    const late = months.map(m => { const rs = P.filter(r => r.bulan_bayar === m && r.late != null); return rs.length ? rs.filter(r => r.late > 0).length / rs.length : null; });
    const card = BK.animCard({
      id: 'kn',
      intro: 'Animasi ini memperlihatkan cara wajib pajak membayar pajak kendaraan dari bulan ke bulan. Batang biru adalah kanal digital dan batang oranye adalah kanal konvensional, dihitung secara kumulatif. Di sebelah kanan, garis biru adalah porsi pembayaran digital dan garis oranye adalah persentase pembayaran yang terlambat.',
      outro: () => { const top = [...S.countBy(P.filter(r => r.bulan_bayar <= months[months.length - 1]), 'kanal_bayar')].sort((a, b) => b[1] - a[1])[0]; return `Kesimpulan. Secara kumulatif ${top ? top[0] : 'loket'} masih menjadi kanal terbesar, dan porsi digital rata-rata ${fmt.pct(S.mean(share.filter(v => v != null)))} per bulan, dengan rata-rata ${fmt.pct(S.mean(late.filter(v => v != null)))} pembayaran dilakukan setelah jatuh tempo. Rekomendasi. Perluas sosialisasi QRIS dan e-Samsat di wilayah dengan porsi digital rendah, dan kirim pengingat otomatis sebelum jatuh tempo untuk menekan keterlambatan.`; }, title: 'Pergeseran kanal pembayaran bulan demi bulan',
      sub: 'Kiri: jumlah transaksi kumulatif per kanal (biru = digital, oranye = konvensional). Kanan: pangsa digital & persentase bayar terlambat per bulan. Dibatasi s.d. bulan posisi data.',
      frames: months.map(fmt.month), interval: 1100,
      stageHTML: `<div class="anim-split"><div><p class="anim-sublab">Transaksi kumulatif per kanal</p><div id="knRace"></div></div><div><p class="anim-sublab">Pangsa digital vs bayar terlambat</p><div class="anim-chart"><canvas id="knLine"></canvas></div></div></div>`,
      init() {
        const race = BK.race(document.getElementById('knRace'), { fmt: v => fmt.int(v), rowH: 32, colorOf: k => BK.DIGITAL.has(k) ? th.series[0] : th.series[1] });
        const ch = BK.chart('knLine', lineCfg(months.map(fmt.month), [{ label: 'Pangsa digital', data: [], borderColor: th.series[0], backgroundColor: th.series[0], pointRadius: 2 }, { label: '% bayar terlambat', data: [], borderColor: th.series[1], backgroundColor: th.series[1], pointRadius: 2 }], { scales: { y: { min: 0, max: Math.min(1, Math.max(...share, ...late) * 1.15) } } }), { y: 'pct' });
        return { race, ch };
      },
      draw(i, c) {
        const m = months[i], cum = P.filter(r => r.bulan_bayar <= m), now = P.filter(r => r.bulan_bayar === m);
        c.race.update(kanal.map(k => ({ k, v: cum.filter(r => r.kanal_bayar === k).length, sub: BK.DIGITAL.has(k) ? 'digital' : 'konvensional' })));
        c.ch.data.datasets[0].data = share.map((v, j) => j <= i ? v : null); c.ch.data.datasets[1].data = late.map((v, j) => j <= i ? v : null); c.ch.update();
        const top = [...S.countBy(now, 'kanal_bayar')].sort((a, b) => b[1] - a[1])[0];
        const dShare = i > 0 && share[i - 1] != null ? share[i] - share[i - 1] : null;
        return {
          stats: [['Transaksi bulan ini', now.length, v => fmt.int(v)], ['Kumulatif', cum.length, v => fmt.int(v)], ['Pangsa digital', fmt.pct(share[i])], ['Bayar terlambat', fmt.pct(late[i])], ['Kanal teratas', esc(top ? top[0] : '–')]],
          caption: `Pada ${fmt.month(m)}, ${fmt.pct(share[i])} transaksi lewat kanal digital${dShare != null ? ` (${fmt.pp(dShare)} dibanding bulan lalu)` : ''}. ${top ? `<b>${esc(top[0])}</b> melayani ${fmt.pct(top[1] / now.length)} transaksi bulan ini.` : ''} ${late[i] > 0.4 ? 'Porsi bayar terlambat tinggi — momentum untuk pengingat otomatis sebelum jatuh tempo.' : ''}`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 6. INSENTIF — replay transaksi harian ============ */
  BK.ANIM.insentif = (main) => {
    const db = BK.db, tr = BK.state.tr;
    const T = db.trx.filter(r => (!tr.from || r.tanggal >= tr.from) && (!tr.to || r.tanggal <= tr.to)); if (T.length < 5) return;
    const th = BK.theme(), progs = S.uniq(db.trx, 'program'), pc = {}; progs.forEach((p, k) => pc[p] = th.series[k % 8]);
    const base = S.mean(db.trx.filter(r => /normal/i.test(r.program)), r => r.nilai);
    const ma = T.map((r, k) => S.mean(T.slice(Math.max(0, k - 6), k + 1), x => x.nilai));
    const ev = []; progs.filter(p => !/normal/i.test(p)).forEach(p => { const a = T.findIndex(r => r.program === p); if (a >= 0) ev.push({ i: a, label: p + ' dimulai', short: p }); const b = T.map(r => r.program).lastIndexOf(p); if (b >= 0 && b < T.length - 1) ev.push({ i: b, label: p + ' berakhir', short: 'selesai' }); });
    const keyIdx = new Set([0, T.length - 1]); ev.forEach(e => keyIdx.add(e.i));
    progs.forEach(p => { let best = -1, bv = -1; T.forEach((r, k) => { if (r.program === p && r.nilai > bv) { bv = r.nilai; best = k; } }); if (best >= 0 && !/normal/i.test(p)) keyIdx.add(best); });
    T.forEach((r, k) => { if (k > 0 && /-(01|04|07|10)$/.test(r.bulan) && T[k - 1].bulan !== r.bulan) keyIdx.add(k); });
    const ann = {}; progs.filter(p => !/normal/i.test(p)).forEach((p, k) => { const rs = T.filter(r => r.program === p); if (rs.length) ann['b' + k] = { type: 'box', xMin: rs[0].tanggal, xMax: rs[rs.length - 1].tanggal, backgroundColor: pc[p] + '22', borderWidth: 0, label: { display: true, content: p, position: 'start', color: th.text2, font: { size: 10, weight: '600' } } }; });
    const card = BK.animCard({
      id: 'trx',
      intro: 'Animasi ini memutar ulang transaksi pembayaran pajak kendaraan hari demi hari. Titik-titik adalah nilai harian, berwarna sesuai program yang berlaku. Garis biru tebal adalah rata-rata tujuh hari, dan garis putus-putus adalah rata-rata periode normal sebagai pembanding. Narasi hanya dibacakan pada momen penting: awal dan akhir program, puncak transaksi, dan awal setiap kuartal.',
      keyFrame: k => keyIdx.has(k),
      outro: () => { const tp = M.trxProgram(db, T); const pr = tp ? tp.res.filter(x => x.upliftNilai != null) : []; return `Kesimpulan. ${pr.length ? pr.map(x => `${x.program} meningkatkan nilai transaksi harian ${fmt.signPct(x.upliftNilai)} dibanding periode normal, dengan rata-rata ${fmt.int(x.patuh)} penunggak kembali membayar setiap hari`).join('. ') + '.' : 'Rentang ini tidak memuat program pembanding.'} Kenaikan terutama berasal dari jumlah transaksi, bukan nilai per transaksi. Rekomendasi. Bandingkan tambahan penerimaan dengan biaya diskon dan denda yang dihapus, dan rancang evaluasi program berikutnya dengan pembanding yang adil, misalnya bulan yang sama tahun sebelumnya.`; }, title: 'Replay transaksi harian: denyut pembayaran PKB',
      sub: 'Diputar hari demi hari. Titik berwarna = program yang berlaku; garis tebal = rata-rata 7 hari; garis putus = baseline rata-rata periode Normal. Gunakan kecepatan 2×–4× untuk melihat keseluruhan periode.',
      frames: T.map(r => fmt.date(r.tanggal)), interval: 90, events: ev,
      stageHTML: `<div class="anim-big"><div><small>Nilai PKB kumulatif</small><strong id="txV"></strong></div><div><small>Transaksi kumulatif</small><strong id="txN"></strong></div><div><small>Penunggak kembali patuh</small><strong id="txP"></strong></div><div><small>Tambahan vs baseline (program)</small><strong id="txU"></strong></div></div><div class="anim-chart tall"><canvas id="txLine"></canvas></div>`,
      init() {
        const ch = BK.chart('txLine', lineCfg(T.map(r => r.tanggal), [
          { label: 'Nilai harian', data: [], borderColor: th.grid, borderWidth: 1, pointRadius: 2, pointBackgroundColor: T.map(r => pc[r.program]), pointBorderWidth: 0 },
          { label: 'Rata-rata 7 hari', data: [], borderColor: th.series[0], borderWidth: 2.5, pointRadius: 0 },
          { label: 'Baseline Normal', data: T.map(() => base), borderColor: th.text2, borderDash: [5, 4], borderWidth: 1.2, pointRadius: 0 }],
          { animation: false, plugins: { legend: { position: 'top', align: 'start' }, annotation: { annotations: ann } }, scales: { x: { ticks: { maxTicksLimit: 10, callback: function (v) { return fmt.month(this.getLabelForValue(v).slice(0, 7)); } } }, y: { min: 0, max: Math.max(...T.map(r => r.nilai)) * 1.05 } } }), { y: 'rp' });
        return { ch };
      },
      draw(i, c) {
        const r = T[i], upTo = T.slice(0, i + 1);
        c.ch.data.datasets[0].data = T.map((x, k) => k <= i ? x.nilai : null); c.ch.data.datasets[1].data = ma.map((v, k) => k <= i ? v : null); c.ch.update('none');
        const extra = S.sum(upTo.filter(x => !/normal/i.test(x.program)), x => x.nilai - base);
        document.getElementById('txV').textContent = fmt.rp(S.sum(upTo, x => x.nilai));
        document.getElementById('txN').textContent = fmt.int(S.sum(upTo, x => x.n));
        document.getElementById('txP').textContent = fmt.int(S.sum(upTo, x => x.patuh));
        document.getElementById('txU').textContent = (extra >= 0 ? '+' : '') + fmt.rp(extra);
        const inProg = !/normal/i.test(r.program), dayN = inProg ? T.slice(0, i + 1).filter(x => x.program === r.program).length : 0;
        const isStart = i === 0 || T[i - 1].program !== r.program, isEnd = i === T.length - 1 || T[i + 1].program !== r.program;
        const pRows = T.filter(x => x.program === r.program), isPeak = inProg && r.nilai === Math.max(...pRows.map(x => x.nilai));
        const qtr = i > 0 && T[i - 1].bulan !== r.bulan && /-(01|04|07|10)$/.test(r.bulan);
        const last30 = T.slice(Math.max(0, i - 29), i + 1);
        let speak = null;
        if (i === 0) speak = `Periode dimulai dalam kondisi ${r.program}. Nilai transaksi hari pertama ${fmt.rp(r.nilai)}, dengan ${fmt.int(r.n)} transaksi.`;
        else if (inProg && isStart) speak = `${r.program} dimulai. Perhatikan titik-titik yang melonjak di atas garis baseline.`;
        else if (inProg && isEnd) { const pm = S.mean(pRows, x => x.nilai); speak = `${r.program} berakhir setelah ${pRows.length} hari kerja. Rata-rata nilai harian selama program ${fmt.rp(pm)}, atau ${fmt.signPct(pm / base - 1)} dibanding periode normal, dengan total ${fmt.int(S.sum(pRows, x => x.patuh))} penunggak kembali membayar.`; }
        else if (isPeak) speak = `Ini puncak transaksi ${r.program}: ${fmt.rp(r.nilai)} dalam sehari, ${fmt.signPct(r.nilai / base - 1)} di atas baseline.`;
        else if (qtr) speak = `Memasuki ${fmt.month(r.bulan)}. Rata-rata tiga puluh hari terakhir ${fmt.rp(S.mean(last30, x => x.nilai))}, ${fmt.signPct(S.mean(last30, x => x.nilai) / base - 1)} dibanding baseline.`;
        else if (i === T.length - 1) speak = `Data berakhir pada hari ini. Nilai kumulatif seluruh periode ${fmt.rp(S.sum(T, x => x.nilai))}.`;
        return {
          speak,
          stats: [['Program', `<span class="badge ${inProg ? 'good' : 'neutral'}">${esc(r.program)}</span>`], ['Nilai hari ini', fmt.rp(r.nilai)], ['vs baseline', BK.delta(r.nilai / base - 1)], ['Transaksi', fmt.int(r.n)], ['Kembali patuh', fmt.int(r.patuh)]],
          caption: inProg ? `Hari ke-<b>${dayN}</b> ${esc(r.program)}. Rata-rata 7 hari ${fmt.rp(ma[i])} (${fmt.signPct(ma[i] / base - 1)} dari baseline). ${fmt.int(r.patuh)} penunggak kembali membayar hari ini.` : `Periode <b>Normal</b>. Rata-rata 7 hari ${fmt.rp(ma[i])} (${fmt.signPct(ma[i] / base - 1)} dari baseline). ${['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][r.dow]}, ${fmt.int(r.n)} transaksi.`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 7. SIMULASI — sapuan besaran diskon ============ */
  BK.ANIM.simulasi = (main) => {
    if (!BK.simulate) return;
    const sim = BK.state.sim, th = BK.theme(), steps = []; for (let d = 0; d <= 50; d += 2) steps.push(d);
    const res = steps.map(d => { const r = BK.simulate(Object.assign({}, sim, { disk: d })); const dProv = (r.scTerL - r.baseTerL) + r.collProv + r.pbDelta + r.progAdd, dKab = (r.scOpsL - r.baseOpsL) + r.collKab; return { d, dProv, dKab, ter: r.scTer, collProv: r.collProv }; });
    const pokokAll = S.sum(BK.db.pkb, r => r.pokok_pkb);
    const out = document.getElementById('simOut'); if (!out) return;
    const card = BK.animCard({
      id: 'sim',
      intro: 'Animasi ini menggeser besaran diskon pokok pajak kendaraan dari nol hingga lima puluh persen. Garis biru adalah dampak bersih bagi provinsi, dan garis hijau adalah dampak bagi kabupaten dan kota melalui opsen. Garis tegak putus-putus menunjukkan pengaturan diskon saat ini.',
      outro: () => { const marg = (res[res.length - 1].dProv - res[0].dProv) / 50; const zero = res.find(x => x.dProv < 0); return `Kesimpulan. Setiap tambahan satu poin persen diskon mengubah penerimaan provinsi sekitar ${fmt.rp(marg)}. ${zero ? `Dengan asumsi saat ini, dampak bersih provinsi menjadi negatif mulai diskon ${zero.d} persen.` : 'Dampak bersih provinsi tetap positif di seluruh rentang diskon.'} Rekomendasi. Batasi diskon pada kendaraan pribadi dan padukan dengan penghapusan denda yang terarah, agar biaya fiskal sebanding dengan tambahan kepatuhan.`; }, title: 'Sapuan besaran diskon 0–50%: di mana titik keseimbangannya?',
      sub: `Pengaturan lain mengikuti slider di atas (sasaran diskon: ${sim.diskT === 'semua' ? 'semua pemilik' : 'pribadi'}; plafon denda ${sim.cap ? 'aktif' : 'nonaktif'}). Kurva memperlihatkan dampak bersih untuk tiap besaran diskon.`,
      frames: steps.map(d => `Diskon ${d}%`), interval: 450, startAt: 0,
      stageHTML: `<div class="anim-chart tall"><canvas id="simSweep"></canvas></div>`,
      init() {
        const ch = BK.chart('simSweep', lineCfg(steps.map(d => d + '%'), [
          { label: 'Dampak bersih provinsi', data: [], borderColor: th.series[0], backgroundColor: th.series[0], pointRadius: 3 },
          { label: 'Dampak bersih kab/kota (opsen)', data: [], borderColor: th.series[2], backgroundColor: th.series[2], pointRadius: 3 }],
          { animation: { duration: 250 }, plugins: { legend: { position: 'top', align: 'start' }, annotation: { annotations: { z: { type: 'line', yMin: 0, yMax: 0, borderColor: th.text2, borderWidth: 1 }, cur: { type: 'line', xMin: sim.disk / 2, xMax: sim.disk / 2, borderColor: th.series[4], borderDash: [4, 4], label: { display: true, content: 'Pengaturan saat ini', position: 'start', backgroundColor: 'transparent', color: th.text2, font: { size: 10 } } } } } }, scales: { y: { min: Math.min(...res.map(r => Math.min(r.dProv, r.dKab))) * 1.1 - 1, max: Math.max(...res.map(r => Math.max(r.dProv, r.dKab))) * 1.1 + 1 }, x: { title: { display: true, text: 'Besaran diskon pokok PKB' } } } }), { y: 'rp' });
        return { ch };
      },
      draw(i, c) {
        const r = res[i];
        c.ch.data.datasets[0].data = res.map((x, k) => k <= i ? x.dProv : null); c.ch.data.datasets[1].data = res.map((x, k) => k <= i ? x.dKab : null); c.ch.update();
        const marg = i > 0 ? (res[i].dProv - res[i - 1].dProv) / 2 : null;
        const zero = res.find(x => x.dProv < 0);
        return {
          stats: [['Dampak provinsi', r.dProv, v => (v >= 0 ? '+' : '') + fmt.rp(v)], ['Dampak kab/kota', r.dKab, v => (v >= 0 ? '+' : '') + fmt.rp(v)], ['Biaya fiskal diskon', pokokAll - r.ter, v => fmt.rp(v)], ['PKB terutang', r.ter, v => fmt.rp(v)], ['Tertagih tunggakan', r.collProv, v => fmt.rp(v)]],
          caption: `${marg != null ? `Setiap tambahan 1 poin persen diskon mengubah dampak provinsi ≈ <b>${fmt.rp(marg)}</b>. ` : ''}${zero ? `Dengan asumsi saat ini, dampak bersih provinsi menjadi negatif mulai diskon <b>${zero.d}%</b>.` : 'Dampak bersih provinsi tetap positif pada seluruh rentang diskon.'} Diskon menurunkan PKB terutang dan opsen sekaligus, sehingga kab/kota ikut menanggung biayanya.`
        };
      }
    });
    out.insertAdjacentHTML('beforebegin', '<div class="grid" id="simAnimGrid" style="margin-bottom:16px"></div>');
    const g = document.getElementById('simAnimGrid'); g.insertAdjacentHTML('afterbegin', card.html); card.mount();
  };

  /* ============ 8. PBBKB — balapan WAPU ============ */
  BK.ANIM.pbbkb = (main) => {
    const db = BK.db, wf = BK.state.wf;
    const W = db.wapu.filter(r => (!wf.sektor || r.sektor === wf.sektor) && (!wf.from || r.bulan >= wf.from) && (!wf.to || r.bulan <= wf.to)); if (!W.length) return;
    const months = S.uniq(W, 'bulan').sort(), wapus = S.uniq(W, 'wapu'), sektors = S.uniq(db.wapu, 'sektor'), th = BK.theme();
    const tot = months.map(m => S.sum(W.filter(r => r.bulan === m), r => r.pbbkb));
    const card = BK.animCard({
      id: 'wp',
      intro: 'Animasi ini menampilkan balapan para wajib pungut pajak bahan bakar kendaraan bermotor. Batang di sebelah kiri adalah setoran kumulatif setiap wajib pungut, dan tanda bintang menandai penyetor terbesar pada bulan berjalan. Grafik di sebelah kanan menumpuk setoran bulanan menurut sektor.',
      outro: () => { const ws = M.wapuSummary(db); const cumT = S.sum(W, r => r.pbbkb); const byW = wapus.map(w => ({ w, v: S.sum(W.filter(r => r.wapu === w), r => r.pbbkb), a: S.sum(db.wapu.filter(r => r.wapu === w && ws.last12.includes(r.bulan)), r => r.pbbkb), b: S.sum(db.wapu.filter(r => r.wapu === w && ws.prev12.includes(r.bulan)), r => r.pbbkb) })).sort((x, y) => y.v - x.v); const low = [...byW].filter(x => x.b).sort((x, y) => x.a / x.b - y.a / y.b)[0]; return `Kesimpulan. Tiga wajib pungut terbesar, ${byW.slice(0, 3).map(x => x.w).join(', ')}, menguasai ${fmt.pct(S.sum(byW.slice(0, 3), x => x.v) / cumT)} dari total setoran ${fmt.rp(cumT)}. ${low ? `${low.w} turun paling tajam, ${fmt.signPct(low.a / low.b - 1)} dibanding dua belas bulan sebelumnya. ` : ''}Rekomendasi. Lakukan rekonsiliasi bulanan per wajib pungut dan sektor, dan periksa SPTPD wajib pungut yang setorannya menurun.`; }, title: 'Balapan WAPU: siapa penyumbang PBBKB terbesar dari waktu ke waktu?',
      sub: 'Kiri: PBBKB kumulatif per WAPU (★ = penyumbang terbesar bulan ini). Kanan: PBBKB bulanan per sektor yang bertumbuh mengikuti waktu. Mengikuti filter sektor & rentang bulan di halaman.',
      frames: months.map(fmt.month), interval: 1000, events: months.map((m, i) => m.endsWith('-01') && i > 0 ? { i, label: 'Tahun ' + m.slice(0, 4), short: m.slice(0, 4) } : null).filter(Boolean),
      stageHTML: `<div class="anim-split"><div><p class="anim-sublab">PBBKB kumulatif per WAPU</p><div id="wpRace"></div></div><div><p class="anim-sublab">PBBKB bulanan per sektor</p><div class="anim-chart"><canvas id="wpBar"></canvas></div></div></div>`,
      init() {
        const race = BK.race(document.getElementById('wpRace'), { fmt: v => fmt.rp(v, 1), rowH: 27, maxBars: 11, colorOf: (k, it) => it.hl ? th.series[4] : th.series[2] });
        const ch = BK.chart('wpBar', { type: 'bar', data: { labels: months.map(fmt.month), datasets: sektors.map((s, k) => ({ label: s, data: [], backgroundColor: th.series[k % 8] })) }, options: { animation: { duration: 350 }, scales: { x: { stacked: true }, y: { stacked: true, max: Math.max(...tot) * 1.06 } }, plugins: { legend: { position: 'top', align: 'start', labels: { font: { size: 11 } } } } } }, { y: 'rp' });
        return { race, ch };
      },
      draw(i, c) {
        const m = months[i], cum = W.filter(r => r.bulan <= m), now = W.filter(r => r.bulan === m);
        const topNow = [...S.groupBy(now, 'wapu')].map(([k, rs]) => ({ k, v: S.sum(rs, r => r.pbbkb) })).sort((a, b) => b.v - a.v)[0];
        const items = wapus.map(w => ({ k: w, label: (topNow && topNow.k === w ? '★ ' : '') + w, v: S.sum(cum.filter(r => r.wapu === w), r => r.pbbkb), hl: topNow && topNow.k === w }));
        c.race.update(items);
        c.ch.data.datasets.forEach((d, k) => d.data = months.map((mm, j) => j <= i ? S.sum(W.filter(r => r.bulan === mm && r.sektor === sektors[k]), r => r.pbbkb) : null)); c.ch.update();
        const pi = months.indexOf((+m.slice(0, 4) - 1) + m.slice(4));
        const srt = [...items].sort((a, b) => b.v - a.v), cumT = S.sum(items, x => x.v);
        return {
          stats: [['PBBKB bulan ini', tot[i], v => fmt.rp(v)], ['YoY bulan ini', pi >= 0 ? BK.delta(tot[i] / tot[pi] - 1) : '–'], ['Kumulatif', cumT, v => fmt.rp(v)], ['Pangsa top-3', fmt.pct(S.sum(srt.slice(0, 3), x => x.v) / cumT)], ['Teratas bulan ini', esc(topNow ? topNow.k : '–')]],
          caption: `${topNow ? `<b>${esc(topNow.k)}</b> menyetor ${fmt.rp(topNow.v)} (${fmt.pct(topNow.v / tot[i])} bulan ini). ` : ''}Tiga WAPU terbesar secara kumulatif: ${srt.slice(0, 3).map(x => esc(x.k)).join(', ')}. ${pi >= 0 && tot[i] / tot[pi] - 1 < -0.05 ? '<b>Penerimaan turun dibanding bulan yang sama tahun lalu</b> — perlu rekonsiliasi per WAPU.' : ''}`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 9. PAP/PAB — skenario ekstensifikasi bertahap ============ */
  BK.ANIM.pappab = (main) => {
    const db = BK.db, pf = BK.state.pf, P = db.pap.filter(r => !pf.sektor || r.sektor === pf.sektor);
    const gap = r => ((!r.regPab && r.pab > 0) ? r.pab : 0) + ((!r.regPap && r.pap > 0) ? r.pap : 0);
    const tgt = P.filter(r => gap(r) > 0).sort((a, b) => gap(b) - gap(a)); if (!tgt.length) return;
    const totGap = S.sum(tgt, gap), th = BK.theme();
    const wilAll = new Map(); S.groupBy(tgt, 'wil').forEach((rs, k) => wilAll.set(k, S.sum(rs, gap)));
    const dom = [0, Math.max(...wilAll.values())];
    const cum = []; let acc = 0; tgt.forEach(r => cum.push(acc += gap(r)));
    const n80i = cum.findIndex(v => v / totGap >= 0.8) + 1, n50i = cum.findIndex(v => v / totGap >= 0.5) + 1;
    const keyIdx = new Set([0, 1, 5, 10, 20, n50i, n80i, tgt.length].filter(k => k <= tgt.length));
    const card = BK.animCard({
      id: 'pap',
      intro: 'Animasi ini mensimulasikan pendaftaran perusahaan yang belum terdaftar sebagai wajib pajak air permukaan dan alat berat, dimulai dari potensi terbesar. Warna peta memudar ketika potensi di wilayah itu berhasil dijaring, dan kurva di sebelah kanan menunjukkan persentase potensi yang tertangkap. Narasi dibacakan pada tahap-tahap penting saja.',
      keyFrame: k => keyIdx.has(k),
      outro: () => { const n80 = cum.findIndex(v => v / totGap >= 0.8) + 1; return `Kesimpulan. Cukup ${n80} perusahaan pertama untuk menangkap delapan puluh persen dari potensi ${fmt.rp(totGap)} per tahun, dari total ${tgt.length} perusahaan yang belum terdaftar. Rekomendasi. Susun daftar target pendataan mulai dari perusahaan berpotensi terbesar, padankan dengan data izin usaha dan izin pengambilan air, lalu kunjungi secara bertahap.`; }, title: 'Skenario ekstensifikasi bertahap: mendaftarkan perusahaan satu per satu',
      sub: 'Perusahaan didaftarkan berurutan dari potensi belum terdaftar terbesar. Peta = sisa potensi per wilayah (memudar saat tertangkap); kurva = persentase potensi yang tertangkap.',
      frames: ['Awal'].concat(tgt.map((r, k) => `${k + 1}. ${r.nama}`)), interval: 380,
      events: [5, 10, 20, 50].filter(k => k < tgt.length).map(k => ({ i: k, label: `${k} perusahaan pertama`, short: 'Top ' + k })),
      stageHTML: `<div class="anim-split map"><div><p class="anim-sublab">Sisa potensi belum terdaftar per wilayah</p><div class="map-svg" id="papMap"></div><div id="papLeg"></div></div><div><p class="anim-sublab">Kurva potensi tertangkap</p><div class="anim-chart"><canvas id="papCurve"></canvas></div></div></div>`,
      init() {
        document.getElementById('papLeg').innerHTML = BK.rampLegend(dom[0], dom[1], v => fmt.rp(v, 0));
        const ch = BK.chart('papCurve', lineCfg(['0'].concat(tgt.map((r, k) => String(k + 1))), [{ label: '% potensi tertangkap', data: [], borderColor: th.series[0], backgroundColor: th.series[0] + '30', fill: true, pointRadius: 0 }],
          { animation: false, scales: { y: { min: 0, max: 1 }, x: { title: { display: true, text: 'Jumlah perusahaan didaftarkan' }, ticks: { maxTicksLimit: 10 } } }, plugins: { legend: { display: false } } }), { y: 'pct' });
        return { ch };
      },
      draw(i, c) {
        const done = tgt.slice(0, i), cap = i ? cum[i - 1] : 0;
        const rem = new Map(); wilAll.forEach((v, k) => rem.set(k, v - S.sum(done.filter(r => r.wil === k), gap)));
        BK.hexMapUpdate('papMap', rem, { fmtFn: v => fmt.rp(v, 0), domain: dom, title: 'Sisa potensi' });
        c.ch.data.datasets[0].data = [0].concat(cum.map((v, k) => k < i ? v / totGap : null)); c.ch.update('none');
        const r = tgt[i - 1];
        const n80 = cum.findIndex(v => v / totGap >= 0.8) + 1;
        return {
          stats: [['Perusahaan didaftarkan', `${i} / ${tgt.length}`], ['Potensi tertangkap', cap, v => fmt.rp(v)], ['Persentase', fmt.pct(cap / totGap)], ['Sisa potensi', totGap - cap, v => fmt.rp(v)], ['Kendaraan plat luar', fmt.int(S.sum(done, x => x.plat))]],
          speak: i === 0 ? `Sebanyak ${tgt.length} perusahaan memiliki potensi belum terdaftar senilai ${fmt.rp(totGap)} per tahun.` : i === n50i ? `Setelah ${i} perusahaan, separuh potensi sudah tertangkap, yaitu ${fmt.rp(cap)}.` : i === n80i ? `Setelah ${i} perusahaan, delapan puluh persen potensi sudah tertangkap. Sisa perusahaan hanya menyumbang ${fmt.rp(totGap - cap)}.` : i === tgt.length ? `Seluruh ${tgt.length} perusahaan sudah didaftarkan, menangkap ${fmt.rp(totGap)} per tahun.` : `Perusahaan ke-${i}, ${r.nama} dari sektor ${r.sektor} di ${r.wil}, menambah ${fmt.rp(gap(r))}. Total tertangkap ${fmt.pct(cap / totGap)}.`,
          caption: r ? `<b>${esc(r.nama)}</b> (${esc(r.sektor)}, ${esc(r.wil)}) didaftarkan: +${fmt.rp(gap(r))}${!r.regPab && r.pab > 0 ? ' PAB' : ''}${!r.regPap && r.pap > 0 ? ' & PAP' : ''}. Cukup <b>${n80} perusahaan</b> pertama untuk menangkap 80% potensi — fokus pendataan pada daftar teratas.` : `${tgt.length} perusahaan memiliki potensi belum terdaftar senilai <b>${fmt.rp(totGap)}</b> per tahun.`
        };
      }
    });
    BK.insertAnim(main, card);
  };

  /* ============ 10. REALISASI — capaian YTD per jenis ============ */
  BK.ANIM.realisasi = (main) => {
    const db = BK.db, R = db.real; if (!R.length) return;
    const ry = BK.state.ry, months = S.uniq(R, 'bulan').filter(m => !ry || m.startsWith(ry)).sort(), jenis = S.uniq(R, 'jenis'), th = BK.theme();
    const col = j => th.series[jenis.indexOf(j) % 8];
    const ytd = (j, m) => { const y = m.slice(0, 4); const rs = R.filter(r => (!j || r.jenis === j) && r.bulan.startsWith(y) && r.bulan <= m); return { re: S.sum(rs, r => r.real), tg: S.sum(rs, r => r.target) }; };
    const maxCap = Math.max(...months.flatMap(m => jenis.map(j => { const x = ytd(j, m); return x.re / x.tg; })));
    const card = BK.animCard({
      id: 'rl',
      intro: 'Animasi ini membandingkan capaian kumulatif setiap jenis pajak terhadap target dari bulan ke bulan. Garis tegak putus-putus adalah batas seratus persen. Batang yang melewatinya berarti sudah di atas target, sedangkan batang pucat masih di bawah target. Grafik di sebelah kanan menunjukkan realisasi dan target kumulatif seluruh jenis pajak.',
      outro: () => { const m = months[months.length - 1]; const items = jenis.map(j => { const x = ytd(j, m); return { j, v: x.re / x.tg }; }); const all = ytd(null, m); const under = items.filter(x => x.v < 1).sort((a, b) => a.v - b.v); return `Kesimpulan. Pada ${fmt.month(m)}, capaian kumulatif seluruh jenis pajak ${fmt.pct(all.re / all.tg)}. ${under.length ? `Jenis yang masih di bawah target: ${under.map(x => `${x.j} ${fmt.pct(x.v)}`).join(', ')}.` : 'Seluruh jenis pajak sudah di atas target.'} Rekomendasi. Susun rencana aksi khusus untuk jenis pajak yang tertinggal, dan gunakan pola musiman dalam menetapkan target bulanan.`; }, title: 'Capaian kumulatif per jenis pajak: siapa yang di atas target?',
      sub: 'Kiri: capaian kumulatif tahun berjalan (realisasi ÷ target); garis putus = 100%. Kanan: realisasi vs target kumulatif seluruh jenis. Mengikuti pilihan tahun di halaman.',
      frames: months.map(fmt.month), interval: 1100, events: progEvents(months),
      stageHTML: `<div class="anim-split"><div><p class="anim-sublab">Capaian kumulatif tahun berjalan</p><div id="rlRace"></div></div><div><p class="anim-sublab">Kumulatif realisasi vs target</p><div class="anim-chart"><canvas id="rlLine"></canvas></div></div></div>`,
      init() {
        const race = BK.race(document.getElementById('rlRace'), { fmt: v => fmt.pct(v), rowH: 34, fixedMax: maxCap * 1.03, ref: { v: 1, label: 'Target 100%' }, colorOf: (k, it) => it.v >= 1 ? col(k) : col(k) + '88' });
        const cumR = months.map(m => ytd(null, m));
        const ch = BK.chart('rlLine', lineCfg(months.map(fmt.month), [{ label: 'Realisasi kumulatif', data: [], borderColor: th.series[0], backgroundColor: th.series[0] + '30', fill: true, pointRadius: 2 }, { label: 'Target kumulatif', data: [], borderColor: th.text2, borderDash: [5, 4], backgroundColor: th.text2, pointRadius: 0 }], { scales: { y: { min: 0, max: Math.max(...cumR.map(x => Math.max(x.re, x.tg))) * 1.05 } } }), { y: 'rp' });
        return { race, ch, cumR };
      },
      draw(i, c) {
        const m = months[i];
        const items = jenis.map(j => { const x = ytd(j, m); return { k: j, v: x.re / x.tg, sub: fmt.rp(x.re, 1) }; });
        c.race.update(items);
        c.ch.data.datasets[0].data = c.cumR.map((x, k) => k <= i ? x.re : null); c.ch.data.datasets[1].data = c.cumR.map((x, k) => k <= i ? x.tg : null); c.ch.update();
        const all = c.cumR[i], under = items.filter(x => x.v < 1).sort((a, b) => a.v - b.v);
        return {
          stats: [['Realisasi kumulatif', all.re, v => fmt.rp(v)], ['Target kumulatif', all.tg, v => fmt.rp(v)], ['Capaian', fmt.pct(all.re / all.tg)], ['Jenis ≥ target', `${items.length - under.length} / ${items.length}`], ['Selisih', all.re - all.tg, v => (v >= 0 ? '+' : '') + fmt.rp(v)]],
          caption: under.length ? `Di bawah target: ${under.map(x => `<b>${esc(x.k)}</b> (${fmt.pct(x.v)})`).join(', ')}. ${m.endsWith('-01') ? 'Awal tahun — capaian kumulatif masih sangat dipengaruhi satu bulan.' : ''}` : `Seluruh jenis pajak <b>di atas target</b> kumulatif per ${fmt.month(m)}.`
        };
      }
    });
    BK.insertAnim(main, card);
  };
})();
