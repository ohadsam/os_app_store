// The song editor of the web version: waveform with selection, cut/crop/reverse/fades/volume/speed/tempo/pitch/echo/reverb/EQ/compressor/silence tools,
// mixing in another song, undo/redo, preview, save to the library or download as WAV. All audio math is in dsp.js (pure, unit-tested); this file is the screen.
import { h, setChildren } from './dom.js';
import * as D from './dsp.js';
import { fmtTime } from './parse.js';

const MAX_UNDO = 15, MAX_SECONDS = 20 * 60;

/** Decodes any audio (or the sound track of a video) the browser can play into a sound { rate, ch }. */
export async function decodeBlob(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) throw new Error('no audio');
  const ctx = new Ctx({ sampleRate: 44100 });
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (buf.duration > MAX_SECONDS) throw new Error('too long');
    return D.make(buf.sampleRate, Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, i) => buf.getChannelData(i).slice()));
  } finally { ctx.close(); }
}

// Tools. fields: n = number (min, max, step, value), song = pick another local song. sel: 'need' = needs a selection, 'any' = selection or the whole song.
const TOOLS = [
  { g: 'basic', id: 'cut', sel: 'need', run: (a, s, e) => D.cut(a, s, e) },
  { g: 'basic', id: 'crop', sel: 'need', run: (a, s, e) => D.crop(a, s, e) },
  { g: 'basic', id: 'mute', sel: 'need', run: (a, s, e) => D.silence(a, s, e) },
  { g: 'basic', id: 'insilence', sel: 'cursor', f: [{ k: 'sec', min: 0.1, max: 30, step: 0.1, v: 1 }], run: (a, s, e, v) => D.insertSilence(a, s, v.sec) },
  { g: 'basic', id: 'reverse', sel: 'any', run: (a, s, e) => D.reverse(a, s, e) },
  { g: 'basic', id: 'dup', sel: 'need', run: (a, s, e) => D.insert(a, e, D.slice(a, s, e)) },
  { g: 'volume', id: 'gain', sel: 'any', f: [{ k: 'db', min: -24, max: 24, step: 1, v: 6 }], run: (a, s, e, v) => D.gain(a, s, e, v.db) },
  { g: 'volume', id: 'fadein', sel: 'any', run: (a, s, e) => D.fade(a, s, e, 'in') },
  { g: 'volume', id: 'fadeout', sel: 'any', run: (a, s, e) => D.fade(a, s, e, 'out') },
  { g: 'volume', id: 'normalize', sel: 'any', run: (a, s, e) => D.normalize(a, s, e) },
  { g: 'speed', id: 'speed', sel: 'any', f: [{ k: 'r', min: 0.5, max: 2, step: 0.05, v: 1.25 }], run: (a, s, e, v) => D.speed(a, s, e, v.r) },
  { g: 'speed', id: 'tempo', sel: 'any', f: [{ k: 'r', min: 0.5, max: 2, step: 0.05, v: 1.25 }], run: (a, s, e, v) => D.tempo(a, s, e, v.r) },
  { g: 'speed', id: 'pitch', sel: 'any', f: [{ k: 'st', min: -12, max: 12, step: 1, v: 2 }], run: (a, s, e, v) => D.pitch(a, s, e, v.st) },
  { g: 'fx', id: 'echo', sel: 'any', f: [{ k: 'delay', min: 0.05, max: 1, step: 0.05, v: 0.35 }, { k: 'fb', min: 0, max: 0.9, step: 0.05, v: 0.45 }, { k: 'mix', min: 0, max: 1, step: 0.05, v: 0.5 }], run: (a, s, e, v) => D.echo(a, s, e, v.delay, v.fb, v.mix) },
  { g: 'fx', id: 'reverb', sel: 'any', f: [{ k: 'size', min: 0, max: 1, step: 0.05, v: 0.5 }, { k: 'mix', min: 0, max: 1, step: 0.05, v: 0.3 }], run: (a, s, e, v) => D.reverb(a, s, e, v.size, v.mix) },
  { g: 'fx', id: 'eq', sel: 'any', f: [{ k: 'bass', min: -12, max: 12, step: 1, v: 4 }, { k: 'treble', min: -12, max: 12, step: 1, v: 0 }], run: (a, s, e, v) => D.eq(a, s, e, v.bass, v.treble) },
  { g: 'fx', id: 'compress', sel: 'any', f: [{ k: 'th', min: -40, max: -5, step: 1, v: -20 }, { k: 'ratio', min: 1.5, max: 10, step: 0.5, v: 3 }, { k: 'makeup', min: 0, max: 18, step: 1, v: 6 }], run: (a, s, e, v) => D.compress(a, s, e, v.th, v.ratio, v.makeup) },
  { g: 'clean', id: 'rmsil', sel: 'all', f: [{ k: 'db', min: -70, max: -20, step: 1, v: -45 }, { k: 'min', min: 0.1, max: 3, step: 0.1, v: 0.4 }], run: (a, s, e, v) => D.removeSilences(a, v.db, v.min) },
  { g: 'clean', id: 'trimsil', sel: 'all', run: (a) => D.trimSilence(a) },
  { g: 'clean', id: 'mono', sel: 'all', run: (a) => D.toMono(a) },
  { g: 'clean', id: 'swap', sel: 'all', run: (a) => D.swapChannels(a) },
  { g: 'remix', id: 'mixin', sel: 'cursor', song: true, f: [{ k: 'db', min: -24, max: 6, step: 1, v: -6 }], run: (a, s, e, v, other) => D.mixIn(a, other, s, v.db) },
  { g: 'remix', id: 'insong', sel: 'cursor', song: true, run: (a, s, e, v, other) => D.insert(a, s, other) },
  { g: 'remix', id: 'append', sel: 'all', song: true, run: (a, s, e, v, other) => D.insert(a, D.frames(a), other) },
];
const GROUPS = ['basic', 'volume', 'speed', 'fx', 'clean', 'remix'];

/**
 * Opens the editor over the page. opts: { t, title, sound, songs: [{id,title}] (other local songs for mixing), loadSong(id) -> sound,
 * onSave(title, wavBlob, seconds), onPlayStart() (so the main player can pause), toast(msg) }.
 */
export function openEditor(opts) {
  const { t } = opts;
  let snd = opts.sound, sel = { s: 0, e: 0 }, view = { start: 0, span: D.frames(snd) }, past = [], future = [], dirty = false, busy = false;
  let ctx = null, src = null, playFrom = 0, playT0 = 0, playEnd = 0, raf = 0;

  const inline = !!opts.host; // inline: drawn into the Studio page; otherwise a full-screen dialog
  const dlg = inline ? h('div', { class: 'editor inline', role: 'region', 'aria-label': t('ed_title') }) : h('dialog', { class: 'dlg editor', 'aria-label': t('ed_title') });
  const isOpen = () => (inline ? dlg.isConnected : dlg.open);
  const canvas = h('canvas', { class: 'wave', role: 'img', 'aria-label': t('ed_wave'), tabindex: '0' });
  const status = h('p', { class: 'edstatus', 'aria-live': 'polite' });
  const scroll = h('input', { type: 'range', min: 0, max: 1000, value: 0, class: 'edscroll', 'aria-label': t('ed_scroll'), oninput: () => { const room = Math.max(0, D.frames(snd) - view.span); view.start = Math.round(room * scroll.value / 1000); draw(); } });
  const btn = (text, label, fn, cls = '') => h('button', { class: 'btn ' + cls, text, 'aria-label': label || text, onclick: fn });
  const undoB = btn('↶', t('ed_undo'), () => undo()), redoB = btn('↷', t('ed_redo'), () => redo()), playB = btn('▶', t('play'), () => toggle());

  const f2x = (f) => (f - view.start) / view.span * canvas.clientWidth, x2f = (x) => Math.round(view.start + Math.max(0, Math.min(1, x / canvas.clientWidth)) * view.span);
  function colors() { const cs = getComputedStyle(dlg); return { wave: cs.getPropertyValue('--accent').trim() || '#6d4aff', sel: cs.getPropertyValue('--accent2').trim() || '#2f6bff', ink: cs.getPropertyValue('--ink').trim() || '#222', line: cs.getPropertyValue('--line').trim() || '#ccc' }; }
  function draw(playFrame) {
    const dpr = devicePixelRatio || 1, w = canvas.clientWidth, hgt = canvas.clientHeight; if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
    const g = canvas.getContext('2d'), c = colors(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
    const p = D.peaks(snd, Math.max(1, Math.floor(w)), view.start, view.start + view.span), mid = hgt / 2;
    if (sel.e > sel.s) { g.fillStyle = c.sel; g.globalAlpha = 0.25; g.fillRect(f2x(sel.s), 0, f2x(sel.e) - f2x(sel.s), hgt); g.globalAlpha = 1; }
    g.fillStyle = c.wave; for (let x = 0; x < p.length / 2; x++) { const lo = p[x * 2], hi = p[x * 2 + 1]; g.fillRect(x, mid - hi * mid, 1, Math.max(1, (hi - lo) * mid)); }
    g.strokeStyle = c.line; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
    g.strokeStyle = c.ink; g.lineWidth = 2; const cx = f2x(sel.s); g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, hgt); g.stroke();
    if (sel.e > sel.s) { const ex = f2x(sel.e); g.beginPath(); g.moveTo(ex, 0); g.lineTo(ex, hgt); g.stroke(); }
    if (playFrame != null) { g.strokeStyle = '#e53935'; g.beginPath(); g.moveTo(f2x(playFrame), 0); g.lineTo(f2x(playFrame), hgt); g.stroke(); }
    g.lineWidth = 1;
    const room = Math.max(0, D.frames(snd) - view.span); scroll.disabled = room <= 0; scroll.value = room ? Math.round(view.start / room * 1000) : 0;
    const r = D.seconds(snd);
    status.textContent = `${fmtTime(r)} · ${snd.ch.length === 1 ? t('ed_monolbl') : t('ed_stereolbl')} · ${Math.round(snd.rate / 100) / 10} kHz · ` + (sel.e > sel.s ? `${t('ed_sel')} ${fmtTime(sel.s / snd.rate)}–${fmtTime(sel.e / snd.rate)} (${(Math.round((sel.e - sel.s) / snd.rate * 10) / 10)} s)` : `${t('ed_cursor')} ${(Math.round(sel.s / snd.rate * 100) / 100)} s`);
    undoB.disabled = !past.length; redoB.disabled = !future.length;
  }
  function apply(next, keepSel) {
    if (next === snd) return;
    past.push(snd); if (past.length > MAX_UNDO) past.shift(); future = []; snd = next; dirty = true;
    const n = D.frames(snd); if (!keepSel) sel = { s: Math.min(sel.s, n), e: Math.min(sel.e, n) }; if (sel.e <= sel.s) sel.e = sel.s;
    view = { start: Math.min(view.start, Math.max(0, n - 1)), span: Math.max(1, Math.min(n, view.span)) }; if (view.span < n && view.start + view.span > n) view.start = Math.max(0, n - view.span);
    stop(); draw();
  }
  function undo() { if (!past.length) return; stop(); future.push(snd); snd = past.pop(); clampSel(); draw(); }
  function redo() { if (!future.length) return; stop(); past.push(snd); snd = future.pop(); clampSel(); draw(); }
  function clampSel() { const n = D.frames(snd); sel = { s: Math.min(sel.s, n), e: Math.min(sel.e, n) }; view = { start: 0, span: n }; }

  // ---- pointer: click puts the cursor, drag selects
  let anchor = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); const r = canvas.getBoundingClientRect(); anchor = x2f(e.clientX - r.left); sel = { s: anchor, e: anchor }; stop(); draw(); });
  canvas.addEventListener('pointermove', (e) => { if (anchor == null) return; const r = canvas.getBoundingClientRect(), f = x2f(e.clientX - r.left); sel = { s: Math.min(anchor, f), e: Math.max(anchor, f) }; draw(); });
  canvas.addEventListener('pointerup', () => { anchor = null; if (sel.e - sel.s < snd.rate * 0.02) sel.e = sel.s; draw(); });
  canvas.addEventListener('keydown', (e) => {
    const step = Math.round(view.span / 50) || 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const d = (e.key === 'ArrowLeft' ? -1 : 1) * (document.dir === 'rtl' || document.documentElement.dir === 'rtl' ? -1 : 1) * step; const n = D.frames(snd); const f = Math.max(0, Math.min(n, sel.s + d)); sel = e.shiftKey ? { s: Math.min(sel.s, f), e: Math.max(sel.e || sel.s, f) } : { s: f, e: f }; draw(); e.preventDefault(); }
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === ' ') { toggle(); e.preventDefault(); }
    else if (e.key === 'Delete' && sel.e > sel.s) { run(TOOLS[0]); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { (e.shiftKey ? redo : undo)(); e.preventDefault(); }
  });
  new ResizeObserver(() => draw()).observe(canvas);

  // ---- zoom
  function zoom(f) { const n = D.frames(snd), centre = sel.e > sel.s ? (sel.s + sel.e) / 2 : sel.s >= view.start && sel.s <= view.start + view.span ? sel.s : view.start + view.span / 2; const span = Math.max(Math.min(n, 400), Math.min(n, Math.round(view.span * f))); view = { span, start: Math.max(0, Math.min(n - span, Math.round(centre - span / 2))) }; draw(); }
  const fit = () => { view = { start: 0, span: D.frames(snd) }; draw(); };

  // ---- preview
  function stop() { if (src) { try { src.onended = null; src.stop(); } catch { /* already stopped */ } src = null; } cancelAnimationFrame(raf); playB.textContent = '▶'; playB.setAttribute('aria-label', t('play')); if (ctx && !isOpen()) { ctx.close(); ctx = null; } draw(); }
  function toggle() { if (src) { stop(); return; } play(); }
  function play() {
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    opts.onPlayStart?.(); ctx = ctx || new Ctx(); if (ctx.state === 'suspended') ctx.resume();
    const n = D.frames(snd); const from = sel.e > sel.s ? sel.s : Math.min(sel.s, n - 1), to = sel.e > sel.s ? sel.e : n; if (to <= from) return;
    const buf = ctx.createBuffer(snd.ch.length, n, snd.rate); snd.ch.forEach((c, i) => buf.copyToChannel(c, i));
    src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); playFrom = from; playEnd = to; playT0 = ctx.currentTime;
    src.onended = () => { if (src) stop(); }; src.start(0, from / snd.rate, (to - from) / snd.rate);
    playB.textContent = '⏸'; playB.setAttribute('aria-label', t('pause'));
    const tick = () => { if (!src) return; const f = playFrom + (ctx.currentTime - playT0) * snd.rate; draw(Math.min(f, playEnd)); raf = requestAnimationFrame(tick); }; tick();
  }

  // ---- tools
  const values = {}; // remembered per tool so a second try starts from the last numbers
  async function run(tool, formVals, otherId) {
    if (busy) return; const n = D.frames(snd);
    let s = sel.s, e = sel.e; const has = e > s;
    if (tool.sel === 'need' && !has) { opts.toast(t('ed_need_sel')); return; }
    if (tool.sel === 'any' && !has) { s = 0; e = n; }
    if (tool.sel === 'all') { s = 0; e = n; }
    if (tool.sel === 'cursor') { e = s; }
    busy = true; dlg.classList.add('busy'); status.textContent = t('ed_working'); await new Promise((r) => setTimeout(r, 30));
    try {
      let other = null; if (tool.song) { if (!otherId) { opts.toast(t('ed_pick_song')); return; } other = await opts.loadSong(otherId); }
      const out = tool.run(snd, s, e, formVals || {}, other);
      if (out === snd) opts.toast(t('ed_nothing')); else { if (D.frames(out) > MAX_SECONDS * out.rate) { opts.toast(t('ed_too_long')); } else { apply(out, tool.sel !== 'need' || tool.id === 'mute' || tool.id === 'dup' ? true : false); if (tool.id === 'cut' || tool.id === 'crop') { sel = { s: Math.min(s, D.frames(snd)), e: Math.min(s, D.frames(snd)) }; view = { start: 0, span: D.frames(snd) }; draw(); } opts.toast(t('ed_done')); } }
    } catch { opts.toast(t('ed_failed')); } finally { busy = false; dlg.classList.remove('busy'); draw(); }
  }
  function toolRow(tool) {
    const v = values[tool.id] = values[tool.id] || Object.fromEntries((tool.f || []).map((f) => [f.k, f.v])); const fields = [];
    let songSel = null;
    if (tool.song) { songSel = h('select', { class: 'input', 'aria-label': t('ed_song') }, h('option', { value: '', text: t('ed_pick_song') }), ...opts.songs.map((s) => h('option', { value: s.id, text: s.title }))); fields.push(songSel); }
    for (const f of tool.f || []) { const num = h('input', { class: 'input num', type: 'number', min: f.min, max: f.max, step: f.step, value: String(v[f.k]), 'aria-label': t('ef_' + f.k), oninput: (e) => { const x = Number(e.target.value); if (Number.isFinite(x)) v[f.k] = Math.max(f.min, Math.min(f.max, x)); } }); fields.push(h('label', { class: 'fld' }, h('span', { text: t('ef_' + f.k) }), num)); }
    return h('div', { class: 'toolrow' }, h('div', { class: 'tooltxt' }, h('b', { text: t('e_' + tool.id) }), h('small', { text: t('ed_' + tool.id) })), h('div', { class: 'toolfields' }, fields), h('button', { class: 'btn primary', text: t('ed_apply'), 'aria-label': t('e_' + tool.id) + ': ' + t('ed_apply'), onclick: () => run(tool, v, songSel && songSel.value) }));
  }

  // ---- save and export
  let title = opts.title;
  const wavBlob = () => new Blob([D.toWav(snd)], { type: 'audio/wav' });
  const save = btn('💾 ' + t('ed_save'), t('ed_save'), () => { if (busy) return; opts.onSave(title + ' ' + t('ed_edited'), wavBlob(), D.seconds(snd)); dirty = false; opts.toast(t('ed_saved')); }, 'primary');
  const dl = btn('⬇ ' + t('ed_download'), t('ed_download'), () => { const url = URL.createObjectURL(wavBlob()); const a = h('a', { href: url, download: title.replace(/[\\/:*?"<>|]+/g, '_') + '.wav' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); });
  const close = () => { if (dirty && !confirm(t('ed_discard'))) return; stop(); if (ctx) { ctx.close(); ctx = null; } if (inline) { dlg.remove(); opts.onClose?.(); } else dlg.close(); };

  setChildren(dlg,
    h('div', { class: 'edtop' }, btn(inline ? '‹' : '✕', t(inline ? 'studio' : 'close'), close), h('h2', { text: t('ed_title') + ': ' + title }), undoB, redoB, save, dl),
    h('div', { class: 'edwave' }, canvas, scroll),
    h('div', { class: 'edbar' }, playB, btn('＋', t('ed_zoom_in'), () => zoom(0.5)), btn('－', t('ed_zoom_out'), () => zoom(2)), btn(t('ed_fit'), t('ed_fit'), fit), btn(t('ed_all'), t('ed_all'), () => { sel = { s: 0, e: D.frames(snd) }; draw(); }), status),
    h('div', { class: 'edtools' }, GROUPS.map((g, i) => h('details', { class: 'edgroup', open: i < 1 }, h('summary', { text: t('eg_' + g) }), TOOLS.filter((x) => x.g === g).map(toolRow)))),
    h('p', { class: 'hint', text: t('ed_hint') }));
  if (inline) setChildren(opts.host, dlg);
  else { dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); dlg.addEventListener('close', () => { stop(); dlg.remove(); }); document.body.append(dlg); dlg.showModal(); }
  draw(); canvas.focus({ preventScroll: true });
  return dlg;
}
