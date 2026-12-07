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
  // ---- rütbe ikonları (Brawl Stars dili): kalın kontur, katmanlı renk, parlak vurgu; her biri rütbenin adını anlatır ----
  const KI = '#1e1208', LO = `stroke="${KI}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
  // Sade, kalın konturlu, az parçalı simgeler: küçük boyda da ne oldukları hemen okunur
  // Okunaklı ama karakterli simgeler: tek ana şekil + birkaç tanıtıcı detay ve parlama
  const HL = 'fill="#fff" opacity=".55"';
  const RANK_ICONS = [
    // 1 Acemi: yumurtadan yeni çıkan civciv (kanat, kabuk çatlağı, başında kabuk)
    `<g class="ai-chick"><circle cx="0" cy="-4" r="10" fill="#ffd23f" ${LO}/><path d="M-6 -9 q2 -3 5 -3" stroke="#fff3a8" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
    `<path d="M-9.5 -1 q-5 -1 -5 3.5 q3 0 5 -1.5" fill="#ffc21a" ${LO} stroke-width="1.6"/><circle cx="-3.5" cy="-6" r="1.8" fill="${KI}"/><circle cx="3.5" cy="-6" r="1.8" fill="${KI}"/>` +
    `<path d="M-2.6 -2.4 H2.6 L0 1 Z" fill="#f28a1e" ${LO} stroke-width="1.4"/><path class="ai-cap" d="M-6 -12 L-3.5 -15.5 L-1 -12.5 L1.5 -16 L4 -12.5 L6.5 -13 C5 -18 -5 -18 -6 -12 Z" fill="#fbf3e0" ${LO} stroke-width="1.6"/></g>` +
    `<path d="M-12 3 L-7 -1 L-3 3 L1 -1 L5 3 L9 -1 L12 3 C12 12 7 16 0 16 C-7 16 -12 12 -12 3 Z" fill="#fbf3e0" ${LO}/><path d="M4 8 l3 2 -1 3" stroke="#c9b892" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
    // 2 Yancı: ıstakanın ardından meraklı meraklı bakan kafa (saç, kaşlar, ıstakada taşlar)
    `<g class="ai-peek"><circle cx="0" cy="-3" r="11" fill="#f2c39b" ${LO}/><path d="M-11 -5 C-10 -15 10 -15 11 -5 C7 -9 -7 -9 -11 -5 Z" fill="#4a2e1a" ${LO} stroke-width="1.6"/>` +
    `<path d="M-7.5 -8 l4 -1 M7.5 -8 l-4 -1" stroke="${KI}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<ellipse cx="-4" cy="-4" rx="3.2" ry="3.4" fill="#fff" ${LO} stroke-width="1.6"/><ellipse cx="4" cy="-4" rx="3.2" ry="3.4" fill="#fff" ${LO} stroke-width="1.6"/>` +
    `<g class="ai-look"><circle cx="-3.4" cy="-3.6" r="1.7" fill="${KI}"/><circle cx="4.6" cy="-3.6" r="1.7" fill="${KI}"/></g></g>` +
    `<rect x="-16" y="3" width="32" height="12" rx="2.5" fill="#a8693a" ${LO}/><path d="M-14 6 H14" stroke="#d29a62" stroke-width="1.6" stroke-linecap="round"/>` +
    [-10, -3, 4].map(x => `<rect x="${x}" y="0" width="6" height="5" rx="1" fill="#fbf3e0" ${LO} stroke-width="1.4"/>`).join(''),
    // 3 Çırak: çekiç (kafada parlama), vuruşta kıvılcım
    `<g class="ai-hammer"><g transform="rotate(-35)"><rect x="-2.4" y="-4" width="4.8" height="21" rx="2" fill="#c88a4a" ${LO}/><path d="M-0.8 0 V14" stroke="#e8b47a" stroke-width="1.2" stroke-linecap="round"/>` +
    `<rect x="-11" y="-13" width="22" height="10" rx="2.5" fill="#9aa4b0" ${LO}/><rect x="-9" y="-11.5" width="18" height="2.6" rx="1.3" fill="#e3e9f0"/></g></g>` +
    `<path class="ai-spark" d="M10 -15 l2 -4 M14 -10 l4 -2 M13 -16 l3 -3" stroke="#ffb51a" stroke-width="2.4" stroke-linecap="round"/>`,
    // 4 Çaycı: yaldızlı ince belli bardakta tavşan kanı çay; kaşık döner, yüzeyde girdap, tabakta kesme şeker, buhar
    `<ellipse cx="0" cy="13" rx="13" ry="3.2" fill="#c4302b" ${LO}/><path d="M-9 12.6 Q0 14.6 9 12.6" stroke="#ff8a7a" stroke-width="1.2" fill="none" opacity=".8"/>` +
    `<rect x="-14.5" y="7.4" width="5" height="4.4" rx="1" fill="#fff" ${LO} stroke-width="1.4"/>` +
    `<g class="ai-spoon"><path d="M1.6 -1 L7 -19" stroke="${KI}" stroke-width="4" stroke-linecap="round"/><path d="M1.6 -1 L7 -19" stroke="#d6dbe2" stroke-width="2" stroke-linecap="round"/></g>` +
    `<path d="M-7 -8 H7 C7 -3 3 -1.5 3 2 C3 5 7 7 7 11 H-7 C-7 7 -3 5 -3 2 C-3 -1.5 -7 -3 -7 -8 Z" fill="#c9501c"/>` +
    `<path d="M-3 2 C-3 5 -7 7 -7 11 H7 C7 7 3 5 3 2 Z" fill="#8f2e0c" opacity=".55"/>` +
    `<ellipse cx="0" cy="-6.6" rx="6.6" ry="1.5" fill="#e88a4a"/><ellipse class="ai-swirl" cx="0" cy="-6.6" rx="4.4" ry=".9" fill="none" stroke="#ffc48a" stroke-width=".9" stroke-dasharray="3 2.4"/>` +
    `<path d="M-7 -8 H7 C7 -3 3 -1.5 3 2 C3 5 7 7 7 11 H-7 C-7 7 -3 5 -3 2 C-3 -1.5 -7 -3 -7 -8 Z" fill="none" ${LO}/><path d="M-7.2 -8 H7.2" stroke="#ffd34d" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M-4.8 -4 C-3.6 -1 -3.6 4 -5 8.6" stroke="#fff" stroke-width="1.3" fill="none" opacity=".55" stroke-linecap="round"/>` +
    `<path class="ai-steam" d="M-3 -11 C-5 -13 -1 -15 -3 -17 M3 -11 C1 -13 5 -15 3 -17" stroke="#c9d2dc" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    // 5 Ocakçı: ocakta yanan alev
    `<rect x="-12" y="10" width="24" height="6" rx="2" fill="#3a3f47" ${LO}/><path d="M-8 13 h4 M-2 13 h4 M4 13 h4" stroke="#ff8a3d" stroke-width="1.8" stroke-linecap="round"/>` +
    `<g class="ai-flame"><path d="M0 -17 C8 -9 12 -3 10 3 C9 8 4 10 0 10 C-5 10 -10 8 -10 3 C-10 -2 -6 -5 -5 -10 C-2 -6 -1 -5 0 -4 C1 -9 2 -13 0 -17 Z" fill="#f2621b" ${LO}/>` +
    `<path class="ai-flame-in" d="M0 -2 C5 1 6 5 4 7.5 C2 9.5 -2 9.5 -4 7.5 C-6 5 -3 2 0 -2 Z" fill="#ffd23f"/></g>`,
    // 6 Kahveci: cezve eğilir, ince bir akışla fincana kahve dolar, fincanda köpük belirir
    `<ellipse cx="-4" cy="14" rx="12" ry="3" fill="#f2ead8" ${LO}/><path d="M-9 13.6 Q-4 15 1 13.6" stroke="#fff" stroke-width="1.1" fill="none"/>` +
    `<path d="M-13 4 C-18.5 4 -18.5 10.5 -11 10" fill="none" ${LO}/>` +
    `<path d="M-13.5 1.5 H5.5 C5.5 9 1.5 13 -4 13 C-9.5 13 -13.5 9 -13.5 1.5 Z" fill="#fbf6ec" ${LO}/><path d="M-12.6 6 H4.6" stroke="#c4302b" stroke-width="1.8"/><path d="M-12.4 8 H4.4" stroke="#ffd34d" stroke-width=".9"/>` +
    `<ellipse cx="-4" cy="2" rx="8.6" ry="1.9" fill="#4a2410"/><ellipse class="ai-crema" cx="-4.4" cy="1.8" rx="6" ry="1.1" fill="#d9a774"/>` +
    `<path class="ai-stream" d="M1 -9 C0 -5 -1.5 -2 -2.5 1.6" stroke="#5a2e12" stroke-width="2.2" fill="none" stroke-linecap="round" pathLength="1"/>` +
    `<g class="ai-cezve"><path d="M3.5 -17 L14.5 -17 L16 -8 C16 -5 13.5 -4 9 -4 C4.5 -4 2 -5 2 -8 Z" fill="#d98a3a" ${LO}/><path d="M3.5 -17 L0.6 -18.6 L3 -14.6" fill="#d98a3a" ${LO} stroke-width="1.6"/>` +
    `<path d="M5.4 -14.5 V-8" stroke="#ffd29a" stroke-width="1.4" stroke-linecap="round"/><path d="M2.6 -12 H15.2" stroke="#9c5a1c" stroke-width="1.2"/>` +
    `<path d="M15 -14 L21 -18.5" stroke="${KI}" stroke-width="4" stroke-linecap="round"/><path d="M15 -14 L21 -18.5" stroke="#3a2414" stroke-width="2" stroke-linecap="round"/></g>`,
    // 7 Kalfa: çapraz İngiliz anahtarı ve tornavida
    `<g class="ai-tool-b"><g transform="rotate(45)"><rect x="-1.8" y="-16" width="3.6" height="14" rx="1.2" fill="#c9ced6" ${LO} stroke-width="1.8"/><rect x="-3.6" y="-3" width="7.2" height="17" rx="3" fill="#e0304a" ${LO}/><path d="M-1.4 0 V11" stroke="#ff8a98" stroke-width="1.2" stroke-linecap="round"/></g></g>` +
    `<g class="ai-tool-a"><g transform="rotate(-45)"><rect x="-2.8" y="-6" width="5.6" height="22" rx="2.6" fill="#9aa4b0" ${LO}/><path d="M-0.8 -2 V12" stroke="#e3e9f0" stroke-width="1.2" stroke-linecap="round"/><path d="M-8 -12 C-8 -19 8 -19 8 -12 C8 -7 4 -5 0 -5 C-4 -5 -8 -7 -8 -12 Z" fill="#9aa4b0" ${LO}/><path d="M-3 -19 V-11 H3 V-19 Z" fill="#fbf3e0" ${LO} stroke-width="1.6"/></g></g>`,
    // 8 Bakkal: tenteli dükkân; kapı menteşesinden açılıp kapanır, açılınca içerinin sıcak ışığı görünür
    `<rect x="-13" y="-3" width="26" height="17" rx="1.5" fill="#f3e6c8" ${LO}/><rect x="-10" y="1" width="9" height="7" fill="#9fd3ff" ${LO} stroke-width="1.6"/><path d="M-8.6 2.4 l3 3" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>` +
    `<rect x="2" y="1" width="8" height="13" fill="#ffd98a" ${LO} stroke-width="1.6"/><path d="M2.8 13 H9.2 L8 8 H4 Z" fill="#ffc04a" opacity=".7"/>` +
    `<g class="ai-door"><rect x="2" y="1" width="8" height="13" fill="#8a5a32" ${LO} stroke-width="1.6"/><rect x="3.6" y="3" width="4.8" height="4" rx=".6" fill="#b47a46"/><circle cx="8.2" cy="8.6" r=".9" fill="#ffd34d"/></g>` +
    `<g class="ai-awning"><path d="M-16 -13 H16 L14 -3 H-14 Z" fill="#fff" ${LO}/>` + [-12, -4, 4, 12].map(x => `<path d="M${x} -13 H${x + 4} L${x + 3.4} -3 H${x - 0.6} Z" fill="#d9423a"/>`).join('').replace(/H16 L15.4/, '') + `<path d="M-16 -13 H16 L14 -3 H-14 Z" fill="none" ${LO}/></g>`,
    // 9 Esnaf: dükkân terazisi; bir kefede altın, öbüründe ₺
    `<path d="M0 -12 V12 M-8 14 H8" stroke="${KI}" stroke-width="4.4" stroke-linecap="round"/><path d="M0 -12 V12 M-8 14 H8" stroke="#e8b84a" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="-13" r="2.4" fill="#ffd34d" ${LO} stroke-width="1.4"/>` +
    `<g class="ai-beam"><path d="M-14 -11 H14" stroke="${KI}" stroke-width="4.4" stroke-linecap="round"/><path d="M-14 -11 H14" stroke="#e8b84a" stroke-width="2" stroke-linecap="round"/></g>` +
    `<g class="ai-pan-l"><path d="M-14 -11 L-19 2 M-14 -11 L-9 2" stroke="${KI}" stroke-width="1.4"/><circle cx="-14" cy="0" r="3" fill="#ffd34d" ${LO} stroke-width="1.4"/><path d="M-21 2 H-7 C-7 8 -21 8 -21 2 Z" fill="#e8b84a" ${LO}/></g>` +
    `<g class="ai-pan-r"><path d="M14 -11 L9 2 M14 -11 L19 2" stroke="${KI}" stroke-width="1.4"/><text x="14" y="1.4" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="8" fill="#2f8a4a" stroke="${KI}" stroke-width="1.2" paint-order="stroke">₺</text><path d="M7 2 H21 C21 8 7 8 7 2 Z" fill="#e8b84a" ${LO}/></g>`,
    // 10 At Hırsızı: haydut maskesi takmış at başı; maske gözleri saran kavisli bir bant, ensede düğüm, uçları dalgalanır
    `<g class="ai-tails"><path d="M-7 -6 C-12 -9 -15 -6 -18 -9 C-16 -4 -12 -4 -8 -3 Z" fill="#17181c" ${LO} stroke-width="1.4"/><path d="M-7 -3 C-11 -1 -14 2 -18 1 C-15 5 -11 3 -7 0 Z" fill="#17181c" ${LO} stroke-width="1.4"/></g>` +
    `<path d="M-9 16 C-12 6 -10 -4 -5 -10 L-6 -17 L-1 -12 C5 -11 11 -6 14 0 C16 4 15 8 12 9 C9 10 6 9 4 10 C2 12 0 15 -1 16 Z" fill="#a86d3c" ${LO}/>` +
    `<path d="M-5 -10 C-10 -7 -13 0 -12 9 L-9 8 C-10 0 -8 -6 -5 -10 Z" fill="#3a2414" ${LO} stroke-width="1.5"/>` +
    `<path d="M7 4 C10 3 13 4 14 6" stroke="#7a4a22" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="12" cy="5.6" r="1.1" fill="#2a1505"/>` +
    `<path d="M-6 -6 C-1 -10 8 -8 13 -2 C12 1 10 2 7 1 C4 0 1 0 -3 1 C-6 1 -8 -2 -6 -6 Z" fill="#17181c" ${LO} stroke-width="1.6"/>` +
    `<path d="M-1 -7 C3 -8 7 -7 10 -4" stroke="#4a4d57" stroke-width="1.2" fill="none" stroke-linecap="round"/>` +
    `<ellipse cx="4" cy="-3" rx="2.8" ry="2" fill="#fff"/><circle class="ai-sly" cx="4.6" cy="-3" r="1.3" fill="${KI}"/><circle cx="-6.6" cy="-4" r="2" fill="#17181c" ${LO} stroke-width="1.2"/>`,
    // 11 Çifte Giden: bir çift 8, 3B gibi birbirinin önüne geçip arkasına döner
    `<ellipse cx="0" cy="12" rx="12" ry="2.6" fill="${KI}" opacity=".18"/>` +
    `<g class="ai-pair-a"><rect x="-6" y="-8" width="12" height="16" rx="2.4" fill="#fbf3e0" ${LO} stroke-width="1.8"/><rect x="-4.4" y="-6.4" width="8.8" height="2" rx="1" fill="#fff" opacity=".8"/><text x="0" y="4.4" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="11" fill="#c4302b">8</text></g><g class="ai-pair-b"><rect x="-6" y="-8" width="12" height="16" rx="2.4" fill="#fbf3e0" ${LO} stroke-width="1.8"/><rect x="-4.4" y="-6.4" width="8.8" height="2" rx="1" fill="#fff" opacity=".8"/><text x="0" y="4.4" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="11" fill="#c4302b">8</text></g><g class="ai-pair-a ai-pair-top"><rect x="-6" y="-8" width="12" height="16" rx="2.4" fill="#fbf3e0" ${LO} stroke-width="1.8"/><rect x="-4.4" y="-6.4" width="8.8" height="2" rx="1" fill="#fff" opacity=".8"/><text x="0" y="4.4" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="11" fill="#c4302b">8</text></g>`,
    // 12 Tilki: püsküllü yanaklı, ağır göz kapaklı, tek kaşı kalkık, yamuk sırıtan kurnaz tilki; bir kulağı seğirir
    `<g transform="translate(0 2.4) scale(.9)"><g class="ai-laugh"><g class="ai-ear"><path d="M4 -11 L13 -19.5 L14.6 -6 Z" fill="#f07a2a" ${LO}/><path d="M6.6 -10.6 L12.4 -16 L13.2 -8 Z" fill="#3a1d0c"/></g>` +
    `<path d="M-4 -11 L-13 -19.5 L-14.6 -6 Z" fill="#f07a2a" ${LO}/><path d="M-6.6 -10.6 L-12.4 -16 L-13.2 -8 Z" fill="#3a1d0c"/>` +
    `<path d="M-15 -6 C-15 -12 -9 -13.5 0 -13.5 C9 -13.5 15 -12 15 -6 C16.5 -1 16 3 13.5 5.5 L17 8 L10.5 9 C7.5 13 3.5 15.5 0 15.5 C-3.5 15.5 -7.5 13 -10.5 9 L-17 8 L-13.5 5.5 C-16 3 -16.5 -1 -15 -6 Z" fill="#f07a2a" ${LO}/>` +
    `<path d="M-13.4 5.4 L-16 8 L-10 8.6 C-7.4 12.6 -3.4 14.8 0 14.8 C3.4 14.8 7.4 12.6 10 8.6 L16 8 L13.4 5.4 C9.4 6.2 5.4 3.4 3.2 0 C1.6 -2.2 -1.6 -2.2 -3.2 0 C-5.4 3.4 -9.4 6.2 -13.4 5.4 Z" fill="#fff6ea" ${LO} stroke-width="1.6"/>` +
    `<path d="M-2.4 -12.6 L0 -8 L2.4 -12.6" fill="#d9601a" opacity=".7"/>` +
    `<path d="M-11.4 -3.6 Q-7.6 -6.4 -3.8 -3.6 Q-7.6 -1.8 -11.4 -3.6 Z M3.8 -3.6 Q7.6 -6.4 11.4 -3.6 Q7.6 -1.8 3.8 -3.6 Z" fill="#fffbe0" ${LO} stroke-width="1.4"/>` +
    `<g class="ai-sly"><circle cx="-6.4" cy="-3.4" r="1.5" fill="${KI}"/><circle cx="8.8" cy="-3.4" r="1.5" fill="${KI}"/></g>` +
    `<path d="M-11.8 -4.2 Q-7.6 -6.2 -3.4 -4.2" stroke="${KI}" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M3.4 -4.2 Q7.6 -6.2 11.8 -4.2" stroke="${KI}" stroke-width="1.7" fill="none" stroke-linecap="round"/>` +
    `<path d="M-11.6 -7.2 L-4.4 -6.4" stroke="${KI}" stroke-width="1.8" stroke-linecap="round"/><path class="ai-brow" d="M4.2 -7.6 Q8 -10.4 11.8 -8.6" stroke="${KI}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
    `<path d="M-2.6 3.8 H2.6 C2.6 6 1 7 0 7 C-1 7 -2.6 6 -2.6 3.8 Z" fill="${KI}"/><path d="M0 7 V8.6" stroke="${KI}" stroke-width="1.3"/>` +
    `<path class="ai-smirk" d="M-4.4 8.4 Q0 10 2 9 Q4.6 8 6.6 5.8" stroke="${KI}" stroke-width="1.9" fill="none" stroke-linecap="round"/></g></g>`,
  ];
  const MAT = [
    { hi: '#f4c98f', mid: '#b97a3f', lo: '#7a4519', ink: '#2c1405', rib: '#3f7a3a', num: '#7a4519' },   // ahşap
    { hi: '#ffb98a', mid: '#e0652a', lo: '#99340d', ink: '#2e0c02', rib: '#2a5c9a', num: '#c4402a' },   // bakır
    { hi: '#f2f8ff', mid: '#a9c3df', lo: '#5d7fa6', ink: '#0f1c2c', rib: '#8a2f9a', num: '#2f6fb8' },   // gümüş
    { hi: '#fff3b0', mid: '#ffc43a', lo: '#c77a06', ink: '#331c00', rib: '#c4302b', num: '#b06a00' },   // altın
  ];
  const SHIELD = [
    'M0 -31 C17 -31 30 -18 30 0 C30 18 17 31 0 31 C-17 31 -30 18 -30 0 C-30 -18 -17 -31 0 -31 Z',
    'M0 -34 L27 -23 L26 4 C24 22 13 33 0 39 C-13 33 -24 22 -26 4 L-27 -23 Z',
    'M-29 -27 C-10 -35 10 -35 29 -27 L28 2 C26 22 14 34 0 40 C-14 34 -26 22 -28 2 Z',
    'M-29 -27 C-10 -35 10 -35 29 -27 L28 2 C26 22 14 34 0 40 C-14 34 -26 22 -28 2 Z',
  ];
  function emblem(r, cls = '') {
    r = Math.max(0, Math.min(TOP, r));
    const lg = leagueOf(r), M = MAT[lg], step = r % 3, id = 'em' + (++uid), S = SHIELD[lg];
    const INK = `stroke="${M.ink}" stroke-width="3.2" stroke-linejoin="round"`;
    let g = `<defs><linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.hi}"/><stop offset=".55" stop-color="${M.mid}"/><stop offset="1" stop-color="${M.lo}"/></linearGradient>` +
      `<linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#eadcbc"/></linearGradient>` +
      `<radialGradient id="${id}g"><stop offset="0" stop-color="${M.hi}" stop-opacity=".9"/><stop offset="1" stop-color="${M.mid}" stop-opacity="0"/></radialGradient>` +
      `<clipPath id="${id}c"><path d="${S}"/></clipPath></defs>`;
    // lige özel efekt, lig yükseldikçe zenginleşir: ahşap sade · bakır kor kıvılcımları · gümüş yıldız parıltıları ·
    // altın dönen ışık huzmeleri + nabız gibi parıltı + kıvılcım ve parıltılar
    if (lg === 3) {
      let rays = ''; for (let i = 0; i < 12; i++) rays += `<path d="M0 0 L-4 -50 L4 -50 Z" transform="rotate(${i * 30})"/>`;
      g += `<g class="em-rays" fill="${M.hi}" opacity=".5">${rays}</g><circle r="46" fill="url(#${id}g)" class="em-glow"/>`;
    }
    // arkadaki süs: bakırda yan dikenler, gümüşte küçük kanat, altında büyük kanat
    const wing = (sx, big) => { const k = big ? 1.35 : 1;
      return `<path transform="scale(${sx} 1)" d="M24 -14 C${30 + 14 * k} ${-26 - 6 * k} ${42 + 10 * k} ${-14} ${38 + 8 * k} ${2} C${34 + 6 * k} ${6} ${38 + 4 * k} ${14} ${28 + 2 * k} ${18} C26 10 26 0 24 -14 Z" fill="url(#${id}m)" ${INK} stroke-width="2.6"/>` +
        `<path transform="scale(${sx} 1)" d="M28 -8 L${36 + 6 * k} ${-14} M28 2 L${38 + 5 * k} ${0} M28 10 L${34 + 3 * k} ${12}" stroke="${M.ink}" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>`; };
    if (lg === 1) [-1, 1].forEach(sx => { g += `<path transform="scale(${sx} 1)" d="M25 -20 L37 -16 L26 -10 Z M27 -4 L40 0 L27 4 Z M25 10 L36 16 L23 17 Z" fill="${M.lo}" ${INK} stroke-width="2.4"/>`; });
    if (lg === 2) g += wing(1, false) + wing(-1, false);
    if (lg === 3) g += `<g class="em-laurel">${wing(1, true) + wing(-1, true)}</g>`;
    // kalkan: gövde, içte kabartma çizgisi, üst yansıma, parlama süpürmesi
    g += `<path d="${S}" fill="url(#${id}m)" ${INK}/>`;
    g += `<path d="${S}" transform="scale(.84)" fill="none" stroke="${M.hi}" stroke-width="2" opacity=".55"/>`;
    g += `<g clip-path="url(#${id}c)"><path d="M-40 -40 H40 V-10 Q0 -2 -40 -12 Z" fill="#fff" opacity=".25"/></g>`;
    if (lg === 0) g += `<path d="M-22 -10 Q0 -16 22 -10 M-24 8 Q0 14 24 8" stroke="${M.ink}" stroke-width="1.2" fill="none" opacity=".3"/>`;   // ahşap damarı
    // ortada rütbenin ikonu, fildişi bir tabak üstünde (ikonun kendi renkleri kalkanın renginden ayrışsın)
    g += `<circle cy="-3" r="21" fill="${M.ink}" opacity=".3" transform="translate(0 2)"/><circle cy="-3" r="21" fill="url(#${id}t)" stroke="${M.ink}" stroke-width="2.6"/>` +
      `<g transform="translate(0 -3) scale(1.16)">${RANK_ICONS[r]}</g>`;
    // taç: altın ligde küçük, en üst rütbede büyük ve mücevherli
    if (lg === 3) {
      const big = r === TOP, k = big ? 1.25 : .85, y = -30;
      g += `<path transform="translate(0 ${y}) scale(${k})" d="M-16 6 L-16 -10 L-8 -2 L0 -16 L8 -2 L16 -10 L16 6 Z" fill="url(#${id}m)" ${INK} stroke-width="2.6"/>`;
      if (big) g += [-8, 0, 8].map(x => `<circle cx="${x * k}" cy="${y + 1}" r="2.6" fill="#e0304a" stroke="${M.ink}" stroke-width="1.2"/>`).join('');
    }
    const ember = (x, y, d, c) => `<circle class="em-ember" cx="${x}" cy="${y}" r="1.8" fill="${c}" style="animation-delay:${d}s"/>`;
    const twinkle = (x, y, d, k = 1) => `<path class="em-twinkle" transform="translate(${x} ${y}) scale(${k})" d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z" fill="#fff" style="animation-delay:${d}s"/>`;
    if (lg === 1) g += [[-20, 30, 0], [14, 34, .5], [-6, 36, 1], [22, 22, 1.4], [-26, 18, 1.8]].map(([x, y, d]) => ember(x, y, d, '#ffb347')).join('');
    if (lg === 2) g += [[-24, -26, 0], [26, -18, .7], [-30, 10, 1.3], [28, 16, 1.9]].map(([x, y, d]) => twinkle(x, y, d)).join('');
    if (lg === 3) g += [[-30, -30, 0, 1.2], [32, -24, .6, 1], [-34, 14, 1.1, .9], [34, 20, 1.6, 1.2]].map(([x, y, d, k]) => twinkle(x, y, d, k)).join('') +
      [[-16, 36, .2], [18, 38, .9], [0, 40, 1.5]].map(([x, y, d]) => ember(x, y, d, '#ffe27a')).join('');
    // kurdele: ligdeki basamak
    g += `<path d="M-30 26 L-24 26 L-24 40 L-34 40 L-30 33 Z M30 26 L24 26 L24 40 L34 40 L30 33 Z" fill="${M.rib}" ${INK} stroke-width="2.2" style="filter:brightness(.75)"/>` +
      `<path d="M-25 24 H25 V39 H-25 Z" fill="${M.rib}" ${INK} stroke-width="2.4"/>` +
      `<text x="0" y="36" text-anchor="middle" font-family="'Arial Black', 'Helvetica Neue', Arial, sans-serif" font-weight="900" font-size="12" fill="#fff" stroke="${M.ink}" stroke-width="2.4" paint-order="stroke" letter-spacing="1">${['I', 'II', 'III'][step]}</text>`;
    return `<svg class="emblem l${lg} ${cls}" viewBox="-52 -56 104 104" aria-hidden="true">${g}</svg>`;
  }
  // lig rozeti (yol üstündeki lig bölgelerinin başında): o ligin kalkanı, numara ve kurdele olmadan
  // Üst çubuk için küçük, sade rütbe rozeti: ligin renginde kalın kalkan + rütbe kademesi kadar beyaz şerit (1-3); altın ligde taç
  function miniBadge(r) {
    r = Math.max(0, Math.min(TOP, r));
    const lg = leagueOf(r), M = MAT[lg], step = r % 3, id = 'mb' + (++uid);
    const chev = [0, 1, 2].slice(0, step + 1).map(i => { const y = 3.5 - i * 6.4 + step * 3.2; return `<path d="M-8 ${y} L0 ${y - 5.4} L8 ${y}" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`; }).join('');
    return `<svg class="mini-badge" viewBox="-17 -22 34 40" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.hi}"/><stop offset=".55" stop-color="${M.mid}"/><stop offset="1" stop-color="${M.lo}"/></linearGradient></defs>` +
      `<path d="M0 -16 L14 -11 L13.4 2 C12.6 9 7 14 0 17 C-7 14 -12.6 9 -13.4 2 L-14 -11 Z" fill="url(#${id})" stroke="${M.ink}" stroke-width="2.6" stroke-linejoin="round"/>` +
      `<path d="M0 -12.6 L10.6 -8.8 L10.2 1 C9.6 6.4 5.4 10.4 0 12.8" fill="none" stroke="#fff" stroke-width="1.4" opacity=".45"/>` +
      `<g stroke="${M.ink}" stroke-width="7.4" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".55">${chev.replace(/stroke="#fff" stroke-width="3.6" /g, '')}</g>${chev}` +
      (lg === 3 ? `<path d="M-7 -15 L-7 -21 L-3.5 -18 L0 -22.5 L3.5 -18 L7 -21 L7 -15 Z" fill="#ffd24d" stroke="${M.ink}" stroke-width="1.6" stroke-linejoin="round"/>` : '') + `</svg>`;
  }
  function leagueBadge(lg) {
    const M = MAT[lg], id = 'lb' + (++uid), S = SHIELD[lg];
    return `<svg class="league-badge" viewBox="-36 -40 72 82" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.hi}"/><stop offset=".55" stop-color="${M.mid}"/><stop offset="1" stop-color="${M.lo}"/></linearGradient></defs>` +
      `<path d="${S}" fill="url(#${id})" stroke="${M.ink}" stroke-width="3.4" stroke-linejoin="round"/><path d="${S}" transform="scale(.8)" fill="none" stroke="${M.hi}" stroke-width="2" opacity=".6"/>` +
      `<text x="0" y="9" text-anchor="middle" font-family="'Arial Black', Arial, sans-serif" font-weight="900" font-size="${lg === 3 ? 19 : 22}" fill="#fff" stroke="${M.ink}" stroke-width="3" paint-order="stroke">${['I', 'II', 'III', 'IV'][lg]}</text></svg>`;
  }

  // ---- rütbe atlama kutlaması: tam ekran, ışınlar, kırılan eski simge, yaylanan yeni simge, taş konfetisi ----
  function celebrate(oldR, newR) {
    return new Promise(res => {
      const el = document.createElement('div'), newLeague = leagueOf(newR) > leagueOf(oldR);   // lig değişti: büyük kutlama
      el.className = 'rankup' + (newLeague ? ' league lgu' + leagueOf(newR) : '');
      el.innerHTML = `<div class="ru-rays"></div><div class="ru-flash"></div>` +
        `<div class="ru-stage"><div class="ru-old">${emblem(oldR)}</div><div class="ru-new">${emblem(newR, 'big')}</div></div>` +
        (newLeague ? `<div class="ru-waves"><i></i><i></i><i></i></div><div class="ru-lbadge">${leagueBadge(leagueOf(newR))}</div>` : '') +
        `<div class="ru-text"><div class="ru-kicker">${t(newLeague ? 'league_up' : 'rank_up')}</div>` +
        (newLeague ? `<div class="ru-flag">${leagueName(newR)}</div>` : '') + `<div class="ru-name">${rankName(newR)}</div>` +
        `<button class="btn primary ru-btn">${t('continue')}</button></div><div class="ru-confetti"></div>`;
      document.body.appendChild(el);
      const conf = el.querySelector('.ru-confetti'), cols = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];
      for (let i = 0; i < (newLeague ? 40 : 0); i++) {                       // yeni lig: altın paralar ve yıldızlar
        const d = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 200 + Math.random() * 320;
        d.className = Math.random() < 0.6 ? 'coin' : 'star'; d.textContent = d.className === 'star' ? '★' : '';
        d.style.cssText = `--dx:${(Math.cos(a) * v).toFixed(0)}px;--dy:${(Math.sin(a) * v - 160).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(1.6 + Math.random() * 1.2).toFixed(2)}s;--w:${(Math.random() * 0.25).toFixed(2)}s`;
        conf.appendChild(d);
      }
      for (let i = 0; i < (newLeague ? 70 : 46); i++) {                      // minik okey taşları
        const d = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 260;
        d.textContent = 1 + Math.floor(Math.random() * 13);
        d.style.cssText = `--dx:${(Math.cos(a) * v).toFixed(0)}px;--dy:${(Math.sin(a) * v - 120).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(1.4 + Math.random() * 1.2).toFixed(2)}s;--w:${(Math.random() * 0.5).toFixed(2)}s;color:${cols[i % 4]}`;
        conf.appendChild(d);
      }
      requestAnimationFrame(() => el.classList.add('go'));
      if (typeof Sound !== 'undefined') {
        if (newLeague && Sound.playLeagueUp) setTimeout(() => Sound.playLeagueUp(), 350);
        else if (Sound.playFanfare) setTimeout(() => Sound.playFanfare(), 650);
      }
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

  // ---- rütbe yolu: çizgi şeklinde. Kalın bir ray üzerinde 12 durak; ray senin LP'ne kadar dolar, dolu kısmın ucunda
  // "Sen" işaretçisi. Ulaşılan rütbeler ve bir sonraki açık; ötesi kilitli silüet (sürpriz kalsın). Sağa-sola kaydırılır.
  async function ladder() {
    const st = await load(), cur = rankOf(st.lp), reached = Math.max(cur, st.peak || 0), last = Math.min(TOP, reached + 1);
    const el = document.createElement('div');
    el.className = 'overlay modal ladder-wrap';
    // ligler yayvan: duraklar arası mesafe + ligler arasında ek boşluk
    const GAP = 235, LGAP = 110, PAD = 150, xOf = i => PAD + GAP * i + LGAP * leagueOf(i), W = xOf(TOP) + PAD;
    const fillX = cur >= TOP ? xOf(TOP) : xOf(cur) + (xOf(cur + 1) - xOf(cur)) * progress(st.lp);   // ray senin LP'ne kadar dolar
    let nodes = '';
    for (let i = 0; i <= TOP; i++) {
      const state = i === cur ? 'cur' : i <= reached ? 'done' : i === last ? 'next' : 'lock';
      const x = xOf(i), open = state !== 'lock';
      nodes += `<li class="rn ${state} lg${leagueOf(i)}" style="left:${x}px">` +
        `<span class="rn-em">${open ? emblem(i) : '<i class="rn-q">?</i>'}</span><i class="rn-dot"></i>` +
        `<b>${open ? rankName(i) : '???'}</b><span class="rn-lp">${RANKS[i]} LP</span></li>`;
    }
    // ligler net ayrılır: her lig kendi renginde bir bölge; başında lig rozeti ve adı, aralarında ayraç
    const zones = [0, 1, 2, 3].map(lg => { const i = lg * 3, open = i <= last, x = xOf(i) - GAP / 2 + 10;
      return `<div class="rz lg${lg}${open ? '' : ' lock'}" style="left:${x}px;width:${xOf(i + 2) - xOf(i) + GAP - 20}px">` +
        `<span class="rz-head">${open ? leagueBadge(lg) : '<i class="rz-q">?</i>'}<b class="rz-flag">${open ? leagueName(i) : '???'}</b></span></div>`; }).join('');
    const cards = `<div class="road" style="width:${W}px">${zones}<div class="rail" style="left:${PAD}px;width:${xOf(TOP) - PAD}px"><i class="rail-fill" style="width:${fillX - PAD}px"></i></div>` +
      `<ul class="rn-list">${nodes}</ul><span class="you" style="left:${fillX}px"><i class="you-pin"></i><span class="you-tag"><b><svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor"><circle cx="8" cy="5" r="3.2"/><path d="M2 15c0-3.6 2.7-5.6 6-5.6s6 2 6 5.6Z"/></svg>${t('you')}</b><span>${st.lp} LP</span></span></span></div>`;
    el.innerHTML = `<div class="card ladder"><button class="btn ghost icon x" aria-label="${t('close')}">✕</button>` +
      `<div class="lad-head"><span class="lad-lp">${st.lp} <small>LP</small></span><div class="card-title">${t('ladder_title')}</div></div>` +
      `<div class="lad-row"><button class="lad-nav prev" aria-label="‹">‹</button><div class="lad-track">${cards}</div><button class="lad-nav next" aria-label="›">›</button></div></div>`;
    document.body.appendChild(el);
    const tr = el.querySelector('.lad-track'), prev = el.querySelector('.lad-nav.prev'), next = el.querySelector('.lad-nav.next');   // '.next' yoldaki sonraki rütbe durağını da buluyordu
    const stepW = () => GAP * 2;                                            // oklar iki durak kaydırır
    const nav = () => { prev.disabled = tr.scrollLeft < 4; next.disabled = tr.scrollLeft > tr.scrollWidth - tr.clientWidth - 4; };
    const go = d => tr.scrollBy({ left: d * stepW(), behavior: 'smooth' });
    tr.scrollLeft = fillX - tr.clientWidth / 2;                            // açılışta senin yerin ortada
    // kaydırdıkça arka plan ortadaki rütbenin ligine göre yumuşakça değişir
    const card = el.querySelector('.ladder');
    const mood = () => { const c = tr.scrollLeft + tr.clientWidth / 2; let best = 0; for (let i = 0; i <= TOP; i++) if (Math.abs(xOf(i) - c) < Math.abs(xOf(best) - c)) best = i; card.dataset.lg = leagueOf(best); };
    nav(); mood(); tr.addEventListener('scroll', () => { nav(); mood(); }, { passive: true });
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
  return { LENS, LEN_KEYS, PLACE_LP, RANKS, handPoints, lpFor, placeOf, rankOf, addLP, rankName, leagueOf, leagueName, nextGoal, progress, load, save, emblem, leagueBadge, miniBadge, celebrate, demote, ladder, gainF, lossF, factorsText };
})();
if (typeof module !== 'undefined') module.exports = League;
