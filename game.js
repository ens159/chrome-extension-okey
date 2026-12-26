(() => {
const COLS = 17;                                                          // ıstaka: 2 satır × 17 hücre (bir satır hiç dolmaz: en çok 15 taş)
const FLY = [[-40, 120], [0, 150], [210, 0], [0, -150]];                  // atılan taşın geldiği yön (animasyon)
const FIN = [[0, 200], [200, 0], [0, -170], [-200, 0]];                   // bitiren taşın ortaya geldiği yön (0: sen, 1: sağ, 2: üst, 3: sol)
const levelName = l => I18N.t('lv_' + (l || 'normal'));                 // zorluk adı, seçili dilde
I18N.apply();                                                            // sayfadaki işaretli metinleri seçili dile çevir
// Araç çubuğu açılır penceresinde değil miyiz? (ayrı pencere ?win=1, ya da sayfa kendi sekmesinde açıldıysa)
// Öyleyse masa pencereyi doldurana kadar ölçeklenir; pencere büyüdükçe o da büyür.
const isPopup = () => { try { return chrome.extension.getViews({ type: 'popup' }).includes(window); } catch (e) { return innerWidth <= 800 && innerHeight <= 600; } };
// Sekme sayılması için ayrıca popup'ın en büyük boyutundan (800×600) büyük olmalı: tespit yanılırsa popup küçülüp boş kalmasın
const WIN = new URLSearchParams(location.search).has('win') || (typeof chrome !== 'undefined' && !!chrome.extension && !isPopup() && (innerWidth > 810 || innerHeight > 610));
let zoom = 1;                                                             // pencere modunda masanın ölçeği
let tut = null;                                                           // etkileşimli rehber durumu: { step, back, junk, need, hold }
let S = null, cur = null, timer = null, anim = null, drag = null, sel = null, animFin = false, hintHTML = '', hintTmr = null;   // cur: açık kayıt {id, name, created}; sel: tıklanarak seçilen taş
let shownResult = '', LG = { lp: 0, matches: 0, firsts: 0 }, awarding = null, freshLP = null, resultHold = 0;            // shownResult: çizili sonuç ekranı (animasyon yeniden başlamasın); LG: lig durumu   // cur: açık kayıt {id, name, created}; sel: tıklanarak seçilen taş
// ---- karakterler: 15 kişi, her oyunda Math.random ile 3'ü masaya oturur ----
// Yüzler özelliklerden üretilir (48×48 SVG, kalın kontur). Her yüzde ayrı göz (.el/.er), kaş (.bl/.br) ve ağız katmanları
// var: .m-n normal, .m-h gülen, .m-a sinirli. CSS, avatardaki sınıfa (happy / wink / mad) göre hangisinin görüneceğini seçer.
// at: "Sıra ...'de" eki (ünlü uyumu ve istisnalar elle).
const CHARS = [
  { name: 'Kemal', shirt: '#6b4a8a',   at: "Kemal'de",   bg: '#f28c38', skin: '#f2c39b', hair: 'bald',  hc: '#3b2a20', face: 'mustache', nose: 'hook' },
  { name: 'Nermin', shirt: '#e8e2d4',  at: "Nermin'de",  bg: '#4aa3df', skin: '#f5cba7', hair: 'bun',   hc: '#6b3420', glasses: 'round', lips: true, earring: true, blush: true },
  { name: 'Rıza', shirt: '#7a5a3a',    at: "Rıza'da",    bg: '#8bbf4a', skin: '#e9b48e', hair: 'cap',   hc: '#525a3b', face: 'beard', fc: '#c9c3b8', eyes: 'arc', nose: 'round' },
  { name: 'Ayşe', shirt: '#3f8fd1',    at: "Ayşe'de",    bg: '#f4c534', skin: '#f5cba7', hair: 'scarf', hc: '#c2448f', blush: true },
  { name: 'Mehmet', shirt: '#2b3a4a',  at: "Mehmet'te",  bg: '#2fa39a', skin: '#d9a074', hair: 'short', hc: '#1f1a17', face: 'stubble', nose: 'hook' },
  { name: 'Zeynep', shirt: '#f2d35b',  at: "Zeynep'te",  bg: '#ef7aa0', skin: '#fbd7b8', hair: 'long',  hc: '#a4442a', earring: true, blush: true },
  { name: 'Hüseyin', shirt: '#8a3b2f', at: "Hüseyin'de", bg: '#34507a', skin: '#e9b48e', hair: 'beanie', hc: '#d23b33', face: 'mustache', fc: '#d7d2c8', eyes: 'arc', nose: 'round' },
  { name: 'Elif', shirt: '#d9534f',    at: "Elif'te",    bg: '#5fcf9f', skin: '#c68a5e', hair: 'curly', hc: '#1f1a17', glasses: 'square', lips: true },
  { name: 'Cemal', shirt: '#3c3c3c',   at: "Cemal'de",   bg: '#8a5cc7', skin: '#f2c39b', hair: 'spiky', hc: '#e8b83a', face: 'goatee', nose: 'hook' },
  { name: 'Fatma', shirt: '#b9824f',   at: "Fatma'da",   bg: '#f6a77a', skin: '#e9b48e', hair: 'scarf', hc: '#3c8a4f', glasses: 'round', eyes: 'arc', blush: true },
  { name: 'Osman', shirt: '#2f5f8a',   at: "Osman'da",   bg: '#b5523b', skin: '#d9a074', hair: 'bald',  hc: '#7b7b7b', face: 'beard', fc: '#e4e0d8', glasses: 'square', nose: 'round' },
  { name: 'Selin', shirt: '#f0f0ea',   at: "Selin'de",   bg: '#36b6d8', skin: '#fbd7b8', hair: 'short', hc: '#7d4bc9', earring: true, lips: true },
  { name: 'Bayram', shirt: '#4f6b3a',  at: "Bayram'da",  bg: '#9aa13a', skin: '#a8704a', hair: 'cap',   hc: '#6b4a2b', face: 'mustache', nose: 'round' },
  { name: 'Derya', shirt: '#5b4fa3',   at: "Derya'da",   bg: '#b59be3', skin: '#f5cba7', hair: 'bun',   hc: '#e3c169', lips: true, blush: true },
  { name: 'Tarık', shirt: '#e07b39',   at: "Tarık'ta",   bg: '#5c9ee8', skin: '#c68a5e', hair: 'curly', hc: '#4a2c1a', face: 'beard', fc: '#4a2c1a', nose: 'hook' },
];
// Portreler: dış kontur yok; biçimi düz renk alanları, sağ yandan düşen tek gölge ve küçük parıltılar verir.
// Sınıflar (.el .er .bl .br .m-n .m-h .m-a .pupil .fx-*) aynı kaldı: ifadeler ve bakış CSS'ten sürülür.
const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
function faceSVG(c, seat) {
  const INKC = '#2b1a14', H = c.hc, D = mix(H, '#1a0c10', 0.28), HL = mix(H, '#ffe9c8', 0.32), sk = c.skin, skD = mix(sk, '#a5452f', 0.24), skL = mix(sk, '#fff3dc', 0.35);
  const sc = c.hair === 'scarf', fem = c.fem ?? !!(c.lips || c.earring || sc || c.hair === 'bun' || c.hair === 'long'), bob = c.hair === 'short' && fem;
  const shirt = c.shirt || mix(c.bg, '#1a1020', 0.45), sD = mix(shirt, '#1a1020', 0.24), id = `s${seat}`, bg = mix(c.bg, '#d9c4a0', 0.24);
  const L = (d, col, w = 1.2, x = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const P = (d, col, x = '') => `<path d="${d}" fill="${col}" ${x}/>`;
  const acc = c.acc || [], has = a => acc.includes(a);
  const BODY = 'M2 50 C3 43.6 10 41.8 18.6 39.8 L29.4 39.8 C38 41.8 45 43.6 46 50 Z';
  const FACE = 'M13 22.5 C13 12.5 35 12.5 35 22.5 L34.8 28 C34.4 35.4 29.4 40 24 40 C18.6 40 13.6 35.4 13.2 28 Z';
  const defs = `<defs><clipPath id="fc${id}"><circle cx="24" cy="24" r="24"/></clipPath><clipPath id="sh${id}"><path d="${BODY}"/></clipPath><clipPath id="fa${id}"><path d="${FACE}"/></clipPath>` +
    `<radialGradient id="bg${id}" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${mix(bg, '#fff4dc', 0.3)}"/><stop offset="1" stop-color="${mix(bg, '#2a1626', 0.24)}"/></radialGradient>` +
    (c.cut ? `<clipPath id="hc${id}"><path d="M-2 52 V${c.cut[0] + 12} C4 ${c.cut[0] + 9} 8.6 ${c.cut[0] + 4} 11 ${c.cut[0] - 1.5} L37 ${c.cut[1] - 1.5} C39.4 ${c.cut[1] + 4} 44 ${c.cut[1] + 9} 50 ${c.cut[1] + 12} V52 Z"/></clipPath>` : '') +
    (sc ? `<clipPath id="ho${id}"><path d="M24 7 C34.6 7 39 14.6 38.4 25 C38 33 40.6 41 43 50 L5 50 C7.4 41 10 33 9.6 25 C9 14.6 13.4 7 24 7 Z"/></clipPath>` : '') + '</defs>';
  const under = s => c.cut && s ? `<g clip-path="url(#hc${id})">${s}</g>` : s;   // şapkanın altından çıkan saç (costumes.js, FIT)
  const wear = (c.bodyArt || '').replaceAll('class="in"', `clip-path="url(#${sc ? 'ho' : 'sh'}${id})"`);
  // ---- gövde: omuz, yaka, desen, boyun aksesuarı ----
  let pattern = '';
  if (has('stripes')) pattern = `<g clip-path="url(#sh${id})" stroke="#f4f1ea" stroke-width="1.5">${[42.6, 45.6, 48.6].map(y => `<path d="M0 ${y} H48"/>`).join('')}</g>`;
  if (has('check')) pattern = `<g clip-path="url(#sh${id})" stroke="#fff" stroke-width=".9" opacity=".35">${[7, 12, 17, 31, 36, 41].map(x => `<path d="M${x} 38 V50"/>`).join('')}${[43.6, 47.2].map(y => `<path d="M0 ${y} H48"/>`).join('')}</g>`;
  let collar = P('M18.4 39.6 L24 45.6 L20.4 48 L16 41 Z', mix(shirt, '#ffffff', 0.26)) + P('M29.6 39.6 L24 45.6 L27.6 48 L32 41 Z', mix(shirt, '#ffffff', 0.14));
  if (has('mandarin')) collar = P('M18.6 38.8 Q24 42 29.4 38.8 L29.6 41.6 Q24 44.8 18.4 41.6 Z', mix(shirt, '#ffffff', 0.18)) + [45.6, 48.2].map(y => `<circle cx="24" cy="${y}" r=".9" fill="${mix(shirt, '#ffe9b0', 0.6)}"/>`).join('');
  if (has('kimono')) collar = P('M30.4 39 L20 50 L23.6 50 L32.6 40.6 Z', '#e4dccb') + P('M17.6 39 L28 50 L24.4 50 L15.4 40.6 Z', '#f6f1e6');
  let neck = '';
  if (has('tie')) neck = P('M22.7 43.6 H25.3 L26 50 H22 Z', '#8d2534');
  if (has('pearls')) neck = [16.8, 19, 21.4, 24, 26.6, 29, 31.2].map((x, k) => `<circle cx="${x}" cy="${44.2 - Math.abs(k - 3) ** 1.6 * 0.55}" r="1.15" fill="#fbf6ec"/>`).join('');
  if (has('scarf')) { const s = c.scarfc || '#c8303a'; neck = P('M16.4 39 Q24 44 31.6 39 L31.2 42.6 Q24 47 16.8 42.6 Z', s) + P('M26 43.6 L29.6 50 L25 50 L23.6 44.4 Z', mix(s, '#1a1020', 0.2)); }
  const body = P(BODY, shirt) + pattern + `<g clip-path="url(#sh${id})">${P('M31 38 L48 38 L48 50 L34 50 Z', sD, 'opacity=".55"')}</g>` +
    P('M19.6 34 H28.4 V40 Q24 44.6 19.6 40 Z', skD) + collar + neck;
  // ---- saç: arka ----
  const curls = pts => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${H}"/>`).join('');
  let back = '', front = '', facial = '', specs = '', extra = '';
  if (c.hair === 'long') back = P('M10.4 45 C8 32 7.6 9 24 9 C40.4 9 40 32 37.6 45 C35 47.4 31 46.4 30 43 L18 43 C17 46.4 13 47.4 10.4 45 Z', D);
  if (c.hair === 'bun') back = `<circle cx="24" cy="7.8" r="5.6" fill="${H}"/>` + L('M20.8 7 q3 -2.8 6 -.6', HL, 1, 'opacity=".6"') + P('M12.2 25 C10 15 14.6 9.6 24 9.6 C33.4 9.6 38 15 35.8 25 Z', D);
  if (bob) back = P('M10.4 34 C8 15 14 8.6 24 8.6 C34 8.6 40 15 37.6 34 C36.6 37.4 32.6 37 31.6 34 L16.4 34 C15.4 37 11.4 37.4 10.4 34 Z', D);
  if (c.hair === 'curly') back = curls(fem && c.cut ? [[14, 17, 2.8], [12, 21.6, 3.9], [10.4, 27.6, 4.5], [11.8, 33.8, 4.4], [34, 17, 2.8], [36, 21.6, 3.9], [37.6, 27.6, 4.5], [36.2, 33.8, 4.4]] : fem ? [[11, 30, 4.6], [9.6, 23.6, 5], [12, 16.6, 5.4], [36, 16.6, 5.4], [38.4, 23.6, 5], [37, 30, 4.6]] : [[12.4, 21, 4], [13, 16, 4.6], [35, 16, 4.6], [35.6, 21, 4]]);
  const ears = sc || bob || c.hair === 'long' || (c.hair === 'curly' && fem) ? '' :
    `<ellipse cx="12.8" cy="27" rx="2.5" ry="3.1" fill="${sk}"/><ellipse cx="35.2" cy="27" rx="2.5" ry="3.1" fill="${skD}"/>` + L('M12.2 25.8 q1.3 1 .3 2.6', skD, 0.9);
  // ---- yüz: tek parça + sağ yandan gölge + alında ışık ----
  const face = P(FACE, sk) + `<g clip-path="url(#fa${id})">${P('M30 10 C33 18 33.4 30 25 41 L40 41 L40 10 Z', skD, 'opacity=".5"')}<ellipse cx="19" cy="19" rx="6" ry="4" fill="${skL}" opacity=".45"/></g>`;
  // ---- saç: ön ----
  const gl = d => L(d, HL, 1.3, 'opacity=".5"');
  if (c.hair === 'bald' && c.hatArt && !c.cut) front = P('M13.6 21 C13 9.6 35 9.6 34.4 21 Z', sk);   // bantla kapanan alnın üstünde kafa görünsün
  if (c.hair === 'bald') front += P('M13 28 C11 24 11.6 18.6 15.4 16.2 C15.6 20 14.8 23.4 14.6 27 Z', H) + P('M35 28 C37 24 36.4 18.6 32.6 16.2 C32.4 20 33.2 23.4 33.4 27 Z', D) + (c.cut ? '' : `<ellipse cx="20.4" cy="16.8" rx="3.2" ry="1.3" fill="#fff" opacity=".45" transform="rotate(-14 20.4 16.8)"/>`);
  const temples = 'M12.6 26.4 C11.8 21.6 12 17 13.6 13 H34.4 C36 17 36.2 21.6 35.4 26.4 C34.9 23.4 34.2 21 33 19.6 Q24 15 15 19.6 C13.8 21 13.1 23.4 12.6 26.4 Z';
  if (c.hair === 'short' && !bob) front = c.cut ? P(temples, H) : P('M12.6 25 C10.6 14 16 9.2 24.6 9.2 C33 9.2 37.6 14 35.4 25 C34.8 22 34 19.8 32.4 18 C27.4 19 21 18.4 17.4 16.2 C15 18.4 13.4 21 12.6 25 Z', H) + gl('M17 12.8 q4.6 -2.4 9.4 -1.4');
  if (bob) front = P('M12 27 C10.8 14.4 16.6 9.4 24.4 9.4 C32.6 9.4 37.4 14.6 36 27 C34.6 23.4 33.4 20.6 31.4 18.4 C26.6 20.8 18.4 21 15 19 C13.6 21 12.6 23.6 12 27 Z', H) + gl('M16.4 13.4 q4.4 -2.6 9.6 -1.6');
  if (c.hair === 'curly') front = c.cut ? P(temples, H) + curls([[14.6, 20, 2.3], [33.4, 20, 2.3]]) : curls([[15, 16, 4], [19, 12.4, 4.6], [25, 11, 5], [31, 13, 4.6], [33.6, 17, 3.6]]) + gl('M17 11.4 q1.6 -1.4 3.4 -.8') + gl('M24 8.8 q1.8 -.8 3.6 .4');
  if (c.hair === 'bun' || c.hair === 'long') front = P('M12.4 27.4 C10.8 15 16.4 10.4 26 10.6 C24.6 15.6 19 20 12.4 27.4 Z', H) + P('M35.6 27.4 C37.2 16.4 33 11 26 10.6 C27.6 16 31.4 20.6 35.6 27.4 Z', mix(H, D, 0.4)) + gl('M15.4 15.4 q2.8 -3 7 -3.2');
  if (c.hair === 'spiky') front = P('M12.4 24.6 L10.8 14.6 L15.2 15.6 L16 8.6 L20.6 11.6 L24.2 5.8 L27.4 11 L32.4 7.6 L32.8 14.6 L37 13.6 L35.6 24.6 C34.6 21 33 18.8 31 17.8 C26 19.4 20.6 19 17.4 17.4 C15 18.8 13.4 21.4 12.4 24.6 Z', H) + gl('M18.6 13.4 l1.8 1.4 M24.6 10 l1.2 2.4');
  const side = P('M12.8 27 C12 23.6 12.2 20 13 17 H15.6 C15.4 20.6 15 23.6 14.6 25.6 Z', c.fc || '#3b2a20') + P('M35.2 27 C36 23.6 35.8 20 35 17 H32.4 C32.6 20.6 33 23.6 33.4 25.6 Z', mix(c.fc || '#3b2a20', '#1a0c10', 0.2));   // kep/bere altındaki şakak
  if (c.hair === 'cap') front = side + `<g transform="translate(0 -2.4)">${P('M10.6 21.6 C9.8 12 16.6 8 25 8 C33.4 8 38.6 12.4 37.6 20.6 Z', H) + P('M25 8 C33.4 8 38.6 12.4 37.6 20.6 L29 20.8 C30.4 15 28.6 10.4 25 8 Z', D, 'opacity=".7"') + P('M8.2 22.4 C12 18.8 34 18 39.4 21.2 C36 24.4 14 25.4 8.2 22.4 Z', D) + gl('M14.4 14.4 q3.4 -3.6 8 -4')}</g>`;
  if (c.hair === 'beanie') front = side + `<g transform="translate(0 -2.4)">${`<circle cx="24" cy="6.4" r="3.4" fill="#f1e9da"/>` + P('M11 20 C10.6 11 16.6 8 24 8 C31.4 8 37.4 11 37 20 Z', H) + [16, 20, 24, 28, 32].map(x => L(`M${x} 17 V${12.2 + Math.abs(x - 24) * 0.2}`, D, 1, 'opacity=".7"')).join('') + `<rect x="9.8" y="17.4" width="28.4" height="5.2" rx="2.6" fill="${D}"/>`}</g>`;
  if (sc) front = P('M24 7 C34.6 7 39 14.6 38.4 25 C38 33 40.6 41 43 50 L5 50 C7.4 41 10 33 9.6 25 C9 14.6 13.4 7 24 7 Z M24 14.6 C17 14.6 14 20 14 26.6 C14 34 18.4 39.4 24 39.4 C29.6 39.4 34 34 34 26.6 C34 20 31 14.6 24 14.6 Z', H, 'fill-rule="evenodd"') +
    P('M24 14.6 C17 14.6 14 20 14 26.6 C13 18 16.6 12.4 24 12.4 C31.4 12.4 35 18 34 26.6 C34 20 31 14.6 24 14.6 Z', D) + P('M33 33 C31 38 27.6 40.6 22 41.4 L30 50 L43 50 C40.6 41 38 33 38.4 25 Z', D, 'opacity=".45"') + L('M15 37.6 Q21 43.4 31 41', HL, 1, 'opacity=".45"') + gl('M14 15.4 q3 -4.6 8 -5.4');
  if (has('beret')) { const b = c.beretc || '#2b3446'; front += `<g transform="rotate(-9 22 12)">${P('M9 14 C8 7 17 5 24 5.4 C33 6 37 9.4 35.4 14.4 C28 16.6 16 16.6 9 14 Z', b)}${L('M23 5.6 v-2.2', b, 1.6)}${L('M13 9.6 q4 -2.4 8 -2.2', '#fff', 1, 'opacity=".25"')}</g>`; }
  if (has('hairpin')) front += L('M30.6 2.8 L18 12', '#c9952f', 1.4) + `<circle cx="30.8" cy="2.8" r="1.9" fill="#d8352a"/>`;
  if (has('clip')) front += `<rect x="28.6" y="15" width="5.6" height="2.3" rx="1.1" fill="#ef7aa8" transform="rotate(28 31.4 16)"/>`;
  if (has('shades')) front += L('M14.4 14.4 Q24 11 33.6 14.4', '#1d1a1c', 1.2) + `<ellipse cx="18.8" cy="14" rx="3.6" ry="2.3" fill="#1d1a1c"/><ellipse cx="29.2" cy="14" rx="3.6" ry="2.3" fill="#1d1a1c"/>` + L('M17 13.2 l1.6 -.6 M27.4 13.2 l1.6 -.6', '#fff', 0.8, 'opacity=".5"');
  // ---- sakal, bıyık, gözlük ----
  const F = c.fc || H, FD = mix(F, '#1a0c10', 0.2), BEARD = 'M13 24.6 C12.8 36 16.6 43 24 43 C31.4 43 35.2 36 35 24.6 C34.2 29.4 31.8 32 28.4 32 C25.6 31.2 22.4 31.2 19.6 32 C16.2 32 13.8 29.4 13 24.6 Z';
  if (c.face === 'beard') facial = P(BEARD, F) + P('M29 32 C31.8 32 34.2 29.4 35 24.6 C35.2 36 31.4 43 24 43 C28.6 40.6 30 36.6 29 32 Z', FD, 'opacity=".6"');
  if (c.face === 'stubble') facial = `<g clip-path="url(#fa${id})">${P(BEARD, F, 'opacity=".2"')}</g>`;
  if (c.face === 'goatee') facial = P('M20.8 38 Q24 36.8 27.2 38 Q26.8 43 24 43.4 Q21.2 43 20.8 38 Z', mix(F, '#5a3a14', 0.35));
  const mus = c.face === 'mustache' ? P('M24 32.2 C21.6 30.8 16.8 31.6 15 35.6 C18.2 36.6 22 36.4 24 34.8 C26 36.4 29.8 36.6 33 35.6 C31.2 31.6 26.4 30.8 24 32.2 Z', F) : '';
  if (c.glasses) { const G = '#3b2a26', lens = c.glasses === 'round' ? x => `<circle cx="${x}" cy="26.2" r="4.1" fill="#fff" fill-opacity=".2" stroke="${G}" stroke-width="1.2"/>` : x => `<rect x="${x - 4.3}" y="22.7" width="8.6" height="6.9" rx="2" fill="#fff" fill-opacity=".2" stroke="${G}" stroke-width="1.3"/>`;
    specs = lens(19) + lens(29) + L('M23.1 25.8 q.9 -.7 1.8 0', G) + L('M14.8 25 L13 24.4 M33.2 25 L35 24.4', G, 1.1); }
  if (c.earring) extra = `<circle cx="${bob || c.hair === 'long' ? 13.6 : 12.6}" cy="32.4" r="1.5" fill="#f0c04a"/>`;
  // ---- göz, kaş, burun, ağız ----
  const eye = (cls, x) => c.eyes === 'arc' ? L(`M${x - 2.1} 27 q2.1 -2.4 4.2 0`, INKC, 1.6, `class="${cls}"`)
    : `<g class="${cls}"><g class="pupil"><ellipse cx="${x}" cy="26.3" rx="1.65" ry="2" fill="${INKC}"/><circle cx="${x + 0.55}" cy="25.5" r=".6" fill="#fff"/></g>${fem ? L(x < 24 ? `M${x - 1.5} 24.8 q-1 -.2 -1.5 -1` : `M${x + 1.5} 24.8 q1 -.2 1.5 -1`, INKC, 0.9) : ''}</g>`;
  const by = c.glasses ? 20.8 : 21.8, bc = sc ? '#4a2c1a' : ['cap', 'beanie'].includes(c.hair) ? (c.fc || '#3b2a20') : bob ? mix(H, '#2a1626', 0.45) : D, bw = fem ? 1.3 : 2;
  const brows = L(`M16.2 ${by + 0.5} q2.8 -1.9 5.4 -.5`, bc, bw, 'class="bl"') + L(`M31.8 ${by + 0.5} q-2.8 -1.9 -5.4 -.5`, bc, bw, 'class="br"');
  const nose = c.nose === 'round' ? `<ellipse cx="24" cy="30.4" rx="2.7" ry="2.1" fill="${mix(sk, '#c4553c', 0.3)}"/><ellipse cx="23.2" cy="29.7" rx=".9" ry=".5" fill="#fff" opacity=".45"/>`
    : c.nose === 'hook' ? P('M24 25 C24.4 27.6 27 29.6 26.4 31 C25.8 32.2 22.8 32 22 31 C23.4 30 23.8 27.6 24 25 Z', mix(sk, '#a5452f', 0.34)) : L('M22.8 30.4 q1.3 1 2.5 0', mix(sk, '#a5452f', 0.5), 1.2);
  const darkBeard = c.face === 'beard' && parseInt(F.slice(1, 3), 16) < 128;
  const my = c.face === 'mustache' ? 37 : 35, lc = c.lips ? '#c23a45' : darkBeard ? '#e0957f' : '#8a3a2e';
  const mouths = L(`M21 ${my - 0.3} Q24 ${my + 1.9} 27 ${my - 0.3}`, lc, c.lips ? 1.9 : 1.5, 'class="m-n"') +
    `<g class="m-h">${P(`M19.8 ${my - 1} Q24 ${my} 28.2 ${my - 1} C28 ${my + 4.4} 20 ${my + 4.4} 19.8 ${my - 1} Z`, '#6d1f22')}${P(`M20.2 ${my - 0.9} Q24 ${my} 27.8 ${my - 0.9} L27.4 ${my + 0.5} Q24 ${my + 1.2} 20.6 ${my + 0.5} Z`, '#fff')}<ellipse cx="24" cy="${my + 2.5}" rx="1.9" ry=".8" fill="#e0656a"/></g>` +
    L(`M21.2 ${my + 1.3} Q24 ${my - 0.8} 26.8 ${my + 1.3}`, lc, 1.6, 'class="m-a"');
  const blush = `<g class="${c.blush ? 'cheeks' : 'fx-blush'}"><ellipse cx="16.8" cy="31" rx="2.5" ry="1.6" fill="#ea6a58" opacity=".34"/><ellipse cx="31.2" cy="31" rx="2.5" ry="1.6" fill="#ea6a58" opacity=".34"/></g>`;
  return `<svg viewBox="0 0 48 48">${defs}<g clip-path="url(#fc${id})"><circle cx="24" cy="24" r="24" fill="url(#bg${id})"/>` +
    `<g class="head">${c.small ? '<g transform="translate(3.4 6.900) scale(.86)">' : ''}${c.backArt || ''}${under(back)}${sc ? '' : body + wear}${ears}${face}<g clip-path="url(#fa${id})"><ellipse class="fx-mad" cx="24" cy="20" rx="12" ry="8" fill="#e0242b"/></g>` +
    `${blush}${facial}${under(front)}${sc ? wear : ''}${c.hatArt || ''}${brows}<g class="eyes">${eye('el', 19)}${eye('er', 29)}</g>${specs}${nose}${mouths}${mus}${c.faceArt || ''}${extra}` +
    `<g class="fx-cool">${P('M13.4 23.4 H34.6 L34 26.4 C33.4 30.4 26.4 30.6 25 25.6 H23 C21.6 30.6 14.6 30.4 14 26.4 Z', '#17181d')}${L('M16.2 25 h2.4 M27.6 25 h2.4', '#fff', 0.9, 'opacity=".5"')}</g>${c.small ? '</g>' : ''}</g></g></svg>`;
}
const SEATS = [null, 'right', 'top', 'left'];
// Masadaki 3 karakteri rastgele seç (Fisher–Yates, Math.random)
function pickBots() {
  const old = S && S.bots || [], ids = CHARS.map((_, i) => i).filter(i => !old.includes(i));   // üst üste aynı rakipler gelmesin
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, 3);
}
// ---- karakterler dile göre: her dilde aynı tipte (yaş, cinsiyet, görünüm) ama o kültüre uygun isim ----
// Sıra CHARS ile aynı: Kemal, Nermin, Rıza, Ayşe, Mehmet, Zeynep, Hüseyin, Elif, Cemal, Fatma, Osman, Selin, Bayram, Derya, Tarık
const NAMES = {
  en: ['Frank', 'Margaret', 'Walter', 'Emily', 'James', 'Sophie', 'George', 'Grace', 'Kyle', 'Dorothy', 'Harold', 'Chloe', 'Bill', 'Lucy', 'Daniel'],
  fr: ['Gérard', 'Monique', 'Marcel', 'Camille', 'Julien', 'Léa', 'René', 'Chloé', 'Kevin', 'Simone', 'Albert', 'Manon', 'Bernard', 'Amélie', 'Thomas'],
  de: ['Günter', 'Ingrid', 'Helmut', 'Lena', 'Lukas', 'Sophie', 'Klaus', 'Mia', 'Jonas', 'Erika', 'Horst', 'Hannah', 'Dieter', 'Anna', 'Felix'],
  it: ['Giuseppe', 'Rosa', 'Franco', 'Giulia', 'Marco', 'Chiara', 'Aldo', 'Sofia', 'Luca', 'Lucia', 'Vittorio', 'Alessia', 'Enzo', 'Martina', 'Matteo'],
  zh: ['建国', '秀英', '德华', '小美', '志强', '婷婷', '国庆', '丽娜', '浩然', '桂兰', '福生', '欣怡', '大海', '雪梅', '子轩'],
  ja: ['健二', '和子', '茂', '美咲', '翔太', '結衣', '清', '葵', '蓮', '千代', '正男', '七海', '勝', '花子', '大翔'],
};
// Kültüre göre aksesuar ve kıyafet: bugün gerçekten görülen gündelik şeyler, abartısız ve her dilde birkaç kişide.
// Yüz hatları herkes için aynı; değişen yalnızca giysi, şapka ve takılar.
const CULTURE = {
  en: { 1: { acc: ['pearls'] }, 4: { acc: ['tie'], shirt: '#3b4f6b' }, 10: { acc: ['check'], shirt: '#6b5a3a' } },
  fr: { 0: { acc: ['beret'] }, 4: { acc: ['stripes'], shirt: '#22365a' }, 1: { acc: ['scarf'], scarfc: '#c8303a' }, 12: { acc: ['scarf'], scarfc: '#2c6fa8' } },
  de: { 0: { acc: ['check'], shirt: '#4a6b8a' }, 1: { acc: ['pearls'] }, 4: { acc: ['check'], shirt: '#7a3b2f' } },
  it: { 5: { acc: ['shades'] }, 4: { acc: ['scarf'], scarfc: '#3b6e4f' }, 1: { acc: ['scarf'], scarfc: '#d8a03a' }, 13: { acc: ['shades'] } },
  zh: { 0: { acc: ['mandarin'], shirt: '#3a4a6b' }, 10: { acc: ['mandarin'], shirt: '#5a3a2a' }, 1: { acc: ['hairpin'] }, 13: { acc: ['hairpin'] }, 5: { shirt: '#c8303a' } },
  ja: { 9: { acc: ['kimono'], shirt: '#5b6b8a' }, 2: { acc: ['kimono'], shirt: '#3b3b3b' }, 13: { acc: ['hairpin'] }, 7: { acc: ['clip'] }, 3: { acc: ['clip'] } },
};
const GREYS = ['#7b7b7b', '#d7d2c8', '#e4e0d8', '#c9c3b8'];
const EAST_SKIN = ['#f6d7bb', '#f2cfae', '#eac3a0'], EAST_HAIR = ['#1f1a17', '#2b2320', '#3a2a22'];
const seasonNow = () => typeof Season !== 'undefined' && Season.current() || '';
const localChar = (i, n = i) => seasonNow() ? Costume.dress(baseChar(i), seasonNow(), n) : baseChar(i);   // özel günde güne göre giyinir (costumes.js)
// kıyafet sırası: maçın rastgele sayısı + masada aynı gruptaki (kadın/erkek) kaçıncı kişi
const lookOf = (bots, p, look) => { const f = b => Costume.isFem(baseChar(b)); return (look ?? bots.reduce((a, b) => a + b, 0)) + bots.slice(0, p).filter(b => f(b) === f(bots[p])).length; };
function baseChar(i) {
  const c = { ...CHARS[i] }, L = I18N.lang();
  if (L === 'tr') return c;
  if (NAMES[L]) c.name = NAMES[L][i];
  // başörtüsü Türkçe dışında: genç kadın uzun saçlı, yaşlı kadın topuzlu ve kır saçlı
  if (c.hair === 'scarf') { if (c.glasses) { c.hair = 'bun'; c.hc = '#cfc9c0'; } else { c.hair = 'long'; c.hc = '#7a4a2a'; } }
  Object.assign(c, (CULTURE[L] && CULTURE[L][i]) || {});                  // o kültürden gündelik aksesuar ve kıyafet
  if (L === 'zh' || L === 'ja') {                                         // Doğu Asya ten ve saç tonları (kır saçlar kalır)
    c.skin = EAST_SKIN[i % 3];
    if (!GREYS.includes(c.hc) && c.hc !== '#cfc9c0' && !['cap', 'beanie'].includes(c.hair)) c.hc = EAST_HAIR[i % 3];
    if (c.fc && !GREYS.includes(c.fc)) c.fc = EAST_HAIR[(i + 1) % 3];
  }
  return c;
}
const who = p => { const bots = S.bots || [0, 1, 2]; return localChar(bots[p - 1], lookOf(bots, p - 1, S.match && S.match.look)); };
// Ruh hali: 'happy' (güler), 'wink' (göz kırpar), 'sad' (üzülür), 'mad' (sinirlenir). ms=0: yeni oyuna kadar kalır.
const mood = [null, null, null, null], moodTmr = [];
function setMood(p, m, ms = 1800) {
  if (!p) return;
  mood[p] = m; clearTimeout(moodTmr[p]);
  applyMood(p);
  if (ms) moodTmr[p] = setTimeout(() => { mood[p] = null; applyMood(p); }, ms);
}
function applyMood(p) {
  const av = document.querySelector(`#${SEATS[p]} .avatar`); if (!av) return;
  av.classList.remove('happy', 'wink', 'mad', 'sad', 'bored');
  if (mood[p]) { void av.offsetWidth; av.classList.add(mood[p]); }        // aynı ifade tekrar gelirse animasyon yeniden oynasın
}
function resetMoods() { for (let p = 1; p < 4; p++) { mood[p] = null; misses[p] = 0; clearTimeout(moodTmr[p]); applyMood(p); } }
// ---- canlılık: rastgele aralıklı göz kırpma, sıradakine bakma, ara sıra göz kaçırma ----
const gfx = () => document.documentElement.dataset.gfx || 'good';          // low: canlılık döngüleri tamamen durur (CPU harcamaz)
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];                          // koltuk yönleri: 0 sen (alt), 1 sağ, 2 üst, 3 sol
const avatarOf = p => document.querySelector(`#${SEATS[p]} .avatar`);
function blink(av, ms) { av.classList.add('blink'); setTimeout(() => av.classList.remove('blink'), ms); }
function blinkLoop(p) {                                                   // her 2.4–6 sn'de bir, %20 ihtimalle çift kırpma
  setTimeout(() => {
    const av = avatarOf(p);
    if (av && !document.hidden && gfx() !== 'low') { blink(av, 140); if (Math.random() < 0.2) setTimeout(() => blink(av, 120), 300); }
    blinkLoop(p);
  }, 2400 + Math.random() * 3600);
}
[1, 2, 3].forEach(blinkLoop);
function look(p, x, y) { const av = avatarOf(p); if (av && !Emotes.busy(p)) { av.style.setProperty('--gx', `${x.toFixed(2)}px`); av.style.setProperty('--gy', `${y.toFixed(2)}px`); } }
function gaze() {                                                         // herkes sırası gelene bakar; sırası gelen eline bakar
  if (!S || gfx() === 'low') return;
  const q = S.over ? Math.max(0, S.winner) : S.turn;
  for (let p = 1; p < 4; p++) {
    if (follow[p] > Date.now()) continue;                                  // şu an fareyi izliyor
    if (q === p) { look(p, (Math.random() - 0.5) * 1.4, 1.1); continue; }
    let x = DIR[q][0] - DIR[p][0], y = DIR[q][1] - DIR[p][1];
    const l = Math.hypot(x, y) || 1; look(p, x / l * 1.4, y / l * 1.1);
  }
}
// ---- arada bir gözler fareyi takip eder: rastgele bir karakter 2.5–4.5 sn imleci izler ----
let mouse = null, mouseRaf = 0;
const follow = [0, 0, 0, 0];                                              // karakterin fareyi izlemeyi bırakacağı zaman
function lookAt(p) {
  const av = avatarOf(p); if (!av || !mouse) return;
  const r = av.getBoundingClientRect(), dx = mouse.x - (r.left + r.width / 2), dy = mouse.y - (r.top + r.height / 2);
  const l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 120);           // imleç yakındaysa gözler az kayar
  look(p, dx / l * 1.4 * k, dy / l * 1.1 * k);
}
document.addEventListener('pointermove', e => {
  mouse = { x: e.clientX, y: e.clientY };
  if (mouseRaf) return;
  mouseRaf = requestAnimationFrame(() => { mouseRaf = 0; const now = Date.now(); for (let p = 1; p < 4; p++) if (follow[p] > now) lookAt(p); });
}, { passive: true });
setInterval(() => {
  if (!S || document.hidden || gfx() === 'low' || !mouse || Math.random() > 0.35) return;
  const p = 1 + Math.floor(Math.random() * 3), ms = 2500 + Math.random() * 2000;
  follow[p] = Date.now() + ms; lookAt(p);
  setTimeout(() => { if (follow[p] <= Date.now()) gaze(); }, ms + 50);
}, 4000);
// ---- karaktere tıkla: sahneler emotes.js'te; buradan yalnız masa bilgisi verilir ----
Emotes.init({ seat: p => $(SEATS[p]), seatNo: id => SEATS.indexOf(id), who, gfx, season: seasonNow, ready: () => !!S, rest: gaze });
setInterval(() => {                                                       // kaçamak bakış
  if (!S || document.hidden || gfx() === 'low') return;                   // kaçamak bakış: Çok iyi'de sık, İyi'de seyrek, Düşük'te yok
  if (Math.random() > (gfx() === 'high' ? 0.3 : 0.15)) return;
  const p = 1 + Math.floor(Math.random() * 3), a = Math.random() * Math.PI * 2;
  look(p, Math.cos(a) * 1.4, Math.sin(a) * 1.1); setTimeout(gaze, 600 + Math.random() * 500);
}, 1700);
// Çektiği taş elini ne kadar iyileştirdi? (gain: gruplara oturan taş sayısındaki değişim)
//  büyük iyileşme ya da bitişe çok yakın: sevinir · işe yaramayan taş: bazen üzülür
//  istediği taş üst üste 3 kez gelmezse: kızar
const misses = [0, 0, 0, 0];
function react(p, gain, fromFloor) {
  if (gain >= 2 || (gain >= 1 && Okey.bestValue(S.hands[p], S.okey) >= 12)) { misses[p] = 0; setMood(p, 'happy', 2000); say(p, 'happy', 0.5); return; }
  if (gain >= 1) { misses[p] = 0; if (fromFloor || Math.random() < 0.4) setMood(p, 'wink', 1300); return; }
  if (++misses[p] >= 3) { misses[p] = 0; setMood(p, 'mad', 2200); say(p, 'mad', 0.7); return; }
  if (Math.random() < 0.45) { setMood(p, 'sad', 1800); say(p, 'sad', 0.35); }
}
// Konuşma balonu: duygunun yanında kısa bir cümle, masaya doğru. chance: söyleme olasılığı (her tepkide konuşmasın)
const sayTmr = [];
function say(p, mood, chance = 1) {
  if (!p || Math.random() > chance) return;
  const b = document.querySelector(`#${SEATS[p]} .bubble`); if (!b) return;
  b.textContent = I18N.t(`say_${mood}_${Math.floor(Math.random() * 3)}`);
  b.className = `bubble ${mood}`; void b.offsetWidth; b.classList.add('show');
  clearTimeout(sayTmr[p]); sayTmr[p] = setTimeout(() => b.classList.remove('show'), 1900);
}
// ---- sabırsızlık: sıra sendeyken hiçbir şey yapmadan beklersen botlar önce sıkılır, sonra sitem eder ----
// Süre, sıranın sana geçtiği andan ya da son hareketinden (tıklama, sürükleme, tuş) sayılır;
// taş dizerken kimse söylenmez. 6 sn: biri sıkılır · 12 sn: biri sitem eder · 20 sn: herkes kızar · sonra 15 sn'de bir söylenirler.
let turnAt = 0, lastAct = 0, nagStep = 0;
const busy = () => turning || (tut && tut.hold) || !!document.querySelector('.ladder-wrap, .rankup, .greet:not(.out)') || ['level-pick', 'settings', 'lang-first', 'stats'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, true));
function nagReset() { turnAt = lastAct = Date.now(); nagStep = 0; }
setInterval(() => {
  if (!S || S.over || S.turn !== 0 || document.hidden || busy() || tut) return;
  const idle = (Date.now() - Math.max(turnAt, lastAct)) / 1000;
  if (idle < 6) { nagStep = 0; return; }
  const bot = () => 1 + Math.floor(Math.random() * 3);
  if (nagStep === 0) { nagStep = 1; setMood(bot(), 'bored', 3000); }
  else if (nagStep === 1 && idle >= 12) { nagStep = 2; const p = bot(); setMood(p, 'bored', 3200); say(p, 'wait'); }
  else if (nagStep === 2 && idle >= 20) { nagStep = 3; for (let p = 1; p < 4; p++) setMood(p, p === 2 ? 'bored' : 'mad', 3000); say(bot(), 'wait'); }
  else if (nagStep >= 3 && idle >= 20 + (nagStep - 2) * 15) { nagStep++; const p = bot(); setMood(p, Math.random() < 0.5 ? 'mad' : 'bored', 2800); say(p, 'wait'); }
}, 1000);
// Boşta: arada bir biri gülümser ya da göz kırpar
setInterval(() => {
  if (!S || S.over || document.hidden || gfx() === 'low' || Math.random() > 0.35) return;
  const p = 1 + Math.floor(Math.random() * 3);
  if (!mood[p]) setMood(p, Math.random() < 0.5 ? 'wink' : 'happy', 1100);
}, 3500);
const $ = id => document.getElementById(id);
const prev = p => (p + 3) % 4, last = a => a[a.length - 1];

// ---- ıstaka: sabit yuva yok. Her insan taşının satırı (t.r: 0|1) ve satırdaki yeri (t.x: 0..COLS-1, taş genişliği
// biriminde, kesirli olabilir) var. İki taş üst üste binemez: bırakılan taş komşularını yana iter.
const SNAP = 0.35;                                                        // komşuya bu kadar yakın bırakılırsa bitişik yapış
const rowOf = r => S.hands[0].filter(t => t.r === r);
// t'yi (r, x) noktasına koyunca satırdaki taşların yeni yerleri: Map(taş -> x). Durumu değiştirmez.
function resolveRow(t, r, x) {
  x = Math.max(0, Math.min(COLS - 1, x));
  const others = rowOf(r).filter(o => o !== t);
  const near = (o, side) => side < 0 ? x - o.x - 1 : o.x - x - 1;
  for (const o of others) { if (near(o, -1) > 0 && near(o, -1) < SNAP) x = o.x + 1; else if (near(o, 1) > 0 && near(o, 1) < SNAP) x = o.x - 1; }
  const L = others.filter(o => o.x < x).sort((a, b) => b.x - a.x);
  const R = others.filter(o => o.x >= x).sort((a, b) => a.x - b.x);
  const pos = new Map([[t, x]]);
  let lim = x; for (const o of R) { lim = Math.max(o.x, lim + 1); pos.set(o, lim); }   // sağdakileri it
  lim = x; for (const o of L) { lim = Math.min(o.x, lim - 1); pos.set(o, lim); }       // soldakileri it
  const all = [...pos.keys()].sort((a, b) => pos.get(a) - pos.get(b));
  lim = COLS - 1; for (let i = all.length - 1; i >= 0; i--) { const v = Math.min(pos.get(all[i]), lim); pos.set(all[i], v); lim = v - 1; }   // taşan kenarları geri sıkıştır
  lim = 0; for (const o of all) { const v = Math.max(pos.get(o), lim); pos.set(o, v); lim = v + 1; }
  return pos;
}
function place(t, r, x) { for (const [o, v] of resolveRow(t, r, x)) { o.x = v; o.r = r; } }
// Hedef verilmezse ilk boş yere (önce üst satır) koy
function placeFree(t) {
  for (let r = 0; r < 2; r++) for (let x = 0; x < COLS; x++) if (!rowOf(r).some(o => o !== t && Math.abs(o.x - x) < 1)) return place(t, r, x);
  place(t, 1, COLS - 1);
}
function layout() { S.hands[0].forEach((t, i) => { t.r = i % 2; t.x = i >> 1; }); }
// Seri Diz / Çift Diz: grupları aralarında bir boşlukla soldan sağa yerleştir, sığmayan alt satıra geçer
function arrangeRack(mode) {
  const groups = Okey.arrange(S.hands[0], S.okey, mode), rest = groups.pop();
  const place = []; let row = 0, col = 0;
  for (const g of groups) {
    if (col + g.length > COLS) { row++; col = 0; }
    g.forEach(t => place.push([t, row, col++])); col++;
  }
  if (row === 0 && groups.length && rest && rest.length <= COLS) { row = 1; col = 0; }   // kalanlar alt sıraya
  // kalanlarda renkler arasına yarım taş boşluk (sığıyorsa): hazır grup yokken de dizildiği bir bakışta görülür
  const hue = t => Okey.isOk(t, S.okey) ? -1 : Okey.face(t, S.okey).c, cuts = (rest || []).filter((t, i) => i && hue(t) !== hue(rest[i - 1])).length, gap = col + (rest || []).length + cuts * 0.5 <= COLS ? 0.5 : 0;
  (rest || []).forEach((t, i) => { if (i && hue(t) !== hue(rest[i - 1])) col += gap; if (col > COLS - 1) { row++; col = 0; } place.push([t, row, col++]); });
  if (row > 1) return layout();                                           // sığmazsa (pratikte olmaz) düz diz
  for (const [t, r, x] of place) { t.r = r; t.x = x; }
}

// Her yeni maçta zorluk ve maç uzunluğu sorulur. cancelable=false: vazgeçilemez (ilk açılış, açık oyun silindi)
// "Başla" ile maç açılır. Zorluk ve uzunluk arttıkça LP artar (ayrıntı league.js'te).
let lastPick = { level: 'normal', len: 'classic' };
try { Object.assign(lastPick, JSON.parse(localStorage.getItem('okey.pick')) || {}); } catch (e) {}
function askLevel(cancelable) {
  const pick = { ...lastPick };
  const paint = () => {
    document.querySelectorAll('[data-level]').forEach(b => {
      b.classList.toggle('sel', b.dataset.level === pick.level);
    });
    document.querySelectorAll('[data-len]').forEach(b => b.classList.toggle('sel', b.dataset.len === pick.len));
  };
  paint();
  $('level-cancel').hidden = !cancelable;
  $('level-pick').hidden = false;
  return new Promise(res => {
    const done = v => { $('level-pick').hidden = true; document.removeEventListener('keydown', esc, true); res(v); };
    const esc = e => {
      if (document.querySelector('.rankup') || (e.key === 'Enter' && document.activeElement === $('level-cancel'))) return;   // kutlama üstteyken ve Vazgeç seçiliyken Enter maçı başlatmasın
      if (e.key === 'Escape' && cancelable) { e.stopPropagation(); done(null); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); $('level-start').click(); }
    };
    document.addEventListener('keydown', esc, true);
    document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { pick.level = b.dataset.level; paint(); });
    document.querySelectorAll('[data-len]').forEach(b => b.onclick = () => { pick.len = b.dataset.len; paint(); });
    $('level-start').onclick = () => {
      lastPick = { ...pick }; try { localStorage.setItem('okey.pick', JSON.stringify(lastPick)); } catch (e) {}
      done({ ...pick });
    };
    $('level-cancel').onclick = () => done(null);
  });
}
function stop() { clearTimeout(timer); cur = null; }                      // açık oyunu bırak (silinmeden önce)
// Yeni bir el dağıt: aynı maç, aynı rakipler; dağıtan (ilk atan) her elde sırayla değişir
function deal(level, bots, match) {
  const deck = Okey.newDeck();
  const ind = deck.splice(deck.findIndex(t => !t.fake), 1)[0];            // gösterge sahte okey olamaz
  const okey = { c: ind.c, n: ind.n % 13 + 1 };
  const starter = match.dealer;
  const hands = [0, 1, 2, 3].map(p => deck.splice(0, p === starter ? 15 : 14));
  S = { deck, hands, discards: [[], [], [], []], ind, okey, turn: starter, phase: 'discard', over: false, winner: null, level, bots, taken: [[], [], [], []], match };
  resetMoods(); setUndo(null); handMade = false; sel = null; shownResult = ''; resultHold = 0;
  layout();
}
// ---- yeni maça geçiş: sağdan kağıt gibi bir sayfa gelir (başlık + rastgele komik bir cümle), arkada el dağıtılır;
// sonra sağdan çuha renginde ikinci bir sayfa gelip onu örter ve sola kayarak oyun ekranını açar. Bu sırada botlar bekler.
let turning = false;
const PT_HOLD = 2600;                                                     // sahnelerin süresi (skin.css .k) buna göre
let lastLay = '';                                                        // geçişte bir önceki dizilim (tekrar etmesin)
function pageTurn(kind, info = {}) {
  turning = true;
  const el = document.createElement('div'), pickOf = a => a[Math.floor(Math.random() * a.length)];
  let lay; do lay = pickOf(['top', 'left', 'right', 'wide']); while (lay === lastLay); lastLay = lay;
  const day = DayScenes.has(seasonNow()) ? seasonNow() : null, q = info.q != null ? info.q : day ? DayScenes.pick(day) : Scenes.pick();   // sahne ve cümlesi birlikte gelir; özel günde günün kendi sahneleri (scenes-days.js)
  el.className = `page-turn pg-${pickOf(['felt', 'wood', 'paper'])} ln-${lay}`;
  // köşelerde düzgün dizilmiş birer per: aynı renkten sıralı üçlü ve üç renkten aynı sayı
  const T = (n, c, i) => `<span class="pt-tile" style="--i:${i};color:var(--c${c})">${n}<i></i></span>`;
  const n = 1 + Math.floor(Math.random() * 11), c = Math.floor(Math.random() * 4), m = 1 + Math.floor(Math.random() * 13);
  const deco = `<div class="pt-per a">${[0, 1, 2].map(i => T(n + i, c, i)).join('')}</div>${day ? DayScenes.corner(day) : `<div class="pt-per b">${[0, 1, 2].map(i => T(m, (c + i) % 4, i + 2)).join('')}</div>`}`;
  // karşına oturacak rakipler ve maç bilgisi
  const foes = (info.bots || []).map((b, i) => { const ch = localChar(b, lookOf(info.bots, i, info.look)); return `<span class="pt-foe"><span class="pt-face">${faceSVG(ch, 'pt' + i)}</span><b>${ch.name}</b></span>`; }).join('');
  const chips = [info.level && levelName(info.level), info.len && I18N.t('len_' + info.len)].filter(Boolean).map(x => `<span class="pt-chip">${x}</span>`).join('');
  el.innerHTML = `<div class="pt-page pt-a">${deco}<div class="pt-corner"><span class="pt-kicker">${I18N.t('pt_new')}</span>${chips}</div>` +
    `<div class="pt-text"><div class="pt-scene">${day ? DayScenes.html(day, q) : Scenes.html(q)}</div><p>${day ? DayScenes.text(day, q) : I18N.t('pt_q' + q)}</p>${foes ? `<div class="pt-foes">${foes}</div>` : ''}</div></div><div class="pt-page pt-b"></div>`;
  document.body.appendChild(el);
  el.getBoundingClientRect(); el.classList.add('in');                       // 1. sayfa sağdan gelir
  const covered = new Promise(r => setTimeout(r, 520));
  const reveal = () => {
    setTimeout(() => el.classList.add('b-in'), PT_HOLD);                     // cümle okunup sahnenin kapanışı izlenince 2. sayfa gelir
    setTimeout(() => el.classList.add('out'), PT_HOLD + 520);                // 2. sayfa sola kayıp oyunu açar
    setTimeout(() => { el.remove(); turning = false; }, PT_HOLD + 520 + 600);
  };
  return { covered, reveal };
}
async function newGame(cancelable = true, preset = null, kind = 'new') {
  const pick = preset || await askLevel(cancelable && !!cur);
  if (!pick || turning) return false;                                     // geçiş sürerken ikinci tık ikinci maç açmasın
  // geçiş: rehberde, düşük grafikte ve "hareketi azalt"ta yok (ilk yeni oyunda da var)
  const bots = pickBots(), look = Math.floor(Math.random() * 60);         // look: özel günlerde kimin ne giyeceği (maç boyunca aynı)
  const tr = !tut && gfx() !== 'low' && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? pageTurn(kind, { bots, look, level: pick.level, len: League.LENS[pick.len] ? pick.len : 'classic' }) : null;
  if (tr) await tr.covered;
  Tutorial.abort();                                                       // rehberin ortasında yeni maç: alıştırma bırakılır
  clearTimeout(timer); cur = null; sel = null;                            // eski oyunun bekleyen bot hamlesi/kaydı araya girmesin
  const len = League.LENS[pick.len] ? pick.len : 'classic', start = League.LENS[len].start;
  const match = { len, start, scores: [start, start, start, start], hand: 1, dealer: Math.floor(Math.random() * 4), done: false, last: null, lp: null, look };
  const taken = (await Store.list().catch(() => [])).map(sv => sv.name);   // liste okunamazsa geçiş kartı ekranda kalmasın
  deal(pick.level, bots, match);
  cur = { id: Store.newId(), name: Store.randomName(taken), created: Date.now() };
  Store.bg(Store.setCurrent(cur.id)); showTitle(); next();
  if (tr) { tr.reveal(); seatsIn(PT_HOLD + 700); }
  dealIn(tr ? PT_HOLD + 880 : 0);                                                  // taşlar sayfa çekilirken ıstakaya iner
  return true;
}
// Maç sürüyorsa sıradaki eli dağıt
function nextHand() {
  if (!S || !S.match || S.match.done || !S.over) return;
  const m = S.match; m.hand++; m.dealer = (m.dealer + 1) % 4; m.last = null;
  deal(S.level, S.bots, m); showTitle(); next(); dealIn();
}
function openSave(sv) {
  Tutorial.abort();                                                       // rehber açıkken kayıt yüklendiyse alıştırma bırakılır
  clearTimeout(timer); anim = null; sel = null;
  S = sv.state; cur = { id: sv.id, name: sv.name, created: sv.created };
  S.level = S.level || 'normal';                                          // zorluk eklenmeden önceki kayıtlar
  if (!Array.isArray(S.taken) || S.taken.length !== 4) S.taken = [[], [], [], []];   // kim yerden ne aldı (herkesin gördüğü bilgi)
  if (!Array.isArray(S.bots) || S.bots.length !== 3 || !S.bots.every(i => CHARS[i])) S.bots = pickBots();   // karakterler eklenmeden önceki kayıtlar
  const okMatch = m => m && League.LENS[m.len] && Array.isArray(m.scores) && m.scores.length === 4 && m.scores.every(Number.isFinite) && Number.isInteger(m.hand) && [0, 1, 2, 3].includes(m.dealer);
  if (!okMatch(S.match)) {                            // puanlı maç gelmeden önceki kayıtlar: Klasik maçın ilk eli
    const st = League.LENS.classic.start;
    S.match = { len: 'classic', start: st, scores: [st, st, st, st], hand: 1, dealer: S.turn, done: false, last: null, lp: null };
  }
  resetMoods(); setUndo(null); handMade = false; shownResult = ''; resultHold = 0;   // önceki elin bitiş efekti bu oyunu bekletmesin
  if (S.hands[0].some(t => t.x == null)) {                                // eski kayıt: 2×16 sabit hücre (t.s) düzeni
    if (S.hands[0].some(t => t.s == null)) layout();
    else S.hands[0].forEach(t => { t.r = t.s >= 16 ? 1 : 0; t.x = t.s % 16; delete t.s; });
  }
  Store.bg(Store.setCurrent(cur.id)); showTitle(); next();
}
// Kayıt: el sürerken ve maç sürerken (el bitmiş, "Sonraki El" bekleniyor olsa da) tutulur.
// Maç bitince tam kayıt silinir; özeti istatistiklerde kalır (biten oyunlar depolamada birikmesin).
const live = () => !!S && (!S.over || !!(S.match && !S.match.done));
function save() { return cur && S && !tut && live() ? Store.bg(Store.put({ ...cur, updated: Date.now(), state: S })) : Promise.resolve(); }
// El bitti: özeti istatistiklere ekle (el başına bir kez). Maç bittiyse tam kaydı sil.
function recordEnd() {
  if (!S || !S.over || S.recorded || !cur || tut) return;
  S.recorded = true;
  const l = S.match && S.match.last, fin = S.center && S.center[0], w = S.winner;
  const okey = l ? l.okey : !!(fin && Okey.isOk(fin, S.okey));
  const pairs = l ? l.pairs : !!(w >= 0 && fin && Okey.isPairHand(S.hands[w], S.okey));
  const how = w < 0 ? '' : okey && pairs ? 'both' : okey ? 'okey' : pairs ? 'pairs' : '';
  const kept = Store.addHistory({ t: Date.now(), lv: S.level || 'normal', w, who: w > 0 ? who(w).name : null, moves: S.moves || null, how, len: S.match ? S.match.len : null, pts: l ? l.pts : 0, mid: cur.id });
  if (!S.match || S.match.done) { const id = cur.id; Store.bg(kept.then(() => Store.remove(id)).then(() => Store.currentId()).then(c => c === id && Store.setCurrent(null))); } else Store.bg(kept);   // özet yazılmadan kayıt silinmez
}
// Açılışta: eski sürümlerden kalan bitmiş tam kayıtları özete çevir ve sil (süren maçın bitmiş eli dokunulmaz)
async function archiveFinished() {
  for (const sv of await Store.list()) {
    const st = sv.state; if (!st || !st.over || (st.match && !st.match.done)) continue;
    await Store.addHistory({ t: sv.updated || sv.created || Date.now(), lv: st.level || 'normal', w: st.winner ?? -1, who: null, moves: null, how: '' });
    await Store.remove(sv.id);
  }
}
function next() {
  clearTimeout(timer);
  const fx = animFin && S.center && S.center[0], okeyFin = !!(fx && Okey.isOk(fx, S.okey));
  if (fx) { resultHold = Date.now() + (gfx() === 'low' ? 300 : okeyFin ? 2700 : 1100); setTimeout(() => S && S.over && render(), resultHold - Date.now() + 30); }
  render(); anim = null; animFin = false; recordEnd(); save();
  if (fx) finishFX(okeyFin);   // önce özet (kayıtta "işlendi" işareti olsun), sonra kayıt
  if (S.over && S.match && S.match.done && !S.match.lp) awardLP();        // maç bitti: sıralama puanını bir kez işle
  if (S.turn === 0) nagReset();                                           // sabırsızlık sayacı sıranın başından başlar
  if (!S.over && S.turn !== 0) timer = setTimeout(botPlay, 750 + Math.random() * 650);   // düşünme süresi her hamlede biraz farklı
  Tutorial.tick();
}
function refresh() { render(); save(); }                                  // bot zamanlayıcısına dokunmadan çiz + kaydet
// at: {r, x} ıstakada bırakılan yer (yoksa ilk boş yer)
function toRack(t, at) { S.hands[0].push(t); if (at) place(t, at.r, at.x); else placeFree(t); }
function drawDeck(p, at) { const t = S.deck.pop(); if (p === 0) toRack(t, at); else S.hands[p].push(t); S.phase = 'discard'; }
function takeDiscard(p, at) {
  const t = S.discards[prev(p)].pop();
  if (S.taken) S.taken[p].push({ c: t.c, n: t.n, fake: t.fake });          // yerden alınan taş herkesin gözü önünde: botlar hatırlar
  if (p === 0) toRack(t, at); else S.hands[p].push(t);
  S.phase = 'discard';
}
function discard(p, i) {
  if (i < 0 || i >= S.hands[p].length) return false;                     // splice(-1) son taşı atardı
  const t = S.hands[p].splice(i, 1)[0];
  S.discards[p].push(t); anim = p; S.moves = (S.moves || 0) + 1;
  S.turn = (p + 1) % 4; S.phase = 'draw';
  // Deste bittiyse sıradaki oyuncu son atılan taşı yalnızca onunla bitirebiliyorsa alabilir; yoksa el berabere.
  if (!S.deck.length && Okey.findWin(S.hands[S.turn].concat(t), S.okey) < 0) { S.over = true; S.winner = -1; endHand(false); }
  return true;
}
// Eli bitir: kalan son taşı ortaya at. Oyun yalnızca bu hamleyle biter; atma alanına atmak asla bitirmez.
// pairs: el çift olarak bitti mi (puan iki katı)
function finish(p, i, pairs = false) {
  if (i < 0 || i >= S.hands[p].length) return false;
  S.center = [S.hands[p].splice(i, 1)[0]]; animFin = true; S.moves = (S.moves || 0) + 1;
  S.over = true; S.winner = p; endHand(pairs); return true;
}
// El bitti: bitiren dışındaki herkesin puanı düşer; biri 0'a inerse maç biter. Bir el yalnızca bir kez işlenir.
function endHand(pairs) {
  const m = S.match; if (!m || m.last) return;
  const fin = S.center && S.center[0], okeyThrow = !!(fin && Okey.isOk(fin, S.okey));
  const pts = S.winner >= 0 ? League.handPoints(okeyThrow, pairs) : 0;
  if (pts) for (let q = 0; q < 4; q++) if (q !== S.winner) m.scores[q] -= pts;
  m.last = { winner: S.winner, pts, okey: okeyThrow, pairs: !!pairs };
  if (Math.min(...m.scores) <= 0) m.done = true;
}
// Istakadaki taşları gruplara böl: aynı satırda birbirine değen (aralarında taş sığacak boşluk olmayan) taşlar bir grup
function rackGroups(tiles) {
  const g = []; let grp = null, pt = null;
  for (const t of [...tiles].sort((a, b) => a.r - b.r || a.x - b.x)) {
    if (grp && t.r === pt.r && t.x - pt.x < 1.5) grp.push(t); else g.push(grp = [t]);
    pt = t;
  }
  return g;
}
function flash(msg) {
  const go = document.createElement('span'); go.className = 'go'; go.textContent = msg; $('hint').replaceChildren(go);
  clearTimeout(hintTmr); hintTmr = setTimeout(() => { $('hint').innerHTML = hintHTML; }, 2600);
}
function humanFinish(idx) {
  if (idx < 0 || !S || S.over || S.turn !== 0 || S.phase !== 'discard') return false;
  if (!Tutorial.allows('finish')) return false;
  const t = S.hands[0][idx];
  const groups = rackGroups(S.hands[0].filter(x => x !== t));
  if (!Okey.rackWins(groups, S.okey)) { flash(I18N.t('not_arranged')); return false; }
  const pairs = groups.every(g => Okey.isPairs(g, S.okey)) && !groups.every(g => Okey.isGroup(g, S.okey));
  sel = null; finish(0, idx, pairs); next(); Tutorial.done('finish');
  for (let p = 1; p < 4; p++) setMood(p, 'mad', 0);                       // kaybedenler sinirli
  if (typeof Sound !== 'undefined') Sound.playDiscard();
  return true;
}
// ---- taş hareketleri: hepsi aynı FLIP yardımcısıyla. Taş eski yerinden (ve eski boyutundan) yeni yerine süzülür. ----
const EASE = 'cubic-bezier(.22, 1, .36, 1)';                                // hızlı çıkış, yumuşak oturma
function flip(el, from, { dur = 360, delay = 0, z = 10 } = {}) {
  if (!el || !from || document.documentElement.dataset.gfx === 'low') return;
  const to = el.getBoundingClientRect();
  const dx = (from.left - to.left) / zoom, dy = (from.top - to.top) / zoom, k = to.width ? from.width / to.width : 1;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(k - 1) < 0.01) return;
  el.style.transition = 'none';
  el.style.transformOrigin = '0 0';
  el.style.zIndex = z;
  el.style.transform = `translate(${dx}px, ${dy}px) scale(${k})`;
  el.getBoundingClientRect();                                             // başlangıç karesini sabitle
  el.style.transition = `transform ${dur}ms ${EASE} ${delay}ms`;
  el.style.transform = '';
  const done = () => { el.style.transition = ''; el.style.transformOrigin = ''; el.style.zIndex = ''; };
  el.addEventListener('transitionend', done, { once: true });
  setTimeout(done, dur + delay + 80);
}
// Bırakılan taş: elden çıktığı yerden, boyundan ve eğiminden tek bir yumuşak hareketle yerine iner (sıçrama ve yassılma yok)
const SOFT = 'cubic-bezier(.32, .72, .24, 1)';
function settle(el, from, rot = 0, big = 1.08) {
  if (!el || !from || calm()) return;
  const to = el.getBoundingClientRect(), dx = (from.left + from.width / 2 - to.left - to.width / 2) / zoom, dy = (from.top + from.height / 2 - to.top - to.height / 2) / zoom;
  el.style.zIndex = 20;
  const a = el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${big}) rotate(${rot}deg)` }, { transform: `translate(${dx * 0.12}px, ${dy * 0.12 - 3}px) scale(${1 + (big - 1) * 0.7}) rotate(${rot * 0.25}deg)`, offset: 0.55 }, { transform: 'none' }], { duration: 420, easing: SOFT });
  a.onfinish = a.oncancel = () => { el.style.zIndex = ''; };
}
const rackEl = id => document.querySelector(`#rack .t[data-id="${id}"]`);
// Çok taşı birlikte kaydır: önce tüm konumları oku, sonra tüm başlangıç dönüşümlerini yaz, tek reflow, tek karede başlat.
// (Taş taş okuyup yazmak her taşta düzeni yeniden hesaplatıp takılmaya yol açıyordu.)
function flipMany(items, dur = 380) {
  if (document.documentElement.dataset.gfx === 'low') return;
  const moves = [];
  for (const { el, from, delay = 0 } of items) {
    if (!el || !from) continue;
    const to = el.getBoundingClientRect();
    const dx = (from.left - to.left) / zoom, dy = (from.top - to.top) / zoom;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) moves.push({ el, dx, dy, delay });
  }
  if (!moves.length) return;
  for (const m of moves) { m.el.style.transition = 'none'; m.el.style.willChange = 'transform'; m.el.style.zIndex = 5; m.el.style.transform = `translate(${m.dx}px, ${m.dy}px)`; }
  requestAnimationFrame(() => requestAnimationFrame(() => {               // başlangıç karesi boyandıktan sonra başlat
    for (const m of moves) { m.el.style.transition = `transform ${dur}ms ${EASE} ${m.delay}ms`; m.el.style.transform = ''; }
    setTimeout(() => { for (const m of moves) { m.el.style.transition = ''; m.el.style.willChange = ''; m.el.style.zIndex = ''; } }, dur + 30 + Math.max(...moves.map(m => m.delay)));
  }));
}
// İniş: taş yerine varınca hafifçe yassılıp toparlanır (FLIP bittikten sonra, dönüşümler çakışmasın)
function land(el, delay = 0) {
  if (!el || gfx() === 'low') return;
  setTimeout(() => {
    el.classList.remove('land'); void el.offsetWidth; el.classList.add('land');
    el.addEventListener('animationend', () => el.classList.remove('land'), { once: true });
  }, delay);
}
// El dağıtılırken taşlar ıstakaya soldan sağa, sırayla iner
const calm = () => gfx() === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches;
function dealIn(delay = 0) {
  if (calm() || tut) return;
  document.querySelectorAll('#rack .rr').forEach((row, r) => [...row.children].sort((a, b) => a.offsetLeft - b.offsetLeft).forEach((el, i) =>
    el.animate([{ transform: 'translateY(-46px) rotate(-5deg)', opacity: 0 }, { transform: 'translateY(2px)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }],
      { duration: 380, delay: delay + r * 110 + i * 34, easing: EASE, fill: 'backwards' })));
}
// Bot taş çekerken: desteden (kapalı) ya da yerden (açık) alınan taş oyuncuya doğru gider
function ghostDraw(p, from, html) {
  const av = avatarOf(p); if (!from || !av || calm()) return;
  const to = av.getBoundingClientRect(), box = document.createElement('div'); box.innerHTML = html;
  const g = box.firstElementChild; g.classList.add('ghost');
  g.style.setProperty('--tw', `${from.width / zoom}px`); g.style.setProperty('--th', `${from.height / zoom}px`);
  g.style.left = `${from.left / zoom}px`; g.style.top = `${from.top / zoom}px`;
  document.body.appendChild(g);
  const dx = (to.left + to.width / 2 - from.left - from.width / 2) / zoom, dy = (to.top + to.height / 2 - from.top - from.height / 2) / zoom;
  const end = () => g.remove();
  g.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 10}px) scale(.8) rotate(6deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(.4)`, opacity: 0 }],
    { duration: 420, easing: 'cubic-bezier(.4, 0, .3, 1)' }).onfinish = end;
  setTimeout(end, 700);
}
function animateTileIn(drawnId, fromRect, rot) { const el = rackEl(drawnId); if (rot !== undefined) return settle(el, fromRect, rot); flip(el, fromRect, { dur: 400 }); land(el, fromRect ? 380 : 0); }
// Istakadaki taşların yerini değiştir (change), sonra hepsini soldan sağa küçük gecikmelerle yeni yerlerine kaydır
function animateRack(change) {
  const first = new Map();
  document.querySelectorAll('#rack .t[data-id]').forEach(el => first.set(+el.dataset.id, el.getBoundingClientRect()));
  change(); render();
  flipMany([...S.hands[0]].sort((a, b) => a.r - b.r || a.x - b.x).map((t, i) => ({ el: rackEl(t.id), from: first.get(t.id), delay: i * 12 })), 400);
  setTimeout(save, 450);                                                  // kayıt animasyonu bölmesin
}
// ---- dizilimi geri al: Seri/Çift Diz'den önceki yerler saklanır ----
let undoPos = null;
// ---- tamamlanan grup: per, seri ya da çift oluşunca taşları kısa bir parıltıyla belli olur (yalnız yeni oluşanlar) ----
const readyGroups = () => rackGroups(S.hands[0]).filter(g => Okey.isGroup(g, S.okey));
const markedGroups = () => {                                              // ıstakada işaretlenenler: perler; çifte gidildiği belliyse (4+) çiftler de
  const all = rackGroups(S.hands[0]), run = all.filter(g => Okey.isGroup(g, S.okey)), two = all.filter(g => g.length === 2 && Okey.isPairs(g, S.okey));
  return two.length >= 4 ? run.concat(two) : run;
};
const groupKey = g => g.map(t => t.id).sort((a, b) => a - b).join();
const groupKeys = () => new Set(readyGroups().map(groupKey));
function cheerGroups(had, delay = 0) {
  const fresh = readyGroups().filter(g => !had.has(groupKey(g))).map(g => g.map(t => t.id)); if (!fresh.length) return;
  setTimeout(() => fresh.forEach((ids, k) => ids.forEach((id, i) => {
    const el = rackEl(id); if (!el || el.classList.contains('lifted')) return;
    const g = document.createElement('u'); g.className = 'shine'; g.style.animationDelay = `${k * 90 + i * 35}ms`; el.append(g); setTimeout(() => g.remove(), 1100 + k * 90 + i * 35);
  })), delay);
}
function ripple(tiles) {                                                  // soldan sağa küçük dalga
  if (calm()) return;
  [...tiles].sort((a, b) => a.x - b.x).forEach((t, i) => { const el = rackEl(t.id); if (el) el.animate([{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 260, delay: i * 14, easing: 'ease-out' }); });
}
function setUndo(v) { undoPos = v; if ($('undo-arr')) $('undo-arr').hidden = !undoPos; }
function undoArrange() {
  if (!undoPos || !S || S.over) return;
  const snap = undoPos; setUndo(null); handMade = true;                  // geri dönülen düzen yine oyuncunun düzeni
  animateRack(() => {
    const fresh = [];
    for (const t of S.hands[0]) { const p = snap.get(t.id); if (p) { t.r = p.r; t.x = p.x; } else fresh.push(t); }
    for (const t of fresh) { t.r = -1; }                                  // dizdikten sonra gelen taşlar: eski düzende boş yere
    for (const t of fresh) placeFree(t);
  });
  if (typeof Sound !== 'undefined' && Sound.playArrange) Sound.playArrange(S.hands[0].length);   // geri dönüşte de aynı dizilme sesi
}
function humanDrawDeck(at, dropped, rot) {
  if (!Tutorial.allows('draw')) return render();
  const src = $('deck') || $('center');
  const fromRect = src ? src.getBoundingClientRect() : null;
  drawDeck(0, at);
  const drawn = last(S.hands[0]);
  next();
  if (drawn) animateTileIn(drawn.id, dropped || fromRect, rot);               // dropped: sürüklenip bırakılan taşın son yeri
  if (typeof Sound !== 'undefined') Sound.playDraw(dropped ? 0 : 0.3);
  Tutorial.done('draw');
}
function humanTakeDiscard(at, dropped, rot) {
  if (!Tutorial.allows('take')) return render();
  const src = document.querySelector('#d3 .t.top') || $('d3');
  const fromRect = src ? src.getBoundingClientRect() : null;
  takeDiscard(0, at);
  setMood(3, 'mad'); say(3, 'mad', 0.4);                                  // taşını kaptın
  const drawn = last(S.hands[0]);
  next();
  if (drawn) animateTileIn(drawn.id, dropped || fromRect, rot);
  if (typeof Sound !== 'undefined') Sound.playDraw(dropped ? 0 : 0.3);
  Tutorial.done('take');
}
function humanDiscard(idx, from, rot) {                                         // from: sürüklenip bırakıldığı yer (yoksa ıstakadaki yeri)
  if (idx < 0 || !S || S.turn !== 0 || S.phase !== 'discard') return false;
  const tileObj = S.hands[0][idx];
  if (!Tutorial.allows('discard', tileObj && tileObj.id)) { render(); return false; }
  const tileEl = tileObj ? rackEl(tileObj.id) : null;
  const fromRect = from || (tileEl ? tileEl.getBoundingClientRect() : null);
  sel = null;
  if (!discard(0, idx)) return false;
  next();
  const dEl = document.querySelector('#d0 .t.top');
  if (from) settle(dEl, from, rot); else { flip(dEl, fromRect, { dur: 340 }); land(dEl, 320); }
  if (typeof Sound !== 'undefined') Sound.playDiscard(0, from ? 0 : 0.28);
  Tutorial.done('discard');
  return true;
}
function botPlay() {
  if (busy()) { timer = setTimeout(botPlay, 500); return; }               // rehber, menü ya da istatistik açıkken bekle
  if (tut) return tutorialBot();
  const p = S.turn, h = S.hands[p], lv = S.level || 'normal';
  if (S.phase === 'draw') {
    const d = last(S.discards[prev(p)]);
    const before = Okey.handValue(h, S.okey);
    let fromFloor = false;
    const rectOf = q => { const e = document.querySelector(q); return e && e.getBoundingClientRect(); };
    const deckAt = rectOf('#deck'), floorAt = rectOf(`#d${prev(p)} .t.top`);
    if (d && (!S.deck.length || Okey.botTake(h, d, S.okey, lv))) {
      takeDiscard(p); fromFloor = true;
      if (prev(p) > 0 && Math.random() < 0.5) setMood(prev(p), 'mad', 1500);   // taşını kaptırdı
    } else drawDeck(p);
    ghostDraw(p, fromFloor ? floorAt : deckAt, fromFloor ? tileHTML(d, '') : '<div class="t back"></div>');
    react(p, Okey.bestValue(h, S.okey) - before, fromFloor);
  }
  const i = Okey.botDiscard(h, S.okey, lv, S.taken && S.taken[(p + 1) % 4]);   // sıradakinin topladığı taşlara yakın taş vermemeye çalışır
  const rest = h.filter((_, k) => k !== i);
  if (Okey.canWin(rest, S.okey)) {
    finish(p, i, Okey.isPairHand(rest, S.okey));                                        // çifte de dizilebiliyorsa bot çift ilan eder (daha çok puan)
    for (let q = 1; q < 4; q++) setMood(q, q === p ? 'happy' : 'mad', 0);   // kazanan güler, diğerleri sinirlenir
    say(p, 'happy');
  } else discard(p, i);   // bot eli bitirince son taşı ortaya atar
  if (typeof Sound !== 'undefined') Sound.playDiscard(p);
  lean(p);
  next();
}
// ---- profiller: taş atan masaya eğilir; maç başında oyuncular yerlerine oturur (ayrı translate/rotate: süren yüz hareketini bozmaz) ----
const LEAN = [null, [-7, 2, -5], [0, 7, 3], [7, 2, 5]];
function lean(p) {
  const av = LEAN[p] && avatarOf(p); if (!av || calm()) return;
  const [x, y, r] = LEAN[p];
  av.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${x}px ${y}px`, rotate: `${r}deg`, offset: 0.35 }, { translate: '0 0', rotate: '0deg' }], { duration: 380, easing: 'cubic-bezier(.3, 0, .2, 1)' });
}
function seatsIn(delay) {
  if (calm()) return;
  [3, 2, 1].forEach((p, i) => { const el = $(SEATS[p]); el.animate([{ opacity: 0, translate: `${-LEAN[p][0] * 3}px ${p === 2 ? -18 : 6}px` }, { opacity: 1, translate: '0 0' }], { duration: 360, delay: delay + [0, 70, 120][i], easing: 'cubic-bezier(.2, 0, 0, 1)', fill: 'backwards' }); });
}

// ---- çizim ----
function tileHTML(t, k, cls = '', sty = '') {
  const f = Okey.face(t, S.okey);
  return `<div class="t ${Okey.isOk(t, S.okey) ? 'ok' : ''} ${t.fake ? 'fake' : ''} ${cls}" ${k ? `data-k="${k}" data-id="${t.id}"` : ''} style="color:var(--c${f.c});${sty}">${t.fake ? '<span class="fk">★</span>' : t.n}<i></i></div>`;
}
let rackHTML = null;                                                      // ıstakanın son çizimi (null: yeniden çiz)
function render() {
  const me = S.hands[0], mine = S.turn === 0 && !S.over;
  const canDraw = mine && S.phase === 'draw', canDisc = mine && S.phase === 'discard';
  // Bitebiliyor musun? Okeyi atarak bitebiliyorsan parlayan taş okeydir ve kalp gibi atar ("beni at")
  const okWin = canDisc ? me.find(t => Okey.isOk(t, S.okey) && Okey.canWin(me.filter(x => x !== t), S.okey)) : null;
  setHype(!!okWin && !S.over && !tut);
  const w = okWin ? me.indexOf(okWin) : canDisc ? Okey.findWin(me, S.okey) : -1, wid = w >= 0 ? me[w].id : -1;
  for (const [id, p] of [['right', 1], ['top', 2], ['left', 3]]) {
    const thinking = S.turn === p && !S.over;
    const c = who(p), seat = $(id);
    if (seat.dataset.ch !== c.name + seasonNow()) {                                       // avatarı yalnızca karakter değişince yeniden çiz (göz kırpma animasyonu kesilmesin)
      seat.dataset.ch = c.name + seasonNow();
      seat.innerHTML = `<div class="avatar a${p}">${faceSVG(c, p)}</div><div class="plate"><b><span class="nm"></span><span class="pts"></span></b><small></small></div><div class="bubble" aria-live="polite"></div>`;
      applyMood(p);
    }
    seat.querySelector('.plate .nm').textContent = c.name;
    seat.querySelector('.plate .pts').textContent = S.match ? S.match.scores[p] : '';
    seat.querySelector('.plate small').innerHTML = thinking ? `<span class="dots">${I18N.t('thinking')}</span>` : I18N.t('tiles', { n: S.hands[p].length });
    $(id).classList.toggle('turn', S.turn === p && !S.over);
  }
  const fin = S.center && S.center[0];
  // Desteden kalan taşa göre yığın yüksekliği
  const layers = Math.min(5, Math.ceil(S.deck.length / 10)) - 1;          // her 10 taşta bir kat: azaldığı gözle görülür
  let under = ''; for (let k = layers; k >= 1; k--) under += `<div class="t back" style="transform:translate(${k * 0.8}px, ${-k * 2.6}px)"></div>`;
  // bitiş efekti oynarken orta alan yeniden çizilmez (çizilirse çarpma animasyonu baştan başlar)
  if (!(Date.now() < resultHold && document.querySelector('#center .pile.fin.slam'))) $('center').innerHTML =
    `<div class="felt"${S.over ? '' : ` data-turn="${S.turn}"`}><i class="edge e0"></i><i class="edge e1"></i><i class="edge e2"></i><i class="edge e3"></i>` +
      `<div class="pile"><div class="stack">${S.deck.length ? `${under}<div class="t back${canDraw ? ' glow' : ''}" id="deck"${canDraw ? ' data-k="deck" data-id="0"' : ''}></div><span class="count${S.deck.length <= 10 ? ' few' : ''}">${S.deck.length}</span>` : '<div class="dz"></div>'}</div><span class="label">${I18N.t('deck_label')}</span></div>` +
      `<div class="pile ind" title="${I18N.t('ind_tip')}">${tileHTML(S.ind)}<span class="label">${I18N.t('okey_label')}: <b style="color:var(--c${S.okey.c})">${S.okey.n}</b></span></div>` +
      (fin ? `<div class="pile fin${animFin ? ' slam' : ''}${Okey.isOk(fin, S.okey) ? ' okey' : ''}">${animFin ? '<i class="ring r1"></i><i class="ring r2"></i><i class="dust"></i>' : ''}${tileHTML(fin, '', animFin ? 'slam' : '', `--fx:${FIN[S.winner][0]}px;--fy:${FIN[S.winner][1]}px`)}<span class="label">${I18N.t('finish_label')}</span></div>` : '') +
    `</div>`;
  for (let p = 0; p < 4; p++) {
    const d = last(S.discards[p]), can = canDraw && p === 3;
    $('d' + p).innerHTML = d ? tileHTML(d, can ? 'disc' : '', 'top ' + (can ? 'glow ' : '') + (anim === p ? 'fly' : ''), `--fx:${FLY[p][0]}px;--fy:${FLY[p][1]}px`) : '';
  }
  $('d0').classList.toggle('on', canDisc); $('center').classList.toggle('call', !!okWin);   // okeyle bitebilirken orta alan taşı çağırır
  if (S.over) $('lamp').removeAttribute('data-turn'); else $('lamp').dataset.turn = S.turn;      // lamba sırası gelene kayar
  for (let p = 0; p < 4; p++) $('d' + p).classList.toggle('many', S.discards[p].length > 1);
  const ready = new Set(markedGroups().flat().map(t => t.id));
  let r = '';
  for (let row = 0; row < 2; row++) {
    r += `<div class="rr" data-r="${row}">`;
    for (const t of me.filter(x => x.r === row)) r += (okWin && t === okWin ? `<div class="ok-aura" style="left:calc(var(--cw) * ${+t.x.toFixed(3)})"><b></b><i></i><i></i><i></i><i></i><em>OKEY</em></div>` : '') + tileHTML(t, 'rack', (t.id === wid || (tut && tut.step === 3 && t.id === tut.junk) ? 'win ' : '') + (okWin && t === okWin ? 'beat ' : '') + (ready.has(t.id) ? 'grp ' : ''), `left:calc(var(--cw) * ${+t.x.toFixed(3)})`);
    r += '</div>';
  }
  // Istaka yalnız gerçekten değiştiyse yeniden çizilir: bot oynarken süren kayma kesilmez, basılı taşın tıklaması kaybolmaz
  if (r !== rackHTML) { $('rack').innerHTML = r; rackHTML = r; }
  document.querySelectorAll('#rack .t').forEach(el => el.classList.toggle('sel', +el.dataset.id === sel));
  if (drag && drag.live) {                                                // sürüklerken bot oynayıp masa yeniden çizildiyse
    const el = document.querySelector(`[data-k="${drag.k}"][data-id="${drag.id}"]`);
    if (el) { el.classList.add('lifted'); drag.el = el; }
    if (drag.at) preview(drag.k === 'rack' ? me.find(x => x.id === drag.id) : null, drag.at);
  }
  const hint = S.over ? '' : canDraw ? I18N.t('hint_draw') : canDisc ? I18N.t(okWin ? 'hint_okey' : w >= 0 ? 'hint_win' : 'hint_disc')
    : I18N.t('hint_bot', { name: who(S.turn).name });
  const keys = kb && mine && !tut ? (canDraw ? [['1', 'kb_deck'], ...(S.discards[3].length ? [['2', 'kb_left']] : [])] : [['←→', 'kb_pick'], ['3', 'kb_disc'], ['4', 'kb_fin']]) : null;   // klavyeyle oynayana tuşlar
  hintHTML = keys ? `<span class="go">${keys.map(([k, t]) => `<kbd>${k}</kbd> ${I18N.t(t)}`).join(' ')}</span>` : hint ? `<span class="${mine ? 'go' : ''}">${hint}</span>` : '';
  $('hint').innerHTML = hintHTML; $('hint').title = hint || '';         // uzun dillerde tek satıra sığmazsa üstüne gelince tamamı
  gaze();
  if ($('pts-chip')) { $('pts-chip').hidden = !S.match; if (S.match) $('pts-chip').querySelector('b').textContent = S.match.scores[0]; }   // puan: sol üstte, göze batmadan
  renderRank();
  const hold = Date.now() < resultHold;                                    // bitiş efekti oynarken sonuç ekranı bekler
  $('result').hidden = !S.over || !!tut || hold;                           // alıştırmada tebrik rehber kartında
  if (S.over && !tut) renderResult(); else shownResult = '';
}

// Okeyle bitebilirken müzik heyecanlı bölüme geçer; durum bitince (okey efekti de görünsün diye) biraz sonra normale döner
let hypeOn = false, hypeOff = null;
function setHype(on) {
  if (typeof Music === 'undefined' || !Music.setHype) return;
  if (on) { clearTimeout(hypeOff); hypeOff = null; if (!hypeOn) { hypeOn = true; Music.setHype(true); } }
  else if (hypeOn && !hypeOff) hypeOff = setTimeout(() => { hypeOn = false; hypeOff = null; Music.setHype(false); }, 2600);
}

// ---- bitiş efekti: taş masaya vurulur ve masa bunu hisseder: diğer taşlar, oyuncular ve ıstaka, vuruşun uzaklığına göre
// sırayla zıplar. Okeyle bitince taş daha yükseğe kalkar, masa kararır, O-K-E-Y taşları tek tek masaya çakılır.
const HIT = okey => (okey ? 640 : 470);                                    // taşın masaya değdiği an (ms); CSS'teki tile-slam ile aynı
function hop(cx, cy, at, power) {                                          // vuruşun dalgası
  const els = [...document.querySelectorAll('#table .dz .t, #table .seat, #center .pile:not(.fin), #rack .t')];
  for (const el of els) {
    const r = el.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) / zoom;
    const h = power * Math.max(0.25, 1 - d / 620), tilt = (r.left + r.width / 2 < cx ? -1 : 1) * h * 0.22;
    el.animate([{ translate: '0 0', rotate: '0deg', easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `0 ${-h}px`, rotate: `${tilt}deg`, offset: 0.32, easing: 'cubic-bezier(.6,0,.9,.5)' },
      { translate: '0 0', rotate: '0deg', offset: 0.66, easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `0 ${-h * 0.2}px`, rotate: '0deg', offset: 0.82, easing: 'cubic-bezier(.6,0,.9,.5)' }, { translate: '0 0', rotate: '0deg' }],
      { duration: 420 + h * 6, delay: at + d * 0.32 });
  }
}
function finishFX(okey) {
  const low = gfx() === 'low', at = low ? 0 : HIT(okey);
  if (typeof Sound !== 'undefined' && Sound.playSlam) setTimeout(() => Sound.playSlam(okey), Math.max(0, at - 15));
  if (low || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tbl = $('table'), pile = document.querySelector('#center .pile.fin'), tile = pile && pile.querySelector('.t');
  if (!tile) return;
  // taş henüz havada (transform): yerleşim konumunu kullan. Ekran pikseli → masa pikseli: ayrı pencerede masa ölçekli (zoom)
  const a = tbl.getBoundingClientRect(), b = pile.getBoundingClientRect();
  const x = (b.left + b.width / 2 - a.left) / zoom, y = (b.top - a.top) / zoom + tile.offsetTop + tile.offsetHeight / 2;
  hop(a.left + x * zoom, a.top + y * zoom, at, okey ? 17 : 7);
  tbl.animate([{ transform: 'none' }, { transform: `translateY(${okey ? 7 : 3}px)`, offset: 0.18 }, { transform: `translateY(${okey ? -2.5 : -1}px)`, offset: 0.5 }, { transform: 'none' }], { duration: okey ? 420 : 300, delay: at, easing: 'ease-out' });
  endFX(x, y, at, okey);
}
// Özel günlerde bitişin parçaları ve hareketi o güne göre değişir. c: ışın ve halkaların iki rengi; move: parçaların uçuşu
// burst saçılıp düşer · float yukarı süzülür (balon, fener) · drift salınarak iner (kar, yaprak) · fly dört yana uçar (yarasa); fire: havai fişek
const ENDING = {
  yilbasi: { c: ['#dcecf2', '#8fc3d6'], move: 'drift' }, ramazan: { c: ['#ffe2a0', '#c9a0e0'], move: 'float' }, seker: { c: ['#ffd9e0', '#f0a0b4'], move: 'burst' },
  kurban: { c: ['#fff0c0', '#c8d08a'], move: 'burst' }, nisan23: { c: ['#ffe59a', '#8fd0ea'], move: 'float' }, mayis19: { c: ['#ffe0b0', '#8ad0d6'], move: 'burst', fire: 1 },
  agustos30: { c: ['#ffe29a', '#e0a860'], move: 'burst', fire: 1 }, ekim29: { c: ['#ffdf9a', '#ff9d8c'], move: 'burst', fire: 1 }, hidirellez: { c: ['#ffe8a8', '#f0a8b8'], move: 'drift' },
  cadilar: { c: ['#ffc070', '#b890d8'], move: 'fly' }, sevgililer: { c: ['#ffdcd4', '#f08a9a'], move: 'drift' }, kasim10: { calm: 1 },
};
const dayBits = day => day ? Season.bits(day) : [];
function endFX(x, y, at, okey) {
  const day = seasonNow(), E = ENDING[day] || {}, art = dayBits(day), tbl = $('table');
  if (!okey && (!art.length || E.calm)) return;                            // sıradan günde okeysiz bitiş sade kalır
  const fx = document.createElement('div'); fx.className = `okey-fx${okey ? '' : ' mini'}${E.calm ? ' calm' : ''}`;
  fx.style.setProperty('--x', `${x.toFixed(0)}px`); fx.style.setProperty('--y', `${y.toFixed(0)}px`); fx.style.setProperty('--hit', `${at}ms`);
  if (E.c) { fx.style.setProperty('--e1', E.c[0]); fx.style.setProperty('--e2', E.c[1]); }
  const fire = okey && E.fire ? `<div class="ofx-fire">${[[16, 30, 0], [84, 26, 1], [30, 70, 2], [72, 68, 3], [50, 18, 4]].map(([l, t, k]) => `<b style="left:${l}%;top:${t}%;--k:${k}">${Array.from({ length: 14 }, (_, q) => `<i style="--r:${(q * 360 / 14).toFixed(1)}deg"></i>`).join('')}</b>`).join('')}</div>` : '';
  const word = `<div class="ofx-word" aria-label="OKEY">${[...'OKEY'].map((c, k) => `<i style="--k:${k};color:var(--c${[3, 1, 0, 2][k]})">${c}</i>`).join('')}</div>`;
  const stars = `<div class="ofx-stars">${Array.from({ length: 14 }, (_, i) => `<i style="left:${4 + (i * 29) % 93}%;top:${6 + (i * 47) % 78}%;--s:${10 + (i * 7) % 14}px;--k:${i}"></i>`).join('')}</div>`;
  fx.innerHTML = !okey ? '<div class="ofx-wave w2"></div><div class="ofx-bits"></div>' : E.calm ? `<div class="ofx-dim"></div>${word}`
    : `<div class="ofx-dim"></div><div class="ofx-sun"></div><div class="ofx-wave"></div><div class="ofx-wave w2"></div><div class="ofx-wave w3"></div>${fire}<div class="ofx-bits"></div>${stars}${word}`;
  tbl.insertBefore(fx, null);
  // masadan fırlayan parçalar: gerçek atış eğrisi (yatay hız sabit, yerçekimi aşağı çeker); özel günde günün süsleri, üçte biri taş
  const bits = fx.querySelector('.ofx-bits'), n = okey ? 28 : 14;
  for (let i = 0; bits && i < n; i++) {
    const e = document.createElement('i'), dayBit = art.length && (!okey || i % 3), coin = !dayBit && !art.length && i % 3 === 0, dir = (i / (n - 1) - 0.5) * 2, mv = dayBit ? E.move : 'burst', rnd = Math.random, spin = (rnd() * 2 - 1) * (mv === 'burst' ? 540 : 60), kf = [];
    const vx = dir * (210 + rnd() * 90), vy = -(330 + rnd() * 210) * (1 - Math.abs(dir) * 0.35), a = i * 2.399, T = mv === 'burst' ? 1.25 : 2.1, sz = .8 + rnd() * .5;
    e.className = dayBit ? 'day' : coin ? 'coin' : '';
    if (dayBit) e.innerHTML = art[i % art.length]; else if (!coin) { e.textContent = 1 + Math.floor(rnd() * 13); e.style.color = `var(--c${i % 4})`; }
    bits.appendChild(e);
    for (let q = 0; q <= 12; q++) {
      const s = q / 12 * T, u = q / 12, o = 1 - Math.pow(1 - u, 3); let X, Y;
      if (mv === 'float') { X = dir * 330 * o + Math.sin(u * 7 + i) * 12; Y = 60 * o - (170 + (i * 53) % 190) * u * u * 1.5; }
      else if (mv === 'drift') { X = dir * 340 * o + Math.sin(u * 6 + i) * 20; Y = -(70 + (i * 41) % 110) * Math.sin(Math.min(1, u * 2.2) * Math.PI / 2) + 230 * Math.max(0, u - .3) * Math.max(0, u - .3) * 1.6; }
      else if (mv === 'fly') { X = Math.cos(a) * 400 * u; Y = Math.sin(a) * 230 * u - Math.sin(u * 14 + i) * 12; }
      else { X = vx * s; Y = vy * s + 460 * s * s; }
      kf.push({ transform: `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px) rotate(${(spin * s).toFixed(0)}deg) scale(${(dayBit ? sz * Math.min(1, .3 + u * 5) : 1).toFixed(2)})`, opacity: u < .7 ? 1 : (1 - u) / .3 });
    }
    e.animate(kf, { duration: T * 1000, delay: at + rnd() * (mv === 'burst' ? 60 : 160) }); e.style.opacity = 0;   // vuruştan önce ve sonra görünmez
  }
  if (okey && typeof Sound !== 'undefined') {
    if (Sound.playClick) [0, 1, 2, 3].forEach(k => setTimeout(() => Sound.playClick(), at + 330 + k * 110));   // harf taşları tek tek
    if (!E.calm && Sound.playOkey) setTimeout(() => Sound.playOkey(), at + 60);
    if (!E.calm && Sound.playLeagueUp) setTimeout(() => Sound.playLeagueUp(), at + 760);
  }
  setTimeout(() => fx.remove(), 2900);
}
// test modu: günün bitiş efektini masada oynatır (oyuna dokunmaz)
function previewEnd(okey) { const t = $('table'); if (S && !turning && !document.querySelector('.okey-fx')) endFX(t.offsetWidth / 2, t.offsetHeight * .47, 120, okey); }
// sonuç kartının tepesinde günün süsü ve dileği; maçı kazandıysa kartın arkasından günün parçaları süzülür
function dayResult(card, won, first) {
  const box = $('result'), day = seasonNow(), art = dayBits(day), E = ENDING[day] || {}; box.querySelectorAll('.res-fall').forEach(e => { if (first || e.dataset.day !== day) e.remove(); });   // LP yazılınca kart yeniden çizilir: süzülenler sürsün
  if (!day) return;
  card.insertAdjacentHTML('afterbegin', `<div class="res-day">${E.calm ? '' : `<i>${art[1 % art.length]}</i>`}<i class="mid">${Season.mark(day)}</i>${E.calm ? '' : `<i>${art[1 % art.length]}</i>`}<span>${Season.hello(day)}</span></div>`);
  if (!won || !first || E.calm || gfx() === 'low') return;
  const f = document.createElement('div'); f.className = 'res-fall' + (E.move === 'float' ? ' up' : ''); f.setAttribute('aria-hidden', 'true'); f.dataset.day = day;
  f.innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 98}%;--d:${(i * .17).toFixed(2)}s;--t:${(3 + (i * 7) % 5 * .35).toFixed(2)}s;--z:${(.7 + (i * 3) % 5 * .13).toFixed(2)};--r:${(i % 2 ? 1 : -1) * (20 + i * 5)}deg">${art[i % art.length]}</i>`).join(''); box.insertBefore(f, card);
}

// ---- el ve maç sonu ekranı ----
const finKey = l => !l || l.winner < 0 ? 'fin_draw' : l.pairs && l.okey ? 'fin_both' : l.pairs ? 'fin_pairs' : l.okey ? 'fin_okey' : 'fin_normal';
function standings(final) {
  const m = S.match, order = [0, 1, 2, 3].sort((a, b) => m.scores[b] - m.scores[a] || a - b);
  return `<div class="standings">${order.map(p => {
    const lost = m.last && m.last.pts && m.last.winner !== p ? m.last.pts : 0, pct = Math.max(0, m.scores[p]) / m.start * 100;
    const av = p ? faceSVG(who(p), 'r' + p) : League.emblem(League.rankOf(LG.lp));
    return `<div class="st-row${p === 0 ? ' me' : ''}${m.last && m.last.winner === p ? ' won' : ''}${m.scores[p] <= 0 ? ' out' : ''}">` +
      (final ? `<span class="st-place">${I18N.t('place_n', { n: League.placeOf(m.scores, p) })}</span>` : '') +
      `<span class="st-av${p ? '' : ' em'}">${av}</span><b>${p ? who(p).name : I18N.t('you')}</b>` +
      `<span class="st-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="st-pts">${m.scores[p]}</span>` +
      `<span class="st-d">${lost ? '−' + lost : ''}</span></div>`;
  }).join('')}</div>`;
}
document.addEventListener('seasonchange', () => { if (S) render(); });
function renderResult() {
  const m = S.match, l = m && m.last;
  const key = [cur && cur.id, m && m.hand, m && m.done, !!(m && m.lp), I18N.lang(), seasonNow()].join('|');
  if (key === shownResult) return;
  const first = !shownResult.startsWith([cur && cur.id, m && m.hand, m && m.done].join('|'));   // bu el için ilk çizim mi (animasyonlar yalnızca bir kez)
  shownResult = key;
  const card = $('result').querySelector('.card');
  if (!m) { card.innerHTML = ''; $('result').querySelectorAll('.res-fall').forEach(e => e.remove()); return; }
  const who0 = l && l.winner > 0 ? who(l.winner).name : '';
  const title = !l || l.winner < 0 ? I18N.t('hand_draw') : l.winner === 0 ? I18N.t('hand_you') : I18N.t('hand_bot', { name: who0 });
  const sub = I18N.t(finKey(l)) + (l && l.pts ? ' · ' + I18N.t('others_lose', { n: l.pts }) : '');
  if (!m.done) {
    card.className = 'card res-card';
    card.innerHTML = `<div class="res-kicker">${I18N.t('hand_n', { n: m.hand })} · ${I18N.t('len_' + m.len)}</div>` +
      `<div id="res-title">${title}</div><div id="res-sub">${sub}</div>${standings(false)}` +
      `<div class="res-btns"><button class="btn primary" data-res="next">${I18N.t('next_hand')}</button></div>`;
  } else {
    const place = League.placeOf(m.scores, 0);
    card.className = 'card res-card final p' + place;
    card.innerHTML = `<div class="res-kicker">${I18N.t('match_over')} · ${levelName(S.level)} · ${I18N.t('len_' + m.len)}</div>` +
      `<div class="res-head"><span class="res-place">${I18N.t('place_n', { n: place })}</span><div><div id="res-title">${place === 1 ? I18N.t('match_win') : I18N.t('match_place', { n: place })}</div><div id="res-sub">${title} · ${sub}</div></div></div>` +
      standings(true) +
      `<div class="lp-box"><span class="lp-em"></span><div class="lp-main"><div class="lp-row"><b class="lp-delta"></b><span class="lp-rank"></span></div><div class="lp-bar"><i></i></div><small class="lp-goal"></small></div></div>` +
      `<div class="res-btns"><button class="btn primary" data-res="new">${I18N.t('new_match')}</button></div>`;
    if (m.lp) { showLP(m.lp, freshLP === m.lp); freshLP = null; }
  }
  if (first && l && l.pts && gfx() !== 'low') card.querySelectorAll('.st-d').forEach((d, i) => { if (d.textContent) d.style.animationDelay = `${0.25 + i * 0.06}s`; });
  dayResult(card, m.done ? League.placeOf(m.scores, 0) === 1 : l && l.winner === 0, first);
  card.classList.toggle('anim', first);
}
// Sıralama puanı kutusu: LP sayacı ve ilerleme çubuğu dolar; rütbe atladıysa kutlama açılır
function showLP(r, animate) {
  const box = $('result').querySelector('.lp-box'); if (!box) return;
  const before = r.before, after = r.after, R0 = League.rankOf(before), R1 = League.rankOf(after);
  const setRank = lp => {
    const k = League.rankOf(lp);
    box.querySelector('.lp-em').innerHTML = League.emblem(k);
    box.querySelector('.lp-rank').textContent = `${League.rankName(k)} · ${lp} LP`;
  };
  const goal = League.nextGoal(after, S.level, S.match.len);
  box.querySelector('.lp-goal').textContent = goal ? I18N.t('to_next', { n: goal.need }) + ' · ' + I18N.t('next_goal', { level: levelName(S.level), len: I18N.t('len_' + S.match.len), k: goal.wins }) : I18N.t('max_rank');
  const delta = box.querySelector('.lp-delta'), bar = box.querySelector('.lp-bar i');
  const sign = r.delta > 0 ? '+' : r.delta < 0 ? '−' : '±';
  delta.classList.toggle('neg', r.delta < 0);
  if (!animate || gfx() === 'low') {
    setRank(after); delta.textContent = `${sign}${Math.abs(r.delta)} LP`; bar.style.width = (League.progress(after) * 100).toFixed(1) + '%';
    return;
  }
  setRank(before); bar.style.transition = 'none'; bar.style.width = (League.progress(before) * 100).toFixed(1) + '%';
  const t0 = performance.now(), D = 1100;
  const step = now => {
    if (!box.isConnected) return;
    const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
    delta.textContent = `${sign}${Math.round(Math.abs(r.delta) * e)} LP`;
    const lp = Math.round(before + (after - before) * e), rk = League.rankOf(lp);
    // rütbe değişecekse çubuk taşar (yükseliş) ya da boşalır (düşüş); yeni rütbe ekranından sonra yeniden dolar
    bar.style.width = (rk > R0 ? 100 : rk < R0 ? 0 : League.progress(lp) * 100).toFixed(1) + '%';
    box.querySelector('.lp-rank').textContent = `${League.rankName(R0)} · ${lp} LP`;
    if (k < 1) return requestAnimationFrame(step);
    const after2 = () => { setRank(after); bar.style.width = '0%'; requestAnimationFrame(() => { bar.style.transition = ''; bar.style.width = (League.progress(after) * 100).toFixed(1) + '%'; }); renderRank(); };
    if (R1 > R0) { box.classList.add('burst'); setTimeout(() => League.celebrate(R0, R1).then(after2), 450); }        // rütbe atladı: kutlama
    else if (R1 < R0) { box.classList.add('sink'); setTimeout(() => League.demote(R0, R1).then(after2), 450); }        // rütbe düştü
    else setRank(after);
  };
  const wait = Math.max(0, resultHold - Date.now()) + 650;                 // bitiş efekti sürerken değil, sonuç ekranı açılınca
  setTimeout(() => { bar.style.transition = ''; requestAnimationFrame(step); }, wait);
  if (typeof Sound !== 'undefined' && Sound.playTally && r.delta > 0) setTimeout(() => Sound.playTally(), wait);
}
// Maç bitince sıralamaya göre LP verilir (maç başına bir kez; kayıtla birlikte saklanır)
async function awardLP() {
  const m = S.match, mine = S; if (!m || !m.done || m.lp || awarding === m) return;
  awarding = m;                                                           // aynı maç iki kez işlenmesin (kayda yazılmaz)
  try {
    const lg = await League.read();                                       // okunamazsa hata verir, rütbenin üstüne yazılmaz
    if (S !== mine || m.lp) return;
    const place = League.placeOf(m.scores, 0), R0 = League.rankOf(lg.lp), delta = League.lpFor(S.level, m.len, place, R0);
    const before = lg.lp, after = League.addLP(before, delta);
    lg.lp = after; lg.matches++; if (place === 1) lg.firsts++; lg.peak = Math.max(lg.peak || 0, League.rankOf(after));
    m.lp = { place, delta: after - before, raw: delta, before, after };     // yazmadan önce işaretle: beklerken ikinci kez girilmesin
    try { await League.save(lg); } catch (e) { m.lp = null; throw e; }
    LG = lg;
    Store.bg(Store.addMatch({ t: Date.now(), lv: mine.level, len: m.len, place, lp: after - before, after, hands: m.hand, scores: m.scores.slice() }));
    if (S === mine) { freshLP = m.lp; render(); }
  } catch (e) { console.error(e);
  } finally { if (awarding === m) awarding = null; }                        // depolama hatasında takılı kalmasın
}
// Üst çubuktaki rütbe: simge + ad, altında LP ve sonraki eşik
let rankShown = -1;
function renderRank() {
  const b = $('rank-btn'); if (!b) return;
  const k = League.rankOf(LG.lp);
  if (rankShown !== k) { rankShown = k; b.querySelector('.rb-em').innerHTML = League.rankIcon(k); }
  const next = League.RANKS[k + 1];
  b.querySelector('.rb-name').textContent = League.rankName(k);
  b.querySelector('.rb-lp').textContent = next == null ? `${LG.lp} LP` : `${LG.lp} / ${next} LP`;
  b.title = `${League.rankName(k)} · ${LG.lp} LP`;
}

// Üst çubukta üstüne gelinen öğenin vurgu zemini
{
  const bar = $('top-bar'), hl = bar.querySelector('.nav-hl');
  const off = () => hl.classList.remove('on');
  bar.addEventListener('pointerover', e => {
    const n = e.target.closest('.nv, .btn.icon');
    if (!n || n.id === 'pts-chip') return off();
    hl.style.width = `${n.offsetWidth}px`; hl.style.transform = `translateX(${n.offsetLeft}px)`; hl.classList.add('on');
  });
  bar.addEventListener('pointerleave', off);
}

// ---- sürükle-bırak: sol tıkla tutulan taş imleçle birlikte gider, ıstakadaki taşlar canlı olarak yer açar ----
let justDragged = false;
function rackTarget(e, grabX) {                                           // imleç ıstakanın neresinde? {r, x} ya da null
  const rk = $('rack').getBoundingClientRect(), pad = 24;
  if (e.clientX < rk.left - pad || e.clientX > rk.right + pad || e.clientY < rk.top - pad * 2 || e.clientY > rk.bottom + pad) return null;
  const rows = [...document.querySelectorAll('#rack .rr')].map(el => el.getBoundingClientRect());
  const r = Math.abs(e.clientY - (rows[0].top + rows[0].bottom) / 2) <= Math.abs(e.clientY - (rows[1].top + rows[1].bottom) / 2) ? 0 : 1;
  // taşın ortasından ölçülür: eğik ıstakada sıranın üstü altından biraz dar (kutu alt kenarı verir, taşın ortası %0,8 içeride)
  const box = rows[r], unit = box.width * (document.documentElement.dataset.rack === 'flat' ? 1 : 0.992) / COLS;
  const mid = e.clientX - grabX + parseFloat(getComputedStyle($('rack')).getPropertyValue('--tw')) * zoom / 2;
  return { r, x: Math.round(((mid - (box.left + box.right) / 2) / unit + COLS / 2 - 0.5) * 20) / 20 };
}
const NEW = { id: -1 };                                                   // desteden / yerden gelen, henüz elde olmayan taş
const atX = x => `calc(var(--cw) * ${+x.toFixed(3)})`;
function preview(t, at) {                                                 // bırakılınca olacak düzeni göster (durumu değiştirmeden)
  rackHTML = null;                                                        // taşlar elle kaydırıldı: sonraki çizim baştan
  const pos = at ? resolveRow(t || NEW, at.r, at.x) : new Map();
  for (const o of S.hands[0]) {
    if (o === t) continue;
    const el = document.querySelector(`#rack .t[data-id="${o.id}"]`);
    if (el) el.style.left = atX(pos.has(o) ? pos.get(o) : o.x);
  }
}
document.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.isPrimary || !S || S.over) return;
  if (drag) endDrag(null, true);                                          // bırakıldığı duyulmamış eski sürükleme
  const el = e.target.closest('[data-k]'); if (!el) return;
  const k = el.dataset.k, id = +el.dataset.id;
  const rect = el.getBoundingClientRect();
  drag = { k, id, el, sx: e.clientX, sy: e.clientY, gx: e.clientX - rect.left, gy: e.clientY - rect.top, w: rect.width, live: false, float: null };
  e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!drag || !S) return;
  if (!drag.live) {
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;   // küçük titreme tıklama sayılsın
    drag.live = true;
    const f = drag.el.cloneNode(true);
    f.removeAttribute('id'); f.classList.remove('sel', 'glow', 'land', 'fly'); f.classList.add('floating');   // kopya eski animasyonları taşımasın
    const rk = getComputedStyle($('rack')), rw = rk.getPropertyValue('--tw').trim();   // sürüklenen kopya hep ıstaka taşı boyunda
    f.style.setProperty('--tw', rw); f.style.setProperty('--th', rk.getPropertyValue('--th').trim()); f.style.setProperty('--r', '5px');
    { const k = parseFloat(rw) * zoom / drag.w; drag.gx *= k; drag.gy *= k; }   // masadaki ya da arka sıradaki taş tam ıstaka boyuna gelir
    document.body.appendChild(f); drag.float = f;
    drag.el.classList.add('lifted');                                      // asıl taş yerinde görünmesin
    document.documentElement.classList.add('dragging');
    if (typeof Sound !== 'undefined') Sound.playClick();                  // tutunca tık
  }
  const vx = e.clientX - (drag.lx ?? e.clientX); drag.lx = e.clientX;       // yatay hıza göre hafif eğilme (yumuşatılmış)
  drag.rot = (drag.rot || 0) * 0.8 + Math.max(-10, Math.min(10, vx * 0.7)) * 0.2;
  drag.float.style.setProperty('--rot', `${drag.rot.toFixed(2)}deg`);
  drag.float.style.left = `${e.clientX / zoom - drag.gx / zoom}px`;
  drag.float.style.top = `${e.clientY / zoom - drag.gy / zoom}px`;
  const me = S.hands[0], mine = S.turn === 0;
  const canIn = drag.k === 'rack' || (mine && S.phase === 'draw');
  drag.at = canIn ? rackTarget(e, drag.gx) : null;
  drag.toDisc = drag.k === 'rack' && mine && S.phase === 'discard' && !!document.elementsFromPoint(e.clientX, e.clientY).find(x => x.id === 'd0');
  drag.toFin = drag.k === 'rack' && mine && S.phase === 'discard' && !drag.toDisc && !drag.at && !!document.elementsFromPoint(e.clientX, e.clientY).find(x => x.id === 'center');
  $('d0').classList.toggle('hot', drag.toDisc);
  $('center').classList.toggle('hot', drag.toFin);
  preview(drag.k === 'rack' ? me.find(x => x.id === drag.id) : null, drag.at);
});
function endDrag(e, cancel) {
  const d = drag; drag = null;
  if (!d || !d.live) return;
  justDragged = true; setTimeout(() => { justDragged = false; }, 0);
  document.documentElement.classList.remove('dragging'); $('d0').classList.remove('hot'); $('center').classList.remove('hot');
  if (!S) { d.float.remove(); return; }                                    // sürüklerken oyun kapandı (rehberden çıkıldı)
  const me = S.hands[0], mine = S.turn === 0;
  const valid = !cancel && !S.over && (d.toDisc || d.toFin || (d.at && (d.k === 'rack' || (mine && S.phase === 'draw'))));
  if (!valid) return flyBack(d);
  if (d.toFin) { if (!humanFinish(me.findIndex(x => x.id === d.id))) flyBack(d); else {   // dizilmemişse taş geri döner
    const fr = d.float.getBoundingClientRect(), el = document.querySelector('#center .t.slam'); d.float.remove();
    if (el) {                                                             // vuruş, taşın bırakıldığı yerden başlar: kaybolup yeniden belirmez
      el.style.animation = 'none'; const to = el.getBoundingClientRect();
      for (const [k, v] of [['--fx', `${(fr.left + fr.width / 2 - to.left - to.width / 2) / zoom}px`], ['--fy', `${(fr.top + fr.height / 2 - to.top - to.height / 2) / zoom}px`], ['--fo', 1], ['--fr', `${d.rot || 0}deg`]]) el.style.setProperty(k, v);
      el.style.animation = '';
    }
  } return; }
  const fr = d.float.getBoundingClientRect();                             // taş buradan yerine süzülecek
  d.float.remove(); d.el.classList.remove('lifted');
  if (d.toDisc) { humanDiscard(me.findIndex(x => x.id === d.id), fr, d.rot || 0); return; }
  if (d.k === 'rack') {
    const t = me.find(x => x.id === d.id); if (!t) return render();
    const before = new Map([...document.querySelectorAll('#rack .t[data-id]')].map(el => [+el.dataset.id, el.getBoundingClientRect()]));
    const had = groupKeys(); sel = null; setUndo(null); handMade = true; place(t, d.at.r, d.at.x); refresh(); Tutorial.done('move'); cheerGroups(had, 260);
    settle(rackEl(t.id), fr, d.rot || 0);
    flipMany(me.filter(o => o !== t).map(o => ({ el: rackEl(o.id), from: before.get(o.id) })), 380);   // itilen komşular da kaysın
    if (typeof Sound !== 'undefined') Sound.playClick();
  } else if (mine && S.phase === 'draw' && d.k === 'deck') humanDrawDeck(d.at, fr, d.rot || 0);
  else if (mine && S.phase === 'draw' && d.k === 'disc') humanTakeDiscard(d.at, fr, d.rot || 0);
  else render();
}
// Geçersiz yere bırakılan taş yumuşakça eski yerine döner
function flyBack(d) {
  if (S.hands[0].some(x => x.id === d.id)) preview(S.hands[0].find(x => x.id === d.id), null);   // kayan komşular geri gelsin
  const home = d.el.isConnected ? d.el : document.querySelector(`[data-k="${d.k}"][data-id="${d.id}"]`);
  const f = d.float, done = () => { if (!f.isConnected) return; f.remove(); if (home) home.classList.remove('lifted'); };
  if (!home || document.documentElement.dataset.gfx === 'low') return done();
  const r = home.getBoundingClientRect();
  f.style.setProperty('transition', `left .34s ${EASE}, top .34s ${EASE}, transform .34s ${EASE}, width .34s ${EASE}, height .34s ${EASE}`, 'important');
  f.style.left = `${r.left / zoom}px`; f.style.top = `${r.top / zoom}px`; f.style.transform = 'none';
  if (d.k !== 'rack') { f.style.width = `${r.width / zoom}px`; f.style.height = `${r.height / zoom}px`; }
  f.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 400);
}
document.addEventListener('pointerup', e => endDrag(e, false));
document.addEventListener('pointercancel', e => endDrag(e, true));
addEventListener('blur', () => endDrag(null, true));
let multiId = null, clickHits = 0, clickTmr = null;
document.addEventListener('click', e => {
  if (!S || S.over || justDragged) return;
  const tile = e.target.closest('#rack .t');
  if (tile) {
    if (typeof Sound !== 'undefined') Sound.playClick();
    const id = +tile.dataset.id;
    if (multiId === id) { clickHits++; } else { multiId = id; clickHits = 1; }
    clearTimeout(clickTmr);
    clickTmr = setTimeout(() => { multiId = null; clickHits = 0; }, 500);

    // 3 ardışık tık: taşı at (çift tıklamada yanlışlıkla atılmayı önler)
    if (clickHits >= 3) {
      clearTimeout(clickTmr);
      multiId = null;
      clickHits = 0;
      if (S.turn === 0 && S.phase === 'discard') {
        const idx = S.hands[0].findIndex(t => t.id === id);
        if (humanDiscard(idx)) return;
      }
    }

    const prevSel = sel;
    if (clickHits === 1) {
      sel = sel === id ? null : id;
    } else {
      sel = id; // ardışık 2. tıkta seçili kalsın
    }
    if (prevSel !== sel) {
      if (prevSel != null) { const el = document.querySelector(`#rack .t[data-id="${prevSel}"]`); if (el) el.classList.remove('sel'); }
      if (sel != null) tile.classList.add('sel');
    }
    return;
  }
  if (S.turn !== 0) return;
  if (S.phase === 'draw') {                                               // tek tık: çekme kısayolu
    if (e.target.closest('#deck')) { humanDrawDeck(); }
    else if (e.target.closest('#d3 .t.top')) { humanTakeDiscard(); }
  } else if (sel != null && e.target.closest('#d0')) {                    // seçili taşı at
    humanDiscard(S.hands[0].findIndex(t => t.id === sel));
  }
});
// ---- klavyeyle oynama: oklar taş seçer, Shift+ok taşır; 1 desteden çek, 2 soldakini al, 3 seçili taşı at, 4 eli bitir ----
let kb = false;                                                           // son hamle klavyeden mi (ipucunda tuşlar görünür)
document.addEventListener('pointerdown', () => { kb = false; }, true);
function kbSelect(t) {
  const old = sel != null && rackEl(sel), el = rackEl(t.id); if (old) old.classList.remove('sel');
  sel = t.id; if (el) el.classList.add('sel');
  const f = Okey.face(t, S.okey);
  $('kb-say').textContent = t.fake ? `★ ${I18N.t('cl_' + f.c)} ${f.n}` : `${I18N.t('cl_' + t.c)} ${t.n}${Okey.isOk(t, S.okey) ? ', okey' : ''}`;
}
function kbMove(t, dx, dy) {                                               // yandaki taşla yer değiştir, boşluk varsa bir hücre kay; yukarı/aşağı öbür sıraya geç
  const near = dx && rowOf(t.r).find(o => o !== t && Math.abs(o.x - t.x - dx) < 0.99), x = t.x + dx;
  if (dy ? t.r + dy < 0 || t.r + dy > 1 : !near && (x < 0 || x > COLS - 1)) return;
  setUndo(null); handMade = true;
  animateRack(() => { if (dy) place(t, t.r + dy, t.x); else if (near) [t.x, near.x] = [near.x, t.x]; else place(t, t.r, x); });
  if (typeof Sound !== 'undefined') Sound.playClick();
  Tutorial.done('move');
}
document.addEventListener('keydown', e => {
  if (!S || S.over || drag || e.ctrlKey || e.metaKey || e.altKey || turning) return;
  if (document.querySelector('.ladder-wrap, .rankup, .greet:not(.out)') || ['level-pick', 'settings', 'lang-first', 'stats'].some(id => !$(id).hidden)) return;
  if (e.target.closest && e.target.closest('input, select, textarea, #music-pop')) return;
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], act = /^Digit[1-4]$|^Numpad[1-4]$/.test(e.code) && !e.shiftKey ? +e.code.slice(-1) : 0;
  if (!dir && !act) return;
  e.preventDefault(); if (!kb) { kb = true; render(); }
  const me = S.hands[0], cur = me.find(t => t.id === sel), mine = S.turn === 0;
  if (dir) {
    const all = [...me].sort((a, b) => a.r - b.r || a.x - b.x); if (!all.length) return;
    if (!cur) return kbSelect(all[0]);
    if (e.shiftKey) return kbMove(cur, ...dir);
    if (dir[0]) return kbSelect(all[(all.indexOf(cur) + dir[0] + all.length) % all.length]);
    const row = me.filter(t => t.r === cur.r + dir[1]).sort((a, b) => Math.abs(a.x - cur.x) - Math.abs(b.x - cur.x));
    if (row.length) kbSelect(row[0]);
    return;
  }
  if (e.repeat || !mine) return;                                          // basılı tutunca art arda hamle yapmasın
  if (S.phase === 'draw' && act < 3) {
    if (act === 1 ? !S.deck.length : !S.discards[3].length) return;
    const had = new Set(me.map(t => t.id)); if (act === 1) humanDrawDeck(); else humanTakeDiscard();
    const t = S && S.hands[0].find(x => !had.has(x.id)); if (t) kbSelect(t);   // çekilen taş seçili gelir
  } else if (S.phase === 'discard' && act === 3 && cur) humanDiscard(me.indexOf(cur));
  else if (S.phase === 'discard' && act === 4) { const w = cur ? me.indexOf(cur) : Okey.findWin(me, S.okey); if (w >= 0) humanFinish(w); }
});
// ---- oyun adı: tıklayınca düzenlenir ----
function showTitle() {
  $('level-chip').textContent = levelName(S.level) + (S.match ? ` · ${I18N.t('len_' + S.match.len)} · ${I18N.t('hand_n', { n: S.match.hand })}` : '');
  $('title').textContent = cur.name; $('title').hidden = false; $('title-input').hidden = true;
  isDevName(cur.name).then(d => { document.documentElement.dataset.dev = d ? '1' : ''; if (!d) return devRestore(); }).catch(console.error);   // test modu bayrağı (yeniden açılışta da)
}
$('title').onclick = () => {
  if (!cur) return;
  const inp = $('title-input'); inp.value = cur.name;
  $('title').hidden = true; inp.hidden = false; inp.focus(); inp.select();
};
$('title-input').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); else if (e.key === 'Escape') { e.target.value = cur.name; e.target.blur(); } };
$('title-input').onblur = e => {
  if (!cur) return;
  const v = e.target.value.trim(); if (v && v !== cur.name) { cur.name = v; save(); } showTitle();
  isDevName(v).then(d => { document.documentElement.dataset.dev = d ? '1' : ''; if (d && !tut) devSeed(); });   // test modu: örnek veri + menüde rütbe animasyonu deneme kutusu
};

// ---- test modu: oyun adı gizli test kelimesi yapılınca örnek istatistik/lig verisi yüklenir ve el, okeyi atınca
// biten duruma getirilir. Okeyi ortaya sürükleyince: çarpma → OKEY! → maç biter → 1.lik → rütbe atlama.
// Kelime kaynakta düz yazılmaz: yalnızca SHA-256 özeti saklanır, yazılan ad özetlenip karşılaştırılır.
const DEV_HASH = 'bc976779735884d5b7cec2b06e81e5cb00b1558055a82ee34742da521ddf125c';
async function isDevName(name) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(name || '').trim().toLowerCase()));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('') === DEV_HASH;
  } catch (e) { return false; }
}
async function devRestore() {
  if (tut) return;
  const b = (await Store.get('dev_backup')).dev_backup; if (!b) return;
  await Store.set({ league: b.league, league_backup: b.league, history: b.history, matches: b.matches, dev_backup: null });
  LG = b.league; renderRank();
}
async function devSeed() {
  clearTimeout(timer);
  const deck = Okey.newDeck();
  const take = (c, n) => deck.splice(deck.findIndex(t => !t.fake && t.c === c && t.n === n), 1)[0];
  const ind = take(3, 6);                                                 // gösterge kırmızı 6 → okey kırmızı 7
  const G = [[1, 3], [1, 4], [1, 5], [2, 9], [2, 10], [2, 11], [0, 12], [1, 12], [2, 12], [3, 12], [0, 1], [0, 2], [0, 3], [0, 4]];
  const P = [[0, 0], [0, 1], [0, 2], [0, 4], [0, 5], [0, 6], [0, 8], [0, 9], [0, 10], [0, 11], [1, 0], [1, 1], [1, 2], [1, 3]];
  const mine = G.map(([c, n], i) => Object.assign(take(c, n), { r: P[i][0], x: P[i][1] }));
  mine.push(Object.assign(take(3, 7), { r: 1, x: 6 }));                   // fazla taş: okey → atınca el biter
  const hands = [mine, deck.splice(0, 14), deck.splice(0, 14), deck.splice(0, 14)];
  const discards = [deck.splice(0, 3), deck.splice(0, 3), deck.splice(0, 3), deck.splice(0, 3)];
  // Kısa maç, rakiplerin puanı az: okeyle bitince (−4) maç biter ve sen birinci olursun
  const match = { len: 'short', start: 10, scores: [10, 4, 3, 4], hand: 5, dealer: 0, done: false, last: null, lp: null };
  S = { deck, hands, discards, ind, okey: { c: 3, n: 7 }, turn: 0, phase: 'discard', over: false, winner: null, level: 'normal', bots: (S && S.bots) || pickBots(), taken: [[], [], [], []], match, moves: 11 };
  resetMoods(); setUndo(null); handMade = false; sel = null; shownResult = ''; resultHold = 0; freshLP = null; awarding = null;
  // örnek geçmiş: 18 maç, her birinde birkaç el
  const now = Date.now(), pick = a => a[Math.floor(Math.random() * a.length)], hist = [], mts = [];
  let lp = 0;
  for (let m = 0; m < 18; m++) {
    const lv = pick(['easy', 'normal', 'normal', 'hard']), len = pick(['short', 'classic', 'classic', 'long']);
    const place = pick([1, 1, 2, 2, 3, 4]), n = 3 + Math.floor(Math.random() * 6), t0 = now - (18 - m) * 6e7;
    for (let h = 0; h < n; h++) {
      const w = Math.random() < (place === 1 ? 0.45 : 0.2) ? 0 : Math.random() < 0.08 ? -1 : 1 + Math.floor(Math.random() * 3);
      const how = w < 0 ? '' : pick(['', '', '', 'okey', 'pairs', 'both']);
      hist.push({ t: t0 + h * 3e5, lv, w, who: w > 0 ? who(w).name : null, moves: w === 0 ? 8 + Math.floor(Math.random() * 14) : null, how, len,
        pts: w < 0 ? 0 : League.handPoints(how === 'okey' || how === 'both', how === 'pairs' || how === 'both'), mid: 'dev' + m });
    }
    const d = League.lpFor(lv, len, place, League.rankOf(lp)), after = League.addLP(lp, d);
    mts.push({ t: t0 + n * 3e5, lv, len, place, lp: after - lp, after, hands: n });
    lp = after;
  }
  // oyuncunun gerçek rütbesi ve geçmişi kenara alınır; test oyunundan çıkınca (devRestore) geri konur
  if (!(await Store.get('dev_backup')).dev_backup) await Store.set({ dev_backup: { league: await League.read(), history: await Store.history(), matches: await Store.matches() } });
  await Store.set({ history: hist, matches: mts });
  // 1170 LP: At Hırsızı. Bu eli okeyle bitirip maçı 1. kapatınca +20 LP ile Çifte Giden'e yükselirsin.
  LG = { lp: 1170, matches: mts.length, firsts: mts.filter(r => r.place === 1).length, peak: League.rankOf(1170) };
  await League.save(LG);
  try { localStorage.setItem('okey.tutorial', '1'); } catch (e) {}
  rankShown = -1; renderRank(); showTitle(); next();
  flash(I18N.t('dev_seed'));
}

$('result').addEventListener('click', e => {                               // el / maç sonu düğmeleri
  const b = e.target.closest('[data-res]'); if (!b) return;
  if (b.dataset.res === 'next') nextHand();
  else newGame();
});
if ($('rank-btn')) $('rank-btn').onclick = () => League.ladder();
// Geri Al yalnızca oyuncu taşları kendi eliyle dizdiyse anlamlı: o düzen kaybolmasın.
// Art arda Seri → Çift Diz'de elle yapılmış ilk düzen saklı kalır.
let handMade = false;
// İlk açılış: daha önce dil seçilmediyse sor. Tarayıcı dili önceden seçili; üstüne gelinen dilde başlık önizlenir.
async function askLanguage() {
  let saved = null; try { saved = localStorage.getItem('okey.lang'); } catch (e) {}
  if (saved) return;
  const st = await Store.get('settings').catch(() => ({}));
  if (st.settings && st.settings.lang) return;
  const box = $('lang-first'), title = $('lang-first-title'), btns = box.querySelectorAll('[data-lang]');
  btns.forEach(b => {
    b.classList.toggle('sel', b.dataset.lang === I18N.lang());
    b.onmouseenter = b.onfocus = () => { title.textContent = I18N.tIn(b.dataset.lang, 'choose_lang'); };
  });
  box.hidden = false;
  return new Promise(res => btns.forEach(b => b.onclick = () => {
    box.hidden = true;
    if (window.Settings) Settings.setLang(b.dataset.lang); else I18N.set(b.dataset.lang);
    I18N.set(b.dataset.lang);                                              // seçim kaydedilsin (aynı dil olsa bile)
    res();
  }));
}
function smoothArrange(mode) {
  if (!S || S.over) return;
  try {
    sel = null;
    if (!Tutorial.allows('arrange')) return;
    if (handMade && !tut) { setUndo(new Map(S.hands[0].map(t => [t.id, { r: t.r, x: t.x }]))); handMade = false; }
    const at = () => S.hands[0].map(t => `${t.id}:${t.r}:${t.x}`).sort().join(), was = at(), had = groupKeys();
    animateRack(() => arrangeRack(mode));
    if (at() === was) ripple(S.hands[0]); else cheerGroups(had, 560);      // zaten dizilmişse de düğme karşılıksız kalmaz
    if (typeof Sound !== 'undefined' && Sound.playArrange) Sound.playArrange(S.hands[0].length);   // dizilme sesi
    Tutorial.done('arrange');
  } catch (err) {                                                         // bir şey ters giderse sessizce yutma: ekrana yaz
    console.error(err);
    flash(I18N.t('arr_err', { msg: err && err.message }));
  }
}
document.querySelectorAll('[data-arrange]').forEach(b => b.onclick = () => smoothArrange(b.dataset.arrange));
if ($('undo-arr')) $('undo-arr').onclick = undoArrange;
document.addEventListener('keydown', e => {                              // Ctrl/Cmd+Z: son dizmeyi geri al
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && document.activeElement !== $('title-input')) { e.preventDefault(); undoArrange(); }
});
// test modu: seçilen geçiş kartını oyunu bozmadan oynatır (altta masa aynen durur)
function previewCard(q) {
  if (turning || !S) return;
  const tr = pageTurn('new', { bots: S.bots, look: S.match && S.match.look, level: S.level, len: S.match ? S.match.len : 'classic', q });
  tr.covered.then(tr.reveal);
}
window.Game = { previewEnd, previewCard, newGame, openSave, stop, current: () => cur, state: () => S, levelName,
  faces: st => (st.bots || []).map((b, i) => faceSVG(localChar(b, lookOf(st.bots, i, st.match && st.match.look)), `sv${Math.random().toString(36).slice(2, 7)}${i}`)) };
document.addEventListener('langchange', () => { if (S && cur) { shownResult = ''; render(); showTitle(); } rankShown = -1; renderRank(); updateSoundIcons(); if ($('music-pop') && !$('music-pop').hidden) renderMusic(); });                 // ayarlar paneli (settings.js) için
function updateSoundIcons() {
  if (typeof Sound === 'undefined') return;
  const muted = Sound.isMuted();
  const on = $('snd-on'), off = $('snd-off');
  if (on) {
    on.hidden = muted;
    on.style.display = muted ? 'none' : 'block';
  }
  if (off) {
    off.hidden = !muted;
    off.style.display = muted ? 'block' : 'none';
  }
  $('music-btn').classList.toggle('muted', muted);                         // ses kapalıyken nota çizili
  if ($('sound-btn')) $('sound-btn').title = I18N.t(muted ? 'sound_on' : 'sound_off');
}
// ---- müzik paneli: iki sekme (temalar, enstrümanlar), altında Sürpriz ve Farklı çal; müzik ve efekt sesi ayrı ayarlanır ----
const MOOD_KEY = { lofi: 'mood_lofi', ambient: 'mood_ambient', caz: 'mood_jazz', 'hüzünlü': 'mood_sad', makam: 'mood_makam', synth: 'mood_synth', 'neşeli': 'mood_happy', 'sürpriz': 'mood_surprise' };
let trkTab = 'theme';
function renderMusic() {
  const list = $('trk-list'); if (!list || typeof Music === 'undefined') return;
  const curT = Music.current(), playing = Music.isPlaying() && !Sound.isMuted(), inst = trkTab === 'inst';
  const mood = m => I18N.t(MOOD_KEY[m] || 'mood_surprise');
  const rows = inst ? Music.instruments().map((_, k) => ({ i: 8 + k, name: I18N.t('trk_' + (8 + k)), mood: curT === 8 + k ? mood(Music.info().mood) : '' }))   // o an bestelenen parçanın havası
    : Music.tracks().map((tr, i) => ({ i, name: I18N.t('trk_' + i), mood: mood(tr.mood) }));
  $('trk-tabs').querySelectorAll('button').forEach(b => { const on = b.dataset.tab === trkTab; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
  // sekme değişmedikçe liste bir kez çizilir, sonra yalnızca seçili satır güncellenir: seçim zemini satırdan satıra kayabilsin
  if (list.dataset.tab !== trkTab) {
    list.dataset.tab = trkTab; list.querySelectorAll('li').forEach(x => x.remove());
    list.insertAdjacentHTML('beforeend', rows.map(r => `<li><button type="button" data-trk="${r.i}"><span class="eq"><i></i><i></i><i></i></span><b></b><small></small></button></li>`).join(''));
    glassify(list);
  }
  list.querySelectorAll('[data-trk]').forEach((b, k) => {
    const r = rows[k]; b.querySelector('b').textContent = r.name; b.querySelector('small').textContent = r.mood;
    b.classList.toggle('sel', r.i === curT); b.classList.toggle('on', r.i === curT && playing);
  });
  // rastgele çalan parçanın uydurma adı ve çalgıları panelin başında
  const now = Music.info(), W = k => I18N.t(k).split('|'), named = curT === 7 && now.title;
  $('music-name').textContent = named ? W('song_fmt')[0].replace('{a}', W('song_a')[now.title[0]]).replace('{b}', W('song_b')[now.title[1]]) : I18N.t('music');
  $('music-parts').textContent = named ? now.parts.map(p => I18N.t('trk_' + (8 + Music.instruments().indexOf(p)))).join(' · ') : '';
  $('trk-surprise').classList.toggle('sel', curT === 7); $('trk-surprise').classList.toggle('on', curT === 7 && playing);
  $('vol-music').value = Math.round(Sound.musicVolume() * 100);
  $('vol-sfx').value = Math.round(Sound.sfxVolume() * 100);
  ['vol-music', 'vol-sfx'].forEach(id => $(id).style.setProperty('--p', `${$(id).value}%`));   // dolu kısım
  $('music-muted').hidden = !Sound.isMuted() || !!named;                  // ad görünürken yer onun: sessizlik düğmenin simgesinden belli
}
function unmute() { if (Sound.isMuted()) { Sound.toggleMute(); updateSoundIcons(); renderMusic(); } }   // ses düzeyini açan duymak ister
function musicPop(show) {
  const pop = $('music-pop'); if (!pop) return;
  if (show == null) show = pop.hidden;
  pop.hidden = !show; $('music-btn').classList.toggle('on', show); $('music-btn').setAttribute('aria-expanded', show);
  if (show) {                                                             // panelin oku her zaman müzik düğmesini göstersin
    const r = $('music-btn').getBoundingClientRect(), B = document.body.getBoundingClientRect();
    const cx = (r.left + r.width / 2 - B.left) / zoom;
    pop.style.right = `${Math.max(8, document.body.clientWidth - cx - 20)}px`;
  }
  if (show) { const c = Music.current(); if (c !== 7) trkTab = c > 7 ? 'inst' : 'theme'; renderMusic(); }   // çalanın olduğu sekme açılsın
}
if ($('music-btn')) $('music-btn').onclick = e => { e.stopPropagation(); musicPop(); };
if ($('trk-list')) $('trk-list').addEventListener('click', e => {
  const b = e.target.closest('[data-trk]'); if (!b || typeof Sound === 'undefined') return;
  Sound.setTrack(+b.dataset.trk); wake();
});
// parça seçen müzik duymak ister: ses kapalıysa açılır
function wake() { if (Sound.isMuted()) { Sound.toggleMute(); updateSoundIcons(); } renderMusic(); }
if ($('trk-tabs')) $('trk-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { trkTab = b.dataset.tab; renderMusic(); } });
if ($('trk-surprise')) $('trk-surprise').onclick = () => { Sound.surprise(); wake(); };
if ($('trk-again')) $('trk-again').onclick = () => {
  Sound.again(); wake();
  const v = $('trk-again').querySelector('svg'); v.style.animation = 'none'; v.getBoundingClientRect(); v.style.animation = '';
};
if ($('vol-music')) $('vol-music').oninput = e => { Sound.setMusicVolume(e.target.value / 100); if (+e.target.value) unmute(); e.target.style.setProperty('--p', `${e.target.value}%`); };
if ($('vol-sfx')) {
  $('vol-sfx').oninput = e => { Sound.setSfxVolume(e.target.value / 100); if (+e.target.value) unmute(); e.target.style.setProperty('--p', `${e.target.value}%`); };
  $('vol-sfx').onchange = () => Sound.playClick();                          // bırakınca yeni düzeyi duyur
}
document.addEventListener('click', e => {                                // panel yalnızca dışına ya da müzik düğmesine basınca kapanır
  const pop = $('music-pop'); if (!pop || pop.hidden) return;
  // composedPath: parça seçince liste yeniden çizilip tıklanan satır silinse de tıklamanın panelin içinde olduğu bilinir
  if (!e.composedPath().some(n => n.id === 'music-pop' || n.id === 'music-btn')) musicPop(false);
});
document.addEventListener('keydown', e => { const pop = $('music-pop'); if (e.key === 'Escape' && pop && !pop.hidden) { e.stopPropagation(); musicPop(false); } }, true);
if ($('sound-btn')) {
  $('sound-btn').onclick = () => {
    if (typeof Sound !== 'undefined') {
      Sound.toggleMute();
      updateSoundIcons();
      if (!$('music-pop').hidden) renderMusic();
    }
  };
}
if (typeof Sound !== 'undefined') {
  Sound.init();
  updateSoundIcons();
}
// ---- ayrı pencere: başka işle uğraşırken oyun yanda açık kalabilsin ----
async function gameWindow() {                                             // açık oyun penceresinin id'si (yoksa null)
  if (!chrome.runtime || !chrome.runtime.getContexts) return null;
  const ctx = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
  const c = ctx.find(x => x.documentUrl && new URL(x.documentUrl).searchParams.has('win'));
  return c ? c.windowId : null;
}
async function popOut() {
  clearTimeout(timer); await save();                                      // pencere kaldığı yerden devam etsin
  const id = await gameWindow();
  const had = id != null && await chrome.windows.update(id, { focused: true }).catch(() => null);   // pencere o arada kapanmış olabilir
  if (!had) await chrome.windows.create({ url: chrome.runtime.getURL('game.html?win=1'), type: 'popup', width: 800, height: 660, focused: true });
  window.close();
}
function fit() {                                                          // masayı pencereye sığdır
  if (innerWidth < 200 || innerHeight < 200) return;                      // pencere henüz boyutlanmadı: sıfır ölçek olmasın
  zoom = Math.min(innerWidth / 760, innerHeight / 590);
  // geniş ya da uzun pencerede yanlarda boş bant kalmasın: masa pencerenin oranına uzar
  // (en çok %40 daha geniş, %25 daha uzun; daha ötesi ahşap zeminle dolar)
  const w = Math.min(innerWidth / zoom, 760 * 1.4), h = Math.min(innerHeight / zoom, 590 * 1.25);
  document.body.style.width = `${w}px`;
  document.body.style.height = `${h}px`;
  document.body.style.zoom = zoom;
}
// Pencere boyutu değişirken: geçişler duraklar (yarım kalan taş animasyonları yanlış yerden gelmesin), sürükleme
// iptal edilir; boyut oturunca masa temiz yeniden çizilir, açık müzik paneli ve rehber yerine oturur.
let resizeTmr = null;
function onResize() {
  fit();
  document.documentElement.classList.add('resizing');
  if (drag) endDrag(null, true);
  clearTimeout(resizeTmr);
  resizeTmr = setTimeout(() => {
    document.documentElement.classList.remove('resizing');
    if (S) render();
    if (window.Tutorial && Tutorial.active()) Tutorial.place();
  }, 160);
}
if (WIN) { document.documentElement.classList.add('win'); fit(); addEventListener('resize', onResize); }
if ($('window-btn')) {
  if (WIN || typeof chrome === 'undefined' || !chrome.windows) $('window-btn').hidden = true;
  else $('window-btn').onclick = () => popOut().catch(() => {});
}
// ---- rehber: etkileşimli alıştırma eli ----
// Gerçek oyuna dokunmaz: önceden kurulmuş ayrı bir el açılır, kaydedilmez, bitince (ya da "Geç") silinir ve
// oyuncu kaldığı oyuna döner (oyunu yoksa zorluk seçimiyle yeni oyun başlar). Her adımda oyuncu bir şey yapar;
// rehber ancak o hamle yapılınca ilerler. Adımın dışındaki hamleler engellenir ve nazikçe yönlendirilir.
const Tutorial = (() => {
  // her adım: hedef öğeler (ışık birleşimi), beklenen hamle, düğme
  const STEPS = [
    { hole: null, btn: 'tut_start', block: true },                       // 1 karşılama
    { hole: ['#rack'], wait: 'move' },                                    // 2 bir taşı sürükle
    { hole: ['#center', '#rack'], wait: 'draw' },                         // 3 desteden çek
    { hole: ['#rack', '#d0'], wait: 'discard' },                          // 4 parlayan taşı at
    { hole: null, wait: 'myturn', watch: true },                          // 5 botları izle
    { hole: ['#d3', '#rack'], wait: 'take' },                             // 6 soldakinin taşını al
    { hole: ['#bottom-mid .tools', '#rack'], wait: 'arrange' },           // 7 Seri Diz
    { hole: ['#center', '#rack'], wait: 'finish' },                       // 8 eli bitir
    { hole: null, btn: 'tut_play', block: true },                         // 9 tebrik
  ];
  const seen = () => { try { return localStorage.getItem('okey.tutorial') === '1'; } catch (e) { return true; } };
  const mark = () => { try { localStorage.setItem('okey.tutorial', '1'); } catch (e) {} };
  // Alıştırma eli: gösterge mavi 4 (okey mavi 5). Oyuncuya siyah 5 eksik bir el; desteden ilk gelen taş işe yaramaz
  // kırmızı 11; soldaki bot siyah 5'i atar. Botlar alıştırmada çektiği taşı geri atar, kimse oyuncudan önce bitiremez.
  function deal() {
    const deck = Okey.newDeck(), take = (c, n) => deck.splice(deck.findIndex(t => !t.fake && t.c === c && t.n === n), 1)[0];
    const ind = take(1, 4);
    const mine = [[3, 1], [3, 2], [3, 3], [1, 7], [0, 7], [2, 7], [0, 9], [0, 10], [0, 11], [0, 12], [2, 3], [2, 4], [2, 6], [1, 13]].map(([c, n]) => take(c, n));
    const need = take(2, 5), junk = take(3, 11);
    const b1 = deck.splice(0, 14), b2 = deck.splice(0, 14), b3 = [...deck.splice(0, 13), need];
    deck.push(junk);                                                      // destenin üstü: oyuncunun çekeceği ilk taş
    tut.need = need.id; tut.junk = junk.id;
    S = { deck, hands: [mine, b1, b2, b3], discards: [[], [], [], []], ind, okey: { c: 1, n: 5 }, turn: 0, phase: 'draw', over: false, winner: null, level: 'normal', bots: pickBots(), taken: [[], [], [], []] };
    cur = { id: 'tutorial', name: I18N.t('how_to'), created: Date.now() };
    sel = null; anim = null; setUndo(null); handMade = false; resetMoods(); layout();
  }
  function union(sels) {
    const rs = sels.map(q => document.querySelector(q)).filter(Boolean).map(e => e.getBoundingClientRect());
    if (!rs.length) return null;
    const l = Math.min(...rs.map(r => r.left)), t = Math.min(...rs.map(r => r.top)), rr = Math.max(...rs.map(r => r.right)), b = Math.max(...rs.map(r => r.bottom));
    return { left: l, top: t, width: rr - l, height: b - t };
  }
  function place() {
    if (!tut) return;
    const st = STEPS[tut.step], box = $('tutorial'), hole = $('tut-hole'), card = $('tut-card');
    box.classList.toggle('block', !!st.block);
    box.classList.toggle('clear', !!st.watch);
    $('tut-title').textContent = I18N.t(`tut_${tut.step + 1}_t`);
    $('tut-body').textContent = I18N.t(`tut_${tut.step + 1}_b`);
    $('tut-next').hidden = !st.btn; $('tut-next-l').textContent = st.btn ? I18N.t(st.btn) : '';
    $('tut-try').hidden = true; $('tut-try').textContent = I18N.t('tut_try');
    $('tut-skip').hidden = tut.step === STEPS.length - 1;
    $('tut-dots').innerHTML = STEPS.map((_, k) => `<i class="${k === tut.step ? 'on' : k < tut.step ? 'done' : ''}"></i>`).join('');
    const W = document.body.clientWidth, H = document.body.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
    const r = st.hole && union(st.hole), B = document.body.getBoundingClientRect();   // masaya göre konum
    if (!r) {                                                             // ışık yok: kart ortada (izlerken üstte, masayı kapatmasın)
      hole.classList.add('none'); card.dataset.side = '';
      card.style.left = `${(W - cw) / 2}px`; card.style.top = st.watch ? '10px' : `${(H - ch) / 2}px`;
      return;
    }
    hole.classList.remove('none');
    const pad = 6, x = (r.left - B.left) / zoom - pad, y = (r.top - B.top) / zoom - pad, w = r.width / zoom + pad * 2, h = r.height / zoom + pad * 2;
    Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    const gap = st.wait && !st.watch ? 66 : 14;                             // hamle adımları: kart ile alan arasında elin balonuna yer kalır
    const below = y + h + gap + ch <= H - 8, above = y - ch - gap >= 8;
    const top = below ? y + h + gap : above ? y - ch - gap : 8;
    const left = Math.min(Math.max(8, x + w / 2 - cw / 2), W - cw - 8);
    card.style.left = `${left}px`; card.style.top = `${top}px`;
    card.dataset.side = gap > 14 ? '' : below ? 'top' : above ? 'bottom' : '';
    card.style.setProperty('--ax', `${Math.min(Math.max(18, x + w / 2 - left), cw - 18)}px`);
  }
  function go(k) {
    const was = tut.step; tut.step = k; tut.hold = !STEPS[k].watch; render(); handOff(); requestAnimationFrame(place);
    if (STEPS[was].wait && !STEPS[was].watch && lastTo && !STEPS[k].block) { praise(lastTo); handSoon(1150); } else handSoon(650);
  }
  // ---- öğreten el: her adımda yapılacak hamleyi masanın üstünde kendisi yapar. Oyuncu eline alınca çekilir, durunca döner ----
  const hand = $('tut-hand'), sleep = () => gfx() === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let handTmr = 0, handAnims = [], ghost = null, watchTmr = 0;
  const rectOf = e => { const r = e.getBoundingClientRect(), B = document.body.getBoundingClientRect(); return { x: (r.left - B.left) / zoom, y: (r.top - B.top) / zoom, w: r.width / zoom, h: r.height / zoom }; };
  const mid = e => { const r = rectOf(e); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
  function handOff() { clearTimeout(handTmr); clearInterval(watchTmr); handAnims.forEach(a => a.cancel()); handAnims = []; if (ghost) ghost.remove(); ghost = null; hand.hidden = true; hand.className = ''; trail.classList.remove('on', 'held'); }
  function handSoon(ms) { clearTimeout(handTmr); handTmr = setTimeout(() => { if (tut) handOn(); }, ms); }
  // ıstakada boş bir yer: üst sıranın sonu (el ekrana sığar), doluysa alt sıranın sonu
  function freeSpot() {
    for (const row of document.querySelectorAll('#rack .rr')) {
      const r = rectOf(row), ts = [...row.querySelectorAll('.t')].map(rectOf), end = ts.length ? Math.max(...ts.map(t => t.x + t.w)) : r.x + r.w * .3, tw = ts.length ? ts[0].w : 40;
      if (r.x + r.w - end > tw * 1.6) return { x: end + tw * .95, y: r.y + r.h / 2 };
    }
    return mid($('rack'));
  }
  // adımın hareketi: { from, to, el } sürükle · { at, tap } bas · { wave } el salla
  function moveOf() {
    const q = s => document.querySelector(s), st = tut.step;
    if (st === 1) { const ts = [...document.querySelectorAll('#rack .rr:last-child .t')], el = ts[ts.length - 1] || q('#rack .t'); return el && { el, from: mid(el), to: freeSpot() }; }
    if (st === 2) { const el = $('deck'); return el && { el, from: mid(el), to: freeSpot() }; }
    if (st === 3) { const el = q(`#rack .t[data-id="${tut.junk}"]`); return el && { el, from: mid(el), to: mid($('d0')) }; }
    if (st === 5) { const el = q('#d3 .t'); return el && { el, from: mid(el), to: freeSpot() }; }
    if (st === 6) { const el = q('#bottom-mid [data-arrange=run]'); return el && { tap: true, from: mid(el) }; }
    if (st === 7) { const el = q('#rack .t.win, #rack .t.beat'); return el ? { el, from: mid(el), to: mid($('center')) } : { tap: true, from: mid(q('#bottom-mid [data-arrange=run]')) }; }
    return null;
  }
  const TIP = { x: 21, y: -10 };                                             // parmak ucunun el resmindeki yeri
  const trail = $('tut-trail'), tails = [...trail.querySelectorAll('.tt-t')], says = [...hand.querySelectorAll('.th-say')], T = p => `translate(${(p.x - TIP.x).toFixed(1)}px, ${(p.y - TIP.y).toFixed(1)}px)`;
  let lastTo = null;
  // elin üstündeki konuşma balonu: k = 0/1 (iki metin sırayla görünür), p: elin o andaki yeri; balon ekranın dışına taşmaz
  function say(k, key, p, up = 40) {
    const b = says[k]; b.textContent = key ? I18N.t(key) : ''; b.classList.toggle('on', !!key); if (!key) return;
    const w = b.offsetWidth, W = document.body.clientWidth, x = Math.min(Math.max(p.x - w / 2, 8), W - w - 8);
    b.style.left = `${(x - p.x + TIP.x).toFixed(1)}px`; b.style.top = `${TIP.y - up - b.offsetHeight}px`; b.style.setProperty('--ax', `${(p.x - x).toFixed(1)}px`);
  }
  // hamlenin iki yazısı: önce ne tutulacak, sonra nereye bırakılacak
  const words = () => ({ 1: ['hand_hold', 'hand_drop'], 2: ['hand_deck', 'hand_drop'], 3: ['hand_hold', 'hand_drop'], 5: ['hand_take', 'hand_drop'], 6: ['hand_press'], 7: ['hand_hold', 'hand_mid'] }[tut.step] || []);
  function route(m) {                                                      // taşın izleyeceği yay: iz, el ve taş aynı yolu kullanır
    const d = Math.hypot(m.to.x - m.from.x, m.to.y - m.from.y), c = { x: (m.from.x + m.to.x) / 2, y: (m.from.y + m.to.y) / 2 - Math.min(70, d * .24) }, P = `M${m.from.x} ${m.from.y}Q${c.x} ${c.y} ${m.to.x} ${m.to.y}`;
    trail.querySelectorAll('path').forEach(p => p.setAttribute('d', P)); trail.classList.add('on'); return tails[0];
  }
  function praise(p) {                                                     // doğru hamle: el olduğu yerde kutlar
    hand.hidden = false; hand.classList.add('open'); hand.style.transform = `translate(${p.x - 32}px, ${p.y - 30}px)`; say(1, '', p); say(0, 'hand_ok', { x: p.x - 32 + TIP.x, y: p.y }, 0);
    if (!sleep()) handAnims.push(hand.querySelector('svg').animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.1) rotate(-8deg)', opacity: 1, offset: .35 }, { transform: 'rotate(8deg)', offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'ease-out', fill: 'both' }));
  }
  // oyuncu taşı tuttu: el bırakılacak yere geçer, orada bekler; kesikli yol taştan hedefe akar
  function guide(m) {
    handOff(); hand.hidden = false; hand.classList.add('held'); hand.style.transform = T(m.to); say(1, '', m.to); say(0, words()[1], m.to); route(m); trail.classList.add('held');
    if (!sleep()) handAnims.push(hand.querySelector('svg').animate([{ transform: 'translateY(9px)' }, { transform: 'none' }], { duration: 520, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
  }
  function handOn() {
    handOff(); const st = STEPS[tut.step], off = sleep();
    if (st.block) {                                                        // karşılama ve tebrik: kartın köşesinden el sallar
      const c = rectOf($('tut-card')), x = c.x + c.w - 34, y = c.y - 58; hand.hidden = false; hand.classList.add('open'); hand.style.transform = `translate(${x}px, ${y}px)`; say(1, '', c); say(0, tut.step ? 'hand_bye' : 'hand_hi', { x: x + TIP.x, y }, 0);
      if (!off) handAnims.push(hand.querySelector('svg').animate([{ transform: 'translateY(26px) rotate(14deg)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .12 }, ...[1, -1, 1, -1, 0].map((s, i) => ({ transform: `rotate(${s * 15}deg)`, opacity: 1, offset: .2 + i * .09 })), { transform: 'none', opacity: 1 }], { duration: 3200, iterations: 1, easing: 'ease-in-out', fill: 'both' }));
      return;
    }
    if (st.watch) {                                                        // botları izlerken sıradaki oyuncuyu gösterir
      let last = -1; hand.hidden = false; hand.classList.add('walk'); say(0, '', {}); say(1, '', {});
      const step = () => { if (!tut || S.turn === last) return; last = S.turn; const t = last ? document.querySelector(`#${SEATS[last]} .plate`) : $('rack'); if (!t) return; const r = rectOf(t), p = { x: r.x + r.w / 2, y: r.y + (last ? r.h - 8 : 10) + TIP.y }; hand.style.transform = T(p); say(0, last ? 'hand_turn' : '', p, last ? -96 : 40); };
      step(); watchTmr = setInterval(step, 120); return;
    }
    const m = moveOf(); if (!m) return handSoon(500);
    if (m.tap) m.from.y -= 6;
    hand.hidden = false; lastTo = m.to || m.from; const [a, b] = m.tap ? ['hand_press'] : words(); say(0, a, m.from, m.tap ? 30 : 40); say(1, off ? '' : b, m.to || m.from);
    if (off) { hand.style.transform = T(m.from); if (m.to) route(m); return; }
    const rest = { x: m.from.x + 26, y: m.from.y + 34 }, opt = { duration: m.tap ? 2600 : 4800, iterations: Infinity, fill: 'both' }, io = 'cubic-bezier(.45, 0, .25, 1)';
    const ring = hand.querySelector('.th-ring'), svg = hand.querySelector('svg'), down = 'scale(.9) rotate(-4deg)';
    const show = (el, i, o, hid = 'translateY(6px) scale(.92)') => handAnims.push(el.animate([{ opacity: 0, transform: hid }, ...(i ? [{ opacity: 0, transform: hid, offset: i }] : []), { opacity: 1, transform: 'none', offset: i + .05 }, { opacity: 1, transform: 'none', offset: o }, { opacity: 0, transform: hid, offset: o + .05 }, { opacity: 0, transform: hid }], opt));
    if (m.tap) {
      show(says[0], .08, .86);
      handAnims.push(hand.animate([{ transform: T(rest), opacity: 0, easing: io }, { transform: T(m.from), opacity: 1, offset: .2 }, { transform: T(m.from), opacity: 1, offset: .86, easing: 'ease-in' }, { transform: T(rest), opacity: 0 }], opt),
        svg.animate([{ transform: 'none' }, { transform: 'none', offset: .4 }, { transform: down, offset: .47 }, { transform: 'none', offset: .58 }, { transform: 'none' }], opt),
        ring.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.2)', opacity: .9, offset: .47 }, { transform: 'scale(1.5)', opacity: 0, offset: .74 }, { transform: 'scale(1.5)', opacity: 0 }], opt));
      return;
    }
    // yol boyunca örnekler: el, taş ve iz tek bir zaman çizelgesinden okunur, birbirinden kopmaz
    const A = .3, Z = .6, N = 14, path = route(m), len = path.getTotalLength(), sm = t => t * t * (3 - 2 * t);
    const way = Array.from({ length: N + 1 }, (_, i) => { const q = sm(i / N), p = path.getPointAtLength(len * q); return { q, x: p.x, y: p.y, offset: +(A + (Z - A) * i / N).toFixed(4) }; });
    show(says[0], .05, .3); show(says[1], .36, .84);
    handAnims.push(hand.animate([{ transform: T(rest), opacity: 0, easing: io }, { transform: T(m.from), opacity: 1, offset: .12 }, ...way.map(p => ({ transform: T(p), opacity: 1, offset: p.offset })), { transform: T(m.to), opacity: 1, offset: .86, easing: 'ease-in' }, { transform: T({ x: m.to.x + 20, y: m.to.y + 26 }), opacity: 0, offset: .93 }, { transform: T(rest), opacity: 0 }], opt),
      svg.animate([{ transform: 'none' }, { transform: 'none', offset: .2 }, { transform: down, offset: .27 }, { transform: down, offset: .62 }, { transform: 'none', offset: .68 }, { transform: 'none' }], opt),
      ring.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.2)', opacity: .85, offset: .25 }, { transform: 'scale(1.25)', opacity: 0, offset: .4 }, { transform: 'scale(1.25)', opacity: 0 }], opt));
    // iz: üç katlı, uca doğru kalınlaşan yumuşak kuyruk; taş varınca kuyruk da toplanır
    tails.forEach((t, k) => { const L = [46, 30, 15][k], D = (s, e) => `0 ${s.toFixed(1)} ${Math.max(.1, e - s).toFixed(1)} 300`;
      handAnims.push(t.animate([{ strokeDasharray: D(0, 0), opacity: 0 }, { strokeDasharray: D(0, 0), opacity: 0, offset: A }, ...way.slice(1).map(p => ({ strokeDasharray: D(Math.max(0, p.q * 100 - L * Math.min(1, p.q * 2)), p.q * 100), opacity: 1, offset: p.offset })), { strokeDasharray: D(100, 100), opacity: 0, offset: Z + .08 }, { strokeDasharray: D(100, 100), opacity: 0 }], opt)); });
    // elin taşıdığı taşın kopyası
    const cs = getComputedStyle(m.el); ghost = m.el.cloneNode(true); ghost.removeAttribute('id'); delete ghost.dataset.k; delete ghost.dataset.id;
    ghost.classList.remove('rack', 'glow', 'win', 'beat', 'sel', 'top', 'fly', 'land', 'disc', 'lifted'); ghost.classList.add('tut-ghost');
    ghost.style.cssText = `--tw:${cs.width};--th:${cs.height};left:0;top:0;width:${cs.width};height:${cs.height};color:${cs.color}`; $('tutorial').insertBefore(ghost, hand);
    const w = parseFloat(cs.width), h = parseFloat(cs.height), G = (p, k = 'scale(1)') => `translate(${(p.x - w / 2).toFixed(1)}px, ${(p.y - h / 2).toFixed(1)}px) ${k}`;
    handAnims.push(ghost.animate([{ transform: G(m.from), opacity: 0 }, { transform: G(m.from), opacity: 0, offset: .24 }, ...way.map(p => ({ transform: G(p, 'scale(1.08)'), opacity: 1, offset: p.offset })), { transform: G(m.to), opacity: 1, offset: .66 }, { transform: G(m.to), opacity: 1, offset: .82 }, { transform: G(m.to), opacity: 0, offset: .9 }, { transform: G(m.from), opacity: 0 }], opt));
  }
  const acting = () => tut && !STEPS[tut.step].watch && !STEPS[tut.step].block;
  document.addEventListener('pointerdown', e => { if (!acting()) return; const m = moveOf(); if (m && m.to && e.target.closest && e.target.closest('.t, #deck') && (m.el.contains(e.target) || tut.step === 1 && e.target.closest('#rack .t'))) { lastTo = m.to; guide(m); } else handOff(); }, true);
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { if (acting()) { handOff(); handSoon(1300); } }, true);
  // Alıştırmayı başlat. back: dönülecek gerçek oyunun kaydı (yoksa sonunda yeni oyun)
  async function start(back) {
    if (tut) return;
    clearTimeout(timer); await save();
    tut = { step: 0, back, hold: true };
    deal(); showTitle(); render();
    $('tutorial').hidden = false; requestAnimationFrame(place); handSoon(450);
  }
  // Rehberi sessizce kapat (oyuncu menüden başka bir oyuna geçti); dönülecek oyun açılmaz
  function abort() { if (!tut) return; tut = null; handOff(); $('tutorial').hidden = true; mark(); }
  async function end() {
    if (!tut) return;
    const back = tut.back; tut = null; if (drag) endDrag(null, true);
    $('tutorial').hidden = true; handOff(); mark(); clearTimeout(timer); resetMoods(); setUndo(null); setTimeout(Greet.check, 300);
    const sv = back && await Store.load(back);                            // alıştırma eli hiç kaydedilmedi; sadece bırakılır
    if (sv && Okey.validState(sv.state)) openSave(sv); else { cur = null; S = null; await newGame(false); }
  }
  // oyun içinden: hamleye izin var mı? (yoksa yönlendir)
  function allows(action, tileId) {
    if (!tut) return true;
    if (action === 'move') return true;                                   // taşları düzenlemek her zaman serbest
    const st = STEPS[tut.step];
    if (st.wait !== action && !(tut.step === 7 && action === 'arrange')) { nudge(); return false; }
    if (action === 'discard' && tileId !== tut.junk) { flash(I18N.t('tut_wrong')); nudge(); return false; }
    return true;
  }
  function done(action) {                                                 // hamle yapıldı: beklenen buysa ilerle
    if (!tut || STEPS[tut.step].wait !== action) return;
    const T = tut, k = tut.step;                                          // art arda iki hamle (ör. iki kez Seri Diz) bir adımı atlatmasın
    setTimeout(() => tut === T && T.step === k && go(k + 1), action === 'finish' ? 700 : 350);
  }
  function tick() { if (tut && STEPS[tut.step].wait === 'myturn' && S.turn === 0 && S.phase === 'draw') done('myturn'); }
  function nudge() { const c = $('tut-card'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); handSoon(350); }   // yanlış hamle: el hemen doğrusunu gösterir
  $('tut-next').onclick = () => (tut.step === STEPS.length - 1 ? end() : go(tut.step + 1));
  $('tut-skip').onclick = end;
  document.addEventListener('keydown', e => {
    if (!tut || ['settings', 'stats', 'level-pick'].some(id => !$(id).hidden) || document.querySelector('.ladder-wrap')) return;   // üstte açık pencere varsa tuş onundur
    if (e.key === 'Escape') end();
    else if ((e.key === 'Enter' || e.key === 'ArrowRight') && STEPS[tut.step].btn) $('tut-next').click();
    else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  addEventListener('resize', () => { if (tut) { place(); handOff(); handSoon(300); } });
  document.addEventListener('langchange', () => { if (tut) { place(); handOff(); handSoon(300); } });
  return { start, end, abort, seen, allows, done, tick, place, active: () => !!tut };
})();
window.Tutorial = Tutorial;
// Alıştırmada botlar: desteden çekip çektiğini geri atar; soldaki bot (3) oyuncunun beklediği taşı atar
function tutorialBot() {
  const p = S.turn, h = S.hands[p];
  if (S.phase === 'draw') drawDeck(p);
  const i = p === 3 ? Math.max(0, h.findIndex(t => t.id === tut.need)) : h.length - 1;
  discard(p, i);
  if (typeof Sound !== 'undefined') Sound.playDiscard(p);
  next();
}
// ---- seçim gruplarında kayan seçim (maç uzunluğu, tema, grafik…): seçili seçeneğin dolu zemini başka seçeneğe
// geçince bir yüzey üzerinde kayar gibi oraya gider. Grup ilk görününce animasyonsuz yerleşir.
function glassify(box) {
  if (box._glass) return;
  const g = document.createElement('i'); g.className = 'glass'; box.prepend(g); box._glass = g;
  let first = true;
  const place = () => {
    const sel = box.querySelector(':scope > .sel') || box.querySelector(':scope > li > .sel');   // müzik listesi: ul > li > button
    if (!sel || !box.offsetWidth) { g.style.opacity = '0'; return; }
    if (first) g.style.transition = 'none';
    Object.assign(g.style, { left: `${sel.offsetLeft}px`, top: `${sel.offsetTop}px`, width: `${sel.offsetWidth}px`, height: `${sel.offsetHeight}px`, opacity: '1' });
    if (first) { g.getBoundingClientRect(); g.style.transition = ''; first = false; }
  };
  new MutationObserver(ms => { if (ms.some(m => m.target !== g)) place(); }).observe(box, { subtree: true, attributes: true, attributeFilter: ['class'] });
  new ResizeObserver(() => { first = true; place(); }).observe(box);   // görünür olunca ya da boyut değişince anında yerleş
  place();
}
document.querySelectorAll('.lens, .seg, .levels').forEach(glassify);
(async () => {                                                            // açılışta son oyuna kaldığı yerden devam
  if (!WIN && typeof chrome !== 'undefined' && chrome.windows) {          // oyun zaten pencerede açıksa ona geç
    const id = await gameWindow().catch(() => null);
    if (id != null) { if (await chrome.windows.update(id, { focused: true }).catch(() => null)) { window.close(); return; } }
  }
  await askLanguage();                                                    // ilk açılışta dil sorulur
  try { await Store.migrate(Okey.validState); await archiveFinished(); } catch (e) { console.error(e); }   // eski kayıt taşınamazsa da oyun açılsın
  LG = await League.load(); renderRank();
  let sv = null; try { const id = await Store.currentId(); sv = id && await Store.load(id); } catch (e) { console.error(e); }   // okunamazsa boş ekran yerine yeni maç sorulur, eski kayıt listede durur
  const ok = sv && Okey.validState(sv.state) && !(sv.state.over && !sv.state.match);   // maç öncesinden kalma bitmiş oyun açılmaz
  if (!Tutorial.seen()) Tutorial.start(ok ? sv.id : null);                 // ilk açılış: dilden sonra rehber, sonunda oyuna geçilir
  else { if (ok) openSave(sv); setTimeout(Greet.check, 250); if (!ok) await newGame(false); }   // özel gün karşılaması: rehber sürüyorsa bitince (Tutorial.end)
})();
// ---- test modu: seçilen rütbenin atlama animasyonunu oynat (lig geçişi olan rütbelerde kapı sahnesi de gelir) ----
function fillAnimTest() {
  const s = $('anim-rank'); if (!s) return;
  const cur = s.value;
  s.innerHTML = Array.from({ length: League.RANKS.length - 1 }, (_, k) => k + 1)
    .map(r => `<option value="${r}">${r + 1}. ${League.rankName(r)}${r % 3 === 0 ? ' · ' + I18N.t('league_up') : ''}</option>`).join('');
  if (cur) s.value = cur;
}
if ($('anim-play')) {
  fillAnimTest();
  $('anim-play').onclick = () => { const r = +$('anim-rank').value || 1; League.celebrate(r - 1, r); };
  document.addEventListener('langchange', fillAnimTest);
}
})();

