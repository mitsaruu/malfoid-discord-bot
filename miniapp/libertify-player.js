(function (root) {
  'use strict';

  const repeatModes = ['off', 'all', 'one'];
  const recentLimit = 50;
  const trackFields = ['title', 'artist', 'album', 'cover', 'art', 'duration', 'demo', 'src', 'spotifyId'];
  const validId = id => (typeof id === 'string' && id.length > 0) || Number.isFinite(id);
  const sameId = (a, b) => String(a) === String(b);
  const nonnegative = value => Number.isFinite(value) ? Math.max(0, value) : 0;
  const clampVolume = value => Math.min(1, Math.max(0, value));

  function copyTrack(track) {
    if (!track || !validId(track.id)) return null;
    const copy = { id: track.id };
    for (const field of trackFields) {
      if (track[field] !== undefined) copy[field] = track[field];
    }
    return copy;
  }

  function trackList(value) {
    return Array.isArray(value) ? value.map(copyTrack).filter(Boolean) : [];
  }

  function shuffleOrder(length, current) {
    const remaining = Array.from({ length }, (_, index) => index).filter(index => index !== current);
    for (let index = remaining.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [remaining[index], remaining[other]] = [remaining[other], remaining[index]];
    }
    return [current, ...remaining];
  }

  function restore(storage, key) {
    try {
      return (key && JSON.parse(storage?.getItem(key))) || {};
    } catch {
      return {};
    }
  }

  function release(source) {
    try {
      source?.revoke?.();
    } catch {
      // The old source is already detached, even if its cleanup fails.
    }
  }

  function readBlob(blob) {
    const urls = [root.URL, root.webkitURL].find(api =>
      typeof api?.createObjectURL === 'function' && typeof api?.revokeObjectURL === 'function');
    if (urls) {
      const href = urls.createObjectURL(blob);
      return { href, revoke: () => urls.revokeObjectURL(href) };
    }
    return new Promise((resolve, reject) => {
      const reader = new root.FileReader();
      reader.onload = () => resolve({ href: reader.result });
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  // One engine owns the supplied audio element until destroy(). Keep it alive across UI views.
  function create({ audio, source = track => ({ href: track.src }), storage, key, onChange, onProgress }) {
    if (storage === undefined && key) {
      try { storage = root.localStorage; } catch { /* Storage may be unavailable in a web view. */ }
    }
    const stored = restore(storage, key);
    let queue = trackList(stored.queue);
    let queueIndex = Number.isInteger(stored.queueIndex) && queue[stored.queueIndex] ? stored.queueIndex : 0;
    let queueTitle = typeof stored.queueTitle === 'string' ? stored.queueTitle : '';
    let shuffle = stored.shuffle === true;
    let order = [];
    if (shuffle && queue.length) {
      const savedOrder = stored.order;
      order = Array.isArray(savedOrder) && savedOrder.length === queue.length &&
        new Set(savedOrder).size === queue.length && savedOrder.every(index => Number.isInteger(index) && queue[index])
        ? savedOrder : shuffleOrder(queue.length, queueIndex);
    }
    let repeat = repeatModes.includes(stored.repeat) ? stored.repeat : 'off';
    let favorites = trackList(stored.favorites);
    let playlistIds = Array.isArray(stored.playlistIds) ? stored.playlistIds.filter(validId) : [];
    let recent = trackList(stored.recent).slice(0, recentLimit);
    let volume = Number.isFinite(stored.volume) ? clampVolume(stored.volume) : 1;
    let position = queue.length ? nonnegative(stored.position) : 0;
    let lastSavedSecond = Math.floor(position);
    let duration = 0;
    let playing = false;
    let loading = false;
    let needsGesture = false;
    let error = null;
    let session = null;
    let playVersion = 0;
    let destroyed = false;
    audio.volume = volume;

    function persist() {
      try {
        if (key && storage) {
          const state = { queue, queueIndex, queueTitle, position, volume, shuffle, order, repeat,
            favorites, playlistIds, recent };
          // Object URLs only work in the document that created them.
          storage.setItem(key, JSON.stringify(state, (name, value) =>
            (name === 'src' || name === 'cover') && typeof value === 'string' && value.startsWith('blob:')
              ? undefined : value));
        }
      } catch {
        // Playback can continue without persistence.
      }
      lastSavedSecond = Math.floor(position);
    }

    function getSnapshot() {
      return {
        track: copyTrack(queue[queueIndex]), queue: trackList(queue), queueIndex: queue.length ? queueIndex : -1,
        queueTitle, playing, loading, position, duration, volume, shuffle, repeat, favorites: trackList(favorites),
        playlistIds: [...playlistIds], recent: trackList(recent), error, needsGesture,
      };
    }

    function notify() {
      if (onChange) onChange(getSnapshot());
    }

    function progress() {
      onProgress?.({ position, duration });
    }

    function detach() {
      const previous = session;
      session = null;
      playVersion++;
      previous?.controller?.abort();
      if (previous?.source) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        release(previous.source);
      }
    }

    function fail(cause) {
      playing = false;
      loading = false;
      needsGesture = cause?.name === 'NotAllowedError';
      error = needsGesture ? null : cause?.message || 'Unable to play this track.';
      notify();
      return false;
    }

    async function playLoaded(request) {
      const version = ++playVersion;
      loading = true;
      needsGesture = false;
      error = null;
      try {
        const started = audio.play();
        notify();
        // Older web views return undefined. The playing event still confirms playback.
        if (started && typeof started.then === 'function') await started;
      } catch (cause) {
        if (session === request && version === playVersion) return fail(cause);
        return false;
      }
      return session === request && version === playVersion;
    }

    async function loadTrack(track) {
      const controller = typeof root.AbortController === 'function' ? new root.AbortController() : null;
      const request = { controller, source: null, seekTo: position || null };
      session = request;
      loading = true;
      error = null;
      needsGesture = false;
      let resolved;
      try {
        resolved = source(copyTrack(track), controller?.signal);
        // Await only asynchronous sources so static media starts within the click gesture.
        if (resolved && typeof resolved.then === 'function') {
          notify();
          resolved = await resolved;
        }
        if (session === request && typeof root.Blob === 'function' && resolved instanceof root.Blob) {
          resolved = readBlob(resolved);
          if (typeof resolved.then === 'function') {
            notify();
            resolved = await resolved;
          }
        }
        if (session !== request) {
          release(resolved);
          return false;
        }
        if (typeof resolved?.href !== 'string' || !resolved.href) throw new Error('No audio source is available.');
        request.source = resolved;
        audio.src = resolved.href;
        audio.load();
      } catch (cause) {
        if (session !== request) return false;
        detach();
        if (!request.source) release(resolved);
        return fail(cause);
      }
      return playLoaded(request);
    }

    function select(index) {
      detach();
      queueIndex = index;
      position = 0;
      duration = 0;
      playing = false;
      const started = loadTrack(queue[index]);
      persist();
      progress();
      return started;
    }

    function playQueue(tracks, startIndex = 0, title = '') {
      const items = trackList(tracks);
      if (destroyed || !items.length || !Number.isInteger(startIndex) || !items[startIndex]) return false;
      queue = items;
      queueTitle = typeof title === 'string' ? title : '';
      order = shuffle ? shuffleOrder(queue.length, startIndex) : [];
      return select(startIndex);
    }

    function pause() {
      playVersion++;
      playing = false;
      loading = false;
      if (session?.source) {
        updatePosition();
        audio.pause();
      } else {
        detach();
      }
      persist();
      notify();
      return false;
    }

    function toggle() {
      if (destroyed || !queue.length) return false;
      if (playing || loading) return pause();
      if (session?.source) return playLoaded(session);
      return loadTrack(queue[queueIndex]);
    }

    function adjacent(step) {
      const cursor = shuffle ? order.indexOf(queueIndex) : queueIndex;
      let next = cursor + step;
      if (next < 0 || next >= queue.length) {
        if (repeat !== 'all') return -1;
        next = (next + queue.length) % queue.length;
      }
      return shuffle ? order[next] : next;
    }

    function next() {
      if (destroyed || !queue.length) return false;
      const index = adjacent(1);
      return index === -1 ? false : select(index);
    }

    function previous() {
      if (destroyed || !queue.length) return false;
      const index = adjacent(-1);
      if (position > 3 || index === -1) return seek(0);
      return select(index);
    }

    function applySeek() {
      if (!session?.source || session.seekTo === null || audio.readyState < 1) return;
      try {
        audio.currentTime = session.seekTo;
        session.seekTo = null;
      } catch {
        // Some media cannot seek until a later readiness event.
      }
    }

    function seek(seconds) {
      if (destroyed || !queue.length || !Number.isFinite(seconds)) return false;
      position = Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds);
      if (session) session.seekTo = position;
      applySeek();
      persist();
      progress();
      return true;
    }

    function setVolume(value) {
      if (destroyed || !Number.isFinite(value)) return volume;
      volume = clampVolume(value);
      audio.volume = volume;
      persist();
      notify();
      return volume;
    }

    function toggleShuffle() {
      if (destroyed) return shuffle;
      shuffle = !shuffle;
      order = shuffle && queue.length ? shuffleOrder(queue.length, queueIndex) : [];
      persist();
      notify();
      return shuffle;
    }

    function cycleRepeat() {
      if (destroyed) return repeat;
      repeat = repeatModes[(repeatModes.indexOf(repeat) + 1) % repeatModes.length];
      persist();
      notify();
      return repeat;
    }

    function toggleFavorite(track) {
      const item = copyTrack(track);
      if (destroyed || !item) return false;
      const add = !favorites.some(other => sameId(other.id, item.id));
      favorites = add ? [item, ...favorites] : favorites.filter(other => !sameId(other.id, item.id));
      persist();
      notify();
      return add;
    }

    function togglePlaylist(id) {
      if (destroyed || !validId(id)) return false;
      const add = !playlistIds.some(other => sameId(other, id));
      playlistIds = add ? [id, ...playlistIds] : playlistIds.filter(other => !sameId(other, id));
      persist();
      notify();
      return add;
    }

    function updatePosition() {
      if (session?.source && session.seekTo === null && audio.readyState >= 1) {
        position = nonnegative(audio.currentTime);
      }
    }

    function savePosition() {
      updatePosition();
      persist();
    }

    const listeners = {
      playing() {
        if (!session?.source || audio.paused || audio.ended || playing) return;
        playing = true;
        loading = false;
        needsGesture = false;
        error = null;
        const track = queue[queueIndex];
        recent = [track, ...recent.filter(item => !sameId(item.id, track.id))].slice(0, recentLimit);
        persist();
        notify();
      },
      pause() {
        if (!session?.source || !audio.paused || audio.ended || (!playing && !loading)) return;
        pause();
      },
      timeupdate() {
        if (!session?.source) return;
        updatePosition();
        if (Math.floor(position) !== lastSavedSecond) persist();
        progress();
      },
      loadedmetadata() {
        if (!session?.source || audio.readyState < 1) return;
        duration = nonnegative(audio.duration);
        if (session.seekTo !== null && duration > 0) {
          position = session.seekTo = Math.min(session.seekTo, duration);
        }
        applySeek();
        progress();
      },
      loadeddata() { listeners.loadedmetadata(); },
      durationchange() { listeners.loadedmetadata(); },
      ended() {
        if (!session?.source || !audio.ended) return;
        playing = false;
        loading = false;
        if (repeat === 'one') {
          seek(0);
          playLoaded(session);
        } else if (adjacent(1) !== -1) {
          next();
        } else {
          seek(0);
          notify();
        }
      },
      error() {
        if (!session?.source || !audio.error) return;
        const cause = audio.error;
        updatePosition();
        detach();
        persist();
        fail(cause);
      },
    };
    for (const [event, listener] of Object.entries(listeners)) audio.addEventListener(event, listener);
    if (storage && key) root.addEventListener?.('pagehide', savePosition);

    function destroy() {
      if (destroyed) return;
      savePosition();
      destroyed = true;
      for (const [event, listener] of Object.entries(listeners)) audio.removeEventListener(event, listener);
      if (storage && key) root.removeEventListener?.('pagehide', savePosition);
      detach();
      playing = false;
      loading = false;
    }

    return { getSnapshot, playQueue, toggle, next, previous, seek, setVolume, toggleShuffle,
      cycleRepeat, toggleFavorite, togglePlaylist, destroy };
  }

  const api = { create };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LibertifyPlayer = api;
})(typeof window === 'object' ? window : globalThis);
