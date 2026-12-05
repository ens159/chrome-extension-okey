// Web Audio API - Hafif gerçekçi okey taşı sesleri & modern, dinlendirici lofi / ambient fon müziği
const Sound = (() => {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let isMuted = false;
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
    filter.connect(masterGain);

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
    filter.connect(masterGain);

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
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // 4. Fon müziği: music.js canlı sentezler (7 hazır parça + sürpriz). Seçim localStorage'da saklanır.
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
      isMuted = localStorage.getItem('okey.sound_muted') === '1';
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
    startMusic,
    stopMusic,
    toggleMute,
    setTrack,
    surprise,
    isMuted: () => isMuted
  };
})();
