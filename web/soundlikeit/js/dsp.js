// Pure audio editing on plain arrays (no Web Audio, no DOM): unit-tested in tests/unit/soundlikeit-dsp.test.js.
// A sound is { rate, ch: [Float32Array, ...] } with 1 or 2 channels of equal length. Every function returns a NEW sound (undo = keep the old one).
// Selections are frame ranges [s, e) and are clamped, so a bad range never throws.

export const make = (rate, ch) => ({ rate, ch });
export const frames = (a) => (a.ch[0] ? a.ch[0].length : 0);
export const seconds = (a) => frames(a) / a.rate;
const clampR = (a, s, e) => { const n = frames(a); s = Math.max(0, Math.min(n, Math.floor(s || 0))); e = Math.max(s, Math.min(n, Math.floor(e ?? n))); return [s, e]; };
const map = (a, f) => make(a.rate, a.ch.map(f));
const lin = (db) => Math.pow(10, db / 20);

export function slice(a, s, e) { [s, e] = clampR(a, s, e); return map(a, (c) => c.slice(s, e)); }
export function concat(parts, rate) {
  const chs = Math.max(...parts.map((p) => p.ch.length)); const n = parts.reduce((t, p) => t + frames(p), 0);
  const ch = Array.from({ length: chs }, () => new Float32Array(n)); let at = 0;
  for (const p of parts) { for (let k = 0; k < chs; k++) ch[k].set(p.ch[Math.min(k, p.ch.length - 1)], at); at += frames(p); }
  return make(rate || parts[0].rate, ch);
}
/** Removes [s, e): what was after moves up. Refuses to remove everything. */
export function cut(a, s, e) { [s, e] = clampR(a, s, e); if (e <= s || e - s >= frames(a)) return a; return concat([slice(a, 0, s), slice(a, e)], a.rate); }
/** Keeps only [s, e). */
export function crop(a, s, e) { [s, e] = clampR(a, s, e); return e > s ? slice(a, s, e) : a; }
export function insertSilence(a, at, sec) { const n = Math.round(sec * a.rate); if (n <= 0) return a; [at] = clampR(a, at, at); return concat([slice(a, 0, at), make(a.rate, a.ch.map(() => new Float32Array(n))), slice(a, at)], a.rate); }
export function insert(a, at, b) { b = conform(b, a); [at] = clampR(a, at, at); return concat([slice(a, 0, at), b, slice(a, at)], a.rate); }
export function silence(a, s, e) { [s, e] = clampR(a, s, e); return map(a, (c) => { const o = c.slice(); o.fill(0, s, e); return o; }); }

/** Another sound with the same rate and channel count as [like] (linear resampling; mono is copied to both sides). */
export function conform(b, like) {
  let o = b;
  if (o.rate !== like.rate) o = make(like.rate, resample(o, o.rate / like.rate).ch);
  if (o.ch.length < like.ch.length) o = make(o.rate, like.ch.map(() => o.ch[0])); else if (o.ch.length > like.ch.length) o = make(o.rate, [mixDown(o)]);
  return o;
}
function mixDown(a) { const n = frames(a), out = new Float32Array(n); for (let i = 0; i < n; i++) { let t = 0; for (const c of a.ch) t += c[i]; out[i] = t / a.ch.length; } return out; }

/** Mixes [b] over [a] starting at frame [at], [db] louder or quieter. The result is as long as the longer of the two. */
export function mixIn(a, b, at, db = 0) {
  b = conform(b, a); at = Math.max(0, Math.floor(at || 0)); const g = lin(db), n = Math.max(frames(a), at + frames(b));
  return make(a.rate, a.ch.map((c, k) => { const o = new Float32Array(n); o.set(c); const bc = b.ch[k]; for (let i = 0; i < bc.length; i++) o[at + i] += bc[i] * g; return o; }));
}

export function reverse(a, s, e) { [s, e] = clampR(a, s, e); return map(a, (c) => { const o = c.slice(); const part = c.slice(s, e).reverse(); o.set(part, s); return o; }); }
export function gain(a, s, e, db) { [s, e] = clampR(a, s, e); const g = lin(db); return map(a, (c) => { const o = c.slice(); for (let i = s; i < e; i++) o[i] *= g; return o; }); }
/** A straight-line fade across [s, e): 'in' goes 0 -> 1, 'out' goes 1 -> 0. */
export function fade(a, s, e, dir) { [s, e] = clampR(a, s, e); const n = e - s; if (n < 2) return a; return map(a, (c) => { const o = c.slice(); for (let i = 0; i < n; i++) { const t = i / (n - 1); o[s + i] *= dir === 'in' ? t : 1 - t; } return o; }); }
export function peak(a, s, e) { [s, e] = clampR(a, s, e); let m = 0; for (const c of a.ch) for (let i = s; i < e; i++) { const v = Math.abs(c[i]); if (v > m) m = v; } return m; }
/** Brings the loudest point of [s, e) to [peakDb] (default -1 dB). Silence stays silence. */
export function normalize(a, s, e, peakDb = -1) { const p = peak(a, s, e); if (p < 1e-5) return a; return gain(a, s, e, 20 * Math.log10(lin(peakDb) / p)); }

/** Quiet stretches: [{ s, e }] where the level stays under [db] for at least [minSec]. */
export function silentRanges(a, db = -45, minSec = 0.4) {
  const win = Math.max(1, Math.round(a.rate * 0.01)), th = lin(db), n = frames(a), out = []; let start = -1;
  for (let i = 0; i < n; i += win) {
    let m = 0; const end = Math.min(n, i + win);
    for (const c of a.ch) for (let j = i; j < end; j++) { const v = Math.abs(c[j]); if (v > m) m = v; }
    if (m < th) { if (start < 0) start = i; } else if (start >= 0) { if (i - start >= minSec * a.rate) out.push({ s: start, e: i }); start = -1; }
  }
  if (start >= 0 && n - start >= minSec * a.rate) out.push({ s: start, e: n });
  return out;
}
/** Cuts every quiet stretch down to [keepSec] (so the song does not run together). */
export function removeSilences(a, db = -45, minSec = 0.4, keepSec = 0.15) {
  const keep = Math.round(keepSec * a.rate); let out = a;
  for (const r of silentRanges(a, db, minSec).reverse()) { const s = r.s + Math.min(keep, r.e - r.s), e = r.e; if (e > s) out = cut(out, s, e); }
  return out;
}
/** Drops silence at the very start and end only. */
export function trimSilence(a, db = -45) {
  const th = lin(db), n = frames(a); let s = 0, e = n;
  const loud = (i) => a.ch.some((c) => Math.abs(c[i]) >= th);
  while (s < n && !loud(s)) s++; while (e > s && !loud(e - 1)) e--;
  return e > s ? slice(a, s, e) : a;
}

/** Linear resampling by [ratio]: ratio 2 = twice as fast and an octave higher (this is "speed", like a record). */
export function resample(a, ratio) {
  if (!(ratio > 0) || Math.abs(ratio - 1) < 1e-9) return a;
  const n = frames(a), m = Math.max(1, Math.floor(n / ratio));
  return map(a, (c) => { const o = new Float32Array(m); for (let i = 0; i < m; i++) { const x = i * ratio, i0 = Math.floor(x), f = x - i0; o[i] = (c[i0] || 0) * (1 - f) + (c[Math.min(n - 1, i0 + 1)] || 0) * f; } return o; });
}
/** Changes the speed of [s, e) like a record (pitch follows). */
export function speed(a, s, e, ratio) { [s, e] = clampR(a, s, e); return concat([slice(a, 0, s), resample(slice(a, s, e), ratio), slice(a, e)], a.rate); }

/** Time stretch without changing pitch (WSOLA): result is [factor] times as long (2 = twice as slow). */
export function stretch(a, factor) {
  if (!(factor > 0) || Math.abs(factor - 1) < 1e-3) return a;
  const n = frames(a), win = Math.round(a.rate * 0.04) & ~1, hop = win / 2, tol = Math.round(a.rate * 0.012), m = Math.max(win, Math.floor(n * factor));
  const hann = new Float32Array(win); for (let i = 0; i < win; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / win);
  const ref = mixDown(a);
  const outs = a.ch.map(() => new Float32Array(m + win)), norm = new Float32Array(m + win);
  let prevPos = 0; // where the previous window really came from
  for (let o = 0, k = 0; o < m; o += hop, k++) {
    const ideal = Math.round(o / factor); let best = Math.min(Math.max(0, ideal), Math.max(0, n - win));
    if (k > 0) { // find the nearby place whose start continues the previous window best
      const want = prevPos + hop; let bestScore = -Infinity;
      for (let d = -tol; d <= tol; d += 2) { const p = ideal + d; if (p < 0 || p + win > n) continue; let sc = 0; for (let i = 0; i < win; i += 4) sc += ref[p + i] * ref[Math.min(n - 1, want + i)]; if (sc > bestScore) { bestScore = sc; best = p; } }
    }
    prevPos = best;
    for (let c = 0; c < a.ch.length; c++) { const src = a.ch[c], dst = outs[c]; for (let i = 0; i < win; i++) dst[o + i] += (src[best + i] || 0) * hann[i]; }
    for (let i = 0; i < win; i++) norm[o + i] += hann[i];
  }
  return make(a.rate, outs.map((c) => { const r = new Float32Array(m); for (let i = 0; i < m; i++) r[i] = norm[i] > 1e-3 ? c[i] / norm[i] : 0; return r; }));
}
/** Tempo (faster/slower) with the same pitch: ratio 1.25 = a quarter faster. */
export function tempo(a, s, e, ratio) { [s, e] = clampR(a, s, e); return concat([slice(a, 0, s), stretch(slice(a, s, e), 1 / ratio), slice(a, e)], a.rate); }
/** Pitch in semitones with the same length. */
export function pitch(a, s, e, semis) {
  [s, e] = clampR(a, s, e); if (!semis) return a; const r = Math.pow(2, semis / 12), part = slice(a, s, e), len = frames(part);
  let o = resample(stretch(part, r), r); // stretch by r then play r times faster: same length, pitch x r
  o = o.ch[0].length >= len ? slice(o, 0, len) : concat([o, make(a.rate, o.ch.map(() => new Float32Array(len - o.ch[0].length)))], a.rate);
  return concat([slice(a, 0, s), o, slice(a, e)], a.rate);
}

/** Echo: repeats after [delaySec], each [feedback] (0..0.9) as loud as the one before, [mix] 0..1 of wet sound. The tail is kept. */
export function echo(a, s, e, delaySec = 0.35, feedback = 0.45, mix = 0.5) {
  [s, e] = clampR(a, s, e); const d = Math.max(1, Math.round(delaySec * a.rate)), fb = Math.min(0.9, Math.max(0, feedback)), n = frames(a);
  const tail = e === n ? Math.min(a.rate * 4, Math.round(d * Math.log(0.01) / Math.log(Math.max(0.05, fb)))) : 0, total = n + tail;
  return make(a.rate, a.ch.map((c) => {
    const o = new Float32Array(total); o.set(c); const w = new Float32Array(total);
    for (let i = s; i < total; i++) { const x = i < e ? c[i] : 0; w[i] = x + (i - d >= s ? w[i - d] * fb : 0); if (i - d >= s) o[i] += w[i - d] * mix; }
    return o;
  }));
}
/** Room reverb (Schroeder: parallel combs then two all-passes). [size] 0..1, [mix] 0..1. The tail is kept when the selection reaches the end. */
export function reverb(a, s, e, size = 0.5, mix = 0.3) {
  [s, e] = clampR(a, s, e); const n = frames(a), tail = e === n ? Math.round(a.rate * (0.6 + size * 2)) : 0, total = n + tail, k = a.rate / 44100;
  const combs = [1557, 1617, 1491, 1422].map((t) => Math.round(t * k * (0.6 + size * 0.8))), fb = 0.72 + size * 0.2, aps = [225, 556].map((t) => Math.round(t * k));
  return make(a.rate, a.ch.map((c, ch) => {
    const o = new Float32Array(total); o.set(c); const wet = new Float32Array(total);
    for (const L of combs) { const L2 = L + ch * 23, buf = new Float32Array(L2); let p = 0, lp = 0; for (let i = s; i < total; i++) { const x = i < e ? c[i] : 0; const y = buf[p]; lp = y * 0.6 + lp * 0.4; buf[p] = x + lp * fb; p = (p + 1) % L2; wet[i] += y * 0.25; } }
    for (const L of aps) { const buf = new Float32Array(L); let p = 0; for (let i = s; i < total; i++) { const x = wet[i], d = buf[p], w = x + 0.5 * d; wet[i] = -0.5 * w + d; buf[p] = w; p = (p + 1) % L; } }
    for (let i = s; i < total; i++) o[i] = (i < n ? c[i] * (1 - mix * 0.4) : 0) + wet[i] * mix * 1.5;
    return o;
  }));
}

function biquad(type, f0, gainDb, rate) { // RBJ shelf filters
  f0 = Math.min(f0, rate * 0.4);
  const A = Math.pow(10, gainDb / 40), w = 2 * Math.PI * f0 / rate, cw = Math.cos(w), sw = Math.sin(w), al = sw / 2 * Math.sqrt(2), sq = 2 * Math.sqrt(A) * al;
  let b0, b1, b2, a0, a1, a2;
  if (type === 'low') { b0 = A * ((A + 1) - (A - 1) * cw + sq); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - sq); a0 = (A + 1) + (A - 1) * cw + sq; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - sq; }
  else { b0 = A * ((A + 1) + (A - 1) * cw + sq); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - sq); a0 = (A + 1) - (A - 1) * cw + sq; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - sq; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function run(c, s, e, [b0, b1, b2, a1, a2]) { const o = c.slice(); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = s; i < e; i++) { const x = c[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; o[i] = y; x2 = x1; x1 = x; y2 = y1; y1 = y; } return o; }
/** Bass (below ~150 Hz) and treble (above ~5 kHz) in dB, -12..+12. */
export function eq(a, s, e, bassDb = 0, trebleDb = 0) {
  [s, e] = clampR(a, s, e); bassDb = Math.max(-12, Math.min(12, bassDb)); trebleDb = Math.max(-12, Math.min(12, trebleDb));
  return map(a, (c) => { let o = c; if (bassDb) o = run(o, s, e, biquad('low', 150, bassDb, a.rate)); if (trebleDb) o = run(o, s, e, biquad('high', 5000, trebleDb, a.rate)); return o === c ? c.slice() : o; });
}
/** Evens out loud and quiet parts: above [thresholdDb] the level is divided by [ratio]; [makeupDb] brings it back up. */
export function compress(a, s, e, thresholdDb = -20, ratio = 3, makeupDb = 6) {
  [s, e] = clampR(a, s, e); const th = lin(thresholdDb), mk = lin(makeupDb), att = Math.exp(-1 / (0.005 * a.rate)), rel = Math.exp(-1 / (0.12 * a.rate)); const n = frames(a);
  const env = new Float32Array(n); let st = 0;
  for (let i = s; i < e; i++) { let m = 0; for (const c of a.ch) m = Math.max(m, Math.abs(c[i])); st = m > st ? att * st + (1 - att) * m : rel * st + (1 - rel) * m; env[i] = st; }
  return map(a, (c) => { const o = c.slice(); for (let i = s; i < e; i++) { const l = env[i]; const g = l > th ? Math.pow(l / th, 1 / ratio - 1) : 1; o[i] = Math.max(-1, Math.min(1, c[i] * g * mk)); } return o; });
}
/** Swaps left and right, or turns stereo into mono. */
export function swapChannels(a) { return a.ch.length < 2 ? a : make(a.rate, [a.ch[1], a.ch[0]]); }
export function toMono(a) { return a.ch.length < 2 ? a : make(a.rate, [mixDown(a)]); }

/** Min/max per bucket for drawing the waveform: Float32Array [min0, max0, min1, max1, ...]. */
export function peaks(a, buckets, s = 0, e = frames(a)) {
  [s, e] = clampR(a, s, e); const out = new Float32Array(buckets * 2), span = Math.max(1, (e - s) / buckets);
  for (let b = 0; b < buckets; b++) { let lo = 0, hi = 0; const from = Math.floor(s + b * span), to = Math.min(e, Math.max(from + 1, Math.floor(s + (b + 1) * span))); for (const c of a.ch) for (let i = from; i < to; i++) { const v = c[i]; if (v < lo) lo = v; if (v > hi) hi = v; } out[b * 2] = lo; out[b * 2 + 1] = hi; }
  return out;
}

/** 16-bit PCM WAV bytes. */
export function toWav(a) {
  const n = frames(a), ch = a.ch.length, buf = new ArrayBuffer(44 + n * ch * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, a.rate, true); v.setUint32(28, a.rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) { const x = Math.max(-1, Math.min(1, a.ch[k][i])); v.setInt16(o, x < 0 ? x * 32768 : x * 32767, true); o += 2; }
  return buf;
}
