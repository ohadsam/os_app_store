import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../web/soundlikeit/js/dsp.js';

const R = 8000;
const sine = (sec, f = 440, amp = 0.5, rate = R) => { const n = Math.round(sec * rate), c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = amp * Math.sin(2 * Math.PI * f * i / rate); return D.make(rate, [c]); };
const rms = (a, s = 0, e) => { const c = a.ch[0]; e = e ?? c.length; let t = 0; for (let i = s; i < e; i++) t += c[i] * c[i]; return Math.sqrt(t / Math.max(1, e - s)); };
const zeroCross = (a) => { const c = a.ch[0]; let z = 0; for (let i = 1; i < c.length; i++) if ((c[i - 1] < 0) !== (c[i] < 0)) z++; return z / (c.length / a.rate) / 2; };

test('cut, crop, split pieces and insert silence keep lengths right and never throw on bad ranges', () => {
  const a = sine(2);
  assert.equal(D.frames(D.cut(a, R * 0.5, R * 1)), R * 1.5);
  assert.equal(D.frames(D.crop(a, R * 0.5, R * 1)), R * 0.5);
  assert.equal(D.cut(a, 0, 1e9), a, 'cannot remove everything');
  assert.equal(D.frames(D.cut(a, -5, 10)), R * 2 - 10);
  assert.equal(D.frames(D.insertSilence(a, R, 0.5)), R * 2.5);
  assert.equal(D.frames(D.insert(a, R, sine(1, 440, 0.5, 4000))), R * 3, 'other rate is resampled');
});

test('reverse, gain, fade, normalize', () => {
  const c = Float32Array.from([0, 0.1, 0.2, 0.3]), a = D.make(R, [c]);
  assert.deepEqual([...D.reverse(a, 1, 4).ch[0]].map((x) => +x.toFixed(2)), [0, 0.3, 0.2, 0.1]);
  assert.ok(Math.abs(rms(D.gain(sine(1), 0, R, -6)) / rms(sine(1)) - 0.501) < 0.01);
  const f = D.fade(sine(1), 0, R, 'in'); assert.ok(Math.abs(f.ch[0][0]) < 1e-6); assert.ok(rms(f, 0, 800) < rms(f, R - 800, R));
  const n = D.normalize(sine(1, 440, 0.1), 0, R); assert.ok(Math.abs(D.peak(n) - Math.pow(10, -1 / 20)) < 0.01);
  assert.equal(D.normalize(D.make(R, [new Float32Array(100)]), 0, 100).ch[0][5], 0);
});

test('silence is found, removed in the middle and trimmed at the ends', () => {
  const quiet = D.make(R, [new Float32Array(R)]);
  const a = D.concat([quiet, sine(1), quiet, sine(1), quiet], R);
  assert.equal(D.silentRanges(a, -45, 0.4).length, 3);
  assert.ok(Math.abs(D.frames(D.trimSilence(a)) - R * 3) < 20, 'ends gone, the middle gap stays');
  const r = D.removeSilences(a, -45, 0.4, 0.1); assert.ok(D.frames(r) < D.frames(a) - R * 2 && D.frames(r) > R * 2);
  assert.equal(D.silentRanges(sine(1)).length, 0);
});

test('speed changes pitch and length; tempo keeps pitch; pitch keeps length', () => {
  const a = sine(2, 400);
  const fast = D.speed(a, 0, D.frames(a), 2); assert.ok(Math.abs(D.seconds(fast) - 1) < 0.01); assert.ok(Math.abs(zeroCross(fast) - 800) < 40);
  const slow = D.tempo(a, 0, D.frames(a), 0.5); assert.ok(Math.abs(D.seconds(slow) - 4) < 0.1); assert.ok(Math.abs(zeroCross(slow) - 400) < 40, 'pitch ' + zeroCross(slow));
  const up = D.pitch(a, 0, D.frames(a), 12); assert.ok(Math.abs(D.frames(up) - D.frames(a)) < 5); assert.ok(Math.abs(zeroCross(up) - 800) < 60, 'pitch ' + zeroCross(up));
});

test('echo and reverb add a tail and stay finite; eq and compressor change level as asked', () => {
  const a = D.concat([sine(0.5), D.make(R, [new Float32Array(R)])], R);
  const e = D.echo(a, 0, D.frames(a), 0.25, 0.5, 0.5); assert.ok(rms(e, R * 0.6, R * 0.7) > 0.001 || D.frames(e) >= D.frames(a));
  const dry = D.concat([sine(0.2), D.make(R, [new Float32Array(R)])], R); const e2 = D.echo(dry, 0, D.frames(dry), 0.25, 0.5, 0.5); assert.ok(rms(e2, Math.round(R * 0.3), Math.round(R * 0.45)) > 0.01, 'echo is heard after the sound stops');
  const rv = D.reverb(dry, 0, D.frames(dry), 0.6, 0.5); assert.ok(D.frames(rv) > D.frames(dry)); assert.ok(rms(rv, Math.round(R * 0.3), Math.round(R * 0.5)) > 0.001); assert.ok(rv.ch[0].every(Number.isFinite) && D.peak(rv) < 4);
  const low = sine(1, 60), bass = D.eq(low, 0, R, 9, 0); assert.ok(rms(bass, 1000, 7000) > rms(low, 1000, 7000) * 1.5);
  const hi = sine(1, 3000), cut = D.eq(hi, 0, R, 0, -9); assert.ok(rms(cut, 1000, 7000) < rms(hi, 1000, 7000) * 0.9);
  const mixed = D.concat([sine(0.5, 440, 0.8), sine(0.5, 440, 0.05)], R), c = D.compress(mixed, 0, D.frames(mixed), -20, 4, 0);
  assert.ok(rms(c, 0, 3000) / rms(c, 5000, 7000) < rms(mixed, 0, 3000) / rms(mixed, 5000, 7000), 'loud part got closer to the quiet part');
});

test('mix in a second song, stereo helpers, peaks and WAV bytes', () => {
  const a = sine(1), b = sine(0.5, 880), m = D.mixIn(a, b, R * 0.75, -6); assert.equal(D.frames(m), R * 1.25);
  const st = D.make(R, [Float32Array.from([1, 1]), Float32Array.from([0, 0])]); assert.equal(D.swapChannels(st).ch[0][0], 0); assert.equal(D.toMono(st).ch.length, 1); assert.equal(D.toMono(st).ch[0][0], 0.5);
  const p = D.peaks(sine(1, 4, 0.8), 4); assert.equal(p.length, 8); assert.ok(p[1] > 0.5 && p[0] < -0.5);
  const w = new DataView(D.toWav(st)); assert.equal(String.fromCharCode(w.getUint8(0), w.getUint8(1), w.getUint8(2), w.getUint8(3)), 'RIFF'); assert.equal(w.getUint16(22, true), 2); assert.equal(w.getUint32(40, true), 8); assert.equal(w.getInt16(44, true), 32767);
});
