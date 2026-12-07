// Ayarlar paneli: tema, grafik kalitesi, yeni oyun, kayıtlı oyunları yükle / sil.
(() => {
const $ = id => document.getElementById(id);
const DEF = { theme: 'classic', gfx: 'good', rack: '3d' };   // rack: '3d' perspektifli, 'flat' eski düz ıstaka
let settings = { ...DEF };
try { Object.assign(settings, JSON.parse(localStorage.getItem('okey.settings'))); } catch (e) {}   // ilk boyamada titreme olmasın
apply();
Store.get('settings').then(r => { if (r.settings) { settings = { ...DEF, ...r.settings }; apply(); } });

function apply() {
  if (settings.theme === 'retro') settings.theme = 'oak';                 // Retro kaldırıldı, yerine Meşe denemesi
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.gfx = settings.gfx;
  document.documentElement.dataset.rack = settings.rack;
  if ($('rack-btn')) $('rack-btn').title = I18N.t(settings.rack === 'flat' ? 'rack_to_3d' : 'rack_to_flat');
  if (typeof Music !== 'undefined') Music.setQuality(settings.gfx);         // grafik ayarı müziğin yükünü de belirler
  if (settings.lang) I18N.set(settings.lang);                              // dil seçilmediyse tarayıcı dili
  document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('sel', settings[b.parentElement.dataset.key] === b.dataset.v));
  if ($('lang-cur')) $('lang-cur').textContent = I18N.names()[I18N.lang()];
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
const status = st => !st.over ? I18N.t('st_ongoing') : st.winner === 0 ? I18N.t('st_won') : st.winner > 0 ? I18N.t('st_bot', { n: st.winner }) : I18N.t('st_draw');

async function renderSaves() {                                            // yalnızca devam eden oyunlar; bitenler istatistiklerde
  const saves = (await Store.list()).filter(sv => !(sv.state && sv.state.over)), curId = Game.current() && Game.current().id;
  $('saves').innerHTML = saves.length ? saves.map(sv => `
    <li class="save${sv.id === curId ? ' cur' : ''}" data-id="${esc(sv.id)}">
      <div class="info"><b>${esc(sv.name)}</b><small>${sv.id === curId ? `<span class="tag">${I18N.t('open_tag')}</span> ` : ''}${level(sv.state)}${status(sv.state)} · ${when(sv.updated)}</small></div>
      <button class="btn small" data-act="load"${sv.id === curId ? ' disabled' : ''}>${I18N.t('load')}</button>
      <button class="btn small danger" data-act="del" title="${I18N.t('del_tip')}">${I18N.t('del')}</button>
    </li>`).join('') : `<li class="empty">${I18N.t('no_saves')}</li>`;
}

// ---- istatistiklerim: biten oyunların özeti ----
const pctFmt = x => new Intl.NumberFormat(I18N.locale(), { style: 'percent', maximumFractionDigits: 0 }).format(x);
async function renderStats() {
  const H = (await Store.history()).sort((a, b) => a.t - b.t), body = $('stats-body'), t = I18N.t;
  if (!H.length) { body.innerHTML = `<p class="stats-empty">${esc(t('s_empty'))}</p>`; return; }
  const g = H.length, mine = H.filter(r => r.w === 0), wins = mine.length;
  let best = 0, run = 0; for (const r of H) { run = r.w === 0 ? run + 1 : 0; best = Math.max(best, run); }
  const mv = mine.map(r => r.moves).filter(Boolean), avg = mv.length ? Math.round(mv.reduce((a, b) => a + b, 0) / mv.length) : null;
  const lv = ['easy', 'normal', 'hard'].map(l => { const a = H.filter(r => r.lv === l), w = a.filter(r => r.w === 0).length; return { l, g: a.length, w }; });
  const result = r => r.w === 0 ? t('st_won') : r.w > 0 ? (r.who ? t('res_bot', { name: r.who }) : t('st_bot', { n: r.w })) : t('st_draw');
  body.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${g}</b><small>${esc(t('s_games'))}</small></div>
      <div class="kpi hi"><b>${pctFmt(wins / g)}</b><small>${esc(t('s_winrate'))}</small></div>
      <div class="kpi"><b>${best}</b><small>${esc(t('s_best'))}</small></div>
      <div class="kpi"><b>${avg ?? '–'}</b><small>${esc(t('s_avg'))}</small></div>
    </div>
    <h3>${esc(t('s_by_level'))}</h3>
    <div class="lvls">${lv.map(x => `
      <div class="lvl-row"><span class="lvl-name">${esc(Game.levelName(x.l))}</span>
        <span class="bar"><i style="width:${x.g ? Math.round(x.w * 100 / x.g) : 0}%"></i></span>
        <span class="lvl-num">${x.g ? pctFmt(x.w / x.g) : '–'}</span>
        <small>${esc(t('s_wl', { w: x.w, g: x.g }))}</small></div>`).join('')}
    </div>
    <div class="finishes"><span class="chip-f">${esc(t('s_okey'))} <b>${mine.filter(r => r.how === 'okey').length}</b></span><span class="chip-f">${esc(t('s_pairs'))} <b>${mine.filter(r => r.how === 'pairs').length}</b></span></div>
    <h3>${esc(t('s_recent'))}</h3>
    <ul class="recent">${H.slice(-8).reverse().map(r => `
      <li class="${r.w === 0 ? 'won' : r.w < 0 ? 'draw' : 'lost'}"><i></i><span class="res">${esc(result(r))}</span>
        <small>${esc(Game.levelName(r.lv))}${r.how ? ` · ${esc(t(r.how === 'okey' ? 's_okey' : 's_pairs'))}` : ''}${r.moves ? ` · ${esc(t('s_moves', { n: r.moves }))}` : ''}</small>
        <time>${esc(when(r.t))}</time></li>`).join('')}
    </ul>
    <button id="stats-reset" type="button" class="howto">${esc(t('s_reset'))}</button>`;
  $('stats-reset').onclick = async e => {                                // iki tık: önce onay sorar
    const b = e.currentTarget;
    if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = t('sure'); return; }
    await Store.clearHistory(); renderStats();
  };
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

function open() { renderSaves(); $('settings').hidden = false; requestAnimationFrame(() => $('settings').classList.add('open')); }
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
