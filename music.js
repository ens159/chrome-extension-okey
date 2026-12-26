// Canlı sentezlenen fon müziği: hiçbir ses dosyası yok, her şey Web Audio ile anlık üretilir.
// Parça numaraları: 0-6 temalar · 7 sürpriz · 8-15 enstrümanlar (her seçişte yeni bir parça bestelenir).
// Bir parça bölümlerden oluşur (giriş, A, A, B, A, nefes…); melodi rastgele dolaşmaz, iki ölçülük motifler kurup onlara döner.
const Music = (() => {
  let ac = null, out = null, bus = null, noise = null;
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
      chordsB: [{ n: [53, 57, 60, 64], b: 41 }, { n: [52, 55, 59, 62], b: 40 }, { n: [53, 57, 60, 64], b: 38 }, { n: [53, 55, 60, 62], b: 43 }],
      pad: { g: 0.025 },
      comp: { inst: 'rhodes', pat: 'x.....x.........', len: 1.6, g: 0.085, strum: 0.02 },
      bass: { pat: 'x.....x...x.....', g: 0.15 },
      mel: { inst: 'gitar', d: 0.24, lo: 64, hi: 79, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.2 },
      drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo' } },

    { name: 'Boğaz Akşamı', mood: 'ambient', bpm: 60, div: 16, swing: 0, bpc: 2, bed: 'sea',
      chords: [{ n: [53, 57, 60, 64], b: 41 }, { n: [52, 55, 59, 62], b: 40 }, { n: [50, 53, 57, 60, 64], b: 38 }, { n: [48, 52, 55, 62], b: 36 }],
      chordsB: [{ n: [52, 55, 57, 60], b: 45 }, { n: [53, 57, 60, 64], b: 41 }, { n: [52, 55, 60, 64], b: 40 }, { n: [50, 55, 60, 62], b: 43 }],
      pad: { g: 0.06, verb: 'hi' },
      bass: { pat: 'x...............', g: 0.08, len: 4 },
      hand: { inst: 'piyano', style: 'gece', k: 0, g: 0.8 },
      mel: { inst: 'ney', d: 0.16, lo: 65, hi: 81, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.07, leg: 1, verb: 'hi' } },

    { name: 'Kahvehane', mood: 'caz', bpm: 116, div: 8, swing: 0.32,
      chords: [{ n: [51, 55, 58, 62], b: 36 }, { n: [51, 55, 57, 62], b: 41 }, { n: [50, 53, 57, 60], b: 34 }, { n: [53, 56, 59, 62], b: 43 }],
      chordsB: [{ n: [51, 55, 58, 62], b: 39 }, { n: [50, 53, 57, 60], b: 38 }, { n: [51, 55, 58, 60], b: 36 }, { n: [51, 55, 57, 60], b: 41 }],
      comp: { inst: 'piyano', pat: '..x...x.', len: 0.4, g: 0.065, strum: 0.01, skip: 0.25 },
      bass: { walk: true, g: 0.16 },
      mel: { inst: 'klarnet', d: 0.32, lo: 60, hi: 79, scale: [10, 0, 2, 3, 5, 7, 9], g: 0.075, leg: 1 },
      drums: { ride: 'x.xxx.xx', brush: '..o...o.', kick: 'o.......' } },

    { name: 'Yağmurlu Pencere', mood: 'hüzünlü', bpm: 70, div: 16, swing: 0, crackle: 0.22, bed: 'rain',
      chords: [{ n: [57, 60, 64, 67, 71], b: 45 }, { n: [53, 57, 60, 64, 71], b: 41 }, { n: [52, 55, 57, 62], b: 36 }, { n: [55, 59, 62, 64], b: 43 }],
      chordsB: [{ n: [53, 57, 60, 64], b: 38 }, { n: [55, 59, 62, 64], b: 40 }, { n: [53, 57, 60, 64], b: 41 }, { n: [52, 57, 59, 62], b: 40 }],
      pad: { g: 0.04 },
      hand: { inst: 'piyano', style: 'balad', k: 0, g: 1 },
      bass: { pat: 'x.......x.......', g: 0.1 },
      mel: { inst: 'celo', d: 0.14, lo: 48, hi: 67, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.085, leg: 1 },
      drums: { kick: 'o.........o.....', rim: '....o.......o...' } },

    { name: 'Hicaz Esintisi', mood: 'makam', bpm: 92, div: 16, swing: 0.05, bpc: 2,
      chords: [{ n: [50, 54, 57], b: 38 }, { n: [55, 58, 62], b: 43 }, { n: [50, 54, 57], b: 38 }, { n: [48, 51, 55], b: 36 }],
      chordsB: [{ n: [55, 58, 62], b: 43 }, { n: [51, 55, 60], b: 36 }, { n: [51, 55, 58], b: 39 }, { n: [50, 54, 57], b: 38 }],
      drone: { m: [38, 45], g: 0.09 },
      bass: { pat: 'x.......x.......', g: 0.09 },
      comp: { inst: 'kanun', pat: 'x.......o...o...', len: 1, g: 0.045, strum: 0.03 },
      mel: { inst: 'baglama', d: 0.48, lo: 57, hi: 75, scale: [2, 3, 6, 7, 9, 10, 0], g: 0.15, home: 62, grace: 0.25 },
      drums: { dum: 'x.......x.......', tek: '..x...x.....x...', ka: '.........o...o.o' } },

    { name: 'Gece Vardiyası', mood: 'synth', bpm: 86, div: 16, swing: 0,
      chords: [{ n: [52, 55, 59], b: 40 }, { n: [48, 52, 55, 59], b: 36 }, { n: [55, 59, 62], b: 43 }, { n: [50, 54, 57, 59], b: 38 }],
      chordsB: [{ n: [52, 55, 57, 60], b: 45 }, { n: [50, 54, 57, 59], b: 35 }, { n: [48, 52, 55, 59], b: 36 }, { n: [50, 54, 57, 62], b: 38 }],
      pad: { g: 0.05, verb: 'hi' },
      arp: { inst: 'pluck', pat: 'x..x..x..x..x.x.', g: 0.045, oct: 12 },
      bass: { pat: 'x.x.x.x.x.x.x.x.', g: 0.09, pulse: true },
      mel: { inst: 'bell', d: 0.1, lo: 71, hi: 86, scale: [4, 6, 7, 9, 11, 0, 2], g: 0.04, verb: 'hi' },
      drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' } },

    { name: 'Sabah Simidi', mood: 'neşeli', bpm: 104, div: 16, swing: 0.08,
      chords: [{ n: [52, 55, 60], b: 36 }, { n: [52, 55, 57, 60], b: 45 }, { n: [53, 57, 60, 64], b: 41 }, { n: [55, 59, 62, 65], b: 43 }],
      chordsB: [{ n: [53, 57, 60], b: 41 }, { n: [55, 59, 62], b: 43 }, { n: [52, 55, 59], b: 40 }, { n: [52, 57, 60], b: 45 }],
      hand: { inst: 'gitar', style: 'pena', k: 0, g: 0.9 },
      bass: { pat: 'x.....x.x.......', g: 0.11 },
      mel: { inst: 'marimba', d: 0.35, lo: 72, hi: 88, scale: [0, 2, 4, 5, 7, 9, 11], g: 0.055 },
      drums: { shaker: 'oxoxoxoxoxoxoxox', kick: 'o.....o...o.....', rim: '....x.......x...' } },
  ];

  const THEMES = TRACKS.slice();                                           // özgün hâlleri
  // parçalar eşit yükseklikte duyulsun: ölçülen seviyeye göre çarpan (0-6 tema, 7 sürpriz, 8-15 enstrüman)
  const LVL = [0.92, 0.72, 1.87, 0.45, 3.4, 3.4, 2.42, 0.73, 1.71, 1.2, 0.56, 0.75, 0.78, 0.76, 1.19, 1.08];
  THEMES.forEach((T, i) => { T.lvl = LVL[i]; });

  // ---- ses zinciri: enstrüman -> parçanın kendi kanalı (group) -> bus -> kompresör -> yumuşatma -> çıkış ----
  // Her parça kendi kanalında çalar: parça değişince eskisinin süren uzun notaları sönüp gider, yenisiyle çakışmaz.
  const level = () => 0.32 * vol / 0.7 * (hype ? 1.18 : 1);
  let group = null;
  function build(ctx, dest) {
    ac = ctx;
    out = ac.createGain(); out.gain.value = level(); out.connect(dest);
    const comp = ac.createDynamicsCompressor(), soft = ac.createBiquadFilter();
    comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    soft.type = 'highshelf'; soft.frequency.value = 5200; soft.gain.value = -4;   // saatlerce dinlenir: tizin ucu törpülü
    comp.connect(soft).connect(out);
    bus = ac.createGain(); bus.connect(comp);
    // yapay yankı: üstel sönen gürültüden üretilmiş impuls
    verb = ac.createConvolver(); verb.connect(comp); setIR();
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  function newGroup(fade = 1.2) {
    endGroup(); const t = ac.currentTime, dry = ac.createGain(), wet = ac.createGain(), lvl = TRACKS[track].lvl || 1, G = { dry, wet, pans: {}, sends: {}, loops: [] };
    for (const g of [dry, wet]) { if (fade) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + fade); } else g.gain.value = lvl; }
    dry.connect(bus); wet.connect(verb);
    for (const [k, v] of [['lo', 0.12], ['mid', 0.3], ['hi', 0.6]]) { const g = amp(v); g.connect(wet); G.sends[k] = g; }
    group = G;
    if (TRACKS[track].bed && quality !== 'low') bed(TRACKS[track].bed);
  }
  function endGroup() {
    const G = group; group = null; if (!G) return; const t = ac.currentTime;
    for (const g of [G.dry, G.wet]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.12); }
    G.loops.forEach(n => { try { n.stop(t + 0.8); } catch (e) {} });
    setTimeout(() => { G.dry.disconnect(); G.wet.disconnect(); }, 1000);
  }
  // parçanın altındaki doğa sesi: yağmur (ince, sabit) ya da deniz (11 sn'de bir gelip giden dalga)
  function bed(kind) {
    const s = ac.createBufferSource(), rain = kind === 'rain', f = filt(rain ? 'bandpass' : 'lowpass', rain ? 2300 : 420, 0.4), g = amp(rain ? 0.012 : 0.03);
    s.buffer = noise; s.loop = true; s.connect(f).connect(g); g.connect(group.dry); s.start(); group.loops.push(s);
    if (!rain) { const l = osc('sine', 0.09), d = amp(0.022); l.connect(d).connect(g.gain); l.start(); group.loops.push(l); }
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
  // pan: enstrümanın masadaki yeri (-1 sol … 1 sağ). Aynı yerdekiler tek düğümü paylaşır.
  function route(node, v = 'mid', pan = 0) {
    const G = group;
    if (!pan) node.connect(G.dry); else { if (!G.pans[pan]) { G.pans[pan] = ac.createStereoPanner(); G.pans[pan].pan.value = pan; G.pans[pan].connect(G.dry); } node.connect(G.pans[pan]); }
    if (v && quality !== 'low') node.connect(G.sends[v]);
  }
  const PAN = { hat: 0.5, ride: 0.55, shaker: -0.6, rim: -0.4, tek: 0.45, ka: -0.5, brush: -0.35 };
  // sahne: ezgi ortaya yakın, eşlik yana açık; aynı çalgının notaları da sağa sola dağılır (piyanoda pesler solda, tizler sağda)
  let place = 0;
  const spread = (inst, m) => { const w = inst === 'piyano' ? Math.max(-0.5, Math.min(0.5, (m - 64) / 32)) : ((m * 5) % 7 - 3) / 3 * 0.32; return Math.round(Math.max(-0.85, Math.min(0.85, place + w)) * 10) / 10; };
  function noiseSrc(t, dur) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = dur > 1.4; s.start(t, Math.random() * 0.5, dur + 0.05); return s; }
  // hızlı vuruş + üstel sönüm zarfı
  function hit(g, t, peak, decay, attack = 0.004) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  // ---- telli çalgılar ve piyano: tel bir kez hesaplanır (3 yarım tonda bir), aradaki sesler hızla ayarlanır; çalarken işlemciyi yormaz ----
  // Ses, telin titreşim tonlarının toplamıdır: hangi tonun ne kadar güçlü olduğu mızrabın teldeki yerine, ne kadar uzadığı tele, rengi gövdeye bağlıdır.
  // pick: mızrabın yeri (0 köprü, 0.5 orta) · roll: tizlerin zayıflaması · t60: ana tonun sönmesi (sn, 220 Hz'de) · hi: tizlerin çabuk sönmesi (Hz)
  // body: gövde tınlaması [Hz, genişlik, güç] · nail: mızrap sesi · multi: aynı sese akortlu teller (cent) · ring: tel en az bu kadar uzar (sn)
  const STRING = {
    gitar: { pick: 0.15, roll: 1, t60: 5.2, hi: 5200, slow: 0.5, fast: 0.13, body: [[108, 50, 0.5], [215, 80, 0.5], [900, 500, 0.35], [2600, 1200, 0.4]], nail: 0.55, nailF: 0.4, multi: [0], ring: 2.4, rel: 0.09, g: 1, verb: 'mid' },
    baglama: { pick: 0.09, roll: 0.72, t60: 2.4, hi: 3600, body: [[340, 150, 1.1], [760, 300, 1], [2800, 1200, 0.8]], nail: 0.9, nailF: 0.6, multi: [-4, 5], ring: 0.9, g: 0.8, verb: 'lo' },
    kanun: { pick: 0.12, roll: 0.82, t60: 3.6, hi: 4200, body: [[280, 140, 0.6], [1100, 500, 0.8], [3400, 1500, 0.6]], nail: 0.6, nailF: 0.55, multi: [-3, 4], ring: 1.8, g: 0.72, verb: 'mid' },
    piyano: { multi: [0], ring: 0.5, rel: 0.11, g: 1, verb: 'mid' },
  };
  const strings = new Map(), SR = 24000;
  function stringBuf(inst, base) {
    const id = inst + base; let b = strings.get(id); if (b) { strings.delete(id); strings.set(id, b); return { b, base }; }   // son kullanılan sona
    if (!jobs.has(id)) { jobs.set(id, makeString(inst, base, id)); pump(); }
    let near = null;                                                       // tel hazırlanana kadar aynı çalgının en yakın teli çalar
    for (const k of strings.keys()) if (k.startsWith(inst)) { const o = +k.slice(inst.length); if (Math.abs(o - base) <= 9 && (near == null || Math.abs(o - base) < Math.abs(near - base))) near = o; }
    return near == null ? null : { b: strings.get(inst + near), base: near };
  }
  // Teller oyunu dondurmasın diye parça parça hesaplanır: her seferinde en çok 4 ms, arada oyuna yer açılır
  const jobs = new Map(); let pumping = false;
  function pump() {
    if (pumping) return; pumping = true;
    const run = () => {
      const t0 = performance.now();
      while (jobs.size && performance.now() - t0 < 4) { const [id, j] = jobs.entries().next().value; if (j.next().done) jobs.delete(id); }
      if (jobs.size) setTimeout(run, 12); else pumping = false;
    };
    setTimeout(run, 0);
  }
  function* makeString(inst, base, id) {
    const x = yield* render(inst, base), y = yield* render(inst, base), n = x.length; let b;    // iki ayrı vuruş: iki mikrofon gibi, gerçek stereo
    b = ac.createBuffer(2, n, SR); const l = b.getChannelData(0), q = b.getChannelData(1);
    for (let i = 0; i < n; i++) { l[i] = 0.85 * x[i] + 0.25 * y[i]; q[i] = 0.25 * x[i] + 0.85 * y[i]; }
    strings.set(id, b); if (strings.size > 32) strings.delete(strings.keys().next().value);
  }
  function* render(inst, base) {
    const S = STRING[inst], f = mtof(base), n = Math.floor(SR * 3.2), d = new Float32Array(n);
    if (inst === 'piyano') {                                               // çekiç üç tele birden vurur: ses önce hızla düşer, sonra teller hafifçe dalgalanarak uzun uzun söner
      const B = 0.00028 * Math.pow(2, (base - 57) / 14), put = (fk, a, tau, len = n) => {
        const w = 2 * Math.PI * fk / SR, c2 = 2 * Math.cos(w), ph = Math.random() * 6.28, q = Math.exp(-1 / (tau * SR)); let y1 = Math.sin(ph - w), y0 = Math.sin(ph), e = a;
        for (let i = 0; i < len; i++) { d[i] += y0 * e; const y = c2 * y0 - y1; y1 = y0; y0 = y; e *= q; }
      };
      for (let k = 1; k <= 20; k++) {
        const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 8500) break;
        const db = -4 * Math.log2(k) - 4.6 * (fk - f) / 1000 + (Math.random() * 4 - 2), A = Math.pow(10, db / 20), s = 0.4 / (1 + fk / 2600), tau = 0.95 / (1 + fk / 2400) * Math.pow(262 / f, 0.2);
        put(fk, A * (1 - s), 0.13 / (1 + fk / 5000) * Math.pow(262 / f, 0.25), SR); yield; put(fk, A * s * 0.8, tau); yield; put(fk + 0.4, A * s * 0.3, tau * 1.1); yield;
      }
      for (const x of [92, 148, 231, 337, 480]) put(x, 0.1, 0.022, SR * 0.15);   // ses tahtasının tok vuruşu
      let lp = 0; for (let i = 0; i < SR * 0.03; i++) { lp += 0.22 * (Math.random() * 2 - 1 - lp); d[i] += lp * 0.4 * Math.exp(-i / (SR * 0.007)); }
      for (let i = 0; i < 110; i++) d[i] *= Math.sin(i / 110 * Math.PI / 2);
    } else {
      const T1 = S.t60 * Math.pow(220 / f, 0.42), add = (fk, a, tau, len = n) => {
        const w = 2 * Math.PI * fk / SR, c2 = 2 * Math.cos(w), ph = Math.random() * 0.9, q = Math.exp(-1 / (tau * SR)); let y1 = Math.sin(ph - w), y0 = Math.sin(ph), e = a;
        for (let i = 0; i < len; i++) { d[i] += y0 * e; const y = c2 * y0 - y1; y1 = y0; y0 = y; e *= q; }
      };
      for (let k = 1; k <= 28; k++) {
        const fk = f * k * Math.sqrt(1 + 0.00006 * k * k); if (fk > 9500) break;
        let a = (0.12 + Math.abs(Math.sin(Math.PI * k * S.pick))) / Math.pow(k, S.roll), g = 1; for (const [bf, bw, bg] of S.body) g += bg / (1 + ((fk - bf) / bw) ** 2);
        a *= g * (0.92 + Math.random() * 0.16); const tau = T1 / 6.9 / (1 + Math.pow(fk / S.hi, 1.3));
        const sl = S.slow || 0.5; add(fk, a * (1 - sl), S.fast || tau * 0.35); yield; add(fk, a * sl * 0.85, tau); yield; add(fk + 0.3, a * sl * 0.2, tau); yield;              // önce hızlı, sonra yavaş söner: gerçek tel gibi
      }
      for (const [bf, , bg] of S.body.slice(0, 2)) add(bf, bg * 0.12, 0.035, SR * 0.2);   // gövdenin tok vuruşu
      let lp = 0; for (let i = 0; i < SR * 0.012; i++) { lp += S.nailF * (Math.random() * 2 - 1 - lp); d[i] += lp * S.nail * Math.exp(-i / (SR * 0.003)); }   // mızrabın tele değişi
      for (let i = 0; i < 24; i++) d[i] *= i / 24;
    }
    let e = 0; for (let i = 0; i < SR * 0.5; i++) e += d[i] * d[i]; const k = 0.22 / Math.sqrt(e / (SR * 0.5) + 1e-9), tail = SR * 0.25;
    for (let i = 0; i < n; i++) d[i] *= k * Math.min(1, (n - i) / tail);
    return d;
  }
  // key verilirse aynı teldeki önceki nota susar (gitarda bir telden tek ses çıkar); force: vuruş gücü, sert vuruş daha parlaktır
  let held = {};
  function string(inst, m, t, dur, v, verb, key, force = 0.8) {
    if (inst === 'gitar' && m < 40) m += 12;                               // gitarın en kalın teli mi (E2)
    const S = STRING[inst], want = Math.round(m / 3) * 3, got = stringBuf(inst, want); if (!got) return;   // ilk tel daha hazır değil: bu nota atlanır
    const { b, base } = got, g = amp(0), lp = filt('lowpass', Math.min(11000, 900 + 7500 * force * force + mtof(m) * 1.5), 0.4), rel = S.rel || 0.12, end = Math.min(2.7, Math.max(dur, S.ring));
    g.gain.setValueAtTime(v * S.g, t); g.gain.setTargetAtTime(0, t + end, rel); lp.connect(g); route(g, verb || S.verb, spread(inst, m));
    S.multi.forEach((c, i) => { const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = Math.pow(2, (m - base + c / 100) / 12); s.connect(lp); s.start(t + i * 0.007); s.stop(t + end + rel * 6); });
    if (key) { const p = held[key]; if (p && p.end > t) { p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, 0.025); } held[key] = { g, end: t + end }; }
  }
  // ---- eller: gitar ve piyano nota nota serpiştirilmez, o çalgının gerçek çalınışıyla eşlik eder ----
  const human = () => Math.random() * 0.012;
  // gitar: her telde akorun en yakın perdesi basılır (açık pozisyon). Parmakla çalış: başparmak basta, diğerleri ince tellerde. Pena: aşağı-yukarı tarama
  const OPEN = [40, 45, 50, 55, 59, 64], FINGER = [['b', 3, 4, 5, 'B', 3, 5, 4], ['b', 3, 4, 3, 5, 3, 4, 3], ['b', 4, 3, 5, 'B', 4, 3, 5], ['b', 3, 4, 5, 4, 3, 4, 3]], STRUM = ['D...D.U...U.D.U.', 'D.....D.U.U.D...', 'D...D...D...D.U.'];
  function fingers(C) {
    const pcs = C.n.concat(C.b).map(pc), fr = OPEN.map(o => { for (let f = 0; f < 6; f++) if (pcs.includes(pc(o + f))) return o + f; return null; });
    let b = 0; for (let i = 2; i >= 0; i--) for (let f = 0; f < 5; f++) if (pc(OPEN[i] + f) === pc(C.b)) { b = i; fr[i] = OPEN[i] + f; }
    for (let i = 0; i < b; i++) fr[i] = null;
    return { fr, b };
  }
  function guitarist(H, C, t, s, beat, vol) {
    const { fr, b } = fingers(C), play = (i, at, v, f) => fr[i] != null && string('gitar', fr[i], at, 2.4, v * vol, 'mid', 'tel' + i, f);
    if (H.style === 'pena') {
      const c = STRUM[H.k % STRUM.length][s]; if (c === 'D') for (let i = b; i < 6; i++) play(i, t + (i - b) * 0.013, (s ? 0.05 : 0.065) * (0.9 + Math.random() * 0.2), s ? 0.62 : 0.75);
      else if (c === 'U') for (let i = 5; i > 2; i--) play(i, t + (5 - i) * 0.01, 0.038, 0.55);
      return;
    }
    if (s % 2) return; const x = FINGER[H.k % FINGER.length][s / 2], i = x === 'b' ? b : x === 'B' ? Math.min(3, b + 1 + (fr[b + 1] == null)) : x;
    play(i, t + human(), typeof x === 'string' ? 0.12 : 0.085 * (0.85 + Math.random() * 0.25), typeof x === 'string' ? 0.6 : 0.7); if (s === 0 && H.k % 2) play(5, t + human(), 0.07, 0.65);
  }
  // piyano: sol el kök-beşli-oktav-onlu gezinir ya da bas + akor çalar; pedal akor değişene kadar basılıdır
  function pianist(H, C, t, s, beat, vol, left) {
    const r = C.b < 38 ? C.b + 12 : C.b, tone = [...new Set(C.n.concat(C.b).map(n => pc(n - r)))].sort((a, b) => a - b), third = tone.find(x => x === 3 || x === 4) ?? tone[1], fifth = tone.find(x => x > 5 && x < 9) ?? 12;
    const hit = (m, v, f) => string('piyano', m, t + human(), Math.min(2.7, left), v * vol * (0.9 + Math.random() * 0.2), 'mid', null, f);
    if (H.style === 'akor') { if (s === 0) { hit(r, 0.13, 0.6); hit(r - 12 < 28 ? r : r - 12, 0.08, 0.5); } else if (s === 4 || s === 8 || s === 12) { const up = C.n.slice(-3); up.forEach(m => hit(m, s === 8 ? 0.055 : 0.043, 0.45)); } return; }
    const L = H.style === 'gece' ? [0, null, fifth, null, 12, null, 12 + third, null] : [0, fifth, 12, 12 + third, 12 + fifth - (fifth === 12 ? 12 : 0), 12 + third, 12, fifth];
    if (s % 2 === 0 && L[s / 2] != null) hit(r + L[s / 2], s ? 0.06 : 0.12, s ? 0.45 : 0.6);
  }

  // ---- uzun sesli çalgılar: yaylılar ve üflemeliler. Notalar birbirine bağlanır (kayarak geçer), titreşim ses oturunca başlar ----
  // h: üst tonların gücü · att: girişin yumuşaklığı · vib: [hız Hz, derinlik] · glide: notadan notaya kayma · noise: yay / nefes sesi · form: gövde
  const WIND = {
    keman: { h: null, att: 0.085, rel: 0.22, vib: [5.7, 0.0055], glide: 0.055, noise: 0.05, lp: 3600, form: [[300, 3], [520, 4], [1250, -4], [2700, 5]], g: 0.34, verb: 'mid' },
    celo: { h: null, att: 0.11, rel: 0.3, vib: [5, 0.0045], glide: 0.08, noise: 0.04, lp: 1900, form: [[115, 3], [230, 5], [600, -3], [1400, 3]], g: 0.3, verb: 'mid' },
    ney: { h: [1, 0.34, 0.16, 0.05, 0.03], att: 0.13, rel: 0.2, vib: [4.6, 0.0045], glide: 0.07, noise: 0.34, lp: 4200, form: [], g: 0.56, verb: 'hi' },
    klarnet: { h: [1, 0.04, 0.52, 0.05, 0.27, 0.05, 0.14, 0.03, 0.06], att: 0.045, rel: 0.12, vib: [5.2, 0.0035], glide: 0.09, noise: 0.03, lp: 3000, form: [[1500, 2]], g: 0.6, verb: 'mid' },
  };
  let waves = {}, lead = null;                                             // lead: önceki uzun nota (bağlamak için)
  function wind(inst, m, t, dur, v, verb) {
    const W = WIND[inst], f = mtof(m), g = amp(0), lp = filt('lowpass', W.lp, 0.5), end = t + dur, near = lead && lead.inst === inst && t - lead.end < 0.12 && Math.abs(lead.m - m) < 9;
    let n = lp; for (const [fr, db] of W.form) { const p = filt('peaking', fr, 1.1); p.gain.value = db; n.connect(p); n = p; } n.connect(g); route(g, verb || W.verb); if (quality !== 'low') { const d = ac.createDelay(0.05), dg = amp(0.38); d.delayTime.value = 0.017; g.connect(d).connect(dg); route(dg, null, place > 0 ? -0.8 : 0.8); route(g, null, place > 0 ? 0.5 : -0.5); }   // odanın yan duvarından dönen ses: stereo genişlik
    const from = near ? mtof(lead.m) : f * (inst === 'ney' ? 0.965 : 0.988), lfo = osc('sine', W.vib[0] * (0.94 + Math.random() * 0.12)), dep = amp(0); lfo.connect(dep);
    dep.gain.setValueAtTime(0, t); dep.gain.setValueAtTime(0, t + Math.min(0.22, dur * 0.5)); dep.gain.linearRampToValueAtTime(f * W.vib[1], t + Math.min(0.75, dur)); lfo.start(t); lfo.stop(end + W.rel + 0.1);
    for (const dt of W.h ? [0] : [-4, 4]) {
      const o = osc('sawtooth', f); if (W.h) { if (!waves[inst]) { const im = new Float32Array(W.h.length + 1); W.h.forEach((a, i) => { im[i + 1] = a; }); waves[inst] = ac.createPeriodicWave(new Float32Array(im.length), im); } o.setPeriodicWave(waves[inst]); } else { if (!waves.yay) { const im = new Float32Array(17); for (let k = 1; k < 17; k++) im[k] = Math.pow(k, -1.35); waves.yay = ac.createPeriodicWave(new Float32Array(17), im); } o.setPeriodicWave(waves.yay); }   // yaylı: testereden yumuşak
      o.detune.value = dt; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + W.glide); dep.connect(o.frequency); o.connect(lp); o.start(t); o.stop(end + W.rel + 0.1);
    }
    const s = noiseSrc(t, dur + W.rel), nf = filt('bandpass', inst === 'ney' ? Math.min(5000, f * 3) : 2600, 0.9), ng = amp(v * W.g * W.noise); s.connect(nf).connect(ng).connect(g);
    const p = v * W.g, a = near ? W.att * 0.55 : W.att;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p * 0.86, t + a); g.gain.linearRampToValueAtTime(p, t + Math.max(a + 0.02, dur * 0.55)); g.gain.linearRampToValueAtTime(p * 0.72, Math.max(end, t + a + 0.04)); g.gain.linearRampToValueAtTime(0.0001, Math.max(end, t + a + 0.04) + W.rel);
    lead = { inst, m, end };
  }

  // ---- enstrümanlar ----
  function voice(inst, m, t, dur, v, verb) {
    const f = mtof(m), end = t + dur + 1.2;
    if (STRING[inst]) return string(inst, m, t, dur, v, verb);
    if (WIND[inst]) return wind(inst, m, t, dur, v, verb);
    if (inst === 'rhodes') {                                               // FM: tını gibi parlak başlayıp yumuşayan elektrik piyano
      const c = osc('sine', f), mo = osc('sine', f), mg = amp(0), g = amp(0), lp = filt('lowpass', 2800);
      mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.5);
      mo.connect(mg).connect(c.frequency); c.connect(lp).connect(g); route(g, verb || 'mid', spread(inst, m));
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
      c.start(t); mo.start(t); c.stop(end); mo.stop(end);
    } else if (inst === 'pluck' || inst === 'oud') {                       // telli: parlak saldırı, kapanan filtre
      const o = osc('triangle', f), g = amp(0), lp = filt('lowpass', 3000, 0.7);
      const top = inst === 'oud' ? 2600 : 4200, dec = inst === 'oud' ? 0.55 : 0.4;
      lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(420, t + dec);
      if (inst === 'oud') { o.frequency.setValueAtTime(f * 1.025, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); }   // mızrap kayması
      o.connect(lp).connect(g); route(g, verb || 'mid', spread(inst, m)); hit(g, t, v, dec + 0.15, 0.003);
      o.start(t); o.stop(t + dec + 0.3);
    } else if (inst === 'marimba') {                                       // tahta tokmak: temel + 4. harmonik çok kısa
      const a = osc('sine', f), b = osc('sine', f * 4), ga = amp(0), gb = amp(0);
      a.connect(ga); b.connect(gb); route(ga, verb || 'lo', spread(inst, m)); route(gb, verb || 'lo', spread(inst, m));
      hit(ga, t, v, 0.5, 0.002); hit(gb, t, v * 0.22, 0.07, 0.002);
      a.start(t); b.start(t); a.stop(t + 0.6); b.stop(t + 0.15);
    } else if (inst === 'bell') {                                          // çan: uyumsuz kısmi tonlar, uzun kuyruk
      [[1, 1, 2.4], [2.76, 0.35, 0.9], [5.4, 0.15, 0.35]].forEach(([r, a, d]) => {
        const o = osc('sine', f * r), g = amp(0); o.connect(g); route(g, verb || 'hi', spread(inst, m)); hit(g, t, v * a, d, 0.003); o.start(t); o.stop(t + d + 0.1);
      });
    } else if (inst === 'pad') {                                           // yumuşak yaylı zemini: testere dalgası yok (sürekli vızıltı yapıyordu); akor bitmeden söner, araya sessizlik girer
      if (!waves.pad) waves.pad = ac.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.22, 0.07, 0.02]));
      const up = Math.min(1.6, dur * 0.35), hold = t + dur * 0.62, off = t + dur * 0.97;
      for (const side of [-1, 1]) {                                        // iki ses, iki kulakta hafif ayrık
        const o = osc('sine', f), g = amp(0); o.setPeriodicWave(waves.pad); o.detune.value = side * 4; o.connect(g); route(g, verb || 'mid', side * 0.7);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.62, t + up); g.gain.setValueAtTime(v * 0.62, hold); g.gain.linearRampToValueAtTime(0.0001, off);
        o.start(t); o.stop(off + 0.05);
      }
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
    s.connect(f).connect(g); route(g, verb, PAN[k]); hit(g, t, lvl * v, dec, k === 'brush' ? 0.02 : 0.002);
    if (k === 'snare' || k === 'tek' || k === 'rim') {                     // gövde tonu
      const o = osc('triangle', k === 'snare' ? 190 : k === 'tek' ? 900 : 1700), og = amp(0);
      o.connect(og); route(og, verb, PAN[k]); hit(og, t, lvl * v * 0.6, 0.06, 0.002); o.start(t); o.stop(t + 0.1);
    }
  }
  function crackle(t) {                                                   // plak cızırtısı / cama vuran yağmur
    const s = noiseSrc(t, 0.004), f = filt('highpass', 2500), g = amp(0);
    s.connect(f).connect(g); route(g, null); hit(g, t, 0.02 + Math.random() * 0.05, 0.004, 0.0005);
  }

  // ---- melodi: iki ölçülük motifler. a - a' - b - a diye gider; son cümle akorun içinde uzun bir notaya oturur ----
  // Motif: 16 sekizlik içinde { i: yer, d: çıkış notasına göre basamak, l: uzunluk }
  let ma = null, mb = null, anchor = 0, skipPhrase = false;
  function motif(d) {
    const n = Math.max(2, Math.min(9, Math.round(16 * d * (0.8 + Math.random() * 0.4)))), left = Array.from({ length: 15 }, (_, i) => i), at = [];
    const w = i => (i % 8 === 0 ? 3.2 : i % 4 === 0 ? 2.2 : i % 2 === 0 ? 1.6 : 0.8) * (i > 12 ? 0.3 : 1);
    while (at.length < n) { let x = Math.random() * left.reduce((a, i) => a + w(i), 0), k = 0; while ((x -= w(left[k])) > 0 && k < left.length - 1) k++; at.push(left.splice(k, 1)[0]); }
    at.sort((a, b) => a - b); let g = pick([0, 0, 1, 2]);
    return at.map((i, k) => { if (k) g += Math.abs(g) > 3 ? -Math.sign(g) : pick([-2, -1, -1, 1, 1, 2]); return { i, d: g, l: Math.min(6, (k + 1 < at.length ? at[k + 1] : 16) - i) }; });
  }
  const pc = m => ((m % 12) + 12) % 12;
  // akorda dizinin dışında bir ses varsa ona yarım ton değen dizi notaları çalınmaz (çakışma olmasın)
  function poolOf(M, C) {
    const odd = C.n.map(pc).filter(x => !M.scale.includes(x)), ok = M.scale.filter(x => !odd.some(o => pc(o - x) === 1 || pc(x - o) === 1)).concat(odd), p = [];
    for (let m = M.lo; m <= M.hi; m++) if (ok.includes(pc(m))) p.push(m);
    return p;
  }
  function melody(T, C, t, e, beat, lite) {                                // e: iki ölçü içindeki sekizlik (0..15)
    const M = T.mel2 && cycle(T, Math.floor(bar / (T.bpc || 1))) === 'B' ? T.mel2 : T.mel, pool = poolOf(M, C), slot = Math.floor(bar / 2) % 4, tone = m => C.n.some(n => pc(n - m) === 0);
    const snap = i => { let best = i, bd = 99; pool.forEach((m, k) => { const d = Math.abs(k - i); if (tone(m) && d < bd) { bd = d; best = k; } }); return best; };
    if (!ma || (e === 0 && slot === 0 && bar % 16 === 0)) { if (!ma || chance(0.55)) ma = motif(M.d); mb = motif(M.d * 0.85); if (bar === 0 && T.solo && !ma.some(x => x.i === 0)) ma.unshift({ i: 0, d: 0, l: Math.min(6, ma[0].i) }); }   // ilk vuruşta ezgi başlasın
    if (e === 0 || mel == null) {
      const mid = M.home && slot % 3 === 0 ? pool.reduce((a, m, k) => (Math.abs(m - M.home) < Math.abs(pool[a] - M.home) ? k : a), 0) : Math.floor(pool.length * 0.45);
      anchor = snap(mid + (slot === 2 ? 2 : 0)); skipPhrase = !T.solo && slot === 1 && chance(0.18);   // arada bir cümle boş geçer: müzik nefes alır
    }
    const N = (slot === 2 ? mb : ma).find(x => x.i === e); if (!N || skipPhrase || (lite && e % 2 && chance(0.6))) return;
    const lastOne = slot === 3 && e >= 8 && e === (ma.filter(x => x.i >= 8 && x.i <= 12).slice(-1)[0] || {}).i; if (slot === 3 && e > 12) return;
    let i = anchor + N.d + (slot === 1 && N === ma[ma.length - 1] ? pick([-1, 1]) : 0); i = Math.max(0, Math.min(pool.length - 1, i));
    if (e % 4 === 0 || lastOne) i = snap(i);
    mel = pool[i]; const len = (lastOne ? 16 - e : N.l) * beat / 2 * (M.leg ? 0.98 : 0.85), v = M.g * (e % 8 === 0 ? 1.05 : e % 2 ? 0.78 : 0.92) * (0.93 + Math.random() * 0.14);
    if (M.grace && i + 1 < pool.length && N.l > 1 && chance(M.grace)) { voice(M.inst, pool[i + 1], t, 0.06, v * 0.6, M.verb); t += 0.07; }   // çarpma
    if (M.trem && len > beat * 0.9 && chance(M.trem)) { const k = Math.floor(len / (beat / 4)); for (let q = 0; q < k; q++) voice(M.inst, mel, t + q * beat / 4, 0.1, v * (0.5 + 0.4 * q / k), M.verb); return; }   // kanunda uzun ses: art arda vuruş
    if (M.inst === 'piyano' || M.inst === 'gitar') {                       // sağ el: güçlü vuruşta ezginin altına akordan bir ses
      const under = pool.filter(m => tone(m) && mel - m >= 3 && mel - m <= 9).pop(); if (under && e % 4 === 0 && chance(0.55)) voice(M.inst, under, t, len, v * 0.5, M.verb);
    }
    voice(M.inst, mel, t, len, v, M.verb);
  }
  const vel = (pat, s) => { const c = pat[s % pat.length]; return c === 'x' ? 1 : c === 'o' ? 0.55 : 0; };

  // ---- bölümler: giriş 4 ölçü, sonra A A B A nefes B A … (bir bölüm = akorların bir turu) ----
  const FORM = ['A', 'A', 'B', 'A', 'x', 'B', 'A'];
  const cycle = (T, ch) => FORM[Math.floor(ch / T.chords.length) % FORM.length];
  const partAt = (T, b) => (b < 4 ? 'i' : cycle(T, Math.floor(b / (T.bpc || 1))));
  const chordAt = (T, ch) => (cycle(T, ch) === 'B' && T.chordsB ? T.chordsB : T.chords)[ch % T.chords.length];
  function schedule(t) {
    const T = TRACKS[track], s = step % T.div, bpc = T.bpc || 1, beat = 60 / T.bpm / rate;
    const part = partAt(T, bar), C = chordAt(T, Math.floor(bar / bpc)), N = chordAt(T, Math.floor(bar / bpc) + 1);
    const guest = x => T.solo && !hype && bar < 2 && x !== T.name,   // enstrüman parçası: ilk iki ölçü yalnız seçilen çalgı duyulur, eşlik sonra girer
      full = hype || part === 'A' || part === 'B', rest = part === 'x' && !hype;   // giriş ve nefes bölümünde vurmalılar ve melodi çekilir
    const chordStart = s === 0 && bar % bpc === 0, per = T.div / 4;           // per: vuruş başına adım
    const lite = quality === 'low';                                       // Düşük: arpej ve cızırtı yok, melodi seyrek
    place = 0.35;
    if (T.pad && chordStart && !guest('pad')) C.n.forEach(m => voice('pad', m, t, beat * 4 * bpc, T.pad.g, T.pad.verb));
    if (T.drone && s === 0 && !guest('drone')) T.drone.m.forEach((m, i) => voice('kanun', m + 12, t + i * 0.03, beat * 3.5, T.drone.g * 0.6, 'mid'));   // dem: kesintisiz uğultu değil, ölçü başında tele vuruş
    if (T.comp) {
      const v = vel(T.comp.pat, s);
      if (v && !guest(T.comp.inst) && !chance(T.comp.skip || 0)) C.n.forEach((m, i) => voice(T.comp.inst, m + (T.comp.oct || 0), t + i * (T.comp.strum || 0), beat * T.comp.len, T.comp.g * v));
    }
    place = -0.35;
    if (T.arp && (!lite || T.arp.keep) && !guest(T.arp.inst) && vel(T.arp.pat, s)) {
      const up = [...C.n, ...C.n.map(m => m + 12)], seq = [...up, ...up.slice(1, -1).reverse()]; if (chordStart && T.arp.keep) arpI = 0;
      voice(T.arp.inst, seq[arpI++ % seq.length] + (T.arp.oct || 0), t, beat * 0.5, T.arp.g * (0.8 + Math.random() * 0.3));
    }
    place = T.hand && T.hand.inst === T.name ? 0 : -0.3;
    if (T.hand && !guest(T.hand.inst)) { const left = beat * (4 * bpc - (bar % bpc) * 4 - s / per); (T.hand.inst === 'gitar' ? guitarist : pianist)(T.hand, C, t, s, beat, (T.hand.g || 1) * (rest ? 0.8 : 1), left); }
    place = 0;
    if (T.bass && !guest(T.bass.inst || 'bass')) {
      if (T.bass.walk) {                                                   // caz yürüyen bas: kök, üçlü/beşli, beşli, sonraki köke yarım ton yaklaşma
        if (s % per === 0) {
          const q = s / per, r = C.b;
          const over = C.n.map(n => r + pc(n - r)).filter(m => m > r);         // yalnız o akorun sesleri
          const m = q === 0 ? r : q === 3 ? N.b + pick([-1, 1]) : pick(over);
          voice('bass', m, t, beat * 0.9, T.bass.g * (q === 0 ? 1 : 0.85));
        }
      } else {
        const v = vel(T.bass.pat, s);
        if (v) {
          const fifth = C.n.some(n => pc(n - C.b) === 7) ? 7 : 12, m = s === 0 ? C.b : T.bass.pulse ? C.b + (chance(0.15) ? 12 : 0) : C.b + pick([0, 0, fifth, 12]);
          if (!rest || s === 0) voice(T.bass.inst || 'bass', m, t, beat * (T.bass.len || (T.bass.pulse ? 0.4 : 0.9)), T.bass.g * v);
        }
      }
    }
    if (T.mel && s % (T.div / 8) === 0 && (part !== 'i' || T.solo)) melody(T, C, t, (bar % 2) * 8 + s / (T.div / 8), beat, lite);
    if (T.drums) for (const k in T.drums) {
      if (guest('drums')) break;
      if (!full && (k !== 'hat' && k !== 'ride' && k !== 'shaker' && k !== 'ka' || rest)) continue;
      let v = vel(T.drums[k], s);
      if (!v && (k === 'hat' || k === 'ka' || k === 'shaker') && chance(0.06)) v = 0.4;   // küçük süsleme
      if (v) drum(k, t + (Math.random() - 0.5) * 0.006, v * (0.85 + Math.random() * 0.2));
    }
    if (T.crackle && !lite && chance(T.crackle)) crackle(t + Math.random() * beat / per);
    place = 0.2; if (hype) excite(T, C, t, s, per, beat, lite);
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
    const ahead = document.hidden ? 1.6 : 0.15;                              // pencere arkadayken tarayıcı sayaçları saniyede bire indirir: notalar önceden yazılır, müzik kesilmez
    while (nextT < ac.currentTime + ahead) {
      schedule(nextT);
      rate += Math.max(-0.05, Math.min(0.09, goal(T) - rate));               // hız birkaç vuruşta tırmanır, bitince yumuşakça geri iner
      nextT += unit / rate * (step % 2 === 0 ? 1 + T.swing : 1 - T.swing);
      if (++step % T.div === 0) bar++;
    }
    timer = setTimeout(tick, 25);
  }

  // ---- besteci: ton, dizi, akor yürüyüşü ve ritim her seferinde yeniden seçilir ----
  const MODES = {
    major:  { s: [0, 2, 4, 5, 7, 9, 11], prog: [[0, 5, 3, 4], [0, 4, 5, 3], [0, 3, 4, 3], [5, 3, 0, 4], [1, 4, 0, 0], [0, 2, 3, 4]], mood: 'neşeli' },
    minor:  { s: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 5, 2, 6], [0, 3, 6, 2], [0, 5, 3, 4], [0, 6, 5, 6], [0, 2, 5, 6]], mood: 'hüzünlü' },
    dorian: { s: [0, 2, 3, 5, 7, 9, 10], prog: [[0, 3, 0, 3], [0, 6, 3, 4], [0, 2, 3, 0]], mood: 'lofi' },
    hicaz:  { s: [0, 1, 4, 5, 7, 8, 10], prog: [[0, 3, 0, 6], [0, 0, 3, 6], [0, 6, 3, 0], [0, 1, 0, 6]], triads: true, mood: 'makam' },
    kurdi:  { s: [0, 1, 3, 5, 7, 8, 10], prog: [[0, 6, 5, 0], [0, 3, 6, 0], [0, 1, 6, 0]], triads: true, mood: 'makam' },
    nihavent: { s: [0, 2, 3, 5, 7, 8, 11], prog: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 3, 0, 4]], triads: true, mood: 'makam' },
  };
  const fit = (m, lo, hi) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; };
  // prog: akorların dizideki basamakları. Döner: { n: orta sesler, b: bas }
  const chordsOf = (M, root, prog, lo = 50) => prog.map(d => {
    const deg = k => M.s[(d + k) % 7] + 12 * Math.floor((d + k) / 7);
    return { n: [...new Set((M.triads ? [0, 2, 4] : [0, 2, 4, 6]).map(k => fit(lo - 2 + root + deg(k), lo, lo + 16)))].sort((a, b) => a - b), b: fit(36 + root + M.s[d], 34, 46) };
  });
  // open: gitarın açık tellerine uyan tonlar
  function harmony(modeKey, lo, open) {
    const M = MODES[modeKey], root = open ? pick(modeKey === 'major' ? [0, 2, 4, 7, 9] : [2, 4, 9, 11]) : Math.floor(Math.random() * 12), A = pick(M.prog), other = M.prog.filter(p => p !== A);
    return { root, M, scale: M.s.map(x => (x + root) % 12), chords: chordsOf(M, root, A, lo), chordsB: chordsOf(M, root, pick(other), lo) };
  }
  // Temayı farklı çal: çalgıları, ritmi ve havası aynı kalır; ton, akorlar ve hız değişir
  const VARY = [['major', 'dorian'], ['major'], ['major', 'dorian', 'minor'], ['minor'], ['hicaz', 'nihavent', 'kurdi'], ['minor', 'dorian'], ['major']];
  function vary(i) {
    const B = THEMES[i], h = harmony(pick(VARY[i])), T = { ...B, bpm: Math.round(B.bpm * (0.93 + Math.random() * 0.14)), chords: h.chords, chordsB: h.chordsB, mel: { ...B.mel, scale: h.scale } };
    if (B.mel.home) T.mel.home = fit(60 + h.root, B.mel.lo, B.mel.lo + 11);
    if (B.drone) T.drone = { ...B.drone, m: [fit(36 + h.root, 34, 46), fit(43 + h.root, 41, 53)] };
    return T;
  }
  // Enstrümanlar: öne çıkan çalgı ve ona eşlik edenler. lo-hi: çalgının rahat ses aralığı
  const USUL = [{ dum: 'x.......x.......', tek: '....x.......x...' }, { dum: 'x.....x.........', tek: '....x.....x.x...', ka: '..o.....o.....o.' }, { dum: 'x.......x.......', tek: '..x...x.....x...', ka: '.........o...o.o' }];
  const PICK = ['x.x.x.x.x.x.x.x.', 'x...x.x.x...x.x.', 'x.x...x.x.x...x.'];
  const INST = [
    { id: 'piyano', modes: ['major', 'minor', 'dorian'], bpm: [64, 92], mel: { d: 0.32, lo: 67, hi: 86, g: 0.2 }, make: () => ({ hand: { inst: 'piyano', style: pick(['balad', 'akor', 'gece']), k: Math.floor(Math.random() * 12), g: 1 } }) },
    { id: 'gitar', modes: ['major', 'minor', 'dorian'], bpm: [72, 104], roots: 1, mel: { d: 0.26, lo: 64, hi: 79, g: 0.17 }, make: () => ({ hand: { inst: 'gitar', style: pick(['parmak', 'parmak', 'pena']), k: Math.floor(Math.random() * 12), g: 1.15 } }) },
    { id: 'keman', modes: ['minor', 'nihavent', 'major'], bpm: [60, 80], mel: { d: 0.27, lo: 62, hi: 84, g: 0.1, leg: 1 }, make: () => (chance(0.5) ? { hand: { inst: 'gitar', style: pick(['parmak', 'parmak', 'pena']), k: Math.floor(Math.random() * 12), g: 0.75 } } : { hand: { inst: 'piyano', style: pick(['balad', 'akor', 'gece']), k: Math.floor(Math.random() * 12), g: 0.75 } }) },
    { id: 'celo', modes: ['minor', 'major', 'nihavent'], bpm: [56, 74], lo: 55, mel: { d: 0.22, lo: 43, hi: 62, g: 0.13, leg: 1 }, make: () => ({ hand: { inst: 'piyano', style: pick(['balad', 'akor', 'gece']), k: Math.floor(Math.random() * 12), g: 0.75 } }) },
    { id: 'ney', modes: ['hicaz', 'kurdi', 'nihavent'], bpm: [56, 72], home: 1, mel: { d: 0.25, lo: 62, hi: 80, g: 0.12, leg: 1 }, make: h => ({ drone: { m: [fit(36 + h.root, 34, 46), fit(43 + h.root, 41, 53)], g: 0.08 }, comp: { inst: 'kanun', pat: pick(['x...............', 'x.........o.....']), len: 2, g: 0.045, strum: 0.05 }, ...(chance(0.5) ? { drums: USUL[0] } : {}) }) },
    { id: 'klarnet', modes: ['nihavent', 'hicaz', 'minor'], bpm: [76, 102], home: 1, mel: { d: 0.36, lo: 59, hi: 79, g: 0.095, leg: 1, grace: 0.2 }, make: () => ({ comp: { inst: pick(['kanun', 'gitar']), pat: pick(['....x.......x...', 'x...x..x....x...']), len: 0.8, g: 0.05, strum: 0.015 }, bass: { pat: 'x.......x.......', g: 0.11 }, drums: pick(USUL) }) },
    { id: 'baglama', modes: ['kurdi', 'hicaz', 'dorian'], bpm: [84, 110], home: 1, mel: { d: 0.5, lo: 57, hi: 76, g: 0.17, grace: 0.3 }, make: h => ({ comp: { inst: 'baglama', pat: pick(['x...o.x.x...o.o.', 'x.o.x.o.x.o.x.o.']), len: 0.5, g: 0.035, strum: 0.012 }, bass: { pat: 'x.......x.......', g: 0.09 }, ...(chance(0.7) ? { drums: pick(USUL) } : {}) }) },
    { id: 'kanun', modes: ['nihavent', 'hicaz', 'kurdi'], bpm: [72, 94], home: 1, mel: { d: 0.44, lo: 62, hi: 84, g: 0.21, grace: 0.15, trem: 0.45 }, make: () => ({ arp: { inst: 'kanun', pat: pick(PICK), g: 0.06, keep: 1 }, bass: { pat: 'x.......x.......', g: 0.09 }, ...(chance(0.4) ? { drums: USUL[0] } : {}) }) },
  ];
  const FIRST = 8;                                                         // enstrümanların ilk parça numarası
  function compose(i) {
    const I = INST[i - FIRST], key = pick(I.modes), h = harmony(key, I.lo, I.roots), mel = { ...I.mel, inst: I.id, scale: h.scale };
    if (I.home) mel.home = fit(60 + h.root, mel.lo, mel.lo + 11);
    return { name: I.id, mood: h.M.mood, solo: 1, bpm: I.bpm[0] + Math.floor(Math.random() * (I.bpm[1] - I.bpm[0])), div: 16, swing: pick([0, 0, 0.05]), chords: h.chords, chordsB: h.chordsB, mel, lvl: LVL[i], ...I.make(h) };
  }
  // ---- rastgele çal: yarı yarıya ya tek bir enstrümanın parçası ya da karışık bir topluluk; adı da rastgele ----
  // Karışıkta iki ezgi çalgısı sırayla öne çıkar (A bölümü biri, B bölümü öteki), altlarında rastgele bir eşlik. Aynı çalgı üst üste gelmez.
  const DRUMSETS = [null, null, ...THEMES.map(t => t.drums).filter((d, i) => d && i !== 2 && i !== 4)], WORDS = [10, 6];
  let lastLead = null, title = null;
  function surprise() {
    const I = pick(INST.filter(x => x.id !== lastLead)), k = INST.indexOf(I) + FIRST; lastLead = I.id; title = WORDS.map(n => Math.floor(Math.random() * n));
    let T = compose(k), parts = [I.id];
    if (chance(0.55)) {
      const fits = INST.filter(x => x !== I && x.modes.some(m => I.modes.includes(m))), J = pick(fits), key = pick(I.modes.filter(m => J.modes.includes(m))), h = harmony(key, undefined, I.roots || J.roots), east = MODES[key].triads, lvl = k => LVL[k] / LVL[7];
      const side = x => ({ ...x.mel, inst: x.id, scale: h.scale, g: x.mel.g * lvl(INST.indexOf(x) + FIRST), ...(x.home ? { home: fit(60 + h.root, x.mel.lo, x.mel.lo + 11) } : {}) });
      const bpm = Math.round((Math.max(I.bpm[0], J.bpm[0]) + Math.min(I.bpm[1], J.bpm[1])) / 2 * (0.92 + Math.random() * 0.16));
      T = { name: I.id, solo: 1, bpm, div: 16, swing: pick([0, 0, 0.06]), chords: h.chords, chordsB: h.chordsB, mel: side(I), mel2: side(J), lvl: LVL[7] };
      const back = pick(east ? ['gitar', 'kanun'] : ['piyano', 'gitar', 'gitar']);
      if (back === 'kanun') T.arp = { inst: 'kanun', pat: pick(PICK), g: 0.055, keep: 1 }; else T.hand = { inst: back, style: pick(back === 'gitar' ? ['parmak', 'pena'] : ['balad', 'akor', 'gece']), k: Math.floor(Math.random() * 12), g: 0.75 };
      if (chance(0.6)) T.bass = { pat: pick(['x.....x...x.....', 'x.......x.......']), g: 0.08 };
      const d = east ? pick([null, ...USUL]) : pick(DRUMSETS); if (d) T.drums = d;
      parts = [...new Set([I.id, J.id, back])];
    }
    T.parts = parts; T.mood = 'sürpriz'; TRACKS[7] = T; play(7);
    return { name: T.name, mood: T.mood };
  }
  function start(ctx, dest) {
    if (!ac) build(ctx, dest);
    clearTimeout(timer); newGroup();
    playing = true; step = 0; bar = 0; arpI = 0; mel = null; ma = mb = null; lead = null; held = {}; nextT = ac.currentTime + 0.08;
    tick();
  }
  function stop() { playing = false; clearTimeout(timer); timer = null; if (ac) endGroup(); }
  function play(i) { track = i; if (playing) start(ac, null); }
  // listeden seçim: tema özgün hâliyle, enstrüman her seferinde yeni bir parçayla başlar
  function setTrack(i) {
    if (!(i >= 0 && i < FIRST + INST.length) || (i === 7 && !TRACKS[7])) i = 0;
    if (i < 7) TRACKS[i] = THEMES[i]; else if (i >= FIRST) TRACKS[i] = compose(i);
    play(i);
  }
  // "Farklı çal": çalan neyse onun yeni bir yorumu
  function again() { if (track === 7) return surprise(); TRACKS[track] = track < 7 ? vary(track) : compose(track); play(track); }
  document.addEventListener('visibilitychange', () => { if (playing) { clearTimeout(timer); tick(); } });   // arkaya geçerken notalar hemen önceden yazılsın

  return {
    start, stop, setTrack, surprise, again,
    instruments: () => INST.map(i => i.id),
    setQuality: q => { const was = quality; quality = q === 'low' || q === 'high' ? q : 'good'; if (ac && was !== quality && quality !== 'low') setIR(); },
    setHype: on => {
      if (hype === !!on) return; hype = !!on; hypeBar = 0;
      if (hype && playing) { const t = Math.max(ac.currentTime, nextT); drum('kick', t, 1.2); drum('snare', t, 0.9); const r = noiseSrc(t, 0.9), f = filt('highpass', 5200), g = amp(0); r.connect(f).connect(g); route(g, 'hi'); hit(g, t, 0.09, 0.9); }   // giriş vuruşu: değişim hemen duyulsun
      if (out && ac && playing) out.gain.setTargetAtTime(level(), ac.currentTime, 0.2);
    },
    current: () => track,
    info: () => ({ name: TRACKS[track].name, mood: TRACKS[track].mood, parts: TRACKS[track].parts, title: track === 7 ? title : null }),
    isPlaying: () => playing,
    tracks: () => TRACKS.slice(0, 7).map(t => ({ name: t.name, mood: t.mood })),
    volume: () => vol,
    setVolume: v => { vol = Math.max(0, Math.min(1, v)); if (out && ac) out.gain.setTargetAtTime(level(), ac.currentTime, 0.05); },
  };
})();
