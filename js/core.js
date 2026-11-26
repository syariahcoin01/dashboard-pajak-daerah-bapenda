/* =========================================================
   core.js — utilitas data, statistik, format, chart, tabel, peta
   Semua berjalan di sisi klien (tanpa server).
   ========================================================= */
'use strict';
const BK = window.BK = { pages: {}, charts: [], state: {}, db: null };

/* ---------------- Format ---------------- */
const nfID = new Intl.NumberFormat('id-ID');
const fmt = {
  int: v => (v == null || isNaN(v)) ? '–' : nfID.format(Math.round(v)),
  dec: (v, d = 1) => (v == null || isNaN(v)) ? '–' : new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v),
  pct: (v, d = 1) => (v == null || isNaN(v) || !isFinite(v)) ? '–' : fmt.dec(v * 100, d) + '%',
  pp: (v, d = 1) => (v == null || isNaN(v)) ? '–' : (v >= 0 ? '+' : '') + fmt.dec(v * 100, d) + ' pp',
  signPct: (v, d = 1) => (v == null || isNaN(v) || !isFinite(v)) ? '–' : (v >= 0 ? '+' : '') + fmt.dec(v * 100, d) + '%',
  // Rupiah ringkas: rb, jt, M (miliar), T (triliun)
  rp: (v, d) => {
    if (v == null || isNaN(v)) return '–';
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1e12) return s + 'Rp ' + fmt.dec(a / 1e12, d ?? 2) + ' T';
    if (a >= 1e9) return s + 'Rp ' + fmt.dec(a / 1e9, d ?? 2) + ' M';
    if (a >= 1e6) return s + 'Rp ' + fmt.dec(a / 1e6, d ?? 1) + ' jt';
    if (a >= 1e3) return s + 'Rp ' + fmt.dec(a / 1e3, d ?? 0) + ' rb';
    return s + 'Rp ' + fmt.int(a);
  },
  rpFull: v => (v == null || isNaN(v)) ? '–' : 'Rp ' + nfID.format(Math.round(v)),
  num: (v, d = 1) => {
    if (v == null || isNaN(v)) return '–';
    const a = Math.abs(v);
    if (a >= 1e12) return fmt.dec(v / 1e12, d) + ' T';
    if (a >= 1e9) return fmt.dec(v / 1e9, d) + ' M';
    if (a >= 1e6) return fmt.dec(v / 1e6, d) + ' jt';
    if (a >= 1e4) return fmt.dec(v / 1e3, d) + ' rb';
    return nfID.format(Math.round(v * 10) / 10);
  },
  month: ym => {
    if (!ym) return '–';
    const [y, m] = ym.split('-');
    return ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m - 1] + ' ' + y.slice(2);
  },
  date: iso => {
    if (!iso) return '–';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }
};
BK.fmt = fmt;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
BK.esc = esc;

/* ---------------- Tanggal ---------------- */
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
const pad = n => String(n).padStart(2, '0');
function isoOf(y, m, d) {
  if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}
/** Parse berbagai format tanggal → ISO (YYYY-MM-DD). Format dd/mm diasumsikan (konvensi Indonesia). */
function parseDateAny(v) {
  if (v == null || v === '') return { iso: null, fmt: 'kosong' };
  if (v instanceof Date && !isNaN(v)) return { iso: isoOf(v.getFullYear(), v.getMonth() + 1, v.getDate()), fmt: 'date-object' };
  if (typeof v === 'number') { // serial Excel
    const d = new Date(Math.round((v - 25569) * 86400000));
    return { iso: isoOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), fmt: 'serial-excel' };
  }
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/))) return { iso: isoOf(+m[1], +m[2], +m[3]), fmt: 'YYYY-MM-DD' };
  if ((m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/))) return { iso: isoOf(+m[1], +m[2], +m[3]), fmt: 'YYYY/MM/DD' };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return { iso: isoOf(+m[3], +m[2], +m[1]), fmt: 'DD/MM/YYYY' };
  if ((m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{2})$/))) return { iso: isoOf(2000 + +m[3], +m[2], +m[1]), fmt: 'DD-MM-YY' };
  if ((m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/))) return { iso: isoOf(+m[3], +m[2], +m[1]), fmt: 'DD-MM-YYYY' };
  if ((m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3,})[ -](\d{4})$/))) {
    const mo = MON[m[2].slice(0, 3).toLowerCase()];
    return { iso: mo ? isoOf(+m[3], mo, +m[1]) : null, fmt: 'DD Mon YYYY' };
  }
  return { iso: null, fmt: 'tidak dikenal' };
}
BK.parseDateAny = parseDateAny;
const dayDiff = (a, b) => (Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000;
BK.dayDiff = dayDiff;

/* ---------------- Statistik ---------------- */
const S = BK.stats = {
  sum: (a, f) => { let s = 0; for (const x of a) { const v = f ? f(x) : x; if (v != null && !isNaN(v)) s += +v; } return s; },
  mean: (a, f) => { let s = 0, n = 0; for (const x of a) { const v = f ? f(x) : x; if (v != null && !isNaN(v)) { s += +v; n++; } } return n ? s / n : NaN; },
  vals: (a, f) => a.map(f || (x => x)).filter(v => v != null && !isNaN(v)).map(Number),
  quantile(arr, q) {
    const a = [...arr].sort((x, y) => x - y); if (!a.length) return NaN;
    const p = (a.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
    return a[lo] + (a[hi] - a[lo]) * (p - lo);
  },
  median: a => S.quantile(a, .5),
  sd(a) { const m = S.mean(a); if (a.length < 2) return NaN; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); },
  groupBy(rows, key) {
    const m = new Map(); const kf = typeof key === 'function' ? key : r => r[key];
    for (const r of rows) { const k = kf(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    return m;
  },
  countBy(rows, key) { const m = new Map(); const kf = typeof key === 'function' ? key : r => r[key]; for (const r of rows) { const k = kf(r); m.set(k, (m.get(k) || 0) + 1); } return m; },
  uniq: (rows, key) => [...new Set(rows.map(typeof key === 'function' ? key : r => r[key]))],
  /** Welch t-test dua sampel; p-value dua sisi via aproksimasi distribusi t */
  welch(a, b) {
    const ma = S.mean(a), mb = S.mean(b), va = S.sd(a) ** 2, vb = S.sd(b) ** 2, na = a.length, nb = b.length;
    const se = Math.sqrt(va / na + vb / nb), t = (ma - mb) / se;
    const df = (va / na + vb / nb) ** 2 / ((va / na) ** 2 / (na - 1) + (vb / nb) ** 2 / (nb - 1));
    return { t, df, p: 2 * (1 - S.tcdf(Math.abs(t), df)), diff: ma - mb, ci: [ma - mb - 1.96 * se, ma - mb + 1.96 * se] };
  },
  tcdf(t, df) { // via regularized incomplete beta
    const x = df / (df + t * t);
    return 1 - 0.5 * S.ibeta(x, df / 2, 0.5);
  },
  ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const lbeta = S.lgamma(a + b) - S.lgamma(a) - S.lgamma(b);
    const front = Math.exp(Math.log(x) * a + Math.log(1 - x) * b + lbeta);
    if (x < (a + 1) / (a + b + 2)) return front * S.betacf(x, a, b) / a;
    return 1 - front * S.betacf(1 - x, b, a) / b;
  },
  betacf(x, a, b) {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
    for (let m = 1; m <= 200; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  },
  lgamma(z) {
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - S.lgamma(1 - z);
    z -= 1; let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  },
  hhi(shares) { return shares.reduce((s, v) => s + (v * 100) ** 2, 0); },
  gini(vals) {
    const a = [...vals].sort((x, y) => x - y), n = a.length, tot = a.reduce((s, v) => s + v, 0);
    if (!n || !tot) return NaN; let cum = 0; for (let i = 0; i < n; i++) cum += (i + 1) * a[i];
    return (2 * cum) / (n * tot) - (n + 1) / n;
  },
  linreg(ys) { // y = a + b x, x = 0..n-1
    const n = ys.length, xm = (n - 1) / 2, ym = S.mean(ys); let num = 0, den = 0;
    ys.forEach((y, i) => { num += (i - xm) * (y - ym); den += (i - xm) ** 2; });
    const b = num / den; return { a: ym - b * xm, b };
  }
};

/* ---------------- Tema & palet ---------------- */
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
BK.theme = () => {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    dark,
    series: ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--s8'].map(cssVar),
    text: cssVar('--text-primary'), text2: cssVar('--text-secondary'), grid: cssVar('--grid'), axis: cssVar('--axis'),
    surface: cssVar('--surface-1'), neutral: cssVar('--neutral'), mid: cssVar('--div-mid'),
    good: cssVar('--st-good'), warn: cssVar('--st-warning'), serious: cssVar('--st-serious'), crit: cssVar('--st-critical'),
    seq: ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'],
    seqDark: ['#0e3d7e', '#0f4a96', '#1757ac', '#1b64be', '#2370cd', '#257de0', '#338ced', '#519ced', '#6aabf1', '#84b9f3', '#9dc8f7', '#b6d5f8', '#cce3fd'],
    red: ['#fde2e2', '#f9c4c4', '#f4a3a3', '#ee8383', '#ec6464', '#ec4647', '#d43a3b', '#b42324']
  };
};
/** Warna sekuensial (biru) untuk nilai t∈[0,1] — gelap = besar pada tema terang, terang = besar pada tema gelap */
BK.seqColor = (t) => {
  const th = BK.theme(); const ramp = th.dark ? th.seqDark : th.seq;
  if (t == null || isNaN(t)) return th.mid;
  const i = Math.max(0, Math.min(ramp.length - 1, Math.round(t * (ramp.length - 1))));
  return ramp[i];
};
/** Diverging biru↔merah dengan titik tengah abu-abu (nilai v relatif terhadap mid, span) */
BK.divColor = (v, mid, span) => {
  const th = BK.theme();
  if (v == null || isNaN(v)) return th.mid;
  const t = Math.max(-1, Math.min(1, (v - mid) / span));
  const blues = th.dark ? ['#383838', '#0f4a96', '#1b64be', '#257de0', '#519ced'] : ['#efefef', '#b6d5f8', '#84b9f3', '#338ced', '#1b64be'];
  const reds = th.dark ? ['#383838', '#7a2a2b', '#a83536', '#d43a3b', '#eb6263'] : ['#efefef', '#f9c4c4', '#ee8383', '#ec4647', '#b42324'];
  const k = Math.min(4, Math.round(Math.abs(t) * 4));
  return t >= 0 ? blues[k] : reds[k];
};
BK.inkOn = (bg) => { // teks kontras di atas sel berwarna
  const h = bg.replace('#', ''); if (h.length < 6) return cssVar('--text-primary');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#191919' : '#ffffff';
};

/* ---------------- Chart helper ---------------- */
BK.destroyCharts = () => { BK.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); BK.charts = []; };
function applyChartDefaults() {
  const th = BK.theme();
  Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  Chart.defaults.font.size = 12;
  Chart.defaults.color = th.text2;
  Chart.defaults.borderColor = th.grid;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = 350;
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.plugins.legend.labels.boxHeight = 10;
  Chart.defaults.plugins.legend.labels.useBorderRadius = true;
  Chart.defaults.plugins.legend.labels.borderRadius = 3;
  Chart.defaults.plugins.legend.labels.color = th.text2;
  Chart.defaults.plugins.tooltip.backgroundColor = th.surface;
  Chart.defaults.plugins.tooltip.titleColor = th.text;
  Chart.defaults.plugins.tooltip.bodyColor = th.text;
  Chart.defaults.plugins.tooltip.borderColor = th.grid;
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
  Chart.defaults.plugins.tooltip.usePointStyle = true;
  Chart.defaults.elements.bar.borderRadius = 4;
  Chart.defaults.elements.line.borderWidth = 2;
  Chart.defaults.elements.point.radius = 0;
  Chart.defaults.elements.point.hoverRadius = 5;
  Chart.defaults.elements.point.hitRadius = 8;
  Chart.defaults.scale.grid.color = th.grid;
  Chart.defaults.scale.border.color = th.axis;
}
BK.applyChartDefaults = applyChartDefaults;

/**
 * Buat chart. opts.y: formatter sumbu-y ('rp','pct','int','num'), opts.x serupa untuk horizontal.
 */
BK.chart = (canvasOrId, cfg, opts = {}) => {
  const el = typeof canvasOrId === 'string' ? document.getElementById(canvasOrId) : canvasOrId;
  if (!el) return null;
  const F = { rp: v => fmt.rp(v, 1), pct: v => fmt.pct(v, 0), pct1: v => fmt.pct(v, 1), int: v => fmt.int(v), num: v => fmt.num(v) };
  cfg.options = cfg.options || {};
  const o = cfg.options;
  o.responsive = true;
  o.plugins = o.plugins || {};
  o.plugins.tooltip = o.plugins.tooltip || {};
  const vf = F[opts.tip || opts.y || opts.x] || (v => fmt.num(v));
  if (!o.plugins.tooltip.callbacks) o.plugins.tooltip.callbacks = {};
  if (!o.plugins.tooltip.callbacks.label) {
    o.plugins.tooltip.callbacks.label = ctx => {
      const raw = ctx.raw; const v = (raw && typeof raw === 'object') ? (ctx.chart.options.indexAxis === 'y' ? raw.x : raw.y) : raw;
      const pv = (ctx.chart.options.indexAxis === 'y') ? ctx.parsed.x : ctx.parsed.y;
      return ` ${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${vf(pv ?? v)}`;
    };
  }
  if (cfg.type !== 'doughnut' && cfg.type !== 'pie') {
    o.scales = o.scales || {};
    const horiz = o.indexAxis === 'y';
    const valAxis = horiz ? 'x' : 'y';
    o.scales[valAxis] = o.scales[valAxis] || {};
    const fa = F[horiz ? (opts.x || opts.y) : opts.y];
    if (fa) { o.scales[valAxis].ticks = Object.assign({ callback: fa }, o.scales[valAxis].ticks || {}); }
    const catAxis = horiz ? 'y' : 'x';
    o.scales[catAxis] = o.scales[catAxis] || {};
    if (o.scales[catAxis].grid === undefined && cfg.type !== 'scatter') o.scales[catAxis].grid = { display: false };
  }
  if (cfg.type === 'line' && !o.interaction) o.interaction = { mode: 'index', intersect: false };
  // celah 2px warna permukaan antar-segmen/batang (spesifikasi mark)
  if (cfg.type === 'bar') (cfg.data.datasets || []).forEach(ds => { if (ds.borderColor === undefined) { ds.borderColor = BK.theme().surface; ds.borderWidth = ds.borderWidth ?? 1.5; } });
  // Drill-down: klik elemen grafik → callback
  if (opts.onClick) {
    o.onClick = (evt, els, ch) => {
      if (!els || !els.length) return;
      const e0 = els[0];
      opts.onClick({ index: e0.index, datasetIndex: e0.datasetIndex, label: ch.data.labels ? ch.data.labels[e0.index] : null, dsLabel: ch.data.datasets[e0.datasetIndex] ? ch.data.datasets[e0.datasetIndex].label : null, chart: ch });
    };
    o.onHover = (evt, els) => { const t = evt.native && evt.native.target; if (t) t.style.cursor = els && els.length ? 'pointer' : 'default'; };
  }
  const c = new Chart(el, cfg);
  BK.charts.push(c);
  BK.addChartTools(el, opts);
  return c;
};

/** Tombol unduh PNG + penanda drill-down pada kartu grafik */
BK.addChartTools = (canvas, opts = {}) => {
  const card = canvas.closest('.card'); if (!card) return;
  const tools = card.querySelector('.card-tools'); if (!tools) return;
  if (opts.onClick && !card.querySelector('.drill-hint')) {
    tools.insertAdjacentHTML('afterbegin', `<span class="drill-hint" title="${esc(opts.hint || 'Klik elemen grafik untuk memfilter')}">⤵ klik untuk filter</span>`);
  }
  if (tools.querySelector(`[data-png="${canvas.id}"]`)) return;
  const b = document.createElement('button');
  b.className = 'btn icon'; b.dataset.png = canvas.id; b.title = 'Unduh grafik (PNG)';
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 8"/></svg>';
  b.onclick = () => BK.downloadChartPNG(canvas, (card.querySelector('h3') || {}).textContent || canvas.id);
  tools.appendChild(b);
};
BK.downloadChartPNG = (canvas, title) => {
  const th = BK.theme(), pad = 24, head = 40;
  const out = document.createElement('canvas');
  out.width = canvas.width + pad * 2; out.height = canvas.height + pad * 2 + head;
  const g = out.getContext('2d');
  g.fillStyle = th.surface; g.fillRect(0, 0, out.width, out.height);
  const dpr = canvas.width / canvas.clientWidth || 1;
  g.fillStyle = th.text; g.font = `600 ${Math.round(15 * dpr)}px system-ui, sans-serif`; g.fillText(title, pad, pad + 16 * dpr);
  g.drawImage(canvas, pad, pad + head);
  g.fillStyle = th.text2; g.font = `${Math.round(10 * dpr)}px system-ui, sans-serif`;
  g.fillText('Sumber: ' + (BK.db ? BK.db.source : '') + ' · Dashboard Analitik Pajak Daerah', pad, out.height - 8);
  const a = document.createElement('a'); a.href = out.toDataURL('image/png');
  a.download = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60) + '.png';
  document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 300);
};

/* ---------------- Status filter & sinkronisasi URL ---------------- */
BK.STATE_DEFAULTS = {
  f: { wil: '', jenis: '', pemilik: '' },
  wf: { sektor: '', wapu: '', from: '', to: '' },
  pf: { sektor: '' },
  rj: '', ry: '',
  tr: { from: '', to: '' },
  tg: { lama: '', wil: '' },
  kn: { kanal: '' },
  seg: { a: 1, b: 3, c: 5, p: 90 },
  sim: { disk: 25, diskT: 'semua', bunga: 1, cap: 0, t1: 40, t2: 25, t3: 10, t4: 2, porsiUmum: 0, tarifUmum: 5, progHari: 0, progUp: 0 },
  mapMetric: 'kepatuhan'
};
BK.resetState = () => { for (const k in BK.STATE_DEFAULTS) BK.state[k] = JSON.parse(JSON.stringify(BK.STATE_DEFAULTS[k])); };
BK.resetState();
BK.stateToQuery = () => {
  const q = new URLSearchParams(), D = BK.STATE_DEFAULTS;
  for (const k in D) {
    if (typeof D[k] === 'object') { for (const kk in D[k]) { const v = BK.state[k][kk]; if (v !== D[k][kk] && v !== undefined) q.set(k + '.' + kk, v); } }
    else if (BK.state[k] !== D[k]) q.set(k, BK.state[k]);
  }
  return q.toString();
};
BK.queryToState = (qs) => {
  const q = new URLSearchParams(qs), D = BK.STATE_DEFAULTS;
  q.forEach((v, key) => {
    const [k, kk] = key.split('.');
    if (!(k in D)) return;
    if (kk) { if (!(kk in D[k])) return; BK.state[k][kk] = typeof D[k][kk] === 'number' ? (isNaN(+v) ? D[k][kk] : +v) : v; }
    else BK.state[k] = v;
  });
};

/* ---------------- DOM helpers ---------------- */
BK.h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
BK.kpi = (label, value, foot = '', title = '') => `<div class="kpi" title="${esc(title)}"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-foot">${foot}</div></div>`;
BK.card = (id, title, sub = '', body = '', span = 6, extra = '') => `
  <section class="card span-${span}" id="card-${id}">
    <div class="card-head"><div><h3>${title}</h3>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="card-tools">${extra}</div></div>
    ${body}
  </section>`;
BK.chartBox = (id, cls = '') => `<div class="chart-box ${cls}"><canvas id="${id}" role="img" aria-label="grafik"></canvas></div>`;
BK.badge = (txt, kind) => `<span class="badge ${kind}">${esc(txt)}</span>`;
BK.delta = (v, d = 1, invert = false) => {
  if (v == null || isNaN(v) || !isFinite(v)) return '–';
  const good = invert ? v < 0 : v >= 0;
  return `<span class="${good ? 'delta-up' : 'delta-down'}">${v >= 0 ? '▲' : '▼'} ${fmt.dec(Math.abs(v) * 100, d)}%</span>`;
};
BK.toast = (msg, ms = 3200) => { const t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(BK._tt); BK._tt = setTimeout(() => t.style.display = 'none', ms); };
BK.tip = {
  show(html, ev) { const t = document.getElementById('tip'); t.innerHTML = html; t.style.display = 'block'; BK.tip.move(ev); },
  move(ev) { const t = document.getElementById('tip'); const x = Math.min(ev.clientX + 14, innerWidth - t.offsetWidth - 8); const y = Math.min(ev.clientY + 14, innerHeight - t.offsetHeight - 8); t.style.left = x + 'px'; t.style.top = y + 'px'; },
  hide() { document.getElementById('tip').style.display = 'none'; }
};

/* ---------------- CSV export ---------------- */
BK.downloadCSV = (filename, rows, cols) => {
  cols = cols || Object.keys(rows[0] || {});
  const q = v => { if (v == null) return ''; const s = String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [cols.map(c => q(c.label || c.key || c)).join(',')];
  for (const r of rows) lines.push(cols.map(c => q(typeof c === 'string' ? r[c] : (c.csv ? c.csv(r) : r[c.key]))).join(','));
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};

/* ---------------- Tabel interaktif ---------------- */
/**
 * cols: [{key,label,num?:bool, fmt?:fn(v,row)=>html, csv?:fn(row), sort?:fn(row)}]
 * opts: {pageSize, search:true, filename, footer: {key: html}, sortKey, sortDir, maxH}
 */
BK.table = (container, rows, cols, opts = {}) => {
  const el = typeof container === 'string' ? document.getElementById(container) : container;
  if (!el) return;
  const st = { q: '', key: opts.sortKey || null, dir: opts.sortDir || -1, page: 0, size: opts.pageSize || 25 };
  const getV = (r, c) => c.sort ? c.sort(r) : r[c.key];
  el.innerHTML = `
    <div class="tbl-bar">
      ${opts.search !== false ? '<input type="search" placeholder="Cari di tabel…" aria-label="Cari">' : ''}
      <span class="note tbl-count"></span><span style="flex:1"></span>
      ${opts.filename ? '<button class="btn tbl-csv" title="Unduh CSV"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v12M7 11l5 5 5-5M4 20h16"/></svg><span class="lbl">CSV</span></button>' : ''}
    </div>
    <div class="tbl-wrap" ${opts.maxH ? `style="max-height:${opts.maxH}px"` : ''}><table class="tbl"><thead><tr>${cols.map((c, i) => `<th data-i="${i}" class="${c.num ? 'num' : ''}">${c.label}<span class="sort"></span></th>`).join('')}</tr></thead><tbody></tbody>${opts.footer ? `<tfoot><tr>${cols.map(c => `<td class="${c.num ? 'num' : ''}">${opts.footer[c.key] ?? ''}</td>`).join('')}</tr></tfoot>` : ''}</table></div>
    <div class="tbl-pager"></div>`;
  const tbody = el.querySelector('tbody'), pager = el.querySelector('.tbl-pager'), cnt = el.querySelector('.tbl-count');
  function filtered() {
    let r = rows;
    if (st.q) { const q = st.q.toLowerCase(); r = r.filter(x => cols.some(c => String(x[c.key] ?? '').toLowerCase().includes(q))); }
    if (st.key != null) {
      const c = cols[st.key];
      r = [...r].sort((a, b) => { const va = getV(a, c), vb = getV(b, c); if (va == null) return 1; if (vb == null) return -1; return (va > vb ? 1 : va < vb ? -1 : 0) * st.dir; });
    }
    return r;
  }
  function render() {
    const r = filtered(), pages = Math.max(1, Math.ceil(r.length / st.size));
    st.page = Math.min(st.page, pages - 1);
    const slice = r.slice(st.page * st.size, (st.page + 1) * st.size);
    tbody.innerHTML = slice.map(x => `<tr>${cols.map(c => `<td class="${c.num ? 'num' : ''} ${c.wrap ? 'wrap' : ''}">${c.fmt ? c.fmt(x[c.key], x) : esc(x[c.key] ?? '–')}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="note">Tidak ada data.</td></tr>`;
    cnt.textContent = `${fmt.int(r.length)} baris`;
    el.querySelectorAll('th').forEach((th, i) => th.querySelector('.sort').textContent = st.key === i ? (st.dir > 0 ? '▲' : '▼') : '↕');
    pager.innerHTML = pages > 1 ? `<button class="btn" data-p="-1">‹</button> Hal. ${st.page + 1} / ${pages} <button class="btn" data-p="1">›</button>` : '';
  }
  el.querySelectorAll('th').forEach(th => th.addEventListener('click', () => { const i = +th.dataset.i; st.dir = st.key === i ? -st.dir : (cols[i].num ? -1 : 1); st.key = i; render(); }));
  const inp = el.querySelector('input[type=search]'); if (inp) inp.addEventListener('input', () => { st.q = inp.value; st.page = 0; render(); });
  pager.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { st.page += +b.dataset.p; st.page = Math.max(0, st.page); render(); } });
  const csv = el.querySelector('.tbl-csv'); if (csv) csv.addEventListener('click', () => BK.downloadCSV(opts.filename, filtered(), cols.map(c => ({ key: c.key, label: c.csvLabel || c.label.replace(/<[^>]+>/g, ''), csv: c.csv }))));
  render();
};

/* ---------------- Heatmap tabel ---------------- */
/** rowsKeys, colKeys, getVal(r,c), colorFn(v), fmtFn(v) */
BK.heatTable = (container, rowKeys, colKeys, getVal, colorFn, fmtFn, opts = {}) => {
  const el = typeof container === 'string' ? document.getElementById(container) : container;
  const html = `<div class="tbl-wrap" style="max-height:${opts.maxH || 520}px"><table class="tbl heat"><thead><tr><th>${opts.corner || ''}</th>${colKeys.map(c => `<th class="num">${esc(opts.colLabel ? opts.colLabel(c) : c)}</th>`).join('')}${opts.rowTotal ? `<th class="num">${opts.rowTotalLabel || 'Total'}</th>` : ''}</tr></thead><tbody>
  ${rowKeys.map(r => `<tr><th style="position:sticky;left:0;background:var(--surface-2)">${esc(opts.rowLabel ? opts.rowLabel(r) : r)}</th>${colKeys.map(c => { const v = getVal(r, c); const bg = colorFn(v, r, c); return `<td class="cell" style="background:${bg};color:${BK.inkOn(bg)}" data-tip="${esc((opts.rowLabel ? opts.rowLabel(r) : r) + ' · ' + (opts.colLabel ? opts.colLabel(c) : c) + ': ' + fmtFn(v))}">${fmtFn(v, true)}</td>`; }).join('')}${opts.rowTotal ? `<td class="num"><b>${opts.rowTotal(r)}</b></td>` : ''}</tr>`).join('')}
  </tbody></table></div>`;
  el.innerHTML = html;
  el.querySelectorAll('td[data-tip]').forEach(td => {
    td.addEventListener('mouseenter', e => BK.tip.show(esc(td.dataset.tip), e));
    td.addEventListener('mousemove', e => BK.tip.move(e));
    td.addEventListener('mouseleave', BK.tip.hide);
  });
  if (opts.onCell) {
    el.querySelectorAll('tbody tr').forEach((tr, i) => tr.querySelectorAll('td.cell').forEach((td, j) => { td.style.cursor = 'pointer'; td.addEventListener('click', () => { BK.tip.hide(); opts.onCell(rowKeys[i], colKeys[j]); }); }));
  }
};

/* ---------------- Peta skematik heksagon (wilayah fiktif) ---------------- */
// Posisi ilustratif — wilayah dalam data bersifat fiktif, bukan batas administrasi nyata.
BK.HEX_LAYOUT = {
  'Tulip': [1, 0], 'Seruni': [2, 0],
  'Mawar': [0, 1], 'Lavender': [1, 1], 'Kamboja': [2, 1],
  'Gardenia': [0, 2], 'Flamboyan': [1, 2], 'Dahlia': [2, 2], 'Nusa Indah': [3, 2],
  'Melati': [0, 3], 'Kenanga': [1, 3], 'Cempaka': [2, 3],
  'Teratai': [1, 4]
};
/**
 * data: Map/obj wilayah → nilai; fmtFn; onClick(wilayah); selected
 */
BK.hexMap = (container, data, { fmtFn = fmt.num, onClick, selected, title = '', invert = false, extraTip } = {}) => {
  const el = typeof container === 'string' ? document.getElementById(container) : container;
  const names = Object.keys(BK.HEX_LAYOUT);
  // tambahkan wilayah dari data yang tidak ada di layout (unggahan baru)
  const dkeys = data instanceof Map ? [...data.keys()] : Object.keys(data);
  let extraRow = 5, extraCol = 0;
  dkeys.forEach(k => { if (k && !BK.HEX_LAYOUT[k]) { BK.HEX_LAYOUT[k] = [extraCol++, extraRow]; if (extraCol > 3) { extraCol = 0; extraRow++; } } });
  const all = Object.keys(BK.HEX_LAYOUT);
  const get = k => data instanceof Map ? data.get(k) : data[k];
  const vals = all.map(get).filter(v => v != null && !isNaN(v));
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const R = 46, W = Math.sqrt(3) * R, H = 2 * R;
  const maxRow = Math.max(...all.map(k => BK.HEX_LAYOUT[k][1]));
  const vbW = W * 4.6 + 20, vbH = (maxRow + 1) * H * 0.75 + R + 20;
  const pts = (cx, cy) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 30); return `${(cx + R * Math.cos(a)).toFixed(1)},${(cy + R * Math.sin(a)).toFixed(1)}`; }).join(' ');
  let svg = `<svg viewBox="0 0 ${vbW.toFixed(0)} ${vbH.toFixed(0)}" role="img" aria-label="${esc(title)}">`;
  for (const k of all) {
    const [c, r] = BK.HEX_LAYOUT[k];
    const cx = 10 + W / 2 + c * W + (r % 2 ? W / 2 : 0), cy = 10 + R + r * H * 0.75;
    const v = get(k);
    let t = (mx > mn) ? (v - mn) / (mx - mn) : 0.5; if (invert) t = 1 - t;
    const fill = (v == null || isNaN(v)) ? BK.theme().mid : BK.seqColor(0.08 + t * 0.92);
    const ink = BK.inkOn(fill);
    svg += `<g data-k="${esc(k)}"><polygon class="hex ${selected === k ? 'sel' : ''}" points="${pts(cx, cy)}" fill="${fill}"></polygon>
      <text class="hex-label" x="${cx}" y="${cy - 2}" fill="${ink}">${esc(k)}</text>
      <text class="hex-val" x="${cx}" y="${cy + 14}" fill="${ink}">${v == null ? '–' : esc(fmtFn(v))}</text></g>`;
  }
  svg += '</svg>';
  el.innerHTML = svg;
  el.querySelectorAll('g[data-k]').forEach(g => {
    const k = g.dataset.k;
    g.addEventListener('mouseenter', e => BK.tip.show(`<b>${esc(k)}</b><br>${esc(title)}: ${esc(fmtFn(get(k)))}${extraTip ? '<br>' + extraTip(k) : ''}`, e));
    g.addEventListener('mousemove', e => BK.tip.move(e));
    g.addEventListener('mouseleave', BK.tip.hide);
    if (onClick) g.addEventListener('click', () => { BK.tip.hide(); onClick(k); });
  });
  return { mn, mx };
};
BK.rampLegend = (mn, mx, f, invert = false) => {
  const steps = 9; let s = ''; for (let i = 0; i < steps; i++) { let t = i / (steps - 1); s += `<span style="background:${BK.seqColor(0.08 + t * 0.92)}"></span>`; }
  return `<div class="legend-ramp">${s}</div><div class="legend-ends"><span>${invert ? f(mx) : f(mn)}</span><span>${invert ? f(mn) : f(mx)}</span></div>`;
};

/* ---------------- Pemuatan data ---------------- */
/** Dekode workbook tertanam (kolumnar + kamus) → {sheetName: rows[]} */
BK.decodeEmbedded = (wb) => {
  const out = {};
  for (const name of wb.order) {
    const sh = wb.sheets[name]; const rows = new Array(sh.n);
    for (let i = 0; i < sh.n; i++) rows[i] = {};
    for (const h of sh.header) {
      const c = sh.cols[h];
      if (c.d) { for (let i = 0; i < sh.n; i++) rows[i][h] = c.v[i] < 0 ? null : c.d[c.v[i]]; }
      else { for (let i = 0; i < sh.n; i++) rows[i][h] = c.v[i]; }
    }
    out[name] = rows;
  }
  return { sheets: out, order: wb.order, source: wb.source };
};
/** Muat SheetJS secara malas lalu baca file .xlsx dari perangkat */
BK.readXlsxFile = (file) => new Promise((resolve, reject) => {
  const go = () => {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const wb = XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: false, dense: true });
        const sheets = {};
        for (const n of wb.SheetNames) {
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: null, raw: true });
          // normalisasi string 'nan' & spasi kosong
          sheets[n] = rows.map(r => { for (const k in r) { if (r[k] === '' || r[k] === 'nan') r[k] = null; } return r; });
        }
        resolve({ sheets, order: wb.SheetNames, source: file.name });
      } catch (e) { reject(e); }
    };
    fr.onerror = () => reject(fr.error);
    fr.readAsArrayBuffer(file);
  };
  if (window.XLSX) return go();
  const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js'; s.onload = go; s.onerror = () => reject(new Error('Gagal memuat pustaka SheetJS')); document.head.appendChild(s);
});

/* Bool helper untuk kolom True/False dari Excel */
BK.bool = v => v === true || v === 1 || v === 'True' || v === 'TRUE' || v === 'true';
BK.num = v => (v == null || v === '') ? null : (typeof v === 'number' ? v : (isNaN(+v) ? null : +v));
