// Oyunun sesleri: taşlar, kutlamalar ve müzik kanalı. Ses dosyası yok, hepsi Web Audio ile üretilir; hepsi stereo.
const Sound = (() => {
  let ctx = null, masterGain = null, sfxGain = null;                       // efektler ayrı kanalda: ses düzeyi ayrı ayarlanır
  let sfxVol = 1;
  let isMuted = true;                                                       // oyun sessiz başlar; oyuncu isterse açar
  let isMusicPlaying = false, sleep = null;

  function getCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      // çıkışta sınırlayıcı: büyük kutlama müzikle üst üste binince ses patlamasın
      const lim = ctx.createDynamicsCompressor(), trim = ctx.createGain();
      lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.18; trim.gain.value = 0.7;   // tarayıcının eklediği ~3 dB'yi geri al
      lim.connect(trim).connect(ctx.destination);
      masterGain = ctx.createGain(); masterGain.gain.value = isMuted ? 0 : 1; masterGain.connect(lim);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(masterGain);
    }
    if (ctx.state === 'suspended' && !isMuted) ctx.resume().catch(() => {});
    return ctx;
  }
  const ready = () => (isMuted ? null : getCtx());                          // sessizken ses motoru hiç açılmaz: pil ve işlemci harcamaz

  // ---- yapı taşları ----
  const panned = (ac, pan) => { if (!pan) return sfxGain; const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(sfxGain); return p; };
  // tek nota: yumuşak giriş, üstel sönüm; glide verilirse o frekansa kayar
  function note(ac, t, f, peak, dur, { type = 'sine', pan = 0, att = 0.006, glide = 0, glideT = dur, lp = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(); let n = o;
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + glideT);
    if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; n.connect(q); n = q; }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dur);
    n.connect(g); g.connect(panned(ac, pan)); o.start(t); o.stop(t + att + dur + 0.03);
  }
  // Taş sesi: melamin taşın kendi titreşimleri (uyumsuz, çok kısa) + temas çıtırtısı + altındaki yüzey.
  // rack: ahşap ıstaka (açık, kuru) · felt: çuha (tok, yumuşak). Üç çeşidi önceden hesaplanır, her vuruş biraz farklı hızda çalar.
  const TILE = {
    rack: { m: [[1480, 1, 0.011], [2630, 0.55, 0.008], [4120, 0.28, 0.005], [430, 0.5, 0.016]], n: 0.3, ms: 90 },
    felt: { m: [[1120, 0.8, 0.01], [2080, 0.34, 0.007], [3300, 0.12, 0.004], [205, 0.9, 0.026]], n: 0.2, ms: 140 },
  };
  const tiles = {};
  function tileBuf(ac, kind) {
    if (!tiles[kind]) tiles[kind] = [0, 1, 2].map(() => {
      const T = TILE[kind], sr = ac.sampleRate, n = Math.ceil(sr * T.ms / 1000), b = ac.createBuffer(2, n, sr), det = T.m.map(() => 0.97 + Math.random() * 0.06);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c); let lp = 0;
        T.m.forEach(([f, a, dec], k) => { const w = 2 * Math.PI * f * det[k] / sr, ph = c * 0.5 * k, amp = a * (0.85 + Math.random() * 0.3); for (let i = 0; i < n; i++) d[i] += amp * Math.sin(w * i + ph) * Math.exp(-i / (dec * sr)); });
        for (let i = 0; i < n; i++) { lp += 0.45 * (Math.random() * 2 - 1 - lp); d[i] = (d[i] + lp * T.n * 4 * Math.exp(-i / (0.0022 * sr))) * Math.min(1, i / (0.0006 * sr)) * Math.min(1, (n - i) / (sr * 0.01)) * 0.42; }
      }
      return b;
    });
    return tiles[kind][Math.floor(Math.random() * 3)];
  }
  function tile(ac, t, kind, vol, pan = 0, rate = 1) {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = tileBuf(ac, kind); s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    g.gain.value = vol * (0.88 + Math.random() * 0.2); s.connect(g); g.connect(panned(ac, pan)); s.start(t);
  }
  // sürtünme / hışırtı: iki kulakta ayrı gürültü, bant geçiren süzgeç f1'den f2'ye kayar
  function swish(ac, t, dur, vol, f1, f2, pan = 0, q = 0.8, type = 'bandpass') {
    const b = ac.createBuffer(2, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(panned(ac, pan)); s.start(t);
  }
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const SEAT = [0.35, 0.5, -0.35, -0.5];                                   // atılan taşın masadaki yeri: ben sağ alt, sağdaki, karşıdaki, soldaki

  // ---- taşlar ----
  function playClick(pan = 0) { const ac = ready(); if (ac) tile(ac, ac.currentTime, 'rack', 0.2, pan); }
  // taş masaya: delay, uçan taşın yere değdiği an
  function playDiscard(p = 0, delay = 0) { const ac = ready(); if (ac) tile(ac, ac.currentTime + delay, 'felt', p ? 0.24 : 0.3, SEAT[p]); }
  // taş çekme: çuhada kısa kayma, taş ıstakaya varınca tık
  function playDraw(delay = 0) {
    const ac = ready(); if (!ac) return; const t = ac.currentTime;
    swish(ac, t, 0.13, 0.035, 1500, 2600); tile(ac, t + 0.03 + delay, 'rack', 0.17, 0.05, 0.96);
  }
  // Seri/Çift Diz: taşlar görüntüdeki dalgayla aynı tempoda, soldan sağa yerleşir; sonda iki tok oturma
  function playArrange(n = 14) {
    const ac = ready(); if (!ac) return; const now = ac.currentTime + 0.05, k = Math.min(15, Math.max(4, n));
    for (let i = 0; i < k; i++) tile(ac, now + i * 0.03 + Math.random() * 0.006, 'rack', 0.07 + 0.04 * Math.sin(i / k * Math.PI), (i / (k - 1) - 0.5) * 1.3, 1 + i * 0.012);
    const end = now + k * 0.03 + 0.05; tile(ac, end, 'rack', 0.16, -0.25, 0.72); tile(ac, end + 0.05, 'rack', 0.14, 0.25, 0.66);
  }
  // Bitiş: taş keçeye çarpar (kısa gümleme + taşın kendi sesi)
  function playSlam(big) {
    const ac = ready(); if (!ac) return; const t = ac.currentTime;
    note(ac, t, big ? 135 : 120, big ? 0.42 : 0.3, big ? 0.34 : 0.24, { glide: 46, glideT: 0.2, att: 0.003 });
    tile(ac, t, 'felt', big ? 0.75 : 0.6, 0, 0.85); swish(ac, t, 0.12, big ? 0.07 : 0.045, 900, 300);
  }
  // Çekmece (menü): kısa ahşap sürtünmesi, sonunda tok bir oturma. Menü sağda açılır, ses de sağdan gelir.
  function playDrawer() {
    const ac = ready(); if (!ac) return; const t = ac.currentTime + 0.01;
    swish(ac, t, 0.36, 0.11, 420, 780, 0.45, 1.1); note(ac, t + 0.33, 170, 0.15, 0.12, { glide: 82, glideT: 0.09, pan: 0.4, att: 0.003 });
  }

  // ---- kutlamalar ----
  // çan: temel ses + hafif uyumsuz üst ton; yaysı parlaklık yerine yumuşak ışıltı
  function chime(ac, t, m, v, dur, pan) { note(ac, t, midi(m), v, dur, { type: 'triangle', pan, lp: 5000 }); note(ac, t, midi(m) * 2.76, v * 0.16, dur * 0.3, { pan }); }
  const fan = (i, n) => (i % 2 ? 1 : -1) * (0.15 + 0.5 * i / n);            // notalar sağa sola açılarak yükselir
  // Okeyle bitiş: parlak akor taraması + hafif hava
  function playOkey() {
    const ac = ready(); if (!ac) return; const t = ac.currentTime;
    [67, 71, 74, 79, 83, 86, 91].forEach((m, i) => chime(ac, t + i * 0.045, m, 0.065, 1.3, fan(i, 7)));
    swish(ac, t, 1.1, 0.022, 3500, 6500, 0, 0.7, 'highpass');
  }
  // Rütbe atlama: kısa zafer arpeji
  function playFanfare() {
    const ac = ready(); if (!ac) return; const t = ac.currentTime, N = [72, 76, 79, 84, 88, 91];
    N.forEach((m, i) => chime(ac, t + i * 0.085, m, 0.085, i === N.length - 1 ? 1.6 : 0.6, fan(i, N.length)));
  }
  // Rütbe düşüşü: alçalan, boğuk üç nota
  function playDemote() {
    const ac = ready(); if (!ac) return;
    [[62, 0, -0.2], [57, 0.22, 0], [50, 0.44, 0.2]].forEach(([m, d, pan]) => note(ac, ac.currentTime + d, midi(m), 0.08, 0.7, { type: 'triangle', pan, att: 0.02, lp: 1200 }));
  }
  // Yeni lige geçiş: gümbürtü + yükselen arpej + geniş akor + birkaç ışıltı
  function playLeagueUp() {
    const ac = ready(); if (!ac) return; const t = ac.currentTime + 0.05;
    note(ac, t, 130, 0.4, 0.6, { glide: 42, glideT: 0.45, att: 0.004 });
    const N = [72, 76, 79, 84, 88, 91]; N.forEach((m, i) => chime(ac, t + 0.12 + i * 0.07, m, 0.1, 0.4, fan(i, N.length)));
    const ct = t + 0.12 + N.length * 0.07;
    [60, 64, 67, 72, 76].forEach((m, i) => [-1, 1].forEach(s => note(ac, ct, midi(m) * (1 + s * 0.0022), 0.042, 1.7, { type: 'triangle', pan: s * (0.3 + i * 0.12), att: 0.03, lp: 3200 })));
    [96, 91, 98, 95, 100, 96].forEach((m, i) => note(ac, ct + 0.08 + i * 0.1, midi(m), 0.018, 0.35, { pan: Math.random() * 1.6 - 0.8 }));   // akorun içinden ışıltılar
  }
  // Özel gün karşılaması: dört yumuşak çan
  function playGreet() { const ac = ready(); if (ac) [72, 76, 79, 84].forEach((m, i) => chime(ac, ac.currentTime + 0.25 + i * 0.19, m, 0.06, 1.3, (i - 1.5) * 0.35)); }
  // LP sayacı: hızlanıp incelen minik taş tıkırtıları
  function playTally() { const ac = ready(); if (ac) for (let i = 0; i < 9; i++) tile(ac, ac.currentTime + i * 0.1 * (1 - i * 0.05), 'rack', 0.085, (i - 4) * 0.08, 0.95 + i * 0.07); }

  function setSfxVolume(v) {
    sfxVol = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('okey.sfx_vol', String(sfxVol)); } catch (e) {}
    if (sfxGain) sfxGain.gain.setTargetAtTime(sfxVol, ctx.currentTime, 0.03);
  }
  function setMusicVolume(v) {
    v = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('okey.music_vol', String(v)); } catch (e) {}
    if (typeof Music !== 'undefined') Music.setVolume(v);
  }

  // ---- fon müziği: music.js canlı sentezler (temalar, enstrümanlar, sürpriz). Seçim localStorage'da saklanır.
  function startMusic() {
    if (isMuted || typeof Music === 'undefined') return;
    const ac = getCtx();
    if (!ac) return;
    isMusicPlaying = true;
    Music.start(ac, masterGain);
  }
  function stopMusic() {
    isMusicPlaying = false;
    if (typeof Music !== 'undefined') Music.stop();
  }
  function setTrack(i) {
    try { localStorage.setItem('okey.music_track', String(i)); } catch (e) {}
    Music.setTrack(i);
    if (!isMuted && !Music.isPlaying()) startMusic();
  }
  function surprise() {                                                   // farklı müzik sentezle
    const r = Music.surprise();
    try { localStorage.setItem('okey.music_track', 'surprise'); } catch (e) {}
    if (!isMuted && !Music.isPlaying()) startMusic();
    return r;
  }

  function again() { Music.again(); if (!isMuted && !Music.isPlaying()) startMusic(); }   // çalanın yeni bir yorumu

  function toggleMute() {
    isMuted = !isMuted;
    try { localStorage.setItem('okey.sound_muted', isMuted ? '1' : '0'); } catch (e) {}
    
    clearTimeout(sleep);
    if (isMuted) {
      stopMusic();
      if (ctx) { masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03); sleep = setTimeout(() => { if (isMuted) ctx.suspend().catch(() => {}); }, 1200); }   // çıt sesi olmadan kıs, sonra motoru uyut
    } else {
      const ac = getCtx(); if (ac) { masterGain.gain.cancelScheduledValues(ac.currentTime); masterGain.gain.setTargetAtTime(1, ac.currentTime, 0.03); }
      startMusic();
    }

    return isMuted;
  }

  function init() {
    try {
      isMuted = localStorage.getItem('okey.sound_muted') !== '0';            // yalnız kendi açtıysa sesli
      const sv = parseFloat(localStorage.getItem('okey.sfx_vol')); if (!isNaN(sv)) sfxVol = Math.max(0, Math.min(1, sv));
      const mv = parseFloat(localStorage.getItem('okey.music_vol')); if (!isNaN(mv) && typeof Music !== 'undefined') Music.setVolume(mv);
      const t = localStorage.getItem('okey.music_track');
      if (typeof Music !== 'undefined') { if (t === 'surprise') Music.surprise(); else if (t != null) Music.setTrack(+t || 0); }
    } catch (e) {}

    const unlock = () => {
      if (!isMuted && !isMusicPlaying) startMusic();
      document.removeEventListener('click', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('click', unlock);
    document.addEventListener('keydown', unlock);
  }

  return {
    init,
    playClick,
    playDiscard,
    playDraw,
    playFanfare,
    playTally,
    playLeagueUp,
    playArrange,
    playDrawer,
    playGreet,
    playDemote,
    playSlam,
    playOkey,
    setSfxVolume,
    setMusicVolume,
    sfxVolume: () => sfxVol,
    musicVolume: () => (typeof Music !== 'undefined' ? Music.volume() : 1),
    startMusic,
    stopMusic,
    toggleMute,
    setTrack,
    surprise,
    again,
    isMuted: () => isMuted
  };
})();
