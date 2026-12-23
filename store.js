// Kalıcı depolama: her oyun kaydı ayrı bir anahtarda ("save:<id>") tutulur.
// chrome.storage yoksa (ör. sayfayı doğrudan tarayıcıda açınca) localStorage'a düşer.
const Store = (() => {
  const PFX = 'save:';
  const area = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : {
    get(k) {
      const keys = k == null ? Object.keys(localStorage) : [].concat(k), r = {};
      for (const x of keys) { const v = localStorage.getItem(x); if (v == null) continue; try { r[x] = JSON.parse(v); } catch (e) { r[x] = v; } }   // JSON olmayan anahtarlar (okey.lang gibi) listeyi kırmasın
      return Promise.resolve(r);
    },
    set(o) { for (const x in o) localStorage.setItem(x, JSON.stringify(o[x])); return Promise.resolve(); },
    remove(k) { for (const x of [].concat(k)) localStorage.removeItem(x); return Promise.resolve(); },
  };
  // okuma bir an başarısız olabilir (tarayıcı yeni açılırken): iki kez daha dene, yine olmazsa hata ver
  async function get(k) {
    for (let i = 0; ; i++) {
      try { return (await area.get(k)) || {}; } catch (e) { if (i >= 2) throw e; await new Promise(res => setTimeout(res, 300 * (i + 1))); }
    }
  }
  // sonucu beklenmeyen yazma: başarısız olursa oyun sürer, bir sonraki hamle zaten yeniden kaydeder
  const bg = p => Promise.resolve(p).catch(e => { console.warn('Okey: kayıt yazılamadı', e && e.message); });

  async function list() {
    const all = await get(null);
    return Object.keys(all).filter(k => k.startsWith(PFX)).map(k => all[k])
      .filter(sv => sv && typeof sv === 'object' && sv.id && sv.state)       // bozuk kayıt listenin tamamını kırmasın
      .sort((a, b) => (b.updated || 0) - (a.updated || 0));
  }
  const load = async id => (await get(PFX + id))[PFX + id] || null;
  const put = sv => area.set({ [PFX + sv.id]: sv });
  const remove = id => area.remove(PFX + id);
  const currentId = async () => (await get('current')).current || null;
  const setCurrent = id => (id ? area.set({ current: id }) : area.remove('current'));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // Maça verilen ad, maç açılırken seçili dilde (eski kayıtların adı değişmez). fr/de/it: sıfat ile ad uyuşsun diye adların hepsi eril.
  const WORDS = {
    tr: [['Mavi', 'Kızıl', 'Sessiz', 'Cesur', 'Altın', 'Gece', 'Şanslı', 'Hızlı', 'Gizemli', 'Neşeli', 'Yıldızlı', 'Rüzgarlı', 'Gümüş', 'Yaban', 'Usta', 'Sakin'],
      ['Kartal', 'Çınar', 'Lale', 'Deniz', 'Kaplan', 'Ay', 'Yıldız', 'Nehir', 'Şimşek', 'Martı', 'Tilki', 'Dağ', 'Pusula', 'Fener', 'Kervan', 'Bulut']],
    en: [['Blue', 'Crimson', 'Silent', 'Brave', 'Golden', 'Midnight', 'Lucky', 'Swift', 'Mystic', 'Merry', 'Starry', 'Windy', 'Silver', 'Wild', 'Clever', 'Calm'],
      ['Eagle', 'Maple', 'Tulip', 'Ocean', 'Tiger', 'Moon', 'Star', 'River', 'Thunder', 'Seagull', 'Fox', 'Mountain', 'Compass', 'Lantern', 'Caravan', 'Cloud']],
    fr: [['Bleu', 'Rouge', 'Discret', 'Vaillant', 'Doré', 'Nocturne', 'Chanceux', 'Rapide', 'Secret', 'Joyeux', 'Étoilé', 'Venteux', 'Argenté', 'Sauvage', 'Rusé', 'Calme'],
      ['Aigle', 'Érable', 'Jardin', 'Océan', 'Tigre', 'Soleil', 'Ruisseau', 'Fleuve', 'Éclair', 'Goéland', 'Renard', 'Sommet', 'Phare', 'Compas', 'Voyageur', 'Nuage']],
    de: [['Blauer', 'Roter', 'Stiller', 'Mutiger', 'Goldener', 'Nächtlicher', 'Kühner', 'Schneller', 'Geheimer', 'Fröhlicher', 'Funkelnder', 'Windiger', 'Silberner', 'Wilder', 'Kluger', 'Ruhiger'],
      ['Adler', 'Ahorn', 'Garten', 'Ozean', 'Tiger', 'Mond', 'Stern', 'Fluss', 'Blitz', 'Falke', 'Fuchs', 'Berg', 'Kompass', 'Leuchtturm', 'Wanderer', 'Nebel']],
    it: [['Blu', 'Rosso', 'Silenzioso', 'Coraggioso', 'Dorato', 'Notturno', 'Fortunato', 'Veloce', 'Misterioso', 'Allegro', 'Stellato', 'Ventoso', 'Argentato', 'Selvaggio', 'Astuto', 'Calmo'],
      ['Falco', 'Acero', 'Giardino', 'Oceano', 'Lupo', 'Sole', 'Lago', 'Fiume', 'Fulmine', 'Gabbiano', 'Delfino', 'Monte', 'Faro', 'Vento', 'Viandante', 'Tramonto']],
    zh: [['蓝色', '红色', '安静', '勇敢', '金色', '午夜', '幸运', '飞快', '神秘', '快乐', '星光', '清风', '银色', '野性', '聪明', '平静'],
      ['雄鹰', '枫树', '郁金香', '大海', '老虎', '月亮', '星星', '河流', '闪电', '海鸥', '狐狸', '高山', '罗盘', '灯笼', '商队', '云朵']],
    ja: [['青い', '赤い', '静かな', '勇敢な', '金色の', '真夜中の', '幸運な', '素早い', '不思議な', '陽気な', '星空の', '風の', '銀色の', '野生の', '賢い', '穏やかな'],
      ['ワシ', 'カエデ', 'チューリップ', '海', 'トラ', '月', '星', '川', '稲妻', 'カモメ', 'キツネ', '山', '羅針盤', '灯台', '旅人', '雲']],
  };
  function randomName(taken = []) {
    const lang = typeof I18N !== 'undefined' && WORDS[I18N.lang()] ? I18N.lang() : 'tr', [ADJ, NOUN] = WORDS[lang];
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const make = () => lang === 'fr' || lang === 'it' ? `${pick(NOUN)} ${pick(ADJ).toLowerCase()}` : pick(ADJ) + (lang === 'zh' || lang === 'ja' ? '' : ' ') + pick(NOUN);
    for (let i = 0; i < 20; i++) { const n = make(); if (!taken.includes(n)) return n; }
    const n = make(); let k = 2; while (taken.includes(`${n} ${k}`)) k++; return `${n} ${k}`;
  }

  // Eski sürüm tek kaydı "okey" anahtarında tutuyordu; onu yeni kayıt biçimine taşı.
  async function migrate(valid) {
    const { okey } = await get('okey');
    if (!okey) return;
    if (valid(okey)) {
      const id = newId(), now = Date.now();
      await put({ id, name: randomName(), created: now, updated: now, state: okey });
      await setCurrent(id);
    }
    await area.remove('okey');
  }

  // Biten oyunlar: tam kayıt silinir, yalnızca özeti kalır (istatistikler için). En çok 300 oyun.
  // Özet: { t: zaman, lv: zorluk, w: kazanan (0 sen, 1-3 bot, -1 berabere), who: kazanan botun adı, moves: hamle, how: 'okey' | 'pairs' | '' }
  const HIST = 'history', HMAX = 300;
  async function history() { const h = (await get(HIST))[HIST]; return Array.isArray(h) ? h.filter(r => r && typeof r === 'object') : []; }
  async function addHistory(rec) { const h = await history(); h.push(rec); await area.set({ [HIST]: h.slice(-HMAX) }); }
  // Biten maçlar: { t, lv, len, place, lp: kazanılan/kaybedilen LP, after: maç sonu LP, hands: el sayısı, scores }
  const MH = 'matches';
  async function matches() { const h = (await get(MH))[MH]; return Array.isArray(h) ? h.filter(r => r && typeof r === 'object') : []; }
  async function addMatch(rec) { const h = await matches(); h.push(rec); await area.set({ [MH]: h.slice(-HMAX) }); }
  const clearHistory = () => area.remove([HIST, MH]);

  return { bg, list, load, put, remove, currentId, setCurrent, newId, randomName, migrate, get, set: o => area.set(o), history, addHistory, clearHistory, matches, addMatch };
})();
