// Maça geçiş kartlarının sahneleri. Portreler ve rütbe figürleriyle aynı çizim dili: renkli yuvarlak zemin, kontur yok,
// düz renk + sağdan tek gölge. Her sahne bir kez oynar: giriş → iş → kart açılmadan hemen önce kapanış hareketi (skin.css, "k-").
// Sahne sırası cümle sırasıdır: 0. sahne pt_q0 cümlesiyle gelir.
const Scenes = (() => {
  const DK = '#33231b', SH = 'rgba(44, 20, 24, .17)', LT = 'rgba(255, 255, 255, .42)';
  const f = (d, col, x = '') => `<path d="${d}" fill="${col}" ${x}/>`;
  const ln = (d, col, w = 2, x = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const el = (x, y, rx, ry, col, k = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${col}" ${k}/>`;
  const box = (x, y, w, h, r, col, k = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${col}" ${k}/>`;
  const at = (x, y, inner, more = '') => `<g transform="translate(${x} ${y})${more}">${inner}</g>`;
  // hareketli parça: sınıf adı + dönme merkezi (sahne koordinatında)
  const mv = (cls, ox, oy, inner, delay = 0) => `<g class="k k-${cls}" style="transform-origin:${ox}px ${oy}px${delay ? `;animation-delay:${delay}s` : ''}">${inner}</g>`;
  const SUIT = ['#96610a', '#2c5f94', '#2f3135', '#ac3a34'];
  const tile = (n, c) => box(-9.5, -11, 19, 26.500, 3.2, '#a08a60') + box(-9.5, -13, 19, 26.5, 3.2, '#f7f1e3') + f('M5.5 -13 H6.300 A3.2 3.2 0 0 1 9.5 -9.8 V10.300 A3.2 3.2 0 0 1 6.3 13.5 H5.5 Z', 'rgba(90, 60, 20, .08)') +
    (n === '*' ? f('M0 -8.500 L2.200 -3 L8 -2.600 L3.600 1.200 L5 7 L0 3.800 L-5 7 L-3.6 1.2 L-8 -2.6 L-2.2 -3 Z', SUIT[c]) :
      `<text y="3.4" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="15" fill="${SUIT[c]}">${n}</text>` + el(0, 8.4, 1.6, 1.6, SUIT[c]));
  const glint = (x, y, s, i) => at(x, y, mv('glint', 0, 0, f('M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5 Z', '#fff6d8'), i), ` scale(${s})`);
  const steam = (x, y, i) => mv('steam', x, y, ln(`M${x} ${y} c-4 -4 3 -7 -.5 -12 c-2 -3 1 -5 1 -7`, 'rgba(255, 255, 255, .75)', 2.6), i);
  const floor = (rx = 30, y = 34) => el(0, y, rx, 3.6, SH);
  const arm = (deg, col, skin, i) => `<g transform="rotate(${deg})">${mv('grab', 0, 0, box(-8, 25, 16, 60, 4, col) + box(2, 25, 6, 60, 3, SH) + box(-9, 20, 18, 8, 3, '#efe6d2') + el(0, 14, 9, 8.5, skin) +
    [-7.8, -3.8, .2, 4.2].map((x, k) => box(x, 3 + Math.abs(k - 1.4), 3.700, 11, 1.85, skin)).join('') + ln('M-4 9 V13 M0 8.500 V13 M4 9 V13', 'rgba(90, 40, 20, .22)', .9) + box(-12.500, 9, 5, 10, 2.5, skin, 'transform="rotate(-28 -10 14)"'), i)}</g>`;
  const die = P => box(-9.500, -7.500, 19, 19, 4.4, '#cbbd9c') + box(-9.5, -9.5, 19, 19, 4.4, '#fbf5e6') + P.map(([x, y]) => el(x, y, 1.9, 1.9, P.length === 6 ? '#ac3a34' : '#2f3135')).join('');

  const LIST = [
    // 0 çay: şeker düşer, kaşık karıştırır; kapanışta kaşık bardağa "tın" vurur, buhar yükselir
    ['#7fa7b8', floor(30, 35) + el(0, 32, 27, 6.4, '#8e3832') + el(0, 30.4, 27, 6, '#b9524a') + el(0, 29.8, 17, 3.4, '#9c423b') +
      mv('spoon', 0, 6, ln('M2 14 L11 -30', '#b4bcc3', 3) + el(11.6, -32, 3.200, 4.6, '#cfd5d9', 'transform="rotate(12 11.6 -32)"')) + mv('cube', 0, 0, box(-9, -16, 8, 7.500, 1.5, '#f7f2e8') + box(-3.400, -16, 2.4, 7.5, 1.2, SH)) +
      at(0, 3, f('M-8 -11 H8 C8 -5.4 4.2 -3 4.2 .6 C4.2 4.2 7.6 6 7.6 12 C5 13.4 -5 13.4 -7.6 12 C-7.6 6 -4.2 4.2 -4.2 .6 C-4.2 -3 -8 -5.4 -8 -11 Z', 'rgba(236, 244, 246, .55)') +
        f('M-7.2 -7.6 H7.2 C6.2 -4.2 3.6 -2.6 3.6 .6 C3.6 4.4 6.7 6.4 6.8 11 C4 12.2 -4 12.2 -6.8 11 C-6.7 6.4 -3.6 4.4 -3.6 .6 C-3.6 -2.6 -6.2 -4.2 -7.2 -7.6 Z', '#a8452a', 'opacity=".93"') +
        f('M3 -7.6 H7.2 C6.2 -4.2 3.6 -2.6 3.6 .6 C3.6 4.4 6.7 6.4 6.8 11 C5.8 11.5 4.4 11.8 3 11.9 C4.2 7 1 4.6 1 .6 C1 -2.6 3.4 -4.4 3 -7.6 Z', 'rgba(60, 12, 8, .24)') + el(0, -7.6, 7.2, 1.5, '#c96a41') +
        ln('M-8 -11 Q0 -9.4 8 -11', '#d3a950', 1.1) + ln('M-5.4 -5.6 C-4.4 -3.8 -2.6 -2 -2.6 .6 C-2.6 3.6 -4.8 5.6 -5.2 9', 'rgba(255, 255, 255, .5)', 1.1), ' scale(2.15)') +
      steam(-6, -25, 0) + steam(4, -27, .18) + glint(19, -22, 1.1, 0)],
    // 1 cep: iki taş ceketin cebine iner; kapanışta biri başını çıkarıp geri saklanır
    ['#d9a066', `<g clip-path="url(#scd)">` + box(-60, -60, 120, 120, 0, '#46607d') + f('M10 -60 H60 V60 H22 C34 20 30 -20 10 -60 Z', SH) + f('M-60 -60 H-16 L-4 -4 L-24 -16 L-60 -34 Z', '#384e68') + f('M-16 -60 H4 L-4 -4 Z', '#efe6d2') + f('M-9 -60 H-1 L-3 -26 L-5.500 -20 L-8 -26 Z', '#a8453d') +
      ln('M-4 -4 V60', '#384e68', 1.6) + [12, 30].map(y => el(-10, y, 2.6, 2.6, '#d3a950') + el(-10.600, y - .7, .9, .9, LT)).join('') + box(4, 1, 34, 5, 2, '#2c3f56') +
      at(14, 6, mv('slip', 0, 0, tile(7, 1))) + at(28, 6, mv('slip2', 0, 0, tile('*', 3))) + f('M3 3 H39 V27 Q39 34 32 34 H10 Q3 34 3 27 Z', '#526e8d') + f('M31 3 H39 V27 Q39 34 32 34 H24 Q31 24 31 3 Z', SH) + ln('M6.500 7 H35.500', 'rgba(255, 255, 255, .35)', 1.1, 'stroke-dasharray="3 3"') + `</g>`],
    // 2 "bu el benim": üç el aynı okeye uzanır; kapanışta kapışırlar, taş aradan sıçrar
    ['#8fae7c', `<g clip-path="url(#scd)">${arm(0, '#a8453d', '#e6b48c', 0)}${arm(122, '#4f7396', '#c98d68', .08)}${arm(238, '#c08f3c', '#efc3a0', .16)}</g>` + mv('prize', 0, 0, tile('*', 3)) + glint(17, -30, 1, .1) + glint(-16, -24, .7, .2)],
    // 3 ıstaka: bez bir uçtan öbür uca siler; kapanışta taşlar sırayla selam durur, ahşap parlar
    ['#7f9fc0', floor(40, 35) + [-25, -8.4, 8.2, 24.8].map((x, i) => at(x, -2, mv('bow', 0, 14, tile([3, 4, 5, 6][i], 3), i * .07), ' scale(.86)')).join('') +
      f('M-38 9 H38 L42 28 H-42 Z', '#a87850') + f('M20 9 H38 L42 28 H16 Z', SH) + box(-43, 26, 86, 8, 2.6, '#7a5234') + ln('M-36 11.500 H36', 'rgba(255, 235, 205, .5)', 1.6) + ln('M-33 18 H-8 M2 21 H29', 'rgba(70, 36, 16, .22)', 1.2) +
      mv('wipe', 0, 0, f('M-13 12 C-14 7 -6 6 0 7 C7 6 14 8 13 13 L15 27 C8 30 4 26 0 28 C-5 30 -10 27 -15 28 Z', '#e9e2d2') + ln('M-10 14 L-11 25 M10 14 L11.500 24', '#a8453d', 1.6) + el(0, 11, 9.500, 6, '#e6b48c') + [-7, -2.6, 1.8, 6.2].map(x => box(x - 1.900, 11, 3.8, 8.500, 1.9, '#e6b48c')).join('') + ln('M-4.700 13 V17 M-.4 13 V17 M4 13 V17', 'rgba(90, 40, 20, .22)', .9)) + glint(-24, 14, .9, 0) + glint(6, 20, 1.2, .12) + glint(30, 14, .8, .24)],
    // 4 çift: iki 8 çaktırmadan birbirine sokulur; kapanışta kavuşurlar
    ['#c9958f', floor(28, 30) + mv('paira', 0, 0, at(-11.500, 10, tile(8, 1), ' scale(1.2)')) + mv('pairb', 0, 0, at(11.5, 10, tile(8, 1), ' scale(1.2)')) + mv('heart', 0, -22, f('M0 -14 C-3 -22 -14 -21 -13 -12.500 C-12.5 -6.500 -4 -2.500 0 1.500 C4 -2.5 12.5 -6.5 13 -12.5 C14 -21 3 -22 0 -14 Z', '#b4443f', 'transform="translate(0 -14)"') + ln('M-9 -28 C-9 -31 -7 -32 -5.500 -31.500', LT, 1.8))],
    // 5 yancılar: hasır iskemle kayarak gelir, sallanıp durur; kapanışta kasket sırtlığa konar
    ['#a3b48a', mv('chair', -17, 35, floor(26, 36) + box(-16, -30, 4.6, 40, 2, '#7a4f33') + box(11.400, -30, 4.6, 40, 2, '#6b442b') + box(-14, -28, 28, 7, 3, '#a87248') + box(-14, -15, 28, 5, 2.4, '#9a6640') + ln('M-10 -26 H8', 'rgba(255, 235, 205, .4)', 1.2) +
      box(-13, 8, 4, 22, 1.6, '#5d3a25') + box(9, 8, 4, 22, 1.6, '#5d3a25') + box(-19, 8, 4.800, 28, 2, '#8a5a3a') + box(14.200, 8, 4.8, 28, 2, '#7a4f33') + box(-16, 21, 32, 3.4, 1.6, '#8a5a3a') + f('M-16 0 H16 L21 7 H-21 Z', '#d9b36c') + box(-21, 7, 42, 4, 1.8, '#b98d48') + ln('M-13 2 H13 M-17 4.800 H17', 'rgba(110, 70, 20, .3)', 1) + f('M9 0 H16 L21 7 V11 H12 Z', SH)) +
      mv('cap', 12, -30, f('M-2 -29 C-3 -42 27 -42 26 -29 Z', '#5c6470') + f('M14 -39 C22 -38 26.500 -34 26 -29 H16 C18 -33 17 -36 14 -39 Z', SH) + f('M-9 -27 C-7 -31.500 2 -31 8 -30 L26 -29 C26 -26.500 12 -26 4 -26 C-2 -26 -8 -25 -9 -27 Z', '#4a515c') + el(12, -39.200, 1.8, 1.2, '#4a515c'))],
    // 6 tespih: askıdan sallanır, yavaşlar; kapanışta bir tur savrulup püskülü oturur
    ['#c2a873', box(-20, -41, 40, 5, 2.4, '#7a5234') + el(0, -33.500, 3.4, 3.4, '#c79c4b') + mv('swing', 0, -34, ln('M0 -33 C24 -26 24 14 0 21 C-24 14 -24 -26 0 -33', '#6b241d', 1.2) +
      Array.from({ length: 22 }, (_, i) => { const t = (i + .5) / 22 * Math.PI * 2, y = -6 - 27 * Math.cos(t), x = 18.5 * Math.sin(t); return el(x.toFixed(1), y.toFixed(1), 3.7, 3.7, i === 7 || i === 14 ? '#d3a950' : '#a03a30') + el((x - 1.1).toFixed(1), (y - 1.2).toFixed(1), 1.1, 1.1, LT); }).join('') +
      mv('tassel', 0, 21, box(-3, 19, 6, 9, 2.6, '#8a2f27') + el(0, 29, 3.4, 2.4, '#d3a950') + f('M-3 30 H3 L6 42 H-6 Z', '#c08f3c') + ln('M-2 32 L-3 41 M0 32 V41 M2 32 L3 41', '#94691f', .9))) + glint(17, -12, 1, .1)],
    // 7 gaz lambası: fitil kısık titrer; kapanışta düğme döner, alev büyür, ışık yayılır
    ['#4c5a76', `<defs><radialGradient id="scg"><stop offset="0" stop-color="#ffdf94" stop-opacity=".85"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient></defs>` + floor(24, 36) + mv('glow', 0, -6, el(0, -6, 44, 44, 'url(#scg)')) + ln('M17 20 C30 16 30 30 17 28', '#a8453d', 3) +
      box(-15, 31, 30, 5, 2.4, '#c79c4b') + f('M-19 17 C-19 12.500 19 12.5 19 17 C21 26 13 31 8 31.500 H-8 C-13 31 -21 26 -19 17 Z', '#b4544a') + f('M8 13.800 C14 14 19 15 19 17 C21 26 13 31 8 31.5 H2 C10 28 12 20 8 13.8 Z', SH) + ln('M-14 18 C-14.500 22 -12.500 25 -10 27', LT, 1.8) + box(-10, 7, 20, 6.500, 2, '#c79c4b') +
      mv('knob', 14, 10, el(14, 10, 3.6, 3.6, '#a47a35') + ln('M14 7.600 V12.400', '#6b4d1e', 1.2)) + mv('flame', 0, 6, f('M0 6.500 C-6.500 2.500 -5 -6 0 -15 C5 -6 6.5 2.5 0 6.5 Z', '#eda444') + f('M0 5.500 C-3 3 -2.500 -1.500 0 -6 C2.500 -1.5 3 3 0 5.5 Z', '#fbe6a8')) +
      f('M-9 7.500 C-18 0 -16 -12 -7 -20 V-35 H7 V-20 C16 -12 18 0 9 7.5 Z', 'rgba(232, 242, 246, .24)') + ln('M-7 -35 H7', 'rgba(255, 255, 255, .7)', 1.8) + ln('M-10 -10 C-12 -5 -11.500 0 -9 3.500', 'rgba(255, 255, 255, .6)', 1.8)],
    // 8 kahve: köpük kabarır, cezve eğilip fincana döker; kapanışta fincandan buhar çıkar
    ['#b7a58c', floor(38, 35) + mv('stream', 17, -24, ln('M17.500 -24 V17', '#6b4530', 3)) + mv('pot', 8, -15, ln('M-20 -11 L-42 -20', '#5b3b28', 5) + ln('M-22 -13 L-40 -20.500', 'rgba(255, 235, 205, .3)', 1.2) +
      mv('foam', -9, -13, f('M-21 -13 C-22 -19 -16 -22 -12 -20 C-9 -24.500 -1 -24 1 -20 C5 -21 7 -17 4 -13 Z', '#c79a6c') + el(-13, -17, 2.4, 1.7, '#dfbd95') + el(-3, -18.500, 2.9, 1.8, '#dfbd95')) +
      f('M-22 -14 H4 C2 -8 2 -4 6 2 C10 10 5 18 0 18 H-18 C-23 18 -28 10 -24 2 C-20 -4 -20 -8 -22 -14 Z', '#bd7448') + f('M-3 -14 H4 C2 -8 2 -4 6 2 C10 10 5 18 0 18 H-7 C0 12 2 6 -1 0 C-4 -5 -4 -9 -3 -14 Z', SH) + f('M2 -16 L11 -17.500 L4 -9 Z', '#bd7448') + box(-24, -16.500, 29, 4, 2, '#d1895b') + ln('M-20 0 C-22 5 -21.500 10 -19 13', 'rgba(255, 235, 215, .5)', 2.4)) +
      el(22, 33, 17, 3.6, '#cfc7b8') + ln('M32 20 C39 19 38 28 31 27', '#ddd5c6', 2.8) + f('M11 16 H33 C33 25 29 32 22 32 C15 32 11 25 11 16 Z', '#f0e9dc') + f('M26 16 H33 C33 25 29 32 22 32 C26 28 27 22 26 16 Z', SH) + el(22, 16, 11, 2.900, '#ddd2bf') + mv('fill', 22, 16.500, el(22, 16.5, 9.4, 2.2, '#6b4530')) + ln('M14 22 Q22 25 30.500 22', '#6c8fa6', 1.8) + steam(19, 8, .1) + steam(27, 9, .25)],
    // 9 tavla: zarlar yuvarlanıp altı-beş durur; kapanışta pullar yerine oturur
    ['#9db0a0', box(-38, -29, 76, 64, 5, '#5f3d27') + box(-38, -32, 76, 63, 5, '#8a5c3e') + [-34, 2].map(x => box(x, -28, 32, 55, 2, '#d6b07c') + [0, 1, 2, 3].map(i => f(`M${x + i * 8} -28 h8 l-4 21 Z`, i % 2 ? '#8f4038' : '#6b4a34') + f(`M${x + i * 8} 27 h8 l-4 -21 Z`, i % 2 ? '#6b4a34' : '#8f4038')).join('')).join('') + ln('M0 -31 V30', '#5f3d27', 1.6) +
      [[-30, 23], [-30, 15], [30, -24]].map(([x, y]) => el(x, y + 1, 3.900, 3.9, '#2b1d15') + el(x, y, 3.9, 3.9, '#4a3528') + el(x, y, 2, 2, '#5d4536')).join('') + [0, 1, 2].map(i => mv('pul', 0, 0, el(30, 23 - i * 8 + 1, 3.9, 3.9, '#b9a785') + el(30, 23 - i * 8, 3.9, 3.9, '#f3ead6') + el(30, 23 - i * 8, 2, 2, '#ded2b8'), i * .09)).join('') +
      at(-12, 2, mv('dice', 0, 0, die([[-4.500, -5.500], [4.500, -5.5], [-4.5, 0], [4.5, 0], [-4.5, 5.500], [4.5, 5.5]]))) + at(13, 6, mv('dice', 0, 0, die([[-4.5, -4.5], [4.5, -4.5], [0, 0], [-4.5, 4.500], [4.5, 4.5]]), .12))],
    // 10 kahvenin kedisi: taşı patisiyle dürter; kapanışta taş masadan düşer, kedi göz kırpar
    ['#d6b98a', `<g clip-path="url(#scd)">` + mv('tail', -22, 20, ln('M-20 24 C-38 20 -26 -2 -36 -12', '#77706c', 7)) + el(0, 22, 24, 24, '#8d8681') + f('M8 0 C22 4 26 20 24 34 H10 C16 22 16 10 8 0 Z', SH) + f('M-7 10 C-6 26 6 26 7 10 Z', '#ece4d8') +
      mv('ear', -11, -17, f('M-18 -12 C-19 -22 -17 -29 -15 -31 C-9 -28 -5 -24 -3 -20 Z', '#8d8681') + f('M-15 -17 C-15.500 -23 -14.500 -26 -14 -27 C-11 -25 -9 -23 -7.500 -20.500 Z', '#c99a92')) + f('M18 -12 C19 -22 17 -29 15 -31 C9 -28 5 -24 3 -20 Z', '#7d7672') + f('M15 -17 C15.500 -23 14.500 -26 14 -27 C11 -25 9 -23 7.500 -20.5 Z', '#b98981') +
      el(0, -8, 19.500, 16, '#8d8681') + f('M7 -23 C24 -19 24 3 7 7 C15 -2 15 -14 7 -23 Z', SH) + ln('M0 -23 V-16 M-6 -22 L-5 -17 M6 -22 L5 -17', '#6d6662', 2.2) + el(0, -1.500, 8, 5.6, '#ece4d8') + mv('blink', 0, -10, el(-8, -10, 4.4, 4.6, '#d9c25f') + el(8, -10, 4.4, 4.6, '#d9c25f') + mv('look', 0, 0, el(-8, -10, 1.7, 3.8, DK) + el(8, -10, 1.7, 3.8, DK) + el(-7.300, -11.600, .8, .8, '#fff') + el(8.700, -11.6, .8, .8, '#fff'))) +
      f('M-2.200 -4.500 H2.200 L0 -2 Z', '#b9736c') + ln('M0 -2 V0 M-3.500 .5 Q-1.500 2 0 0 Q1.500 2 3.500 .5', '#5b4a44', 1.1) + ln('M-13 -3 L-24 -5 M-13 -.5 L-24 1 M13 -3 L24 -5 M13 -.5 L24 1', 'rgba(255, 255, 255, .6)', .9) +
      box(-60, 19, 120, 60, 0, '#a87850') + box(-60, 19, 120, 4, 0, '#c1905f') + ln('M-40 31 H-8 M4 36 H34', 'rgba(70, 36, 16, .2)', 1.4) + box(-17, 13, 11, 10, 5, '#ece4d8') + at(26, 9.500, mv('fall', 0, 0, tile(9, 0)), ' scale(.74)') + mv('paw', 6, 20, box(4, 12.500, 14, 10, 5, '#ece4d8') + ln('M13.500 16 V20 M16 16.5 V19.500', 'rgba(90, 40, 20, .25)', .9)) + `</g>`],
    // 11 radyo: ibre istasyon arar; kapanışta bulur, radyo tempo tutar, notalar uçar
    ['#c48f76', floor(36, 34) + mv('beat', 0, 32, ln('M22 -16 L37 -38', '#aeb6bd', 1.8) + el(37, -38, 1.9, 1.9, '#cfd5d9') + ln('M-20 -15 C-20 -27 14 -27 14 -15', '#5d3a25', 3.4) + box(-27, 28, 9, 5, 2, '#4a2f20') + box(18, 28, 9, 5, 2, '#4a2f20') + box(-36, -17, 72, 47, 8, '#8f5b3a') + f('M20 -17 H28 A8 8 0 0 1 36 -9 V22 A8 8 0 0 1 28 30 H14 C24 16 26 0 20 -17 Z', SH) + ln('M-29 -13.500 H26', 'rgba(255, 235, 205, .4)', 1.4) +
      box(-30, -9, 32, 32, 4, '#e3d3ae') + [-4, 1, 6, 11, 16].map(y => ln(`M-26 ${y + 1} H-2`, '#a88f62', 1.9)).join('') + box(7, -9, 24, 13, 2.4, '#f5ead0') + ln('M10 -5 V-2 M14 -5 V-3 M18 -5 V-2 M22 -5 V-3 M26 -5 V-2', '#7a6448', 1) + mv('needle', 0, 0, ln('M11 -7 V2', '#ac3a34', 1.5)) +
      mv('knob', 12, 15, el(12, 15, 5.4, 5.4, '#d3a950') + ln('M12 11.500 V14.500', '#6b4d1e', 1.5)) + el(26, 15, 5.4, 5.4, '#d3a950') + ln('M28.500 12.500 L26.800 14.200', '#6b4d1e', 1.5)) +
      [[-22, -24, 0], [4, -30, .16]].map(([x, y, d], i) => mv('note', x, y, el(x, y, 4, 3, '#f7efdc', `transform="rotate(-18 ${x} ${y})"`) + ln(`M${x + 3.500} ${y - 1} V${y - 14}` + (i ? ` M${x + 3.5} ${y - 14} L${x + 10} ${y - 11}` : ` C${x + 5} ${y - 10} ${x + 9} ${y - 11} ${x + 8} ${y - 6}`), '#f7efdc', 1.900), d)).join('')],
    // 12 simit: yuvarlanıp tabağa oturur; kapanışta bir ısırık gider, susamlar dökülür
    ['#8fb0ab', el(1, 4, 41, 40, SH) + el(0, 0, 40, 40, '#efe8da') + el(0, 0, 29, 29, '#e4dbc9') + el(0, 0, 28, 28, '#efe8da') + ln('M-33 -8 A34 34 0 0 1 -8 -33', 'rgba(255, 255, 255, .8)', 2.4) + mv('roll', 0, 0, el(1.500, 2.500, 25, 25, SH) + `<circle r="17.500" fill="none" stroke="#a8622c" stroke-width="13"/><circle cx="-.8" cy="-1" r="17.500" fill="none" stroke="#c07a3c" stroke-width="9.500"/>` +
      ln('M-13 -13 q5 3 3 8 M5 -18 q-1 5 4 7 M18 0 q-5 1 -6 6 M8 17 q-2 -5 -7 -5 M-14 11 q4 -3 9 0', 'rgba(110, 56, 20, .45)', 1.5) + Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 14 + (i * 7 % 8); return el((Math.cos(a) * r).toFixed(1), (Math.sin(a) * r).toFixed(1), 1.35, .85, '#f3dfb2', `transform="rotate(${i * 47 % 180} ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)})"`); }).join('')) +
      mv('bite', 17, -17, [[10, -21, 6], [17, -16, 7], [21, -8.500, 6], [20, -22, 9]].map(([x, y, r]) => el(x, y, r, r, '#efe8da')).join('')) + [[26, -26], [30, -14], [15, -31], [31, -21]].map(([x, y], i) => mv('crumb', x, y, el(x, y, 1.500, 1, '#c08a4a'), i * .04)).join('')],
    // 13 duvar saati: "son el" derken yelkovan alıp başını gider; kapanışta saat çalar
    ['#93a4bd', mv('chime', 0, -40, el(0, -42, 3, 3, '#a47a35') + f('M-20 -30 C-20 -44 20 -44 20 -30 V34 Q20 39 15 39 H-15 Q-20 39 -20 34 Z', '#7a5234') + f('M9 -40 C17 -39 20 -36 20 -30 V34 Q20 39 15 39 H7 C14 20 14 -20 9 -40 Z', SH) + box(-11.500, 6, 23, 28, 3, '#3f281b') +
      mv('pend', 0, 2, ln('M0 4 V24', '#d3a950', 1.8) + el(0, 26, 5.2, 5.2, '#d3a950') + el(-1.500, 24.500, 1.5, 1.5, LT)) + ln('M-8 9 L-2 9 M-8 12 V18', 'rgba(255, 255, 255, .28)', 1.4) + el(0, -17, 17, 17, '#c79c4b') + el(0, -17, 14.800, 14.8, '#f7efdc') + Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30} 0 -17)">${ln('M0 -29.500 V-27.500', '#6b5a48', i % 3 ? 1 : 1.9)}</g>`).join('') +
      mv('hour', 0, -17, ln('M0 -17 V-24.500', DK, 2.6)) + mv('min', 0, -17, ln('M0 -17 V-28', DK, 1.7)) + el(0, -17, 1.8, 1.8, '#ac3a34')) + [-1, 1].map(s => mv('ring', 0, -30, ln(`M${s * 25} -36 q${s * 5} 6 0 13 M${s * 31} -40 q${s * 8} 10 0 21`, '#f7efdc', 2.2))).join('')],
  ].map(([bg, art]) => [bg, art.replace(/(\d*\.\d*?[1-9])0+(?=\D)/g, '$1')]);
  // zemin: portrelerdeki gibi düz renk, sol üstten hafif ışık
  const frame = (bg, art) => `<svg class="scene" viewBox="-52 -52 104 104" aria-hidden="true"><defs><clipPath id="scd"><circle r="47"/></clipPath></defs><circle cy="3" r="47" fill="rgba(0, 0, 0, .2)"/><circle r="47" fill="${bg}"/>` + f('M-47 0 A47 47 0 0 1 47 0 A52 44 0 0 0 -47 0 Z', 'rgba(255, 255, 255, .1)') + `${art}</svg>`;
  const html = i => frame(...LIST[i]);
  // son görülen sahneler tekrar gelmesin (popup kapanıp açılsa da hatırlanır)
  function pick() {
    let seen = []; try { seen = JSON.parse(localStorage.getItem('okey.scenes')) || []; } catch (e) {}
    if (!Array.isArray(seen)) seen = [];
    const free = LIST.map((_, i) => i).filter(i => !seen.includes(i)), i = free.length ? free[Math.floor(Math.random() * free.length)] : 0;
    try { localStorage.setItem('okey.scenes', JSON.stringify([...seen, i].slice(-(LIST.length - 4)))); } catch (e) {}
    return i;
  }
  return { count: LIST.length, html, pick, kit: { f, ln, el, box, at, mv, tile, glint, steam, floor, frame, SH, LT, DK } };   // kit: özel gün sahneleri (scenes-days.js) aynı fırçayla çizilir
})();
