/* =========================================================
   anim.js — Mesin animasi data: pemutar (play/pause, geser waktu,
   kecepatan, ulang, autoplay saat terlihat), racing bars,
   penghitung bergerak, dan pembaruan peta heksagon.
   ========================================================= */
'use strict';
(function () {
  const { fmt, esc } = BK;
  BK.anims = [];
  BK.stopAnims = () => { BK.anims.forEach(a => a.destroy()); BK.anims = []; };
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Penghitung angka bergerak ---------- */
  BK.tween = (el, to, f, ms = 500) => {
    if (!el) return;
    const from = +el.dataset.v || 0; el.dataset.v = to;
    if (reduced() || !isFinite(from) || from === to) { el.innerHTML = f(to); return; }
    const t0 = performance.now();
    cancelAnimationFrame(el._raf);
    const step = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.innerHTML = f(from + (to - from) * e); if (k < 1) el._raf = requestAnimationFrame(step); };
    el._raf = requestAnimationFrame(step);
  };

  /* ---------- Racing bars (HTML + transisi CSS) ---------- */
  /**
   * opts: { fmt, rowH, maxBars, colorOf(k), ref:{v,label}, fixedMax }
   * update(items:[{k, v, sub?, label?}])
   */
  BK.race = (el, opts = {}) => {
    const rowH = opts.rowH || 30, maxBars = opts.maxBars || 12, f = opts.fmt || fmt.num;
    el.classList.add('race'); el.innerHTML = '<div class="race-ref" hidden><span></span></div>';
    const rows = new Map(); const refEl = el.querySelector('.race-ref');
    return {
      update(items) {
        const sorted = [...items].sort((a, b) => b.v - a.v).slice(0, maxBars);
        const max = opts.fixedMax || Math.max(1e-9, ...sorted.map(x => x.v), opts.ref ? opts.ref.v * 1.08 : 0);
        el.style.height = (sorted.length * rowH + 6) + 'px';
        const keep = new Set(sorted.map(x => x.k));
        rows.forEach((r, k) => { if (!keep.has(k)) { r.el.style.opacity = 0; } });
        sorted.forEach((it, rank) => {
          let r = rows.get(it.k);
          if (!r) {
            const d = document.createElement('div'); d.className = 'race-row';
            d.innerHTML = `<div class="race-lab"></div><div class="race-track"><div class="race-bar"></div><div class="race-val"></div></div>`;
            d.style.transform = `translateY(${sorted.length * rowH}px)`; el.appendChild(d);
            r = { el: d, lab: d.querySelector('.race-lab'), bar: d.querySelector('.race-bar'), val: d.querySelector('.race-val') };
            rows.set(it.k, r);
          }
          r.el.style.opacity = 1; r.el.style.height = rowH + 'px';
          r.el.style.transform = `translateY(${rank * rowH}px)`;
          r.lab.innerHTML = `${esc(it.label || it.k)}${it.sub ? `<small>${it.sub}</small>` : ''}`;
          r.bar.style.width = `calc((100% - 84px) * ${Math.max(0.004, Math.max(0, it.v) / max).toFixed(4)})`;
          r.bar.style.background = opts.colorOf ? opts.colorOf(it.k, it) : BK.theme().series[0];
          BK.tween(r.val, it.v, f, 550);
          r.el.classList.toggle('hl', !!it.hl);
        });
        if (opts.ref) { refEl.hidden = false; refEl.style.left = `calc(var(--race-lab) + (100% - var(--race-lab) - 84px) * ${(opts.ref.v / max).toFixed(4)})`; refEl.querySelector('span').textContent = opts.ref.label || ''; }
      }
    };
  };

  /* ---------- Peta heksagon: perbarui warna tanpa render ulang ---------- */
  BK.hexMapUpdate = (container, data, { fmtFn = fmt.num, domain, title = '', selected } = {}) => {
    const el = typeof container === 'string' ? document.getElementById(container) : container;
    const get = k => data instanceof Map ? data.get(k) : data[k];
    if (!el.querySelector('svg')) BK.hexMap(el, data, { fmtFn, title, selected });
    const [mn, mx] = domain || [Math.min(...[...data.values()]), Math.max(...[...data.values()])];
    el.querySelectorAll('g[data-k]').forEach(g => {
      const k = g.dataset.k, v = get(k);
      const t = (mx > mn) ? Math.max(0, Math.min(1, (v - mn) / (mx - mn))) : 0.5;
      const fill = (v == null || isNaN(v)) ? BK.theme().mid : BK.seqColor(0.08 + t * 0.92);
      const ink = BK.inkOn(fill);
      g.querySelector('polygon').setAttribute('fill', fill);
      g.querySelector('polygon').classList.toggle('sel', selected === k);
      const ts = g.querySelectorAll('text'); ts[0].setAttribute('fill', ink); ts[1].setAttribute('fill', ink); ts[1].textContent = v == null ? '–' : fmtFn(v);
    });
  };

  /* ---------- Kartu pemutar animasi (dengan narasi suara) ---------- */
  /**
   * cfg: { id, title, sub, frames, interval, events, stageHTML, init(stage), draw(i, ctx) → {stats, caption, speak?, speakFull?},
   *        intro: string, outro: () => string, keyFrame?: (i) => bool (narasi hanya di momen penting), autoplay, startAt }
   */
  const SPK = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="wave" d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke-width="2"/><path class="mute" d="M16 9l6 6M22 9l-6 6" fill="none" stroke-width="2"/></svg>';
  BK.animCard = (cfg) => {
    const id = cfg.id, n = cfg.frames.length;
    const vp = BK.voice ? BK.voice.pref : { on: 0, mode: 'ringkas', rate: 1 };
    const html = `<section class="card span-12 anim-card ${vp.on ? 'voice-on' : ''}" id="anim-${id}">
      <div class="card-head"><div><h3><span class="anim-dot"></span>${cfg.title}</h3><div class="sub">${cfg.sub || ''}</div></div>
        <div class="card-tools"><span class="anim-badge">Animasi data</span></div></div>
      <div class="anim-body">
        <div class="anim-stage" id="anim-stage-${id}">${cfg.stageHTML || ''}</div>
        <aside class="anim-side">
          <div class="anim-frame" id="anim-frame-${id}">–</div>
          <div class="anim-prog"><i id="anim-progbar-${id}"></i></div>
          <dl class="anim-stats" id="anim-stats-${id}"></dl>
          <div class="anim-caption" id="anim-cap-${id}" aria-live="polite"></div>
        </aside>
      </div>
      <div class="anim-subtitle" id="anim-subt-${id}" aria-live="polite"><span class="sp">${SPK}</span><span class="tx">${BK.voice && BK.voice.supported ? 'Narasi suara aktif — tekan tombol putar untuk mulai mendengarkan penjelasan.' : 'Peramban ini tidak mendukung narasi suara; penjelasan tetap tampil sebagai teks.'}</span></div>
      <div class="anim-ctl">
        <button class="anim-btn play" id="anim-play-${id}" aria-label="Putar/Jeda" title="Putar / jeda (spasi)"><svg viewBox="0 0 24 24"><path class="ic-play" d="M8 5v14l11-7z"/><path class="ic-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>
        <button class="anim-btn" id="anim-prev-${id}" title="Mundur satu langkah" aria-label="Mundur"><svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zM9.5 12l8.5 6V6z"/></svg></button>
        <button class="anim-btn" id="anim-next-${id}" title="Maju satu langkah" aria-label="Maju"><svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg></button>
        <div class="anim-scrub"><div class="anim-events">${(cfg.events || []).map(e => `<span style="left:${(100 * e.i / Math.max(1, n - 1)).toFixed(2)}%" title="${esc(e.label)}"><b>${esc(e.short || e.label)}</b></span>`).join('')}</div>
          <input type="range" id="anim-range-${id}" min="0" max="${n - 1}" step="1" value="0" aria-label="Posisi waktu"></div>
        <select id="anim-speed-${id}" class="anim-sel" title="Kecepatan animasi"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
        <label class="toggle anim-loop"><input type="checkbox" id="anim-loop-${id}"> Ulang</label>
        <div class="anim-voice">
          <button class="anim-btn voice" id="anim-vo-${id}" title="Narasi suara nyala/mati" aria-label="Narasi suara" aria-pressed="${vp.on ? 'true' : 'false'}">${SPK}</button>
          <div class="seg" role="group" aria-label="Mode narasi"><button data-m="ringkas" class="${vp.mode === 'ringkas' ? 'on' : ''}" title="1–2 kalimat per langkah — cocok untuk demo">Ringkas</button><button data-m="lengkap" class="${vp.mode === 'lengkap' ? 'on' : ''}" title="Termasuk angka di panel samping — cocok untuk belajar mandiri">Lengkap</button></div>
          <select id="anim-rate-${id}" class="anim-sel" title="Kecepatan bicara">${[0.8, 0.9, 1, 1.1, 1.25, 1.4].map(r => `<option value="${r}" ${+vp.rate === r ? 'selected' : ''}>Suara ${String(r).replace('.', ',')}×</option>`).join('')}</select>
        </div>
      </div>
    </section>`;
    return {
      html,
      mount() {
        const $ = s => document.getElementById(s + id);
        const stage = $('anim-stage-'), frameEl = $('anim-frame-'), stats = $('anim-stats-'), cap = $('anim-cap-'), range = $('anim-range-'), play = $('anim-play-'), prog = $('anim-progbar-'), card = $('anim-'), subt = $('anim-subt-');
        if (!stage) return;
        const ctx = cfg.init ? cfg.init(stage) || {} : {};
        let i = 0, playing = false, speed = 1, destroyed = false, runId = 0, introDone = false, silent = false, lastOut = {};
        const V = BK.voice;
        const voiceOn = () => V && V.on;
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const setSub = (t, speaking) => { subt.querySelector('.tx').innerHTML = t; subt.classList.toggle('speaking', !!speaking); };
        const draw = (k, instant) => {
          i = Math.max(0, Math.min(n - 1, k));
          range.value = i; frameEl.textContent = cfg.frames[i]; prog.style.width = (100 * i / Math.max(1, n - 1)) + '%';
          const out = cfg.draw(i, ctx, instant) || {};
          if (out.stats) {
            const keys = out.stats.map(s => s[0]);
            if (keys.join('|') !== stats.dataset.keys) { stats.dataset.keys = keys.join('|'); stats.innerHTML = out.stats.map((s, j) => `<dt>${s[0]}</dt><dd id="anim-st-${id}-${j}"></dd>`).join(''); }
            out.stats.forEach((s, j) => { const e = document.getElementById(`anim-st-${id}-${j}`); if (!e) return; if (typeof s[1] === 'number' && s[2]) BK.tween(e, s[1], s[2], 450); else e.innerHTML = s[1]; });
          }
          if (out.caption != null) cap.innerHTML = out.caption;
          card.querySelectorAll('.anim-events span').forEach((sp, j) => sp.classList.toggle('on', (cfg.events[j] || {}).i <= i));
          lastOut = out;
          return out;
        };
        const plain = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
        const firstSentences = (t, k) => (t.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).slice(0, k).join(' '));
        /** Teks narasi untuk satu langkah sesuai mode */
        const textFor = (k, out) => {
          const label = cfg.frames[k];
          const base = out.speak ? plain(out.speak) : firstSentences(plain(out.caption), 2);
          const lbl = (out.speak || base.includes(label)) ? '' : label + '. ';
          if (V.pref.mode !== 'lengkap') return `${lbl}${base}`;
          const full = out.speakFull ? plain(out.speakFull) : plain(out.caption);
          const st = (out.stats || []).map((s, j) => { const e = document.getElementById(`anim-st-${id}-${j}`); const v = typeof s[1] === 'number' && s[2] ? plain(s[2](s[1])) : plain(s[1]); return `${plain(s[0])}: ${v}`; }).join('. ');
          return `${(out.speakFull || full.includes(label)) ? '' : label + '. '}${out.speak && !out.speakFull ? plain(out.speak) + ' ' : ''}${full} ${st ? 'Rincian angka: ' + st + '.' : ''}`;
        };
        const isKey = k => !cfg.keyFrame || cfg.keyFrame(k);
        const say = async (text, myRun) => {
          if (!voiceOn() || silent) return;
          await V.speak(text, s => { if (myRun === runId) setSub(BK.esc(s), true); });
          if (myRun === runId) subt.classList.remove('speaking');
        };
        async function loop(myRun) {
          // pembuka
          if (voiceOn() && !silent && i === (cfg.startAt || 0) && !introDone && cfg.intro) {
            introDone = true; await say(cfg.intro, myRun); if (myRun !== runId) return;
            if (isKey(i)) { await say(textFor(i, lastOut), myRun); if (myRun !== runId) return; }
          }
          while (playing && myRun === runId && !destroyed) {
            const t0 = performance.now();
            if (i >= n - 1) {
              if (voiceOn() && !silent && cfg.outro) { setSub('<b>Kesimpulan & rekomendasi</b>', true); await say(cfg.outro(), myRun); if (myRun !== runId) return; }
              if (document.getElementById(`anim-loop-${id}`).checked) { introDone = false; draw(0); continue; }
              setPlaying(false); return;
            }
            const out = draw(i + 1);
            if (voiceOn() && !silent && isKey(i)) await say(textFor(i, out), myRun);
            if (myRun !== runId) return;
            const wait = (cfg.interval || 900) / speed - (performance.now() - t0);
            if (wait > 0) await sleep(voiceOn() && !silent && isKey(i) ? Math.min(wait, 350) : wait);
          }
        }
        function setPlaying(v, opts = {}) {
          playing = v; card.classList.toggle('playing', v);
          runId++; if (V) V.cancel(); subt.classList.remove('speaking');
          if (v) {
            silent = !!opts.silent;
            if (i >= n - 1) { draw(0); introDone = false; }
            if (!silent && voiceOn()) setSub('Memulai narasi…', true);
            loop(runId);
          }
        }
        play.onclick = () => { if (playing && silent && voiceOn()) { silent = false; setPlaying(false); draw(cfg.startAt || 0); introDone = false; setPlaying(true); return; } setPlaying(!playing); };
        const stepTo = k => { setPlaying(false); const out = draw(k); if (voiceOn()) { const my = runId; say(textFor(i, out), my); } };
        $('anim-prev-').onclick = () => stepTo(i - 1);
        $('anim-next-').onclick = () => stepTo(i + 1);
        range.oninput = () => { setPlaying(false); draw(+range.value); };
        range.onchange = () => { if (voiceOn()) say(textFor(i, lastOut), runId); };
        $('anim-speed-').onchange = e => { speed = +e.target.value; };
        // kontrol suara (pengaturan berlaku untuk semua animasi)
        const vo = $('anim-vo-');
        vo.onclick = () => {
          if (!V || !V.supported) { BK.toast('Peramban ini tidak mendukung narasi suara.'); return; }
          V.set('on', V.pref.on ? 0 : 1); vo.setAttribute('aria-pressed', V.pref.on ? 'true' : 'false'); card.classList.toggle('voice-on', !!V.pref.on);
          if (!V.pref.on) { V.cancel(); subt.classList.remove('speaking'); }
          else if (playing) { silent = false; } else setSub('Narasi suara aktif — tekan putar, atau maju/mundur untuk mendengar langkah tertentu.');
        };
        card.querySelectorAll('.seg button').forEach(b => b.onclick = () => { V.set('mode', b.dataset.m); card.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); BK.toast(b.dataset.m === 'lengkap' ? 'Narasi lengkap: termasuk angka di panel samping.' : 'Narasi ringkas: 1–2 kalimat per langkah.'); });
        $('anim-rate-').onchange = e => V.set('rate', +e.target.value);
        card.addEventListener('keydown', e => { if (e.key === ' ' && !/SELECT|INPUT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); play.click(); } });
        card.tabIndex = -1;
        draw(cfg.startAt != null ? cfg.startAt : 0, true);
        // putar otomatis tanpa suara sekali saat kartu terlihat; suara dimulai saat pengguna menekan putar
        let io = null;
        // narasi otomatis hanya saat halaman baru dibuka (bukan saat filter/slider mengubah tampilan)
        const entry = !!BK._pageEntry && cfg.autoNarrate !== false;
        if (cfg.autoplay !== false && !reduced() && 'IntersectionObserver' in window) {
          io = new IntersectionObserver(es => {
            if (!es.some(e => e.isIntersecting)) return;
            io.disconnect(); io = null;
            if (playing || i !== (cfg.startAt || 0)) return;
            if (entry && V && V.autoOk) { setPlaying(true); }
            else { setPlaying(true, { silent: true }); if (voiceOn()) setSub(V && V.pref.auto && !V.activated() ? 'Klik di mana saja lalu tekan <b>putar</b> untuk mendengarkan narasi (aturan browser: suara butuh interaksi pertama).' : 'Animasi berputar tanpa suara. Tekan <b>putar</b> untuk mendengarkan narasi dari awal.'); }
          }, { threshold: 0.3 });
          io.observe(card);
        }
        const narrate = () => { silent = false; setPlaying(false); draw(cfg.startAt || 0); introDone = false; setPlaying(true); };
        const api = { destroy() { destroyed = true; runId++; if (V) V.cancel(); if (io) io.disconnect(); if (ctx.destroy) ctx.destroy(); }, play: () => setPlaying(true), pause: () => setPlaying(false), go: draw, narrate };
        BK.anims.push(api);
        return api;
      }
    };
  };

  /** Sisipkan kartu animasi sebagai baris pertama grid halaman (setelah KPI) */
  BK.insertAnim = (main, card) => {
    const grid = main.querySelector('.grid');
    if (!grid) return null;
    grid.insertAdjacentHTML('afterbegin', card.html);
    return card.mount();
  };
})();
