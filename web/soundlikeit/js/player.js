// One player for two kinds of songs: audio files from the computer (an <audio> element) and YouTube songs (YouTube's own embedded player, loaded only when one is played).
import { nextIndex } from './parse.js';
import { db } from './store.js';

export class Player {
  constructor({ ytHost, onChange, onBlocked }) {
    this.ytHost = ytHost; this.onChange = onChange; this.onBlocked = onBlocked;
    this.queue = []; this.index = -1; this.playing = false; this.pos = 0; this.dur = 0; this.volume = 1; this.shuffle = false; this.repeat = 'off'; this.loading = false;
    this.audio = new Audio(); this.audio.preload = 'auto';
    this.audio.addEventListener('ended', () => this.advance(true));
    this.audio.addEventListener('timeupdate', () => { if (this.kind === 'local') { this.pos = this.audio.currentTime; this.dur = this.audio.duration || this.dur; this.onChange(); } });
    this.audio.addEventListener('play', () => { this.playing = true; this.onChange(); });
    this.audio.addEventListener('pause', () => { if (this.kind === 'local') { this.playing = false; this.onChange(); } });
    this.yt = null; this.ytReady = null; this.kind = null; this.objectUrl = null;
    setInterval(() => this.poll(), 500);
  }
  get song() { return this.queue[this.index] || null; }

  async playQueue(songs, index) { this.queue = songs.slice(); this.index = index; await this.load(); }
  async load() {
    const s = this.song; this.stopEngines();
    if (!s) { this.onChange(); return; }
    this.pos = 0; this.dur = s.dur || 0;
    if (s.local) {
      const blob = await db.get('blobs', s.id);
      if (!blob) { this.onBlocked(s, 'missing'); return this.advance(false); }
      this.kind = 'local'; this.objectUrl = URL.createObjectURL(blob); this.audio.src = this.objectUrl; this.audio.volume = this.volume;
      try { await this.audio.play(); } catch { this.playing = false; }
    } else if (s.device) { this.onBlocked(s, 'phone'); return this.advance(false); }
    else {
      this.kind = 'yt'; this.loading = true; this.onChange();
      const p = await this.ensureYT().catch(() => null);
      if (!p) { this.loading = false; this.onBlocked(s, 'offline'); this.playing = false; this.onChange(); return; }
      this.loading = false; p.loadVideoById(s.videoId); p.setVolume(Math.round(this.volume * 100));
    }
    this.onChange();
  }
  stopEngines() {
    this.audio.pause(); if (this.objectUrl) { URL.revokeObjectURL(this.objectUrl); this.objectUrl = null; } this.audio.removeAttribute('src');
    if (this.yt && this.yt.stopVideo) this.yt.stopVideo();
    this.playing = false;
  }
  ensureYT() {
    if (this.yt) return Promise.resolve(this.yt);
    if (this.ytReady) return this.ytReady;
    this.ytReady = new Promise((res, rej) => {
      const make = () => { this.yt = new window.YT.Player(this.ytHost, { width: '320', height: '180', playerVars: { playsinline: 1, rel: 0, origin: location.origin, enablejsapi: 1 },
        events: { onReady: () => res(this.yt), onError: (e) => this.ytError(e.data), onStateChange: (e) => this.ytState(e.data) } }); };
      if (window.YT && window.YT.Player) return make();
      window.onYouTubeIframeAPIReady = make;
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.onerror = () => { this.ytReady = null; rej(new Error('offline')); };
      document.head.append(sc);
      setTimeout(() => { if (!this.yt) { this.ytReady = null; rej(new Error('timeout')); } }, 15000);
    });
    return this.ytReady;
  }
  ytState(st) { // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering
    if (this.kind !== 'yt') return;
    if (st === 0) this.advance(true);
    else { this.playing = st === 1 || st === 3; if (st === 1 && this.yt.getVideoData) { const d = this.yt.getVideoData(); if (d && d.title && this.song && this.onTitle) this.onTitle(this.song, d.title, d.author); } this.onChange(); }
  }
  ytError(code) { if (this.song) this.onBlocked(this.song, 'yt' + code); this.advance(false); }
  poll() {
    if (this.kind === 'yt' && this.yt && this.yt.getCurrentTime && this.playing) { this.pos = this.yt.getCurrentTime() || 0; this.dur = this.yt.getDuration() || this.dur; this.onChange(); }
  }
  advance(auto) {
    const n = nextIndex(this.index, this.queue.length, { shuffle: this.shuffle, repeat: this.repeat, auto });
    if (n < 0) { this.playing = false; this.stopEngines(); this.onChange(); return; }
    this.index = n; return this.load();
  }
  toggle() {
    if (!this.song) return;
    if (this.kind === 'local') { this.audio.paused ? this.audio.play() : this.audio.pause(); }
    else if (this.yt && this.kind === 'yt') { this.playing ? this.yt.pauseVideo() : this.yt.playVideo(); }
  }
  next() { return this.advance(false); }
  prev() { if (this.pos > 3) return this.seek(0); this.index = Math.max(0, this.index - 1); return this.load(); }
  seek(sec) { this.pos = sec; if (this.kind === 'local') this.audio.currentTime = sec; else if (this.yt && this.yt.seekTo) this.yt.seekTo(sec, true); this.onChange(); }
  setVolume(v) { this.volume = v; this.audio.volume = v; if (this.yt && this.yt.setVolume) this.yt.setVolume(Math.round(v * 100)); }
}
