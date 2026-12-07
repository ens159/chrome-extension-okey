// Ayarlar paneli: tema, grafik kalitesi, yeni oyun, kayıtlı oyunları yükle / sil.
(() => {
const $ = id => document.getElementById(id);
const DEF = { theme: 'classic', gfx: 'good', rack: '3d', tools: 'on' };   // tools: Seri/Çift Diz düğmeleri   // rack: '3d' perspektifli, 'flat' eski düz ıstaka   // rack: '3d' perspektifli, 'flat' eski düz ıstaka
let settings = { ...DEF };
try { Object.assign(settings, JSON.parse(localStorage.getItem('okey.settings'))); } catch (e) {}   // ilk boyamada titreme olmasın
apply();
Store.get('settings').then(r => { if (r.settings) { settings = { ...DEF, ...r.settings }; apply(); } });

function apply() {
  if (settings.theme === 'retro') settings.theme = 'oak';                 // Retro kaldırıldı, yerine Meşe denemesi
  delete settings.pixel;                                                   // kaldırılan piksel modu ayarı
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.gfx = settings.gfx;
  document.documentElement.dataset.rack = settings.rack;
  document.documentElement.dataset.tools = settings.tools || 'on';
  if ($('rack-btn')) $('rack-btn').title = I18N.t(settings.rack === 'flat' ? 'rack_to_3d' : 'rack_to_flat');
  if (typeof Music !== 'undefined') Music.setQuality(settings.gfx);         // grafik ayarı müziğin yükünü de belirler
  if (settings.lang) I18N.set(settings.lang);                              // dil seçilmediyse tarayıcı dili
  document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('sel', settings[b.parentElement.dataset.key] === b.dataset.v));
  if ($('lang-cur')) $('lang-cur').textContent = I18N.names()[I18N.lang()];
  if (typeof summary === 'function') summary();
  document.querySelectorAll('#lang-list [data-lang]').forEach(b => { const on = b.dataset.lang === I18N.lang(); b.classList.toggle('sel', on); b.setAttribute('aria-selected', on); });
}
function setOpt(key, v) {
  settings[key] = v; apply();
  Store.set({ settings });
  try { localStorage.setItem('okey.settings', JSON.stringify(settings)); } catch (e) {}
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = ts => new Date(ts).toLocaleString(I18N.locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const level = st => Game.levelName(st.level) + ' · ';
const ended = st => (st.match ? st.match.done : st.over);                 // puanlı maçta kayıt maç bitince "oynanmış" sayılır
const status = st => st.match
  ? (!st.match.done ? I18N.t('st_hand', { n: st.match.hand }) + ' · ' + st.match.scores[0] : I18N.t('st_place', { n: League.placeOf(st.match.scores, 0) }))
  : !st.over ? I18N.t('st_ongoing') : st.winner === 0 ? I18N.t('st_won') : st.winner > 0 ? I18N.t('st_bot', { n: st.winner }) : I18N.t('st_draw');

async function renderSaves() {                                            // yalnızca devam eden oyunlar; bitenler istatistiklerde
  const saves = (await Store.list()).filter(sv => !(sv.state && ended(sv.state))), curId = Game.current() && Game.current().id;
  if ($('saves-count')) $('saves-count').textContent = saves.length || '';   // ana ekrandaki kayıt sayısı
  $('saves').innerHTML = saves.length ? saves.map(sv => `
    <li class="save${sv.id === curId ? ' cur' : ''}" data-id="${esc(sv.id)}">
      <div class="info"><b>${esc(sv.name)}</b><small>${sv.id === curId ? `<span class="tag">${I18N.t('open_tag')}</span> ` : ''}${level(sv.state)}${status(sv.state)} · ${when(sv.updated)}</small></div>
      <button class="btn small" data-act="load"${sv.id === curId ? ' disabled' : ''}>${I18N.t('load')}</button>
      <button class="btn small danger" data-act="del" title="${I18N.t('del_tip')}">${I18N.t('del')}</button>
    </li>`).join('') : `<li class="empty">${I18N.t('no_saves')}</li>`;
}

// ---- istatistiklerim: biten oyunların özeti ----
const pctFmt = x => new Intl.NumberFormat(I18N.locale(), { style: 'percent', maximumFractionDigits: 0 }).format(x);
// İstatistikler: sade. Rütbe (asıl ilerleme), üç sayı, son 5 maç. Botlara karşı bir oyun için bundan fazlası gürültü.
async function renderStats() {
  const t = I18N.t, body = $('stats-body');
  const [H, M, lg] = await Promise.all([Store.history(), Store.matches(), League.load()]);
  M.sort((a, b) => a.t - b.t);
  if (!H.length && !M.length) { body.innerHTML = `<p class="stats-empty">${esc(t('s_empty'))}</p>`; return; }
  const rk = League.rankOf(lg.lp), goal = League.nextGoal(lg.lp, 'normal', 'classic');
  const rankBox = `<div class="st-rank"><span class="st-rank-em">${League.emblem(rk)}</span><div class="st-rank-main">` +
    `<small class="st-league">${esc(League.leagueName(rk))}</small><b>${esc(League.rankName(rk))}</b>` +
    `<span class="st-rank-bar"><i style="width:${(League.progress(lg.lp) * 100).toFixed(1)}%"></i></span>` +
    `<small>${esc(t('lp_total', { n: lg.lp }))} · ${goal ? esc(t('to_next', { n: goal.need })) : esc(t('max_rank'))}</small></div></div>`;
  const g = M.length, firsts = M.filter(r => r.place === 1).length;
  const hands = H.length, wins = H.filter(r => r.w === 0).length;
  const recent = M.slice(-5).reverse().map(r => `
      <li class="${r.place === 1 ? 'won' : r.place === 4 ? 'lost' : 'draw'}"><i></i><span class="res">${esc(t('st_place', { n: r.place }))} <em class="${r.lp < 0 ? 'neg' : ''}">${r.lp > 0 ? '+' : r.lp < 0 ? '−' : '±'}${Math.abs(r.lp)} LP</em></span>
        <small>${esc(Game.levelName(r.lv))}</small><time>${esc(when(r.t))}</time></li>`).join('');
  body.innerHTML = rankBox + `
    <div class="kpis three">
      <div class="kpi"><b>${g}</b><small>${esc(t('s_matches'))}</small></div>
      <div class="kpi hi"><b>${firsts}</b><small>${esc(t('s_firsts'))}</small></div>
      <div class="kpi"><b>${hands ? pctFmt(wins / hands) : '–'}</b><small>${esc(t('s_winrate'))}</small></div>
    </div>
    ${recent ? `<h3>${esc(t('s_recent_m'))}</h3><ul class="recent">${recent}</ul>` : ''}`;                                                                      // sıfırla düğmesi yok: istatistikler silinmez
}
function openStats() { close(); renderStats(); $('stats').hidden = false; }
$('stats-btn').onclick = openStats;
$('stats-close').onclick = () => { $('stats').hidden = true; };
$('stats').addEventListener('click', e => { if (e.target.id === 'stats') $('stats').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('stats').hidden) $('stats').hidden = true; });
$('howto-btn').onclick = () => {                                       // alıştırma ayrı bir elde; açık oyun kaydedilip sonra geri açılır
  close();
  const g = Game.current(), st = Game.state && Game.state();
  setTimeout(() => window.Tutorial && Tutorial.start(g && st && !st.over ? g.id : null), 240);
};

// ---- menü sayfaları: ana ekran sade; Ayarlar ve Oyun Yükle çekmecenin içinde sağdan kayan kendi sayfalarında ----
const panelEl = () => document.querySelector('#settings .panel');
function page(name) { const p = panelEl(); if (name) p.dataset.page = name; else delete p.dataset.page; }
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
    `<small>${lg.lp} LP · ${esc(goal ? t('to_next', { n: goal.need }) : t('max_rank'))}</small></span>`;
  const st = Game.state && Game.state(), m = st && st.match;
  $('mc-match').hidden = !m || m.done;
  if (m && !m.done) $('mc-match').innerHTML = `<span class="mc-dot"></span><span class="mc-body"><b>${esc(Game.levelName(st.level))} · ${esc(t('len_' + m.len))}</b>` +
    `<small>${esc(t('hand_n', { n: m.hand }))}</small></span><span class="mc-pts"><small>${esc(t('your_pts'))}</small><b>${m.scores[0]}</b></span>`;
}
$('mc-rank').onclick = () => { close(); setTimeout(() => League.ladder(), 230); };
function open() { page(null); summary(); renderMenuCards(); renderSaves(); $('settings').hidden = false; requestAnimationFrame(() => $('settings').classList.add('open')); }
function close() { $('settings').classList.remove('open'); setTimeout(() => { if (!$('settings').classList.contains('open')) $('settings').hidden = true; }, 220); }

$('gear').onclick = open;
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
  close();
});
document.querySelectorAll('.seg').forEach(seg => seg.addEventListener('click', e => {
  const b = e.target.closest('button'); if (b) setOpt(seg.dataset.key, b.dataset.v);
}));
$('new-game').onclick = async () => { if (await Game.newGame()) close(); };
$('saves').addEventListener('click', async e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const id = b.closest('.save').dataset.id;
  if (b.dataset.act === 'load') {
    const sv = await Store.load(id);
    if (sv && Okey.validState(sv.state)) { Game.openSave(sv); close(); }
    else { b.textContent = I18N.t('broken'); b.disabled = true; }
  } else if (b.dataset.act === 'del') {
    if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = I18N.t('sure'); return; }   // ikinci tık siler
    const wasOpen = Game.current() && Game.current().id === id;
    if (wasOpen) Game.stop();                                              // bekleyen bot hamlesi silinen kaydı geri yazmasın
    await Store.remove(id);
    if (wasOpen) { close(); await Game.newGame(false); }                   // açık oyun silindiyse yenisini başlat
    renderSaves();
  }
});
})();
