const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const a = { id: 'a', title: 'A', artist: 'Artist', album: 'Album', demo: true, src: '/a.mp3' };
const b = { ...a, id: 'b', title: 'B', src: '/b.mp3' };
const c = { ...a, id: 'c', title: 'C', src: '/c.mp3' };

class AudioDouble extends EventTarget {
  src = '';
  paused = true;
  ended = false;
  readyState = 0;
  currentTime = 0;
  duration = NaN;
  volume = 1;
  error = null;
  calls = [];

  load() {
    this.calls.push(['load', this.src]);
    this.paused = true;
    this.ended = false;
    this.readyState = 0;
    this.currentTime = 0;
    this.duration = NaN;
    this.error = null;
  }

  removeAttribute(name) {
    if (name === 'src') this.src = '';
  }

  play() {
    this.calls.push(['play', this.src]);
    if (this.playError) return Promise.reject(this.playError);
    this.paused = false;
    return Promise.resolve();
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }

  metadata(duration) {
    this.readyState = 1;
    this.duration = duration;
    this.dispatchEvent(new Event('loadedmetadata'));
  }

  playing() {
    this.dispatchEvent(new Event('playing'));
  }

  time(seconds) {
    this.currentTime = seconds;
    this.dispatchEvent(new Event('timeupdate'));
  }

  finish() {
    this.currentTime = this.duration;
    this.ended = true;
    this.paused = true;
    this.dispatchEvent(new Event('ended'));
  }
}

function fixture(options = {}) {
  const { create } = require('./libertify-player.js');
  const audio = new AudioDouble();
  return { audio, player: create({ audio, ...options }) };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
}

function browserPlayer(platform) {
  const window = Object.assign(new EventTarget(), platform);
  runInNewContext(readFileSync(join(__dirname, 'libertify-player.js'), 'utf8'), { window });
  return window;
}

test('a static source loads and plays in the same gesture, with one audio across views', async () => {
  const updates = [];
  const progress = [];
  const { audio, player } = fixture({ source: track => ({ href: track.src }),
    onChange: value => updates.push(value), onProgress: value => progress.push(value) });
  const playing = player.playQueue([a, b], 0, 'Demo');
  assert.deepEqual(audio.calls, [['load', '/a.mp3'], ['play', '/a.mp3']]);
  await playing;
  audio.metadata(90);
  audio.playing();
  audio.time(12);
  assert.equal(player.getSnapshot().track.id, 'a');
  assert.equal(player.getSnapshot().position, 12);
  assert.equal(player.getSnapshot().queueTitle, 'Demo');
  assert.equal(updates.at(-1).playing, true);
  assert.deepEqual(progress.at(-1), { position: 12, duration: 90 });
  assert.equal(audio.calls.length, 2);
  await player.toggle();
  assert.equal(player.getSnapshot().playing, false);
  await player.toggle();
  assert.deepEqual(audio.calls.at(-1), ['play', '/a.mp3']);
  assert.equal(audio.calls.filter(([call]) => call === 'load').length, 1);
});

test('recents reflect playing events and put each track at the front once', async () => {
  const { audio, player } = fixture();
  const spotifyId = '4cOdK2wGLETKBW3PvgPWqT';
  await player.playQueue([{ ...a, spotifyId }, b]);
  assert.deepEqual(player.getSnapshot().recent, []);
  audio.playing();
  audio.playing();
  assert.deepEqual(player.getSnapshot().recent.map(track => track.id), ['a']);
  assert.equal(player.getSnapshot().recent[0].spotifyId, spotifyId);
  assert.equal(audio.src, '/a.mp3');
  await player.next();
  audio.playing();
  await player.previous();
  audio.playing();
  assert.deepEqual(player.getSnapshot().recent.map(track => track.id), ['a', 'b']);
});

test('a superseded source is aborted and its late result is revoked', async () => {
  const pending = deferred();
  let signal;
  let revoked = 0;
  const { audio, player } = fixture({ source(track, requestSignal) {
    if (track.id === 'b') return { href: track.src };
    signal = requestSignal;
    return pending.promise;
  } });
  const first = player.playQueue([a, b]);
  assert.equal(player.getSnapshot().loading, true);
  await player.next();
  assert.equal(signal.aborted, true);
  pending.resolve({ href: 'blob:obsolete', revoke: () => revoked++ });
  await first;
  assert.equal(revoked, 1);
  assert.equal(audio.src, '/b.mp3');
  assert.deepEqual(audio.calls, [['load', '/b.mp3'], ['play', '/b.mp3']]);
});

test('toggling during resolution cancels the request and allows retry', async () => {
  const pending = deferred();
  let signal;
  let attempts = 0;
  const { audio, player } = fixture({ source(track, requestSignal) {
    signal = requestSignal;
    return ++attempts === 1 ? pending.promise : { href: track.src };
  } });
  const first = player.playQueue([a]);
  player.toggle();
  assert.equal(signal.aborted, true);
  pending.reject(new Error('obsolete request'));
  await first;
  assert.equal(player.getSnapshot().error, null);
  assert.equal(player.getSnapshot().loading, false);
  await player.toggle();
  assert.equal(audio.src, '/a.mp3');
});

test('a gesture rejection keeps an authenticated Blob installed for the next tap', async () => {
  let requests = 0;
  const { audio, player } = fixture({ source: async () => {
    requests++;
    return new Blob(['music'], { type: 'audio/mpeg' });
  } });
  audio.playError = new DOMException('Tap to play', 'NotAllowedError');
  await player.playQueue([{ ...a, demo: false, src: undefined }]);
  const href = audio.src;
  assert.match(href, /^blob:/);
  assert.equal(player.getSnapshot().needsGesture, true);
  assert.deepEqual(player.getSnapshot().recent, []);
  audio.playError = null;
  const retry = player.toggle();
  assert.deepEqual(audio.calls.at(-1), ['play', href]);
  await retry;
  audio.playing();
  assert.equal(requests, 1);
  assert.equal(player.getSnapshot().needsGesture, false);
  assert.equal(player.getSnapshot().playing, true);
  assert.equal(await (await fetch(href)).text(), 'music');
  player.destroy();
  assert.equal(audio.src, '');
  await assert.rejects(fetch(href));
});

test('the browser global can play a Blob when object URLs and play promises are unavailable', async () => {
  const dataUrl = 'data:audio/mpeg;base64,bXVzaWM=';
  class FileReader {
    async readAsDataURL(blob) {
      assert.equal(await blob.text(), 'music');
      this.result = dataUrl;
      this.onload();
    }
  }
  const window = browserPlayer({ Blob, FileReader });
  const audio = new AudioDouble();
  audio.play = () => { audio.paused = false; };
  const player = window.LibertifyPlayer.create({ audio, source: () => new Blob(['music']) });
  await player.playQueue([a]);
  assert.equal(audio.src, dataUrl);
  audio.playing();
  assert.equal(player.getSnapshot().playing, true);
});

test('a superseded play rejection leaves the new track status alone', async () => {
  const { audio, player } = fixture();
  const play = audio.play.bind(audio);
  const pending = deferred();
  audio.play = () => audio.src === '/a.mp3' ? pending.promise : play();
  const first = player.playQueue([a, b]);
  await player.next();
  audio.playing();
  pending.reject(new DOMException('obsolete', 'NotAllowedError'));
  await first;
  assert.equal(player.getSnapshot().track.id, 'b');
  assert.equal(player.getSnapshot().playing, true);
  assert.equal(player.getSnapshot().needsGesture, false);
});

test('restores user-scoped library, queue flags and position on demand', async () => {
  const storage = memoryStorage();
  const user = { storage, key: 'libertify:42' };
  const first = fixture(user);
  await first.player.playQueue([a, b, c], 1, 'Favorites');
  first.audio.metadata(120);
  first.audio.playing();
  first.audio.time(26.5);
  first.player.setVolume(0.35);
  first.player.toggleShuffle();
  first.player.cycleRepeat();
  first.player.toggleFavorite(a);
  first.player.togglePlaylist(42);
  first.player.destroy();

  const other = fixture({ storage, key: 'libertify:99' });
  assert.equal(other.player.getSnapshot().track, null);
  assert.deepEqual(other.player.getSnapshot().playlistIds, []);

  const { audio, player } = fixture(user);
  const state = player.getSnapshot();
  assert.equal(state.track.id, 'b');
  assert.equal(state.queueIndex, 1);
  assert.deepEqual(state.queue.map(track => track.id), ['a', 'b', 'c']);
  assert.equal(state.queueTitle, 'Favorites');
  assert.equal(state.position, 26.5);
  assert.equal(state.playing, false);
  assert.equal(audio.volume, 0.35);
  assert.equal(state.shuffle, true);
  assert.equal(state.repeat, 'all');
  assert.deepEqual(state.favorites.map(track => track.id), ['a']);
  assert.deepEqual(state.recent.map(track => track.id), ['b']);
  assert.deepEqual(state.playlistIds, [42]);
  assert.deepEqual(audio.calls, []);
  await player.toggle();
  assert.equal(audio.src, '/b.mp3');
  audio.metadata(120);
  assert.equal(audio.currentTime, 26.5);
  player.seek(999);
  assert.equal(audio.currentTime, 120);
  player.toggleFavorite(a);
  player.togglePlaylist('42');
  assert.deepEqual(player.getSnapshot().favorites, []);
  assert.deepEqual(player.getSnapshot().playlistIds, []);
});

test('pagehide saves the latest subsecond position while leaving audio playing', async () => {
  const window = browserPlayer({ localStorage: memoryStorage() });
  const audio = new AudioDouble();
  const player = window.LibertifyPlayer.create({ audio, key: 'libertify:42' });
  await player.playQueue([a]);
  audio.metadata(120);
  audio.playing();
  audio.time(10.1);
  audio.time(10.8);
  window.dispatchEvent(new Event('pagehide'));
  const reopened = window.LibertifyPlayer.create({ audio: new AudioDouble(), key: 'libertify:42' });
  assert.equal(reopened.getSnapshot().position, 10.8);
  assert.equal(audio.paused, false);
});

test('shuffle visits each queue item once and supports backtracking', async () => {
  const { player } = fixture();
  player.toggleShuffle();
  await player.playQueue([a, b, c], 1);
  const first = player.getSnapshot().track.id;
  await player.next();
  const second = player.getSnapshot().track.id;
  await player.next();
  const third = player.getSnapshot().track.id;
  assert.equal(first, 'b');
  assert.equal(new Set([first, second, third]).size, 3);
  await player.next();
  assert.equal(player.getSnapshot().track.id, third);
  await player.previous();
  assert.equal(player.getSnapshot().track.id, second);
});

test('ended advances the queue, wraps for repeat all, and restarts for repeat one', async () => {
  const { audio, player } = fixture();
  await player.playQueue([a, b]);
  audio.metadata(10);
  audio.finish();
  assert.equal(player.getSnapshot().track.id, 'b');
  audio.metadata(10);
  audio.finish();
  assert.equal(player.getSnapshot().playing, false);
  assert.equal(player.getSnapshot().position, 0);
  assert.equal(player.cycleRepeat(), 'all');
  await player.toggle();
  audio.finish();
  assert.equal(player.getSnapshot().track.id, 'a');
  assert.equal(player.cycleRepeat(), 'one');
  audio.metadata(10);
  audio.finish();
  assert.equal(player.getSnapshot().track.id, 'a');
  assert.equal(audio.currentTime, 0);
  assert.deepEqual(audio.calls.at(-1), ['play', '/a.mp3']);
  await player.next();
  assert.equal(player.getSnapshot().track.id, 'b');
  assert.equal(player.cycleRepeat(), 'off');
});

test('storage denial and unsupported media leave the player usable', async () => {
  const storage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const { audio, player } = fixture({ storage, key: 'locked', source: track => ({ href: track.src }) });
  audio.playError = new DOMException('Unsupported media', 'NotSupportedError');
  await player.playQueue([a]);
  assert.equal(player.getSnapshot().needsGesture, false);
  assert.match(player.getSnapshot().error, /Unsupported media/);
  player.setVolume(1.5);
  assert.equal(player.getSnapshot().volume, 1);
  audio.playError = null;
  await player.toggle();
  audio.playing();
  assert.equal(player.getSnapshot().error, null);
  assert.equal(player.getSnapshot().playing, true);
});
