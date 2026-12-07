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
const ended = st => (st.match ? st.match.done : st.over);                 // puanlı maçta kayıt maç bitince "oynanmış" sayılır
const status = st => st.match
  ? (!st.match.done ? I18N.t('st_hand', { n: st.match.hand }) + ' · ' + st.match.scores[0] : I18N.t('st_place', { n: League.placeOf(st.match.scores, 0) }))
  : !st.over ? I18N.t('st_ongoing') : st.winner === 0 ? I18N.t('st_won') : st.winner > 0 ? I18N.t('st_bot', { n: st.winner }) : I18N.t('st_draw');

async function renderSaves() {                                            // yalnızca devam eden oyunlar; bitenler istatistiklerde
  const saves = (await Store.list()).filter(sv => !(sv.state && ended(sv.state))), curId = Game.current() && Game.current().id;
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
  const t = I18N.t, body = $('stats-body');
  const [H, M, lg] = await Promise.all([Store.history(), Store.matches(), League.load()]);
  H.sort((a, b) => a.t - b.t); M.sort((a, b) => a.t - b.t);
  if (!H.length && !M.length) { body.innerHTML = `<p class="stats-empty">${esc(t('s_empty'))}</p>`; return; }
  // --- rütbe ---
  const rk = League.rankOf(lg.lp), goal = League.nextGoal(lg.lp, 'normal', 'classic');
  const rankBox = `<div class="st-rank"><span class="st-rank-em">${League.emblem(rk)}</span><div class="st-rank-main">` +
    `<small class="st-league">${esc(League.leagueName(rk))}</small><b>${esc(League.rankName(rk))}</b><small>${esc(t('lp_total', { n: lg.lp }))}${lg.peak > rk ? ` · ${esc(t('s_peak', { rank: League.rankName(lg.peak) }))}` : ''}</small>` +
    `<span class="st-rank-bar"><i style="width:${(League.progress(lg.lp) * 100).toFixed(1)}%"></i></span>` +
    `<small>${goal ? esc(t('to_next', { n: goal.need })) : esc(t('max_rank'))} · ${esc(League.factorsText(rk))}</small></div></div>`;
  // --- maçlar ---
  const g = M.length, firsts = M.filter(r => r.place === 1).length;
  const avgPlace = g ? M.reduce((a, r) => a + r.place, 0) / g : null;
  const fmt1 = x => new Intl.NumberFormat(I18N.locale(), { maximumFractionDigits: 1 }).format(x);
  const places = [1, 2, 3, 4].map(k => M.filter(r => r.place === k).length);
  const maxP = Math.max(1, ...places);
  // --- eller ---
  const hands = H.length, mine = H.filter(r => r.w === 0), wins = mine.length, lost = H.filter(r => r.w > 0).length, draws = H.filter(r => r.w < 0).length;
  let best = 0, run = 0; for (const r of H) { run = r.w === 0 ? run + 1 : 0; best = Math.max(best, run); }
  const mv = mine.map(r => r.moves).filter(Boolean), avg = mv.length ? Math.round(mv.reduce((a, b) => a + b, 0) / mv.length) : null;
  const okeyN = mine.filter(r => r.how === 'okey' || r.how === 'both').length, pairsN = mine.filter(r => r.how === 'pairs' || r.how === 'both').length;
  const lv = ['easy', 'normal', 'hard'].map(l => { const a = H.filter(r => r.lv === l), w = a.filter(r => r.w === 0).length, m = M.filter(r => r.lv === l); return { l, g: a.length, w, m: m.length, f: m.filter(r => r.place === 1).length }; });
  const lenName = k => t('len_' + k);
  const recentM = M.slice(-6).reverse().map(r => `
      <li class="${r.place === 1 ? 'won' : r.place === 4 ? 'lost' : 'draw'}"><i></i><span class="res">${esc(t('st_place', { n: r.place }))} <em class="${r.lp < 0 ? 'neg' : ''}">${r.lp > 0 ? '+' : r.lp < 0 ? '−' : '±'}${Math.abs(r.lp)} LP</em></span>
        <small>${esc(Game.levelName(r.lv))} · ${esc(lenName(r.len))} · ${esc(t('s_hands_n', { n: r.hands }))}</small><time>${esc(when(r.t))}</time></li>`).join('');
  const result = r => r.w === 0 ? t('st_won') : r.w > 0 ? (r.who ? t('res_bot', { name: r.who }) : t('st_bot', { n: r.w })) : t('st_draw');
  const howTxt = h => h === 'both' ? t('fin_both') : h === 'okey' ? t('s_okey') : h === 'pairs' ? t('s_pairs') : '';
  const recentH = H.slice(-6).reverse().map(r => `
      <li class="${r.w === 0 ? 'won' : r.w < 0 ? 'draw' : 'lost'}"><i></i><span class="res">${esc(result(r))}</span>
        <small>${esc(Game.levelName(r.lv))}${r.how ? ` · ${esc(howTxt(r.how))}` : ''}${r.moves ? ` · ${esc(t('s_moves', { n: r.moves }))}` : ''}</small>
        <time>${esc(when(r.t))}</time></li>`).join('');
  body.innerHTML = rankBox + `
    <h3>${esc(t('s_matches_h'))}</h3>
    <div class="kpis">
      <div class="kpi"><b>${g}</b><small>${esc(t('s_matches'))}</small></div>
      <div class="kpi hi"><b>${firsts}</b><small>${esc(t('s_firsts'))}</small></div>
      <div class="kpi"><b>${g ? pctFmt(firsts / g) : '–'}</b><small>${esc(t('s_first_rate'))}</small></div>
      <div class="kpi"><b>${avgPlace ? fmt1(avgPlace) : '–'}</b><small>${esc(t('s_avg_place'))}</small></div>
    </div>
    <div class="places">${places.map((n, i) => `<div class="pl p${i + 1}"><span>${esc(t('place_n', { n: i + 1 }))}</span><span class="bar"><i style="width:${(n / maxP * 100).toFixed(0)}%"></i></span><b>${n}</b></div>`).join('')}</div>
    <h3>${esc(t('s_hands_h'))}</h3>
    <div class="kpis">
      <div class="kpi"><b>${hands}</b><small>${esc(t('s_hands'))}</small></div>
      <div class="kpi hi"><b>${hands ? pctFmt(wins / hands) : '–'}</b><small>${esc(t('s_winrate'))}</small></div>
      <div class="kpi"><b>${best}</b><small>${esc(t('s_best'))}</small></div>
      <div class="kpi"><b>${avg ?? '–'}</b><small>${esc(t('s_avg'))}</small></div>
    </div>
    <div class="finishes"><span class="chip-f won">${esc(t('st_won'))} <b>${wins}</b></span><span class="chip-f lost">${esc(t('s_lost'))} <b>${lost}</b></span><span class="chip-f">${esc(t('st_draw'))} <b>${draws}</b></span><span class="chip-f okey">${esc(t('s_okey'))} <b>${okeyN}</b></span><span class="chip-f">${esc(t('s_pairs'))} <b>${pairsN}</b></span></div>
    <h3>${esc(t('s_by_level'))}</h3>
    <div class="lvls">${lv.map(x => `
      <div class="lvl-row"><span class="lvl-name">${esc(Game.levelName(x.l))}</span>
        <span class="bar"><i style="width:${x.g ? Math.round(x.w * 100 / x.g) : 0}%"></i></span>
        <span class="lvl-num">${x.g ? pctFmt(x.w / x.g) : '–'}</span>
        <small>${esc(t('s_wl', { w: x.w, g: x.g }))}${x.m ? ` · ${esc(t('s_lvl_matches', { f: x.f, m: x.m }))}` : ''}</small></div>`).join('')}
    </div>
    ${M.length ? `<h3>${esc(t('s_recent_m'))}</h3><ul class="recent">${recentM}</ul>` : ''}
    ${H.length ? `<h3>${esc(t('s_recent'))}</h3><ul class="recent">${recentH}</ul>` : ''}
    <button id="stats-reset" type="button" class="howto">${esc(t('s_reset'))}</button>`;
  $('stats-reset').onclick = async e => {                                // iki tık: önce onay sorar (rütbe ve LP silinmez)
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
