import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseYouTubeId, parseLibrary, parseBackup, exportJson, searchSongs, fmtTime, nextIndex } from '../../web/soundlikeit/js/parse.js';
import { STR, makeT } from '../../web/soundlikeit/js/i18n.js';

const LIB = ['OSMLIB|1', 'F|f1|Rock', 'S|abcDEFghiJK|Song|Artist|My%7Ctitle|215|1|2|3|1|x', 'P|p1|Road|5|a|b|abcDEFghiJK', 'S|broken'].join('\n');

test('YouTube links of every common shape give the id, junk gives null', () => {
  const id = 'dQw4w9WgXcQ';
  for (const u of [id, `https://youtu.be/${id}`, `https://www.youtube.com/watch?v=${id}&t=3`, `https://m.youtube.com/watch?v=${id}`, `https://music.youtube.com/watch?v=${id}`, `youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`]) assert.equal(parseYouTubeId(u), id, u);
  for (const u of ['', 'hello', 'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/short', null]) assert.equal(parseYouTubeId(u), null, String(u));
});

test('library text: songs, playlists, escapes and damaged lines', () => {
  const r = parseLibrary(LIB);
  assert.equal(r.folders.length, 1);
  assert.equal(r.playlists.length, 1); assert.deepEqual(r.playlists[0].ids, ['abcDEFghiJK']);
  assert.equal(r.songs.length, 1); assert.equal(r.songs[0].title, 'My|title'); assert.equal(r.songs[0].fav, true);
  assert.equal(parseLibrary('nope'), null);
});

test('backup files: wrapped, bare, web export, and garbage', () => {
  const wrapped = `OSMBAK|1|x\n@@prefs|3\nabc\n@@library|${LIB.length}\n${LIB}\n`;
  assert.equal(parseBackup(wrapped).songs.length, 1);
  assert.equal(parseBackup(LIB).songs.length, 1);
  const back = parseBackup(exportJson([{ id: 'yt:a', title: 'T' }, { id: 'local:1', local: true }], []));
  assert.deepEqual(back.songs.map((s) => s.id), ['yt:a']);
  for (const bad of ['', '{', '{"a":1}', 'OSMBAK|1|x\n@@library|99\nshort', 5, null]) assert.equal(parseBackup(bad), null, String(bad));
});

test('search ignores case and Hebrew niqqud; time and queue helpers', () => {
  const songs = [{ title: 'שִׁיר יפה', artist: 'א' }, { title: 'Other', artist: 'Band' }];
  assert.equal(searchSongs(songs, 'שיר').length, 1); assert.equal(searchSongs(songs, 'BAND oth').length, 1); assert.equal(searchSongs(songs, '').length, 2);
  assert.equal(fmtTime(65), '1:05'); assert.equal(fmtTime(3725), '1:02:05'); assert.equal(fmtTime(-3), '0:00'); assert.equal(fmtTime(NaN), '0:00');
  assert.equal(nextIndex(0, 3, {}), 1); assert.equal(nextIndex(2, 3, {}), -1); assert.equal(nextIndex(2, 3, { repeat: 'all' }), 0);
  assert.equal(nextIndex(1, 3, { repeat: 'one', auto: true }), 1); assert.equal(nextIndex(0, 0, {}), -1);
  assert.notEqual(nextIndex(1, 5, { shuffle: true, rnd: () => 0.5 }), 1);
});

test('Hebrew and English strings have the same keys and placeholders', () => {
  assert.deepEqual(Object.keys(STR.he).sort(), Object.keys(STR.en).sort());
  for (const k of Object.keys(STR.he)) assert.deepEqual((STR.he[k].match(/\{\d\}/g) || []).sort(), (STR.en[k].match(/\{\d\}/g) || []).sort(), k);
  assert.equal(makeT(() => 'en')('nonexistent_key'), 'nonexistent_key');
});

test('the web app ships its installable files and the catalog links it', () => {
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']) assert.ok(existsSync(`web/soundlikeit/${f}`), f);
  const m = JSON.parse(readFileSync('web/soundlikeit/manifest.webmanifest', 'utf8')); assert.equal(m.display, 'standalone'); assert.ok(m.icons.length >= 3);
  const app = JSON.parse(readFileSync('web/data/apps.json', 'utf8')).apps.find((a) => a.id === 'os-music');
  assert.equal(app.links.web, 'https://ohadsam.github.io/os_app_store/soundlikeit/'); assert.ok(app.platforms.includes('pwa') && app.platforms.includes('android'));
  assert.match(readFileSync('web/soundlikeit/index.html', 'utf8'), /connect-src 'self'/);
});
