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
const INK = 'stroke="#22160f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
function faceSVG(c, seat) {
  // Çizgi dili: dış hat kalın (2.1), iç detaylar ince (1.5), mürekkep sıcak koyu kahve. Ten ve zemin gölgeli.
  const K = '#2a1a12', OUT = `stroke="${K}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"`, IN = `stroke="${K}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  const H = c.hc, D = shade(H, 0.72), HL = shade(H, 1.6), sk = c.skin, skD = shade(sk, 0.86), skL = shade(sk, 1.06), sc = c.hair === 'scarf';
  const fem = !!(c.lips || c.earring || sc || c.hair === 'bun' || c.hair === 'long');
  const shirt = c.shirt || shade(c.bg, 0.55), id = `s${seat}`;
  const defs = `<defs><clipPath id="fc${seat}"><circle cx="24" cy="24" r="23"/></clipPath><clipPath id="sh${seat}"><path d="M5 50 C6.5 41.5 13.5 38 24 38 C34.5 38 41.5 41.5 43 50 Z"/></clipPath>` +
    `<radialGradient id="bg${id}" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="${shade(c.bg, 1.18)}"/><stop offset="1" stop-color="${shade(c.bg, 0.82)}"/></radialGradient>` +
    `<radialGradient id="sk${id}" cx=".42" cy=".36" r=".8"><stop offset="0" stop-color="${skL}"/><stop offset=".7" stop-color="${sk}"/><stop offset="1" stop-color="${skD}"/></radialGradient></defs>`;
  const SK = `url(#sk${id})`;
  let back = '', front = '', facial = '', specs = '', extra = '';
  // gövde: omuzlar + yaka
  // gövde: gömlek + (varsa) desen, yaka türü ve boyun aksesuarı. c.acc: kültüre göre aksesuar listesi (localChar)
  const acc = c.acc || [], has = a => acc.includes(a);
  const SHIRT = 'M5 50 C6.5 41.5 13.5 38 24 38 C34.5 38 41.5 41.5 43 50 Z';
  let pattern = '';
  if (has('stripes')) pattern = `<g clip-path="url(#sh${seat})" stroke="#f4f1ea" stroke-width="1.6">${[41, 44.2, 47.4].map(y => `<path d="M4 ${y} H44"/>`).join('')}</g>`;
  if (has('check')) pattern = `<g clip-path="url(#sh${seat})" stroke="#fff" stroke-width=".9" opacity=".45">${[12, 17, 22, 27, 32, 37].map(x => `<path d="M${x} 36 V50"/>`).join('')}${[41.5, 45.5].map(y => `<path d="M4 ${y} H44"/>`).join('')}</g>`;
  let collar = `<path d="M19 38.6 L24 44 L29 38.6" fill="none" ${IN}/>`;
  if (has('mandarin')) collar = `<path d="M19.6 38.2 Q24 40.2 28.4 38.2 L28.4 40.6 Q24 42.6 19.6 40.6 Z" fill="${shade(shirt, 0.8)}" ${IN}/><circle cx="24" cy="44.4" r=".9" fill="${shade(shirt, 1.5)}"/><circle cx="24" cy="47.4" r=".9" fill="${shade(shirt, 1.5)}"/>`;
  if (has('kimono')) collar = `<path d="M17.5 38.8 L25.5 50 L22.2 50 L16 40.4 Z" fill="#f4efe4" ${IN}/><path d="M30.5 38.8 L22.5 50 L25.8 50 L32 40.4 Z" fill="#f4efe4" ${IN}/><path d="M14 46.8 H34" stroke="${shade(shirt, 0.6)}" stroke-width="2.4"/>`;
  let neck = '';
  if (has('tie')) neck = `<path d="M22.9 39.4 H25.1 L25.7 41.2 L24 47.6 L22.3 41.2 Z" fill="#7a2230" ${IN} stroke-width="1"/>`;
  if (has('pearls')) neck = [16.5, 18.8, 21.2, 23.6, 26, 28.4, 30.8].map((x, k) => `<circle cx="${x + 0.4}" cy="${39.6 + Math.abs(k - 3) * -0.45 + 1.4}" r="1.05" fill="#fbf8f2" stroke="#b9b1a3" stroke-width=".4"/>`).join('');
  if (has('scarf')) neck = `<path d="M18.2 37.4 Q24 41.4 29.8 37.4 L29.4 40.2 Q24 43.6 18.6 40.2 Z" fill="${c.scarfc || '#c8303a'}" ${IN}/><path d="M25.5 40.8 l2.2 5.4 l-2.6 .6 Z" fill="${c.scarfc || '#c8303a'}" ${IN} stroke-width="1"/>`;
  const body = `<path d="${SHIRT}" fill="${shirt}" ${OUT}/>${pattern}` +
    `${collar}<path d="M20.5 36 h7 v3 q-3.5 2.5 -7 0 Z" fill="${skD}"/>${neck}`;
  if (c.hair === 'bun' || c.hair === 'long') back += `<path d="M9.5 36 C7.5 16 15 10.5 24 10.5 C33 10.5 40.5 16 38.5 36 C38 41 35 42 33 41 L15 41 C13 42 10 41 9.5 36 Z" fill="${H}" ${OUT}/>`;
  if (c.hair === 'bun') back += `<circle cx="24" cy="8.3" r="5.2" fill="${H}" ${OUT}/><path d="M21.5 6.5 q2.5 -1.8 5 0" fill="none" stroke="${HL}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>`;
  if (c.hair === 'curly') back += [[12, 22], [14, 15], [19.5, 10.5], [28.5, 10.5], [34, 15], [36, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${H}" ${OUT}/>`).join('');
  if (sc) back += `<path d="M7.5 48 L7.5 28 C7.5 13 15 6.5 24 6.5 C33 6.5 40.5 13 40.5 28 L40.5 48 Z" fill="${H}" ${OUT}/><path d="M12 40 q12 6 24 0" fill="none" stroke="${D}" stroke-width="1.4" opacity=".7"/>`;
  const ears = sc || c.hair === 'long' || c.hair === 'bun' ? '' :
    `<g><circle cx="11" cy="28" r="3.3" fill="${sk}" ${OUT}/><path d="M10.6 26.6 q1.4 1.4 0 2.8" fill="none" ${IN} stroke-width="1.1"/></g>` +
    `<g><circle cx="37" cy="28" r="3.3" fill="${sk}" ${OUT}/><path d="M37.4 26.6 q-1.4 1.4 0 2.8" fill="none" ${IN} stroke-width="1.1"/></g>`;
  const faceEl = sc ? `<ellipse cx="24" cy="28" rx="11.5" ry="13.2" fill="${SK}" ${OUT}/>` : `<ellipse cx="24" cy="27" rx="13" ry="14.5" fill="${SK}" ${OUT}/>`;
  const jaw = `<path d="M14 34 Q24 44.5 34 34 Q33 40 24 41 Q15 40 14 34 Z" fill="${skD}" opacity=".45"/>`;   // çene altı gölgesi
  const shine = (d) => `<path d="${d}" fill="none" stroke="${HL}" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>`;
  if (c.hair === 'bald') front += `<path d="M11.6 26 C10.5 18 14.5 14 18.5 14.5 L17.5 21 Z" fill="${H}"/><path d="M36.4 26 C37.5 18 33.5 14 29.5 14.5 L30.5 21 Z" fill="${H}"/><ellipse cx="20.5" cy="16.5" rx="3.6" ry="1.7" fill="#fff" opacity=".5" transform="rotate(-12 20.5 16.5)"/>`;
  if (c.hair === 'short' || c.hair === 'curly') front += `<path d="M11 25 C10 13 17 9.5 24 9.5 C31 9.5 38 13 37 25 C35 18 31 15.5 24 15.5 C17 15.5 13 18 11 25 Z" fill="${H}" ${c.hair === 'short' ? OUT : ''}/>` + shine('M16 13.5 q5 -2.6 10 -1.6');
  if (c.hair === 'bun' || c.hair === 'long') front += `<path d="M12.2 25 C12.5 16 19 13.5 26 14 C22 17 17.5 20.5 12.2 25 Z" fill="${H}"/><path d="M35.8 25 C35.5 17.5 31.5 14.3 26 14 C29.5 16.5 33 19.5 35.8 25 Z" fill="${H}"/>` + shine('M15.5 15 q4 -2.6 8.5 -2.4');
  if (c.hair === 'spiky') front += `<path d="M11 24 L11.5 13.5 L15.5 16.5 L17.5 8.5 L21.5 13.5 L24.5 6.5 L27.5 12.5 L31.5 8.5 L32.5 15.5 L36.8 13.5 L37 24 C34 18 30 16 24 16 C18 16 14 18 11 24 Z" fill="${H}" ${OUT}/>` + shine('M19 12.5 l2.2 2.4 M25 10 l1.4 3');
  if (c.hair === 'cap') front += `<path d="M10.5 22 C10.5 12.5 17 9.5 25 9.5 C33 9.5 37.8 13.5 37.8 20.5 L37.8 22 Z" fill="${H}" ${OUT}/><path d="M24.5 9.6 v11.5" fill="none" ${IN} opacity=".5"/><path d="M8 22.2 Q24 17.5 40 22.2 Q38.5 25 24 24 Q9.5 25 8 22.2 Z" fill="${D}" ${OUT}/>` + shine('M14 15 q5 -3.5 10 -3.6');
  if (c.hair === 'beanie') front += `<circle cx="24" cy="6.5" r="3.6" fill="#f4f1ea" ${OUT}/><path d="M10.5 21 C10.5 11 17 8 24 8 C31 8 37.5 11 37.5 21 Z" fill="${H}" ${OUT}/><path d="M15 19 v-6 M19.5 19 v-8 M24 19 v-9 M28.5 19 v-8 M33 19 v-6" fill="none" stroke="${D}" stroke-width="1.2" opacity=".6"/><rect x="9.5" y="18" width="29" height="5.5" rx="2.5" fill="${D}" ${OUT}/>`;
  if (sc) front += `<path d="M12.5 24 C13 16 18 13 24 13 C30 13 35 16 35.5 24 C33 19 29 17 24 17 C19 17 15 19 12.5 24 Z" fill="${D}"/><circle cx="16" cy="10.5" r="1.4" fill="#fff" opacity=".75"/><circle cx="31" cy="11" r="1.4" fill="#fff" opacity=".75"/><circle cx="23.5" cy="9" r="1.1" fill="#fff" opacity=".6"/>`;
  if (has('beret')) front += `<g transform="rotate(-10 22 12)"><ellipse cx="22" cy="12.2" rx="12.5" ry="4.8" fill="${c.beretc || '#2b3446'}" ${OUT}/><path d="M22 7.4 v-2.2" fill="none" ${IN}/></g>`;
  if (has('hairpin')) front += `<path d="M29.5 3.5 L18.5 12" stroke="#c9952f" stroke-width="1.5" stroke-linecap="round"/><circle cx="29.8" cy="3.3" r="1.7" fill="#d8352a" ${IN} stroke-width=".8"/><path d="M30.5 5 l1.4 3.2 M29.2 5.2 l.2 3.4" stroke="#d8352a" stroke-width=".9" stroke-linecap="round"/>`;
  if (has('clip')) front += `<rect x="29" y="15.2" width="5.6" height="2.2" rx="1.1" fill="#ef7aa8" ${IN} stroke-width=".8" transform="rotate(-24 31.8 16.3)"/>`;
  if (has('shades')) front += `<path d="M14.5 13.6 Q24 10.2 33.5 13.6" fill="none" ${IN}/><ellipse cx="18.6" cy="13.4" rx="3.4" ry="2.2" fill="#24201c" ${IN} stroke-width="1"/><ellipse cx="29.4" cy="13.4" rx="3.4" ry="2.2" fill="#24201c" ${IN} stroke-width="1"/><path d="M17 12.6 l1.6 -.6 M27.8 12.6 l1.6 -.6" stroke="#fff" stroke-width=".8" opacity=".6"/>`;
  const F = c.fc || H;
  if (c.face === 'beard') facial = `<path d="M11.4 29.5 C12 38.5 18 42 24 42 C30 42 36 38.5 36.6 29.5 C33 33.4 30 34.4 24 34.4 C18 34.4 15 33.4 11.4 29.5 Z" fill="${F}" ${OUT}/><path d="M17 37 q1.5 1.6 3 2 M28 39 q1.6 -.6 3 -2" fill="none" stroke="${shade(F, 0.75)}" stroke-width="1.1" stroke-linecap="round"/>`;
  if (c.face === 'stubble') facial = `<path d="M11.8 30 C12.5 38.5 18 41.5 24 41.5 C30 41.5 35.5 38.5 36.2 30 C33 34 30 35 24 35 C18 35 15 34 11.8 30 Z" fill="${F}" opacity=".28"/>`;
  if (c.face === 'goatee') facial = `<path d="M20.5 40 Q24 45.5 27.5 40 Q24 41.6 20.5 40 Z" fill="${F}" ${IN}/>`;
  const mus = c.face === 'mustache' ? `<path d="M14.5 34.5 Q19 30.5 24 33.2 Q29 30.5 33.5 34.5 Q29 36.6 24 35 Q19 36.6 14.5 34.5 Z" fill="${F === H ? '#24160f' : F}" ${IN}/>` : '';
  if (c.glasses === 'round') specs = `<circle cx="19" cy="26.5" r="4" fill="#fff" fill-opacity=".18" ${IN}/><circle cx="29" cy="26.5" r="4" fill="#fff" fill-opacity=".18" ${IN}/><path d="M23 26.2 h2" fill="none" ${IN}/><path d="M16.6 24.6 l1.6 -1" stroke="#fff" stroke-width="1" opacity=".8"/><path d="M26.6 24.6 l1.6 -1" stroke="#fff" stroke-width="1" opacity=".8"/>`;
  if (c.glasses === 'square') specs = `<rect x="14.4" y="23" width="9" height="7" rx="1.8" fill="#fff" fill-opacity=".18" ${IN}/><rect x="24.6" y="23" width="9" height="7" rx="1.8" fill="#fff" fill-opacity=".18" ${IN}/><path d="M23.4 25.6 h1.2" fill="none" ${IN}/><path d="M15.8 24.6 l2 -.8 M26 24.6 l2 -.8" stroke="#fff" stroke-width="1" opacity=".8"/>`;
  if (c.earring) extra += `<circle cx="12.3" cy="33" r="1.7" fill="#f2c230" ${IN} stroke-width="1"/><circle cx="11.8" cy="32.5" r=".5" fill="#fff"/>`;
  // gözler: göz akı + bebek (.pupil bakışla kayar) + ışık parıltısı; kadınlarda kirpik
  const eye = (cls, x) => c.eyes === 'arc'
    ? `<path class="${cls}" d="M${x - 2} 28.5 q2 -1.8 4 0" fill="none" ${IN} stroke-width="1.8"/>`
    : c.glasses                                                           // gözlükte göz akı camı doldurup tuhaf duruyordu: yalnızca bebek
    ? `<g class="${cls}"><g class="pupil"><circle cx="${x}" cy="26.7" r="1.7" fill="#24160f"/><circle cx="${x + 0.55}" cy="26.1" r=".55" fill="#fff"/></g></g>`
    : `<g class="${cls}"><ellipse cx="${x}" cy="26.7" rx="2.3" ry="2.6" fill="#fff" ${IN} stroke-width="1.1"/>` +
      `<g class="pupil"><circle cx="${x}" cy="27" r="1.45" fill="#24160f"/><circle cx="${x + 0.5}" cy="26.4" r=".5" fill="#fff"/></g>` +
      (fem ? `<path d="M${x - 2.5} 25.2 l-1 -.9 M${x + 2.5} 25.2 l1 -.9" fill="none" ${IN} stroke-width="1.1"/>` : '') + `</g>`;
  const eyes = eye('el', 19) + eye('er', 29);
  const by = c.glasses ? 20.6 : 21.6, bc = sc ? '#4a2c1a' : shade(H === '#e8b83a' || H === '#e3c169' ? '#8a6420' : H, 0.85), bw = fem ? 1.8 : 2.6;
  const brows = `<path class="bl" d="M15.6 ${by + 0.6} q2.9 -1.9 5.8 -0.6" fill="none" stroke="${bc}" stroke-width="${bw}" stroke-linecap="round"/><path class="br" d="M32.4 ${by + 0.6} q-2.9 -1.9 -5.8 -0.6" fill="none" stroke="${bc}" stroke-width="${bw}" stroke-linecap="round"/>`;
  const nose = c.nose === 'round' ? `<ellipse cx="24" cy="31" rx="3" ry="2.6" fill="${shade(sk, 0.9)}" ${IN}/><ellipse cx="23" cy="30.2" rx=".9" ry=".6" fill="#fff" opacity=".5"/>`
    : c.nose === 'hook' ? `<path d="M24 27.5 q3.2 4 -0.4 5.2" fill="none" ${IN}/><path d="M22.4 32.4 q.6 .5 1.2 .2" fill="none" ${IN} stroke-width="1.1"/>`
    : `<path d="M22.8 30.6 q1.2 1.1 2.4 0" fill="none" ${IN}/>`;
  const my = c.face === 'mustache' ? 38.2 : 36.2, lc = c.lips ? '#c8303a' : K;
  const mouths = `<path class="m-n" d="M20.8 ${my} Q24 ${my + 2.6} 27.2 ${my}" fill="none" stroke="${lc}" stroke-width="2" stroke-linecap="round"/>` +
    `<g class="m-h"><path d="M19.4 ${my - 1} Q24 ${my + 6.2} 28.6 ${my - 1} Z" fill="#6e1c1c" stroke="${lc}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M20.4 ${my - 0.6} Q24 ${my + 0.9} 27.6 ${my - 0.6} L27.2 ${my - 0.9} L20.8 ${my - 0.9} Z" fill="#fff"/><ellipse cx="24" cy="${my + 3.1}" rx="2.3" ry="1.2" fill="#e5636a"/></g>` +
    `<path class="m-a" d="M20.8 ${my + 1.8} Q24 ${my - 0.9} 27.2 ${my + 1.8}" fill="none" stroke="${lc}" stroke-width="2" stroke-linecap="round"/>`;
  const blush = `<g class="${c.blush ? 'cheeks' : 'fx-blush'}"><ellipse cx="15.6" cy="31.6" rx="2.6" ry="1.7" fill="#ef6f62" opacity=".5"/><ellipse cx="32.4" cy="31.6" rx="2.6" ry="1.7" fill="#ef6f62" opacity=".5"/></g>`;
  return `<svg viewBox="0 0 48 48">${defs}<g clip-path="url(#fc${seat})">` +
    `<circle cx="24" cy="24" r="24" fill="url(#bg${id})"/><g class="head">${back}${body}${ears}${faceEl}${jaw}<ellipse class="fx-mad" cx="24" cy="23" rx="11" ry="9" fill="#e0242b"/>` +
    `${front}${blush}${facial}${brows}<g class="eyes">${eyes}</g>${specs}${nose}${mouths}${mus}${extra}</g></g></svg>`;
}
const SEATS = [null, 'right', 'top', 'left'];
// Masadaki 3 karakteri rastgele seç (Fisher–Yates, Math.random)
function pickBots() {
  const ids = CHARS.map((_, i) => i);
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
function localChar(i) {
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
const who = p => localChar((S.bots && S.bots[p - 1]) ?? p - 1);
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
function look(p, x, y) { const av = avatarOf(p); if (av) { av.style.setProperty('--gx', `${x.toFixed(2)}px`); av.style.setProperty('--gy', `${y.toFixed(2)}px`); } }
function gaze() {                                                         // herkes sırası gelene bakar; sırası gelen eline bakar
  if (!S || gfx() === 'low') return;
  const q = S.over ? Math.max(0, S.winner) : S.turn;
  for (let p = 1; p < 4; p++) {
    if (q === p) { look(p, (Math.random() - 0.5) * 1.4, 1.1); continue; }
    let x = DIR[q][0] - DIR[p][0], y = DIR[q][1] - DIR[p][1];
    const l = Math.hypot(x, y) || 1; look(p, x / l * 1.4, y / l * 1.1);
  }
}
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
const busy = () => (tut && tut.hold) || ['level-pick', 'settings', 'lang-first', 'stats'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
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
  for (const t of rest || []) { if (col >= COLS) { row++; col = 0; } place.push([t, row, col++]); }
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
  resetMoods(); setUndo(null); handMade = false; sel = null; shownResult = '';
  layout();
}
async function newGame(cancelable = true, preset = null) {
  const pick = preset || await askLevel(cancelable && !!cur);
  if (!pick) return false;
  Tutorial.abort();                                                       // rehberin ortasında yeni maç: alıştırma bırakılır
  clearTimeout(timer); cur = null; sel = null;                            // eski oyunun bekleyen bot hamlesi/kaydı araya girmesin
  const len = League.LENS[pick.len] ? pick.len : 'classic', start = League.LENS[len].start;
  const match = { len, start, scores: [start, start, start, start], hand: 1, dealer: Math.floor(Math.random() * 4), done: false, last: null, lp: null };
  const taken = (await Store.list()).map(sv => sv.name);
  deal(pick.level, pickBots(), match);
  cur = { id: Store.newId(), name: Store.randomName(taken), created: Date.now() };
  Store.setCurrent(cur.id); showTitle(); next();
  return true;
}
// Maç sürüyorsa sıradaki eli dağıt
function nextHand() {
  if (!S || !S.match || S.match.done || !S.over) return;
  const m = S.match; m.hand++; m.dealer = (m.dealer + 1) % 4; m.last = null;
  deal(S.level, S.bots, m); showTitle(); next();
}
function openSave(sv) {
  Tutorial.abort();                                                       // rehber açıkken kayıt yüklendiyse alıştırma bırakılır
  clearTimeout(timer); anim = null; sel = null;
  S = sv.state; cur = { id: sv.id, name: sv.name, created: sv.created };
  S.level = S.level || 'normal';                                          // zorluk eklenmeden önceki kayıtlar
  if (!Array.isArray(S.taken) || S.taken.length !== 4) S.taken = [[], [], [], []];   // kim yerden ne aldı (herkesin gördüğü bilgi)
  if (!Array.isArray(S.bots) || S.bots.length !== 3 || !S.bots.every(i => CHARS[i])) S.bots = pickBots();   // karakterler eklenmeden önceki kayıtlar
  if (!S.match || !League.LENS[S.match.len]) {                            // puanlı maç gelmeden önceki kayıtlar: Klasik maçın ilk eli
    const st = League.LENS.classic.start;
    S.match = { len: 'classic', start: st, scores: [st, st, st, st], hand: 1, dealer: S.turn, done: false, last: null, lp: null };
  }
  resetMoods(); setUndo(null); handMade = false; shownResult = '';
  if (S.hands[0].some(t => t.x == null)) {                                // eski kayıt: 2×16 sabit hücre (t.s) düzeni
    if (S.hands[0].some(t => t.s == null)) layout();
    else S.hands[0].forEach(t => { t.r = t.s >= 16 ? 1 : 0; t.x = t.s % 16; delete t.s; });
  }
  Store.setCurrent(cur.id); showTitle(); next();
}
// Kayıt: el sürerken ve maç sürerken (el bitmiş, "Sonraki El" bekleniyor olsa da) tutulur.
// Maç bitince tam kayıt silinir; özeti istatistiklerde kalır (biten oyunlar depolamada birikmesin).
const live = () => !!S && (!S.over || !!(S.match && !S.match.done));
function save() { return cur && S && !tut && live() ? Store.put({ ...cur, updated: Date.now(), state: S }) : Promise.resolve(); }
// El bitti: özeti istatistiklere ekle (el başına bir kez). Maç bittiyse tam kaydı sil.
function recordEnd() {
  if (!S || !S.over || S.recorded || !cur || tut) return;
  S.recorded = true;
  const l = S.match && S.match.last, fin = S.center && S.center[0], w = S.winner;
  const okey = l ? l.okey : !!(fin && Okey.isOk(fin, S.okey));
  const pairs = l ? l.pairs : !!(w >= 0 && fin && Okey.isPairHand(S.hands[w], S.okey));
  const how = w < 0 ? '' : okey && pairs ? 'both' : okey ? 'okey' : pairs ? 'pairs' : '';
  Store.addHistory({ t: Date.now(), lv: S.level || 'normal', w, who: w > 0 ? who(w).name : null, moves: S.moves || null, how, len: S.match ? S.match.len : null, pts: l ? l.pts : 0, mid: cur.id });
  if (!S.match || S.match.done) { Store.remove(cur.id); Store.setCurrent(null); }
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
  if (fx) { resultHold = Date.now() + (gfx() === 'low' ? 300 : okeyFin ? 2100 : 1000); setTimeout(() => S && S.over && render(), resultHold - Date.now() + 30); }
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
  $('hint').innerHTML = `<span class="go">${msg}</span>`;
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
function animateTileIn(drawnId, fromRect) { const el = rackEl(drawnId); flip(el, fromRect, { dur: 400 }); land(el, fromRect ? 380 : 0); }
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
  if (typeof Sound !== 'undefined') Sound.playClick();
}
function humanDrawDeck(at, dropped) {
  if (!Tutorial.allows('draw')) return render();
  const src = $('deck') || $('center');
  const fromRect = src ? src.getBoundingClientRect() : null;
  drawDeck(0, at);
  const drawn = last(S.hands[0]);
  next();
  if (drawn) animateTileIn(drawn.id, dropped || fromRect);               // dropped: sürüklenip bırakılan taşın son yeri
  if (typeof Sound !== 'undefined') Sound.playDraw();
  Tutorial.done('draw');
}
function humanTakeDiscard(at, dropped) {
  if (!Tutorial.allows('take')) return render();
  const src = document.querySelector('#d3 .t.top') || $('d3');
  const fromRect = src ? src.getBoundingClientRect() : null;
  takeDiscard(0, at);
  setMood(3, 'mad'); say(3, 'mad', 0.4);                                  // taşını kaptın
  const drawn = last(S.hands[0]);
  next();
  if (drawn) animateTileIn(drawn.id, dropped || fromRect);
  if (typeof Sound !== 'undefined') Sound.playDraw();
  Tutorial.done('take');
}
function humanDiscard(idx, from) {                                         // from: sürüklenip bırakıldığı yer (yoksa ıstakadaki yeri)
  if (idx < 0 || !S || S.turn !== 0 || S.phase !== 'discard') return false;
  const tileObj = S.hands[0][idx];
  if (!Tutorial.allows('discard', tileObj && tileObj.id)) { render(); return false; }
  const tileEl = tileObj ? rackEl(tileObj.id) : null;
  const fromRect = from || (tileEl ? tileEl.getBoundingClientRect() : null);
  sel = null;
  if (!discard(0, idx)) return false;
  next();
  const dEl = document.querySelector('#d0 .t.top');
  flip(dEl, fromRect, { dur: 340 }); land(dEl, 320);
  if (typeof Sound !== 'undefined') Sound.playDiscard();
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
    if (d && (!S.deck.length || Okey.botTake(h, d, S.okey, lv))) {
      takeDiscard(p); fromFloor = true;
      if (prev(p) > 0 && Math.random() < 0.5) setMood(prev(p), 'mad', 1500);   // taşını kaptırdı
    } else drawDeck(p);
    react(p, Okey.bestValue(h, S.okey) - before, fromFloor);
  }
  const i = Okey.botDiscard(h, S.okey, lv, S.taken && S.taken[(p + 1) % 4]);   // sıradakinin topladığı taşlara yakın taş vermemeye çalışır
  const rest = h.filter((_, k) => k !== i);
  if (Okey.canWin(rest, S.okey)) {
    finish(p, i, Okey.isPairHand(rest, S.okey));                                        // çifte de dizilebiliyorsa bot çift ilan eder (daha çok puan)
    for (let q = 1; q < 4; q++) setMood(q, q === p ? 'happy' : 'mad', 0);   // kazanan güler, diğerleri sinirlenir
    say(p, 'happy');
  } else discard(p, i);   // bot eli bitirince son taşı ortaya atar
  if (typeof Sound !== 'undefined') Sound.playDiscard();
  next();
}

// ---- çizim ----
function tileHTML(t, k, cls = '', sty = '') {
  const f = Okey.face(t, S.okey);
  return `<div class="t ${Okey.isOk(t, S.okey) ? 'ok' : ''} ${t.fake ? 'fake' : ''} ${cls}" ${k ? `data-k="${k}" data-id="${t.id}"` : ''} style="color:var(--c${f.c});${sty}">${t.fake ? '<span class="fk">★</span>' : t.n}<i></i></div>`;
}
function render() {
  const me = S.hands[0], mine = S.turn === 0 && !S.over;
  const canDraw = mine && S.phase === 'draw', canDisc = mine && S.phase === 'discard';
  // Bitebiliyor musun? Okeyi atarak bitebiliyorsan parlayan taş okeydir ve kalp gibi atar ("beni at")
  const okWin = canDisc ? me.find(t => Okey.isOk(t, S.okey) && Okey.canWin(me.filter(x => x !== t), S.okey)) : null;
  const w = okWin ? me.indexOf(okWin) : canDisc ? Okey.findWin(me, S.okey) : -1, wid = w >= 0 ? me[w].id : -1;
  for (const [id, p] of [['right', 1], ['top', 2], ['left', 3]]) {
    const thinking = S.turn === p && !S.over;
    const c = who(p), seat = $(id);
    if (seat.dataset.ch !== c.name) {                                       // avatarı yalnızca karakter değişince yeniden çiz (göz kırpma animasyonu kesilmesin)
      seat.dataset.ch = c.name;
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
  const layers = Math.min(3, Math.ceil(S.deck.length / 18)) - 1;          // en çok 3 kat, kısa yığın
  let under = ''; for (let k = layers; k >= 1; k--) under += `<div class="t back" style="transform:translate(${k * 0.8}px, ${-k * 1.6}px)"></div>`;
  // bitiş efekti oynarken orta alan yeniden çizilmez (çizilirse çarpma animasyonu baştan başlar)
  if (!(Date.now() < resultHold && document.querySelector('#center .pile.fin.slam'))) $('center').innerHTML =
    `<div class="felt"${S.over ? '' : ` data-turn="${S.turn}"`}><i class="edge e0"></i><i class="edge e1"></i><i class="edge e2"></i><i class="edge e3"></i>` +
      `<div class="pile"><div class="stack">${S.deck.length ? `${under}<div class="t back${canDraw ? ' glow' : ''}" id="deck"${canDraw ? ' data-k="deck" data-id="0"' : ''}></div><span class="count">${S.deck.length}</span>` : '<div class="dz"></div>'}</div><span class="label">${I18N.t('deck_label')}</span></div>` +
      `<div class="pile ind" title="${I18N.t('ind_tip')}">${tileHTML(S.ind)}<span class="label">${I18N.t('okey_label')}: <b style="color:var(--c${S.okey.c})">${S.okey.n}</b></span></div>` +
      (fin ? `<div class="pile fin${animFin ? ' slam' : ''}${Okey.isOk(fin, S.okey) ? ' okey' : ''}">${animFin ? '<i class="ring r1"></i><i class="ring r2"></i><i class="dust"></i>' : ''}${tileHTML(fin, '', animFin ? 'slam' : '', `--fx:${FIN[S.winner][0]}px;--fy:${FIN[S.winner][1]}px`)}<span class="label">${I18N.t('finish_label')}</span></div>` : '') +
      (mine ? `<div class="felt-foot"><span class="turn-pill hot">${I18N.t('your_turn')}</span></div>` : '') +
    `</div>`;
  for (let p = 0; p < 4; p++) {
    const d = last(S.discards[p]), can = canDraw && p === 3;
    $('d' + p).innerHTML = d ? tileHTML(d, can ? 'disc' : '', 'top ' + (can ? 'glow ' : '') + (anim === p ? 'fly' : ''), `--fx:${FLY[p][0]}px;--fy:${FLY[p][1]}px`) : '';
  }
  $('d0').classList.toggle('on', canDisc);
  let r = '';
  for (let row = 0; row < 2; row++) {
    r += `<div class="rr" data-r="${row}">`;
    for (const t of me.filter(x => x.r === row)) r += tileHTML(t, 'rack', (t.id === wid || (tut && tut.step === 3 && t.id === tut.junk) ? 'win ' : '') + (okWin && t === okWin ? 'beat ' : '') + (t.id === sel ? 'sel' : ''), `left:calc(var(--cw) * ${+t.x.toFixed(3)})`);
    r += '</div>';
  }
  $('rack').innerHTML = r;
  if (drag && drag.live) {                                                // sürüklerken bot oynayıp masa yeniden çizildiyse
    const el = document.querySelector(`[data-k="${drag.k}"][data-id="${drag.id}"]`);
    if (el) { el.classList.add('lifted'); drag.el = el; }
    if (drag.at) preview(drag.k === 'rack' ? me.find(x => x.id === drag.id) : null, drag.at);
  }
  const hint = S.over ? '' : canDraw ? I18N.t('hint_draw') : canDisc ? I18N.t(okWin ? 'hint_okey' : w >= 0 ? 'hint_win' : 'hint_disc')
    : I18N.t('hint_bot', { name: who(S.turn).name });
  hintHTML = hint ? `<span class="${mine ? 'go' : ''}">${hint}</span>` : '';
  $('hint').innerHTML = hintHTML;
  gaze();
  if ($('my-score')) { $('my-score').hidden = !S.match; if (S.match) $('my-score').querySelector('b').textContent = S.match.scores[0]; }
  renderRank();
  const hold = Date.now() < resultHold;                                    // bitiş efekti oynarken sonuç ekranı bekler
  $('result').hidden = !S.over || !!tut || hold;                           // alıştırmada tebrik rehber kartında
  if (S.over && !tut) renderResult(); else shownResult = '';
}

// ---- bitiş efekti: taş keçeye çarpar (sarsıntı, halka, toz). Okeyle bitince büyük gösteri: ışık patlaması,
// şok dalgası, kıvılcımlar ve "OKEY!" damgası. Sonuç ekranı bitene kadar bekler (resultHold).
function finishFX(okey) {
  const felt = document.querySelector('#center .felt');
  if (felt && gfx() !== 'low') { felt.classList.remove('impact'); void felt.offsetWidth; felt.classList.add('impact'); }
  if (typeof Sound !== 'undefined' && Sound.playSlam) setTimeout(() => Sound.playSlam(okey), gfx() === 'low' ? 0 : 450);
  if (!okey || gfx() === 'low') return;
  const tbl = $('table'), fx = document.createElement('div'), pile = document.querySelector('#center .pile.fin'), tile = pile && pile.querySelector('.t');
  fx.className = 'okey-fx';
  if (tile) {                                                             // taş henüz havada (transform): yerleşim konumunu kullan
    const a = tbl.getBoundingClientRect(), b = pile.getBoundingClientRect();
    fx.style.setProperty('--x', (b.left + b.width / 2 - a.left).toFixed(0) + 'px');
    fx.style.setProperty('--y', (b.top + tile.offsetTop + tile.offsetHeight / 2 - a.top).toFixed(0) + 'px');
  }
  let sparks = ''; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + Math.random() * 0.2, v = 90 + Math.random() * 150; sparks += `<i style="--dx:${(Math.cos(a) * v).toFixed(0)}px;--dy:${(Math.sin(a) * v).toFixed(0)}px;--s:${(0.5 + Math.random()).toFixed(2)};--d:${(Math.random() * 0.15).toFixed(2)}s"></i>`; }
  fx.innerHTML = `<div class="ofx-flash"></div><div class="ofx-rays"></div><div class="ofx-wave w1"></div><div class="ofx-wave w2"></div><div class="ofx-sparks">${sparks}</div><div class="ofx-stamp">OKEY!</div>`;
  tbl.appendChild(fx);
  tbl.classList.remove('shake'); void tbl.offsetWidth; tbl.classList.add('shake');
  if (typeof Sound !== 'undefined' && Sound.playOkey) setTimeout(() => Sound.playOkey(), 500);
  setTimeout(() => { fx.remove(); tbl.classList.remove('shake'); }, 2300);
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
function renderResult() {
  const m = S.match, l = m && m.last;
  const key = [cur && cur.id, m && m.hand, m && m.done, !!(m && m.lp), I18N.lang()].join('|');
  if (key === shownResult) return;
  const first = !shownResult.startsWith([cur && cur.id, m && m.hand, m && m.done].join('|'));   // bu el için ilk çizim mi (animasyonlar yalnızca bir kez)
  shownResult = key;
  const card = $('result').querySelector('.card');
  if (!m) { card.innerHTML = ''; return; }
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
      `<div class="res-btns"><button class="btn" data-res="rematch">${I18N.t('rematch')}</button><button class="btn primary" data-res="new">${I18N.t('new_match')}</button></div>`;
    if (m.lp) { showLP(m.lp, freshLP === m.lp); freshLP = null; }
  }
  if (first && l && l.pts && gfx() !== 'low') card.querySelectorAll('.st-d').forEach((d, i) => { if (d.textContent) d.style.animationDelay = `${0.25 + i * 0.06}s`; });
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
  const lg = await League.load();
  if (S !== mine || m.lp) { awarding = null; return; }
  const place = League.placeOf(m.scores, 0), R0 = League.rankOf(lg.lp), delta = League.lpFor(S.level, m.len, place, R0);
  const before = lg.lp, after = League.addLP(before, delta);
  lg.lp = after; lg.matches++; if (place === 1) lg.firsts++; lg.peak = Math.max(lg.peak || 0, League.rankOf(after));
  await League.save(lg); LG = lg;
  m.lp = { place, delta: after - before, raw: delta, before, after }; awarding = null; freshLP = m.lp;
  Store.addMatch({ t: Date.now(), lv: S.level, len: m.len, place, lp: after - before, after, hands: m.hand, scores: m.scores.slice() });
  render();
}
// Üst çubuktaki rütbe rozeti: simge + bu rütbedeki ilerleme
let rankShown = -1;
function renderRank() {
  const b = $('rank-btn'); if (!b) return;
  const k = League.rankOf(LG.lp);
  if (rankShown !== k) { rankShown = k; b.querySelector('.rb-em').innerHTML = League.emblem(k); }
  b.querySelector('.rb-bar i').style.width = (League.progress(LG.lp) * 100).toFixed(1) + '%';
  b.title = `${League.rankName(k)} · ${LG.lp} LP`;
}

// ---- sürükle-bırak: sol tıkla tutulan taş imleçle birlikte gider, ıstakadaki taşlar canlı olarak yer açar ----
let justDragged = false;
function rackTarget(e, grabX) {                                           // imleç ıstakanın neresinde? {r, x} ya da null
  const rk = $('rack').getBoundingClientRect(), pad = 24;
  if (e.clientX < rk.left - pad || e.clientX > rk.right + pad || e.clientY < rk.top - pad * 2 || e.clientY > rk.bottom + pad) return null;
  const rows = [...document.querySelectorAll('#rack .rr')].map(el => el.getBoundingClientRect());
  const r = Math.abs(e.clientY - (rows[0].top + rows[0].bottom) / 2) <= Math.abs(e.clientY - (rows[1].top + rows[1].bottom) / 2) ? 0 : 1;
  const unit = rows[r].width / COLS;
  return { r, x: Math.round(((e.clientX - grabX - rows[r].left) / unit) * 20) / 20 };
}
const NEW = { id: -1 };                                                   // desteden / yerden gelen, henüz elde olmayan taş
const atX = x => `calc(var(--cw) * ${+x.toFixed(3)})`;
function preview(t, at) {                                                 // bırakılınca olacak düzeni göster (durumu değiştirmeden)
  const pos = at ? resolveRow(t || NEW, at.r, at.x) : new Map();
  for (const o of S.hands[0]) {
    if (o === t) continue;
    const el = document.querySelector(`#rack .t[data-id="${o.id}"]`);
    if (el) el.style.left = atX(pos.has(o) ? pos.get(o) : o.x);
  }
}
document.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !S || S.over) return;
  const el = e.target.closest('[data-k]'); if (!el) return;
  const k = el.dataset.k, id = +el.dataset.id;
  const rect = el.getBoundingClientRect();
  drag = { k, id, el, sx: e.clientX, sy: e.clientY, gx: e.clientX - rect.left, gy: e.clientY - rect.top, w: rect.width, live: false, float: null };
  e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.live) {
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;   // küçük titreme tıklama sayılsın
    drag.live = true;
    const f = drag.el.cloneNode(true);
    f.removeAttribute('id'); f.classList.remove('sel', 'glow', 'land', 'fly'); f.classList.add('floating');   // kopya eski animasyonları taşımasın
    f.style.setProperty('--tw', '34px'); f.style.setProperty('--th', '47px'); f.style.setProperty('--r', '5px');
    if (drag.k !== 'rack') { const k = 34 * zoom / drag.w; drag.gx *= k; drag.gy *= k; }   // masadaki taş ıstaka boyuna küçülür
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
  const me = S.hands[0], mine = S.turn === 0;
  const valid = !cancel && !S.over && (d.toDisc || d.toFin || (d.at && (d.k === 'rack' || (mine && S.phase === 'draw'))));
  if (!valid) return flyBack(d);
  if (d.toFin) { if (!humanFinish(me.findIndex(x => x.id === d.id))) flyBack(d); else d.float.remove(); return; }   // dizilmemişse taş geri döner
  const fr = d.float.getBoundingClientRect();                             // taş buradan yerine süzülecek
  d.float.remove(); d.el.classList.remove('lifted');
  if (d.toDisc) { humanDiscard(me.findIndex(x => x.id === d.id), fr); return; }
  if (d.k === 'rack') {
    const t = me.find(x => x.id === d.id); if (!t) return render();
    const before = new Map([...document.querySelectorAll('#rack .t[data-id]')].map(el => [+el.dataset.id, el.getBoundingClientRect()]));
    sel = null; setUndo(null); handMade = true; place(t, d.at.r, d.at.x); refresh(); Tutorial.done('move');
    flip(rackEl(t.id), fr, { dur: 260 }); land(rackEl(t.id), 240);
    flipMany(me.filter(o => o !== t).map(o => ({ el: rackEl(o.id), from: before.get(o.id) })), 240);   // itilen komşular da kaysın
    if (typeof Sound !== 'undefined') Sound.playClick();
  } else if (mine && S.phase === 'draw' && d.k === 'deck') humanDrawDeck(d.at, fr);
  else if (mine && S.phase === 'draw' && d.k === 'disc') humanTakeDiscard(d.at, fr);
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
// ---- oyun adı: tıklayınca düzenlenir ----
function showTitle() {
  $('level-chip').textContent = levelName(S.level) + (S.match ? ` · ${I18N.t('len_' + S.match.len)} · ${I18N.t('hand_n', { n: S.match.hand })}` : '');
  $('title').textContent = cur.name; $('title').hidden = false; $('title-input').hidden = true;
}
$('title').onclick = () => {
  const inp = $('title-input'); inp.value = cur.name;
  $('title').hidden = true; inp.hidden = false; inp.focus(); inp.select();
};
$('title-input').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); else if (e.key === 'Escape') { e.target.value = cur.name; e.target.blur(); } };
$('title-input').onblur = e => {
  const v = e.target.value.trim(); if (v && v !== cur.name) { cur.name = v; save(); } showTitle();
  if (v.toLowerCase() === DEV_NAME && !tut) devSeed();
};

// ---- test modu: oyun adı "admin_deneme" yapılınca örnek istatistik/lig verisi yüklenir ve el, okeyi atınca
// biten duruma getirilir. Okeyi ortaya sürükleyince: kalp atışı → çarpma → OKEY! → maç biter → 1.lik → rütbe atlama.
const DEV_NAME = 'admin_deneme';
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
  else if (b.dataset.res === 'rematch') newGame(true, { level: S.level, len: S.match.len });
  else newGame();
});
if ($('rank-btn')) $('rank-btn').onclick = () => League.ladder();
// Geri Al yalnızca oyuncu taşları kendi eliyle dizdiyse anlamlı: o düzen kaybolmasın.
// Art arda Seri → Çift Diz'de elle yapılmış ilk düzen saklı kalır.
let handMade = false;
// İlk açılış: daha önce dil seçilmediyse sor. Tarayıcı dili önceden seçili; üstüne gelinen dilde başlık önizlenir.
async function askLanguage() {
  let saved = null; try { saved = localStorage.getItem('okey.lang'); } catch (e) {}
  const st = await Store.get('settings');
  if (saved || (st.settings && st.settings.lang)) return;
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
    animateRack(() => arrangeRack(mode));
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
window.Game = { newGame, openSave, stop, current: () => cur, state: () => S, levelName };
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
  if ($('sound-btn')) $('sound-btn').title = I18N.t(muted ? 'sound_on' : 'sound_off');
}
// ---- müzik paneli: 7 parça + sürpriz, tek tıkla çalar; müzik ve efekt sesi ayrı ayarlanır ----
const MOOD_KEY = { lofi: 'mood_lofi', ambient: 'mood_ambient', caz: 'mood_jazz', 'hüzünlü': 'mood_sad', makam: 'mood_makam', synth: 'mood_synth', 'neşeli': 'mood_happy', 'sürpriz': 'mood_surprise' };
function renderMusic() {
  const list = $('trk-list'); if (!list || typeof Music === 'undefined') return;
  const curT = Music.current(), playing = Music.isPlaying() && !Sound.isMuted();
  const rows = Music.tracks().map((tr, i) => ({ i, name: I18N.t('trk_' + i), mood: I18N.t(MOOD_KEY[tr.mood] || 'mood_surprise') }));
  rows.push({ i: 7, name: I18N.t('surprise'), mood: curT === 7 && I18N.lang() === 'tr' ? Music.info().name : I18N.t('surprise_d') });
  list.innerHTML = rows.map(r => `<li><button type="button" data-trk="${r.i}" class="${r.i === curT ? 'sel' : ''}${r.i === curT && playing ? ' on' : ''}">` +
    `<span class="eq"><i></i><i></i><i></i></span><b>${r.name}</b><small>${r.mood}</small></button></li>`).join('');
  $('vol-music').value = Math.round(Sound.musicVolume() * 100);
  $('vol-sfx').value = Math.round(Sound.sfxVolume() * 100);
  $('music-muted').hidden = !Sound.isMuted();
}
function musicPop(show) {
  const pop = $('music-pop'); if (!pop) return;
  if (show == null) show = pop.hidden;
  pop.hidden = !show; $('music-btn').classList.toggle('on', show);
  if (show) renderMusic();
}
if ($('music-btn')) $('music-btn').onclick = e => { e.stopPropagation(); musicPop(); };
if ($('trk-list')) $('trk-list').addEventListener('click', e => {
  const b = e.target.closest('[data-trk]'); if (!b || typeof Sound === 'undefined') return;
  if (Sound.isMuted()) { Sound.toggleMute(); updateSoundIcons(); }       // parça seçen müzik duymak ister
  const i = +b.dataset.trk;
  if (i === 7) Sound.surprise(); else Sound.setTrack(i);
  renderMusic();
});
if ($('vol-music')) $('vol-music').oninput = e => Sound.setMusicVolume(e.target.value / 100);
if ($('vol-sfx')) {
  $('vol-sfx').oninput = e => Sound.setSfxVolume(e.target.value / 100);
  $('vol-sfx').onchange = () => Sound.playClick();                          // bırakınca yeni düzeyi duyur
}
document.addEventListener('click', e => { const pop = $('music-pop'); if (pop && !pop.hidden && !e.target.closest('#music-pop, #music-btn')) musicPop(false); });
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
  if (id != null) await chrome.windows.update(id, { focused: true });
  else await chrome.windows.create({ url: chrome.runtime.getURL('game.html?win=1'), type: 'popup', width: 800, height: 660, focused: true });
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
if (WIN) { document.documentElement.classList.add('win'); fit(); addEventListener('resize', fit); }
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
    $('tut-try').hidden = !!st.btn || !!st.watch; $('tut-try').textContent = I18N.t('tut_try');
    $('tut-skip').hidden = tut.step === STEPS.length - 1;
    $('tut-dots').innerHTML = STEPS.map((_, k) => `<i class="${k === tut.step ? 'on' : k < tut.step ? 'done' : ''}"></i>`).join('');
    const W = innerWidth / zoom, H = innerHeight / zoom, cw = card.offsetWidth, ch = card.offsetHeight;
    const r = st.hole && union(st.hole);
    if (!r) {                                                             // ışık yok: kart ortada (izlerken üstte, masayı kapatmasın)
      hole.classList.add('none'); card.dataset.side = '';
      card.style.left = `${(W - cw) / 2}px`; card.style.top = st.watch ? '10px' : `${(H - ch) / 2}px`;
      return;
    }
    hole.classList.remove('none');
    const pad = 6, x = r.left / zoom - pad, y = r.top / zoom - pad, w = r.width / zoom + pad * 2, h = r.height / zoom + pad * 2;
    Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    const below = y + h + 14 + ch <= H - 8, above = y - ch - 14 >= 8;
    const top = below ? y + h + 14 : above ? y - ch - 14 : 8;
    const left = Math.min(Math.max(8, x + w / 2 - cw / 2), W - cw - 8);
    card.style.left = `${left}px`; card.style.top = `${top}px`;
    card.dataset.side = below ? 'top' : above ? 'bottom' : '';
    card.style.setProperty('--ax', `${Math.min(Math.max(18, x + w / 2 - left), cw - 18)}px`);
  }
  function go(k) { tut.step = k; tut.hold = !STEPS[k].watch; render(); requestAnimationFrame(place); }
  // Alıştırmayı başlat. back: dönülecek gerçek oyunun kaydı (yoksa sonunda yeni oyun)
  async function start(back) {
    if (tut) return;
    clearTimeout(timer); await save();
    tut = { step: 0, back, hold: true };
    deal(); showTitle(); render();
    $('tutorial').hidden = false; requestAnimationFrame(place);
  }
  // Rehberi sessizce kapat (oyuncu menüden başka bir oyuna geçti); dönülecek oyun açılmaz
  function abort() { if (!tut) return; tut = null; $('tutorial').hidden = true; mark(); }
  async function end() {
    if (!tut) return;
    const back = tut.back; tut = null;
    $('tutorial').hidden = true; mark(); clearTimeout(timer); resetMoods(); setUndo(null);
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
    setTimeout(() => tut && go(tut.step + 1), action === 'finish' ? 700 : 350);
  }
  function tick() { if (tut && STEPS[tut.step].wait === 'myturn' && S.turn === 0 && S.phase === 'draw') done('myturn'); }
  function nudge() { const c = $('tut-card'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }
  $('tut-next').onclick = () => (tut.step === STEPS.length - 1 ? end() : go(tut.step + 1));
  $('tut-skip').onclick = end;
  document.addEventListener('keydown', e => {
    if (!tut) return;
    if (e.key === 'Escape') end();
    else if ((e.key === 'Enter' || e.key === 'ArrowRight') && STEPS[tut.step].btn) $('tut-next').click();
    else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  addEventListener('resize', () => { if (tut) place(); });
  document.addEventListener('langchange', () => { if (tut) place(); });
  return { start, end, abort, seen, allows, done, tick, place, active: () => !!tut };
})();
window.Tutorial = Tutorial;
// Alıştırmada botlar: desteden çekip çektiğini geri atar; soldaki bot (3) oyuncunun beklediği taşı atar
function tutorialBot() {
  const p = S.turn, h = S.hands[p];
  if (S.phase === 'draw') drawDeck(p);
  const i = p === 3 ? Math.max(0, h.findIndex(t => t.id === tut.need)) : h.length - 1;
  discard(p, i);
  if (typeof Sound !== 'undefined') Sound.playDiscard();
  next();
}
(async () => {                                                            // açılışta son oyuna kaldığı yerden devam
  if (!WIN && typeof chrome !== 'undefined' && chrome.windows) {          // oyun zaten pencerede açıksa ona geç
    const id = await gameWindow().catch(() => null);
    if (id != null) { chrome.windows.update(id, { focused: true }); window.close(); return; }
  }
  await askLanguage();                                                    // ilk açılışta dil sorulur
  await Store.migrate(Okey.validState);
  await archiveFinished();
  LG = await League.load(); renderRank();
  const id = await Store.currentId(), sv = id && await Store.load(id);
  const ok = sv && Okey.validState(sv.state) && !(sv.state.over && !sv.state.match);   // maç öncesinden kalma bitmiş oyun açılmaz
  if (!Tutorial.seen()) Tutorial.start(ok ? sv.id : null);                 // ilk açılış: dilden sonra rehber, sonunda oyuna geçilir
  else if (ok) openSave(sv); else await newGame(false);
})();
})();
