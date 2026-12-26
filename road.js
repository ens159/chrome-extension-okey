// Mahalle Yolu'nun resmi: soldan sağa tek parça bir sokak. Her ligde yol, binalar ve günün saati değişir:
// 0 bahçeler (sabah, toprak yol) · 1 kahvehane sokağı (öğle, arnavut kaldırımı) · 2 çarşı (gün batımı, taş döşeme) · 3 meydan (gece, mozaik).
// Çizim dili oyunun geri kalanıyla aynı: kontursuz düz renk, ışık soldan, gölge sağda. Yazı ve düğmeler league.js'te.
const RoadArt = (() => {
  const H = 400, BASE = 236;                                               // BASE: binaların bastığı çizgi
  const n = v => +v.toFixed(1);
  const R = (x, y, w, h, c, r = 0, k = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${c}"${r ? ` rx="${r}"` : ''} ${k}/>`;
  const P = (d, c, k = '') => `<path d="${d}" fill="${c}" ${k}/>`;
  const C = (x, y, r, c, k = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${c}" ${k}/>`;
  const SH = 'rgba(40,24,30,.13)';                                         // sağdan gelen gölge
  const y = x => 266 + 9 * Math.sin(x / 175);                              // yolun ortası

  // ---- bahçeler ----
  const tree = (x, s = 1, c = '#86a56b') => `<g transform="translate(${x} ${BASE}) scale(${s})">` + R(-4, -34, 8, 36, '#8a684a') + C(0, -56, 27, c) + C(-17, -44, 17, c) + C(18, -42, 18, c) + P('M9 -81.500A27 27 0 0 1 24 -69A18 18 0 0 1 18 -24A20 20 0 0 1 2 -30C18 -40 20 -62 9 -81.500Z', SH) + '</g>';
  const cottage = (x, wall = '#ecdcc0', roof = '#bb7a5c') => `<g transform="translate(${x} ${BASE})">` + R(-44, -62, 88, 64, wall) + R(22, -62, 22, 64, SH) + P('M-52 -60L-30 -92H30L52 -60Z', roof) + P('M30 -92L52 -60H26L12 -92Z', SH) + R(16, -104, 12, 20, '#a5694f') +
    R(-9, -36, 20, 38, '#7f9a86', 3) + R(-34, -44, 17, 19, '#a9c4c6', 2) + R(-36, -26, 21, 4, '#fff6e2') + '</g>';
  const wall = (x, w) => { let s = R(x, BASE - 22, w, 24, '#cfbd9c', 2) + R(x, BASE - 26, w, 6, '#dfd0b2', 2); for (let i = 14; i < w - 12; i += 26) s += R(x + i, BASE - 14 + (i % 4) * 2, 13, 5, 'rgba(110,84,56,.16)', 2); return s; };
  const laundry = x => `<path d="M${x} ${BASE - 66}Q${x + 45} ${BASE - 54} ${x + 90} ${BASE - 66}" fill="none" stroke="#8a7a66" stroke-width="1.5"/>` + R(x - 2, BASE - 70, 4, 72, '#8a684a') + R(x + 88, BASE - 70, 4, 72, '#8a684a') +
    R(x + 14, BASE - 62, 16, 22, '#f3ead8', 2) + R(x + 36, BASE - 60, 20, 16, '#c98a72', 2) + R(x + 62, BASE - 62, 15, 24, '#8fb0bd', 2);
  let lights = [];                                                          // gece temasında yanan pencereler ve fenerler (isik.css açar)
  // ---- ortak: bitişik ev. o: { w, h, wall, roof, shop, awning, cumba, lit } ----
  const house = (x, o0) => { const o = { ...o0, h: Math.round(o0.h * 1.2) };
    const { w, h, wall: c, roof = '#a9674e', lit } = o, win = lit ? '#f4cf86' : '#9fb8bd', g = [];
    g.push(R(0, -h, w, h + 2, c), R(w * .68, -h - 25, 11, 16, '#8a5644'), R(w * .68 - 2, -h - 27, 15, 4, '#a5694f', 1), P(`M-4 ${-h}L6 ${-h - 15}H${w - 6}L${w + 4} ${-h}Z`, roof), `<path d="M2 ${-h - 5}H${n(w - 2)}M5 ${-h - 10}H${n(w - 5)}" stroke="rgba(255,238,214,.2)" stroke-width="1.400"/>`, R(-4, -h, w + 8, 3.5, 'rgba(50,28,24,.24)'), R(w - 16, -h, 16, h + 2, SH));
    const cols = Math.max(2, Math.round(w / 34)), step = w / cols;
    for (let fy = -h + 14, f = 0; fy < -62; fy += 38, f++) for (let i = 0; i < cols; i++) {
      const wx = step * (i + .5) - 8, off = lit && (i * 3 + f * 5 + Math.round(x)) % 4 === 0;
      g.push(R(wx - 2, fy - 2, 20, 27, 'rgba(255,248,230,.45)', 2), R(wx, fy, 16, 23, off ? '#5b5f7e' : win, 1), R(wx + 7.200, fy, 1.600, 23, 'rgba(60,40,40,.25)'), R(wx, fy + 10, 16, 1.4, 'rgba(60,40,40,.2)'));
      if ((i * 3 + f * 5 + Math.round(x)) % 3) lights.push(R(x + wx, BASE + fy, 16, 23, '#f2c574', 1) + R(x + wx + 7.2, BASE + fy, 1.6, 23, 'rgba(60,40,40,.35)'));
      if ((i + f + Math.round(w)) % 3 === 0) g.push(R(wx - 2, fy + 20, 20, 5, '#8d5f42', 1), C(wx + 2, fy + 19, 3, '#7d9a5c'), C(wx + 8, fy + 18, 3.4, '#8dab69'), C(wx + 14, fy + 19, 3, '#7d9a5c'), C(wx + 4, fy + 17, 1.5, '#d9705a'), C(wx + 12, fy + 17, 1.5, '#e8c06a'));
    }
    if (o.cumba) g.push(R(w * .24, -h + 6, w * .52, 46, o.cumba, 3), P(`M${n(w * .24)} ${-h + 52}H${n(w * .76)}L${n(w * .7)} ${-h + 60}H${n(w * .3)}Z`, SH), R(w * .3, -h + 13, w * .17, 27, win, 2), R(w * .53, -h + 13, w * .17, 27, win, 2));
    if (o.shop) {
      g.push(R(8, -42, w - 16, 44, '#5d4438', 2), R(12, -38, w * .5, 34, lit ? '#f4cf86' : '#c9d5cf', 2), R(w * .5 + 18, -38, w * .5 - 30, 40, '#8b6248', 2));
      const k = 7, sw = (w + 4) / k; for (let i = 0; i < k; i++) g.push(P(`M${n(-2 + i * sw)} -56H${n(-2 + (i + 1) * sw)}V-42A${n(sw / 2)} ${n(sw / 2)} 0 0 1 ${n(-2 + i * sw)} -42Z`, i % 2 ? '#f3e8d2' : o.shop));
      g.push(R(-2, -58, w + 4, 5, 'rgba(50,28,24,.22)'));
    } else g.push(R(w / 2 - 10, -36, 20, 38, '#7a5744', 3), R(w / 2 - 10, -36, 20, 5, 'rgba(255,240,210,.25)', 2));
    return `<g transform="translate(${n(x)} ${BASE})">${g.join('')}</g>`;
  };
  const table = x => `<g transform="translate(${x} ${BASE + 3})">` + R(-15, -22, 30, 4, '#8d5f42', 2) + R(-2, -20, 4, 20, '#6f4a34') + R(-34, -13, 14, 4, '#c08a52', 2) + R(-33, -10, 3, 10, '#8d5f42') + R(-24, -10, 3, 10, '#8d5f42') + R(20, -13, 14, 4, '#c08a52', 2) + R(21, -10, 3, 10, '#8d5f42') + R(30, -10, 3, 10, '#8d5f42') +
    P('M-6 -33H2L.8 -28L2 -23H-6L-4.800 -28Z', '#b5452f') + R(5, -25, 5, 3, '#fff6e2', 1) + '</g>';
  const crates = (x, a, b) => `<g transform="translate(${x} ${BASE + 4})">` + [0, 1].map(i => R(i * 27, -13, 25, 14, '#a5764c', 2) + R(i * 27, -8, 25, 2, 'rgba(60,30,10,.2)') + [0, 1, 2].map(j => C(i * 27 + 5 + j * 7.500, -15, 4.600, i ? b : a)).join('')).join('') + '</g>';
  const simit = x => `<g transform="translate(${x} ${BASE + 4})">` + R(-24, -30, 48, 22, '#b0523f', 3) + R(10, -30, 14, 22, SH, 3) + R(-20, -48, 40, 18, 'rgba(226,240,240,.75)', 2) + R(-26, -52, 52, 5, '#f3e8d2', 2) + [-13, -4, 5, 14].map(i => `<circle cx="${i}" cy="-37" r="4" fill="none" stroke="#b9772f" stroke-width="3"/>`).join('') + [-14, 14].map(i => C(i, -5, 7, '#4c3a34') + C(i, -5, 2.5, '#d9b266')).join('') + R(24, -28, 12, 3, '#6f4a34', 1) + '</g>';
  const cat = (x, c = '#c98a52') => `<g transform="translate(${x} ${BASE + 4})">` + P('M7 -3C15 -4 13 -13 10 -14C12 -9 9 -7 6 -7Z', c) + P('M-6 0C-8 -8 -5 -12 -1 -12C5 -12 8 -6 7 0Z', c) + C(-4, -14, 5.5, c) + P('M-9 -16L-8.500 -22L-5 -18.500ZM1 -16L.500 -22L-3 -18.500Z', c) + C(-6, -14, .9, '#3a2622') + C(-2.5, -14, .9, '#3a2622') + P('M2 -11C6 -10 8 -5 7 0H3C5 -4 4 -8 2 -11Z', SH) + '</g>';
  const pot = (x, c = '#d9705a') => `<g transform="translate(${x} ${BASE + 4})">` + P('M-7 -12H7L5 0H-5Z', '#b0684a') + R(-8, -14, 16, 4, '#c77c5b', 1) + C(-4, -18, 5.5, '#6f8f55') + C(4, -18, 5.5, '#6f8f55') + C(0, -23, 6, '#83a565') + C(-3, -22, 2, c) + C(4, -19, 2, c) + C(1, -26, 1.8, c) + '</g>';
  const bench = x => `<g transform="translate(${x} ${BASE + 4})">` + R(-24, -14, 48, 4, '#a5764c', 1.5) + R(-24, -25, 48, 4, '#a5764c', 1.5) + R(-24, -20, 48, 3, '#8d5f42', 1.5) + R(-20, -25, 3, 25, '#5d4438') + R(17, -25, 3, 25, '#5d4438') + '</g>';
  const lamp = (x, on) => (on ? C(x, BASE - 92, 34, '#ffd98a', 'opacity=".13"') + C(x, BASE - 92, 18, '#ffd98a', 'opacity=".2"') : '') + R(x - 2, BASE - 82, 4, 86, '#4c4650') + R(x - 6, BASE, 12, 5, '#4c4650', 2) + P(`M${x - 8} ${BASE - 100}H${x + 8}L${x + 5} ${BASE - 82}H${x - 5}Z`, on ? '#ffe2a0' : '#dfe2d6') + P(`M${x - 10} ${BASE - 100}L${x} ${BASE - 108}L${x + 10} ${BASE - 100}Z`, '#4c4650');
  const clock = x => `<g transform="translate(${x} ${BASE})">` + R(-21, -128, 42, 130, '#d8ccb2') + R(8, -128, 13, 130, SH) + R(-26, -132, 52, 7, '#efe6d0', 2) + R(-26, -78, 52, 5, '#efe6d0', 2) + P('M-20 -132L0 -164L20 -132Z', '#6f8a8c') + C(0, -104, 14, '#ffe9b8') + '<path d="M0 -104V-113M0 -104L6 -101" stroke="#4a3d4d" stroke-width="2.200" stroke-linecap="round"/>' + P('M-9 2V-28A9 9 0 0 1 9 -28V2Z', '#7a5744') + '</g>';
  const flags = (a, b) => { let s = `<path d="M${a} 92Q${(a + b) / 2} 138 ${b} 92" fill="none" stroke="#8a7a66" stroke-width="1.500"/>`; for (let i = 1; i < 11; i++) { const q = i / 11, fx = a + (b - a) * q, fy = 92 + 46 * 2 * q * (1 - q); s += P(`M${n(fx - 6)} ${n(fy)}h12l-6 13Z`, ['#c98a72', '#efe3c8', '#8fb0b0'][i % 3]); } return s; };

  // uzaktaki siluet: kaydırınca yavaş kayar
  function far(W) {
    let d = `M0 ${BASE + 8}V170`, x = 0, i = 0;
    while (x < W + 200) { const w = 46 + (i * 37) % 40, h = 128 + (i * 53) % 46; d += `V${h + 14}L${x + w / 2} ${h}L${x + w} ${h + 14}`; if (i % 9 === 5) d += `V108H${x + w + 5}V84L${x + w + 9} 62L${x + w + 13} 84V108H${x + w + 18}`, x += 18; else if (i % 9 === 8) d += `V146A34 34 0 0 1 ${x + w + 68} 146`, x += 68; x += w; i++; }
    return `<svg class="rd-far" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${P(d + `V${BASE + 8}Z`, '#5f7f86', 'opacity=".2"')}</svg>`;
  }

  // X: durakların x'i, Z: liglerin başladığı x (4 tane), W: toplam genişlik
  function scene({ X, Z, W }) {
    lights = [];
    const E = [...Z.slice(1), W], pct = v => `${n(v / W * 100)}%`, mid = k => (Z[k] + E[k]) / 2;
    let line = ''; for (let x = -20; x <= W + 20; x += 20) line += `${line ? 'L' : 'M'}${x} ${n(y(x))}`;
    // yumuşak geçiş: iki renk arasında doğrusal değil, S eğrisiyle karışır; kenarında çizgi görünmez
    const ease = [0, .15, .3, .4, .5, .6, .7, .85, 1].map(t => [t, +(t * t * (3 - 2 * t)).toFixed(3)]), hex = c => [1, 3, 5].map(q => parseInt(c.slice(q, q + 2), 16));
    const blend = (a, b, t) => { a = hex(a); b = hex(b); return `rgb(${a.map((v, q) => Math.round(v + (b[q] - v) * t)).join(',')})`; };
    const soft = (cs, h) => `<stop offset="0" stop-color="${cs[0]}"/>` + [1, 2, 3].map(k => ease.map(([t, v]) => `<stop offset="${pct(Z[k] - h + 2 * h * t)}" stop-color="${blend(cs[k - 1], cs[k], v)}"/>`).join('')).join('');
    const defs = `<defs><linearGradient id="rdSky" x2="0" y2="1"><stop offset="0" stop-color="#bcd7dc"/><stop offset=".55" stop-color="#dfe6d8"/></linearGradient>` +
      `<linearGradient id="rdGround">${soft(['#a9b88b', '#cdbb95', '#c6a88c', '#b9bf9c'], 300)}</linearGradient>` +
      '<linearGradient id="rdHaze" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff3dc" stop-opacity=".38"/></linearGradient>' +
      '<pattern id="rdM0" width="64" height="46" patternUnits="userSpaceOnUse"><rect width="64" height="46" fill="#d3b083"/><circle cx="9" cy="12" r="2.600" fill="#bd9768"/><circle cx="38" cy="7" r="1.800" fill="#e3c69d"/><circle cx="52" cy="30" r="3" fill="#bd9768"/><circle cx="23" cy="36" r="2" fill="#e3c69d"/></pattern>' +
      '<pattern id="rdM1" width="24" height="20" patternUnits="userSpaceOnUse"><rect width="24" height="20" fill="#8f8478"/><rect x="1" y="1" width="10" height="8" rx="3.500" fill="#b5a999"/><rect x="13" y="1" width="10" height="8" rx="3.500" fill="#a99d8e"/><rect x="-5" y="11" width="10" height="8" rx="3.500" fill="#a99d8e"/><rect x="7" y="11" width="10" height="8" rx="3.500" fill="#bbb0a0"/><rect x="19" y="11" width="10" height="8" rx="3.500" fill="#a99d8e"/></pattern>' +
      '<pattern id="rdM2" width="34" height="34" patternUnits="userSpaceOnUse"><rect width="34" height="34" fill="#a5674f"/><rect x="1" y="1" width="15" height="15" rx="1.500" fill="#c98a6b"/><rect x="18" y="1" width="15" height="15" rx="1.500" fill="#d6a07f"/><rect x="1" y="18" width="15" height="15" rx="1.500" fill="#d6a07f"/><rect x="18" y="18" width="15" height="15" rx="1.500" fill="#c98a6b"/></pattern>' +
      '<pattern id="rdM3" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#d2c9b5"/><path d="M15 1L29 15L15 29L1 15Z" fill="#e0d8c5"/><path d="M15 10.500L19.500 15L15 19.500L10.500 15Z" fill="#a9b7b2"/></pattern>' +
      // yolun malzemesi sert bir çizgide değil, uzun bir geçişte değişir: her ligin yolu kendi başlangıcında maskeyle belirir
      [1, 2, 3].map(k => `<linearGradient id="rdF${k}" gradientUnits="userSpaceOnUse" x1="${n(Z[k] - 150)}" x2="${n(Z[k] + 150)}" y1="0" y2="0">${ease.map(([t, v]) => `<stop offset="${t}" stop-color="#fff" stop-opacity="${v}"/>`).join('')}</linearGradient><mask id="rdZ${k}" maskUnits="userSpaceOnUse" x="${n(Z[k] - 150)}" y="180" width="${n(W + 170 - Z[k])}" height="180"><rect x="${n(Z[k] - 150)}" y="180" width="${n(W + 170 - Z[k])}" height="180" fill="url(#rdF${k})"/></mask>`).join('') + '</defs>';
    let g = R(0, 0, W, H, 'url(#rdSky)') + R(0, 40, W, BASE - 30, 'url(#rdHaze)');
    // gök: yol boyunca hep aynı gündüz; ligleri saat değil mekân ayırır (bahçeler, kahvehane sokağı, çarşı, meydan)
    const cloud = (x, cy, s) => `<g transform="translate(${x} ${cy}) scale(${s})" fill="#fffaf0" opacity=".7">${C(0, 0, 13, 'inherit')}${C(17, -6, 17, 'inherit')}${C(36, 0, 12, 'inherit')}<rect x="-12" y="0" width="60" height="13" rx="6.500"/></g>`.replace(/ fill="inherit"/g, '');
    for (let i = 0, x = 330; x < W; i++, x += 270 + (i * 83) % 120) g += cloud(x, 42 + (i * 29) % 36, [1, .8, .9][i % 3]);
    const back = `<svg class="rd-art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${defs}${g}</svg>`;

    // zemin
    let f = R(0, BASE, W, H - BASE, 'url(#rdGround)') + R(0, BASE, W, 5, 'rgba(40,24,30,.12)');
    // 0 bahçeler
    f += tree(26, 1.05) + wall(210, 120) + cottage(X[0] + 104) + tree(X[0] + 182, .8, '#9ab37a') + laundry(X[1] - 26) + tree(X[1] + 92, 1.1) + cottage(X[1] + 168, '#e6cdb4', '#8f9a7a') + tree(X[2] - 10, .85, '#9ab37a') + wall(X[2] + 34, 100);
    // 1 kahvehane sokağı, 2 çarşı, 3 meydan: bitişik evler
    const row = (a, b, list) => { let x = a, i = 0, s = ''; while (x < b - 50) { const o = list[i++ % list.length], w = Math.min(o.w, b - x); s += house(x, { ...o, w }); x += w; } return s; };
    f += row(Z[1] + 14, E[1] - 14, [{ w: 104, h: 118, wall: '#e8cfa8', shop: '#a8563f' }, { w: 84, h: 134, wall: '#c9a583', cumba: '#a87c5c' }, { w: 112, h: 108, wall: '#dcc3a0', shop: '#4f7a70', roof: '#96604a' }, { w: 78, h: 128, wall: '#d6ae90', cumba: '#8d6a55', roof: '#7e6a5a' }]);
    f += table(X[3] + 104) + table(X[4] + 108) + table(X[5] + 96);
    f += row(Z[2] + 14, E[2] - 14, [{ w: 96, h: 112, wall: '#cf9f85', shop: '#4d6b8a' }, { w: 96, h: 126, wall: '#dbb594', shop: '#b0523f', roof: '#7d5348' }, { w: 88, h: 138, wall: '#b98b7c', cumba: '#8f6259', roof: '#7d5348' }, { w: 100, h: 110, wall: '#d9a98a', shop: '#6d8256' }]);
    f += crates(X[6] + 76, '#c8553d', '#d9a441') + crates(X[7] + 82, '#8a9a4a', '#c8553d') + crates(X[8] + 62, '#d9a441', '#7c4a63');
    f += row(Z[3] + 14, X[9] + 74, [{ w: 88, h: 130, wall: '#e6dcc4', roof: '#6f8a8c', cumba: '#b9a583' }, { w: 92, h: 114, wall: '#d3dbd0', roof: '#5f7a80', shop: '#a8563f' }]) + clock(X[9] + 112) +
      row(X[9] + 150, X[11] - 100, [{ w: 90, h: 122, wall: '#eadfca', roof: '#6f8a8c', shop: '#46698a' }, { w: 84, h: 136, wall: '#cfd8d4', roof: '#5f7a80', cumba: '#9db0ad' }]) + row(X[11] + 60, W, [{ w: 90, h: 126, wall: '#e6dcc4', roof: '#6f8a8c', shop: '#8d6a3a' }]);
    f += bench(X[0] + 150) + cat(X[2] - 118) + pot(X[1] - 128) + pot(X[1] + 122, '#e8c06a') + pot(X[3] - 118) + cat(X[4] + 146, '#8f8a86') + pot(X[5] - 112, '#e8c06a') + simit(X[6] - 128) + pot(X[7] - 118) + cat(X[8] - 104) + pot(X[8] + 118, '#e8c06a') + pot(X[9] - 116) + bench(X[10] + 128) + pot(X[11] - 118, '#c58fc0');
    f += flags(X[9] + 130, X[10] + 60) + flags(X[10] + 60, X[11] - 40) + lamp(X[1] - 100, 0) + lamp(X[4] - 96, 0) + lamp(X[7] - 96, 0) + lamp(X[9] + 78, 0) + lamp(X[10] + 100, 0) + lamp(X[11] + 92, 0);
    // yol: kenar kalınlığı + ligin malzemesi
    const edge = ['#a98256', '#6b6158', '#7f4a3a', '#8a8069'], rim = ['#e6cda4', '#cfc4b2', '#e8bd9b', '#f1ead8'];
    for (let k = 0; k < 4; k++) f += `<g ${k ? `mask="url(#rdZ${k})"` : ''} fill="none"><path d="${line}" stroke="${edge[k]}" stroke-width="50" transform="translate(0 7)"/><path d="${line}" stroke="${rim[k]}" stroke-width="50"/><path d="${line}" stroke="url(#rdM${k})" stroke-width="43"/></g>`;
    // önde otlar ve taşlar
    for (let i = 0, x = 30; x < W; i++, x += 74 + (i * 31) % 60) { const gy = 352 + (i * 17) % 34, k = x < Z[1] ? 0 : x < Z[2] ? 1 : x < Z[3] ? 2 : 3; f += k === 0 ? P(`M${x} ${gy}q-1 -9 -6 -13q8 2 9 9q1 -9 7 -12q-3 6 -4 16Z`, '#87996a') : R(x, gy, 16 + (i * 7) % 12, 5, 'rgba(50,28,30,.12)', 2.500); }
    // akşam: sokağın üstüne lacivert örtü, onun üstüne yanan ışıklar; yol çizgisi örtünün üstünde kalır
    for (const x of [X[1] - 100, X[4] - 96, X[7] - 96, X[9] + 78, X[10] + 100, X[11] + 92]) lights.push(C(x, BASE - 92, 46, '#ffd98a', 'opacity=".16"') + C(x, BASE - 92, 22, '#ffd98a', 'opacity=".3"') + P(`M${n(x - 8)} ${BASE - 100}H${n(x + 8)}L${n(x + 5)} ${BASE - 82}H${n(x - 5)}Z`, '#ffe2a0') + `<ellipse cx="${n(x)}" cy="${BASE + 12}" rx="58" ry="13" fill="#ffd98a" opacity=".16"/>`);
    f = `<g>${f}</g>` + R(0, 0, W, H, '#1c2742', 0, 'class="rd-dusk" opacity=".56"') + `<g class="rd-lights">${lights.join('')}</g>`;
    // ilerleme: yolun ortasına gömülü çizgi; dolu kısmı league.js .rd-clip'i genişleterek açar
    f += `<clipPath id="rdFill"><rect class="rd-clip" x="0" y="0" width="0" height="${H}"/></clipPath><g fill="none" stroke-linecap="round"><path d="${line}" stroke="rgba(40,24,20,.34)" stroke-width="13"/><path d="${line}" stroke="#efc168" stroke-width="9" clip-path="url(#rdFill)"/></g>`;
    return `${back}${far(W)}<svg class="rd-art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${f}</svg>`;
  }
  return { H, y, scene };
})();
