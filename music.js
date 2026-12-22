// Canlı sentezlenen fon müziği: 7 parça, hiçbir ses dosyası yok. Her şey Web Audio ile anlık üretilir.
// Akorlar ve ritim kalıpları sabit; melodi, bas geçişleri ve küçük süslemeler her turda yeniden doğar.
const Music = (() => {
  let ac = null, out = null, bus = null, sends = null, noise = null;
  let playing = false, timer = null, step = 0, bar = 0, nextT = 0, track = 0;
  let mel = null, arpI = 0, quality = 'good', verb = null, vol = 0.7, hype = false, rate = 1;   // hype: okey kazandırabilirken heyecanlı bölüm     // vol: kullanıcının müzik ses düzeyi (0..1)               // quality: low | good | high (grafik ayarı)
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const chance = p => Math.random() < p;
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // Kalıplar: 'x' vuruş, 'o' hafif vuruş, '.' boş. Uzunluk = div (bir ölçüdeki adım sayısı).
  // chords: { n: akor notaları (MIDI), b: bas kökü (MIDI) }; bpc: akor başına ölçü.
  const TRACKS = [
    { name: 'Çay Bahçesi', mood: 'lofi', bpm: 78, div: 16, swing: 0.12, crackle: 0.25,
      chords: [{ n: [53, 57, 60, 64], b: 38 }, { n: [53, 57, 59, 64], b: 43 }, { n: [52, 55, 59, 62], b: 36 }, { n: [55, 58, 61, 64], b: 45 }],
      pad: { g: 0.025 },
      comp: { inst: 'rhodes', pat: 'x.....x.........', len: 1.6, g: 0.085, strum: 0.02 },
      bass: { pat: 'x.....x...x.....', g: 0.15 },
      mel: { inst: 'rhodes', d: 0.2, lo: 67, hi: 81, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.06 },
      drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo' } },

    { name: 'Boğaz Akşamı', mood: 'ambient', bpm: 60, div: 16, swing: 0, bpc: 2,
      chords: [{ n: [53, 57, 60, 64], b: 41 }, { n: [52, 55, 59, 62], b: 40 }, { n: [50, 53, 57, 60, 64], b: 38 }, { n: [48, 52, 55, 62], b: 36 }],
      pad: { g: 0.06, verb: 'hi' },
      bass: { pat: 'x...............', g: 0.08, len: 4 },
      mel: { inst: 'bell', d: 0.16, lo: 72, hi: 88, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.05, verb: 'hi' } },

    { name: 'Kahvehane', mood: 'caz', bpm: 116, div: 8, swing: 0.32,
      chords: [{ n: [51, 55, 58, 62], b: 36 }, { n: [51, 55, 57, 62], b: 41 }, { n: [50, 53, 57, 60], b: 34 }, { n: [53, 56, 59, 62], b: 43 }],
      comp: { inst: 'rhodes', pat: '..x...x.', len: 0.5, g: 0.07, strum: 0.01, skip: 0.25 },
      bass: { walk: true, g: 0.16 },
      mel: { inst: 'marimba', d: 0.35, lo: 65, hi: 82, scale: [10, 0, 2, 3, 5, 7, 9], g: 0.06 },
      drums: { ride: 'x.xxx.xx', brush: '..o...o.', kick: 'o.......' } },

    { name: 'Yağmurlu Pencere', mood: 'hüzünlü', bpm: 70, div: 16, swing: 0, crackle: 0.5,
      chords: [{ n: [57, 60, 64, 67, 71], b: 45 }, { n: [53, 57, 60, 64, 71], b: 41 }, { n: [52, 55, 57, 62], b: 36 }, { n: [55, 59, 62, 64], b: 43 }],
      pad: { g: 0.04 },
      arp: { inst: 'pluck', pat: 'x.x.x.x.x.x.x.x.', g: 0.05 },
      bass: { pat: 'x.......x.......', g: 0.1 },
      mel: { inst: 'bell', d: 0.08, lo: 76, hi: 88, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.035, verb: 'hi' },
      drums: { kick: 'o.........o.....', rim: '....o.......o...' } },

    { name: 'Hicaz Esintisi', mood: 'makam', bpm: 92, div: 16, swing: 0.05, bpc: 2,
      chords: [{ n: [50, 54, 57], b: 38 }, { n: [55, 58, 62], b: 43 }, { n: [50, 54, 57], b: 38 }, { n: [48, 51, 55], b: 36 }],
      drone: { m: [38, 45], g: 0.035 },
      bass: { pat: 'x.......x.......', g: 0.09 },
      mel: { inst: 'oud', d: 0.55, lo: 62, hi: 77, scale: [2, 3, 6, 7, 9, 10, 0], g: 0.08, home: 62 },
      drums: { dum: 'x.......x.......', tek: '..x...x.....x...', ka: '.........o...o.o' } },

    { name: 'Gece Vardiyası', mood: 'synth', bpm: 86, div: 16, swing: 0,
      chords: [{ n: [52, 55, 59], b: 40 }, { n: [48, 52, 55, 59], b: 36 }, { n: [55, 59, 62], b: 43 }, { n: [50, 54, 57, 59], b: 38 }],
      pad: { g: 0.05, verb: 'hi' },
      arp: { inst: 'pluck', pat: 'x..x..x..x..x.x.', g: 0.045, oct: 12 },
      bass: { pat: 'x.x.x.x.x.x.x.x.', g: 0.09, pulse: true },
      mel: { inst: 'bell', d: 0.1, lo: 71, hi: 86, scale: [4, 6, 7, 9, 11, 0, 2], g: 0.04, verb: 'hi' },
      drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' } },

    { name: 'Sabah Simidi', mood: 'neşeli', bpm: 104, div: 16, swing: 0.08,
      chords: [{ n: [52, 55, 60], b: 36 }, { n: [52, 55, 57, 60], b: 45 }, { n: [53, 57, 60, 64], b: 41 }, { n: [55, 59, 62, 65], b: 43 }],
      comp: { inst: 'marimba', pat: 'x..x..x...x..x..', len: 0.5, g: 0.05, oct: 12 },
      bass: { pat: 'x.....x.x.......', g: 0.11 },
      mel: { inst: 'marimba', d: 0.35, lo: 72, hi: 88, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.055 },
      drums: { shaker: 'oxoxoxoxoxoxoxox', kick: 'o.....o...o.....', rim: '....x.......x...' } },
  ];

  // ---- ses zinciri: parçalar -> bus -> kompresör -> çıkış; yankı için ayrı gönderim kanalları ----
  function build(ctx, dest) {
    ac = ctx;
    out = ac.createGain(); out.gain.value = 0.32 * vol / 0.7; out.connect(dest);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    comp.connect(out);
    bus = ac.createGain(); bus.connect(comp);
    // yapay yankı: üstel sönen gürültüden üretilmiş 2.6 sn'lik impuls
    verb = ac.createConvolver(); verb.connect(comp); setIR();
    sends = {};
    for (const [k, v] of [['lo', 0.12], ['mid', 0.3], ['hi', 0.6]]) { const g = ac.createGain(); g.gain.value = v; g.connect(verb); sends[k] = g; }
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  // yankı impulsu: Çok iyi 2.6 sn, İyi 1.4 sn (daha ucuz). Düşük'te yankı hiç kullanılmaz.
  function setIR() {
    if (!verb) return;
    const secs = quality === 'high' ? 2.6 : 1.4, len = Math.floor(ac.sampleRate * secs), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
  }
  const osc = (type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const amp = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  function route(node, v = 'mid') { node.connect(bus); if (v && quality !== 'low') node.connect(sends[v]); }
  function noiseSrc(t, dur) { const s = ac.createBufferSource(); s.buffer = noise; s.start(t, Math.random() * 0.5, dur + 0.05); return s; }
  // hızlı vuruş + üstel sönüm zarfı
  function hit(g, t, peak, decay, attack = 0.004) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  // ---- enstrümanlar ----
  function voice(inst, m, t, dur, v, verb) {
    const f = mtof(m), end = t + dur + 1.2;
    if (inst === 'rhodes') {                                               // FM: tını gibi parlak başlayıp yumuşayan elektrik piyano
      const c = osc('sine', f), mo = osc('sine', f), mg = amp(0), g = amp(0), lp = filt('lowpass', 2800);
      mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.5);
      mo.connect(mg).connect(c.frequency); c.connect(lp).connect(g); route(g, verb || 'mid');
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
      c.start(t); mo.start(t); c.stop(end); mo.stop(end);
    } else if (inst === 'pluck' || inst === 'oud') {                       // telli: parlak saldırı, kapanan filtre
      const o = osc('sawtooth', f), g = amp(0), lp = filt('lowpass', 3000, inst === 'oud' ? 2 : 0.8);
      const top = inst === 'oud' ? 2600 : 4200, dec = inst === 'oud' ? 0.55 : 0.4;
      lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(420, t + dec);
      if (inst === 'oud') { o.frequency.setValueAtTime(f * 1.025, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); }   // mızrap kayması
      o.connect(lp).connect(g); route(g, verb || 'mid'); hit(g, t, v, dec + 0.15, 0.003);
      o.start(t); o.stop(t + dec + 0.3);
    } else if (inst === 'marimba') {                                       // tahta tokmak: temel + 4. harmonik çok kısa
      const a = osc('sine', f), b = osc('sine', f * 4), ga = amp(0), gb = amp(0);
      a.connect(ga); b.connect(gb); route(ga, verb || 'lo'); route(gb, verb || 'lo');
      hit(ga, t, v, 0.5, 0.002); hit(gb, t, v * 0.22, 0.07, 0.002);
      a.start(t); b.start(t); a.stop(t + 0.6); b.stop(t + 0.15);
    } else if (inst === 'bell') {                                          // çan: uyumsuz kısmi tonlar, uzun kuyruk
      [[1, 1, 2.4], [2.76, 0.35, 0.9], [5.4, 0.15, 0.35]].forEach(([r, a, d]) => {
        const o = osc('sine', f * r), g = amp(0); o.connect(g); route(g, verb || 'hi'); hit(g, t, v * a, d, 0.003); o.start(t); o.stop(t + d + 0.1);
      });
    } else if (inst === 'pad') {                                           // iki hafif ayrık testere + yavaş açılan filtre
      const g = amp(0), lp = filt('lowpass', 500, 0.5);
      lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1100, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(600, t + dur);
      for (const dt of [-8, 8]) { const o = osc('sawtooth', f); o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + dur + 1.6); }
      lp.connect(g); route(g, verb || 'mid');
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(1.2, dur * 0.4));
      g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.5);
    } else if (inst === 'bass') {
      const o = osc('triangle', f), s = osc('sine', f), g = amp(0), lp = filt('lowpass', 650);
      o.connect(lp); s.connect(lp); lp.connect(g); route(g, null);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(v * 0.5, t + Math.min(dur, 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      o.start(t); s.start(t); o.stop(t + dur + 0.15); s.stop(t + dur + 0.15);
    }
  }
  function drum(k, t, v) {
    if (k === 'kick' || k === 'dum') {
      const o = osc('sine', k === 'dum' ? 120 : 140), g = amp(0);
      o.frequency.setValueAtTime(k === 'dum' ? 120 : 140, t); o.frequency.exponentialRampToValueAtTime(k === 'dum' ? 58 : 44, t + (k === 'dum' ? 0.09 : 0.12));
      o.connect(g); route(g, k === 'dum' ? 'lo' : null); hit(g, t, 0.32 * v, k === 'dum' ? 0.35 : 0.3, 0.002); o.start(t); o.stop(t + 0.45);
      return;
    }
    // gürültü tabanlı vuruşlar: [filtre tipi, frekans, Q, seviye, sönüm, yankı]
    const N = {
      snare: ['bandpass', 1800, 0.7, 0.16, 0.16, 'mid'], brush: ['bandpass', 3200, 0.6, 0.07, 0.22, 'lo'],
      hat: ['highpass', 8000, 0.7, 0.05, 0.035, 'lo'], ride: ['highpass', 6000, 0.6, 0.035, 0.25, 'lo'],
      shaker: ['bandpass', 6500, 1.2, 0.04, 0.06, 'lo'], tek: ['highpass', 2600, 0.8, 0.12, 0.05, 'mid'],
      ka: ['highpass', 3500, 0.8, 0.06, 0.03, 'lo'], rim: ['bandpass', 2400, 3, 0.12, 0.03, 'mid'],
    }[k];
    if (!N) return;
    const [type, fr, q, lvl, dec, verb] = N, s = noiseSrc(t, dec), f = filt(type, fr, q), g = amp(0);
    s.connect(f).connect(g); route(g, verb); hit(g, t, lvl * v, dec, k === 'brush' ? 0.02 : 0.002);
    if (k === 'snare' || k === 'tek' || k === 'rim') {                     // gövde tonu
      const o = osc('triangle', k === 'snare' ? 190 : k === 'tek' ? 900 : 1700), og = amp(0);
      o.connect(og); route(og, verb); hit(og, t, lvl * v * 0.6, 0.06, 0.002); o.start(t); o.stop(t + 0.1);
    }
  }
  function crackle(t) {                                                   // plak cızırtısı / cama vuran yağmur
    const s = noiseSrc(t, 0.004), f = filt('highpass', 2500), g = amp(0);
    s.connect(f).connect(g); route(g, null); hit(g, t, 0.02 + Math.random() * 0.05, 0.004, 0.0005);
  }

  // ---- melodi: ölçek üzerinde rastgele yürüyüş, güçlü vuruşlarda akor notalarına çekilir ----
  function melody(T, C, t, s, beat) {
    const M = T.mel, pool = [];
    for (let m = M.lo; m <= M.hi; m++) if (M.scale.includes(((m % 12) + 12) % 12)) pool.push(m);
    if (mel == null || !pool.includes(mel)) mel = M.home && pool.includes(M.home) ? M.home : pool[Math.floor(pool.length / 2)];
    let i = pool.indexOf(mel) + pick([-2, -1, -1, 0, 1, 1, 2]);
    if (s === 0 || s === T.div / 2) {                                      // güçlü vuruş: en yakın akor notasına
      const tones = pool.filter(m => C.n.some(n => (n - m) % 12 === 0));
      if (tones.length) { const near = tones.reduce((a, b) => Math.abs(b - pool[Math.max(0, Math.min(pool.length - 1, i))]) < Math.abs(a - pool[Math.max(0, Math.min(pool.length - 1, i))]) ? b : a); i = pool.indexOf(near); }
    }
    i = Math.max(0, Math.min(pool.length - 1, i));
    mel = pool[i];
    voice(M.inst, mel, t, beat * pick([0.5, 0.5, 1, 1.5]), M.g * (0.75 + Math.random() * 0.3), M.verb);
  }
  const vel = (pat, s) => { const c = pat[s % pat.length]; return c === 'x' ? 1 : c === 'o' ? 0.55 : 0; };

  function schedule(t) {
    const T = TRACKS[track], s = step % T.div, bpc = T.bpc || 1, beat = 60 / T.bpm;
    const ci = Math.floor(bar / bpc) % T.chords.length, C = T.chords[ci], N = T.chords[(ci + 1) % T.chords.length];
    const chordStart = s === 0 && bar % bpc === 0, per = T.div / 4;           // per: vuruş başına adım
    const lite = quality === 'low';                                       // Düşük: pad, arpej ve cızırtı yok, melodi seyrek
    if (T.pad && chordStart && !lite) C.n.forEach(m => voice('pad', m, t, beat * 4 * bpc, T.pad.g, T.pad.verb));
    if (T.drone && chordStart) T.drone.m.forEach(m => voice('pad', m, t, beat * 4 * bpc, T.drone.g, 'mid'));
    if (T.comp) {
      const v = vel(T.comp.pat, s);
      if (v && !chance(T.comp.skip || 0)) C.n.forEach((m, i) => voice(T.comp.inst, m + (T.comp.oct || 0), t + i * (T.comp.strum || 0), beat * T.comp.len, T.comp.g * v));
    }
    if (T.arp && !lite && vel(T.arp.pat, s)) {
      const up = [...C.n, ...C.n.map(m => m + 12)], seq = [...up, ...up.slice(1, -1).reverse()];
      voice(T.arp.inst, seq[arpI++ % seq.length] + (T.arp.oct || 0), t, beat * 0.5, T.arp.g * (0.8 + Math.random() * 0.3));
    }
    if (T.bass) {
      if (T.bass.walk) {                                                   // caz yürüyen bas: kök, üçlü/beşli, beşli, sonraki köke yarım ton yaklaşma
        if (s % per === 0) {
          const q = s / per, r = C.b;
          const m = q === 0 ? r : q === 1 ? r + pick([3, 4, 7]) : q === 2 ? r + pick([7, 5, 10]) : N.b + pick([-1, 1]);
          voice('bass', m, t, beat * 0.9, T.bass.g * (q === 0 ? 1 : 0.85));
        }
      } else {
        const v = vel(T.bass.pat, s);
        if (v) {
          const m = s === 0 ? C.b : T.bass.pulse ? C.b + (chance(0.15) ? 12 : 0) : C.b + pick([0, 0, 7, 12]);
          voice('bass', m, t, beat * (T.bass.len || (T.bass.pulse ? 0.4 : 0.9)), T.bass.g * v);
        }
      }
    }
    if (T.mel && s % (T.div / 8) === 0 && chance(T.mel.d * (lite ? 0.6 : 1))) melody(T, C, t, s, beat);
    if (T.drums) for (const k in T.drums) {
      let v = vel(T.drums[k], s);
      if (!v && (k === 'hat' || k === 'ka' || k === 'shaker') && chance(0.06)) v = 0.4;   // küçük süsleme
      if (v) drum(k, t + (Math.random() - 0.5) * 0.006, v * (0.85 + Math.random() * 0.2));
    }
    if (T.crackle && !lite && chance(T.crackle)) crackle(t + Math.random() * beat / per);
    if (hype) excite(T, C, t, s, per, beat / rate, lite);
  }
  // ---- heyecanlı bölüm: okeyle bitirebilirken hangi parça çalıyorsa onun akorları üstüne biner ----
  // Hafif parçalar da canlansın diye tempo ortak bir hıza çekilir (bkz. goal), ritim aynı kalır: düm-tek + trampet + sık zil,
  // sekizlik bas ve üç notalık tırmanan motif. hypeBar: kaçıncı ölçüdeyiz; her iki ölçüde bir katman eklenir.
  let hypeBar = 0;
  function excite(T, C, t, s, per, beat, lite) {
    const half = per / 2, eighth = half >= 1 && s % Math.ceil(half) === 0, q = Math.floor(s / per), on = s % per === 0;
    if (s === 0) hypeBar++;
    const top = Math.min(3, hypeBar);
    if (on) drum('kick', t, 1);
    if (on && q % 2 === 1) { drum('snare', t, 0.9); drum('rim', t, 0.8); }
    if (eighth) drum('hat', t, on ? 0.7 : 1.1);
    if (per === 4 && !lite) { if (s % 4 === 3) drum('shaker', t, 0.8); if (s === 6 || s === 14) drum('tek', t, 0.75); if (s === 10) drum('dum', t, 0.8); }
    if (eighth) voice('bass', C.b + (on ? 0 : 12), t, beat * 0.4, 0.15);
    const step8 = Math.floor(s / Math.max(1, half)) % 8, line = [0, 1, 2, 1, 2, 3, 2, 3], up = [...C.n, ...C.n.map(n => n + 12)];
    if (eighth) voice('pluck', up[line[step8] % up.length] + 12, t, beat * 0.3, 0.062);
    if (eighth && top >= 2 && !lite) voice('marimba', up[(line[step8] + 2) % up.length] + 12, t, beat * 0.3, 0.05);
    if (on && top >= 3 && q % 2 === 0) C.n.forEach(n => voice('rhodes', n, t, beat * 0.5, 0.05));
    if (s >= T.div - per && hypeBar % 2 === 0) drum('snare', t, 0.35 + 0.5 * (s - T.div + per) / per);   // iki ölçüde bir trampet geçişi
    if (s === 0 && hypeBar % 2 === 1 && !lite) { const r = noiseSrc(t, beat * 4), f = filt('bandpass', 800), g = amp(0); s0(r, f, g, t, beat * 4); }
  }
  // o anki parça için hedef hız çarpanı: 60'lık parça da 118 civarına çıkar, hızlı parça en az %12 hızlanır
  const goal = T => hype ? Math.min(1.7, Math.max(1.12, 118 / T.bpm)) : 1;
  // yükselen gürültü (riser): bant geçiren süzgeç yukarı tarar, ses yavaşça artar
  function s0(src, f, g, t, dur) {
    f.Q.value = 6; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(5000, t + dur);
    src.connect(f).connect(g); route(g, 'mid');
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tick() {
    if (!playing) return;
    const T = TRACKS[track], unit = 60 / T.bpm * 4 / T.div;
    if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05;       // arka planda geri kaldıysa biriken notaları üst üste çalma
    while (nextT < ac.currentTime + 0.15) {
      schedule(nextT);
      rate += Math.max(-0.05, Math.min(0.09, goal(T) - rate));               // hız birkaç vuruşta tırmanır, bitince yumuşakça geri iner
      nextT += unit / rate * (step % 2 === 0 ? 1 + T.swing : 1 - T.swing);
      if (++step % T.div === 0) bar++;
    }
    timer = setTimeout(tick, 25);
  }

  // ---- sürpriz parça: ton, mod, akor yürüyüşü, tempo, enstrüman ve ritim Math.random ile her basışta yeniden ----
  const MODES = {
    major:  { s: [0, 2, 4, 5, 7, 9, 11], prog: [[0, 5, 3, 4], [0, 4, 5, 3], [0, 3, 4, 3], [5, 3, 0, 4], [1, 4, 0, 0]] },
    minor:  { s: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 5, 2, 6], [0, 3, 6, 2], [0, 5, 3, 4], [0, 6, 5, 6]] },
    dorian: { s: [0, 2, 3, 5, 7, 9, 10], prog: [[0, 3, 0, 3], [0, 6, 3, 4], [1, 4, 0, 0]] },
    hicaz:  { s: [0, 1, 4, 5, 7, 8, 10], prog: [[0, 3, 0, 6], [0, 0, 3, 6], [0, 6, 3, 0]], triads: true },
  };
  const ADJ = ['Gizli', 'Mavi', 'Sisli', 'Ilık', 'Uzak', 'Gümüş', 'Kadife', 'Sessiz', 'Tuzlu', 'Altın', 'Rüzgarlı', 'Eski'];
  const NOUN = ['Liman', 'Kervan', 'Sokak', 'Avlu', 'Ada', 'Vapur', 'Pazar', 'Teras', 'Çarşı', 'Han', 'Fener', 'Yokuş'];
  const DRUMS = [
    { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo' },
    { kick: 'x.....x...x.....', rim: '....x.......x...', shaker: 'oxoxoxoxoxoxoxox' },
    { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' },
    { kick: 'o.........o.....', rim: '....o.......o...' },
    { dum: 'x.......x.......', tek: '..x...x.....x...', ka: '.........o...o.o' },
    null,
  ];
  function surprise() {
    const modeKey = pick(['major', 'major', 'minor', 'minor', 'dorian', 'hicaz']), M = MODES[modeKey];
    const root = Math.floor(Math.random() * 12), prog = pick(M.prog);
    const fit = (m, lo, hi) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
    const chords = prog.map(d => {
      const deg = k => M.s[(d + k) % 7] + 12 * Math.floor((d + k) / 7);
      const n = (M.triads ? [0, 2, 4] : [0, 2, 4, 6]).map(k => fit(48 + root + deg(k), 50, 66)).sort((a, b) => a - b);
      return { n, b: fit(36 + root + M.s[d], 34, 46) };
    });
    const jazz = modeKey !== 'hicaz' && Math.random() < 0.2, bpm = jazz ? 100 + Math.floor(Math.random() * 25) : 64 + Math.floor(Math.random() * 44);
    const scale = M.s.map(x => (x + root) % 12);
    const T = { name: `${pick(ADJ)} ${pick(NOUN)}`, mood: 'sürpriz', bpm, div: jazz ? 8 : 16, swing: jazz ? 0.3 : pick([0, 0, 0.08, 0.12]), bpc: bpm < 75 ? 2 : 1, chords };
    if (Math.random() < 0.6 || bpm < 75) T.pad = { g: 0.03 + Math.random() * 0.03, verb: pick(['mid', 'hi']) };
    if (modeKey === 'hicaz') T.drone = { m: [fit(36 + root, 34, 46), fit(43 + root, 41, 53)], g: 0.03 };
    const compInst = pick(['rhodes', 'rhodes', 'marimba', 'pluck', null]);
    if (compInst) T.comp = { inst: compInst, pat: jazz ? '..x...x.' : pick(['x.....x.........', 'x..x..x...x..x..', 'x.......x.......', '..x...x...x...x.']), len: compInst === 'rhodes' ? 1.4 : 0.5, g: compInst === 'rhodes' ? 0.075 : 0.05, oct: compInst === 'marimba' ? 12 : 0, strum: 0.015, skip: jazz ? 0.25 : 0 };
    if (!compInst || Math.random() < 0.35) T.arp = { inst: pick(['pluck', 'marimba']), pat: pick(['x.x.x.x.x.x.x.x.', 'x..x..x..x..x.x.']), g: 0.045 };
    T.bass = jazz ? { walk: true, g: 0.15 } : { pat: pick(['x.....x...x.....', 'x.......x.......', 'x.x.x.x.x.x.x.x.', 'x.....x.x.......']), g: 0.11 };
    if (T.bass.pat === 'x.x.x.x.x.x.x.x.') T.bass.pulse = true;
    const melInst = modeKey === 'hicaz' ? 'oud' : pick(['bell', 'rhodes', 'marimba', 'pluck']);
    T.mel = { inst: melInst, d: melInst === 'oud' ? 0.5 : 0.12 + Math.random() * 0.25, lo: 64 + (melInst === 'bell' ? 7 : 0), hi: 80 + (melInst === 'bell' ? 7 : 0), scale, g: melInst === 'bell' ? 0.04 : 0.06, verb: melInst === 'bell' ? 'hi' : null };
    T.drums = jazz ? { ride: 'x.xxx.xx', brush: '..o...o.', kick: 'o.......' } : modeKey === 'hicaz' ? DRUMS[4] : pick([DRUMS[0], DRUMS[1], DRUMS[2], DRUMS[3], DRUMS[5]]);
    if (!T.drums) delete T.drums;
    if (Math.random() < 0.35) T.crackle = 0.2 + Math.random() * 0.3;
    TRACKS[7] = T;                                                         // 7 hazır parçanın yanında tek sürpriz yuvası
    setTrack(7);
    return { name: T.name, mood: T.mood };
  }

  function start(ctx, dest) {
    if (!ac) build(ctx, dest);
    stop();
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setValueAtTime(0.0001, ac.currentTime); out.gain.linearRampToValueAtTime(0.32 * vol / 0.7, ac.currentTime + 1.5);   // yumuşak giriş (0.7 = eski sabit düzey)
    playing = true; step = 0; bar = 0; arpI = 0; mel = null; nextT = ac.currentTime + 0.08;
    tick();
  }
  function stop() { playing = false; clearTimeout(timer); timer = null; }
  function setTrack(i) { track = TRACKS[i] ? i : 0; if (playing) start(ac, null); }

  return {
    start, stop, setTrack, surprise,
    setQuality: q => { const was = quality; quality = q === 'low' || q === 'high' ? q : 'good'; if (ac && was !== quality && quality !== 'low') setIR(); },
    setHype: on => {
      if (hype === !!on) return; hype = !!on; hypeBar = 0;
      if (hype && playing) { const t = Math.max(ac.currentTime, nextT); drum('kick', t, 1.2); drum('snare', t, 0.9); const r = noiseSrc(t, 0.9), f = filt('highpass', 5200), g = amp(0); r.connect(f).connect(g); route(g, 'hi'); hit(g, t, 0.09, 0.9); }   // giriş vuruşu: değişim hemen duyulsun
      if (out && ac && playing) out.gain.setTargetAtTime(0.32 * vol / 0.7 * (hype ? 1.18 : 1), ac.currentTime, 0.2);
    },
    current: () => track,
    info: () => ({ name: TRACKS[track].name, mood: TRACKS[track].mood }),
    isPlaying: () => playing,
    tracks: () => TRACKS.slice(0, 7).map(t => ({ name: t.name, mood: t.mood })),
    volume: () => vol,
    setVolume: v => { vol = Math.max(0, Math.min(1, v)); if (out && ac) out.gain.setTargetAtTime(0.32 * vol / 0.7, ac.currentTime, 0.05); },
  };
})();
