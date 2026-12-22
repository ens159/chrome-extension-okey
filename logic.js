// Renkler: 0 sarı, 1 mavi, 2 siyah, 3 kırmızı. Sayılar 1..13. 2 set + 2 sahte okey = 106 taş.
const Okey = (() => {
  function newDeck() {
    const d = []; let id = 0;
    for (let k = 0; k < 2; k++) for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) d.push({ id: id++, c, n, fake: false });
    d.push({ id: id++, c: 0, n: 1, fake: true }, { id: id++, c: 0, n: 1, fake: true });
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  const isOk = (t, ok) => !t.fake && t.c === ok.c && t.n === ok.n;           // gerçek okey = joker
  const face = (t, ok) => (t.fake ? { c: ok.c, n: ok.n } : { c: t.c, n: t.n }); // sahte okey = okey'in yerine geçtiği taş

  function solve(cnt, j) {
    let pc = -1, pn = -1;
    outer: for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) if (cnt[c][n] > 0) { pc = c; pn = n; break outer; }
    if (pc < 0) return j === 0;
    cnt[pc][pn]--;
    let ok = false;
    // 1) Per: aynı sayı, farklı renkler (3 veya 4 taş)
    const others = [0, 1, 2, 3].filter(x => x !== pc);
    for (let m = 0; m < 8 && !ok; m++) {
      const sel = others.filter((_, i) => (m >> i) & 1);
      if (sel.length >= 2) ok = setRec(cnt, j, pn, sel, 0);
    }
    // 2) Seri: aynı renk, ardışık, en az 3. 1 taşı 13'ten sonra gelebilir (12-13-1) ama 13-1-2 olmaz.
    if (!ok) ok = runRec(cnt, j, pc, pn + 1, 1, Math.min(14, pn + 12));
    // 3) Pivot 1 ise serinin sonu olabilir: ... 12-13-1
    if (!ok && pn === 1) for (let s = 12; s >= 2 && !ok; s--) ok = endRec(cnt, j, pc, s);
    cnt[pc][pn]++;
    return ok;
  }
  function setRec(cnt, j, n, sel, i) {
    if (i === sel.length) return solve(cnt, j);
    const c = sel[i];
    if (cnt[c][n] > 0) { cnt[c][n]--; const r = setRec(cnt, j, n, sel, i + 1); cnt[c][n]++; if (r) return true; }
    return j > 0 && setRec(cnt, j - 1, n, sel, i + 1);
  }
  function runRec(cnt, j, c, pos, len, maxPos) {
    if (len >= 3 && solve(cnt, j)) return true;
    if (pos > maxPos) return false;
    const n = pos > 13 ? 1 : pos;
    if (cnt[c][n] > 0) { cnt[c][n]--; const r = runRec(cnt, j, c, pos + 1, len + 1, maxPos); cnt[c][n]++; if (r) return true; }
    return j > 0 && runRec(cnt, j - 1, c, pos + 1, len + 1, maxPos);
  }
  function endRec(cnt, j, c, pos) {
    if (pos > 13) return solve(cnt, j);
    if (cnt[c][pos] > 0) { cnt[c][pos]--; const r = endRec(cnt, j, c, pos + 1); cnt[c][pos]++; if (r) return true; }
    return j > 0 && endRec(cnt, j - 1, c, pos + 1);
  }
  // 14 taş bitiyor mu? (seri/per ile ya da 7 çift ile)
  function canWin(tiles, ok) {
    if (tiles.length !== 14) return false;
    const cnt = [0, 1, 2, 3].map(() => Array(15).fill(0)); let j = 0;
    for (const t of tiles) { if (isOk(t, ok)) j++; else { const f = face(t, ok); cnt[f.c][f.n]++; } }
    let s = 0; for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) s += cnt[c][n] % 2;
    if (s <= j && (j - s) % 2 === 0) return true; // çift ile bitme
    return solve(cnt, j);
  }
  // 15 taşlı elde, atınca el biten taşın indeksi (yoksa -1)
  function findWin(hand, ok) {
    for (let i = 0; i < hand.length; i++) if (canWin(hand.filter((_, k) => k !== i), ok)) return i;
    return -1;
  }
  // En çok taşı geçerli gruplara (seri/per) yerleştiren ayrım. Okey'ler 'J' ile gösterilir.
  // Döner: { cover: gruplardaki taş sayısı, melds: [[{c,n} | 'J', ...], ...] }
  function bestMelds(cnt, j, memo = new Map()) {
    let pc = -1, pn = -1;
    outer: for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) if (cnt[c][n] > 0) { pc = c; pn = n; break outer; }
    if (pc < 0) return { cover: 0, melds: [] };
    const key = cnt.map(r => r.join('')).join('|') + j;
    if (memo.has(key)) return memo.get(key);
    cnt[pc][pn]--;
    let best = bestMelds(cnt, j, memo);                                     // pivot taşı hiçbir gruba girmez
    const take = (meld, jl) => {
      const r = bestMelds(cnt, jl, memo);
      if (r.cover + meld.length > best.cover) best = { cover: r.cover + meld.length, melds: [meld.slice(), ...r.melds] };
    };
    // n. pozisyona gerçek taş ya da okey koyarak gruplar dene; done(meld, jl) her geçerli uzunlukta çağrılır
    const extend = (cells, i, meld, jl, done) => {
      if (i === cells.length) return;
      const [c, n] = cells[i];
      if (cnt[c][n] > 0) { cnt[c][n]--; meld.push({ c, n }); done(meld, jl, i + 1); extend(cells, i + 1, meld, jl, done); meld.pop(); cnt[c][n]++; }
      if (jl > 0) { meld.push('J'); done(meld, jl - 1, i + 1); extend(cells, i + 1, meld, jl - 1, done); meld.pop(); }
    };
    const pivot = { c: pc, n: pn };
    // per: pivot + diğer renklerden 2 ya da 3 taş
    const others = [0, 1, 2, 3].filter(x => x !== pc);
    for (let m = 0; m < 8; m++) {
      const sel = others.filter((_, i) => (m >> i) & 1);
      if (sel.length >= 2) extend(sel.map(c => [c, pn]), 0, [pivot], j, (meld, jl, k) => { if (k === sel.length) take(meld, jl); });
    }
    // seri: pivot'tan yukarı (13'ten sonra 1 gelebilir)
    const up = []; for (let p = pn + 1; p <= Math.min(14, pn + 12); p++) up.push([pc, p > 13 ? 1 : p]);
    extend(up, 0, [pivot], j, (meld, jl) => { if (meld.length >= 3) take(meld, jl); });
    // pivot 1 ise serinin sonu olabilir: s..13-1
    if (pn === 1) for (let st = 12; st >= 2; st--) {
      const cells = []; for (let p = st; p <= 13; p++) cells.push([pc, p]);
      extend(cells, 0, [], j, (meld, jl, k) => { if (k === cells.length) take([...meld, pivot], jl); });
    }
    cnt[pc][pn]++;
    memo.set(key, best);
    return best;
  }
  const counts = (tiles, ok) => {
    const cnt = [0, 1, 2, 3].map(() => Array(15).fill(0)); let j = 0;
    for (const t of tiles) { if (isOk(t, ok)) j++; else { const f = face(t, ok); cnt[f.c][f.n]++; } }
    return { cnt, j };
  };
  const byFace = ok => (a, b) => { const x = face(a, ok), y = face(b, ok); return x.c - y.c || x.n - y.n; };

  // Istakayı diz: 'run' = seri/per grupları, 'pair' = çiftler. Döner: taş grupları (son grup: kalanlar, boş olabilir)
  function arrange(hand, ok, mode) {
    // 15 taşla bitilebiliyorsa: atılacak taş (varsa okey) ayrılır, kalan 14 taş bitiş düzenine girer. Yoksa okey bir gruba katılıp eli bozabilir
    if (hand.length === 15) for (const out of [...hand].sort((a, b) => isOk(b, ok) - isOk(a, ok))) {
      const left = hand.filter(t => t !== out); if (!canWin(left, ok)) continue;
      const g = arrangeAll(left, ok, mode), extra = g.pop();
      if (!extra.length && rackWins(g, ok)) return [...g, [out]];
    }
    return arrangeAll(hand, ok, mode);
  }
  function arrangeAll(hand, ok, mode) {
    const jokers = hand.filter(t => isOk(t, ok)), pool = {};
    for (const t of hand) if (!isOk(t, ok)) { const f = face(t, ok); (pool[f.c + '-' + f.n] = pool[f.c + '-' + f.n] || []).push(t); }
    const groups = [];
    if (mode === 'pair') {
      for (const k of Object.keys(pool)) while (pool[k].length >= 2) groups.push(pool[k].splice(0, 2));
      groups.sort((a, b) => byFace(ok)(a[0], b[0]));
      const lone = Object.values(pool).flat();                               // teklerin hepsine okey yetiyorsa her biri okeyle eşlenir (çifte bitiş)
      if (lone.length && lone.length <= jokers.length) for (const k of Object.keys(pool)) while (pool[k].length) groups.push([pool[k].pop(), jokers.pop()]);
      if (jokers.length) groups.push(jokers.splice(0));
    } else {
      const { cnt, j } = counts(hand, ok);
      for (const m of bestMelds(cnt, j).melds) groups.push(m.map(x => (x === 'J' ? jokers.pop() : pool[x.c + '-' + x.n].pop())));
      groups.sort((a, b) => { const x = a.find(t => !isOk(t, ok)), y = b.find(t => !isOk(t, ok)); return x && y ? byFace(ok)(x, y) : 0; });
    }
    const rest = [...jokers, ...Object.values(pool).flat().sort(byFace(ok))];
    groups.push(rest);
    return groups;
  }

  // ---- Istakadaki dizilişe göre bitiş kontrolü ----
  // Tek bir grup mu? Per (aynı sayı, farklı renk, 3-4 taş) ya da seri (aynı renk, ardışık, 12-13-1 olur, 13-1-2 olmaz). Okey joker.
  function isGroup(tiles, ok) {
    const n = tiles.length; if (n < 3 || n > 13) return false;
    const f = tiles.filter(t => !isOk(t, ok)).map(t => face(t, ok));
    if (!f.length) return false;
    if (n <= 4 && f.every(x => x.n === f[0].n) && new Set(f.map(x => x.c)).size === f.length) return true;
    if (!f.every(x => x.c === f[0].c)) return false;
    const ns = f.map(x => x.n); if (new Set(ns).size !== ns.length) return false;
    for (let s = 1; s + n - 1 <= 14; s++)
      for (const hi of ns.includes(1) ? [false, true] : [false]) {            // 1, 13'ten sonra 14. pozisyon olabilir
        const pos = ns.map(x => (x === 1 && hi ? 14 : x));
        if (pos.every(p => p >= s && p <= s + n - 1)) return true;
      }
    return false;
  }
  // Yan yana duran ardışık ikililer aynı taş mı? (3-3-4-4 gibi). Okey herhangi bir taşın eşi olur.
  function isPairs(tiles, ok) {
    if (tiles.length % 2) return false;
    for (let i = 0; i < tiles.length; i += 2) {
      const a = tiles[i], b = tiles[i + 1];
      if (isOk(a, ok) || isOk(b, ok)) continue;
      const x = face(a, ok), y = face(b, ok);
      if (x.c !== y.c || x.n !== y.n) return false;
    }
    return true;
  }
  // groups: ıstakada boşluksuz yan yana duran taş grupları (soldan sağa). 14 taşın hepsi per/seri ya da hepsi çift olmalı.
  function rackWins(groups, ok) {
    if (groups.reduce((a, g) => a + g.length, 0) !== 14) return false;
    return groups.every(g => isGroup(g, ok)) || groups.every(g => isPairs(g, ok));
  }

  // Bot sezgisi: taşın eldeki diğer taşlarla bağlantı puanı
  function score(t, hand, ok) {
    if (isOk(t, ok)) return 100;
    const f = face(t, ok); let s = 0;
    for (const u of hand) {
      if (u.id === t.id || isOk(u, ok)) continue;
      const g = face(u, ok);
      if (g.c === f.c) { let d = Math.abs(g.n - f.n); if (d === 12) d = 1; s += d === 1 ? 3 : d === 2 ? 2 : d === 0 ? 0.5 : 0; }
      else if (g.n === f.n) s += 2;
    }
    return s;
  }
  // ---- bot zekası: 'easy' | 'normal' | 'hard' ----
  const LEVELS = ['easy', 'normal', 'hard'];
  // Zor bot için elin değeri: gruplara oturan taş sayısı (ya da çifte gidiyorsa çiftlerdeki taş sayısı)
  function handValue(tiles, ok) {
    const { cnt, j } = counts(tiles, ok);
    let pairs = 0, singles = 0;
    for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) { pairs += cnt[c][n] >> 1; singles += cnt[c][n] & 1; }
    const pairTiles = pairs >= 4 ? 2 * pairs + 2 * Math.min(j, singles) : 0;
    return Math.max(bestMelds(cnt, j).cover, pairTiles);
  }
  const without = (h, i) => h.filter((_, k) => k !== i);
  // Tehlike: sıradaki oyuncunun yerden aldığı taşlara (herkesin gördüğü bilgi) ne kadar yakın?
  // Aynı sayı farklı renk ya da aynı renk komşu sayı, onun kurduğu pere/seriye gidebilir.
  function danger(t, ok, watch) {
    if (!watch || !watch.length || isOk(t, ok)) return 0;
    const f = face(t, ok); let d = 0;
    for (const w of watch) {
      const g = face(w, ok);
      if (g.c === f.c) { let k = Math.abs(g.n - f.n); if (k === 12) k = 1; d += k === 1 ? 2 : k === 2 ? 1 : k === 0 ? 1.5 : 0; }
      else if (g.n === f.n) d += 2;
    }
    return d;
  }
  // En iyi atılacak taş (zor): eli en değerli bırakan; eşitlikte bağlantısı en zayıf ve rakibe en az yarayan
  function bestDiscard(h, ok, watch, guard = 0) {
    let best = -1, bv = -1e9;
    h.forEach((t, i) => {
      if (isOk(t, ok)) return;
      const v = handValue(without(h, i), ok) - score(t, h, ok) * 0.05 - danger(t, ok, watch) * guard;
      if (v > bv) { bv = v; best = i; }
    });
    return { i: best < 0 ? 0 : best, v: bv };
  }
  // Seviye profilleri: her seviyede bir miktar şans payı var, en iyi bot bile ara sıra yanılır.
  //  see:    bitiren taşı / bitiren atışı fark etme olasılığı
  //  slip:   "dalgınlık": hesap yapmadan zayıf taşlardan rastgele birini atma olasılığı
  //  noise:  taş puanlarına eklenen rastgele sapma (büyüdükçe kararlar şansa kalır)
  //  greed:  işe yarar görünen yerdeki taşı gerçekten alma olasılığı
  //  guard:  sıradaki oyuncunun topladığı taşlara yakın taş vermekten kaçınma ağırlığı (0: hiç düşünmez)
  // Kolay ve Orta taşları basit bağlantı puanıyla seçer; Zor her atışı deneyip elin kaç taşının gruba oturduğunu hesaplar.
  const PROFILE = {
    easy:   { see: 0.85, slip: 0.25, noise: 2.5, greed: 0.4,  guard: 0 },
    normal: { see: 0.8,  slip: 0.2,  noise: 1.5, greed: 0.55, guard: 0.4 },
    hard:   { see: 0.95, slip: 0.08, noise: 0.6, greed: 0.8,  guard: 0.35 },
  };
  const prof = level => PROFILE[level] || PROFILE.normal;
  const chance = p => Math.random() < p;
  // Çekme aşaması: soldan atılan taşı (d) alsın mı?
  function botTake(h, d, ok, level) {
    const P = prof(level);
    if (findWin(h.concat(d), ok) >= 0 && chance(P.see)) return true;
    if (!chance(P.greed)) return false;
    if (level === 'hard') return bestDiscard(h.concat(d), ok).v >= handValue(h, ok) + 1;
    return score(d, h, ok) + (Math.random() - 0.5) * P.noise >= (level === 'easy' ? 6 : 5);
  }
  // Atma aşaması: atılacak taşın indeksi
  // watch: sıradaki oyuncunun yerden aldığı taşlar
  function botDiscard(h, ok, level, watch) {
    const P = prof(level);
    const w = findWin(h, ok);
    if (w >= 0 && chance(P.see)) return w;
    const cand = h.map((t, i) => i).filter(i => !isOk(h[i], ok));
    if (!cand.length) return 0;
    const ranked = cand.map(i => [i, score(h[i], h, ok) + danger(h[i], ok, watch) * P.guard + Math.random() * P.noise]).sort((a, b) => a[1] - b[1]);
    if (chance(P.slip)) return ranked[Math.floor(Math.random() * Math.min(ranked.length, level === 'easy' ? 7 : 4))][0];
    if (level === 'hard') return bestDiscard(h, ok, watch, P.guard).i;
    return ranked[0][0];
  }

  // Kayıttan yüklenen oyun durumu tutarlı mı? (106 taş, doğru el boyutları, geçerli sıra/aşama)
  function validState(S) {
    try {
      const arr = Array.isArray;
      if (!S || !arr(S.deck) || !arr(S.hands) || S.hands.length !== 4 || !arr(S.discards) || S.discards.length !== 4) return false;
      if (S.level != null && !LEVELS.includes(S.level)) return false;
      if (![0, 1, 2, 3].includes(S.turn) || !['draw', 'discard'].includes(S.phase) || !S.okey || !S.ind) return false;
      if (!S.hands.every(arr) || !S.discards.every(arr)) return false;
      const all = [S.ind, ...S.deck, ...S.hands.flat(), ...S.discards.flat(), ...(S.center || [])];
      if (all.length !== 106 || new Set(all.map(t => t && t.id)).size !== 106) return false;
      const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
      if (!all.every(t => int(t.id, 0, 105) && int(t.c, 0, 3) && int(t.n, 1, 13)) || !int(S.okey.c, 0, 3) || !int(S.okey.n, 1, 13)) return false;
      return S.hands.every((h, p) => h.length === (p === S.turn && S.phase === 'discard' && !S.over ? 15 : 14));
    } catch (e) { return false; }
  }
  // 15 taşlı elin değeri: en iyi atıştan sonra kalan 14 taşın değeri (karakter tepkileri için)
  // 14 taş 7 çift mi? (okeyler eksik eşleri tamamlar) — istatistikte "çiftle bitiş" için
  function isPairHand(tiles, ok) {
    if (tiles.length !== 14) return false;
    const { cnt, j } = counts(tiles, ok); let odd = 0;
    for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) odd += cnt[c][n] % 2;
    return odd <= j && (j - odd) % 2 === 0;
  }
  const bestValue = (h, ok) => (h.length >= 15 ? bestDiscard(h, ok).v : handValue(h, ok));
  return { newDeck, isOk, face, canWin, findWin, score, validState, bestMelds, counts, arrange, isGroup, isPairs, rackWins, LEVELS, botTake, botDiscard, handValue, bestValue, isPairHand };
})();
if (typeof module !== 'undefined') module.exports = Okey;
