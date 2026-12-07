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

async function renderSaves() {
  const saves = await Store.list(), curId = Game.current() && Game.current().id;
  const active = saves.filter(sv => !(sv.state && sv.state.over));
  const played = saves.filter(sv => sv.state && sv.state.over);
  const savesContainer = $('saves');
if (savesContainer) {
  savesContainer.innerHTML = active.length ? active.map(sv => `
    <li class="save${sv.id === curId ? ' cur' : ''}" data-id="${esc(sv.id)}">
      <div class="info"><b>${esc(sv.name)}</b><small>${sv.id === curId ? `<span class="tag">${I18N.t('open_tag')}</span> ` : ''}${level(sv.state)}${status(sv.state)} · ${when(sv.updated)}</small></div>
      <button class="btn small" data-act="load"${sv.id === curId ? ' disabled' : ''}>${I18N.t('load')}</button>
      <button class="btn small danger" data-act="del" title="${I18N.t('del_tip')}">${I18N.t('del')}</button>
    </li>`).join('') : `<li class="empty">${I18N.t('no_saves')}</li>`;
}
  const playedContainer = $('played');
if (playedContainer) {
  playedContainer.innerHTML = played.length ? played.map(sv => `
    <li class="save" data-id="${esc(sv.id)}">
      <div class="info"><b>${esc(sv.name)}</b><small>${level(sv.state)}${status(sv.state)} · ${when(sv.updated)}</small></div>
    </li>`).join('') : `<li class="empty">${I18N.t('no_played')}</li>`;
}
}

function open() { renderSaves(); $('settings').hidden = false; requestAnimationFrame(() => $('settings').classList.add('open')); }
function close() { $('settings').classList.remove('open'); setTimeout(() => { if (!$('settings').classList.contains('open')) $('settings').hidden = true; }, 220); }

$('gear').onclick = open;
// ---- dil: düğmeye basınca liste açılır, seçince kapanır ----
function langList(show) { $('lang-list').hidden = !show; $('lang-btn').setAttribute('aria-expanded', show); }
$('lang-btn').onclick = e => { e.stopPropagation(); langList($('lang-list').hidden); };
$('lang-list').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) { setOpt('lang', b.dataset.lang); langList(false); } });
document.addEventListener('click', e => { if (!$('lang-list').hidden && !e.target.closest('.lang-pick')) langList(false); });
window.Settings = { setLang: v => setOpt('lang', v) };                     // ilk açılıştaki dil sorusu (game.js) için
document.addEventListener('langchange', () => { apply(); if (!$('settings').hidden) renderSaves(); });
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
