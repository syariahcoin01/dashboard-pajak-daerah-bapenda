/* =========================================================
   clean.js — model data, pipeline pembersihan wp_pkb_kotor,
   audit aturan bisnis & regulasi.
   ========================================================= */
'use strict';
(function () {
  const { stats: S, parseDateAny, dayDiff } = BK;

  const DIGITAL = new Set(['E-Samsat', 'QRIS', 'Mobile Banking Bank Daerah', 'Samsat Digital Nasional']);
  const JENIS_MAP = { 'r2': 'Sepeda Motor', 'motor': 'Sepeda Motor', 'sepeda motor': 'Sepeda Motor', 'mobil': 'Mobil Penumpang', 'mobil penumpang': 'Mobil Penumpang', 'truck': 'Mobil Barang/Truk', 'truk': 'Mobil Barang/Truk', 'mobil barang/truk': 'Mobil Barang/Truk', 'bus': 'Bus' };
  const BOBOT = { 'Sepeda Motor': 1, 'Mobil Penumpang': 1.05, 'Bus': 1.05, 'Mobil Barang/Truk': 1.3 };
  BK.DIGITAL = DIGITAL;

  const titleCase = s => String(s).toLowerCase().replace(/\s+/g, ' ').trim().replace(/(^|\s)\S/g, c => c.toUpperCase());
  function normNopol(s) {
    if (s == null) return { v: null, ok: false };
    const raw = String(s); const t = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = t.match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
    if (!m) return { v: raw.trim(), ok: false };
    return { v: [m[1], m[2], m[3]].filter(Boolean).join(' '), ok: true };
  }
  function normWil(s, known) {
    if (s == null) return null;
    let t = String(s).replace(/^\s*(wil\.?|wilayah|kab\.?|kota)\s*/i, '');
    t = titleCase(t);
    if (known && !known.has(t)) { // pencocokan longgar
      const k = [...known].find(x => x.toLowerCase().replace(/\s/g, '') === t.toLowerCase().replace(/\s/g, ''));
      if (k) t = k;
    }
    return t;
  }

  /* ---------- Kamus wilayah ---------- */
  function buildKamus(rows) {
    const wilToUppd = new Map(), uppdToWil = new Map();
    (rows || []).forEach(r => {
      const w = String(r.wilayah || '').trim(); if (!w) return;
      const us = String(r.uppd || '').split(',').map(x => x.trim()).filter(Boolean);
      wilToUppd.set(w, us); us.forEach(u => uppdToWil.set(u, w));
    });
    return { wilToUppd, uppdToWil, wilayah: new Set(wilToUppd.keys()) };
  }

  /* ---------- Normalisasi baris PKB (data bersih) ---------- */
  function enrichPKB(rows, refDate) {
    return rows.map(r => {
      const o = Object.assign({}, r);
      ['tahun_buat', 'njkb', 'bobot', 'tarif_pkb', 'lama_tunggak_tahun', 'pokok_pkb', 'pokok_setelah_insentif', 'opsen_pkb', 'denda'].forEach(k => o[k] = BK.num(r[k]));
      o.tgl_jt = parseDateAny(r.tgl_jatuh_tempo).iso;
      o.tgl_by = parseDateAny(r.tgl_bayar).iso;
      o.umur = o.tahun_buat ? (+refDate.slice(0, 4) - o.tahun_buat) : null;
      o.menunggak = r.status_bayar === 'Menunggak';
      o.lunas = r.status_bayar === 'Lunas';
      o.piutang = o.menunggak ? (o.pokok_setelah_insentif || 0) + (o.opsen_pkb || 0) + (o.denda || 0) : 0;
      o.insentif_rp = (o.pokok_pkb || 0) - (o.pokok_setelah_insentif || 0);
      o.digital = r.kanal_bayar ? DIGITAL.has(r.kanal_bayar) : null;
      o.late = (o.tgl_by && o.tgl_jt) ? dayDiff(o.tgl_by, o.tgl_jt) : null;
      o.bulan_bayar = o.tgl_by ? o.tgl_by.slice(0, 7) : null;
      o.bulan_jt = o.tgl_jt ? o.tgl_jt.slice(0, 7) : null;
      return o;
    });
  }

  /* ---------- Definisi aturan kualitas data ---------- */
  const RULES = [
    { id: 'R01', dim: 'Keunikan', col: 'id_objek / nik_hash', rule: 'Rekaman duplikat (ID bersufiks "D" atau kombinasi NIK-hash + nopol kembar)', action: 'Hapus' },
    { id: 'R02', dim: 'Validitas', col: 'nopol', rule: 'Format nomor polisi tidak baku (huruf kecil, tanpa spasi, tanda hubung, spasi ganda)', action: 'Perbaiki → "XZ 1234 AB"' },
    { id: 'R03', dim: 'Konsistensi', col: 'nama_pemilik', rule: 'Kapitalisasi nama WP pribadi tidak seragam (HURUF BESAR/kecil semua); nama badan/instansi (PT, CV, RSUD) dibiarkan', action: 'Perbaiki → Title Case' },
    { id: 'R04', dim: 'Konsistensi', col: 'kab_kota', rule: 'Variasi penulisan wilayah (prefiks "Wil.", huruf besar, spasi berlebih)', action: 'Perbaiki → nama baku kamus_wilayah' },
    { id: 'R05', dim: 'Konsistensi', col: 'jenis_kendaraan', rule: 'Sinonim/singkatan kategori (R2, MOBIL, Truck)', action: 'Perbaiki → kategori baku' },
    { id: 'R06', dim: 'Validitas', col: 'tgl_jatuh_tempo', rule: 'Format tanggal campuran (YYYY/MM/DD, DD/MM/YYYY, DD-MM-YY, DD Mon YYYY)', action: 'Perbaiki → ISO 8601' },
    { id: 'R07', dim: 'Validitas', col: 'tahun_buat', rule: 'Tahun pembuatan tidak masuk akal (mis. 199 — digit terpotong)', action: 'Tandai & kosongkan (perlu verifikasi BPKB/STNK)' },
    { id: 'R08', dim: 'Kelengkapan', col: 'njkb', rule: 'NJKB bernilai 0 padahal pokok PKB terisi', action: 'Pulihkan: NJKB = pokok ÷ (bobot × tarif)' },
    { id: 'R09', dim: 'Akurasi', col: 'njkb', rule: 'NJKB pencilan ±1.000× median merek/tipe (salah satuan/ketik)', action: 'Perbaiki ÷ 1.000 (dicek ulang dengan pokok)' },
    { id: 'R10', dim: 'Konsistensi', col: 'kab_kota ↔ uppd', rule: 'Pasangan wilayah–UPPD tidak sesuai kamus_wilayah', action: 'Tandai' },
    { id: 'R11', dim: 'Konsistensi', col: 'bobot ↔ jenis_kendaraan', rule: 'Bobot tidak sesuai jenis kendaraan (motor 1,0; penumpang/bus 1,05; barang 1,3)', action: 'Tandai' },
    { id: 'R12', dim: 'Akurasi', col: 'pokok_pkb', rule: 'Pokok ≠ NJKB × bobot × tarif (setelah NJKB diperbaiki)', action: 'Tandai' },
    { id: 'R13', dim: 'Validitas', col: 'tgl_bayar', rule: 'Format tanggal bayar tidak baku', action: 'Perbaiki → ISO 8601' },
    { id: 'R14', dim: 'Kelengkapan', col: 'tgl_bayar / kanal_bayar', rule: 'Status Lunas tanpa tanggal/kanal bayar, atau sebaliknya', action: 'Tandai' }
  ];
  BK.DQ_RULES = RULES;

  /* ---------- Pipeline pembersihan ---------- */
  function runCleaning(dirty, kamus, key) {
    const log = [];
    const L = (rule, r, col, before, after) => log.push({ rule, id: r.id_objek, col, before: before == null ? '' : String(before), after: after == null ? '' : String(after) });
    const known = kamus.wilayah;
    const rawUnique = {};
    ['kab_kota', 'jenis_kendaraan', 'nopol', 'tgl_jatuh_tempo'].forEach(c => rawUnique[c] = new Set(dirty.map(r => r[c])).size);

    // R01 — duplikat
    const ids = new Set(dirty.map(r => r.id_objek));
    const kept = [], removed = [];
    const seen = new Set();
    for (const r of dirty) {
      const id = String(r.id_objek || '');
      const baseDup = /D$/.test(id) && ids.has(id.slice(0, -1));
      const sig = (r.nik_hash || '') + '|' + normNopol(r.nopol).v;
      if (baseDup || seen.has(sig)) { removed.push(r); L('R01', r, 'id_objek', id, 'dihapus'); continue; }
      seen.add(sig); kept.push(r);
    }

    // median NJKB per merek (data valid > 0) untuk deteksi pencilan
    const medByMerek = new Map();
    S.groupBy(kept.filter(r => BK.num(r.njkb) > 0), 'merek_tipe').forEach((rs, k) => medByMerek.set(k, S.median(rs.map(x => +x.njkb))));

    const refYear = 2026;
    const out = kept.map(r0 => {
      const r = Object.assign({}, r0);
      // R02
      const np = normNopol(r.nopol);
      if (np.v !== r.nopol) { L('R02', r, 'nopol', r.nopol, np.v); r.nopol = np.v; }
      // R03
      if (r.nama_pemilik && r.jenis_pemilik === 'Pribadi' && (r.nama_pemilik === r.nama_pemilik.toLowerCase() || r.nama_pemilik === r.nama_pemilik.toUpperCase())) { const t = titleCase(r.nama_pemilik); if (t !== r.nama_pemilik) { L('R03', r, 'nama_pemilik', r.nama_pemilik, t); r.nama_pemilik = t; } }
      // R04
      const w = normWil(r.kab_kota, known);
      if (w !== r.kab_kota) { L('R04', r, 'kab_kota', r.kab_kota, w); r.kab_kota = w; }
      // R05
      const jk = JENIS_MAP[String(r.jenis_kendaraan || '').trim().toLowerCase()] || r.jenis_kendaraan;
      if (jk !== r.jenis_kendaraan) { L('R05', r, 'jenis_kendaraan', r.jenis_kendaraan, jk); r.jenis_kendaraan = jk; }
      // R06
      const d = parseDateAny(r.tgl_jatuh_tempo);
      if (d.iso && d.iso !== r.tgl_jatuh_tempo) { L('R06', r, 'tgl_jatuh_tempo', r.tgl_jatuh_tempo, d.iso + ' (' + d.fmt + ')'); r.tgl_jatuh_tempo = d.iso; }
      // R13
      if (r.tgl_bayar) { const b = parseDateAny(r.tgl_bayar); if (b.iso && b.iso !== r.tgl_bayar) { L('R13', r, 'tgl_bayar', r.tgl_bayar, b.iso); r.tgl_bayar = b.iso; } }
      // R07
      const th = BK.num(r.tahun_buat);
      if (th == null || th < 1950 || th > refYear + 1) { L('R07', r, 'tahun_buat', r.tahun_buat, '(kosong — verifikasi)'); r.tahun_buat = null; r._tahun_invalid = true; }
      // R08 & R09
      let nj = BK.num(r.njkb); const bobot = BK.num(r.bobot), tarif = BK.num(r.tarif_pkb), pokok = BK.num(r.pokok_pkb);
      if ((nj === 0 || nj == null) && pokok > 0 && bobot && tarif) {
        const rec = Math.round(pokok / (bobot * tarif) / 1000) * 1000; L('R08', r, 'njkb', nj, rec); r.njkb = rec; nj = rec;
      } else {
        const med = medByMerek.get(r.merek_tipe);
        if (med && nj / med > 50) { const fx = Math.round(nj / 1000); L('R09', r, 'njkb', nj, fx); r.njkb = fx; nj = fx; }
      }
      // R10
      const wu = kamus.wilToUppd.get(r.kab_kota);
      if (wu && r.uppd && !wu.includes(r.uppd)) L('R10', r, 'kab_kota↔uppd', r.kab_kota + ' / ' + r.uppd, 'periksa');
      // R11
      if (BOBOT[r.jenis_kendaraan] != null && bobot !== BOBOT[r.jenis_kendaraan]) L('R11', r, 'bobot', bobot, BOBOT[r.jenis_kendaraan]);
      // R12
      if (nj && bobot && tarif && pokok != null && Math.abs(Math.round(nj * bobot * tarif) - pokok) > 1) L('R12', r, 'pokok_pkb', pokok, Math.round(nj * bobot * tarif));
      // R14
      const lunas = r.status_bayar === 'Lunas';
      if ((lunas && (!r.tgl_bayar || !r.kanal_bayar)) || (!lunas && (r.tgl_bayar || r.kanal_bayar))) L('R14', r, 'tgl_bayar/kanal', r.status_bayar, 'periksa');
      return r;
    });

    // ringkasan per aturan
    const byRule = S.countBy(log, 'rule');
    const rowsAffected = new Map(); log.forEach(l => { if (!rowsAffected.has(l.rule)) rowsAffected.set(l.rule, new Set()); rowsAffected.get(l.rule).add(l.id); });
    const ruleSummary = RULES.map(R => {
      const ex = log.find(l => l.rule === R.id);
      return Object.assign({}, R, { n: byRule.get(R.id) || 0, rows: rowsAffected.get(R.id) ? rowsAffected.get(R.id).size : 0, ex: ex ? `${ex.before} → ${ex.after}` : '' });
    });
    const rowsWithIssue = new Set(log.map(l => l.id)).size;
    const cleanUnique = {};
    ['kab_kota', 'jenis_kendaraan'].forEach(c => cleanUnique[c] = new Set(out.map(r => r[c])).size);

    // Validasi terhadap kunci jawaban (ID yang sama)
    let accuracy = null;
    if (key && key.length) {
      const km = new Map(key.map(r => [r.id_objek, r]));
      const rawMap = new Map(kept.map(r => [r.id_objek, r]));
      const common = out.filter(r => km.has(r.id_objek));
      const cols = ['nopol', 'nama_pemilik', 'kab_kota', 'jenis_kendaraan', 'tgl_jatuh_tempo', 'tgl_bayar', 'tahun_buat', 'njkb', 'pokok_pkb', 'status_bayar', 'kanal_bayar', 'denda'];
      const eq = (a, b) => (a == null && b == null) || (a != null && b != null && (typeof b === 'number' ? Math.abs(+a - b) <= Math.max(1, Math.abs(b) * 1e-9) : String(a) === String(b)));
      accuracy = cols.map(c => {
        let before = 0, after = 0;
        for (const r of common) { const k = km.get(r.id_objek)[c]; if (eq(rawMap.get(r.id_objek)[c], k)) before++; if (eq(r[c], k)) after++; }
        return { col: c, n: common.length, before: before / common.length, after: after / common.length, sisa: common.length - after };
      });
      accuracy.common = common.length;
      accuracy.keyOnly = key.length - common.length;
    }
    return { out, removed, log, ruleSummary, rowsWithIssue, rawUnique, cleanUnique, accuracy, nIn: dirty.length };
  }

  /* ---------- Audit aturan bisnis & regulasi (data bersih) ---------- */
  function auditBusiness(pkb, kamus, refDate) {
    const A = [];
    const add = (id, kategori, uraian, rows, nilai, rujukan, sev) => A.push({ id, kategori, uraian, n: rows.length, nilai, rujukan, sev, rows });
    const pokokErr = pkb.filter(r => r.njkb && Math.abs(Math.round(r.njkb * r.bobot * r.tarif_pkb) - r.pokok_pkb) > 1);
    add('B01', 'Rumus', 'Pokok PKB = NJKB × bobot × tarif', pokokErr, null, 'Perda Kalsel 1/2024 (dasar pengenaan)', pokokErr.length ? 'crit' : 'good');
    const insErr = pkb.filter(r => Math.abs(r.pokok_setelah_insentif - Math.round(r.pokok_pkb * 0.75)) > 1);
    add('B02', 'Rumus', 'Pokok setelah insentif = 75% × pokok (diskon 25%)', insErr, null, 'Kepgub Kalsel 2025: diskon pokok PKB 25%', insErr.length ? 'crit' : 'good');
    const opsErr = pkb.filter(r => Math.abs(r.opsen_pkb - Math.round(r.pokok_setelah_insentif * 0.66)) > 1);
    add('B03', 'Rumus', 'Opsen PKB = 66% × PKB terutang (setelah insentif)', opsErr, null, 'UU 1/2022 (HKPD) Pasal 83', opsErr.length ? 'crit' : 'good');
    const capRows = pkb.filter(r => r.menunggak && r.pokok_setelah_insentif > 0 && r.denda / r.pokok_setelah_insentif > 0.2400001);
    const excess = S.sum(capRows, r => r.denda - 0.24 * r.pokok_setelah_insentif);
    add('B04', 'Regulasi', 'Denda melebihi batas sanksi bunga 1%/bulan maks. 24 bulan (≤ 24% pokok)', capRows, excess, 'PP 35/2023 (KUP daerah)', capRows.length ? 'crit' : 'good');
    const lateNoDenda = pkb.filter(r => r.lunas && r.late > 0 && !r.denda);
    add('B05', 'Regulasi', 'Lunas melewati jatuh tempo tetapi denda = 0', lateNoDenda, null, 'PP 35/2023 — bunga dihitung sejak jatuh tempo (bagian bulan = 1 bulan)', lateNoDenda.length ? 'warn' : 'good');
    const tarifPribadi = pkb.filter(r => r.jenis_pemilik !== 'Dinas' && r.tarif_pkb < 0.012);
    add('B06', 'Konsistensi', 'Tarif 0,5% dipakai objek non-Dinas (Pribadi/Badan)', tarifPribadi, S.sum(tarifPribadi, r => r.njkb * r.bobot * 0.012 - r.pokok_pkb), 'Perda Kalsel 1/2024 — tarif bervariasi menurut peruntukan', tarifPribadi.length ? 'warn' : 'good');
    const insNonPribadi = pkb.filter(r => r.jenis_pemilik !== 'Pribadi' && r.insentif_rp > 0);
    add('B07', 'Kebijakan', 'Diskon 25% juga diterapkan ke kendaraan Badan/Dinas', insNonPribadi, S.sum(insNonPribadi, r => r.insentif_rp), 'Kepgub Kalsel 2025: diskon untuk kepemilikan kendaraan pribadi', insNonPribadi.length ? 'serious' : 'good');
    const wuErr = pkb.filter(r => { const u = kamus.wilToUppd.get(r.kab_kota); return u && !u.includes(r.uppd); });
    add('B08', 'Referensi', 'Pasangan wilayah–UPPD sesuai kamus_wilayah', wuErr, null, 'Sheet kamus_wilayah', wuErr.length ? 'crit' : 'good');
    const future = pkb.filter(r => r.tgl_by && r.tgl_by > refDate);
    add('B09', 'Validitas', `Tanggal bayar sesudah tanggal posisi data (${BK.fmt.date(refDate)})`, future, null, 'Uji kewajaran tanggal', future.length ? 'warn' : 'good');
    const stErr = pkb.filter(r => (r.lunas && r.lama_tunggak_tahun > 0) || (r.menunggak && !(r.lama_tunggak_tahun > 0)));
    add('B10', 'Konsistensi', 'Status bayar selaras dengan lama tunggakan', stErr, null, 'Logika status', stErr.length ? 'warn' : 'good');
    const nonAktifTunggak = pkb.filter(r => r.status_objek !== 'Aktif' && r.menunggak);
    add('B11', 'Penagihan', 'Objek non-aktif (hilang/rusak/lelang/hibah/ditarik) masih tercatat menunggak', nonAktifTunggak, S.sum(nonAktifTunggak, r => r.piutang), 'Pemutakhiran data objek / penghapusan piutang', nonAktifTunggak.length ? 'serious' : 'good');
    const luar = pkb.filter(r => r.provinsi_alamat && r.provinsi_alamat !== 'XYZ');
    add('B12', 'Informasi', 'Pemilik beralamat di luar provinsi (indikasi perlu mutasi/konfirmasi alamat)', luar, S.sum(luar, r => r.piutang), 'Pemutakhiran domisili WP', 'neutral');
    return A;
  }

  /* ---------- Model utama ---------- */
  BK.buildModel = (raw) => {
    const sh = raw.sheets;
    const pick = (...names) => { for (const n of names) if (sh[n]) return sh[n]; const k = Object.keys(sh).find(x => names.some(n => x.toLowerCase().includes(n.toLowerCase()))); return k ? sh[k] : null; };
    const db = { raw, source: raw.source, order: raw.order };
    db.readme = pick('README') || [];
    db.kamus = buildKamus(pick('kamus_wilayah'));
    const dirty = pick('wp_pkb_kotor');
    const keyRaw = pick('wp_pkb_bersih');
    db.trx = (pick('transaksi_harian') || []).map(r => ({ tanggal: parseDateAny(r.tanggal).iso, n: BK.num(r.jumlah_transaksi), nilai: BK.num(r.nilai_pkb_rp), program: r.program, patuh: BK.num(r.pembayar_kembali_patuh) })).filter(r => r.tanggal).sort((a, b) => a.tanggal < b.tanggal ? -1 : 1);
    db.trx.forEach(r => { r.bulan = r.tanggal.slice(0, 7); r.dow = new Date(r.tanggal + 'T00:00:00Z').getUTCDay(); r.tiket = r.n ? r.nilai / r.n : null; r.rate = r.n ? r.patuh / r.n : null; });
    db.wapu = (pick('pbbkb_wapu') || []).map(r => ({ bulan: String(r.bulan).slice(0, 7), wapu: r.wapu, sektor: r.sektor, vol: BK.num(r.volume_kl), nilai: BK.num(r.nilai_jual_rp), tarif: BK.num(r.tarif), pbbkb: BK.num(r.pbbkb_rp) }));
    db.pap = (pick('potensi_pap_pab') || []).map(r => ({ id: r.id_perusahaan, nama: r.nama, sektor: r.sektor, wil: r.kab_kota, alat: BK.num(r.jumlah_alat_berat), nja: BK.num(r.nilai_jual_alat_berat), pab: BK.num(r.potensi_pab), npa: BK.num(r.nilai_perolehan_air_tahunan), pap: BK.num(r.potensi_pap), regPab: BK.bool(r.terdaftar_pab), regPap: BK.bool(r.terdaftar_pap), plat: BK.num(r.kendaraan_plat_luar) }));
    db.real = (pick('realisasi_bulanan') || []).map(r => ({ bulan: String(r.bulan).slice(0, 7), tahun: BK.num(r.tahun) || +String(r.bulan).slice(0, 4), jenis: r.jenis_pajak, target: BK.num(r.target_rp), real: BK.num(r.realisasi_rp) }));

    // Tanggal posisi data: sehari sebelum jatuh tempo terawal berstatus "Belum Jatuh Tempo", atau tanggal transaksi terakhir
    const ref1 = keyRaw ? keyRaw.filter(r => r.status_bayar === 'Belum Jatuh Tempo').map(r => parseDateAny(r.tgl_jatuh_tempo).iso).filter(Boolean).sort()[0] : null;
    let refDate = ref1 ? new Date(Date.parse(ref1 + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10) : null;
    if (!refDate && db.trx.length) refDate = db.trx[db.trx.length - 1].tanggal;
    db.refDate = refDate || new Date().toISOString().slice(0, 10);

    if (dirty) db.clean = runCleaning(dirty, db.kamus, keyRaw);
    const pkbBase = keyRaw || (db.clean ? db.clean.out : []);
    db.pkbIsKey = !!keyRaw;
    db.pkb = enrichPKB(pkbBase, db.refDate);
    db.audit = auditBusiness(db.pkb, db.kamus, db.refDate);
    db.wilayahList = [...new Set([...db.kamus.wilayah, ...db.pkb.map(r => r.kab_kota)])].filter(Boolean).sort();
    return db;
  };
})();
