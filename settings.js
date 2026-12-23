// Ayarlar paneli: tema, grafik kalitesi, yeni oyun, kayıtlı oyunları yükle / sil.
(() => {
const $ = id => document.getElementById(id);
const DEF = { theme: 'classic', gfx: 'good', rack: '3d', tools: 'on', season: 'on' };   // rack: '3d' eğimli, 'flat' düz · tools: Seri/Çift Diz düğmeleri · season: özel gün süsleri
let settings = { ...DEF };
try { Object.assign(settings, JSON.parse(localStorage.getItem('okey.settings'))); } catch (e) {}   // ilk boyamada titreme olmasın
apply();
Store.get('settings').then(r => { if (r.settings) { settings = { ...DEF, ...r.settings }; apply(); } }).catch(() => {});

function apply() {
  if (settings.theme === 'retro') settings.theme = 'oak';                 // Retro kaldırıldı, yerine Meşe denemesi
  delete settings.pixel;                                                   // kaldırılan piksel modu ayarı
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.gfx = settings.gfx;
  document.documentElement.dataset.rack = settings.rack;
  document.documentElement.dataset.tools = settings.tools || 'on';
  if (typeof Season !== 'undefined') { Season.enable(settings.season !== 'off'); Season.refresh(); $('season-sec').hidden = !Season.today(); }
  if ($('rack-btn')) $('rack-btn').title = I18N.t(settings.rack === 'flat' ? 'rack_to_3d' : 'rack_to_flat');
  if (typeof Music !== 'undefined') Music.setQuality(settings.gfx);         // grafik ayarı müziğin yükünü de belirler
  if (settings.lang) I18N.set(settings.lang);                              // dil seçilmediyse tarayıcı dili
  document.querySelectorAll('.seg button').forEach(b => { const on = settings[b.parentElement.dataset.key] === b.dataset.v; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
  if ($('lang-cur')) $('lang-cur').textContent = I18N.names()[I18N.lang()];
  if (typeof summary === 'function') summary();
  document.querySelectorAll('#lang-list [data-lang]').forEach(b => { const on = b.dataset.lang === I18N.lang(); b.classList.toggle('sel', on); b.setAttribute('aria-selected', on); });
}
// Görünüm değişimi: yeni görünüm, basılan yerden büyüyen bir daireyle açılır. Tarayıcı desteklemiyorsa, hareket azaltılmışsa ya da Grafik Düşük'se anında değişir.
let vtN = 0;
function reveal(change, from) {
  const root = document.documentElement;
  if (!document.startViewTransition || settings.gfx === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  const b = from && from.getBoundingClientRect(), x = b ? b.left + b.width / 2 : innerWidth / 2, y = b ? b.top + b.height / 2 : 0;
  root.style.setProperty('--vx', `${x}px`); root.style.setProperty('--vy', `${y}px`);
  root.style.setProperty('--vr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  const n = ++vtN; root.classList.add('vt');
  const v = document.startViewTransition(change);
  v.ready.catch(() => {}); v.finished.finally(() => { if (n === vtN) root.classList.remove('vt'); });
}
function setOpt(key, v, from) {
  if (settings[key] === v) return;
  if (key === 'theme' || key === 'season') reveal(() => { settings[key] = v; apply(); }, from); else { settings[key] = v; apply(); }
  settings[key] = v;                                                       // geçiş kareyi beklerken de doğru değer kaydedilsin
  Store.bg(Store.set({ settings }));
  try { localStorage.setItem('okey.settings', JSON.stringify(settings)); } catch (e) {}
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = ts => new Date(ts).toLocaleString(I18N.locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ended = st => (st.match ? st.match.done : st.over);                 // puanlı maçta kayıt maç bitince "oynanmış" sayılır

const TRASH = '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 5.500h13M8 5.500V3.500h4v2M5 5.500l.8 11h8.400l.8-11M8.300 8.500v5M11.700 8.500v5"/></svg>';
// "5 dakika önce", "dün", "3 gün önce": tarih okumaktan kolay
function ago(ts) {
  const m = (ts - Date.now()) / 6e4, f = new Intl.RelativeTimeFormat(I18N.locale(), { numeric: 'auto', style: 'short' });
  return -m < 60 ? f.format(Math.min(-1, Math.round(m)), 'minute') : -m < 1440 ? f.format(Math.round(m / 60), 'hour') : -m < 43200 ? f.format(Math.round(m / 1440), 'day') : f.format(Math.round(m / 43200), 'month');
}
async function renderSaves() {                                            // yalnızca devam eden oyunlar; bitenler istatistiklerde
  const saves = (await Store.list()).filter(sv => !(sv.state && ended(sv.state))), curId = Game.current() && Game.current().id;
  if ($('saves-count')) $('saves-count').textContent = saves.length || '';   // ana ekrandaki kayıt sayısı
  $('saves').innerHTML = saves.length ? saves.map(sv => { const on = sv.id === curId, st = sv.state; return `
    <li class="save${on ? ' cur' : ''}" data-id="${esc(sv.id)}">
      <button type="button" class="sv-main" data-act="load"${on ? ' disabled' : ` title="${esc(I18N.t('load'))}"`}>
        <span class="sv-faces" aria-hidden="true">${Game.faces(st).map(f => `<i>${f}</i>`).join('')}</span>
        <span class="sv-t"><b>${esc(sv.name)}</b><small>${esc(Game.levelName(st.level))}${st.match ? ` · ${esc(I18N.t('hand_n', { n: st.match.hand }))}` : ''}</small></span>
        <span class="sv-when">${on ? esc(I18N.t('open_tag')) : esc(ago(sv.updated))}</span>
      </button>
      <button type="button" class="sv-del" data-act="del" title="${esc(I18N.t('del_tip'))}" aria-label="${esc(I18N.t('del'))}: ${esc(sv.name)}">${TRASH}</button>
    </li>`; }).join('') : `<li class="empty">${I18N.t('no_saves')}</li>`;
}

// ---- istatistiklerim: biten oyunların özeti ----
const pctFmt = x => new Intl.NumberFormat(I18N.locale(), { style: 'percent', maximumFractionDigits: 0 }).format(x);
// İstatistikler bir bakışta okunur: rütben (büyük amblem + çubuk), üç büyük sayı, son 10 maçın sütunları (yüksek sütun = iyi sıra).
// Cümle ve tarih yok; ayrıntı sütunun üstüne gelince ya da Tab ile seçince çıkar.
async function renderStats() {
  const t = I18N.t, body = $('stats-body');
  const [H, M, lg] = await Promise.all([Store.history(), Store.matches(), League.load()]);
  M.sort((a, b) => a.t - b.t);
  if (!H.length && !M.length) { body.innerHTML = `<p class="stats-empty">${esc(t('s_empty'))}</p>`; return; }
  const rk = League.rankOf(lg.lp), next = League.RANKS[rk + 1], firsts = M.filter(r => r.place === 1).length;
  const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n) + ' LP', last = M.slice(-10);
  const cols = last.map((r, i) => { const tip = [t('st_place', { n: r.place }), sign(r.lp), Game.levelName(r.lv)].join(' · ');
    return `<li class="p${r.place}${i < 2 ? ' e0' : i > last.length - 3 && i > 4 ? ' e1' : ''}" tabindex="0" aria-label="${esc(tip)}, ${esc(when(r.t))}"><i></i><b>${r.place}</b><span class="tip" aria-hidden="true">${esc(tip)}<small>${esc(when(r.t))}</small></span></li>`; }).join('');
  body.innerHTML = `<div class="sx-rank">${League.emblem(rk)}<div><small>${esc(League.leagueName(rk))}</small><b>${esc(League.rankName(rk))}</b>` +
    `<span class="sx-bar"><i style="width:${(League.progress(lg.lp) * 100).toFixed(1)}%"></i></span><span class="sx-lp"><span>${League.RANKS[rk]}</span><b>${lg.lp} LP</b><span>${next == null ? esc(t('max_rank')) : next}</span></span></div></div>` +
    `<div class="sx-kpi"><div><b>${M.length}</b><small>${esc(t('s_matches'))}</small></div><div><b>${firsts}</b><small>${esc(t('s_firsts'))}</small></div><div><b>${M.length ? pctFmt(firsts / M.length) : '–'}</b><small>${esc(t('s_winrate'))}</small></div></div>` +
    (cols ? `<h3>${esc(t('s_recent_m'))}</h3><ul class="sx-cols">${cols}</ul>` : '');   // sıfırla düğmesi yok: istatistikler silinmez
}
function openStats() { close(); renderStats(); $('stats').hidden = false; }
$('stats-btn').onclick = openStats;
$('stats-back').onclick = () => { $('stats').hidden = true; open(); };
$('stats-close').onclick = () => { $('stats').hidden = true; };
$('stats').addEventListener('click', e => { if (e.target.id === 'stats') $('stats').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('stats').hidden) $('stats').hidden = true; });
$('howto-btn').onclick = () => {                                       // alıştırma ayrı bir elde; açık oyun kaydedilip sonra geri açılır
  close();
  const g = Game.current(), st = Game.state && Game.state();
  setTimeout(() => window.Tutorial && Tutorial.start(g && st && !ended(st) ? g.id : null), 240);
};

// ---- menü sayfaları: ana ekran sade; Ayarlar ve Oyun Yükle çekmecenin içinde sağdan kayan kendi sayfalarında ----
const panelEl = () => document.querySelector('#settings .panel');
function page(name) {                                                     // odak da sayfayla gider: girince geri düğmesine, çıkınca gelinen satıra
  const p = panelEl(), from = p.dataset.page;
  if (name) p.dataset.page = name; else delete p.dataset.page;
  const f = name ? p.querySelector(`.pv-sub[data-page="${name}"] .pv-back`) : from && p.querySelector(`.menu-item[data-page="${from}"]`);
  if (f) f.focus({ preventScroll: true });
}
// Pencere açıkken klavye odağı arkadaki masaya kaçmasın: en üstteki pencerenin dışında kalan her şey "inert" olur,
// odak pencereye geçer, kapanınca geldiği düğmeye döner. Sıra: üstteki önce.
let menuOn = false, topBox = null, cameFrom = null;
const behind = on => { menuOn = on; modalSync(); };
function modalSync() {
  const shown = id => !$(id).hidden, road = document.querySelector('.ladder-wrap');
  const box = road || ['lang-first', 'level-pick', 'stats'].filter(shown).map($)[0] || (menuOn ? $('settings') : shown('result') ? $('result') : null);
  ['top-bar', 'table', 'rack', 'music-pop', 'settings', 'stats', 'level-pick', 'lang-first', 'result'].forEach(id => { $(id).inert = !!box && $(id) !== box; });
  if (box === topBox) return;
  if (!topBox) cameFrom = document.activeElement;
  topBox = box;
  if (!box) { if (cameFrom && cameFrom !== document.body && cameFrom.isConnected && document.activeElement === document.body) cameFrom.focus({ preventScroll: true }); cameFrom = null; return; }
  if (box !== $('settings') && !box.contains(document.activeElement)) { const c = box.querySelector('.card') || box; c.tabIndex = -1; c.focus({ preventScroll: true }); }
}
{
  const mo = new MutationObserver(modalSync);
  ['stats', 'level-pick', 'lang-first', 'result'].forEach(id => mo.observe($(id), { attributes: true, attributeFilter: ['hidden'] }));
  mo.observe(document.body, { childList: true });                         // Mahalle Yolu gövdeye eklenir
}
document.querySelectorAll('#settings .menu-item[data-page]').forEach(b => b.onclick = () => page(b.dataset.page));
document.querySelectorAll('#settings .pv-back').forEach(b => b.onclick = () => page(null));
// ana ekrandaki özet: "Klasik · Türkçe"
function summary() {
  if ($('prefs-sum')) $('prefs-sum').textContent = [I18N.t('th_' + settings.theme), I18N.names()[I18N.lang()]].join(' · ');   // kısa: tema ve dil
}
// ana ekrandaki kartlar: rütbe (amblem, ad, LP çubuğu; basınca rütbe yolu) ve sürmekte olan maç
async function renderMenuCards() {
  const t = I18N.t, lg = await League.load(), rk = League.rankOf(lg.lp), goal = League.nextGoal(lg.lp, 'normal', 'classic');
  $('mc-rank').innerHTML = `<span class="mc-em">${League.emblem(rk)}</span><span class="mc-body"><small>${esc(League.leagueName(rk))}</small><b>${esc(League.rankName(rk))}</b>` +
    `<span class="mc-bar"><i style="width:${(League.progress(lg.lp) * 100).toFixed(1)}%"></i></span>` +
    `<small>${lg.lp} LP · ${esc(goal ? t('to_next', { n: goal.need }) : t('max_rank'))}</small></span>` +
    '<svg class="chev" viewBox="0 0 8 12" width="7" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1l5 5-5 5"/></svg>';
  const st = Game.state && Game.state(), m = st && st.match;
  $('mc-match').hidden = !m || m.done;
  if (m && !m.done) $('mc-match').innerHTML = `<span class="mc-dot"></span><span class="mc-body"><b>${esc(Game.levelName(st.level))} · ${esc(t('len_' + m.len))}</b>` +
    `<small>${esc(t('hand_n', { n: m.hand }))}</small></span><span class="mc-pts"><small>${esc(t('your_pts'))}</small><b>${esc(m.scores[0])}</b></span>`;
}
$('mc-rank').onclick = () => { close(); setTimeout(() => League.ladder(), 230); };
function open() {
  delete panelEl().dataset.page; behind(true); $('gear').setAttribute('aria-expanded', true);
  summary(); renderMenuCards(); renderSaves(); $('settings').hidden = false; panelEl().focus({ preventScroll: true });
  requestAnimationFrame(() => $('settings').classList.add('open'));
}
function close() {
  if ($('settings').hidden) return;
  behind(false); $('gear').setAttribute('aria-expanded', false); $('gear').focus({ preventScroll: true });
  $('settings').classList.remove('open'); setTimeout(() => { if (!$('settings').classList.contains('open')) $('settings').hidden = true; }, 220);
}

$('gear').onclick = () => { open(); if (typeof Sound !== 'undefined' && Sound.playDrawer) Sound.playDrawer(); };
// ---- çekmece elle de çekilir: kulptan (ya da Menü düğmesinden) tutup sürükle; bırakınca hıza ve yere göre açılır ya da kapanır ----
let dragEnd = 0;                                                          // sürüklemenin ardından gelen tık sayılmaz
function drawerDrag(handle) {
  handle.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    const p = panelEl(), sc = $('settings'), z = +document.body.style.zoom || 1, was = !sc.hidden, x0 = e.clientX;
    let full = 0, x = 0, live = false, lastX = x0, lastT = e.timeStamp, v = 0;
    const set = nx => {                                                   // x: ne kadar dışarı itilmiş (0 açık, full kapalı); sonuna gelince durur
      x = Math.max(0, Math.min(nx, full)); p.style.transition = 'none'; p.style.transform = `translateX(${x.toFixed(1)}px)`;
      sc.style.transition = 'none'; sc.style.backgroundColor = `color-mix(in srgb, var(--scrim) ${(100 * (1 - Math.max(0, x) / full)).toFixed(0)}%, transparent)`;
    };
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (ev.pointerType === 'mouse' && !ev.buttons) return end(ev);      // düğme pencerenin dışında bırakılmış
      const dx = (ev.clientX - x0) / z;
      if (!live) { if (Math.abs(dx) < 5 || (!was && dx > 0)) return; live = true; if (!was) { open(); if (typeof Sound !== 'undefined' && Sound.playDrawer) Sound.playDrawer(); } full = p.offsetWidth + 20; document.documentElement.classList.add('pulling'); }
      if (ev.timeStamp > lastT) { v = .6 * v + .4 * (ev.clientX - lastX) / z / (ev.timeStamp - lastT); lastX = ev.clientX; lastT = ev.timeStamp; }
      set(was ? dx : full + dx); ev.preventDefault();
    };
    const end = ev => {
      for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) removeEventListener(n, f, true);
      if (!live) return;
      dragEnd = performance.now(); document.documentElement.classList.remove('pulling');
      if (ev.timeStamp - lastT > 90) v = 0;                               // durup bıraktıysa hız sayılmaz
      const shut = Math.abs(v) > .45 ? v > 0 : x > full * (was ? .35 : .65);
      sc.classList.add('open'); p.getBoundingClientRect(); p.style.transition = sc.style.transition = ''; if (shut) close(); p.style.transform = sc.style.backgroundColor = '';
    };
    for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) addEventListener(n, f, true);
  });
}
document.addEventListener('click', e => { if (performance.now() - dragEnd < 60) { e.stopPropagation(); e.preventDefault(); } }, true);
document.querySelectorAll('.drawer-pull, #gear, #drawer-tab').forEach(drawerDrag);
document.querySelector('.drawer-pull').onclick = close;                     // kulpa basınca da kapanır
$('drawer-tab').onclick = () => $('gear').click();
// ---- dil: düğmeye basınca liste açılır, seçince kapanır ----
function langList(show) { $('lang-list').hidden = !show; $('lang-btn').setAttribute('aria-expanded', show); }
$('lang-btn').onclick = e => { e.stopPropagation(); langList($('lang-list').hidden); };
$('lang-list').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) { setOpt('lang', b.dataset.lang); langList(false); } });
document.addEventListener('click', e => { if (!$('lang-list').hidden && !e.target.closest('.lang-pick')) langList(false); });
window.Settings = { setLang: v => setOpt('lang', v) };                     // ilk açılıştaki dil sorusu (game.js) için
document.addEventListener('langchange', () => { apply(); if (!$('settings').hidden) renderSaves(); if (!$('stats').hidden) renderStats(); });
if ($('rack-btn')) $('rack-btn').onclick = () => setOpt('rack', settings.rack === 'flat' ? '3d' : 'flat');
$('close-settings').onclick = close;
$('settings').addEventListener('click', e => { if (e.target.id === 'settings') close(); });   // panel dışına tıkla
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('settings').hidden) return;
  if (!$('lang-list').hidden) return langList(false);                     // önce açık listeyi kapat
  if (panelEl().dataset.page) return page(null);                          // sonra bir sayfa geri
  close();
});
document.querySelectorAll('.seg').forEach(seg => seg.addEventListener('click', e => {
  const b = e.target.closest('button'); if (b) setOpt(seg.dataset.key, b.dataset.v, b);
}));
$('saves').addEventListener('focusout', e => { const b = e.target.closest('.sv-del.confirm'); if (b) { b.classList.remove('confirm'); b.innerHTML = TRASH; } });   // vazgeçtiyse çöp kutusuna döner
$('new-game').onclick = async () => { if (await Game.newGame()) close(); };
$('saves').addEventListener('click', async e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const id = b.closest('.save').dataset.id;
  if (b.dataset.act === 'load') {
    const sv = await Store.load(id);
    if (sv && Okey.validState(sv.state)) { Game.openSave(sv); close(); }
    else { b.querySelector('.sv-when').textContent = I18N.t('broken'); b.disabled = true; }
  } else if (b.dataset.act === 'del') {
    if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = I18N.t('sure'); return; }   // ikinci tık siler
    const wasOpen = Game.current() && Game.current().id === id;
    if (wasOpen) Game.stop();                                              // bekleyen bot hamlesi silinen kaydı geri yazmasın
    await Store.remove(id);
    if (wasOpen) { close(); await Game.newGame(false); }                   // açık oyun silindiyse yenisini başlat
    renderSaves();
  }
});
// ---- özel günler: gece yarısı geçince ya da pencere geri açılınca takvime yeniden bakılır ----
const seasonCheck = () => { if (typeof Season === 'undefined' || document.hidden) return; $('season-sec').hidden = !Season.today(); if (Season.pending()) reveal(Season.refresh); setTimeout(Greet.check, 900); };
setInterval(seasonCheck, 6e4); document.addEventListener('visibilitychange', seasonCheck);
// test modu: listeden seçilen gün hemen uygulanır; pencere kapanınca unutulur, takvime dönülür
function fillSeasonTest() {
  const el = $('season-test'); if (!el || typeof Season === 'undefined') return;
  const today = Season.forDay(new Date()), order = ['yilbasi', 'sevgililer', 'ramazan', 'seker', 'nisan23', 'hidirellez', 'kurban', 'mayis19', 'agustos30', 'ekim29', 'cadilar', 'kasim10'];
  el.innerHTML = `<option value="">${esc(I18N.t('season_auto', { d: today ? Season.name(today) : I18N.t('season_no') }))}</option><option value="none">${esc(I18N.t('season_none'))}</option>` + order.map(id => `<option value="${id}">${esc(Season.name(id))}</option>`).join('');
  el.value = Season.forced() || '';
}
fillSeasonTest(); document.addEventListener('langchange', fillSeasonTest);
// test modu: maça geçiş kartları. Her günün kendi kartları var; seçilen kart o günün temasıyla oynar
function fillCardTest() {
  const el = $('card-pick'); if (!el || typeof DayScenes === 'undefined') return;
  const was = el.value, cut = s => { s = String(s).replace(/<[^>]+>/g, ' '); return s.length > 44 ? s.slice(0, 42) + '…' : s; };
  const group = (day, name, n, text) => `<optgroup label="${esc(name)}"><option value="${day}:">${esc(name)} · ${esc(I18N.t('card_any'))}</option>${Array.from({ length: n }, (_, i) => `<option value="${day}:${i}">${i + 1}. ${esc(cut(text(i)))}</option>`).join('')}</optgroup>`;
  el.innerHTML = group('none', I18N.t('card_normal'), Scenes.count, i => I18N.t('pt_q' + i)) + DayScenes.days.map(d => group(d, Season.name(d), DayScenes.count(d), i => DayScenes.text(d, i))).join('');
  if (was) el.value = was;
}
fillCardTest(); document.addEventListener('langchange', fillCardTest);
if ($('end-play')) $('end-play').onclick = () => { const ok = !!$('end-pick').value; close(); setTimeout(() => Game.previewEnd(ok), 320); };
if ($('card-play')) $('card-play').onclick = () => {
  const [day, q] = $('card-pick').value.split(':');
  close(); setTimeout(() => { Season.force(day); Season.refresh(); $('season-test').value = day; $('season-sec').hidden = !Season.today(); Game.previewCard(q === '' ? null : +q); }, 260);
};
if ($('season-test')) $('season-test').onchange = e => { Season.force(e.target.value); $('season-sec').hidden = !Season.today(); reveal(Season.refresh, e.target); if (Season.current() || Season.today()) setTimeout(() => { if (Season.current()) { close(); Greet.show(Season.current()); } }, 700); };   // denerken karşılama her seferinde oynar
})();
