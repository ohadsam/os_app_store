// The multi-track mix of the web Studio: pure functions over a plain object (no DOM), mirroring the Android MultiTrack. Times are in SECONDS, so clips of
// different sample rates mix together; render() turns the whole mix into one stereo sound { rate, ch } using dsp.js.
import * as D from './dsp.js';

export const MAX_TRACKS = 6, MAX_CLIPS = 24, MIN_CLIP = 0.1;
let uid = 1;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const num = (x, d = 0) => (Number.isFinite(x) ? x : d);

export const newTrack = () => ({ id: uid++, gain: 0, mute: false, solo: false, clips: [] });
export const newMix = () => ({ tracks: [newTrack()] });
/** A clip of [snd] placed at [at] seconds on the timeline, playing the part from..to seconds of the sound. */
export const newClip = (snd, name, at = 0) => ({ id: uid++, snd, name: name || '', at: Math.max(0, num(at)), from: 0, to: D.seconds(snd), gain: 0, fadeIn: 0, fadeOut: 0 });

export const clipLen = (c) => c.to - c.from;
export const clipEnd = (c) => c.at + clipLen(c);
export const length = (m) => m.tracks.reduce((a, t) => t.clips.reduce((b, c) => Math.max(b, clipEnd(c)), a), 0);
export const count = (m) => m.tracks.reduce((a, t) => a + t.clips.length, 0);
export const find = (m, id) => { for (let i = 0; i < m.tracks.length; i++) { const c = m.tracks[i].clips.find((x) => x.id === id); if (c) return { clip: c, track: i }; } return null; };

const mapTracks = (m, f) => ({ ...m, tracks: m.tracks.map(f) });
export function addTrack(m) { return m.tracks.length >= MAX_TRACKS ? m : { ...m, tracks: [...m.tracks, newTrack()] }; }
export function removeTrack(m, i) { return m.tracks.length <= 1 || !m.tracks[i] ? m : { ...m, tracks: m.tracks.filter((_, k) => k !== i) }; }
export function setTrack(m, i, patch) { return mapTracks(m, (t, k) => (k === i ? { ...t, ...patch, gain: clamp(num(patch.gain ?? t.gain), -24, 12) } : t)); }
export function addClip(m, i, clip) { return count(m) >= MAX_CLIPS || !m.tracks[i] ? m : mapTracks(m, (t, k) => (k === i ? { ...t, clips: [...t.clips, clip] } : t)); }
export function removeClip(m, id) { return mapTracks(m, (t) => ({ ...t, clips: t.clips.filter((c) => c.id !== id) })); }

/** Changes a clip's fields (at, from, to, gain, fadeIn, fadeOut); every value is kept inside what makes sense. */
export function updateClip(m, id, patch) {
  return mapTracks(m, (t) => ({ ...t, clips: t.clips.map((c) => {
    if (c.id !== id) return c;
    const total = D.seconds(c.snd), n = { ...c, ...patch };
    n.at = Math.max(0, num(n.at, c.at));
    n.from = clamp(num(n.from, c.from), 0, total - MIN_CLIP);
    n.to = clamp(num(n.to, c.to), n.from + MIN_CLIP, total);
    n.gain = clamp(num(n.gain, 0), -24, 12);
    const len = n.to - n.from; n.fadeIn = clamp(num(n.fadeIn, 0), 0, len); n.fadeOut = clamp(num(n.fadeOut, 0), 0, len - n.fadeIn);
    return n;
  }) }));
}

export function moveToTrack(m, id, i) {
  const f = find(m, id); if (!f || !m.tracks[i] || f.track === i) return m;
  return mapTracks(m, (t, k) => (k === f.track ? { ...t, clips: t.clips.filter((c) => c.id !== id) } : k === i ? { ...t, clips: [...t.clips, f.clip] } : t));
}

/** Splits a clip in two at timeline second [at] (must be inside it, with at least MIN_CLIP on both sides). */
export function splitClip(m, id, at) {
  const f = find(m, id); if (!f) return m; const c = f.clip;
  if (!(at >= c.at + MIN_CLIP && at <= clipEnd(c) - MIN_CLIP)) return m;
  const cut = c.from + (at - c.at);
  const a = { ...c, to: cut, fadeOut: 0 }, b = { ...c, id: uid++, at, from: cut, fadeIn: 0 };
  return mapTracks(m, (t, k) => (k === f.track ? { ...t, clips: t.clips.flatMap((x) => (x.id === id ? [a, b] : [x])) } : t));
}

const audible = (m) => { const solo = m.tracks.some((t) => t.solo); return m.tracks.filter((t) => !t.mute && (!solo || t.solo)); };

/** Renders the audible tracks into one stereo sound (rate of the first clip, 44100 if none). When the sum would clip it is brought down to just under full scale. */
export function render(m, rate) {
  const tracks = audible(m); const first = tracks.flatMap((t) => t.clips)[0];
  rate = rate || (first ? first.snd.rate : 44100);
  const total = tracks.reduce((a, t) => t.clips.reduce((b, c) => Math.max(b, clipEnd(c)), a), 0);
  let out = D.make(rate, [new Float32Array(Math.ceil(total * rate)), new Float32Array(Math.ceil(total * rate))]);
  if (!total) return out;
  const like = D.make(rate, [null, null]);
  for (const t of tracks) for (const c of t.clips) {
    const r = c.snd.rate; let part = D.slice(c.snd, Math.round(c.from * r), Math.round(c.to * r));
    part = D.conform(part, like); const n = D.frames(part);
    const fi = Math.min(n, Math.round(c.fadeIn * rate)), fo = Math.min(n, Math.round(c.fadeOut * rate));
    if (fi > 1) part = D.fade(part, 0, fi, 'in'); if (fo > 1) part = D.fade(part, n - fo, n, 'out');
    out = D.mixIn(out, part, Math.round(c.at * rate), c.gain + t.gain);
  }
  const p = D.peak(out, 0, D.frames(out)); if (p > 1) out = D.gain(out, 0, D.frames(out), -20 * Math.log10(p) - 0.4);
  return out;
}
