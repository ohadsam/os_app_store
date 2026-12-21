// The multi-track mix screen of the web Studio: lanes (one per track) with draggable clips, a panel for the chosen clip, preview, save and download.
// The model is mix.js (pure); this file only draws it and wires the buttons.
import { h, setChildren } from './dom.js';
import * as D from './dsp.js';
import * as M from './mix.js';
import { fmtTime } from './parse.js';

const MIN_VIEW = 30; // seconds shown at least

/** opts: { t, host, songs: [{id,title}], loadSong(id) -> sound, decodeFile(file) -> sound, onSave(title, wavBlob, seconds), onPlayStart(), toast(msg), onClose() } */
export function openMixer(opts) {
  const { t } = opts;
  let sel = 0 /* the chosen clip id */, mix = M.newMix(), selected = 0, past = [], future = [], busy = false, dirty = false, ctx = null, src = null;
  const root = h('div', { class: 'mixer', role: 'region', 'aria-label': t('mx_title') });
  const lanes = h('div', { class: 'mxlanes' }), panel = h('div', { class: 'mxpanel' }), status = h('span', { class: 'edstatus', role: 'status' });

  const commit = (next, keepRedo) => { if (next === mix) return; past.push(mix); if (past.length > 30) past.shift(); if (!keepRedo) future = []; mix = next; dirty = true; draw(); };
  const undo = () => { if (past.length) { future.push(mix); mix = past.pop(); draw(); } };
  const redo = () => { if (future.length) { past.push(mix); mix = future.pop(); draw(); } };
  const btn = (text, label, fn, cls = '') => h('button', { class: 'btn ' + cls, text, 'aria-label': label, title: label, onclick: fn });
  const view = () => Math.max(MIN_VIEW, Math.ceil(M.length(mix) + 5));
  const stop = () => { if (src) { try { src.stop(); } catch { /* already stopped */ } src = null; } playB.textContent = '▶'; playB.setAttribute('aria-label', t('play')); };

  async function addSound(load, name) {
    if (busy) return; busy = true; status.textContent = t('ed_working');
    try {
      const snd = await load(); const next = M.addClip(mix, selected, M.newClip(snd, name, 0));
      if (next === mix) opts.toast(t('mx_full')); else { sel = next.tracks[selected].clips.at(-1).id; commit(next); }
    } catch { opts.toast(t('edit_fail')); } finally { busy = false; status.textContent = ''; }
  }

  // ---- the lanes
  function laneClip(c, ti) {
    const total = view(); const el = h('button', { class: 'mxclip' + (c.id === sel ? ' on' : ''), 'aria-label': c.name + ' ' + fmtTime(c.at), title: c.name, text: c.name });
    el.style.left = (c.at / total * 100) + '%'; el.style.width = Math.max(1.5, M.clipLen(c) / total * 100) + '%';
    let drag = null;
    el.addEventListener('pointerdown', (e) => { sel = c.id; selected = ti; drag = { x: e.clientX, at: c.at, base: mix, moved: false }; el.setPointerCapture(e.pointerId); drawPanel(); lanes.querySelectorAll('.mxclip').forEach((x) => x.classList.toggle('on', x === el)); });
    el.addEventListener('pointermove', (e) => { if (!drag) return; const w = el.parentElement.clientWidth || 1; const dx = (e.clientX - drag.x) / w * total; if (Math.abs(dx) > 0.05) drag.moved = true;
      el.style.left = (Math.max(0, drag.at + dx) / total * 100) + '%'; drag.to = Math.max(0, drag.at + dx); });
    const end = () => { if (drag && drag.moved && drag.to !== undefined) { const to = Math.round(drag.to * 10) / 10; drag = null; commit(M.updateClip(mix, c.id, { at: to })); } else drag = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { drag = null; draw(); });
    el.addEventListener('keydown', (e) => { const step = e.shiftKey ? 1 : 0.1; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const dir = (e.key === 'ArrowRight' ? 1 : -1) * (document.dir === 'rtl' ? -1 : 1); commit(M.updateClip(mix, c.id, { at: Math.max(0, c.at + dir * step) })); lanes.querySelector('.mxclip.on')?.focus(); } });
    return el;
  }
  function drawLanes() {
    setChildren(lanes, mix.tracks.map((tr, ti) => {
      const lane = h('div', { class: 'mxlane' + (ti === selected ? ' on' : ''), onclick: (e) => { if (e.target === lane) { selected = ti; sel = 0; draw(); } } }, tr.clips.map((c) => laneClip(c, ti)));
      const head = h('div', { class: 'mxhead' },
        h('b', { text: t('mx_track', ti + 1), onclick: () => { selected = ti; draw(); } }),
        btn('M', t('mx_mute'), () => commit(M.setTrack(mix, ti, { mute: !tr.mute })), tr.mute ? 'primary' : ''), btn('S', t('mx_solo'), () => commit(M.setTrack(mix, ti, { solo: !tr.solo })), tr.solo ? 'primary' : ''),
        num(t('mx_gain'), tr.gain, -24, 12, 1, (v) => commit(M.setTrack(mix, ti, { gain: v }))),
        mix.tracks.length > 1 ? btn('🗑', t('mx_remove_track'), () => { if (!M.count({ tracks: [tr] }) || confirm(t('mx_remove_track_q'))) { selected = Math.min(selected, mix.tracks.length - 2); commit(M.removeTrack(mix, ti)); } }) : null);
      return h('div', { class: 'mxrow' }, head, lane);
    }));
  }
  const num = (label, v, min, max, step, on) => h('label', { class: 'mxnum' }, h('span', { text: label }),
    h('input', { class: 'input num', type: 'number', min, max, step, value: String(Math.round(v * 100) / 100), 'aria-label': label, onchange: (e) => { const x = Number(e.target.value); if (Number.isFinite(x)) on(x); else draw(); } }));

  // ---- the chosen clip
  function drawPanel() {
    const f = sel ? M.find(mix, sel) : null;
    if (!f) { setChildren(panel, h('p', { class: 'hint', text: M.count(mix) ? t('mx_pick_clip') : t('mx_empty') })); return; }
    const c = f.clip, up = (p) => commit(M.updateClip(mix, c.id, p));
    const at = h('input', { class: 'input num', type: 'number', min: 0, step: 0.1, value: String(Math.round((c.at + M.clipLen(c) / 2) * 10) / 10), 'aria-label': t('mx_split_at') });
    setChildren(panel, h('h3', { text: c.name }),
      h('div', { class: 'mxfields' }, num(t('mx_start'), c.at, 0, 3600, 0.1, (v) => up({ at: v })), num(t('mx_from'), c.from, 0, D.seconds(c.snd), 0.1, (v) => up({ from: v })), num(t('mx_to'), c.to, 0, D.seconds(c.snd), 0.1, (v) => up({ to: v })),
        num(t('mx_clip_gain'), c.gain, -24, 12, 1, (v) => up({ gain: v })), num(t('mx_fadein'), c.fadeIn, 0, 60, 0.1, (v) => up({ fadeIn: v })), num(t('mx_fadeout'), c.fadeOut, 0, 60, 0.1, (v) => up({ fadeOut: v }))),
      h('div', { class: 'row wrap' }, h('label', { class: 'mxnum' }, h('span', { text: t('mx_split_at') }), at), btn('✂ ' + t('mx_split'), t('mx_split'), () => { const n = M.splitClip(mix, c.id, Number(at.value)); if (n === mix) opts.toast(t('mx_split_bad')); else commit(n); }),
        h('label', { class: 'mxnum' }, h('span', { text: t('mx_move') }), h('select', { class: 'input', 'aria-label': t('mx_move'), onchange: (e) => { selected = Number(e.target.value); commit(M.moveToTrack(mix, c.id, selected)); } }, mix.tracks.map((_, i) => h('option', { value: String(i), text: t('mx_track', i + 1), selected: i === f.track })))),
        btn('🗑 ' + t('mx_remove'), t('mx_remove'), () => { sel = 0; commit(M.removeClip(mix, c.id)); })));
  }

  // ---- preview, save, export
  const playB = btn('▶', t('play'), () => { if (src) { stop(); return; } preview(); }, 'primary');
  async function preview() {
    if (busy) return; const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    if (!M.count(mix)) { opts.toast(t('mx_empty')); return; }
    busy = true; status.textContent = t('mx_rendering'); await new Promise((r) => setTimeout(r, 30));
    try {
      const out = M.render(mix); opts.onPlayStart?.(); ctx = ctx || new Ctx(); if (ctx.state === 'suspended') ctx.resume();
      const buf = ctx.createBuffer(2, D.frames(out), out.rate); out.ch.forEach((c, i) => buf.copyToChannel(c, i));
      src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.onended = () => { if (src) stop(); }; src.start();
      playB.textContent = '⏸'; playB.setAttribute('aria-label', t('pause'));
    } catch { opts.toast(t('ed_failed')); } finally { busy = false; status.textContent = ''; }
  }
  async function wav() { status.textContent = t('mx_rendering'); await new Promise((r) => setTimeout(r, 30)); try { const out = M.render(mix); return { out, blob: new Blob([D.toWav(out)], { type: 'audio/wav' }) }; } finally { status.textContent = ''; } }
  const title = () => t('mx_mix_name');
  const save = btn('💾 ' + t('ed_save'), t('ed_save'), async () => { if (busy || !M.count(mix)) { if (!busy) opts.toast(t('mx_empty')); return; } busy = true; try { const { out, blob } = await wav(); opts.onSave(title(), blob, D.seconds(out)); dirty = false; opts.toast(t('ed_saved')); } finally { busy = false; } }, 'primary');
  const dl = btn('⬇ ' + t('ed_download'), t('ed_download'), async () => { if (busy || !M.count(mix)) return; busy = true; try { const { blob } = await wav(); const url = URL.createObjectURL(blob); const a = h('a', { href: url, download: title() + '.wav' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); } finally { busy = false; } });
  const close = () => { if (dirty && !confirm(t('ed_discard'))) return; stop(); if (ctx) { ctx.close(); ctx = null; } root.remove(); opts.onClose?.(); };

  // ---- adding sounds
  const songSel = h('select', { class: 'input', 'aria-label': t('ed_song') }, h('option', { value: '', text: t('ed_pick_song') }), ...opts.songs.map((s) => h('option', { value: s.id, text: s.title })));
  const addSong = btn('＋ ' + t('mx_add_song'), t('mx_add_song'), () => { const id = songSel.value; if (!id) { opts.toast(t('ed_pick_song')); return; } const s = opts.songs.find((x) => x.id === id); addSound(() => opts.loadSong(id), s ? s.title : ''); });
  const addFile = btn('＋ ' + t('mx_add_file'), t('mx_add_file'), () => { const inp = h('input', { type: 'file', accept: 'audio/*,video/*', class: 'hidden', onchange: (e) => { const f = e.target.files[0]; inp.remove(); if (f) addSound(() => opts.decodeFile(f), f.name.replace(/\.[^.]+$/, '')); } }); document.body.append(inp); inp.click(); });

  function draw() { drawLanes(); drawPanel(); }
  setChildren(root,
    h('div', { class: 'edtop' }, btn('‹', t('studio'), close), h('h2', { text: t('mx_title') }), btn('↶', t('ed_undo'), undo), btn('↷', t('ed_redo'), redo), save, dl),
    h('p', { class: 'hint', text: t('mx_sub') }),
    h('div', { class: 'edbar' }, playB, btn('＋ ' + t('mx_add_track'), t('mx_add_track'), () => { const n = M.addTrack(mix); if (n === mix) opts.toast(t('mx_full')); else { selected = n.tracks.length - 1; commit(n); } }), songSel, addSong, addFile, status),
    lanes, panel, h('p', { class: 'hint', text: t('mx_hint') }));
  opts.host.append(root); draw();
  return root;
}
