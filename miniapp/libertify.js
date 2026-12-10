"use strict";

const Libertify = (() => {
  const icons = {
    music: "M9 18V5l12-3v13M9 18c0 1.7-1.6 3-3.5 3S2 19.7 2 18s1.6-3 3.5-3 3.5 1.3 3.5 3Zm12-3c0 1.7-1.6 3-3.5 3S14 16.7 14 15s1.6-3 3.5-3 3.5 1.3 3.5 3Z",
    home: "m3 11 9-8 9 8v9h-6v-6H9v6H3z",
    library: "M4 4v16M9 4v16m5-16 6 16",
    search: "M21 21l-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
    menu: "M4 6h16M4 12h16M4 18h16",
    play: "m8 5 11 7-11 7z",
    pause: "M8 5h2v14H8zM14 5h2v14h-2z",
    next: "m5 5 11 7-11 7zm13 0v14",
    previous: "m19 5-11 7 11 7zM6 5v14",
    shuffle: "M3 6h3c4 0 8 12 12 12h3m-4-4 4 4-4 4M3 18h3c1 0 2.2-1 3.4-2.5M15 7.5C16 6.5 17 6 18 6h3m-4-4 4 4-4 4",
    repeat: "m17 2 4 4-4 4m4-4H7a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h14a4 4 0 0 0 4-4v-1",
    heart: "M12 21 4 13C-1 7 6 1 12 7c6-6 13 0 8 6z",
    queue: "M3 5h18M3 10h18M3 15h12m2 0 4 3-4 3z",
    volume: "M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
    down: "m5 9 7 7 7-7",
    close: "m6 6 12 12M18 6 6 18",
    plus: "M12 5v14M5 12h14",
    people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-2-10a4 4 0 0 1 0 8M13 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    link: "M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2",
    history: "M3 11a9 9 0 1 1 3 8M3 5v6h6m3-4v5l3 2",
    right: "m9 6 6 6-6 6",
  };

  const palettes = ["#443489", "#934360", "#233d8d", "#42556e", "#60402d", "#235773"];
  const demoTracks = [
    ["tide", "Neon Tides", "Astra Vale", "Ночные волны", 0],
    ["dawn", "Golden Hour", "Lumen Fields", "На рассвете", 1],
    ["city", "City Lights", "Rivermoor", "Ночные волны", 2],
    ["cloud", "Silent Skies", "Noire Lake", "Тихие небеса", 3],
  ].map(([file, title, artist, album, art]) => ({
    id: "demo:" + file, title, artist, album, art, demo: true, src: "static/libertify/" + file + ".mp3",
  }));
  const demoPlaylists = [
    { id: "demo:waves", title: "Ночные волны", description: "Атмосферная электроника, мечтательные мелодии и глубокие ночные ритмы.", art: 0, trackIds: ["demo:tide", "demo:city", "demo:cloud"] },
    { id: "demo:neon", title: "Синтвейв", description: "Astra Vale · Rivermoor", art: 2, trackIds: ["demo:city", "demo:tide"] },
    { id: "demo:morning", title: "Лёгкое утро", description: "Lumen Fields · Astra Vale", art: 5, trackIds: ["demo:dawn", "demo:tide"] },
    { id: "demo:quiet", title: "Вечер у костра", description: "Noire Lake · Lumen Fields", art: 4, trackIds: ["demo:cloud", "demo:dawn"] },
  ];
  const genres = [
    ["Хип-хоп", "hip hop", 2], ["Электроника", "electronic", 0], ["Рок", "rock", 1],
    ["Лоу-фай", "lo-fi", 3], ["Для фокуса", "focus instrumental", 4], ["Чилл", "chill", 5],
  ];

  function rememberQuery(history, query) {
    const term = query.trim().slice(0, 160);
    if (!term) return history;
    return [term, ...history.filter(item => item.toLocaleLowerCase() !== term.toLocaleLowerCase())].slice(0, 12);
  }

  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
  }

  function formatTime(seconds) {
    const whole = Math.floor(Number.isFinite(seconds) ? Math.max(0, seconds) : 0);
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
  }

  function artIndex(item) {
    if (Number.isInteger(item?.art) && item.art >= 0 && item.art < palettes.length) return item.art;
    return [...String(item?.id ?? "")].reduce((total, char) => total + char.codePointAt(0), 0) % palettes.length;
  }

  function catalogSearch(tracks, playlists, query) {
    const normalize = text => String(text ?? "").toLocaleLowerCase("ru").replaceAll("ё", "е").normalize("NFKC");
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
    const matches = fields => {
      const content = normalize(fields.join(" "));
      return terms.every(term => content.includes(term));
    };
    return {
      tracks: tracks.filter(track => matches([track.title, track.artist, track.album])),
      playlists: playlists.filter(playlist => matches([playlist.title, playlist.description])),
    };
  }

  function spotifyTrackId(value) {
    try {
      const url = new URL(value.trim());
      if (url.origin !== "https://open.spotify.com" || url.username || url.password) return null;
      return url.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?track\/([a-zA-Z0-9]{22})\/?$/)?.[1] ?? null;
    } catch {
      return null;
    }
  }

  function mount({ root, request, mutate, audio: loadAudio, openExternal, profile, storageKey }) {
    const find = name => root.querySelector("[data-lib-" + name + "]");
    const all = name => [...root.querySelectorAll("[data-lib-" + name + "]")];
    for (const item of all("icon")) item.innerHTML = icon(item.dataset.libIcon);
    const playerBox = find("player");
    const now = find("now");
    const nowBody = find("now-body");
    const queueBox = find("queue");
    const content = find("content");
    const playerAudio = find("audio");
    const sheet = find("sheet");
    const status = find("status");
    const searchFields = all("search").map(form => form.elements.query);
    const connection = new AbortController();
    const controls = root.querySelector(".lib-header");

    let tracks = [];
    let playlists = [];
    let customTracks = [];
    let customPlaylists = [];
    let libraryFilter = "all";
    let librarySort = "recent";
    let playlistBusy = false;
    let selection = "home";
    let query = "";
    let catalogStatus = "";
    let catalogueLoaded = false;
    let catalogueRequest;
    let spotifyIds = new Map();
    let spotifyPreview;
    let spotifySearch;
    let currentTrack;
    let state;
    let returnFocus;
    let queueFocus;
    let disconnected = false;
    let showProfile = Boolean(profile);

    function source(track, signal) {
      if (track.demo) return { href: track.src };
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(100000)]);
      return loadAudio("api/libertify/audio/" + encodeURIComponent(track.id), timeout);
    }

    let storage;
    try { storage = globalThis.localStorage; } catch { /* Optional. */ }
    const historyKey = storageKey && storageKey + ":search";
    let searchHistory = [];
    if (historyKey) {
      try {
        const saved = JSON.parse(storage?.getItem(historyKey) || "[]");
        if (Array.isArray(saved)) searchHistory = saved.filter(item => typeof item === "string").slice(0, 12);
      } catch { /* The search field works without persistence. */ }
    }
    function saveHistory(next) {
      searchHistory = next;
      if (historyKey) {
        try { storage?.setItem(historyKey, JSON.stringify(next)); } catch { /* Optional. */ }
      }
    }
    const player = LibertifyPlayer.create({
      audio: playerAudio,
      source,
      storage,
      key: storageKey,
      onChange: value => { state = value; render(); },
      onProgress: renderProgress,
    });
    state = player.getSnapshot();

    function node(tag, className, text) {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (text) element.textContent = text;
      return element;
    }

    function artwork(item, element = node("div", "lib-cover")) {
      const index = artIndex(item);
      element.classList.toggle("lib-atlas", Boolean(item) && !item.cover);
      element.style.setProperty("--lib-x", (index % 3) * 50 + "%");
      element.style.setProperty("--lib-y", Math.floor(index / 3) * 100 + "%");
      element.style.removeProperty("--lib-image");
      if (typeof item?.cover === "string" && /^static\/libertify\/[a-z0-9-]+\.(webp|jpg|png)$/i.test(item.cover)) {
        element.style.setProperty("--lib-image", 'url("' + item.cover + '")');
      } else if (item?.cover) {
        element.classList.add("lib-atlas");
      }
      element.setAttribute("aria-hidden", "true");
      if (item?.spotifyId) {
        element.classList.add("lib-atlas");
        const image = node("img", "lib-spotify-cover");
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = () => image.remove();
        image.src = "api/libertify/spotify-cover/" + encodeURIComponent(item.spotifyId);
        element.append(image);
      }
      return element;
    }

    function withSpotify(item) {
      const id = spotifyIds.get(item.id) || item.spotifyId;
      return /^[a-z0-9]{22}$/i.test(id || "") ? { ...item, spotifyId: id } : item;
    }

    function spotifyLink(id, kind = "track") {
      if (!/^[a-z0-9]{22}$/i.test(id || "")) return null;
      const link = node("a", "lib-spotify-link");
      link.href = "https://open.spotify.com/" + kind + "/" + id;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.title = kind === "playlist" ? "Открыть плейлист в Spotify" : "Открыть трек в Spotify";
      const logo = node("img");
      logo.src = "static/libertify-spotify.svg";
      logo.alt = link.title;
      link.append(logo);
      if (openExternal) link.addEventListener("click", event => {
        event.preventDefault();
        openExternal(link.href).catch(() => {
          find("notice").textContent = "Discord не смог открыть ссылку Spotify.";
        });
      });
      return link;
    }

    function iconButton(action, picture, label, primary = false) {
      const button = node("button", "lib-icon" + (primary ? " is-primary" : ""));
      button.type = "button";
      button.dataset.libAction = action;
      button.innerHTML = icon(picture);
      button.setAttribute("aria-label", label);
      button.title = label;
      return button;
    }

    function empty(message) { return node("p", "lib-empty", message); }

    function updateButtons() {
      const playLabel = state.loading ? "Отменить загрузку" : state.playing ? "Пауза" : "Воспроизвести";
      for (const button of root.querySelectorAll('[data-lib-action="toggle"],[data-lib-action="mobile-toggle"]')) {
        const glyph = state.playing || state.loading ? "pause" : "play";
        if (button.dataset.libGlyph !== glyph) button.innerHTML = icon(glyph);
        button.dataset.libGlyph = glyph;
        button.setAttribute("aria-label", playLabel);
        button.title = playLabel;
      }
      const loved = state.favorites.some(track => track.id === state.track?.id);
      for (const button of root.querySelectorAll('[data-lib-action="favorite"]')) {
        button.setAttribute("aria-pressed", String(loved));
        button.title = loved ? "Убрать из любимого" : "В любимое";
        button.setAttribute("aria-label", button.title);
      }
      for (const button of root.querySelectorAll('[data-lib-action="shuffle"]')) button.setAttribute("aria-pressed", String(state.shuffle));
      for (const button of root.querySelectorAll('[data-lib-action="repeat"]')) {
        button.setAttribute("aria-pressed", String(state.repeat !== "off"));
        button.title = { off: "Повтор выключен", all: "Повтор очереди", one: "Повтор трека" }[state.repeat];
        button.setAttribute("aria-label", button.title);
        button.dataset.repeat = state.repeat;
      }
      for (const input of all("volume")) if (document.activeElement !== input) input.value = state.volume;
    }

    function renderProgress({ position, duration }) {
      playerBox.style.setProperty("--lib-progress-fraction", duration > 0 ? Math.min(1, (position || 0) / duration) : 0);
      for (const group of all("progress")) {
        const [current, total] = group.querySelectorAll("time");
        const slider = group.querySelector("input");
        current.textContent = formatTime(position);
        total.textContent = formatTime(duration);
        slider.disabled = !(duration > 0);
        slider.max = duration || 1;
        slider.value = position || 0;
        slider.setAttribute("aria-valuetext", current.textContent + " из " + total.textContent);
      }
    }

    function progressControls() {
      const element = node("div", "lib-progress");
      element.dataset.libProgress = "";
      const slider = node("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "1";
      slider.step = "0.1";
      slider.setAttribute("aria-label", "Перемотка");
      slider.addEventListener("input", () => player.seek(Number(slider.value)));
      element.append(node("time"), slider, node("time"));
      return element;
    }

    function transport() {
      const element = node("div", "lib-controls");
      element.append(iconButton("shuffle", "shuffle", "Перемешать"), iconButton("previous", "previous", "Предыдущий трек"),
        iconButton("toggle", "play", "Воспроизвести", true), iconButton("next", "next", "Следующий трек"),
        iconButton("repeat", "repeat", "Повтор"));
      return element;
    }

    function trackPreview(track) {
      const preview = node("button", "lib-track-preview");
      preview.type = "button";
      preview.dataset.libAction = "open-now";
      preview.setAttribute("aria-label", "Сейчас играет: " + track.title);
      const summary = node("span");
      summary.append(node("strong", "lib-name", track.title), node("span", "lib-byline", track.artist));
      preview.append(artwork(track), summary);
      return preview;
    }

    function buildPlayer(track) {
      const info = node("div", "lib-track-meta");
      info.append(trackPreview(track));
      if (track.spotifyId) info.append(spotifyLink(track.spotifyId));
      info.append(iconButton("favorite", "heart", "В любимое"), iconButton("mobile-toggle", "play", "Воспроизвести", true));
      const center = node("div");
      center.append(transport(), progressControls());
      const more = node("div", "lib-player-extras");
      const volume = node("label", "lib-volume");
      volume.innerHTML = icon("volume");
      const volumeSlider = node("input");
      volumeSlider.type = "range";
      volumeSlider.min = "0";
      volumeSlider.max = "1";
      volumeSlider.step = "0.01";
      volumeSlider.dataset.libVolume = "";
      volumeSlider.setAttribute("aria-label", "Громкость");
      volumeSlider.addEventListener("input", () => player.setVolume(Number(volumeSlider.value)));
      volume.append(volumeSlider);
      more.append(iconButton("queue", "queue", "Очередь"), volume);
      playerBox.replaceChildren(info, center, more);
    }

    function buildNow(track) {
      const art = artwork(track);
      art.classList.add("lib-now-cover");
      const info = node("div");
      const identity = node("div", "lib-now-meta");
      const labels = node("div");
      labels.append(node("h3", "", track.title), node("p", "", track.artist));
      if (track.spotifyId) labels.append(spotifyLink(track.spotifyId));
      identity.append(labels, iconButton("favorite", "heart", "В любимое"));
      const openQueue = node("button", "lib-queue-button", "Очередь");
      openQueue.type = "button";
      openQueue.dataset.libAction = "queue";
      openQueue.insertAdjacentHTML("afterbegin", icon("queue"));
      identity.append(addTrackButton(track));
      info.append(identity, progressControls(), transport(), openQueue);
      nowBody.replaceChildren(art, info);
      now.style.setProperty("--lib-now-color", palettes[artIndex(track)]);
    }

    function shelf(element, items, type, emptyText) {
      if (!items.length) return element.replaceChildren(empty(emptyText));
      element.replaceChildren(...items.map(entry => {
        const item = withSpotify(entry);
        const button = node("button", "lib-art-card");
        button.type = "button";
        button.append(artwork(item), node("strong", "lib-name", item.title), node("span", "lib-byline", item.artist || item.description));
        if (type === "playlists") {
          button.onclick = () => playPlaylist(item);
          const card = node("div", "lib-playlist-card");
          const saved = state.playlistIds.includes(item.id);
          const save = iconButton("save-collection", "heart", saved ? "Удалить плейлист из медиатеки" : "Сохранить плейлист");
          save.setAttribute("aria-pressed", String(saved));
          save.dataset.libPlaylist = item.id;
          save.onclick = () => player.togglePlaylist(item.id);
          card.append(button, save);
          return card;
        }
        button.setAttribute("aria-current", String(item.id === state.track?.id));
        button.onclick = () => player.playQueue([item], 0, "Недавно слушали");
        if (item.spotifyId) {
          const card = node("div", "lib-linked-card");
          card.append(button, spotifyLink(item.spotifyId));
          return card;
        }
        return button;
      }));
    }

    function trackRows(element, items, emptyText, queueTitle) {
      if (!items.length) return element.replaceChildren(empty(emptyText));
      element.replaceChildren(...items.map((item, index) => {
        const track = withSpotify(item);
        const row = node("div", "lib-row");
        const main = node("button", "lib-song");
        main.type = "button";
        const labels = node("span");
        labels.append(node("strong", "lib-name", track.title), node("span", "lib-byline", [track.artist, track.album].filter(Boolean).join(" · ")));
        const play = node("span", "lib-row-play");
        play.innerHTML = icon("play");
        main.append(artwork(track), play, labels);
        main.setAttribute("aria-current", String(track.id === state.track?.id));
        main.onclick = () => {
          if (selection === "search" && query.trim()) saveHistory(rememberQuery(searchHistory, query));
          void player.playQueue(items, index, queueTitle);
        };
        const like = iconButton("like-list", "heart", "В любимое");
        const pressed = state.favorites.some(item => item.id === track.id);
        like.setAttribute("aria-pressed", String(pressed));
        like.setAttribute("aria-label", pressed ? "Убрать из любимого" : "В любимое");
        like.onclick = () => player.toggleFavorite(track);
        row.append(main);
        if (track.spotifyId) row.append(spotifyLink(track.spotifyId));
        row.append(like, addTrackButton(track));
        return row;
      }));
    }

    function shortcut(title, item, activate, symbol = "play", subtitle = "") {
      const button = node("button", "lib-shortcut");
      button.type = "button";
      const art = item ? artwork(item) : node("span", "lib-shortcut-icon");
      if (!item) art.innerHTML = icon(symbol);
      const labels = node("span");
      labels.append(node("strong", "", title));
      if (subtitle) labels.append(node("span", "lib-byline", subtitle));
      const play = node("span", "lib-row-play");
      play.innerHTML = icon("play");
      button.append(art, labels, play);
      button.onclick = activate;
      return button;
    }

    function renderLibrary() {
      const saved = [...customPlaylists, ...state.playlistIds.map(id => playlists.find(item => item.id === id)).filter(Boolean)];
      const favorites = () => shortcut("Избранное", null, () => {
        showPlaylist({ title: "Избранное" }, state.favorites);
      }, "heart", "Любимые треки");
      const entry = item => shortcut(item.title, item, () => showPlaylist(item), item.collaborative ? "people" : "music",
        item.collaborative ? "Совместный плейлист" : item.trackIds.length + " треков");
      find("library-pane").replaceChildren(favorites(), ...saved.map(entry));
      const quick = [];
      if (state.recent.length) quick.push(shortcut("Недавно слушали", state.recent[0],
        () => player.playQueue(state.recent, 0, "Недавно слушали")));
      quick.push(shortcut("Избранное", null, () => {
        if (state.favorites.length) void player.playQueue(state.favorites, 0, "Избранное");
        else showPlaylist({ title: "Избранное" }, []);
      }, "heart"));
      const quickLists = [...saved, ...playlists.filter(item => !state.playlistIds.includes(item.id))].filter(item => item.trackIds.length);
      quick.push(...quickLists.slice(0, 4 - quick.length).map(item => shortcut(item.title, item, () => playPlaylist(item))));
      find("quick").replaceChildren(...quick);
      if (selection !== "library") return;
      const byTitle = (a, b) => a.title.localeCompare(b.title, "ru");
      const rows = librarySort === "title" ? [...saved].sort(byTitle) : saved;
      const liked = librarySort === "title" ? [...state.favorites].sort(byTitle) : state.favorites;
      find("saved").hidden = libraryFilter === "tracks";
      find("saved").replaceChildren(favorites(), ...rows.map(entry));
      find("favorites").hidden = libraryFilter === "playlists";
      trackRows(find("favorites"), liked, "Здесь появятся треки, которые вы добавили в любимое.", "Любимые треки");
    }

    function renderNext(element) {
      const rest = state.queue?.slice(state.queueIndex + 1, state.queueIndex + 7) ?? [];
      element.replaceChildren(...rest.map((track, i) => shortcut(track.title, track, () => {
        void player.playQueue(state.queue, state.queueIndex + i + 1, state.queueTitle);
      }, "play", track.artist)));
      if (!rest.length) element.replaceChildren(empty("Очередь пуста."));
    }

    function spotifyCard(id, data, failed = false) {
      const card = node("article", "lib-spotify-preview");
      if (data?.hasCover) card.append(artwork({ id, spotifyId: id }));
      const info = node("div");
      info.append(node("strong", "", data?.title || (failed ? "Карточка временно недоступна" : "Загружаем карточку…")));
      if (data?.artist) info.append(node("span", "lib-byline", data.artist));
      info.append(spotifyLink(id));
      if (data?.title) {
        const track = tracks.find(track => track.spotifyId === id)
          || { id: "sp-" + id, spotifyId: id, title: data.title, artist: data.artist };
        if (mutate) info.append(addTrackButton(track));
        const play = iconButton("spotify-play", "play", "Слушать в Libertify");
        play.onclick = () => {
          saveHistory(rememberQuery(searchHistory, query));
          void player.playQueue([track], 0, "Поиск Spotify");
        };
        card.append(info, play);
        return card;
      }
      card.append(info);
      return card;
    }

    function previewCard(id) {
      if (spotifyPreview?.id !== id) {
        spotifyPreview?.controller.abort();
        const controller = new AbortController();
        const preview = { id, controller };
        spotifyPreview = preview;
        request("api/libertify/spotify/" + id, AbortSignal.any([
          connection.signal, controller.signal, AbortSignal.timeout(8000),
        ])).then(data => { preview.data = data; })
          .catch(() => { preview.failed = true; })
          .finally(() => {
            if (!disconnected && !controller.signal.aborted && selection === "search" && spotifyTrackId(query) === id) {
              renderResults();
            }
          });
      }
      const { data, failed } = spotifyPreview;
      const card = spotifyCard(id, data, failed);
      if (failed) {
        const retry = node("button", "lib-queue-button", "Повторить");
        retry.type = "button";
        retry.onclick = () => {
          spotifyPreview = undefined;
          renderResults();
        };
        card.lastElementChild.append(retry);
      }
      return card;
    }

    function cancelSpotifySearch() {
      if (!spotifySearch) return;
      clearTimeout(spotifySearch.timer);
      spotifySearch.controller.abort();
      spotifySearch = undefined;
    }

    function spotifyResults(destination, term) {
      if (spotifySearch?.term !== term) {
        cancelSpotifySearch();
        const controller = new AbortController();
        const search = { term, controller };
        spotifySearch = search;
        search.timer = setTimeout(async () => {
          try {
            const data = await request("api/libertify/spotify/search?q=" + encodeURIComponent(term), AbortSignal.any([
              connection.signal, controller.signal, AbortSignal.timeout(10000),
            ]));
            search.tracks = Array.isArray(data.tracks) ? data.tracks.filter(track => /^[a-z0-9]{22}$/i.test(track.id || "")) : [];
          } catch {
            search.failed = true;
          }
          if (!disconnected && !controller.signal.aborted && selection === "search") renderResults();
        }, 350);
      }
      destination.append(node("h3", "", "Spotify"));
      if (spotifySearch.failed) {
        const retry = node("button", "lib-spotify-retry", "Повторить поиск Spotify");
        retry.type = "button";
        retry.onclick = () => { cancelSpotifySearch(); renderResults(); };
        destination.append(empty("Поиск Spotify временно недоступен."), retry);
      } else if (spotifySearch.tracks?.length) {
        const results = node("div", "lib-spotify-results");
        results.append(...spotifySearch.tracks.map(track => spotifyCard(track.id, track)));
        destination.append(results);
      } else {
        destination.append(empty(spotifySearch.tracks ? "Spotify не нашёл треков." : "Ищем в Spotify…"));
      }
    }

    function renderResults() {
      const destination = find("results");
      const id = spotifyTrackId(query);
      const term = query.trim();
      const showSpotify = !id && [...term].length >= 2 && [...term].length <= 120 && !/^https?:\/\//i.test(term);
      if (!showSpotify) cancelSpotifySearch();
      if (!id && spotifyPreview) {
        spotifyPreview.controller.abort();
        spotifyPreview = undefined;
      }
      find("browse").hidden = Boolean(term);
      if (!term) {
        destination.replaceChildren();
        renderBrowse();
        return;
      }
      if (id) {
        destination.replaceChildren(previewCard(id));
        const matches = [...tracks, ...customTracks].filter(track => track.spotifyId === id);
        if (matches.length) {
          const songs = node("div", "lib-results");
          destination.append(node("h3", "", "В каталоге Libertify"), songs);
          trackRows(songs, matches, "", "Поиск");
        }
        return;
      }
      const result = catalogSearch([...tracks, ...customTracks], [...playlists, ...customPlaylists], query);
      if (!catalogueLoaded) return destination.replaceChildren(empty("Загружаем каталог…"));
      const collection = node("div", "lib-shelf");
      collection.dataset.aiNoSwipe = "";
      const songs = node("div", "lib-results");
      destination.replaceChildren();
      if (result.playlists.length) {
        destination.append(node("h3", "", "Плейлисты"), collection);
        shelf(collection, result.playlists, "playlists", "");
      }
      if (result.tracks.length) {
        destination.append(node("h3", "", "Треки Libertify"), songs);
        trackRows(songs, result.tracks, "", "Поиск");
      }
      if (showSpotify) spotifyResults(destination, term);
      else if (!result.tracks.length && !result.playlists.length) destination.append(empty("Ничего не найдено."));
    }

    function setQuery(value) {
      query = value;
      for (const field of searchFields) if (field.value !== value) field.value = value;
    }

    function runSearch(term) {
      setQuery(term);
      saveHistory(rememberQuery(searchHistory, term));
      selectPage("search");
    }

    function renderBrowse() {
      find("genres").replaceChildren(...genres.map(([name, term, art]) => {
        const button = node("button", "lib-genre");
        button.type = "button";
        button.append(artwork({ art }), node("strong", "", name));
        button.onclick = () => runSearch(term);
        return button;
      }));
      find("history-section").hidden = !searchHistory.length;
      find("history").replaceChildren(...searchHistory.map(term => {
        const row = node("div", "lib-row lib-history-row");
        const button = node("button", "lib-history-query", term);
        button.type = "button";
        button.insertAdjacentHTML("afterbegin", icon("history"));
        button.onclick = () => runSearch(term);
        const remove = iconButton("remove-query", "close", "Удалить запрос «" + term + "»");
        remove.onclick = () => {
          saveHistory(searchHistory.filter(item => item !== term));
          renderBrowse();
        };
        row.append(button, remove);
        return row;
      }));
    }

    function showSheet(title, children) {
      find("sheet-title").textContent = title;
      find("sheet-content").replaceChildren(...children);
      find("sheet-status").textContent = "";
      if (!sheet.open) sheet.showModal();
    }

    function createSheet() {
      const options = [
        ["Новый плейлист", "Соберите свою подборку", "music", "personal"],
        ["Совместный плейлист", "Добавляйте треки вместе с участниками сервера", "people", "shared"],
        ["Импорт по ссылке", "Вставьте ссылку на плейлист Spotify", "link", "import"],
      ];
      showSheet("Создать", options.map(([name, hint, glyph, kind]) =>
        shortcut(name, null, () => playlistForm(name, kind), glyph, hint)));
    }

    function playlistForm(title, kind) {
      const importing = kind === "import";
      const form = node("form", "lib-sheet-form");
      const label = node("label", "", importing ? "Ссылка на плейлист Spotify" : "Название плейлиста");
      const input = node("input");
      input.type = importing ? "url" : "text";
      input.required = true;
      input.maxLength = importing ? 300 : 80;
      input.autocomplete = "off";
      label.append(input);
      const controls = node("div", "lib-sheet-actions");
      const back = node("button", "lib-secondary", "Назад");
      back.type = "button";
      back.onclick = createSheet;
      const submit = node("button", "lib-listen", importing ? "Импортировать" : "Создать");
      submit.type = "submit";
      controls.append(back, submit);
      form.append(label, controls);
      form.addEventListener("submit", event => {
        event.preventDefault();
        const value = input.value.trim();
        if (!value) {
          find("sheet-status").textContent = "Заполните поле.";
          return;
        }
        void savePlaylist(importing ? { action: "import", url: value }
          : { action: "create", title: value, collaborative: kind === "shared" }, submit);
      });
      showSheet(title, [form]);
      input.focus();
    }

    function playlistTracks(playlist) {
      const byId = new Map([...tracks, ...customTracks, ...state.favorites, ...state.recent].map(track => [track.id, track]));
      return playlist.trackIds.map(id => byId.get(id)).filter(Boolean);
    }

    function showPlaylist(playlist, items = playlistTracks(playlist)) {
      const body = node("div", "lib-results");
      trackRows(body, items, "Плейлист пока пуст. Добавьте трек кнопкой «+» в поиске или в плеере.", playlist.title);
      const source = spotifyLink(playlist.spotifyPlaylistId, "playlist");
      showSheet(playlist.title, source ? [source, body] : [body]);
    }

    function addTrackButton(track) {
      const button = iconButton("add-track", "plus", "Добавить в плейлист");
      button.hidden = !mutate || Boolean(track.demo);
      button.onclick = () => {
        const choices = customPlaylists.filter(item => item.owned || item.collaborative);
        const entries = choices.map(item => shortcut(item.title, item, () => {
          void savePlaylist({ action: "add", id: item.id, trackId: track.id });
        }, "plus", item.collaborative ? "Совместный плейлист" : ""));
        if (!entries.length) entries.push(shortcut("Создать плейлист", null, createSheet, "plus"));
        showSheet("Добавить в плейлист", entries);
      };
      return button;
    }

    function applyPlaylists(catalog) {
      customTracks = Array.isArray(catalog.tracks) ? catalog.tracks : [];
      customPlaylists = Array.isArray(catalog.playlists) ? catalog.playlists : [];
      render();
    }

    async function savePlaylist(body, submit) {
      if (playlistBusy) return;
      const notice = find("sheet-status");
      if (!mutate) {
        notice.textContent = "Управление плейлистами недоступно.";
        return;
      }
      playlistBusy = true;
      if (submit) submit.disabled = true;
      notice.textContent = body.action === "import" ? "Импортируем плейлист…" : "Сохраняем…";
      try {
        applyPlaylists(await mutate(body, AbortSignal.any([connection.signal, AbortSignal.timeout(35000)])));
        sheet.close();
        if (body.action !== "add" && globalThis.matchMedia?.("(max-width: 780px)").matches) selectPage("library");
      } catch (error) {
        notice.textContent = error.message || "Не удалось сохранить плейлист.";
      } finally {
        playlistBusy = false;
        if (submit) submit.disabled = false;
      }
    }

    function render() {
      if (!state) return;
      const problem = find("notice");
      if (problem) problem.textContent = state.loading ? "Загружаем аудио…" : state.needsGesture ? "Нажмите «Воспроизвести», чтобы продолжить." : state.error || "";
      status.textContent = catalogStatus;
      const track = state.track && withSpotify(state.track);
      const nextId = track && track.id + "/" + (track.spotifyId || "");
      playerBox.hidden = !nextId;
      if (nextId && currentTrack !== nextId) {
        buildPlayer(track);
        buildNow(track);
        const artworkButton = trackPreview(track);
        artworkButton.classList.add("lib-playing-card");
        find("playing-pane").replaceChildren(artworkButton, iconButton("favorite", "heart", "В любимое"));
      }
      if (!nextId) find("playing-pane").replaceChildren(empty("Выбери трек."));
      currentTrack = nextId;
      updateButtons();
      renderProgress(state);
      for (const button of all("playlist")) {
        const saved = state.playlistIds.includes(button.dataset.libPlaylist);
        button.setAttribute("aria-pressed", String(saved));
        button.title = saved ? "Удалить плейлист из медиатеки" : "Сохранить плейлист";
        button.setAttribute("aria-label", button.title);
      }

      renderLibrary();
      renderNext(find("next"));
      renderNext(find("mobile-next"));
      if (selection === "home") {
        trackRows(find("recent"), state.recent.slice(0, 12), "Запусти трек, чтобы он появился здесь.", "Недавно слушали");
      } else if (selection === "search") {
        renderResults();
      }

      if (!queueBox.hidden) trackRows(find("queue-list"), state.queue, "Очередь пуста.", state.queueTitle || "Очередь");
    }

    function selectPage(page) {
      selection = page;
      root.dataset.libPage = page;
      for (const button of all("tab")) {
        if (button.dataset.libTab === page) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      }
      for (const panel of all("page")) panel.hidden = panel.dataset.libPage !== page;
      content.scrollTop = 0;
      render();
    }

    function playPlaylist(playlist) {
      const items = playlistTracks(playlist);
      if (items.length) void player.playQueue(items, 0, playlist.title);
    }

    function presentNow(open, button) {
      if (open && !state.track) return;
      if (open) returnFocus = button;
      now.hidden = !open;
      find("tabs").inert = find("tabs").hidden = open;
      content.inert = controls.inert = playerBox.inert = open;
      if (open) now.querySelector('[data-lib-action="close-now"]').focus();
      else returnFocus?.focus();
    }

    function presentQueue(open, button) {
      queueBox.hidden = !open;
      if (open) {
        queueFocus = button;
        render();
        queueBox.querySelector('[data-lib-action="close-queue"]').focus();
      } else queueFocus?.focus();
    }

    const actions = {
      "open-now": button => presentNow(true, button),
      "close-now": () => presentNow(false),
      queue: button => presentQueue(true, button),
      "close-queue": () => presentQueue(false),
      favorite: () => player.toggleFavorite(state.track),
      toggle: () => player.toggle(),
      "mobile-toggle": () => player.toggle(),
      next: () => player.next(),
      previous: () => player.previous(),
      shuffle: () => player.toggleShuffle(),
      repeat: () => player.cycleRepeat(),
      create: createSheet,
      "close-sheet": () => sheet.close(),
    };

    root.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.libTab) {
        if (button.dataset.libTab !== "search") setQuery("");
        selectPage(button.dataset.libTab);
      } else if (button.dataset.libFilter) {
        libraryFilter = button.dataset.libFilter;
        for (const chip of all("filter")) chip.setAttribute("aria-pressed", String(chip === button));
        renderLibrary();
      }
      else actions[button.dataset.libAction]?.(button);
    });
    find("sort").addEventListener("change", event => {
      librarySort = event.target.value;
      renderLibrary();
    });
    sheet.addEventListener("click", event => { if (event.target === sheet) sheet.close(); });
    root.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      if (!queueBox.hidden) presentQueue(false);
      else if (!now.hidden) presentNow(false);
    });

    for (const form of all("search")) {
      const input = form.elements.query;
      input.addEventListener("input", () => {
        setQuery(input.value);
        const mobile = globalThis.matchMedia?.("(max-width: 780px)").matches;
        const page = !query.trim() && !mobile ? "home" : "search";
        if (selection !== page) selectPage(page); else if (page === "search") renderResults();
      });
      form.addEventListener("submit", event => {
        event.preventDefault();
        runSearch(input.value);
      });
    }

    function collection() {
      if (playlists.length) return playlists[0];
      if (tracks.length) return { id: "catalog:featured", title: "Музыка сервера", description: "Подборка из доступного каталога.", art: 0, trackIds: tracks.slice(0, 12).map(track => track.id) };
      return null;
    }

    async function loadCatalog() {
      const controller = new AbortController();
      catalogueRequest = controller;
      catalogStatus = "Загружаем каталог…";
      render();
      try {
        const catalog = await request("api/libertify/catalog", AbortSignal.any([connection.signal, controller.signal, AbortSignal.timeout(12000)]));
        if (controller.signal.aborted || disconnected) return;
        tracks = Array.isArray(catalog.tracks) ? catalog.tracks.filter(item => item.id && item.title) : [];
        playlists = Array.isArray(catalog.playlists) ? catalog.playlists.filter(item => item.id && item.title && Array.isArray(item.trackIds) && item.trackIds.length) : [];
      } catch {
        if (controller.signal.aborted || disconnected) return;
        tracks = [];
        playlists = [];
      }
      if (tracks.length) {
        catalogStatus = "";
      } else {
        tracks = demoTracks;
        playlists = demoPlaylists;
        catalogStatus = "Демокаталог · оригинальные инструментальные фрагменты";
      }
      spotifyIds = new Map(tracks.filter(track => track.spotifyId).map(track => [track.id, track.spotifyId]));
      const featured = collection();
      if (featured && !playlists.length) playlists = [featured];
      shelf(find("collections"), playlists, "playlists", "Подборок пока нет.");
      catalogueLoaded = true;
      render();
    }

    async function loadProfile() {
      if (!showProfile || !profile) return;
      showProfile = false;
      find("initial").textContent = [...profile.name][0]?.toUpperCase() ?? "M";
      try {
        const blob = await profile.avatar();
        if (!blob || disconnected) return;
        const url = URL.createObjectURL(blob);
        const image = find("avatar");
        image.onload = () => { image.hidden = false; URL.revokeObjectURL(url); };
        image.onerror = () => URL.revokeObjectURL(url);
        image.src = url;
      } catch { /* The initials stay visible. */ }
    }

    return {
      show() {
        if (!catalogueLoaded && !catalogueRequest) void loadCatalog();
        if (mutate) request("api/libertify/playlists", AbortSignal.any([connection.signal, AbortSignal.timeout(10000)]))
          .then(applyPlaylists).catch(() => { /* Catalog and saved local tracks remain usable. */ });
        void loadProfile();
        render();
      },
      hide() {
        if (state.playing || state.loading) void player.toggle();
        playerBox.inert = content.inert = controls.inert = false;
        now.hidden = queueBox.hidden = true;
        find("tabs").inert = find("tabs").hidden = false;
        if (sheet.open) sheet.close();
      },
      disconnect() {
        disconnected = true;
        cancelSpotifySearch();
        connection.abort();
        player.destroy();
      },
    };
  }

  return { mount, formatTime, catalogSearch, spotifyTrackId, rememberQuery };
})();

if (typeof module !== "undefined") module.exports = Libertify;
