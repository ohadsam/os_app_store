import { h, $, setChildren } from './dom.js';
import { makeT } from './i18n.js';
import { db, prefs } from './store.js';
import { parseYouTubeId, parseBackup, exportJson, searchSongs, fmtTime } from './parse.js';
import { Player } from './player.js';
import { openEditor, decodeBlob } from './editor.js';
import { openMixer } from './mixer.js';

const S = { songs: [], playlists: [], route: { name: 'home', arg: '' }, q: '', more: 300, lang: prefs.get('lang', null) || (/^(he|iw)/i.test(navigator.language) ? 'he' : 'en'), theme: prefs.get('theme', 'auto'), installEvent: null };
const t = makeT(() => S.lang);
const ICON = { home: '⌂', library: '♫', playlists: '☰', studio: '🎚', now: '▶', settings: '⚙', about: 'ⓘ' };
const NAV = ['home', 'library', 'playlists', 'studio', 'now', 'settings'];

// ---------- small helpers
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3500); }
const byId = (id) => S.songs.find((s) => s.id === id);
async function saveSong(s) { await db.put('songs', s); }
function applyLook() {
  document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'he' ? 'rtl' : 'ltr';
  if (S.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', S.theme);
  document.title = 'SoundLikeIt - ' + t('web');
}
function dialog(title, body, actions) {
  const d = h('dialog', { class: 'dlg', 'aria-label': title }, h('h2', { text: title }), body, h('div', { class: 'row end' }, actions.map((a) => h('button', { class: 'btn' + (a.primary ? ' primary' : ''), text: a.text, onclick: () => { if (a.fn) a.fn(d); if (a.close !== false) d.close(); } }))));
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); return d;
}
const initial = (s) => (s.title || '?').trim().slice(0, 1).toUpperCase();
const hue = (s) => { let x = 0; for (const c of s.id) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };
function cover(s, big) { const el = h('div', { class: 'cover' + (big ? ' big' : ''), 'aria-hidden': 'true', text: initial(s) }); el.style.background = `hsl(${hue(s)} 55% 42%)`; return el; }

// ---------- player
const player = new Player({
  ytHost: $('#yt'), onChange: () => { renderMini(); renderNowBits(); }, onBlocked: (s, why) => toast(why === 'phone' ? t('phone_only') : why === 'offline' ? t('offline_yt') : why === 'missing' ? t('empty_q') : t('yt_blocked')),
});
player.onTitle = async (s, title, author) => { if (/^YouTube [\w-]{11}$/.test(s.title)) { s.title = title; s.artist = s.artist || author || ''; await saveSong(s); render(); } };
async function playList(list, i) {
  const s = list[i]; if (!s) return;
  await player.playQueue(list, i);
  s.plays = (s.plays || 0) + 1; s.lastPlayed = Date.now(); saveSong(s);
  mediaSession();
  if (S.route.name !== 'now' && matchMedia('(max-width: 1099px)').matches && false) go('now');
}
function mediaSession() {
  if (!('mediaSession' in navigator)) return;
  const s = player.song; if (!s) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist || 'SoundLikeIt' });
  navigator.mediaSession.setActionHandler('play', () => player.toggle()); navigator.mediaSession.setActionHandler('pause', () => player.toggle());
  navigator.mediaSession.setActionHandler('nexttrack', () => player.next()); navigator.mediaSession.setActionHandler('previoustrack', () => player.prev());
}
const origLoad = player.load.bind(player);
player.load = async function () { await origLoad(); mediaSession(); render(); };

// ---------- routing
const ROUTES = ['home', 'library', 'playlists', 'playlist', 'studio', 'now', 'settings', 'about'];
const hashOf = (name, arg) => '#/' + name + (arg ? '/' + encodeURIComponent(arg) : '');
function applyRoute() { // the address bar is the source of truth: reload and the back button keep your place
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  S.route = { name: ROUTES.includes(name) ? name : 'home', arg: arg ? decodeURIComponent(arg) : '' }; S.more = 300; render();
  $('#main').focus({ preventScroll: true }); $('#main').scrollTop = 0;
}
function go(name, arg = '') { if (location.hash === hashOf(name, arg)) { S.route = { name, arg }; S.more = 300; render(); } else location.hash = hashOf(name, arg); }
addEventListener('hashchange', applyRoute);
function render() { applyLook(); renderNav(); renderMain(); renderMini(); renderPanel(); placeVideo(); }

function renderNav() {
  const nav = $('#nav'); setChildren(nav, h('div', { class: 'brand' }, h('span', { class: 'logo', 'aria-hidden': 'true', text: '♪' }), h('span', { class: 'brandtext' }, h('b', { text: 'SoundLikeIt' }), h('small', { text: t('web') }))),
    ...NAV.map((n) => h('button', { class: 'navbtn' + ((S.route.name === n || (n === 'playlists' && S.route.name === 'playlist')) ? ' on' : ''), 'aria-current': S.route.name === n ? 'page' : null, onclick: () => go(n) }, h('span', { class: 'ni', 'aria-hidden': 'true', text: ICON[n] }), h('span', { class: 'nl', text: t(n) }))));
}

function songRow(s, list, i) {
  const cur = player.song && player.song.id === s.id;
  return h('div', { class: 'row song' + (cur ? ' cur' : '') },
    h('button', { class: 'songmain', onclick: () => playList(list, i), 'aria-label': t('play') + ': ' + s.title }, cover(s), h('span', { class: 'st' }, h('span', { class: 'sname', text: s.title }), h('span', { class: 'sartist', text: [s.artist, s.local ? t('local') : s.device ? t('phone') : '', s.dur ? fmtTime(s.dur) : ''].filter(Boolean).join(' · ') }))),
    h('button', { class: 'ib' + (s.fav ? ' on' : ''), 'aria-pressed': String(!!s.fav), 'aria-label': t('fav'), text: s.fav ? '♥' : '♡', onclick: () => toggleFav(s) }),
    h('button', { class: 'ib', 'aria-label': '⋯ ' + s.title, text: '⋯', onclick: () => songMenu(s) }));
}
async function toggleFav(s) { s.fav = !s.fav; await saveSong(s); render(); }
function songMenu(s, plId) {
  const body = h('div', { class: 'col' },
    h('p', { class: 'sname', text: s.title }),
    h('button', { class: 'btn', text: t('add_to_pl'), onclick: (e) => { e.target.closest('dialog').close(); pickPlaylist(s); } }),
    h('button', { class: 'btn', text: '🎚 ' + t('studio_go'), onclick: (e) => { e.target.closest('dialog').close(); if (s.local) go('studio', s.id); else toast(t('edit_local')); } }),
    h('button', { class: 'btn', text: t('rename'), onclick: (e) => { e.target.closest('dialog').close(); renameSong(s); } }),
    plId ? h('button', { class: 'btn', text: t('remove') + ' (' + t('playlists') + ')', onclick: async (e) => { const p = S.playlists.find((x) => x.id === plId); p.ids = p.ids.filter((x) => x !== s.videoId && x !== s.id); await db.put('playlists', p); e.target.closest('dialog').close(); render(); } }) : null,
    h('button', { class: 'btn danger', text: t('del'), onclick: async (e) => { await db.del('songs', s.id); await db.del('blobs', s.id); S.songs = S.songs.filter((x) => x.id !== s.id); e.target.closest('dialog').close(); render(); } }));
  dialog(t('library'), body, [{ text: t('cancel') }]);
}
function renameSong(s) {
  const inp = h('input', { class: 'input', value: s.title, 'aria-label': t('rename_title') });
  dialog(t('rename_title'), inp, [{ text: t('cancel') }, { text: t('save'), primary: true, fn: async () => { const v = inp.value.trim(); if (v) { s.title = v; await saveSong(s); render(); } } }]);
}
function pickPlaylist(s) {
  if (!S.playlists.length) { newPlaylist(s); return; }
  const body = h('div', { class: 'col' }, S.playlists.map((p) => h('button', { class: 'btn', text: p.name, onclick: async (e) => { if (!p.ids.includes(s.videoId || s.id)) p.ids.push(s.local ? s.id : s.videoId); await db.put('playlists', p); e.target.closest('dialog').close(); toast(t('added')); render(); } })), h('button', { class: 'btn', text: '+ ' + t('new_pl'), onclick: (e) => { e.target.closest('dialog').close(); newPlaylist(s); } }));
  dialog(t('add_to_pl'), body, [{ text: t('cancel') }]);
}
function newPlaylist(first) {
  const inp = h('input', { class: 'input', 'aria-label': t('pl_name'), placeholder: t('pl_name') });
  dialog(t('new_pl'), inp, [{ text: t('cancel') }, { text: t('create'), primary: true, fn: async () => { const name = inp.value.trim(); if (!name) return; const p = { id: 'pl:w' + Date.now(), name, ids: first ? [first.local ? first.id : first.videoId] : [], createdAt: Date.now() }; S.playlists.push(p); await db.put('playlists', p); render(); } }]);
}
const songsOf = (p) => p.ids.map((id) => S.songs.find((s) => s.videoId === id || s.id === id)).filter(Boolean);

function section(title, ...kids) { return h('section', { class: 'sec' }, h('h2', { text: title }), ...kids); }
function emptyBox(text) { return h('div', { class: 'empty' }, h('p', { text }), h('button', { class: 'btn primary', text: '+ ' + t('add'), onclick: addDialog })); }

function renderMain() {
  const m = $('#main'); const r = S.route; let view;
  if (r.name === 'home') {
    const recent = S.songs.filter((s) => s.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 8);
    const favs = S.songs.filter((s) => s.fav).slice(0, 8);
    view = h('div', { class: 'view' }, h('h1', { text: t('app') }),
      S.songs.length ? null : emptyBox(t('empty_lib')),
      recent.length ? section(t('recent'), h('div', { class: 'cards' }, recent.map((s, i) => h('button', { class: 'card', onclick: () => playList(recent, i) }, cover(s, true), h('span', { class: 'sname', text: s.title }), h('span', { class: 'sartist', text: s.artist }))))) : null,
      favs.length ? section(t('favs'), h('div', { class: 'list' }, favs.map((s, i) => songRow(s, favs, i)))) : null,
      S.songs.length ? h('p', { class: 'hint', text: t('keys') }) : null);
  } else if (r.name === 'library') {
    const list = searchSongs(S.songs, S.q).sort((a, b) => (b.added || 0) - (a.added || 0));
    const search = h('input', { class: 'input', type: 'search', value: S.q, placeholder: t('search'), 'aria-label': t('search'), oninput: (e) => { S.q = e.target.value; S.more = 300; const pos = e.target.selectionStart; renderMain(); const n = $('#main input[type=search]'); n.focus(); n.setSelectionRange(pos, pos); } });
    view = h('div', { class: 'view' }, h('div', { class: 'bar' }, h('h1', { text: t('library') }), h('button', { class: 'btn primary', text: '+ ' + t('add'), onclick: addDialog })), search,
      S.songs.length ? (list.length ? h('div', { class: 'list' }, list.slice(0, S.more).map((s, i) => songRow(s, list, i)), list.length > S.more ? h('button', { class: 'btn', text: '… ' + (list.length - S.more), onclick: () => { S.more += 300; renderMain(); } }) : null) : h('p', { class: 'hint', text: t('empty_q') })) : emptyBox(t('empty_lib')));
  } else if (r.name === 'studio') {
    if (r.arg) { const host = h('div', { class: 'studiohost' }); view = h('div', { class: 'view wide' }, host); mountStudio(host, r.arg); } else view = studioHub();
  } else if (r.name === 'playlists') {
    view = h('div', { class: 'view' }, h('div', { class: 'bar' }, h('h1', { text: t('playlists') }), h('button', { class: 'btn primary', text: '+ ' + t('new_pl'), onclick: () => newPlaylist() })),
      S.playlists.length ? h('div', { class: 'list' }, S.playlists.sort((a, b) => b.createdAt - a.createdAt).map((p) => h('button', { class: 'row plrow', onclick: () => go('playlist', p.id) }, h('span', { class: 'sname', text: p.name }), h('span', { class: 'sartist', text: t('songs_n', songsOf(p).length) })))) : h('p', { class: 'hint', text: t('empty_pl') }));
  } else if (r.name === 'playlist') {
    const p = S.playlists.find((x) => x.id === r.arg); if (!p) return go('playlists');
    const list = songsOf(p);
    view = h('div', { class: 'view' }, h('div', { class: 'bar' }, h('button', { class: 'btn', text: '‹ ' + t('playlists'), onclick: () => go('playlists') }), h('h1', { text: p.name })),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', text: '▶ ' + t('play_all'), onclick: () => playList(list, 0) }),
        h('button', { class: 'btn', text: t('rename'), onclick: () => { const inp = h('input', { class: 'input', value: p.name, 'aria-label': t('pl_name') }); dialog(t('rename'), inp, [{ text: t('cancel') }, { text: t('save'), primary: true, fn: async () => { if (inp.value.trim()) { p.name = inp.value.trim(); await db.put('playlists', p); render(); } } }]); } }),
        h('button', { class: 'btn danger', text: t('del'), onclick: async () => { await db.del('playlists', p.id); S.playlists = S.playlists.filter((x) => x.id !== p.id); go('playlists'); } })),
      h('div', { class: 'list' }, list.map((s, i) => h('div', { class: 'row song' }, h('button', { class: 'songmain', onclick: () => playList(list, i) }, cover(s), h('span', { class: 'st' }, h('span', { class: 'sname', text: s.title }), h('span', { class: 'sartist', text: s.artist }))), h('button', { class: 'ib', text: '⋯', 'aria-label': '⋯ ' + s.title, onclick: () => songMenu(s, p.id) })))),
      list.length ? null : h('p', { class: 'hint', text: t('empty_q') }));
  } else if (r.name === 'now') {
    view = h('div', { class: 'view nowview' }, h('h1', { text: t('now') }), h('div', { id: 'slot', class: 'slot' }), nowControls(true));
  } else if (r.name === 'settings') view = settingsView();
  else view = aboutView();
  setChildren(m, view);
}

function nowControls(withQueue) {
  const s = player.song;
  const box = h('div', { class: 'nowbox', id: withQueue ? 'nowbox-main' : 'nowbox-panel' });
  if (!s) { box.append(h('p', { class: 'hint', text: t('nothing') })); return box; }
  const seek = h('input', { type: 'range', class: 'seek', min: '0', max: String(Math.max(1, Math.floor(player.dur))), value: String(Math.floor(player.pos)), 'aria-label': 'seek', oninput: (e) => player.seek(Number(e.target.value)) });
  const vol = h('input', { type: 'range', class: 'vol', min: '0', max: '100', value: String(Math.round(player.volume * 100)), 'aria-label': 'volume', oninput: (e) => { player.setVolume(Number(e.target.value) / 100); prefs.set('volume', player.volume); } });
  box.append(h('div', { class: 'nowtitle' }, h('b', { class: 'sname', text: player.loading ? t('yt_load') : s.title }), h('span', { class: 'sartist', text: s.artist })),
    h('div', { class: 'row time' }, h('span', { class: 'tpos', text: fmtTime(player.pos) }), seek, h('span', { class: 'tdur', text: fmtTime(player.dur) })),
    controls(), h('div', { class: 'row' }, h('span', { 'aria-hidden': 'true', text: '🔈' }), vol));
  if (withQueue) box.append(h('h2', { text: t('queue') }), h('div', { class: 'list queue' }, player.queue.slice(0, 200).map((q, i) => h('button', { class: 'row qrow' + (i === player.index ? ' cur' : ''), onclick: () => playList(player.queue, i) }, h('span', { class: 'sname', text: q.title })))));
  return box;
}
function controls() {
  return h('div', { class: 'ctl' },
    h('button', { class: 'ib' + (player.shuffle ? ' on' : ''), 'aria-pressed': String(player.shuffle), 'aria-label': t('shuffle'), text: '⇄', onclick: () => { player.shuffle = !player.shuffle; prefs.set('shuffle', player.shuffle); render(); } }),
    h('button', { class: 'ib', 'aria-label': t('prev'), text: '⏮', onclick: () => player.prev() }),
    h('button', { class: 'ib big', 'aria-label': player.playing ? t('pause') : t('play'), text: player.playing ? '⏸' : '▶', onclick: () => player.toggle() }),
    h('button', { class: 'ib', 'aria-label': t('next'), text: '⏭', onclick: () => player.next() }),
    h('button', { class: 'ib' + (player.repeat !== 'off' ? ' on' : ''), 'aria-label': t('repeat') + ' ' + player.repeat, text: player.repeat === 'one' ? '🔂' : '🔁', onclick: () => { player.repeat = { off: 'all', all: 'one', one: 'off' }[player.repeat]; prefs.set('repeat', player.repeat); render(); } }));
}
// the small live bits (time, play state) update without rebuilding the whole screen
function renderNowBits() {
  for (const id of ['nowbox-main', 'nowbox-panel']) {
    const box = document.getElementById(id); if (!box) continue;
    const seek = box.querySelector('.seek'); if (seek && document.activeElement !== seek) { seek.max = String(Math.max(1, Math.floor(player.dur))); seek.value = String(Math.floor(player.pos)); }
    const tp = box.querySelector('.tpos'); if (tp) tp.textContent = fmtTime(player.pos); const td = box.querySelector('.tdur'); if (td) td.textContent = fmtTime(player.dur);
    const big = box.querySelector('.big'); if (big) { big.textContent = player.playing ? '⏸' : '▶'; big.setAttribute('aria-label', player.playing ? t('pause') : t('play')); }
  }
}
function renderMini() {
  const mini = $('#mini'); const s = player.song;
  mini.classList.toggle('hidden', !s);
  if (!s) { setChildren(mini); return; }
  setChildren(mini, h('button', { class: 'minimain', onclick: () => go('now'), 'aria-label': t('now') }, cover(s), h('span', { class: 'st' }, h('span', { class: 'sname', text: player.loading ? t('yt_load') : s.title }), h('span', { class: 'sartist', text: s.artist }))),
    h('button', { class: 'ib', 'aria-label': t('prev'), text: '⏮', onclick: () => player.prev() }),
    h('button', { class: 'ib big', 'aria-label': player.playing ? t('pause') : t('play'), text: player.playing ? '⏸' : '▶', onclick: () => player.toggle() }),
    h('button', { class: 'ib', 'aria-label': t('next'), text: '⏭', onclick: () => player.next() }),
    h('div', { class: 'minibar', 'aria-hidden': 'true' }, h('i', { class: 'fill', 'data-p': String(player.dur ? Math.round(player.pos / player.dur * 100) : 0) })));
  const f = mini.querySelector('.fill'); if (f) f.style.width = (player.dur ? Math.min(100, player.pos / player.dur * 100) : 0) + '%';
}
function renderPanel() { const p = $('#panel-body'); setChildren(p, h('h2', { text: t('now') }), h('div', { id: 'pslot', class: 'slot' }), nowControls(false)); }

// the one YouTube iframe never moves in the DOM (moving it would reload it); it is laid over whichever slot is visible, or parked off screen
function placeVideo() {
  const box = $('#ytbox'); const slot = [$('#slot'), $('#pslot')].find((e) => e && e.offsetParent !== null && e.getBoundingClientRect().width > 0);
  if (slot && player.kind === 'yt') { const r = slot.getBoundingClientRect(); Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); box.classList.add('shown'); }
  else { box.classList.remove('shown'); Object.assign(box.style, { left: '-10000px', top: '0px', width: '320px', height: '180px' }); }
}
addEventListener('resize', placeVideo); $('#main').addEventListener('scroll', placeVideo, { passive: true });

// ---------- adding
function addDialog() {
  const link = h('input', { class: 'input', placeholder: 'https://youtu.be/…', 'aria-label': t('add_link'), dir: 'ltr' });
  const files = h('input', { type: 'file', accept: 'audio/*', multiple: true, class: 'hidden', onchange: (e) => addFiles([...e.target.files]) });
  const backup = h('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', class: 'hidden', onchange: (e) => importBackup(e.target.files[0]) });
  const body = h('div', { class: 'col' }, h('label', { text: t('add_link') }), link,
    h('button', { class: 'btn primary', text: t('add_link_btn'), onclick: async (e) => { const ok = await addLink(link.value); if (ok) e.target.closest('dialog').close(); } }),
    h('button', { class: 'btn', text: '🎵 ' + t('add_files'), onclick: () => files.click() }), h('p', { class: 'hint', text: t('add_drop') }),
    h('button', { class: 'btn', text: '📂 ' + t('add_backup'), onclick: () => backup.click() }), files, backup);
  dialog(t('add_title'), body, [{ text: t('cancel') }]);
}
async function addLink(text) {
  const id = parseYouTubeId(text); if (!id) { toast(t('bad_link')); return false; }
  if (!byId('yt:' + id)) { const s = { id: 'yt:' + id, videoId: id, title: 'YouTube ' + id, artist: '', dur: 0, added: Date.now(), plays: 0, fav: false, lastPlayed: 0 }; S.songs.push(s); await saveSong(s); }
  toast(t('added')); render(); go('library'); return true;
}
async function saveLocalBlob(title, blob, dur) {
  const id = 'local:' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-e');
  const s = { id, videoId: id, local: true, title, artist: '', dur: Math.round(dur || 0), added: Date.now(), plays: 0, fav: false, lastPlayed: 0 };
  await db.put('blobs', blob, id); await saveSong(s); S.songs.push(s); render();
}
async function mountStudio(host, arg) {
  if (arg === 'mix') { const locals = S.songs.filter((x) => x.local); openMixer({ t, host, songs: locals.map((x) => ({ id: x.id, title: x.title })), toast, onPlayStart: () => { if (player.playing) player.toggle(); },
    loadSong: async (id) => decodeBlob(await db.get('blobs', id)), decodeFile: decodeBlob, onSave: saveLocalBlob, onClose: () => go('studio') }); return; }
  host.append(h('p', { class: 'hint', text: t('edit_loading') }));
  let blob = null, title = '';
  if (arg === 'file') { blob = S.studioFile; title = blob ? blob.name.replace(/\.[^.]+$/, '') : ''; }
  else { const s = S.songs.find((x) => x.id === arg); if (s && s.local) { blob = await db.get('blobs', arg); title = s.title; } }
  if (!blob) { go('studio'); return; }
  let sound; try { sound = await decodeBlob(blob); } catch { toast(t('edit_fail')); go('studio'); return; }
  if (S.route.name !== 'studio' || S.route.arg !== arg) return; // the person went elsewhere while it loaded
  const locals = S.songs.filter((x) => x.local);
  openEditor({ t, host, title, sound, songs: locals.map((x) => ({ id: x.id, title: x.title })), toast, onPlayStart: () => { if (player.playing) player.toggle(); },
    loadSong: async (id) => decodeBlob(await db.get('blobs', id)), onSave: saveLocalBlob, onClose: () => go('studio') });
}
function studioFilePicker() {
  const inp = h('input', { type: 'file', accept: 'audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.mp4,.webm,.mkv,.mov', class: 'hidden', onchange: (e) => { const f = e.target.files[0]; inp.remove(); if (f) { S.studioFile = f; go('studio', 'file'); } } });
  document.body.append(inp); inp.click();
}
function studioHub() {
  const locals = S.songs.filter((x) => x.local).sort((a, b) => (b.added || 0) - (a.added || 0));
  return h('div', { class: 'view' }, h('h1', { text: '🎚 ' + t('studio') }), h('p', { class: 'hint', text: t('studio_sub') }),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', text: t('edit_file'), onclick: studioFilePicker }), h('button', { class: 'btn', text: t('mix_open'), onclick: () => go('studio', 'mix') })),
    h('section', { class: 'sec' }, h('h2', { text: t('studio_songs') }),
      locals.length ? h('div', { class: 'list' }, locals.map((s) => h('div', { class: 'row song' }, h('div', { class: 'songmain' }, cover(s), h('span', { class: 'st' }, h('span', { class: 'sname', text: s.title }), h('span', { class: 'sartist', text: s.dur ? fmtTime(s.dur) : t('local') }))), h('button', { class: 'btn', text: t('edit_btn'), 'aria-label': t('edit_btn') + ': ' + s.title, onclick: () => go('studio', s.id) }))))
        : h('p', { class: 'hint', text: t('studio_none') })),
    h('p', { class: 'hint', text: t('edit_local') }));
}
async function addFiles(files) {
  let n = 0;
  for (const f of files) {
    if (!(f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|opus|flac|weba)$/i.test(f.name))) continue;
    const id = 'local:' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + n);
    const s = { id, videoId: id, local: true, title: f.name.replace(/\.[^.]+$/, ''), artist: '', dur: 0, added: Date.now(), plays: 0, fav: false, lastPlayed: 0 };
    await db.put('blobs', f, id); await saveSong(s); S.songs.push(s); n++;
  }
  if (n) { toast(t('added') + ' ' + n); go('library'); document.querySelectorAll('dialog').forEach((d) => d.close()); }
}
async function importBackup(file) {
  if (!file) return;
  const data = parseBackup(await file.text());
  if (!data) { toast(t('bad_backup')); return; }
  const have = new Set(S.songs.map((s) => s.id)); const fresh = data.songs.filter((s) => !have.has(s.id));
  S.songs.push(...fresh); await db.putMany('songs', fresh);
  const havePl = new Set(S.playlists.map((p) => p.id)); const newPl = data.playlists.filter((p) => !havePl.has(p.id));
  S.playlists.push(...newPl); await db.putMany('playlists', newPl);
  toast(t('imported', fresh.length, newPl.length)); go('library');
  document.querySelectorAll('dialog').forEach((d) => d.close());
}
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles([...e.dataTransfer.files]); });

// ---------- settings and about
function settingsView() {
  const seg = (items, cur, fn) => h('div', { class: 'seg', role: 'group' }, items.map(([k, label]) => h('button', { class: 'btn' + (cur === k ? ' primary' : ''), 'aria-pressed': String(cur === k), text: label, onclick: () => fn(k) })));
  return h('div', { class: 'view' }, h('h1', { text: t('settings') }),
    section(t('lang'), seg([['he', 'עברית'], ['en', 'English']], S.lang, (k) => { S.lang = k; prefs.set('lang', k); render(); })),
    section(t('theme'), seg([['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]], S.theme, (k) => { S.theme = k; prefs.set('theme', k); render(); })),
    section(t('export'), h('p', { class: 'hint', text: t('export_hint') }), h('button', { class: 'btn', text: '💾 ' + t('export'), onclick: () => { const url = URL.createObjectURL(new Blob([exportJson(S.songs, S.playlists)], { type: 'application/json' })); const a = h('a', { href: url, download: 'soundlikeit-web-backup.json' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); } })),
    S.installEvent ? section(t('install'), h('button', { class: 'btn primary', text: t('install'), onclick: async () => { S.installEvent.prompt(); S.installEvent = null; render(); } })) : null,
    section(t('clear'), h('button', { class: 'btn danger', text: t('clear'), onclick: () => dialog(t('clear'), h('p', { text: t('clear_ask') }), [{ text: t('cancel') }, { text: t('del'), primary: true, fn: async () => { player.stopEngines(); player.queue = []; player.index = -1; await db.clear(); S.songs = []; S.playlists = []; toast(t('cleared')); render(); } }]) })),
    h('p', { class: 'hint', text: t('keys') }),
    h('button', { class: 'btn', text: t('about'), onclick: () => go('about') }));
}
function aboutView() {
  return h('div', { class: 'view' }, h('div', { class: 'bar' }, h('button', { class: 'btn', text: '‹ ' + t('settings'), onclick: () => go('settings') }), h('h1', { text: t('about') })),
    h('p', { text: t('about_body') }), h('p', { class: 'hint', text: t('about_limits') }), h('p', { class: 'hint', text: t('rights') }),
    h('div', { class: 'row wrap' }, h('a', { class: 'btn', href: '../', text: t('store') }), h('a', { class: 'btn', href: '../#/app/os-music', text: t('back_app') })));
}

// ---------- keyboard, install, start
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea, dialog')) return;
  if (e.code === 'Space') { e.preventDefault(); player.toggle(); }
  else if (e.key === 'ArrowRight') player[S.lang === 'he' ? 'prev' : 'next'](); else if (e.key === 'ArrowLeft') player[S.lang === 'he' ? 'next' : 'prev']();
  else if (e.key.toLowerCase() === 'f' && player.song) toggleFav(player.song);
});
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvent = e; if (S.route.name === 'settings') render(); });
addEventListener('appinstalled', () => { S.installEvent = null; });

(async function start() {
  try { S.songs = await db.all('songs'); S.playlists = await db.all('playlists'); } catch { toast('Storage is not available in this browser.'); }
  player.volume = prefs.get('volume', 1); player.shuffle = prefs.get('shuffle', false); player.repeat = prefs.get('repeat', 'off');
  applyRoute();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
