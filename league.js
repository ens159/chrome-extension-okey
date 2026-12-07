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
    // 3 Çırak: çekiç sapından kalkar, tahtadaki çivinin başına iner; vuruşta kıvılcım, çivi her vuruşta biraz gömülür
    `<rect x="-17" y="9" width="34" height="7" rx="1.5" fill="#c88a4a" ${LO}/><path d="M-14 12.5 H14" stroke="#a86d3c" stroke-width="1.2"/>` +
    `<g><rect x="-9.4" y="-1" width="2.8" height="11" fill="#9aa4b0" ${LO} stroke-width="1.3"/><rect x="-11.5" y="-2.6" width="7" height="2.6" rx="1" fill="#c9ced6" ${LO} stroke-width="1.3"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 0;0 1.6;0 3.2;0 4.8;0 0" keyTimes="0;.0875;.3375;.5875;.8375" dur="3.2s" calcMode="discrete" repeatCount="indefinite"/></g>` +
    `<g transform="translate(15 -5.6)"><g><rect x="-21" y="-2.4" width="21" height="4.8" rx="2" fill="#c88a4a" ${LO}/><path d="M-18 -0.6 H-3" stroke="#e8b47a" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M-26 -3.6 C-28 -8 -25.6 -12.6 -19.6 -13.6 L-19 -10.6 C-22.6 -9.8 -23.8 -7 -22.4 -3.6 Z" fill="#5b6573" ${LO} stroke-width="1.6"/>` +
    `<rect x="-26" y="-4.6" width="6.4" height="3.4" rx="1" fill="#7c8794" ${LO} stroke-width="1.4"/><rect x="-27.6" y="-2" width="9.6" height="5.4" rx="1.4" fill="#9aa4b0" ${LO} stroke-width="1.6"/><rect x="-26.4" y="-1.2" width="2" height="3.6" rx=".8" fill="#e3e9f0"/>` +
    `<animateTransform attributeName="transform" type="rotate" values="38;0;38" keyTimes="0;.35;1" keySplines=".6 0 1 1;.2 0 .4 1" calcMode="spline" dur=".8s" repeatCount="indefinite"/></g></g>` +
    `<path d="M-14 -3 l-4 -3 M-2 -3 l4 -3 M-8 -6 v-5" stroke="#ffb51a" stroke-width="2.2" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;.34;.4;.62;1" dur=".8s" repeatCount="indefinite"/></path>`,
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
    // 6 Kahveci: rütbe atlama sahnesindeki dökmenin küçük hali — cezve fincanın üstünde eğilir, kahve ağzından dikey akar,
    // fincan dolar ve köpürür, cezve doğrulur; döngü
    `<g transform="translate(-1 15.5) scale(.31)">` +
    `<ellipse cy="-4" rx="30" ry="7" fill="#efe6d2" ${LO} stroke-width="5"/>` +
    `<path d="M16 -30 C28 -30 28 -16 14 -16" fill="none" stroke="#1e1208" stroke-width="9" stroke-linecap="round"/><path d="M16 -30 C28 -30 28 -16 14 -16" fill="none" stroke="#fbf6ec" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M-18 -38 H18 C18 -18 11 -9 0 -9 C-11 -9 -18 -18 -18 -38 Z" fill="#fbf6ec" ${LO} stroke-width="5"/><path d="M-17 -27 H17" stroke="#e2463c" stroke-width="4"/>` +
    `<ellipse cy="-36" rx="15" ry="3.6" fill="#4a2410" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.32;.55;.94;1" dur="2.8s" repeatCount="indefinite"/></ellipse>` +
    `<ellipse cx="-2" cy="-36.4" rx="9.6" ry="2.2" fill="#d9a774" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.6;.68;.94;1" dur="2.8s" repeatCount="indefinite"/></ellipse>` +
    `<g transform="translate(5.2 0)"><path d="M-5.2 -55.1 V-37" stroke="#5a2e12" stroke-width="6" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.28;.32;.58;.62;1" dur="2.8s" repeatCount="indefinite"/></path>` +
    `<g><g transform="rotate(-38 40 -98)"><path d="M-14 -88 H14 L18 -60 C18 -54 12 -52 0 -52 C-12 -52 -18 -54 -18 -60 Z" fill="#e09a48" ${LO} stroke-width="5"/><path d="M-14 -88 L-22 -92 L-16 -82" fill="#e09a48" ${LO} stroke-width="4"/><path d="M8 -82 V-62" stroke="#ffd9a6" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M14 -80 L40 -98" stroke="#1e1208" stroke-width="11" stroke-linecap="round"/><path d="M14 -80 L40 -98" stroke="#4a3022" stroke-width="6" stroke-linecap="round"/></g>` +
    `<animateTransform attributeName="transform" type="rotate" values="38 40 -98;38 40 -98;0 40 -98;0 40 -98;38 40 -98;38 40 -98" keyTimes="0;.12;.28;.62;.78;1" dur="2.8s" repeatCount="indefinite"/></g></g></g>`,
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
  // ---- rütbe atlama sahneleri: her rütbenin adına göre zeminde oynayan küçük bir canlı sahne (viewBox 600×130, zemin y=112) ----
  const SK = 'stroke="rgba(20,10,40,.22)" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"';   // Kurzgesagt düz stil: siyah kontur yok, yalnızca çok hafif kenar
  // Sahne karakteri — Kurzgesagt tarzı: kontur yok, düz doygun renkler, bir yanda yumuşak gölge, öbür yanda ışık; yuvarlak formlar,
  // iri kafa, nokta gözler. Sağa dönük, yerden ~86 birim.
  // opt: armsUp, arm (özel kol), vest, bow, apron, hair, skin, pants, mouth ('o' | 'smile'), mustache, cls, extra
  const person = (shirt, opt = {}) => {
    const sk = opt.skin || '#f3c7a1', pants = opt.pants || '#34405e', hair = opt.hair || '#3b2a20', shade = 'rgba(20,10,40,.18)', lite = 'rgba(255,255,255,.22)';
    const leg = (cls, dx) => `<g class="rs-leg ${cls}"><path d="M${dx} -30 L${dx} -7" stroke="${pants}" stroke-width="8" stroke-linecap="round"/><ellipse cx="${dx + 3}" cy="-3" rx="6" ry="3.4" fill="#262a38"/></g>`;
    const arm = (cls, col) => `<g class="rs-arm ${cls}"><path d="M0 -54 L3 -36" stroke="${col}" stroke-width="7" stroke-linecap="round"/><path d="M0 -54 L3 -36" stroke="${shade}" stroke-width="7" stroke-linecap="round" opacity="${cls === 'b' ? 1 : 0}"/><circle cx="3.4" cy="-33" r="3.8" fill="${sk}"/></g>`;
    const torso = `<rect x="-12" y="-60" width="24" height="33" rx="11" fill="${shirt}"/><path d="M-12 -46 a11 11 0 0 1 4 -12 V-27 H-1 a11 11 0 0 1 -11 -11 Z" fill="${shade}"/><path d="M6 -58 a11 11 0 0 1 5 6 V-40" stroke="${lite}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
      (opt.vest ? `<path d="M-12 -50 a11 11 0 0 1 9 -9.6 L-1 -42 L-2 -27 H-1 a11 11 0 0 1 -11 -11 Z M12 -50 a11 11 0 0 0 -9 -9.6 L1 -42 L2 -27 a11 11 0 0 0 10 -11 Z" fill="${opt.vest}"/>` : '') +
      (opt.apron ? `<path d="M-9 -47 H9 L10 -26 Q0 -23 -10 -26 Z" fill="${opt.apron}"/><rect x="-4" y="-41" width="8" height="6" rx="1.5" fill="rgba(0,0,0,.18)"/>` : '') +
      (opt.bow ? `<path d="M-4.4 -59 L0 -56.6 L-4.4 -54.2 Z M4.4 -59 L0 -56.6 L4.4 -54.2 Z" fill="#e2463c"/>` : '');
    const head = `<circle cx="1" cy="-73" r="13" fill="${sk}"/><path d="M-12 -73 a13 13 0 0 0 13 13 a16 16 0 0 1 -6 -13 a16 16 0 0 1 6 -13 a13 13 0 0 0 -13 13 Z" fill="${shade}"/>` +
      `<path d="M-12.4 -75 C-12 -89 10 -92 14 -79 C9 -82 3 -82 -1 -79 C-5 -80 -9 -78 -10.6 -73 Z" fill="${hair}"/>` +
      `<circle cx="8" cy="-74" r="1.9" fill="#1d1d2b"/><circle cx="8.6" cy="-74.7" r=".7" fill="#fff"/>` +
      (opt.mustache !== false ? `<path d="M5.4 -66.6 Q9 -69 13 -66.4 Q9 -65 5.4 -66.6 Z" fill="${hair}"/>` : '') +
      (opt.mouth === 'o' ? `<ellipse cx="10" cy="-63.4" rx="2" ry="2.4" fill="#5a1e24"/>` : opt.mouth === 'smile' ? `<path d="M6.6 -63.6 Q9.6 -61.2 12.2 -63.8" stroke="#5a1e24" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : '') +
      `<circle cx="4.6" cy="-68.4" r="2.2" fill="#ff8f8f" opacity=".35"/>`;
    const arms = opt.armsUp
      ? `<g class="rs-wave"><path d="M-8 -54 L-16 -74 M8 -54 L16 -74" stroke="${shirt}" stroke-width="7" stroke-linecap="round"/><circle cx="-16.6" cy="-77" r="3.8" fill="${sk}"/><circle cx="16.6" cy="-77" r="3.8" fill="${sk}"/></g>`
      : null;
    return `<g class="rs-person${opt.cls ? ' ' + opt.cls : ''}">${leg('b', 2)}${arms ? '' : arm('b', shirt)}${leg('a', -2)}${torso}${head}${arms || opt.arm || arm('a', shirt)}${opt.extra || ''}</g>`;
  };
  // konuşma balonu (büyük): (x, y) kuyruk ucu; cls: rs-bubble animasyonu
  const bubble = (x, y, text, cls = '', side = 'c') => {
    const w = Math.max(70, text.length * 10.2 + 34), h = 40, x0 = side === 'r' ? -14 : -w / 2, x1 = x0 + w, r = 12;
    return `<g transform="translate(${x} ${y})"><g class="rs-bubble ${cls}"><path d="M-6 0 L2 -12 H${x1 - r} a${r} ${r} 0 0 0 ${r} -${r} V${-h + 2} a${r} ${r} 0 0 0 -${r} -${r} H${x0 + r} a${r} ${r} 0 0 0 -${r} ${r} V-24 a${r} ${r} 0 0 0 ${r} ${r} H-16 Z" fill="#fffdf6"/>` +
      `<text x="${(x0 + x1) / 2}" y="-25" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="16" fill="#23263a">${text}</text></g></g>`;
  };
  const tileS = (x, y, n, c) => `<g transform="translate(${x} ${y})"><rect x="-11" y="-15" width="22" height="30" rx="4" fill="#fbf3e0"/><rect x="-11" y="11" width="22" height="4" rx="2" fill="rgba(20,10,40,.15)"/><text y="6" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="15" fill="${c}">${n}</text></g>`;
  const ground = `<path d="M0 112 H600" stroke="rgba(255,255,255,.18)" stroke-width="2" stroke-dasharray="10 8"/>`;
  // Sahneler bir kez oynar (başlangıç T0 = 1.4 sn, kutlama ekranı yerleştikten sonra), sonunda son pozda kalır.
  // SCENE_LEN: her sahnenin süresi; "Devam" ancak sahne bitince belirir.
  const T0 = 1.4, B = `begin="${T0}s" fill="freeze"`;
  // sahnenin yeri: 'b' alt (yürüyen/koşan sahneler), 'l' / 'r' amblemin solu / sağı (yerinde oynayan sahneler)
  const SCENE_POS = ['b', 'l', 'r', 'b', 'l', 'b', 'r', 'l', 'r', 'b', 'b', 'b'];
  const SCENE_LEN = [0, 2.6, 2.8, 2.8, 2.6, 4.2, 2.7, 2.4, 2.8, 3.0, 3.0, 3.0];
  const SCENES = [
    // 0 Acemi (kutlanmaz)
    () => '',
    // 1 Yancı: oyuncu masada; yancı arkasından eğilir, ıstakadaki 7'yi parmağıyla gösterip "Şunu at!" der; oyuncu bıkkınlıkla kafasını sallar
    () => ground + `<g transform="translate(300 112)">` +
      `<rect x="-60" y="-34" width="34" height="6" rx="2" fill="#8a5428"/><path d="M-56 -28 V0 M-30 -28 V0 M-58 -34 V-70" stroke="#6b3f1e" stroke-width="5" stroke-linecap="round"/>` +
      `<g class="s1-player"><rect x="-55" y="-64" width="25" height="32" rx="11" fill="#4f86d6"/><rect x="-55" y="-64" width="9" height="32" rx="4.5" fill="rgba(20,10,40,.18)"/>` +
      `<circle cx="-42" cy="-76" r="12" fill="#f3c7a1"/><path d="M-54 -78 C-53 -92 -31 -92 -30 -78 C-34 -83 -49 -83 -54 -78 Z" fill="#2b2230"/></g>` +
      `<rect x="-24" y="-38" width="120" height="8" rx="3" fill="#b0743e"/><path d="M-16 -30 V0 M88 -30 V0" stroke="#8a5428" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="-14" y="-50" width="104" height="12" rx="3" fill="#cf9455"/><rect x="-14" y="-41" width="104" height="3" fill="rgba(20,10,40,.15)"/>` +
      [0, 24, 48, 72].map((x, i) => `<g class="${i === 0 ? 's1-target' : ''}">${tileS(x + 2, -60, [7, 3, 11, 9][i], ['#d9433a', '#2f6fb8', '#23263a', '#e0a520'][i])}</g>`).join('') +
      `<g transform="translate(-86 0)"><g class="s1-lean">${person('#7aa05a', { hair: '#8a8a8a', mouth: 'o', arm:
        `<g class="s1-point"><path d="M2 -55 L58 -70" stroke="#7aa05a" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="-70.6" r="3.8" fill="#f3c7a1"/><path d="M62 -71.4 L69 -73.4" stroke="#f3c7a1" stroke-width="2.8" stroke-linecap="round"/></g>` })}</g></g>` +
      bubble(-100, -98, t('rs_kibitz'), 's-pop') + `</g>`,
    // 2 Çırak: çekiç kendi kendine dört kez vurur; çekicin düz yüzü çivinin başına iner, kıvılcım çakar, çivi her vuruşta gömülür
    () => ground + `<g transform="translate(300 112)"><rect x="-90" y="-26" width="180" height="26" rx="3" fill="#cf9455"/><rect x="-90" y="-8" width="180" height="8" rx="3" fill="rgba(20,10,40,.15)"/>` +
      `<g><rect x="-2.5" y="-58" width="5" height="34" fill="#a9b3bf"/><rect x="-9" y="-62" width="18" height="5" rx="2" fill="#d6dde6"/>` +
      `<animateTransform attributeName="transform" type="translate" values="0 0;0 5;0 10;0 15;0 20" keyTimes="0;.0875;.3375;.5875;.8375" calcMode="discrete" dur="2.8s" ${B}/></g>` +
      `<g transform="translate(70 -76)"><g><rect x="-66" y="-5" width="70" height="10" rx="4" fill="#cf9455"/><path d="M-58 -1 H-8" stroke="#f0c08a" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M-80 -4 C-84 -14 -78 -26 -64 -30 L-62 -23 C-71 -20 -74 -12 -71 -4 Z" fill="#5b6573"/><rect x="-81" y="-6" width="14" height="8" rx="2" fill="#7c8794"/><rect x="-84" y="1" width="20" height="13" rx="3" fill="#a9b3bf"/><rect x="-81" y="3" width="4" height="9" rx="1.5" fill="#e3e9f0"/>` +
      `<animateTransform attributeName="transform" type="rotate" values="42;0;42" keyTimes="0;.35;1" keySplines=".6 0 1 1;.2 0 .4 1" calcMode="spline" dur=".7s" repeatCount="4" ${B}/></g></g>` +
      `<path d="M-16 -64 l-12 -8 M16 -64 l12 -8 M0 -70 v-14 M-20 -56 h-12 M20 -56 h12" stroke="#ffcf3d" stroke-width="3" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;.34;.4;.62;1" dur=".7s" repeatCount="4" ${B}/></path></g>`,
    // 3 Çaycı: askılı tepsiyle yürüyerek gelir, ortada durur, tepsiyi havaya kaldırıp "Herkese benden çay!" der
    () => {
      const glass = x => `<path d="M${x - 4} -30 H${x + 4} C${x + 4} -26 ${x + 1.6} -25 ${x + 1.6} -22.5 C${x + 1.6} -20.5 ${x + 4} -19.5 ${x + 4} -17 H${x - 4} C${x - 4} -19.5 ${x - 1.6} -20.5 ${x - 1.6} -22.5 C${x - 1.6} -25 ${x - 4} -26 ${x - 4} -30 Z" fill="#d4561f"/>` +
        `<path d="M${x - 4} -30 H${x + 4}" stroke="#ffd34d" stroke-width="1.4"/><ellipse cx="${x}" cy="-16.4" rx="6" ry="1.6" fill="#e2463c"/><path class="s-steam" d="M${x} -34 c-3 -3 2 -6 -1 -9" stroke="#e6eef5" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      const RAISE = `values="0 3 -54;0 3 -54;-98 3 -54;-94 3 -54" keyTimes="0;.62;.8;1" dur="2.8s" ${B}`;
      const LEVEL = `values="0 18 -44;0 18 -44;98 18 -44;94 18 -44" keyTimes="0;.62;.8;1" dur="2.8s" ${B}`;
      const tray = `<g><path d="M3 -54 L16 -46" stroke="#fbf3e0" stroke-width="7" stroke-linecap="round"/><circle cx="18" cy="-45" r="3.8" fill="#f3c7a1"/>` +
        `<g><circle cx="18" cy="-49" r="4.4" fill="none" stroke="#a9b3bf" stroke-width="2.2"/><path d="M18 -45 L0 -16 M18 -45 L36 -16 M18 -45 V-16" stroke="#a9b3bf" stroke-width="1.8" fill="none"/>` +
        `<path d="M-4 -14 H40" stroke="#d4a23a" stroke-width="5" stroke-linecap="round"/>${[4, 18, 32].map(glass).join('')}` +
        `<animateTransform attributeName="transform" type="rotate" ${LEVEL}/></g><animateTransform attributeName="transform" type="rotate" ${RAISE}/></g>`;
      return ground + `<g class="s3-walk"><g transform="translate(0 112)">${person('#fbf3e0', { hair: '#2b2230', vest: '#2b2230', bow: true, mouth: 'smile', pants: '#2b2230', arm: tray, cls: 'walking' })}` +
        bubble(26, -96, t('rs_tea'), 's-say', 'r') + `</g></g>`;
    },
    // 4 Ocakçı: ocak tutuşur, alev harlanır, çaydanlığın kapağı zıplar, buhar ve kıvılcımlar; sonra kaynayarak durur
    () => ground + `<g transform="translate(300 112)"><rect x="-60" y="-46" width="120" height="46" rx="6" fill="#3d4450"/><rect x="-60" y="-12" width="120" height="12" rx="6" fill="rgba(0,0,0,.2)"/><rect x="-30" y="-34" width="60" height="22" rx="4" fill="#1d1f27"/>` +
      `<g class="s4-fire"><path d="M-22 -14 C-20 -30 -10 -28 -8 -40 C0 -30 6 -36 6 -46 C16 -34 22 -28 22 -14 Z" fill="#f2621b"/><path d="M-12 -14 C-10 -22 -4 -22 -2 -30 C4 -24 10 -22 12 -14 Z" fill="#ffd23f"/></g>` +
      `<path d="M-34 -46 C-34 -76 34 -76 34 -46 Z" fill="#e2463c"/><path d="M-34 -46 C-34 -60 -26 -70 -14 -73 C-24 -66 -26 -56 -24 -46 Z" fill="rgba(20,10,40,.18)"/><path d="M34 -58 C50 -60 54 -70 58 -78" stroke="#e2463c" stroke-width="7" fill="none" stroke-linecap="round"/>` +
      `<g class="s4-lid"><path d="M-14 -72 H14 L10 -80 H-10 Z" fill="#b8342c"/><circle cy="-84" r="4" fill="#d4a23a"/></g>` +
      `<path class="s4-steam" d="M60 -84 c-6 -6 4 -12 -2 -18 c-6 -6 4 -12 -2 -18" stroke="#e6eef5" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      [-30, 0, 30].map((x, i) => `<circle class="s4-ember" style="animation-delay:calc(var(--t0) + ${0.5 + i * 0.3}s)" cx="${x}" cy="-50" r="3" fill="#ffb51a"/>`).join('') + `</g>`,
    // 5 Kahveci: cezve üç fincanın üstüne sırayla gelir, eğilir; kahve ağzından dikey akar, fincan dolar ve köpürür (bir kez)
    () => ground + `<g transform="translate(300 112)"><g transform="translate(-80 0)"><ellipse cy="-4" rx="26" ry="6" fill="#efe6d2"/><path d="M16 -30 C26 -30 26 -18 14 -18" fill="none" stroke="#fbf6ec" stroke-width="3.4"/><path d="M-16 -36 H16 C16 -18 10 -10 0 -10 C-10 -10 -16 -18 -16 -36 Z" fill="#fbf6ec"/><path d="M-16 -36 H-8 C-8 -20 -4 -12 0 -10 C-10 -10 -16 -18 -16 -36 Z" fill="rgba(20,10,40,.1)"/><path d="M-15 -26 H15" stroke="#e2463c" stroke-width="3"/><ellipse cy="-34" rx="14" ry="3.4" fill="#4a2410" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.1310;0.2381;1" dur="4.2s" ${B}/></ellipse><ellipse cx="-2" cy="-34.4" rx="9" ry="2" fill="#d9a774" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.2381;0.2738;1" dur="4.2s" ${B}/></ellipse></g><g transform="translate(0 0)"><ellipse cy="-4" rx="26" ry="6" fill="#efe6d2"/><path d="M16 -30 C26 -30 26 -18 14 -18" fill="none" stroke="#fbf6ec" stroke-width="3.4"/><path d="M-16 -36 H16 C16 -18 10 -10 0 -10 C-10 -10 -16 -18 -16 -36 Z" fill="#fbf6ec"/><path d="M-16 -36 H-8 C-8 -20 -4 -12 0 -10 C-10 -10 -16 -18 -16 -36 Z" fill="rgba(20,10,40,.1)"/><path d="M-15 -26 H15" stroke="#e2463c" stroke-width="3"/><ellipse cy="-34" rx="14" ry="3.4" fill="#4a2410" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.4643;0.5714;1" dur="4.2s" ${B}/></ellipse><ellipse cx="-2" cy="-34.4" rx="9" ry="2" fill="#d9a774" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.5714;0.6071;1" dur="4.2s" ${B}/></ellipse></g><g transform="translate(80 0)"><ellipse cy="-4" rx="26" ry="6" fill="#efe6d2"/><path d="M16 -30 C26 -30 26 -18 14 -18" fill="none" stroke="#fbf6ec" stroke-width="3.4"/><path d="M-16 -36 H16 C16 -18 10 -10 0 -10 C-10 -10 -16 -18 -16 -36 Z" fill="#fbf6ec"/><path d="M-16 -36 H-8 C-8 -20 -4 -12 0 -10 C-10 -10 -16 -18 -16 -36 Z" fill="rgba(20,10,40,.1)"/><path d="M-15 -26 H15" stroke="#e2463c" stroke-width="3"/><ellipse cy="-34" rx="14" ry="3.4" fill="#4a2410" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.7976;0.9048;1" dur="4.2s" ${B}/></ellipse><ellipse cx="-2" cy="-34.4" rx="9" ry="2" fill="#d9a774" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;0.9048;0.9405;1" dur="4.2s" ${B}/></ellipse></g><g><path d="M-5.2 -55.1 V-36" stroke="#5a2e12" stroke-width="4.4" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0;1;1;0;0;1;1;0;0" keyTimes="0.0000;0.1071;0.1310;0.2381;0.2619;0.4405;0.4643;0.5714;0.5952;0.7738;0.7976;0.9048;0.9286;1.0000" dur="4.2s" ${B}/></path><g><g transform="rotate(-38 40 -98)"><path d="M-14 -88 H14 L18 -60 C18 -54 12 -52 0 -52 C-12 -52 -18 -54 -18 -60 Z" fill="#e09a48"/><path d="M-14 -88 H-4 L-6 -52 C-12 -52 -18 -54 -18 -60 Z" fill="rgba(20,10,40,.15)"/><path d="M-14 -88 L-22 -92 L-16 -82" fill="#e09a48"/><path d="M8 -82 V-62" stroke="#ffd9a6" stroke-width="3" stroke-linecap="round"/><path d="M14 -80 L40 -98" stroke="#4a3022" stroke-width="5" stroke-linecap="round"/></g><animateTransform attributeName="transform" type="rotate" values="38 40 -98;38 40 -98;0 40 -98;0 40 -98;38 40 -98;38 40 -98;38 40 -98;0 40 -98;0 40 -98;38 40 -98;38 40 -98;38 40 -98;0 40 -98;0 40 -98;38 40 -98;38 40 -98" keyTimes="0.0000;0.0595;0.1071;0.2500;0.2976;0.3333;0.3929;0.4405;0.5833;0.6310;0.6667;0.7262;0.7738;0.9167;0.9643;1.0000" dur="4.2s" ${B}/></g><animateTransform attributeName="transform" type="translate" values="-134.8 0;-74.8 0;-74.8 0;-74.8 0;-74.8 0;-74.8 0;5.2 0;5.2 0;5.2 0;5.2 0;5.2 0;85.2 0;85.2 0;85.2 0;85.2 0;85.2 0" keyTimes="0.0000;0.0595;0.1071;0.2500;0.2976;0.3333;0.3929;0.4405;0.5833;0.6310;0.6667;0.7262;0.7738;0.9167;0.9643;1.0000" dur="4.2s" ${B}/></g></g>`,
    // 6 Kalfa: üç kez anahtara asılır; her asılışta öne eğilir, somun döner ve "tık" diye parlar; işi bitince doğrulup gülümser
    () => {
      const gear = (r, n) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = a + Math.PI / n; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)} L${(Math.cos(a) * (r + 7)).toFixed(1)} ${(Math.sin(a) * (r + 7)).toFixed(1)} L${(Math.cos(b) * (r + 7)).toFixed(1)} ${(Math.sin(b) * (r + 7)).toFixed(1)} L${(Math.cos(b) * r).toFixed(1)} ${(Math.sin(b) * r).toFixed(1)} `; } return d + 'Z'; };
      return ground + `<g transform="translate(200 46)"><g class="s6-gear"><path d="${gear(22, 9)}" fill="#7c8794"/><circle r="7" fill="#4a525c"/></g></g>` +
        `<g transform="translate(234 26)"><g class="s6-gear ccw"><path d="${gear(12, 6)}" fill="#d4a23a"/><circle r="4" fill="#7a5a2a"/></g></g>` +
        `<g transform="translate(300 112)">` +
        `<rect x="76" y="-66" width="140" height="16" rx="3" fill="#a9b3bf"/><rect x="76" y="-56" width="140" height="6" rx="3" fill="rgba(20,10,40,.15)"/><path d="M80 -62 H212" stroke="#e3e9f0" stroke-width="2.4"/><path d="M176 -50 V0" stroke="#7c8794" stroke-width="8"/>` +
        `<rect x="99" y="-80" width="22" height="44" rx="3" fill="#7c8794"/>` +
        `<g transform="translate(110 -58)"><g><path d="M-9 0 L-4.5 -8 L4.5 -8 L9 0 L4.5 8 L-4.5 8 Z" fill="#dfe6ee"/><circle r="2.6" fill="#7c8794"/><animateTransform attributeName="transform" type="rotate" values="0;40;40" keyTimes="0;.55;1" dur=".9s" accumulate="sum" repeatCount="3" ${B}/></g>` +
        `<path d="M0 -14 l3 -6 M10 -10 l6 -3 M-10 -10 l-6 -3" stroke="#ffe27a" stroke-width="2.6" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;.5;.58;.8;1" dur=".9s" repeatCount="3" ${B}/></path>` +
        `<g><rect x="-52" y="-4" width="44" height="8" rx="4" fill="#8b96a3"/><path d="M-48 -1.4 H-12" stroke="#d6dde6" stroke-width="2" stroke-linecap="round"/><path d="M-10 -9 C-16 -9 -16 9 -10 9 L-4 9 L-4 6 L6 6 L10 12 L16 8 L12 0 L16 -8 L10 -12 L6 -6 L-4 -6 L-4 -9 Z" fill="#8b96a3"/>` +
        `<animateTransform attributeName="transform" type="rotate" values="-32;2;-32" dur=".9s" keyTimes="0;.55;1" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" repeatCount="3" ${B}/></g></g>` +
        `<g><g transform="translate(40 0)">${person('#3b6fb6', { hair: '#6b3f1e', apron: '#9a6236', mouth: 'smile', arm: ' ' })}</g><animateTransform attributeName="transform" type="rotate" values="0 40 0;5 40 0;0 40 0" dur=".9s" keyTimes="0;.55;1" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" repeatCount="3" ${B}/></g>` +
        `<path d="M42.0 -54.0 L65.9 -30.4" stroke="#3b6fb6" stroke-width="7" stroke-linecap="round"><animate attributeName="d" values="M42.0 -54.0 L65.9 -30.4;M46.7 -53.6 L58.0 -59.8;M42.0 -54.0 L65.9 -30.4" dur=".9s" keyTimes="0;.55;1" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" repeatCount="3" ${B}/></path>` +
        `<circle cx="65.9" cy="-30.4" r="4" fill="#f3c7a1"><animate attributeName="cx" values="65.9;58.0;65.9" dur=".9s" keyTimes="0;.55;1" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" repeatCount="3" ${B}/><animate attributeName="cy" values="-30.4;-59.8;-30.4" dur=".9s" keyTimes="0;.55;1" calcMode="spline" keySplines=".5 0 .5 1;.5 0 .5 1" repeatCount="3" ${B}/></circle></g>`;
    },
    // 7 Bakkal: kepenk kapalı, içerisi karanlık, tabelada "KAPALI"; kepenk sarılarak kalkar, ışıklar yanar, tabela "AÇIK"a döner
    () => ground + `<g transform="translate(300 112)"><rect x="-90" y="-96" width="180" height="96" rx="4" fill="#f3e6c8"/><rect x="-90" y="-96" width="22" height="96" rx="4" fill="rgba(20,10,40,.1)"/>` +
      `<path d="M-100 -110 H100 L90 -90 H-90 Z" fill="#fff"/>` + [-88, -56, -24, 8, 40, 72].map(x => `<path d="M${x} -110 H${x + 16} L${x + 14} -90 H${x - 2} Z" fill="#e2463c"/>`).join('') +
      `<rect x="-70" y="-80" width="140" height="74" fill="#ffd98a"/>` + [-50, -20, 10, 40].map((x, i) => `<rect x="${x}" y="-46" width="18" height="24" rx="2" fill="${['#e2463c', '#3b7fd1', '#e0a520', '#3a9a5a'][i]}"/>`).join('') +
      `<path d="M-66 -50 H66" stroke="#b0743e" stroke-width="4"/><path d="M-60 -70 H60" stroke="#b0743e" stroke-width="4"/>` + [-44, -10, 24].map(x => `<circle cx="${x}" cy="-76" r="5" fill="#f2621b"/>`).join('') +
      `<rect class="s7-dark" x="-70" y="-80" width="140" height="74" fill="#141826" opacity=".78"/>` +
      `<g class="s7-shutter"><rect x="-70" y="-80" width="140" height="74" fill="#a9b3bf"/>` + [-72, -62, -52, -42, -32, -22, -12].map(y => `<path d="M-70 ${y} H70" stroke="#7c8794" stroke-width="2"/>`).join('') + `<rect x="-8" y="-12" width="16" height="5" rx="2" fill="#5b6573"/></g>` +
      `<g class="s7-sign"><path d="M-22 -124 V-116 M22 -124 V-116" stroke="#5b6573" stroke-width="2"/>` +
      `<g class="s7-closed"><rect x="-34" y="-116" width="68" height="20" rx="5" fill="#c4302b"/><text y="-101" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="12" fill="#fff">${t('rs_closed')}</text></g>` +
      `<g class="s7-open"><rect x="-34" y="-116" width="68" height="20" rx="5" fill="#3a9a5a"/><text y="-101" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="12" fill="#fff">${t('rs_open')}</text></g></g></g>`,
    // 8 Esnaf: dijital terazi; yukarıdan bir el inip işaret parmağıyla kefeye bastırır, ekrandaki değer yükselir (el basılı kalır)
    () => {
      const vals = ['0.500', '0.650', '0.800', '0.950', '1.100', '1.250'], n = vals.length;
      const disp = vals.map((v, i) => `<text x="0" y="-12" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="800" font-size="15" fill="#7dffb0" opacity="${i ? 0 : 1}">${v}` +
        `<set attributeName="opacity" to="${i ? 1 : 0}" begin="${(T0 + 0.7 + i * 0.25).toFixed(2)}s" fill="freeze"/>` + (i && i < n - 1 ? `<set attributeName="opacity" to="0" begin="${(T0 + 0.7 + (i + 1) * 0.25).toFixed(2)}s" fill="freeze"/>` : '') + `</text>`).join('');
      return ground + `<g transform="translate(300 112)">` +
        `<rect x="-64" y="-34" width="128" height="34" rx="8" fill="#e8ecf2"/><rect x="-64" y="-10" width="128" height="10" rx="5" fill="rgba(20,10,40,.15)"/>` +
        `<rect x="-36" y="-28" width="72" height="22" rx="4" fill="#1d2230"/>${disp}<text x="44" y="-12" font-family="Arial, sans-serif" font-weight="800" font-size="10" fill="#5b6573">kg</text>` +
        `<g><rect x="-58" y="-44" width="116" height="8" rx="4" fill="#c9d1db"/><rect x="-6" y="-38" width="12" height="6" fill="#a9b3bf"/>` +
        [-30, -12, 8, 26].map((x, i) => `<circle cx="${x}" cy="-52" r="9" fill="${['#e2463c', '#f2621b', '#e2463c', '#e8b84a'][i]}"/><path d="M${x} -61 q2 -3 5 -3" stroke="#3a9a5a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('') +
        `<animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 5;0 5" keyTimes="0;.22;.3;1" dur="2.8s" ${B}/></g>` +
        // el: yukarıdan iner, işaret parmağı kefenin kenarına bastırır
        `<g><path d="M120 -150 L62 -66" stroke="#3b6fb6" stroke-width="18" stroke-linecap="round"/><rect x="58" y="-80" width="22" height="14" rx="6" fill="#fbf3e0" transform="rotate(-55 69 -73)"/>` +
        `<circle cx="56" cy="-58" r="9" fill="#f3c7a1"/><path d="M50 -56 L44 -46" stroke="#f3c7a1" stroke-width="5.4" stroke-linecap="round"/><path d="M58 -50 q-4 2 -6 -2" stroke="#d99c72" stroke-width="1.6" fill="none"/>` +
        `<animateTransform attributeName="transform" type="translate" values="40 -80;0 0;0 5;0 5" keyTimes="0;.22;.3;1" dur="2.8s" ${B}/></g></g>`;
    },
    // 9 At Hırsızı: maskeli at dörtnala kaçıp kadrajdan çıkar; arkasından koşan adam ortada durup "Dur!" diye bağırır
    () => ground + `<g class="s9-horse"><g transform="translate(120 112)"><g class="s9-gallop">` +
      [[-20, 'a'], [-12, 'b'], [16, 'b'], [24, 'a']].map(([x, k]) => `<path class="s9-hleg ${k}" d="M${x} -34 L${x} 0" stroke="#7a4a26" stroke-width="7" stroke-linecap="round"/>`).join('') +
      `<path class="s9-tail" d="M-32 -46 C-46 -46 -50 -34 -48 -22" stroke="#3b2a20" stroke-width="7" fill="none" stroke-linecap="round"/>` +
      `<ellipse cx="0" cy="-46" rx="34" ry="16" fill="#b8763f"/><ellipse cx="0" cy="-40" rx="30" ry="9" fill="rgba(20,10,40,.15)"/><path d="M22 -54 L36 -82 L52 -78 L60 -64 L56 -58 L44 -62 L34 -44 Z" fill="#b8763f"/>` +
      `<path d="M30 -60 L36 -82 L40 -90 L44 -80" fill="#3b2a20"/><path d="M36 -74 L58 -70 L57 -64 L35 -68 Z" fill="#23263a"/><circle cx="48" cy="-69" r="2" fill="#fff"/>` +
      `<path d="M-10 -62 C-4 -60 6 -60 12 -62 L14 -56 L-12 -56 Z" fill="#e2463c"/></g></g></g>` +
      `<g class="s9-man"><g transform="translate(0 112)">${person('#3b7fd1', { armsUp: true, mouth: 'o', hair: '#2b2230', cls: 'running' })}${bubble(16, -92, t('rs_stop'), 's-pop2')}</g></g>`,
    // 10 Çifte Giden: ters duran taşlar çift çift düşer, çevrilir; ikisi de aynı taş çıkar, aralarında yay ve "×2" belirir
    () => ground + `<g transform="translate(300 112)">` + [[-150, 3, '#2f6fb8'], [-30, 8, '#d9433a'], [90, 12, '#e0a520']].map(([x, n, c], k) =>
      [0, 1].map(j => `<g transform="translate(${x + j * 34 + 12} -18)"><g class="s10-drop" style="--k:${k};--j:${j}">` +
        `<g class="s10-back"><rect x="-13" y="-17" width="26" height="34" rx="4" fill="#3b5a7a"/><rect x="-9" y="-13" width="18" height="26" rx="3" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.6"/></g>` +
        `<g class="s10-front"><rect x="-13" y="-17" width="26" height="34" rx="4" fill="#fbf3e0"/><text y="6" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="17" fill="${c}">${n}</text></g></g></g>`).join('') +
      `<path class="s10-link" style="--k:${k}" d="M${x + 6} -42 Q${x + 29} -60 ${x + 52} -42" stroke="#ffd24d" stroke-width="3" fill="none" stroke-linecap="round" pathLength="1"/>` +
      `<g transform="translate(${x + 29} -62)"><g class="s10-x2" style="--k:${k}"><circle r="11" fill="#e2463c"/><text y="4.6" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="12" fill="#fff">×2</text></g></g>`).join('') + `</g>`,
    // 11 Tilki: parmak uçlarında gelir, yerdeki okeyin önünde durur, başını eğip taşı ağzıyla kapar, göz kırpar, fırlayıp kaçar
    () => ground + `<g transform="translate(300 112)"><ellipse cx="0" cy="0" rx="16" ry="3" fill="rgba(0,0,0,.25)"/><g class="s11-okey">${tileS(0, -16, '★', '#d9433a')}</g></g>` +
      `<g class="s11-fox"><g transform="translate(0 112)"><g class="s11-bob">` +
      [[-16, 'a'], [-8, 'b'], [12, 'b'], [20, 'a']].map(([x, k]) => `<path class="s11-leg ${k}" d="M${x} -20 L${x} 0" stroke="#3a1d0c" stroke-width="5" stroke-linecap="round"/>`).join('') +
      `<path class="s11-tail" d="M-26 -30 C-50 -40 -56 -18 -40 -14 C-34 -12 -30 -20 -26 -24 Z" fill="#f07a2a"/><path d="M-50 -24 C-48 -16 -42 -14 -38 -16 L-44 -22 Z" fill="#fff6ea"/>` +
      `<ellipse cx="0" cy="-30" rx="26" ry="11" fill="#f07a2a"/><ellipse cx="0" cy="-25" rx="22" ry="5" fill="rgba(20,10,40,.15)"/><path d="M-12 -24 Q0 -18 12 -24 L10 -20 Q0 -16 -10 -20 Z" fill="#fff6ea"/>` +
      `<g class="s11-head"><path d="M18 -36 L22 -58 L30 -44 L38 -56 L40 -38 L54 -32 L40 -26 C32 -22 24 -24 18 -28 Z" fill="#f07a2a"/><path d="M24 -50 L26 -44 L30 -46 Z M36 -50 L36 -44 L39 -42 Z" fill="#3a1d0c"/>` +
      `<path d="M40 -32 L54 -32 L40 -26 Z" fill="#fff6ea"/><circle cx="53" cy="-32" r="2.2" fill="#23263a"/>` +
      `<g class="s11-eye"><ellipse cx="34" cy="-37" rx="2.6" ry="2" fill="#23263a"/><circle cx="34.8" cy="-37.6" r=".7" fill="#fff"/></g><path class="s11-wink" d="M31 -37 q3 2 6 0" stroke="#23263a" stroke-width="2" fill="none" stroke-linecap="round"/>` +
      `<g class="s11-carry">${tileS(60, -22, '★', '#d9433a')}</g></g></g></g></g>`,
  ];
  // Lig geçişi: kahvehanenin çift kanatlı kapısı ligin renginde açılır, içeriden ışık taşar
  const DOORS = `<div class="ru-doors"><i class="l"><b></b></i><i class="r"><b></b></i></div>`;
  function celebrate(oldR, newR) {
    return new Promise(res => {
      const el = document.createElement('div'), newLeague = leagueOf(newR) > leagueOf(oldR);   // lig değişti: büyük kutlama
      el.className = 'rankup' + (newLeague ? ' league lgu' + leagueOf(newR) : '');
      el.innerHTML = `<div class="ru-rays"></div><div class="ru-flash"></div>` +
        `<div class="ru-stage"><div class="ru-old">${emblem(oldR)}</div><div class="ru-new">${emblem(newR, 'big')}</div></div>` +
        (newLeague ? `<div class="ru-waves"><i></i><i></i><i></i></div><div class="ru-lbadge">${leagueBadge(leagueOf(newR))}</div>` : '') +
        `<div class="ru-text"><div class="ru-kicker">${t(newLeague ? 'league_up' : 'rank_up')}</div>` +
        (newLeague ? `<div class="ru-flag">${leagueName(newR)}</div>` : '') + `<div class="ru-name">${rankName(newR)}</div>` +
        `<button class="btn primary ru-btn">${t('continue')}</button></div><div class="ru-confetti"></div>` +
        (newLeague ? DOORS : '') + (`<svg class="ru-scene rs${newR}${SCENE_POS[newR] !== 'b' ? ' side side-' + SCENE_POS[newR] : ''}" viewBox="${SCENE_POS[newR] !== 'b' ? '130 -40 340 170' : '0 0 600 130'}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${(SCENES[newR] || SCENES[0])()}</svg>`);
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
      // "Devam" animasyon izlenene kadar gizli ve basılamaz (Enter/Esc de bekler)
      const btn = el.querySelector('.ru-btn'); let ready = false; btn.disabled = true;
      setTimeout(() => { ready = true; btn.disabled = false; el.classList.add('ready'); }, Math.max(newLeague ? 4400 : 3400, (T0 + (SCENE_LEN[newR] || 0) + 0.3) * 1000));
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
  return { LENS, LEN_KEYS, PLACE_LP, RANKS, handPoints, lpFor, placeOf, rankOf, addLP, rankName, leagueOf, leagueName, nextGoal, progress, load, save, emblem, leagueBadge, miniBadge, sceneSVG: r => (SCENES[r] || SCENES[0])(), celebrate, demote, ladder, gainF, lossF, factorsText };
})();
if (typeof module !== 'undefined') module.exports = League;
