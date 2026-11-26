/* =========================================================
   voice.js — Narasi suara (Web Speech API, bahasa Indonesia)
   + pengubah teks tertulis menjadi kalimat lisan
   (angka, Rupiah, persen, tanggal, singkatan).
   ========================================================= */
'use strict';
(function () {
  /* ---------- Preferensi ---------- */
  const DEF = { on: 1, auto: 1, mode: 'ringkas', rate: 1, voiceURI: '' };
  let pref; try { pref = Object.assign({}, DEF, JSON.parse(localStorage.getItem('bk-voice') || '{}')); } catch (e) { pref = Object.assign({}, DEF); }
  const save = () => { try { localStorage.setItem('bk-voice', JSON.stringify(pref)); } catch (e) { } };
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  /* ---------- Angka → kata (bahasa Indonesia) ---------- */
  const U = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function words(n) {
    n = Math.floor(Math.abs(n));
    if (n < 12) return U[n];
    if (n < 20) return words(n - 10) + ' belas';
    if (n < 100) return words(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + words(n % 10) : '');
    if (n < 200) return 'seratus' + (n - 100 ? ' ' + words(n - 100) : '');
    if (n < 1000) return words(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + words(n % 100) : '');
    if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + words(n - 1000) : '');
    const big = [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']];
    for (const [v, w] of big) if (n >= v) { const q = Math.floor(n / v), r = n % v; return words(q) + ' ' + w + (r ? ' ' + words(r) : ''); }
    return String(n);
  }
  /** "1.234,56" → "seribu dua ratus tiga puluh empat koma lima enam" */
  function numStr(s) {
    s = String(s).trim();
    const [ip, dp] = s.split(',');
    const iv = parseInt(ip.replace(/\./g, ''), 10);
    if (isNaN(iv)) return s;
    let out = words(iv);
    if (dp && /^\d+$/.test(dp) && !/^0+$/.test(dp)) out += ' koma ' + dp.replace(/0+$/, '').split('').map(d => U[+d]).join(' ');
    return out;
  }
  BK.numWords = numStr;

  const MONTH = { Jan: 'Januari', Feb: 'Februari', Mar: 'Maret', Apr: 'April', Mei: 'Mei', Jun: 'Juni', Jul: 'Juli', Agu: 'Agustus', Sep: 'September', Okt: 'Oktober', Nov: 'November', Des: 'Desember' };
  const MRX = Object.keys(MONTH).join('|');
  // ejaan lisan singkatan (diterapkan setelah angka khusus ditangani)
  const SPOKEN = [
    ['PBBKB', 'pajak bahan bakar kendaraan bermotor'], ['BBNKB', 'bea balik nama kendaraan bermotor'], ['PKB', 'pajak kendaraan bermotor'],
    ['PAP', 'pajak air permukaan'], ['PAB', 'pajak alat berat'], ['MBLB', 'mineral bukan logam dan batuan'], ['WAPU', 'wajib pungut'], ['WP', 'wajib pajak'],
    ['NJKB', 'nilai jual kendaraan bermotor'], ['NPA', 'nilai perolehan air'], ['UPPD', 'U P P D'], ['QRIS', 'kiris'], ['E-Samsat', 'e Samsat'], ['SIGNAL', 'Samsat digital nasional'],
    ['SKPD', 'surat ketetapan pajak daerah'], ['STPD', 'surat tagihan pajak daerah'], ['SPTPD', 'surat pemberitahuan pajak daerah'], ['HHI', 'indeks Herfindahl'],
    ['YoY', 'dibanding tahun lalu'], ['YTD', 'sejak awal tahun'], ['Kab\\.', 'Kabupaten'], ['kab/kota', 'kabupaten dan kota'], ['Kalsel', 'Kalimantan Selatan'],
    ['BBM', 'B B M'], ['SPBU', 'S P B U'], ['NIK', 'N I K'], ['BPKB', 'B P K B'], ['STNK', 'S T N K'], ['PT', 'P T'], ['IK95%', 'interval kepercayaan sembilan puluh lima persen'],
    ['vs', 'dibanding'], ['dst', 'dan seterusnya'], ['dll', 'dan lain-lain'], ['s\\.d\\.', 'sampai dengan']
  ];
  /** Ubah teks/HTML tertulis menjadi kalimat yang enak dibacakan */
  BK.toSpeech = (input) => {
    const d = document.createElement('div'); d.innerHTML = String(input ?? '');
    let t = (d.textContent || '').replace(/ /g, ' ');
    t = t.replace(/[★✓⚑↕⤵]/g, '').replace(/·/g, ', ').replace(/—/g, ', ').replace(/\s+/g, ' ');
    // dasar hukum
    t = t.replace(/\bPP\s?(\d+)\/(\d{4})/g, 'Peraturan Pemerintah nomor $1 tahun $2').replace(/\bUU\s?(\d+)\/(\d{4})/g, 'Undang-Undang nomor $1 tahun $2').replace(/\bPerda\s([A-Za-z]+)\s(\d+)\/(\d{4})/g, 'Peraturan Daerah $1 nomor $2 tahun $3');
    t = t.replace(/\bPP\b/g, 'Peraturan Pemerintah').replace(/\bUU\b/g, 'Undang-Undang').replace(/\bPerda\b/g, 'Peraturan Daerah');
    // tanggal & bulan
    t = t.replace(new RegExp(`\\b(\\d{1,2}) (${MRX}) (\\d{4})\\b`, 'g'), (m, a, b, c) => `${a} ${MONTH[b]} ${c}`);
    t = t.replace(new RegExp(`\\b(${MRX}) (\\d{2})\\b`, 'g'), (m, b, y) => `${MONTH[b]} 20${y}`);
    // kode
    t = t.replace(/\bR(\d{2})\b/g, (m, a) => 'aturan nomor ' + (+a)).replace(/\bB(\d{2})\b/g, (m, a) => 'uji nomor ' + (+a)).replace(/\bS([1-4])\b/g, 'segmen $1').replace(/\bP(\d{2})\b/g, 'persentil $1');
    // Rupiah
    t = t.replace(/(?:([+−-])\s?)?Rp\s?(\d[\d.]*(?:,\d+)?)\s?(T|M|jt|rb)?(?![A-Za-z])/g, (m, sg, num, u) => {
      const unit = { T: ' triliun', M: ' miliar', jt: ' juta', rb: ' ribu' }[u] || '';
      return `${sg === '+' ? 'plus ' : sg ? 'minus ' : ''}${numStr(num)}${unit} rupiah`;
    });
    t = t.replace(/\/L\b/g, ' per liter').replace(/\bkL\b/g, 'kiloliter');
    // persen & poin persentase bertanda
    t = t.replace(/▲\s?/g, 'naik ').replace(/▼\s?/g, 'turun ');
    t = t.replace(/([+−-])\s?(\d[\d.]*(?:,\d+)?)\s?(%|pp\b)/g, (m, sg, num, u) => `${sg === '+' ? 'naik ' : 'turun '}${numStr(num)} ${u === '%' ? 'persen' : 'poin persentase'}`);
    t = t.replace(/(\d[\d.]*(?:,\d+)?)\s?%/g, (m, num) => numStr(num) + ' persen');
    t = t.replace(/(\d[\d.]*(?:,\d+)?)\s?pp\b/g, (m, num) => numStr(num) + ' poin persentase');
    t = t.replace(/(\d+)\s?th\b/g, '$1 tahun').replace(/(\d+)\s?×/g, '$1 kali');
    // simbol
    t = t.replace(/≤\s?/g, 'hingga ').replace(/≥\s?/g, 'minimal ').replace(/÷/g, ' dibagi ').replace(/×/g, ' kali ').replace(/→/g, ' menjadi ').replace(/±/g, 'sekitar ').replace(/≈\s?/g, 'sekitar ').replace(/Δ/g, 'perubahan ').replace(/(\d)\s?[–-]\s?(\d)/g, '$1 sampai $2');
    // singkatan
    SPOKEN.forEach(([k, v]) => { t = t.replace(new RegExp('(^|[^A-Za-z0-9])' + k + '(?![A-Za-z0-9])', 'g'), '$1' + v); });
    t = t.replace(/([A-Za-z])-([A-Z])\b/g, '$1 $2'); // WAPU-G → wajib pungut G
    // angka tersisa
    t = t.replace(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g, m => numStr(m));
    t = t.replace(/_/g, ' ').replace(/\b(naik|turun)\s+(naik|turun)\b/g, '$2').replace(/\b(dibanding)\s+dibanding\b/g, '$1');
    return t.replace(/\s+([,.;:])/g, '$1').replace(/\s+/g, ' ').trim();
  };

  /* ---------- Mesin suara ---------- */
  let voices = [], token = 0;
  const loadVoices = () => { if (!supported) return; voices = speechSynthesis.getVoices(); };
  if (supported) { loadVoices(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', loadVoices); }
  const idVoices = () => voices.filter(v => /^id\b|^id[-_]/i.test(v.lang) || /indones/i.test(v.name));
  const pickVoice = () => { const ids = idVoices(); return ids.find(v => v.voiceURI === pref.voiceURI) || ids.find(v => /google/i.test(v.name)) || ids[0] || null; };
  const splitSentences = t => String(t).split(/(?<=[.!?;:])(?<!\bKab\.)(?<!s\.d\.)(?<!\bno\.)\s+(?=[A-Z0-9"'(])/).map(x => x.trim()).filter(Boolean);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let warned = false;

  // aktivasi pengguna (syarat browser agar boleh bersuara)
  BK._activated = false;
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { BK._activated = true; }, { capture: true, passive: true }));
  const activated = () => (navigator.userActivation && navigator.userActivation.hasBeenActive) || BK._activated;

  BK.voice = {
    activated,
    /** narasi boleh dimulai otomatis? */
    get autoOk() { return supported && !!pref.on && !!pref.auto && activated(); },
    supported, pref,
    get on() { return supported && !!pref.on; },
    set(k, v) { pref[k] = v; save(); },
    voices: () => idVoices(),
    allVoices: () => voices,
    cancel() { token++; if (supported) try { speechSynthesis.cancel(); } catch (e) { } },
    /** Ucapkan teks (sudah tertulis); resolve saat selesai/dibatalkan. onSentence(teksAsli) untuk subtitle. */
    async speak(text, onSentence) {
      if (!supported || !text) return;
      const my = ++token;
      try { speechSynthesis.cancel(); } catch (e) { }
      const v = pickVoice();
      if (!v && !warned) { warned = true; BK.toast('Suara bahasa Indonesia tidak ditemukan di perangkat ini; narasi memakai suara bawaan. Pasang suara Indonesia di pengaturan bahasa perangkat untuk hasil terbaik.', 7000); }
      for (const s of splitSentences(text)) {
        if (my !== token) return;
        if (onSentence) onSentence(s);
        const spoken = BK.toSpeech(s);
        if (!spoken) continue;
        await new Promise(res => {
          const u = new SpeechSynthesisUtterance(spoken);
          u.lang = v ? v.lang : 'id-ID'; if (v) u.voice = v; u.rate = pref.rate || 1; u.pitch = 1;
          let done = false; const fin = () => { if (!done) { done = true; clearTimeout(to); res(); } };
          u.onend = fin; u.onerror = fin;
          const to = setTimeout(fin, 2500 + spoken.length * 95 / (pref.rate || 1)); // pengaman bila onend tidak terpanggil
          try { speechSynthesis.speak(u); } catch (e) { fin(); }
        });
        if (my !== token) return;
        await sleep(120);
      }
    }
  };
})();
