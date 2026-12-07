// Puanlı maç ve lig: maç puanları, sıralama puanı (LP), 12 rütbe, rütbe simgeleri ve rütbe atlama kutlaması.
// Değerler 3.700+ simüle edilmiş maçtan çıkarıldı (bkz. README). Hepsini buradan ayarlamak yeterli.
const League = (() => {
  // Maç uzunluğu: başlangıç puanı ve LP çarpanı (çarpan, maçın sürdüğü el sayısıyla orantılı; uzun maç biraz fazla alır)
  const LENS = { short: { start: 10, mult: 1 }, classic: { start: 20, mult: 2.2 }, long: { start: 40, mult: 4.6 } };
  const LEN_KEYS = ['short', 'classic', 'long'];
  // Maç sonu sıralamasına göre temel LP (1., 2., 3., 4.). Zorda kazanç büyük, kayıp sınırlı.
  const PLACE_LP = { easy: [10, 4, 0, -3], normal: [30, 12, 0, -8], hard: [70, 30, 5, -10] };
  // Rütbe eşikleri (LP). LP eşiğin altına inerse rütbe düşer.
  // 4 lig × 3 rütbe. Simülasyona göre Orta botlara karşı ortalama bir oyuncu da zirveye çıkabilir (Klasik ≈200 maç, Uzun ≈70);
  // iyi oyuncu Zor botlarla ≈45 maçta çıkar.
  const RANKS = [0, 25, 60, 110, 180, 270, 380, 520, 700, 920, 1180, 1500];
  // Rütbe yükseldikçe kazanç azalır (×1 → ×0.6), kayıp artar (×1 → ×1.8): üst rütbede tutunmak ve yükselmek zorlaşır.
  const TOP = RANKS.length - 1;
  const gainF = r => 1 - 0.4 * Math.min(r, TOP) / TOP;
  const lossF = r => 1 + 0.8 * Math.min(r, TOP) / TOP;
  const leagueOf = r => Math.floor(Math.max(0, Math.min(TOP, r)) / 3);
  const t = (k, v) => (typeof I18N !== 'undefined' ? I18N.t(k, v) : k);

  // Biri eli bitirince diğer üç oyuncudan düşen puan
  const handPoints = (okeyThrow, pairs) => (pairs ? 4 : 2) * (okeyThrow ? 2 : 1);
  // rank: oyuncunun maç başındaki rütbesi (0..11)
  function lpFor(level, len, place, rank = 0) {
    const base = (PLACE_LP[level] || PLACE_LP.normal)[place - 1] * (LENS[len] || LENS.classic).mult;
    return Math.round(base * (base > 0 ? gainF(rank) : base < 0 ? lossF(rank) : 1));
  }
  // Sıra: senden kesin olarak fazla puanı olanların sayısı + 1 (eşitlik iyi yönde sayılır)
  const placeOf = (scores, p) => 1 + scores.filter((x, q) => q !== p && x > scores[p]).length;
  function rankOf(lp) { let r = 0; RANKS.forEach((v, i) => { if (lp >= v) r = i; }); return r; }
  const addLP = (lp, delta) => Math.max(0, lp + delta);
  // Rütbe adı: i18n'de rank_1..rank_12 tanımlanırsa o, yoksa "5. Rütbe"
  function rankName(r) { const k = 'rank_' + (r + 1), s = t(k); return s && s !== k ? s : t('rank_n', { n: r + 1 }); }
  const leagueName = r => t('league_' + (leagueOf(r) + 1));
  // Bir sonraki rütbe için kalan LP ve bu ayarlarla kaç birincilik gerektiği
  function nextGoal(lp, level, len) {
    const r = rankOf(lp); if (r >= RANKS.length - 1) return null;
    const need = RANKS[r + 1] - lp, per = Math.max(1, lpFor(level, len, 1, r));
    return { need, wins: Math.ceil(need / per), next: r + 1 };
  }
  // Rütbe çubuğu: bu rütbede ne kadar ilerlendi (0..1)
  function progress(lp) { const r = rankOf(lp); if (r >= RANKS.length - 1) return 1; return (lp - RANKS[r]) / (RANKS[r + 1] - RANKS[r]); }

  // ---- kalıcı lig durumu ----
  const DEF = { lp: 0, matches: 0, firsts: 0, peak: 0 };                  // peak: ulaşılan en yüksek rütbe
  async function load() { try { const r = await Store.get('league'); return { ...DEF, ...(r.league || {}) }; } catch (e) { return { ...DEF }; } }
  const save = st => Store.set({ league: st });

  // ---- rütbe simgeleri: her ligin kendi zemini (ahşap madalyon → bakır rozet → gümüş kalkan → altın defneli yıldız),
  // ortasında rütbenin adına uygun simge, üstte ligdeki basamak (1–3 elmas). En üst rütbede elmasların yerine taç.
  const LEAGUES = [
    { hi: '#e7b77f', mid: '#a8703c', lo: '#5e3615', ink: '#331c08', pip: '#ffd9a8' },   // Masaya Yeni Oturanlar: ahşap
    { hi: '#ffd3a6', mid: '#d0743a', lo: '#7d3311', ink: '#3e1606', pip: '#ffcf9e' },   // Kahvehane Ocağı: bakır
    { hi: '#ffffff', mid: '#b9c4d2', lo: '#5f6c7d', ink: '#262f3b', pip: '#e8f0ff' },   // Mahalle Esnafı: gümüş
    { hi: '#fff4bf', mid: '#f0bb34', lo: '#94600a', ink: '#4a2c00', pip: '#fff1b0' },   // Taktik ve Kurnazlık: altın
  ];
  let uid = 0;
  const star = (cx, cy, R, r = R * 0.45, n = 5) => {
    let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, k = i % 2 ? r : R; d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * k).toFixed(2)} ${(cy + Math.sin(a) * k).toFixed(2)}`; }
    return d + 'Z';
  };
  // Rütbe simgeleri (merkez 0,0; yarıçap ≈13)
  const K = '#2a1a0e', O = `stroke="${K}" stroke-width="1.2" stroke-linejoin="round"`;
  const ICONS = [
    // 1 Acemi: filiz
    `<ellipse cx="0" cy="10" rx="7.5" ry="2.2" fill="#7a4a22"/><path d="M0 10V0" stroke="#3d6b22" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M0 2C-8 2-10-5-9.5-8C-3-8.5 0-4 0 2Z" fill="#6cbf45" ${O}/><path d="M0-1C1.5-8 7-11 10.5-10.5C10.5-4 6-1.5 0-1Z" fill="#8ad35c" ${O}/>`,
    // 2 Yancı: kenardan izleyen göz
    `<path d="M-12 0Q0-11 12 0Q0 11-12 0Z" fill="#fff" ${O} stroke-width="1.5"/><circle r="5" fill="#3b7bd1" ${O}/><circle r="2.2" fill="#111"/><circle cx="1.6" cy="-1.6" r="1.1" fill="#fff"/>`,
    // 3 Çırak: çekiç
    `<g transform="rotate(-35)"><rect x="-1.7" y="-3" width="3.4" height="16" rx="1.5" fill="#c08446" ${O}/><rect x="-8.5" y="-10" width="17" height="7" rx="1.6" fill="#8d97a3" ${O}/><rect x="-8.5" y="-10" width="17" height="2.2" rx="1" fill="#c9d1da"/></g>`,
    // 4 Çaycı: ince belli çay bardağı ve tabağı
    `<ellipse cx="0" cy="11" rx="10" ry="2.4" fill="#c4302b" ${O}/><path d="M-6.5-10H6.5C6.5-4 3-2.5 3 1C3 4 6.5 6 6.5 10H-6.5C-6.5 6-3 4-3 1C-3-2.5-6.5-4-6.5-10Z" fill="#c9501c" ${O}/>` +
    `<path d="M-6.5-10H6.5C6.5-8.6 6.3-7.4 5.9-6.5H-5.9C-6.3-7.4-6.5-8.6-6.5-10Z" fill="#fbeedd"/><path d="M-4-5C-2.5-2-2.5 3-4.2 7" stroke="#fff" stroke-width="1.2" fill="none" opacity=".55"/>`,
    // 5 Ocakçı: alev
    `<path d="M0-13C6-6 9.5-1 7.5 5C6.3 9 3.3 11.5 0 11.5C-3.5 11.5-7.5 9-7.5 4C-7.5 0-4.5-2-3.3-6.5C-1.5-3-1-1.5 0-1C1-5 1.2-8.5 0-13Z" fill="#f26a1b" ${O}/>` +
    `<path d="M0 1.5C3 4 4.3 6.3 3.2 8.6C2.3 10.4-2.3 10.4-3.3 8.4C-4.3 6.3-2.3 4 0 1.5Z" fill="#ffd23f"/>`,
    // 6 Kahveci: cezve ve buhar
    `<path d="M-4-7C-6-9-2-11-4-13M1.5-7C-.5-9 3.5-11 1.5-13" stroke="#9aa5b1" stroke-width="1.5" fill="none" stroke-linecap="round"/>` +
    `<path d="M5-1L13.5-5.5" stroke="#4a2a12" stroke-width="3" stroke-linecap="round"/><path d="M-6.5-3H4.5L7.5 10.5H-9.5Z" fill="#c8743a" ${O}/>` +
    `<path d="M-8-4H6" stroke="${K}" stroke-width="2.2" stroke-linecap="round"/><path d="M-5 1H3" stroke="#ffd3a6" stroke-width="1.2" opacity=".7"/>`,
    // 7 Kalfa: anahtar (ustanın dükkânının anahtarı)
    `<g transform="rotate(-30)"><rect x="-2" y="-1.7" width="15" height="3.4" rx="1" fill="#e2b13c" ${O}/><rect x="8" y="1.4" width="2.4" height="4.4" fill="#e2b13c" ${O}/><rect x="11.4" y="1.4" width="2" height="3" fill="#e2b13c" ${O}/>` +
    `<circle cx="-6.5" r="5.5" fill="#e2b13c" ${O}/><circle cx="-6.5" r="2" fill="#fbeedd" ${O}/></g>`,
    // 8 Mahalle Bakkalı: tenteli dükkân
    `<rect x="-10" y="-2" width="20" height="12.5" fill="#f3e2c4" ${O}/><rect x="-3.2" y="2.5" width="6.4" height="8" fill="#7a4a22" ${O}/><rect x="4.6" y="1.5" width="4" height="4" fill="#9fd3f0" ${O}/><rect x="-8.6" y="1.5" width="4" height="4" fill="#9fd3f0" ${O}/>` +
    `<path d="M-12-10H12L10.5-3H-10.5Z" fill="#fff" ${O}/>` + [0, 2, 4].map(i => `<path d="M${-12 + i * 4} -10H${-8 + i * 4}L${-7 + i * 3.5} -3H${-10.5 + i * 3.5}Z" fill="#d23a2e"/>`).join('') +
    `<path d="M-12-10H12L10.5-3H-10.5Z" fill="none" ${O}/>`,
    // 9 Esnaf: terazi
    `<path d="M0-9V9M-6 10.5H6M-11-6H11" stroke="${K}" stroke-width="1.9" stroke-linecap="round"/><circle cy="-9.5" r="1.8" fill="#e2b13c" ${O}/>` +
    `<path d="M-11-6L-14.5 2M-11-6L-7.5 2M11-6L7.5 2M11-6L14.5 2" stroke="${K}" stroke-width=".9"/>` +
    `<path d="M-15.5 2Q-11 7.5-6.5 2Z" fill="#e2b13c" ${O}/><path d="M6.5 2Q11 7.5 15.5 2Z" fill="#e2b13c" ${O}/>`,
    // 10 At Hırsızı: at başı
    `<path d="M7 11.5C9.5 5 9.5-2 6.2-7L5.2-12.5L2.5-8C-1.2-8-4.5-6-9.5-.8C-10.6 1.2-8.5 3.4-6.3 2.3C-4.2 1.2-2 1.4 0 3.2L-2.2 11.5Z" fill="#7b4a2a" ${O}/>` +
    `<path d="M6.2-7C9.6-3 10.4 3 8.4 9.5" stroke="#2c1a0c" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="1" cy="-3.8" r="1.2" fill="#fff"/><circle cx="-7.6" cy=".2" r=".8" fill="${K}"/>`,
    // 11 Çifte Giden: bir çift taş
    [[-5.5, -8], [5.5, 8]].map(([x, a]) => `<g transform="translate(${x} 0) rotate(${a})"><rect x="-5" y="-7.5" width="10" height="15" rx="2" fill="#fffaf0" ${O}/>` +
      `<text y="2.2" font-size="9" font-weight="900" font-family="system-ui,sans-serif" text-anchor="middle" fill="#c4302b">7</text><circle cy="4.8" r="1" fill="#c4302b"/></g>`).join(''),
    // 12 Tilki: tilki başı
    `<path d="M-11.5-4L-8.5-13L-3-6.5H3L8.5-13L11.5-4C10.5 2.5 5.5 7.5 0 11C-5.5 7.5-10.5 2.5-11.5-4Z" fill="#e8742a" ${O}/>` +
    `<path d="M-10 0C-6 1.5-2.5 4 0 6.5C2.5 4 6 1.5 10 0C8 5 4 8.5 0 11C-4 8.5-8 5-10 0Z" fill="#fff6ea"/><path d="M-8.3-10.6L-6.6-6.8L-5-7.6ZM8.3-10.6L6.6-6.8L5-7.6Z" fill="#3a1d0b"/>` +
    `<ellipse cx="-4.2" cy="-1.5" rx="1.1" ry="1.7" fill="${K}"/><ellipse cx="4.2" cy="-1.5" rx="1.1" ry="1.7" fill="${K}"/><circle cy="8.4" r="1.5" fill="${K}"/>`,
  ];
  function emblem(r, cls = '') {
    r = Math.max(0, Math.min(TOP, r));
    const lg = leagueOf(r), L = LEAGUES[lg], step = r % 3, id = 'em' + (++uid);
    const INK = `stroke="${L.ink}" stroke-width="1.8" stroke-linejoin="round"`;
    let g = `<defs><linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.hi}"/><stop offset=".55" stop-color="${L.mid}"/><stop offset="1" stop-color="${L.lo}"/></linearGradient>` +
      `<radialGradient id="${id}f" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#eadcc0"/></radialGradient>` +
      `<radialGradient id="${id}g"><stop offset="0" stop-color="${L.mid}" stop-opacity=".7"/><stop offset="1" stop-color="${L.mid}" stop-opacity="0"/></radialGradient>`;
    let base;                                                              // ligin zemini
    if (lg === 0) base = `<circle r="22" />`;
    else if (lg === 1) { let d = ''; for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + i * Math.PI / 12, k = i % 2 ? 21.5 : 24.5; d += `${i ? 'L' : 'M'}${(Math.cos(a) * k).toFixed(2)} ${(Math.sin(a) * k).toFixed(2)}`; } base = `<path d="${d}Z"/>`; }
    else if (lg === 2) base = `<path d="M0-25L21-18.5C21.5 2 14.5 17.5 0 27C-14.5 17.5-21.5 2-21-18.5Z"/>`;
    else base = `<path d="${star(0, 0, 25, 21.5, 12)}"/>`;
    g += `<clipPath id="${id}c">${base}</clipPath></defs>`;
    if (lg === 3) {                                                        // altın lig: parıltı + defne dalları
      g += `<circle r="34" fill="url(#${id}g)" class="em-glow"/>`;
      let leaves = '';
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (0.6 + i * 0.1), R = 27, lx = Math.cos(a) * R, ly = Math.sin(a) * R + 1, rot = a * 180 / Math.PI + 90;
        const leaf = sx => `<ellipse cx="${(sx * lx).toFixed(2)}" cy="${ly.toFixed(2)}" rx="2.4" ry="5.2" transform="rotate(${(sx * rot).toFixed(1)} ${(sx * lx).toFixed(2)} ${ly.toFixed(2)})" fill="#5aa04a" stroke="#22471a" stroke-width="1"/>`;
        leaves += leaf(1) + leaf(-1);
      }
      g += `<g class="em-laurel">${leaves}</g>`;
    }
    g += base.replace('/>', ` fill="url(#${id}m)" ${INK}/>`);
    if (lg === 0) g += `<path d="M-17-9Q0-15 17-9M-18.5 6Q0 12 18.5 6M-14 15Q0 19 14 15" stroke="${L.ink}" stroke-width="1" fill="none" opacity=".3"/>`;   // ahşap damarı
    if (lg === 1) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g += `<circle cx="${(Math.cos(a) * 18.8).toFixed(2)}" cy="${(Math.sin(a) * 18.8).toFixed(2)}" r="1.2" fill="${L.hi}" stroke="${L.ink}" stroke-width=".6"/>`; }
    if (lg === 3) g += `<circle r="18.5" fill="#5b2a9a" stroke="${L.ink}" stroke-width="1.2"/>`;
    const cy = lg === 2 ? -1 : 0, R = lg === 3 ? 16 : 15.5;
    g += `<circle cy="${cy}" r="${R}" fill="url(#${id}f)" stroke="${L.ink}" stroke-width="1.3"/>`;
    g += `<g transform="translate(0 ${cy}) scale(${(R / 15.5).toFixed(3)})">${ICONS[r]}</g>`;
    if (lg >= 1) g += `<g clip-path="url(#${id}c)"><rect class="em-shine" x="-44" y="-40" width="9" height="80" fill="#fff" opacity=".45" transform="rotate(20)"/></g>`;
    if (r === TOP) {                                                       // en üst rütbe: taç
      g += `<path d="M-12-26L-12-37L-6-31L0-40L6-31L12-37L12-26Z" fill="url(#${id}m)" ${INK} stroke-width="1.4"/>` +
        [-7, 0, 7].map(x => `<circle cx="${x}" cy="-29.5" r="1.7" fill="#e0304a" stroke="${L.ink}" stroke-width=".7"/>`).join('');
    } else {                                                               // ligdeki basamak: 1–3 elmas
      const n = step + 1;
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 9, y = lg === 3 ? -30 : -29; g += `<path d="M${x} ${y - 4.2}L${x + 3.4} ${y}L${x} ${y + 4.2}L${x - 3.4} ${y}Z" fill="${L.pip}" stroke="${L.ink}" stroke-width="1.1"/>`; }
    }
    return `<svg class="emblem l${lg} ${cls}" viewBox="-33 -41 66 74" aria-hidden="true">${g}</svg>`;
  }

  // ---- rütbe atlama kutlaması: tam ekran, ışınlar, kırılan eski simge, yaylanan yeni simge, taş konfetisi ----
  function celebrate(oldR, newR) {
    return new Promise(res => {
      const el = document.createElement('div');
      el.className = 'rankup';
      el.innerHTML = `<div class="ru-rays"></div><div class="ru-flash"></div>` +
        `<div class="ru-stage"><div class="ru-old">${emblem(oldR)}</div><div class="ru-new">${emblem(newR, 'big')}</div></div>` +
        `<div class="ru-text"><div class="ru-kicker">${t('rank_up')}</div><div class="ru-name">${rankName(newR)}</div>` +
        `<button class="btn primary ru-btn">${t('continue')}</button></div><div class="ru-confetti"></div>`;
      document.body.appendChild(el);
      const conf = el.querySelector('.ru-confetti'), cols = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];
      for (let i = 0; i < 46; i++) {                                       // minik okey taşları
        const d = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 260;
        d.textContent = 1 + Math.floor(Math.random() * 13);
        d.style.cssText = `--dx:${(Math.cos(a) * v).toFixed(0)}px;--dy:${(Math.sin(a) * v - 120).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(1.4 + Math.random() * 1.2).toFixed(2)}s;--w:${(Math.random() * 0.5).toFixed(2)}s;color:${cols[i % 4]}`;
        conf.appendChild(d);
      }
      requestAnimationFrame(() => el.classList.add('go'));
      if (typeof Sound !== 'undefined' && Sound.playFanfare) setTimeout(() => Sound.playFanfare(), 650);
      const done = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); document.removeEventListener('keydown', key, true); res(); };
      const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(); } };
      document.addEventListener('keydown', key, true);
      el.querySelector('.ru-btn').onclick = done;
    });
  }

  // ---- rütbe düşüşü: kutlamanın tersi; eski simge çatlayıp söner, yeni (küçük) simge sessizce gelir ----
  function demote(oldR, newR) {
    return new Promise(res => {
      const el = document.createElement('div');
      el.className = 'rankup down';
      el.innerHTML = `<div class="ru-stage"><div class="ru-old">${emblem(oldR)}<i class="crack"></i></div><div class="ru-new">${emblem(newR)}</div></div>` +
        `<div class="ru-text"><div class="ru-kicker">${t('rank_down')}</div><div class="ru-name">${rankName(newR)}</div>` +
        `<button class="btn primary ru-btn">${t('continue')}</button></div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('go'));
      if (typeof Sound !== 'undefined' && Sound.playDemote) setTimeout(() => Sound.playDemote(), 350);
      const done = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); document.removeEventListener('keydown', key, true); res(); };
      const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(); } };
      document.addEventListener('keydown', key, true);
      el.querySelector('.ru-btn').onclick = done;
    });
  }

  // ---- rütbe yolu: yatay şerit. Yalnızca ulaşılan rütbeler (en yüksek dahil) ve bir sonraki rütbe görünür;
  // ilerisi sürpriz kalır. Sağa-sola kaydırılır (oklar, tekerlek, klavye, sürükleme), şu anki rütbe ortada açılır.
  async function ladder() {
    const st = await load(), cur = rankOf(st.lp), reached = Math.max(cur, st.peak || 0), last = Math.min(TOP, reached + 1);
    const el = document.createElement('div');
    el.className = 'overlay modal ladder-wrap';
    let cards = '';
    for (let i = 0; i <= last; i++) {
      const state = i === cur ? 'cur' : i <= reached ? 'done' : 'next';
      const foot = state === 'cur' ? t('lad_cur') : state === 'done' ? t('lad_done') : t('lad_need', { n: RANKS[i] - st.lp });
      cards += `<li class="lc ${state} lg${leagueOf(i)}"><small class="lc-league">${leagueName(i)}</small>` +
        `<span class="lc-em">${emblem(i)}${state === 'next' ? '<i class="lc-lock"></i>' : ''}</span>` +
        `<b>${rankName(i)}</b><span class="lc-lp">${RANKS[i]} LP</span><span class="lc-tag">${state === 'next' ? t('lad_next') + ' · ' : ''}${foot}</span></li>`;
    }
    el.innerHTML = `<div class="card ladder"><button class="btn ghost icon x" aria-label="${t('close')}">✕</button>` +
      `<div class="card-title">${t('ladder_title')}</div><div class="card-sub">${t('lp_total', { n: st.lp })} · ${t('league_stats', { m: st.matches, w: st.firsts })}</div>` +
      `<div class="lad-f">${factorsText(cur)}</div>` +
      `<div class="lad-row"><button class="lad-nav prev" aria-label="‹">‹</button><ul class="lad-track">${cards}</ul><button class="lad-nav next" aria-label="›">›</button></div></div>`;
    document.body.appendChild(el);
    const tr = el.querySelector('.lad-track'), prev = el.querySelector('.prev'), next = el.querySelector('.next');
    const stepW = () => (tr.querySelector('.lc') || {}).offsetWidth + 10 || 140;
    const nav = () => { prev.disabled = tr.scrollLeft < 4; next.disabled = tr.scrollLeft > tr.scrollWidth - tr.clientWidth - 4; };
    const go = d => tr.scrollBy({ left: d * stepW(), behavior: 'smooth' });
    const c = tr.querySelector('.lc.cur');
    if (c) tr.scrollLeft = c.offsetLeft - (tr.clientWidth - c.offsetWidth) / 2;
    nav(); tr.addEventListener('scroll', nav, { passive: true });
    prev.onclick = () => go(-1); next.onclick = () => go(1);
    tr.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); tr.scrollBy({ left: e.deltaY }); } }, { passive: false });
    let drag = null;                                                       // fareyle tutup sürükleme
    tr.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { drag = { x: e.clientX, l: tr.scrollLeft }; tr.classList.add('drag'); } });
    const move = e => { if (drag) tr.scrollLeft = drag.l - (e.clientX - drag.x); };
    window.addEventListener('pointermove', move);
    const up = () => { if (drag) { drag = null; tr.classList.remove('drag'); } };
    window.addEventListener('pointerup', up);
    const close = () => { el.remove(); document.removeEventListener('keydown', key, true); window.removeEventListener('pointerup', up); window.removeEventListener('pointermove', move); };
    const key = e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); go(e.key === 'ArrowLeft' ? -1 : 1); }
    };
    document.addEventListener('keydown', key, true);
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('.x')) close(); });
  }

  // "Kazanç ×0.8 · Kayıp ×1.7" (seçili dilin sayı biçimiyle)
  function factorsText(r) {
    const f = x => new Intl.NumberFormat(typeof I18N !== 'undefined' ? I18N.locale() : 'en', { maximumFractionDigits: 1 }).format(x);
    return t('rank_factors', { g: f(gainF(r)), l: f(lossF(r)) });
  }
  return { LENS, LEN_KEYS, PLACE_LP, RANKS, handPoints, lpFor, placeOf, rankOf, addLP, rankName, leagueOf, leagueName, nextGoal, progress, load, save, emblem, celebrate, demote, ladder, gainF, lossF, factorsText };
})();
if (typeof module !== 'undefined') module.exports = League;
