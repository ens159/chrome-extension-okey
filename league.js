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
  const num = x => Number.isFinite(x) && x >= 0;
  const clean = st => st && typeof st === 'object' && num(st.lp) ? { ...DEF, ...st, ...Object.fromEntries(['matches', 'firsts', 'peak'].filter(k => !num(st[k])).map(k => [k, 0])) } : null;   // bozuksa null
  // Rütbeyi oku. Depo okunamazsa HATA verir, asla 0 LP dönmez: yoksa üstüne yazan kod gerçek rütbeyi silerdi.
  // Asıl kayıt yoksa ya da bozuksa sırayla yedeğe ve maç geçmişindeki son LP'ye bakılır.
  async function read() {
    for (let i = 0; ; i++) {
      try {
        const r = await Store.get(['league', 'league_backup']), ok = clean(r.league) || clean(r.league_backup); if (ok) return ok;
        const M = (await Store.matches()).filter(m => num(m.after)).sort((a, b) => a.t - b.t); if (!M.length) return { ...DEF };
        return { lp: M[M.length - 1].after, matches: M.length, firsts: M.filter(m => m.place === 1).length, peak: Math.max(...M.map(m => rankOf(m.after))) };
      } catch (e) { if (i >= 2) throw e; await new Promise(res => setTimeout(res, 300 * (i + 1))); }
    }
  }
  async function load() { try { return await read(); } catch (e) { return { ...DEF }; } }   // yalnız göstermek için; yazmadan önce read() kullan
  const save = st => clean(st) ? Store.set({ league: st, league_backup: st }) : Promise.reject(new Error('league'));

  // ---- rütbe simgeleri (aşağıdaki emblem() bunları okey taşı şeklindeki amblemin ortasına koyar) ----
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
    // 8 Bakkal: tenteli dükkân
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
  // ---- rütbe amblemi: Clash Royale lig rozetleri / Brawl Stars dili. Her lig kendi kalkan silüetiyle:
  // ahşap yuvarlak → dikenli bakır → kanatlı gümüş → taçlı, büyük kanatlı altın. Kalın kontur, parlak üst yansıma,
  // içte kabartma çizgisi. Ortada okey taşı üstünde rütbe numarası, altta kurdelede ligdeki basamak (I/II/III).
  // ---- rütbe figürleri: portrelerle aynı dil (kontur yok; düz renk, sağdan tek gölge, küçük parıltı). Kutu ±18.
  // Hareketli parçalar "ri" sınıfı taşır; göz yormasın diye yalnızca şu anki rütbede, üstüne gelince ve kutlamada oynar.
  const DK = '#33231b', SH = 'rgba(44, 20, 24, .17)', LT = 'rgba(255, 255, 255, .42)';
  const f = (d, col, x = '') => `<path d="${d}" fill="${col}" ${x}/>`;
  const ln = (d, col, w = 1.4, x = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const el = (x, y, rx, ry, col, k = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${col}" ${k}/>`;
  const box = (x, y, w, h, r, col, k = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${col}" ${k}/>`;
  const side = (x, y, r) => { const a = +(r * .35).toFixed(2), b = +(r * .937).toFixed(2), R = +(r * 1.22).toFixed(2); return f(`M${x + a} ${y - b} A${r} ${r} 0 0 1 ${x + a} ${y + b} A${R} ${R} 0 0 0 ${x + a} ${y - b} Z`, SH); };
  const eye = (x, y, r = 1.7) => `<g class="ri ri-blink">${el(x, y, r, r * 1.18, DK)}${el(x + r * .35, y - r * .45, r * .34, r * .34, '#fff')}</g>`;
  const miniTile = (n, col) => box(-6.5, -8, 13, 18.5, 2.4, '#a08a60', 'stroke="#a08a60" stroke-width="1"') + box(-6.5, -9.5, 13, 18.5, 2.4, '#fbf7ec', 'stroke="#a08a60" stroke-width=".7"') + f('M2.6 -9.5 H4.1 A2.4 2.4 0 0 1 6.5 -7.1 V6.6 A2.4 2.4 0 0 1 4.1 9 H2.6 Z', 'rgba(90, 60, 20, .08)') +
    `<text y="2.6" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="10.5" fill="${col}">${n}</text>` + el(0, 5.8, 1.2, 1.2, col);
  const RANK_ICONS = [
    // 1 Acemi: yumurtadan yeni çıkan civciv
    `<g class="ri ri-bob">${ln('M-1 -14 C-2.4 -17 -.4 -17.6 .2 -15 M.6 -14 C1.4 -16.6 3.4 -16 2.4 -13.6', '#e0a02c', 1.5)}${el(0, -3.5, 11, 11, '#f0c352')}${side(0, -3.5, 11)}${el(-4.6, -9, 3, 1.7, LT, 'transform="rotate(-32 -4.6 -9)"')}` +
      `${eye(-4, -4.6)}${eye(4, -4.6)}${el(-7, -.8, 1.9, 1.2, '#e59a5a', 'opacity=".7"')}${el(7, -.8, 1.9, 1.2, '#e59a5a', 'opacity=".7"')}${f('M-2.7 -2 Q0 -3.6 2.7 -2 Q1.6 1.2 0 1.6 Q-1.6 1.2 -2.7 -2 Z', '#d98232')}${f('M-2.7 -2 Q0 -.9 2.7 -2 Q1.6 1.2 0 1.6 Q-1.6 1.2 -2.7 -2 Z', '#b96522')}</g>` +
      f('M-13 3.4 L-9 .4 L-5.6 4 L-1.6 .6 L2.2 4.2 L5.8 .6 L9.4 3.8 L13 2 C13.4 11.5 8 17 0 17 C-8 17 -13.4 11.5 -13 3.4 Z', '#efe6d2') + f('M9.4 3.8 L13 2 C13.4 11.5 8 17 0 17 C6 15 9.6 10 9.4 3.8 Z', SH) + ln('M-8.6 7.4 C-8 10.6 -6.4 12.6 -4 13.8', LT, 1.6),
    // 2 Yancı: ıstakanın ardından ele bakan komşu
    `<g class="ri ri-peek">${el(0, -4, 10.5, 11, '#e6b48c')}${side(0, -4, 10.6)}${el(-10.4, -3, 2, 2.7, '#d99f78')}${el(10.4, -3, 2, 2.7, '#c98d68')}${f('M-11 -5 C-12 -18 12 -18 11 -5 C9.6 -8.6 7 -10.4 3 -10.2 C-2 -10 -7.4 -11 -8.6 -8.8 C-9.8 -7.6 -10.6 -6.6 -11 -5 Z', '#5a3c2a')}${ln('M-5.6 -13.2 C-3 -14.8 1 -15 3.4 -14.4', '#7d5a41', 1.4)}` +
      `${ln('M-7 -7.6 Q-4.6 -9 -2.2 -7.6 M2.2 -8 Q4.6 -9.6 7 -8', '#4a2f20', 1.4)}${el(-4.3, -4, 3, 2.9, '#f7f1e6')}${el(4.3, -4, 3, 2.9, '#f7f1e6')}<g class="ri ri-look">${el(-4.3, -3.4, 1.7, 1.9, DK)}${el(4.3, -3.4, 1.7, 1.9, DK)}${el(-3.7, -4.1, .55, .55, '#fff')}${el(4.9, -4.1, .55, .55, '#fff')}</g>${el(0, .4, 1.9, 1.5, '#d3966e')}</g>` +
      [[-9, '#b8862f'], [-2.5, '#3a6796'], [4, '#a8413a']].map(([x, c]) => box(x, 1.4, 5.6, 7, 1.2, '#efe7d6') + el(x + 2.8, 4, .9, .9, c)).join('') +
      box(-17, 6.4, 34, 10.2, 2.6, '#6e4a30') + box(-17, 5, 34, 9.6, 2.6, '#9a6d47') + ln('M-14.6 7.2 H14.6', 'rgba(255, 235, 205, .4)', 1.2) + ln('M-14 11 H-2 M3 11.6 H13', 'rgba(60, 30, 14, .22)', .9) +
      [-15, -12.4, 10, 12.6].map(x => box(x, 2.6, 2.6, 5.4, 1.3, '#e6b48c')).join(''),
    // 3 Çırak: çivi çakan çekiç
    box(-17, 11, 34, 6, 1.8, '#7a5234') + box(-17, 9.6, 34, 5.4, 1.8, '#b08056') + ln('M-13 12.2 H-1 M4 12.6 H13', 'rgba(70, 36, 16, .28)', 1) + box(-9.6, 1, 2.6, 9, .8, '#857f88') + box(-11.4, -.6, 6.2, 2.4, 1.2, '#c6bfc2') +
      `<g class="ri ri-ham"><g transform="rotate(24 12 8)">${box(-9, -6.4, 24, 4.6, 2.2, '#a8754a')}${box(-9, -4, 24, 2.2, 1.1, SH)}${box(7, -6.9, 8, 5.6, 2.6, '#8c3f38')}${ln('M-4 -5.2 H5', 'rgba(255, 235, 205, .45)', 1)}${f('M-14.6 -13.6 C-13.6 -16.6 -8.4 -16.6 -7.6 -13.6 V2 A1.6 1.6 0 0 1 -9.2 3.6 H-13 A1.6 1.6 0 0 1 -14.6 2 Z', '#6f6a74')}${box(-15.4, -1.6, 8.6, 5.4, 1.6, '#938d95')}${f('M-9.8 -15.4 C-8.6 -15 -7.8 -14.4 -7.6 -13.6 V-1.6 H-9.8 Z', SH)}${ln('M-13 -12.6 V-3.6', LT, 1.3)}</g></g>`,
    // 4 Çaycı: ince belli, yaldızlı bardakta tavşan kanı çay
    el(0, 13.8, 14.5, 3.4, '#8e3832') + el(0, 12.8, 14.5, 3.2, '#b9524a') + el(0, 12.5, 9.5, 1.9, '#9c423b') + `<g class="ri ri-spoon">${ln('M2.6 6 L8 -16', '#aeb6bd', 1.7)}${el(8.2, -16.4, 1.7, 2.3, '#c5cbd0', 'transform="rotate(14 8.2 -16.4)"')}</g>` +
      f('M-8 -11 H8 C8 -5.4 4.2 -3 4.2 .6 C4.2 4.2 7.6 6 7.6 12 C5 13.4 -5 13.4 -7.6 12 C-7.6 6 -4.2 4.2 -4.2 .6 C-4.2 -3 -8 -5.4 -8 -11 Z', 'rgba(226, 236, 238, .72)') +
      f('M-7.2 -7.6 H7.2 C6.2 -4.2 3.6 -2.6 3.6 .6 C3.6 4.4 6.7 6.4 6.8 11 C4 12.2 -4 12.2 -6.8 11 C-6.7 6.4 -3.6 4.4 -3.6 .6 C-3.6 -2.6 -6.2 -4.2 -7.2 -7.6 Z', '#a8452a') + f('M3 -7.6 H7.2 C6.2 -4.2 3.6 -2.6 3.6 .6 C3.6 4.4 6.7 6.4 6.8 11 C5.8 11.5 4.4 11.8 3 11.9 C4.2 7 1 4.6 1 .6 C1 -2.6 3.4 -4.4 3 -7.6 Z', 'rgba(60, 12, 8, .24)') +
      el(0, -7.6, 7.2, 1.5, '#c96a41') + ln('M-8 -11 Q0 -9.4 8 -11', '#d3a950', 1.3) + ln('M-5.4 -5.6 C-4.4 -3.8 -2.6 -2 -2.6 .6 C-2.6 3.6 -4.8 5.6 -5.2 9', 'rgba(255, 255, 255, .5)', 1.2) + box(-15.2, 7.6, 5, 4.6, 1, '#efe9dd') + f('M-11.6 7.6 H-11.2 A1 1 0 0 1 -10.2 8.6 V11.2 A1 1 0 0 1 -11.2 12.2 H-11.6 Z', SH) +
      `<g class="ri ri-steam">${ln('M-3.4 -13 C-5 -14.8 -2 -16 -3.4 -18', '#b3bcc0', 1.5)}</g>`,
    // 5 Ocakçı: ocakta kaynayan çift katlı çaydanlık
    [-7, 0, 7].map((x, i) => `<g class="ri ri-fire" style="animation-delay:${-i * .5}s">${f(`M${x} 6.4 C${x + 3.6} 10 ${x + 3.4} 14 ${x} 14.4 C${x - 3.4} 14 ${x - 3.6} 10 ${x} 6.4 Z`, '#d9703a')}${f(`M${x} 10 C${x + 1.7} 11.8 ${x + 1.6} 14 ${x} 14.2 C${x - 1.6} 14 ${x - 1.7} 11.8 ${x} 10 Z`, '#efc367')}</g>`).join('') + box(-14, 13.6, 28, 3.8, 1.8, '#54403a') +
      ln('M10 .6 C17 -1 17 -8 11.6 -8.6', '#4a352c', 2.4) + f('M-8.6 .8 C-13 0 -14 -4 -16.6 -5.4 L-14.8 -7.6 C-11.6 -6.6 -10.6 -3.6 -8 -3.8 Z', '#b5853f') + f('M-9 -4.4 H9 C11.8 -1 11.6 5.4 8.2 7.8 H-8.2 C-11.6 5.4 -11.8 -1 -9 -4.4 Z', '#d2a55c') + f('M4 -4.4 H9 C11.8 -1 11.6 5.4 8.2 7.8 H3 C7 4.6 7 -1 4 -4.4 Z', SH) + ln('M-7.4 -1.4 C-8.4 1 -8 3.6 -6.8 5.4', LT, 1.6) +
      `<g class="ri ri-boil">` + ln('M6.4 -8 C11 -8.6 11 -13 7 -13', '#4a352c', 1.9) + f('M-5.8 -7.8 C-8.8 -8.4 -9.4 -11 -11 -12 L-9.6 -13.4 C-7.6 -12.8 -7 -11 -5.4 -11.2 Z', '#b7604b') + f('M-5.6 -13 H5.6 C7.8 -10.6 7.6 -7 5.4 -4.4 H-5.4 C-7.6 -7 -7.8 -10.6 -5.6 -13 Z', '#c8705a') + f('M2.4 -13 H5.6 C7.8 -10.6 7.6 -7 5.4 -4.4 H1.6 C4.4 -7 4.6 -10.6 2.4 -13 Z', SH) + ln('M-4.2 -10.6 C-4.8 -9 -4.6 -7.6 -4 -6.4', LT, 1.2) + `<g class="ri ri-lid">${el(0, -13, 5.8, 1.3, '#a4523f')}${el(0, -15, 1.6, 1.6, '#4a352c')}</g></g>` +
      [[-12, -14], [-15, -13]].map(([x, y], i) => `<g class="ri ri-puff" style="animation-delay:${-i * .9}s">${el(x, y, 1.9 - i * .4, 1.9 - i * .4, '#e6ded0')}</g>`).join(''),
    // 6 Kahveci: köpüklü bakır cezve ve fincan
    `<g class="ri ri-cezve">` + ln('M4 -7.6 L16.4 -13.4', '#5b3b28', 3.2) + ln('M6 -9.4 L15.6 -13.8', 'rgba(255, 235, 205, .3)', .9) + `<g class="ri ri-foam">${f('M-11.6 -6.6 C-12.4 -10 -9 -12 -6.6 -11 C-5 -13.6 -.6 -13.4 .6 -11 C3.4 -11.8 5.6 -9.4 4.6 -6.6 Z', '#c79a6c')}${el(-7, -9, 1.5, 1.1, '#dbb68c')}${el(-1, -10, 1.9, 1.2, '#dbb68c')}</g>` +
      f('M-11 -6.6 H4 C3.2 -3.6 3.4 -1.4 5.4 2 C7.4 6 5 10.6 1.6 10.6 H-8.6 C-12 10.6 -14.4 6 -12.4 2 C-10.4 -1.4 -10.2 -3.6 -11 -6.6 Z', '#bd7448') + f('M0 -6.6 H4 C3.2 -3.6 3.4 -1.4 5.4 2 C7.4 6 5 10.6 1.6 10.6 H-2 C2.4 8 2.4 4.4 .8 1.4 C-.8 -1.6 -.6 -4 0 -6.6 Z', SH) + box(-12.4, -7.8, 17.8, 2.4, 1.2, '#d1895b') + ln('M-9.6 1 C-11 4 -10.6 6.6 -9.2 8', 'rgba(255, 235, 215, .5)', 1.6)+ '</g>' + `<g class="ri ri-puff">${ln('M7 3 C5.600 1.200 8.400 0 7 -2', '#d9cdb9', 1.4)}</g><g class="ri ri-puff" style="animation-delay:-.9s">${ln('M11 3 C9.600 1.200 12.400 0 11 -2', '#d9cdb9', 1.4)}</g>` +
      el(9, 15.6, 8.6, 1.9, '#cfc7b8') + ln('M14 8.6 C18 8.2 17.6 12.8 13.6 12.4', '#ddd5c6', 1.6) + f('M3 6.4 H15 C15 11.4 13 15 9 15 C5 15 3 11.4 3 6.4 Z', '#ede6d8') + f('M11 6.4 H15 C15 11.4 13 15 9 15 C11.4 13 11.8 10 11 6.4 Z', SH) + el(9, 6.4, 6, 1.6, '#6b4530') + ln('M4.8 9.4 Q9 11 13.4 9.4', '#6c8fa6', 1.1),
    // 7 Kalfa: çapraz anahtar ve tornavida
    `<g class="ri ri-toolb"><g transform="rotate(45)">${box(-1.7, -17, 3.4, 19, 1, '#a9b1b8')}${f('M.4 -17 H1.7 V2 H.4 Z', SH)}${f('M-2.4 -17.4 H2.4 L1.7 -13.6 H-1.7 Z', '#8d969e')}${box(-3.6, 1, 7.2, 15.6, 3.2, '#b4544a')}${f('M1 1 H1.4 A2.2 2.2 0 0 1 3.6 3.2 V13.4 A3.2 3.2 0 0 1 .4 16.6 H0 C1.4 12 1.6 6 1 1 Z', SH)}${ln('M-1.6 4.2 V12.6', LT, 1.2)}</g></g>` +
      `<g class="ri ri-toola"><g transform="rotate(-45)">${box(-2.7, -8, 5.4, 18, 1.6, '#8f9aa4')}${f('M-6.6 -13.6 C-7 -9 -4 -6 0 -6 C4 -6 7 -9 6.6 -13.6 C6 -16 4.6 -17.2 3.2 -17.8 V-12 H-3.2 V-17.8 C-4.6 -17.2 -6 -16 -6.6 -13.6 Z', '#a3adb6')}${el(0, 12, 5.4, 5.4, '#a3adb6')}${el(0, 12, 2.4, 2.4, '#6b747d')}${f('M1 -6.6 H2.7 V7.4 H1 Z', SH)}${f('M3.2 -17.8 C4.6 -17.2 6 -16 6.6 -13.6 C7 -9 4 -6 0 -6 C3 -7.6 3.8 -9.6 3.2 -12 Z', SH)}${ln('M-1 -4.6 V5.4', LT, 1.2)}</g></g>`,
    // 8 Bakkal: tenteli dükkân, önünde sebze kasası
    box(-14.4, -5, 28.8, 21, 1.6, '#d9c8a8') + f('M8 -5 H14.4 V14.4 A1.6 1.6 0 0 1 12.8 16 H8 Z', SH) + box(-11.6, .6, 11, 9, 1.2, '#7f6a52') + box(-10.6, 1.6, 9, 7, .8, '#a9c3c9') + f('M-10.6 7 L-5 1.6 H-2.6 L-10.6 9 Z', LT) + box(2.4, 0, 9, 16, 1.2, '#6f4c36') + `<g class="ri ri-lamp">${box(3.6, 1.2, 6.6, 7, .8, '#e6c27a')}</g>` + el(4.2, 11, .8, .8, '#d3a950') +
      `<g class="ri ri-awn">` + [0, 1, 2, 3, 4, 5].map(i => f(`M${-13 + i * 4.333} -14 H${(-13 + (i + 1) * 4.333).toFixed(2)} L${(-16.2 + (i + 1) * 5.4).toFixed(2)} -4 A2.7 2.7 0 0 1 ${(-16.2 + i * 5.4).toFixed(2)} -4 Z`, i % 2 ? '#ede4d2' : '#b4544a')).join('') + f('M4.3 -14 H13 L16.2 -4 A2.7 2.7 0 0 1 10.8 -4 A2.7 2.7 0 0 1 5.4 -4 Z', 'rgba(44, 20, 24, .1)') + `</g>` + box(-14, -16, 28, 2.8, 1.2, '#8b3d36') +
      [-11, -7.6, -4.2].map((x, i) => el(x, 11.6, 2, 2, ['#c9604a', '#8fa35a', '#d99a4a'][i])).join('') + box(-14, 12, 12.6, 4.4, .9, '#a8754a') + ln('M-13 14.2 H-2.6', 'rgba(70, 36, 16, .35)', .9),
    // 9 Esnaf: pirinç dükkân terazisi
    box(-8.6, 12.6, 17.2, 4, 1.8, '#7a5234') + f('M-5.4 12.8 C-3.6 9.6 -1.6 9 -1.6 5 V-10 H1.6 V5 C1.6 9 3.6 9.6 5.4 12.8 Z', '#c79c4b') + f('M.2 -10 H1.6 V5 C1.6 9 3.6 9.6 5.4 12.8 H1.4 C.6 9 .2 6 .2 3 Z', SH) +
      `<g class="ri ri-beam">${ln('M-12.6 -9.6 Q0 -13.6 12.6 -9.6', '#d3a950', 2.4)}${el(0, -12, 2.6, 2.6, '#c08f3c')}<g class="ri ri-pan">${ln('M-12.6 -9.6 L-17 3 M-12.6 -9.6 L-8.2 3', '#9b7a3c', .9)}${el(-14, .8, 2.2, 2.2, '#b4544a')}${el(-10.6, .8, 2.2, 2.2, '#8fa35a')}${f('M-18 2.6 H-7.2 C-7.6 6 -10 7.4 -12.6 7.4 C-15.2 7.4 -17.6 6 -18 2.6 Z', '#d3a950')}</g>` +
      `<g class="ri ri-pan">${ln('M12.6 -9.6 L8.2 3 M12.6 -9.6 L17 3', '#9b7a3c', .9)}${box(9.6, -2.2, 6, 5, 1, '#77808a')}${box(11.4, -4, 2.4, 2.2, .8, '#77808a')}${f('M7.2 2.6 H18 C17.6 6 15.2 7.4 12.6 7.4 C10 7.4 7.6 6 7.2 2.6 Z', '#d3a950')}${f('M13.6 2.6 H18 C17.6 6 15.2 7.4 12.6 7.4 C13.8 6 14 4.4 13.6 2.6 Z', SH)}</g></g>`,
    // 10 At Hırsızı: maskeli at
    `<g class="ri ri-nod">${f('M2 -15 C10 -15 16 -8 16 2 V16 H3 C4 8 2 0 -2 -6 Z', '#4a3125')}${f('M-4 -11 L-1.4 -17.6 L2.4 -11.6 Z', '#8a5c3e')}${f('M3 -12.6 C8 -9 11 0 11 16 H-4 C-3.4 11 -3.8 8 -5.6 6 C-8 8.6 -11.6 10.6 -14 9.4 C-17 8 -16.6 3.8 -14.4 1 C-11.4 -3 -9 -9.6 -5.4 -12 C-2.6 -13.8 .6 -14 3 -12.6 Z', '#a87450')}${f('M3 -12.6 C8 -9 11 0 11 16 H5 C6 6 4.6 -4 -1 -13 C.6 -13.6 2 -13.2 3 -12.6 Z', SH)}` +
      `${f('M-16 4.2 C-15.6 2.6 -14.4 1 -13.4 -.4 C-10.4 .8 -7.6 3.6 -6.4 6.8 C-8.8 9 -11.8 10.4 -14 9.4 C-16 8.4 -16.6 6.4 -16 4.2 Z', '#c99b78')}${el(-13, 4.6, .9, 1.2, '#5d3b28')}${ln('M-12 8 Q-9.6 7.8 -8 6.2', '#7b4f36', 1)}${f('M-10.4 -5.8 C-6 -8.2 1 -8.8 8 -6 L9.4 -1.6 C3 -3.6 -3 -3 -7.6 -.6 C-9.8 .4 -11.6 -2.6 -10.4 -5.8 Z', '#34405a')}` +
      `${el(-4.6, -4.4, 2.4, 1.9, '#f2ebde')}<g class="ri ri-look">${el(-4.9, -4.3, 1.3, 1.4, DK)}</g></g><g class="ri ri-tail">${f('M8 -5.4 L15 -8 L14 -3.6 Z M8.6 -3.4 L15.6 -.6 L12 1.4 Z', '#28324a')}</g>${f('M-3 -14.6 C1 -17 5 -14 5.6 -9.6 C2.4 -11 -.4 -12 -3 -14.6 Z', '#4a3125')}`,
    // 11 Çifte Giden: ikiz taşlar
    `<g class="ri ri-twina"><g transform="translate(-6.4 .6) rotate(-10) scale(1.16)">${miniTile(8, '#3a6796')}</g></g><g class="ri ri-twinb"><g transform="translate(6.6 .6) rotate(10) scale(1.16)">${miniTile(8, '#3a6796')}</g></g>` + ln('M-6 -14.6 Q0 -18.4 6 -14.6', '#cf9f48', 1.7) + el(-6, -14.6, 1.2, 1.2, '#cf9f48') + el(6, -14.6, 1.2, 1.2, '#cf9f48'),
    // 12 Tilki: yarı kısık gözlü, yan gülen kurnaz
    `<g class="ri ri-ear">${f('M-14 -4 C-15 -10 -14 -15 -12.4 -17 C-9 -15.6 -5.4 -12.4 -4 -9 Z', '#c9693a')}${f('M-12.2 -7 C-12.6 -10.6 -12.2 -13 -11.6 -14 C-9.6 -12.8 -7.8 -11 -7 -9.2 Z', '#5b3325')}</g>${f('M14 -4 C15 -10 14 -15 12.4 -17 C9 -15.6 5.4 -12.4 4 -9 Z', '#b55c32')}${f('M12.2 -7 C12.6 -10.6 12.2 -13 11.6 -14 C9.6 -12.8 7.8 -11 7 -9.2 Z', '#5b3325')}` +
      f('M0 -11 C8 -11 14 -7 15 -1 C15.8 3 17 4.4 17 5.6 C13 6 11 8.4 7.8 11.4 C5 14 2.6 16 0 16 C-2.6 16 -5 14 -7.8 11.4 C-11 8.4 -13 6 -17 5.6 C-17 4.4 -15.8 3 -15 -1 C-14 -7 -8 -11 0 -11 Z', '#d97a45') + f('M5 -10.4 C10.4 -9 14.2 -5.8 15 -1 C15.8 3 17 4.4 17 5.6 C13 6 11 8.4 7.8 11.4 C5 14 2.6 16 0 16 C8 10 10 -2 5 -10.4 Z', 'rgba(44, 20, 24, .11)') +
      f('M-17 5.6 C-12 4 -6 3 -2.6 -1 C-1.6 -3 1.6 -3 2.6 -1 C6 3 12 4 17 5.6 C13 6 11 8.4 7.8 11.4 C5 14 2.6 16 0 16 C-2.6 16 -5 14 -7.8 11.4 C-11 8.4 -13 6 -17 5.6 Z', '#f0e6d4') + ln('M-3 -7.6 Q0 -9 3 -7.6', 'rgba(255, 235, 205, .4)', 1.3) +
      [-7, 7].map(x => el(x, -.6, 3, 2.5, '#f5eee0')).join('') + `<g class="ri ri-look">${el(-6.6, -.2, 1.5, 1.8, DK)}${el(7.4, -.2, 1.5, 1.8, DK)}</g>` + f('M-10.6 -1 C-9.6 -4 -4.6 -4 -3.6 -.2 C-5.6 -1.4 -8.4 -1.8 -10.6 -1 Z M10.6 -1 C9.6 -4 4.6 -4 3.6 -.2 C5.6 -1.4 8.4 -1.8 10.6 -1 Z', '#bb6035') +
      `${ln('M-10.4 -5 L-4.8 -4.4', '#7a4229', 1.5)}<g class="ri ri-brow">${ln('M4.8 -5.6 Q7.6 -7.8 10.6 -6.2', '#7a4229', 1.5)}</g>` + f('M-2.6 8 Q0 6.6 2.6 8 Q1.8 10.6 0 10.8 Q-1.8 10.6 -2.6 8 Z', DK) + ln('M0 10.8 V12 M-3.4 12 Q0 13.8 3 12 Q4.8 11 5.4 9.4', '#4a2d20', 1.2),
  ];
  // Lig tabelaları: her lig kendi sokağının işini taşır ve yoldaki kapı tabelasıyla aynı renktedir.
  // 0 bahçe: yapraklı ahşap · 1 kahvehane: dilimli bakır tepsi · 2 çarşı: tenteli dükkân tabelası · 3 meydan: sekiz köşeli yıldız çini.
  // Dördünün de içi aynı ölçüde yuvarlak; rütbe değişince yalnızca çerçeve değişir, figürler hep aynı boyda durur.
  const MAT = [
    { hi: '#d2a878', mid: '#ad7f54', lo: '#754f32', face: '#eceed6', pip: '#5f7449' },
    { hi: '#d58d68', mid: '#b5633f', lo: '#74371f', face: '#f5e8cd', pip: '#96503a' },
    { hi: '#7fa0be', mid: '#47698a', lo: '#294259', face: '#f6e6d2', pip: '#3f6080' },
    { hi: '#e0bb6c', mid: '#6d4f7d', lo: '#412d4e', face: '#efe6ee', pip: '#6d4f7d' },
  ];
  const ring = (n, r0, r1, turn = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = turn + i * Math.PI / n, r = i % 2 ? r1 : r0; return `${i ? 'L' : 'M'}${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; }).join('') + 'Z';
  const lobes = (n, r) => { let d = ''; for (let i = 0; i <= n; i++) { const a = i * 2 * Math.PI / n, x = (Math.sin(a) * r).toFixed(1), y = (-Math.cos(a) * r).toFixed(1); d += i ? `A9.600 9.600 0 0 1 ${x} ${y}` : `M${x} ${y}`; } return d + 'Z'; };
  const SHAPE = [
    'M0 -37 A37 37 0 1 1 0 37 A37 37 0 1 1 0 -37 Z',
    lobes(14, 35.5),
    'M-27 -35 H27 A9 9 0 0 1 36 -26 V26 A9 9 0 0 1 27 35 H-27 A9 9 0 0 1 -36 26 V-26 A9 9 0 0 1 -27 -35 Z',
    ring(8, 43, 34),
  ];
  const twig = (x, y, a, c) => `<g transform="translate(${x} ${y}) rotate(${a})">${f('M0 0 C-7 -5 -7 -14 0 -20 C7 -14 7 -5 0 0 Z', c)}${f('M0 0 C7 -5 7 -14 0 -20 Z', SH)}</g>`;
  // çerçeve: gövde, kenar kalınlığı, sağ gölge ve ligin süsü. Kapı tabelasındaki rozet de aynı parçadan çizilir.
  function frame(lg, id) {
    const M = MAT[lg], S = SHAPE[lg];
    let g = `<defs><clipPath id="${id}"><path d="${S}"/></clipPath></defs>`;
    if (lg === 0) g += twig(-28, 27, -112, '#6d8a4e') + twig(-25, 30, -152, '#87a563') + twig(28, 27, 112, '#5f7b44') + twig(25, 30, 152, '#7b9a59');
    g += `<g transform="translate(0 4)">${f(S, M.lo)}</g>` + f(S, M.mid) + `<g clip-path="url(#${id})">${f('M12 -60 H60 V60 H-12 C24 34 30 -20 12 -60 Z', 'rgba(30, 16, 16, .14)')}</g>`;
    if (lg === 0) g += ln('M-32.500 -9 A33.500 33.500 0 0 1 -9 -32.500', M.hi, 2.2) + ln('M32.500 11 A34 34 0 0 1 20 27.500', 'rgba(60, 32, 14, .3)', 1.6);
    if (lg === 1) for (let i = 0; i < 14; i++) { const a = (i + .5) * 2 * Math.PI / 14; g += el((Math.sin(a) * 33.4).toFixed(1), (-Math.cos(a) * 33.4).toFixed(1), 1.7, 1.7, M.hi); }
    if (lg === 2) g += [[-30, 28], [30, 28]].map(([x, y]) => el(x, y, 1.9, 1.9, M.hi)).join('');
    if (lg === 3) g += `<path d="${ring(8, 38.4, 30.6)}" fill="none" stroke="${M.hi}" stroke-width="2.2" stroke-linejoin="round"/>`;
    return g;
  }
  const awning = () => { let g = f('M-34 -44 H34 V-38 H-34 Z', '#8d3a2c'); for (let i = 0; i < 7; i++) { const x = -40 + i * 80 / 7, w = 80 / 7, q = -34 + i * 68 / 7, p = 68 / 7; g += f(`M${q.toFixed(1)} -41 H${(q + p).toFixed(1)} L${(x + w).toFixed(1)} -28 A${(w / 2).toFixed(2)} ${(w / 2).toFixed(2)} 0 0 1 ${x.toFixed(1)} -28 Z`, i % 2 ? '#f3e8d2' : '#b0523f'); } return g + f('M10 -41 H34 L40 -28 A5.710 5.710 0 0 1 28.600 -28 A5.710 5.710 0 0 1 17.100 -28 Z', SH); };
  // Büyük amblemde figürün arkasına ve önüne binen ayrıntılar (üst çubuktaki küçük resimde çamur gibi görünür, orada çizilmez).
  // [arka, ön]; koordinatlar RANK_ICONS ile aynı ±18 kutusunda.
  const nut = (x, y, r, c) => f(Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `${i ? 'L' : 'M'}${(x + Math.sin(a) * r).toFixed(1)} ${(y - Math.cos(a) * r).toFixed(1)}`; }).join('') + 'Z', c) + el(x, y, r * .42, r * .42, 'rgba(40, 24, 30, .5)');
  const spark = (x, y, r, c = '#f6d68c') => f(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`, c);
  const bean = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})">${el(0, 0, 2.3, 1.6, '#5b3726')}${ln('M-1.700 0Q0 .9 1.700 0', '#8a5a3e', .6)}</g>`;
  const DETAIL = [
    [ln('M-16 14.500L-8 17M-17 12L-9 15.500M16 14.500L8 17M17 12L9 15.500M-13 17.500H13M-11 15L11 18M11 15L-11 18', '#b98f4a', 1.5), // yuva
      f('M-10.500 -6C-15 -5 -15.500 0 -11.600 2C-11 -.500 -10.800 -3 -10.500 -6Z', '#dda73a') + f('M10.500 -6C15 -5 15.500 0 11.600 2C11 -.500 10.800 -3 10.500 -6Z', '#c98f2c') + ln('M-13.600 -2.500L-11.600 -2M13.600 -2.500L11.600 -2', '#b97f22', .7) + el(-4, 9.500, 1.1, .9, '#cdbd9a') + el(1.500, 12.500, .8, .7, '#cdbd9a') + el(4.500, 8.500, .9, .8, '#cdbd9a') + el(-7, 7, .7, .6, '#cdbd9a') + ln('M-2 4.800L-.800 7L-2.200 8.600', '#d3c4a4', .8)],
    [el(0, 9, 13, 8, '#6d8a78'),
      ln('M-8.500 -11.500C-6 -14 -3 -15.200 0 -15.300M3 -13.600C6 -13 8 -11 9 -8.800', '#7d5a41', .9) + el(-10.500, -3, .9, 1.4, '#c4835f') + el(10.500, -3, .9, 1.4, '#b87855') + el(-7.200, -.300, 1.5, .9, '#dd8f72', 'opacity=".55"') + el(7.200, -.300, 1.5, .9, '#dd8f72', 'opacity=".55"') + [[-9, '#b8862f'], [-2.5, '#3a6796'], [4, '#a8413a']].map(([x, c]) => ln(`M${x + 1.800} 6H${x + 3.800}`, c, .7)).join('') + ln('M-10 8.800H-3M1 9H9', 'rgba(60, 30, 14, .28)', .7) + el(-15.200, 9.800, .8, .8, '#5b3a24') + el(15.200, 9.800, .8, .8, '#5b3a24')],
    [box(-14, 15, 28, 3, 1.2, '#5f3f29') + spark(-8.500, -5, 0),
      ln('M-15 10.900H-11M-5 10.900H2M7 10.900H15', 'rgba(255, 232, 196, .5)', .8) + el(8, 12.400, 1.5, .8, 'rgba(70, 36, 16, .35)') + ln('M3 8.700L9 7.600M11 8.900L15.500 7.200', '#857f88', 1.3) + el(3, 8.700, 1.1, 1.1, '#c6bfc2') + el(11, 8.900, 1.1, 1.1, '#c6bfc2') + ln('M-13.500 -3L-16 -5M-14 1H-17M-2.500 -3.500L-.500 -5.500', '#e8b45a', 1.3) + f('M-6 9.600C-5 6.800 -2 6.800 -2 9.600Z', '#dcb27c') + ln('M-4.800 9C-4.200 7.900 -3 7.900 -2.900 9', '#a97a4c', .6)],
    [ln('M-9.500 -13C-11.500 -15.500 -8 -17 -9.800 -20M8 -20', '#c8b9a2', 1.5) + box(-17, 15.500, 34, 3, 1.5, '#a77a50'),
      ln('M-13.500 13.400C-9 15.800 9 15.800 13.500 13.400', '#e3b75f', .9) + [-10.500, -5.500, 0, 5.500, 10.500].map(x => el(x, 14.900 - Math.abs(x) * .06, .7, .55, '#f3dcae')).join('') + ln('M-6.600 9.500C-5.900 7 -4.400 5.200 -3.500 3', 'rgba(255, 220, 190, .5)', .9) + ln('M-7.500 -9.400Q0 -7.900 7.500 -9.400', 'rgba(255, 255, 255, .5)', .7) + el(2, -7.700, 1.2, .5, '#e39a6c') + el(-2.500, -7.500, .8, .4, '#e39a6c') + box(-14.500, 3.800, 4.300, 4, .9, '#fbf6ea') + f('M12 10.500C15 7.500 17 9 16.500 11.500C15 12.500 13 12 12 10.500Z', '#7f9a5a') + ln('M12.500 10.600L16 9.700', '#5f7b44', .6)],
    [box(-15.500, 16.500, 31, 2.2, 1.1, '#3b2b27'),
      ln('M-9.500 1.200Q0 4 9.500 1.200', '#a9752f', 1.1) + [-6, -2, 2, 6].map(x => el(x, 3 + (Math.abs(x) < 3 ? .5 : 0), .7, .7, '#f3d79a')).join('') + ln('M-5.700 -8.600Q0 -6.800 5.700 -8.600', '#8d4334', .9) + el(0, -8, 1.1, 1.1, '#f0cf8f') + el(-3, -8.200, .6, .6, '#f0cf8f') + el(3, -8.200, .6, .6, '#f0cf8f') + ln('M-3 -15.600C-4.500 -17 -2.500 -18 -4 -19.600M4 -15.600C2.800 -17 5 -18 3.600 -19.600', '#cdbba2', 1.3) + el(-11, 15.500, .8, .8, '#d9703a') + el(0, 15.500, .8, .8, '#d9703a') + el(11, 15.500, .8, .8, '#d9703a')],
    [ln('M-6 -14.500C-8 -16.500 -4.500 -17.500 -6.500 -20M0 -14.500C-1.800 -16.500 1.500 -17.500 -.300 -20', '#c8b49a', 1.5),
      [[-7, 0], [-4, 2.500], [-8, 4], [-4.500, 6.500], [-1, 5], [-7, 8]].map(([x, y]) => el(x, y, .9, .8, '#a85f38')).join('') + ln('M-9.800 -4.700H2.800', '#8f4f2d', .8) + el(4, -7.600, .7, .7, '#6b3a22') + bean(-10, 14.300, 20) + bean(-5.500, 15.600, -25) + bean(-13.500, 16.300, -10) + ln('M4.800 10.800Q9 12.600 13.200 10.800', '#c26a5a', .8) + el(6.500, 10.600, .6, .6, '#c26a5a') + el(9, 11.200, .6, .6, '#c26a5a') + el(11.500, 10.600, .6, .6, '#c26a5a') + ln('M6.500 6.200Q9 5.200 11 6.300', '#a4785a', .8)],
    [nut(-13.500, 1, 3.6, '#c79c4b') + nut(13.500, 2, 3, '#a9a0a4') + el(0, 0, 9, 9, 'rgba(120, 80, 50, .1)'),
      nut(0, 14.500, 3.4, '#c79c4b') + ln('M11.500 5.600L14.500 8.600M9.400 7.700L12.400 10.700', 'rgba(255, 230, 215, .55)', .9) + el(0, 0, 1.900, 1.900, '#5f5862') + el(-.500, -.500, .6, .6, '#d8d0d2') + spark(-2, -14, 3) + spark(15.500, -4, 2.2) + ln('M-9 10.200L-10.600 11.800', 'rgba(255, 255, 255, .55)', 1)],
    [box(-16.500, 15.800, 33, 2.4, 1.2, '#8f7a68'),
      box(-8, -19, 16, 4.2, 1.2, '#f3e8d2') + ln('M-5.500 -16.900H5.500', '#8b3d36', 1.2) + ln('M-6.100 1.600V8.600M-10.600 5.200H-1.600', '#efe4cc', .9) + el(-8.300, 3.600, 1, 1.200, '#c9604a') + el(-3.800, 3.600, 1, 1.200, '#d9a441') + ln('M7 9.800V15', 'rgba(40, 20, 14, .3)', .8) + ln('M3.600 4.700H10.200M6.900 1.200V8.200', '#8a5f45', .7) + el(-9.300, 10.900, 1.800, 1.800, '#c9604a') + el(-6, 10.700, 1.800, 1.800, '#8fa35a') + box(12, 11.500, 4, 4.500, .8, '#b4644a') + el(14, 9.600, 2.800, 2.600, '#7f9a5a') + el(12.900, 8.600, 1.200, 1.100, '#9ab574')],
    [el(0, 15.500, 14, 2.500, 'rgba(60, 36, 20, .16)'),
      ln('M-6.800 14.600H6.800', '#a5764c', .9) + el(0, 1, 1.6, 1.6, '#e8c77c') + el(0, -4.500, 1.1, 1.1, '#e8c77c') + ln('M-9 -11.200Q0 -13.900 9 -11.200', '#f0d79a', .8) + ln('M-15.500 4.300Q-12.600 5.800 -9.700 4.300M9.700 4.300Q12.600 5.800 15.500 4.300', '#b48432', .8) + [0, 1, 2].map(i => el(-13, 15.400 - i * 1.700, 3, 1.300, i % 2 ? '#e6bf66' : '#d3a950')).join('') + [0, 1].map(i => el(13, 15.400 - i * 1.700, 3, 1.300, i % 2 ? '#e6bf66' : '#d3a950')).join('') + ln('M12.600 -1.300V1.300', '#c9c1c4', .8)],
    ['',
      ln('M6 -12C10 -8 12.500 -2 13.500 5M10 -11.500C13 -7.500 14.800 -2 15 4M9 8C10 11 10.200 13 10 15.500', '#6d4a38', 1) + ln('M-14.600 1.200Q-9.500 1.800 -6.500 6.500M-6.500 6.500Q-2 5.500 2.500 -2', '#7a3f35', 1.5) + el(-6.400, 6.500, 1.700, 1.700, '#d3a950') + el(-6.400, 6.500, .7, .7, '#7a3f35') + f('M-8.500 -8.500L-6.500 -11L-5 -8.800Q-6.800 -9.200 -8.500 -8.500Z', '#f0e2cc') + ln('M-13.800 7.300Q-12.500 8.500 -11 8.100', '#a9795a', .7) + ln('M-9.800 -4.600C-6 -6.500 0 -7 6 -5', '#4d5b7c', .8) + ln('M-1 -14.500L.500 -12.500', '#c99b78', 1)],
    [spark(-14, -9, 4) + spark(14.500, -8, 3) + spark(0, 17, 0),
      `<g transform="translate(-6.400 .6) rotate(-10) scale(1.16)">${ln('M-5 -8H1', 'rgba(255, 255, 255, .9)', .9)}${ln('M-5.300 7.300H5.300', 'rgba(120, 90, 40, .25)', .7)}</g><g transform="translate(6.600 .6) rotate(10) scale(1.16)">${ln('M-5 -8H1', 'rgba(255, 255, 255, .9)', .9)}${ln('M-5.300 7.300H5.300', 'rgba(120, 90, 40, .25)', .7)}</g>` + f('M-4 -16.200L0 -14.800L4 -16.200V-11.800L0 -13.200L-4 -11.800Z', '#b8505e') + el(0, -14, 1.300, 1.300, '#dc8790') + spark(1, 15, 2.6)],
    [f('M-11 12C-6 17 6 17 11 12L13 18H-13Z', '#7a3f4a'),
      ln('M-12 1L-9.500 2M-12.800 4L-10 4.300M12 1L9.500 2M12.800 4L10 4.300', '#f7ecd8', .9) + ln('M-3.500 9.800L-9 9M-3.500 11L-8.500 11.500M3.500 9.800L9 9M3.500 11L8.500 11.500', 'rgba(74, 45, 32, .5)', .6) + ln('M-2.500 -10L-1.500 -7.500M0 -10.500V-8M2.500 -10L1.500 -7.500', '#b55c32', .9) + el(-.700, 8.400, .8, .5, 'rgba(255, 255, 255, .6)') + f('M-10 14.200Q0 19 10 14.200L9 17.500Q0 21 -9 17.500Z', '#a44f5c') + el(-4, 17.200, .7, .7, '#f0d79a') + el(0, 17.900, .7, .7, '#f0d79a') + el(4, 17.200, .7, .7, '#f0d79a') + `<path d="M13.200 -11.500a1.700 1.700 0 1 0 .1 0Z" fill="none" stroke="#dcb264" stroke-width="1"/>`],
  ];
  // tabelanın içindeki zemin: o ligin sokağından bir köşe
  const BACK = [
    f('M-30 9 C-20 1 -10 4 0 8 C10 2 22 3 30 9 V30 H-30 Z', '#cfdcaa') + f('M-30 16 C-16 10 2 18 30 13 V30 H-30 Z', '#b9cb8f') + el(15, -15, 4.5, 4.5, '#f6dd94'),
    box(-30, -13, 60, 2.4, 0, '#d9b78a') + [-19, -10, 11, 20].map((x, i) => f(`M${x - 3} -21 H${x + 3} L${x + 1.5} -17 L${x + 2.6} -13 H${x - 2.6} L${x - 1.500} -17 Z`, i % 2 ? '#d9a07c' : '#e3c08f')).join('') + box(-30, 17, 60, 14, 0, '#e3c299'),
    box(-30, 17, 60, 14, 0, '#e0b897') + [-24, -12, 0, 12, 24].map(x => box(x - .6, -30, 1.2, 47, 0, '#ecd3b6')).join('') + box(-30, -7, 60, 1.8, 0, '#e3bd99'),
    [[-14, -13], [14, -13], [0, -24], [-24, 0], [24, 0], [-14, 13], [14, 13]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(.2)">${f(ring(8, 43, 32), '#dccbdf')}</g>`).join(''),
  ];
  // Amblem: ligin tabelası, ortada rütbenin figürü, altta üç basamaklı küçük plaka (dolu nokta = ligdeki yerin)
  function emblem(r, cls = '') {
    r = Math.max(0, Math.min(TOP, r));
    const lg = leagueOf(r), M = MAT[lg], step = r % 3, id = 'em' + (++uid);
    let g = frame(lg, id) + el(0, -1.2, 28.4, 28.4, M.lo) + el(0, 0, 27.6, 27.6, M.face) +
      `<clipPath id="${id}f"><circle r="27.600"/></clipPath><g clip-path="url(#${id}f)">${BACK[lg]}</g>` + f('M-27.600 0 A27.600 27.600 0 0 1 27.600 0 A28.400 25.600 0 0 0 -27.600 0 Z', 'rgba(60, 36, 20, .12)') +
      `<g transform="translate(0 ${lg === 2 ? 3 : -1}) scale(${lg === 2 ? 1.3 : 1.42})">${DETAIL[r][0]}${RANK_ICONS[r]}${DETAIL[r][1]}</g>`;
    if (lg === 2) g += awning();
    g += box(-19, 31.4, 38, 13, 6.5, 'rgba(40, 22, 20, .35)') + box(-19, 29.4, 38, 13, 6.5, '#fbf3e1') + [-1, 0, 1].map((k, i) => el(k * 10.5, 35.9, 3.5, 3.5, i <= step ? M.pip : 'rgba(58, 47, 39, .2)')).join('');
    if (r === TOP) g += f('M-13 -36 L-15 -51 L-7 -44.500 L0 -55 L7 -44.500 L15 -51 L13 -36 Q0 -40 -13 -36 Z', M.hi) + f('M4 -38.400 L7 -44.500 L15 -51 L13 -36 Q9 -37.600 4 -38.400 Z', SH) + el(0, -43, 2.2, 2.2, '#b4544a');
    return `<svg class="emblem l${lg} ${cls}" viewBox="-52 -56 104 104" aria-hidden="true">${g}</svg>`;
  }
  // Üst çubuktaki küçük resim: madalyonsuz, yalnızca rütbenin kendi figürü
  const rankIcon = r => `<svg class="rank-icon" viewBox="-21 -23 42 42" aria-hidden="true">${RANK_ICONS[Math.max(0, Math.min(TOP, r))]}</svg>`;
  // lig rozeti (yol üstündeki lig bölgelerinin başında): o ligin biçimi ve numarası
  function leagueBadge(lg) {
    return `<svg class="league-badge" viewBox="-46 -48 92 98" aria-hidden="true">${frame(lg, 'lb' + (++uid))}${el(0, 0, 25, 25, MAT[lg].face)}` +
      `<text x="0" y="${lg === 2 ? 13 : 10}" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="900" font-size="28" fill="${MAT[lg].lo}">${['I', 'II', 'III', 'IV'][lg]}</text>${lg === 2 ? awning() : ''}</svg>`;
  }

  // ---- rütbe atlama kutlaması: tam ekran, ışınlar, kırılan eski simge, yaylanan yeni simge, taş konfetisi ----
  // Lig girişi: her ligin kapısı ayrı.
  // 1 Kahvehane: camlı ahşap kapı iki yana açılır, içeriden buhar çıkar · 2 Esnaf: dükkânın kepengi sarsılıp yukarı sarılır, tente iner
  // 3 Taktik: ters duran okey taşlarından duvar ortadan dışa doğru tek tek devrilir, gece fenerleri sırayla yanar
  const leaf = s => `<i class="lf ${s}"><b></b><b></b><u></u></i>`;
  const ENTRY = [() => '',
    () => `<div class="en en1">${leaf('l')}${leaf('r')}</div><div class="en-steam">${[8, 24, 42, 61, 78, 92].map((x, k) => `<i style="left:${x}%;--k:${k}"></i>`).join('')}</div>`,
    () => `<div class="en en2"><i class="shut"><u></u></i></div><div class="en-awn">${'<i></i>'.repeat(14)}</div>`,
    () => { let s = ''; for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) s += `<i style="--k:${Math.hypot(x - 5, (y - 2.5) * 1.3).toFixed(2)}"></i>`; return `<div class="en en3">${s}</div><div class="en-bulbs">${Array.from({ length: 15 }, (_, k) => `<i style="left:${(k + .5) / 15 * 100}%;top:${(Math.sin((k + .5) / 5 % 1 * Math.PI) * 26).toFixed(0)}px;--k:${k}"></i>`).join('')}</div>`; }];
  // yolun ölçüsü: durakların x'i, lig kapıları, toplam genişlik (yol ekranı ve rütbe atlama sahnesi aynı sokağı kullanır)
  function roadMap(tail = 200) {
    const GAP = 250, X = RANKS.map((_, i) => 330 + GAP * i + 150 * leagueOf(i));
    return { GAP, X, Z: [0, 1, 2, 3].map(k => X[k * 3] - 215), W: X[TOP] + tail };
  }
  function celebrate(oldR, newR) {
    return new Promise(res => {
      const el = document.createElement('div'), newLeague = leagueOf(newR) > leagueOf(oldR);   // lig değişti: büyük kutlama
      el.className = 'rankup' + (newLeague ? ' league lgu' + leagueOf(newR) : '');
      // sahne Mahalle Yolu'nda geçer; sokak ve dükkânlar hep yerinde durur: eski tabela sökülür, yerine yenisi dikilir, sağda o mesleğin sahnesi oynar (rankstage.js)
      const { X, Z, W } = roadMap(620), K = 1.475, sign = (r, c, at = r) => `<div class="ru-sign ${c}" style="left:${X[at]}px;top:${RoadArt.y(X[at]).toFixed(1)}px">${emblem(r)}</div>`;
      el.innerHTML = `<div class="ru-cam" style="width:${W}px;height:${RoadArt.H}px">${RoadArt.scene({ X, Z, W })}${sign(oldR, 'old', newR)}<i class="ru-rays" style="left:${X[newR]}px"></i>${sign(newR, 'new')}</div><i class="ru-shade"></i><div class="ru-flash"></div>` +
        `<div class="ru-box"><svg class="ru-scene" viewBox="0 0 760 590" aria-hidden="true"><g transform="translate(556 412)">${RankStage.svg(newR, k => k === 'rk8' ? rankName(7) : t(k))}</g></svg>` +
        `<div class="ru-text"><div class="ru-kicker">${t(newLeague ? 'league_up' : 'rank_up')}</div>` + (newLeague ? `<div class="ru-flag">${leagueBadge(leagueOf(newR))}${leagueName(newR)}</div>` : '') + `<div class="ru-name">${rankName(newR)}</div></div>` +
        `<button class="btn primary ru-btn"><span>${t('continue')}</span><svg viewBox="0 0 24 16" aria-hidden="true"><path d="M4 3l5 5-5 5M13 3l5 5-5 5"/></svg></button><div class="ru-confetti"></div></div>` + (newLeague ? ENTRY[leagueOf(newR)]() : '');
      document.body.appendChild(el);
      const conf = el.querySelector('.ru-confetti'), cols = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];
      for (let i = 0; i < (newLeague ? 18 : 0); i++) {                       // yeni lig: altın paralar ve yıldızlar
        const d = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 200 + Math.random() * 320;
        d.className = Math.random() < 0.6 ? 'coin' : 'star'; d.textContent = d.className === 'star' ? '★' : '';
        d.style.cssText = `--dx:${(Math.cos(a) * v).toFixed(0)}px;--dy:${(Math.sin(a) * v - 160).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(1.6 + Math.random() * 1.2).toFixed(2)}s;--w:${(Math.random() * 0.25).toFixed(2)}s`;
        conf.appendChild(d);
      }
      for (let i = 0; i < 26; i++) {                      // minik okey taşları
        const d = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 260;
        d.textContent = 1 + Math.floor(Math.random() * 13);
        d.style.cssText = `--dx:${(Math.cos(a) * v).toFixed(0)}px;--dy:${(Math.sin(a) * v - 120).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(1.4 + Math.random() * 1.2).toFixed(2)}s;--w:${(Math.random() * 0.5).toFixed(2)}s;color:${cols[i % 4]}`;
        conf.appendChild(d);
      }
      const still = document.documentElement.dataset.gfx === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const cam = el.querySelector('.ru-cam'), box = el.querySelector('.ru-box'), clip = el.querySelector('.rd-clip');
      clip.setAttribute('width', X[newR]);
      const k = Math.min(el.clientWidth / 760, el.clientHeight / 590), left = (el.clientWidth - 760 * k) / 2;   // geniş pencerede sokak iki yana uzar, sahne ortada kalır
      box.style.transform = `translateX(${left}px) scale(${k})`;
      const pos = r => `translate(${(left + (190 - X[r] * K) * k).toFixed(1)}px, 0) scale(${(K * k).toFixed(4)})`;
      cam.style.transform = pos(newR);
      const T0 = newLeague ? 1.7 : 1.25;
      el.style.setProperty('--t0', `${newLeague ? 1.25 : .8}s`);
      RankStage.play(box, newR, T0, still);
      requestAnimationFrame(() => el.classList.add('go'));
      if (typeof Sound !== 'undefined') {
        if (newLeague && Sound.playLeagueUp) setTimeout(() => Sound.playLeagueUp(), 350);
        else if (Sound.playFanfare) setTimeout(() => Sound.playFanfare(), 650);
      }
      // "Devam" animasyon izlenene kadar gizli ve basılamaz (Enter/Esc de bekler)
      const btn = el.querySelector('.ru-btn'); let ready = false; btn.disabled = true;
      setTimeout(() => { ready = true; btn.disabled = false; el.classList.add('ready'); }, still ? 600 : (T0 + RankStage.len(newR) + 0.3) * 1000);
      const done = () => { if (!ready) return; el.classList.add('out'); setTimeout(() => el.remove(), 260); document.removeEventListener('keydown', key, true); res(); };
      const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(); } };
      document.addEventListener('keydown', key, true);
      btn.onclick = done;
    });
  }

  // ---- rütbe düşüşü: kutlamanın tersi; eski simge çatlayıp söner, yeni (küçük) simge sessizce gelir ----
  function demote(oldR, newR) {
    return new Promise(res => {
      const el = document.createElement('div');
      el.className = 'rankup down';
      el.innerHTML = `<div class="ru-stage"><div class="ru-old">${emblem(oldR)}<i class="crack"></i></div><div class="ru-new">${emblem(newR)}</div></div>` +
        `<div class="ru-text"><div class="ru-kicker">${t('rank_down')}</div><div class="ru-name">${rankName(newR)}</div>` +
        `<button class="btn primary ru-btn"><span>${t('continue')}</span><svg viewBox="0 0 24 16" aria-hidden="true"><path d="M4 3l5 5-5 5M13 3l5 5-5 5"/></svg></button></div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('go'));
      if (typeof Sound !== 'undefined' && Sound.playDemote) setTimeout(() => Sound.playDemote(), 350);
      const done = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); document.removeEventListener('keydown', key, true); res(); };
      const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(); } };
      document.addEventListener('keydown', key, true);
      el.querySelector('.ru-btn').onclick = done;
    });
  }

  // ---- Mahalle Yolu: sağa doğru ilerleyen resimli sokak (resmi road.js çizer). Her ligde yol ve günün saati değişir.
  // Yolun ortasındaki çizgi senin LP'ne kadar dolar; bir sonraki rütbeden ötesi sislidir, kilitli rütbeler ters duran okey taşıdır.
  async function ladder() {
    if (document.querySelector('.ladder-wrap') || ladder.busy) return;   // çift tıkta iki kez açılmasın
    ladder.busy = true;
    const st = await load(), cur = rankOf(st.lp), reached = Math.max(cur, Math.min(TOP, st.peak || 0)), last = Math.min(TOP, reached + 1), goal = nextGoal(st.lp, 'normal', 'classic');
    const { GAP, X, Z, W } = roadMap();
    const fillX = cur >= TOP ? X[TOP] : X[cur] + (X[cur + 1] - X[cur]) * progress(st.lp);
    const nodes = RANKS.map((lp, i) => {
      const s = i === cur ? 'cur' : i <= reached ? 'done' : i === last ? 'next' : 'lock';
      return `<li class="rd-n ${s}" style="left:${X[i]}px;top:${RoadArt.y(X[i]).toFixed(1)}px"${i === cur ? ' aria-current="step"' : ''}>` +
        `<span class="rd-em">${s === 'lock' ? '<i class="rd-back"></i>' : emblem(i)}</span><i class="rd-dot"></i>` +
        `<span class="rd-name">${s === 'lock' ? '' : `<b>${rankName(i)}</b>`}<small>${lp} LP</small></span></li>`; }).join('');
    const gates = Z.map((x, k) => `<div class="rd-gate g${k}${k * 3 <= last ? '' : ' lock'}" style="left:${x}px"><span>${k * 3 <= last ? leagueBadge(k) + `<b>${leagueName(k * 3)}</b>` : '<b>? ? ?</b>'}</span></div>`).join('');
    const fogX = X[last] + 110;
    const el = document.createElement('div');
    el.className = 'overlay modal ladder-wrap';
    el.innerHTML = `<div class="card rd-card" role="dialog" aria-modal="true" aria-label="${t('ladder_title')}"><div class="rd-head"><div><h2>${t('ladder_title')}</h2>` +
      `<p><b>${st.lp} LP</b> · ${goal ? t('to_next', { n: goal.need }) : t('max_rank')}</p></div>` +
      `<div class="rd-btns">${['prev', 'next'].map(d => `<button type="button" class="sq rd-nav ${d}" aria-label="${d === 'prev' ? '‹' : '›'}"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d === 'prev' ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5'}"/></svg></button>`).join('')}` +
      `<button type="button" class="sq x" aria-label="${t('close')}"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button></div></div>` +
      `<div class="rd-view"><div class="rd-track"><div class="rd" style="width:${W}px;height:${RoadArt.H}px">${RoadArt.scene({ X, Z, W })}` +
      (last < TOP ? `<i class="rd-fog" style="left:${fogX}px"></i>` : '') + `${gates}<ul>${nodes}</ul><span class="rd-you"><b>${t('you')}</b></span></div></div>` +
      '</div></div>';
    document.body.appendChild(el); ladder.busy = false;
    const tr = el.querySelector('.rd-track'), prev = el.querySelector('.rd-nav.prev'), next = el.querySelector('.rd-nav.next'), far = el.querySelector('.rd-far');
    const clip = el.querySelector('.rd-clip'), you = el.querySelector('.rd-you');
    const at = x => { clip.setAttribute('width', x); you.style.left = `${x}px`; you.style.top = `${RoadArt.y(x)}px`; };   // çizgi ve "Sen" yolun kıvrımını izler
    const nav = () => { prev.disabled = tr.scrollLeft < 4; next.disabled = tr.scrollLeft > tr.scrollWidth - tr.clientWidth - 4; far.style.transform = `translateX(${(tr.scrollLeft * 0.35).toFixed(1)}px)`; };
    tr.addEventListener('scroll', nav, { passive: true });
    // açılış: bir önceki rütbeden bugünkü yerine yürü (kamera da gelir); oyuncu dokunursa hemen biter
    const view = x => { tr.scrollLeft = x - tr.clientWidth / 2; };
    const still = document.documentElement.dataset.gfx === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = Math.max(X[0], fillX - GAP * 1.3); let raf = 0;
    const settle = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; at(fillX); } };
    if (still || fillX - from < 2) { at(fillX); view(fillX); }
    else {
      at(from); view(from); let t0 = 0;
      const step = now => { t0 = t0 || now; const q = Math.min(1, Math.max(0, (now - t0 - 250) / 1000)), e = 1 - (1 - q) ** 3, x = from + (fillX - from) * e; at(x); view(x); raf = q < 1 && el.isConnected ? requestAnimationFrame(step) : 0; };
      raf = requestAnimationFrame(step);
    }
    nav();
    const go = d => { settle(); tr.scrollBy({ left: d * GAP * 2, behavior: still ? 'auto' : 'smooth' }); };
    prev.onclick = () => go(-1); next.onclick = () => go(1);
    tr.addEventListener('wheel', e => { settle(); if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); tr.scrollBy({ left: e.deltaY }); } }, { passive: false });
    let drag = null;                                                       // fareyle tutup sürükleme
    tr.addEventListener('pointerdown', e => { settle(); if (e.pointerType === 'mouse') { drag = { x: e.clientX, l: tr.scrollLeft }; tr.classList.add('drag'); } });
    const move = e => { if (drag) tr.scrollLeft = drag.l - (e.clientX - drag.x) / (+document.body.style.zoom || 1); };
    window.addEventListener('pointermove', move);
    const up = () => { if (drag) { drag = null; tr.classList.remove('drag'); } };
    window.addEventListener('pointerup', up);
    const close = () => { settle(); el.remove(); document.removeEventListener('keydown', key, true); window.removeEventListener('pointerup', up); window.removeEventListener('pointermove', move); };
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
  return { LENS, LEN_KEYS, PLACE_LP, RANKS, handPoints, lpFor, placeOf, rankOf, addLP, rankName, leagueOf, leagueName, nextGoal, progress, load, read, save, emblem, leagueBadge, rankIcon, sceneSVG: r => (SCENES[r] || SCENES[0])(), celebrate, demote, ladder, gainF, lossF, factorsText };
})();
if (typeof module !== 'undefined') module.exports = League;
