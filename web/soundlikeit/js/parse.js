// Pure helpers (no DOM): YouTube links, the Android app's backup file, search, time. Unit-tested in tests/unit/soundlikeit.test.js.

const ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character YouTube video id from a link or a bare id, or null. */
export function parseYouTubeId(text) {
  const s = String(text || '').trim();
  if (ID.test(s)) return s;
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
  if (host === 'youtu.be') { const id = u.pathname.split('/')[1]; return ID.test(id || '') ? id : null; }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = u.searchParams.get('v'); if (ID.test(v || '')) return v;
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/); if (m) return m[1];
  }
  return null;
}

const unesc = (s) => s.replace(/%0D/g, '\r').replace(/%0A/g, '\n').replace(/%7C/g, '|').replace(/%25/g, '%');

/** The songs and playlists of the Android app's library text ("OSMLIB|n" + one line per record). Broken lines are skipped. */
export function parseLibrary(text) {
  const lines = String(text || '').split('\n');
  if (!lines[0] || !lines[0].startsWith('OSMLIB|')) return null;
  const songs = [], playlists = [], folders = [], extras = new Map();
  for (const line of lines.slice(1)) {
    const p = line.split('|');
    try {
      if (p[0] === 'X' && p.length === 10) extras.set(unesc(p[1]), { thumb: unesc(p[4]) });
      else if (p[0] === 'F' && p.length === 3) folders.push({ id: unesc(p[1]), name: unesc(p[2]) });
      else if (p[0] === 'P' && p.length === 7) playlists.push({ id: 'pl:' + unesc(p[1]), name: unesc(p[2]), ids: p[6].split(',').filter(Boolean).map(unesc), createdAt: Number(p[3]) || 0 });
      else if (p[0] === 'S' && (p.length === 11 || p.length === 14 || p.length === 16)) {
        const videoId = unesc(p[1]); const device = p.length === 16 && p[14] === '1';
        songs.push({ id: (device ? 'file:' : 'yt:') + videoId, videoId, device, title: unesc(p[4]) || unesc(p[2]), artist: unesc(p[3]), dur: Number(p[5]) || 0, added: Number(p[6]) || 0, lastPlayed: Number(p[7]) || 0, plays: Number(p[8]) || 0, fav: p[9] === '1', fromApp: true });
      }
    } catch { /* skip a damaged line */ }
  }
  songs.forEach((s) => { const x = extras.get(s.videoId); if (x) s.thumb = x.thumb; });
  return { songs, playlists, folders };
}

/** A backup file of the Android app ("OSMBAK|1|..." with length-prefixed sections), or a bare library file, or this web app's own export. Null when it is none of them. */
export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > 20_000_000) return null;
  if (text.startsWith('OSMLIB|')) return parseLibrary(text);
  if (text.startsWith('{')) { try { const j = JSON.parse(text); if (j && j.format === 'soundlikeit-web' && Array.isArray(j.songs)) return { songs: j.songs.filter((s) => s && s.id), playlists: Array.isArray(j.playlists) ? j.playlists : [], folders: [] }; } catch { /* fall through */ } return null; }
  if (!text.startsWith('OSMBAK|1|')) return null;
  const nl = text.indexOf('\n'); if (nl < 0) return null;
  let i = nl + 1;
  while (i < text.length) {
    if (!text.startsWith('@@', i)) return null;
    const end = text.indexOf('\n', i); if (end < 0) return null;
    const [name, len] = text.slice(i + 2, end).split('|'); const n = Number(len);
    if (!Number.isInteger(n) || n < 0) return null;
    const body = text.slice(end + 1, end + 1 + n);
    if (name === 'library') return parseLibrary(body);
    i = end + 1 + n + 1;
  }
  return null;
}

export function exportJson(songs, playlists) {
  return JSON.stringify({ format: 'soundlikeit-web', version: 1, songs: songs.filter((s) => !s.local), playlists }, null, 1);
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0591-\u05C7\u0300-\u036f]/g, '');
export function searchSongs(songs, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return songs;
  return songs.filter((s) => { const t = norm(s.title + ' ' + s.artist); return words.every((w) => t.includes(w)); });
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** The next index in a queue: shuffle picks another song, repeat 'all' wraps, 'one' stays. Returns -1 at the end. */
export function nextIndex(i, n, { shuffle = false, repeat = 'off', auto = false, rnd = Math.random } = {}) {
  if (n <= 0) return -1;
  if (auto && repeat === 'one') return i;
  if (shuffle && n > 1) { let j = i; while (j === i) j = Math.floor(rnd() * n); return j; }
  if (i + 1 < n) return i + 1;
  return repeat === 'all' ? 0 : -1;
}
