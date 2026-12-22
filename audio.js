// Web Audio API - Hafif gerçekçi okey taşı sesleri & modern, dinlendirici lofi / ambient fon müziği
const Sound = (() => {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;                                                      // efekt sesleri ayrı kanalda: ses düzeyi ayrı ayarlanır
  let sfxVol = 1;
  let isMuted = true;                                                       // oyun sessiz başlar; oyuncu isterse açar
  let isMusicPlaying = false;
  let musicTimer = null;
  let chordIndex = 0;

  function getCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(isMuted ? 0 : 1, ctx.currentTime);
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      // Çok hafif, fısıltı seviyesinde arka plan fon sesi (0.024)
      musicGain.gain.setValueAtTime(0.024, ctx.currentTime);
      musicGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(sfxVol, ctx.currentTime);
      sfxGain.connect(masterGain);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // 1. Gerçek Melamin/Kemik Okey Taşı Sesi (Tok değil; çok hafif, ince ve doğal taş teması)
  function playClick() {
    const ac = getCtx();
    if (!ac || isMuted) return;

    const now = ac.currentTime;
    const pitchRnd = 0.96 + Math.random() * 0.08;

    // Yüksek frekanslı ince seramik/kemik çıtırtısı (1600Hz -> 750Hz, 20ms hızlı sönüm)
    const osc1 = ac.createOscillator();
    const gain1 = ac.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1650 * pitchRnd, now);
    osc1.frequency.exponentialRampToValueAtTime(680 * pitchRnd, now + 0.018);

    gain1.gain.setValueAtTime(0.07, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

    // İkinci gövde tıkırtısı (orta frekans, bas thud kesinlikle yok)
    const osc2 = ac.createOscillator();
    const gain2 = ac.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(820 * pitchRnd, now);
    osc2.frequency.exponentialRampToValueAtTime(420 * pitchRnd, now + 0.016);

    gain2.gain.setValueAtTime(0.035, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    // Boğuk ve tok bas frekansları kesen yüksek geçiren filtre (380Hz altı yok)
    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(380, now);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(filter);
    gain2.connect(filter);
    filter.connect(sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.025);
    osc2.stop(now + 0.025);
  }

  // 2. Taş Bırakma / Masaya Koyma Sesi (Hafif çuha ve taş sürtünme teması)
  function playDiscard() {
    const ac = getCtx();
    if (!ac || isMuted) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.025);

    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(300, now);

    osc.connect(gain);
    gain.connect(filter);
    filter.connect(sfxGain);

    osc.start(now);
    osc.stop(now + 0.03);
  }

  // 3. Taş Alma Sesi (Hafif çekme fısıltısı)
  function playDraw() {
    const ac = getCtx();
    if (!ac || isMuted) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // Bitiş: taşın keçeye çarpması (tok gümleme + tahta tıkırtısı)
  function noiseBuf(ac, dur) {
    const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    return b;
  }
  function playSlam(big) {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime, o = ac.createOscillator(), a = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(big ? 150 : 130, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    a.gain.setValueAtTime(big ? 0.5 : 0.36, now); a.gain.exponentialRampToValueAtTime(0.0001, now + (big ? 0.4 : 0.28));
    o.connect(a); a.connect(sfxGain); o.start(now); o.stop(now + 0.45);
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf(ac, 0.09); f.type = 'bandpass'; f.frequency.setValueAtTime(1800, now); f.Q.value = 0.9;
    g.gain.setValueAtTime(0.22, now);
    n.connect(f); f.connect(g); g.connect(sfxGain); n.start(now);
  }
  // Okeyle bitiş: parlak akor taraması + ışıltı
  function playOkey() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime;
    [67, 71, 74, 79, 83, 86, 91].forEach((m, i) => {
      const t = now + i * 0.045, f = 440 * Math.pow(2, (m - 69) / 12);
      for (const [mul, type, gv] of [[1, 'triangle', 0.07], [2.005, 'sine', 0.025]]) {
        const o = ac.createOscillator(), a = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f * mul, t);
        a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(gv, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        o.connect(a); a.connect(sfxGain); o.start(t); o.stop(t + 1.5);
      }
    });
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf(ac, 1.2); f.type = 'highpass'; f.frequency.setValueAtTime(5000, now); f.frequency.linearRampToValueAtTime(9000, now + 1);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.06, now + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    n.connect(f); f.connect(g); g.connect(sfxGain); n.start(now);
  }

  // 4. Rütbe atlama: kısa bir zafer arpeji + parıltı (pentatonik, çan benzeri)
  function playFanfare() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime;
    const notes = [72, 76, 79, 84, 88, 91];
    notes.forEach((m, i) => {
      const t = now + i * 0.085, f = 440 * Math.pow(2, (m - 69) / 12);
      for (const [mul, type, g] of [[1, 'triangle', 0.09], [2, 'sine', 0.03], [3.01, 'sine', 0.012]]) {
        const o = ac.createOscillator(), a = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f * mul, t);
        a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.01);
        a.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 1.6 : 0.5));
        o.connect(a); a.connect(sfxGain); o.start(t); o.stop(t + 1.7);
      }
    });
  }
  // Rütbe düşüşü: alçalan, boğuk iki nota
  function playDemote() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime;
    [[62, 0], [55, 0.22], [50, 0.44]].forEach(([m, d]) => {
      const t = now + d, f = 440 * Math.pow(2, (m - 69) / 12), o = ac.createOscillator(), a = ac.createGain(), lp = ac.createBiquadFilter();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.5);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(1200, t);
      a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.08, t + 0.02); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(lp); lp.connect(a); a.connect(sfxGain); o.start(t); o.stop(t + 0.75);
    });
  }
  // 5. LP sayacı: hızla tırmanan minik tıklar
  // Seri/Çift Diz: taşlar ıstakaya dalga gibi yerleşirken art arda yumuşak, hafifçe yükselen tıkırtılar;
  // sonunda taşların yerine oturduğunu duyuran iki tok vuruş. Görüntüdeki dalgayla aynı tempoda.
  // Çekmece (menü): kısa ahşap sürtünmesi, sonunda tok bir oturma
  function playDrawer() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime + 0.01, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf(ac, 0.4); bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.setValueAtTime(420, now); bp.frequency.linearRampToValueAtTime(780, now + 0.3);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.1, now + 0.07); g.gain.linearRampToValueAtTime(0.0005, now + 0.36);
    src.connect(bp); bp.connect(g); g.connect(sfxGain); src.start(now); src.stop(now + 0.4);
    const o = ac.createOscillator(), k = ac.createGain(), t = now + 0.33;
    o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(82, t + 0.09);
    k.gain.setValueAtTime(0.16, t); k.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
    o.connect(k); k.connect(sfxGain); o.start(t); o.stop(t + 0.14);
  }
  // Özel gün karşılaması: dört yumuşak çan
  function playGreet() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => [1, 2.76].forEach((m, j) => {
      const t = ac.currentTime + 0.25 + i * 0.19, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(j ? 0.012 : 0.06, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0003, t + (j ? 0.35 : 1.3));
      o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + 1.4);
    }));
  }
  function playArrange(n = 14) {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime + 0.05, k = Math.min(15, Math.max(4, n));
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380; hp.connect(sfxGain);
    for (let i = 0; i < k; i++) {
      const t = now + i * 0.03 + Math.random() * 0.006, f = (1250 + i * 22) * (0.95 + Math.random() * 0.1);
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.018);
      g.gain.setValueAtTime(0.028 + 0.014 * Math.sin((i / k) * Math.PI), t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.024);
      o.connect(g); g.connect(hp); o.start(t); o.stop(t + 0.03);
    }
    const end = now + k * 0.03 + 0.05;                                    // oturma: iki alçak, yumuşak tok
    [0, 0.05].forEach((d, j) => {
      const t = end + d, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(j ? 560 : 660, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.05);
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
      o.connect(g); g.connect(hp); o.start(t); o.stop(t + 0.08);
    });
  }
  // Yeni lige geçiş: bas gümbürtü + hızla yükselen arpej + tam akor + parıltılı tını (fanfardan büyük)
  function playLeagueUp() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime + 0.05;
    const boom = ac.createOscillator(), bg = ac.createGain();                 // gümbürtü
    boom.type = 'sine'; boom.frequency.setValueAtTime(140, now); boom.frequency.exponentialRampToValueAtTime(38, now + 0.5);
    bg.gain.setValueAtTime(0.5, now); bg.gain.exponentialRampToValueAtTime(0.0005, now + 0.7);
    boom.connect(bg); bg.connect(sfxGain); boom.start(now); boom.stop(now + 0.75);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];             // C majör arpej, yükselen
    notes.forEach((f, i) => {
      const t = now + 0.12 + i * 0.07, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
      o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + 0.4);
    });
    const ct = now + 0.12 + notes.length * 0.07;                              // tam akor (geniş, parlak)
    [261.63, 329.63, 392, 523.25, 659.25].forEach(f => {
      [-7, 7].forEach(dt => {
        const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f, ct); o.detune.value = dt; lp.type = 'lowpass'; lp.frequency.value = 2600;
        g.gain.setValueAtTime(0.0001, ct); g.gain.linearRampToValueAtTime(0.045, ct + 0.04); g.gain.exponentialRampToValueAtTime(0.0005, ct + 1.6);
        o.connect(lp); lp.connect(g); g.connect(sfxGain); o.start(ct); o.stop(ct + 1.7);
      });
    });
    for (let i = 0; i < 10; i++) {                                            // parıltı: tiz, rastgele tıngırtılar
      const t = ct + 0.05 + i * 0.06 + Math.random() * 0.04, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(2200 + Math.random() * 1800, t);
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.18);
      o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + 0.2);
    }
  }
  function playTally() {
    const ac = getCtx();
    if (!ac || isMuted) return;
    const now = ac.currentTime;
    for (let i = 0; i < 9; i++) {
      const t = now + i * 0.1 * (1 - i * 0.05), o = ac.createOscillator(), a = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(900 + i * 70, t);
      a.gain.setValueAtTime(0.04, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(a); a.connect(sfxGain); o.start(t); o.stop(t + 0.06);
    }
  }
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

  // 6. Fon müziği: music.js canlı sentezler (7 hazır parça + sürpriz). Seçim localStorage'da saklanır.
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

  function toggleMute() {
    isMuted = !isMuted;
    try { localStorage.setItem('okey.sound_muted', isMuted ? '1' : '0'); } catch (e) {}
    
    const ac = getCtx();
    if (ac && masterGain) {
      if (ac.state === 'suspended' && !isMuted) {
        ac.resume().catch(() => {});
      }
      masterGain.gain.setValueAtTime(isMuted ? 0 : 1, ac.currentTime);
    }

    if (isMuted) {
      stopMusic();
    } else {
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
      const ac = getCtx();
      if (ac && ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
      if (!isMuted) {
        startMusic();
      }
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
    isMuted: () => isMuted
  };
})();
