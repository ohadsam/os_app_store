import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../web/soundlikeit/js/dsp.js';
import * as M from '../../web/soundlikeit/js/mix.js';

const R = 8000;
const tone = (sec, amp = 0.4, rate = R) => { const n = Math.round(sec * rate), c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = amp * Math.sin(2 * Math.PI * 440 * i / rate); return D.make(rate, [c]); };
const rms = (a, s, e) => { const c = a.ch[0]; let t = 0; for (let i = s; i < e; i++) t += c[i] * c[i]; return Math.sqrt(t / Math.max(1, e - s)); };

test('clips on a track render at their time, with the right total length and stereo output', () => {
  let m = M.newMix(); m = M.addClip(m, 0, M.newClip(tone(1), 'a', 0)); m = M.addClip(m, 0, M.newClip(tone(1), 'b', 2));
  assert.equal(M.length(m), 3);
  const o = M.render(m); assert.equal(o.ch.length, 2); assert.equal(D.frames(o), 3 * R);
  assert.ok(rms(o, 0, R) > 0.2); assert.ok(rms(o, R * 1.1, R * 1.9) < 0.001); assert.ok(rms(o, R * 2.1, R * 2.9) > 0.2);
});

test('update keeps every value in range: trim stays inside the sound, gain and fades are limited', () => {
  let m = M.addClip(M.newMix(), 0, M.newClip(tone(2), 'a')); const id = m.tracks[0].clips[0].id;
  m = M.updateClip(m, id, { from: 5, to: -3, gain: 99, at: -4, fadeIn: 9, fadeOut: 9 }); const c = m.tracks[0].clips[0];
  assert.ok(c.from >= 0 && c.to <= 2 && c.to - c.from >= M.MIN_CLIP - 1e-9); assert.equal(c.gain, 12); assert.equal(c.at, 0);
  assert.ok(c.fadeIn + c.fadeOut <= c.to - c.from + 1e-9);
  assert.equal(M.updateClip(m, id, { at: NaN }).tracks[0].clips[0].at, 0);
});

test('split makes two clips that together play the same part; too close to an end does nothing', () => {
  let m = M.addClip(M.newMix(), 0, M.newClip(tone(2), 'a', 1)); const id = m.tracks[0].clips[0].id;
  assert.equal(M.splitClip(m, id, 1.01), m); assert.equal(M.splitClip(m, id, 5), m);
  const s = M.splitClip(m, id, 2); const [a, b] = s.tracks[0].clips;
  assert.equal(a.at, 1); assert.equal(M.clipEnd(a), 2); assert.equal(b.at, 2); assert.ok(Math.abs(b.from - 1) < 1e-9); assert.equal(M.length(s), 3);
});

test('mute and solo choose what is heard; a muted-only mix is silent', () => {
  let m = M.addTrack(M.newMix()); m = M.addClip(m, 0, M.newClip(tone(1), 'a')); m = M.addClip(m, 1, M.newClip(tone(1, 0.4), 'b'));
  const both = rms(M.render(m), 0, R); m = M.setTrack(m, 0, { mute: true }); const one = rms(M.render(m), 0, R);
  assert.ok(both > one * 1.2); m = M.setTrack(m, 1, { mute: true }); assert.equal(D.frames(M.render(m)), 0);
  m = M.setTrack(M.setTrack(m, 0, { mute: false }), 1, { mute: false, solo: true }); assert.ok(Math.abs(rms(M.render(m), 0, R) - one) < 0.01);
});

test('gain in decibels, fades, mixed sample rates and clipping protection', () => {
  const quiet = M.render(M.addClip(M.newMix(), 0, { ...M.newClip(tone(1), 'a'), gain: -12 })), loud = M.render(M.addClip(M.newMix(), 0, M.newClip(tone(1), 'a')));
  assert.ok(Math.abs(rms(quiet, 0, R) / rms(loud, 0, R) - 0.251) < 0.02);
  let f = M.addClip(M.newMix(), 0, M.newClip(tone(1), 'a')); f = M.updateClip(f, f.tracks[0].clips[0].id, { fadeIn: 0.5 }); const o = M.render(f);
  assert.ok(rms(o, 0, 400) < rms(o, R * 0.6, R * 0.9) * 0.5);
  const hi = M.render(M.addClip(M.addClip(M.newMix(), 0, M.newClip(tone(1, 0.4, 16000), 'h')), 0, M.newClip(tone(1, 0.4, 8000), 'l', 1)), 16000);
  assert.equal(hi.rate, 16000); assert.equal(D.frames(hi), 32000);
  let h = M.newMix(); for (let i = 0; i < 4; i++) h = M.addClip(h, 0, M.newClip(tone(1, 0.9), 'x'));
  assert.ok(D.peak(M.render(h), 0, R) <= 1);
});

test('limits: tracks, clips, moving between tracks, removing', () => {
  let m = M.newMix(); for (let i = 0; i < 9; i++) m = M.addTrack(m); assert.equal(m.tracks.length, M.MAX_TRACKS);
  assert.equal(M.removeTrack(M.newMix(), 0).tracks.length, 1);
  m = M.newMix(); for (let i = 0; i < 40; i++) m = M.addClip(m, 0, M.newClip(tone(0.2), 'x')); assert.equal(M.count(m), M.MAX_CLIPS);
  let v = M.addTrack(M.addClip(M.newMix(), 0, M.newClip(tone(1), 'a'))); const id = v.tracks[0].clips[0].id;
  v = M.moveToTrack(v, id, 1); assert.equal(v.tracks[0].clips.length, 0); assert.equal(M.find(v, id).track, 1);
  assert.equal(M.count(M.removeClip(v, id)), 0);
});
