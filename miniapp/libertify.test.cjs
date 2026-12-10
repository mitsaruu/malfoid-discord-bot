const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const { catalogSearch, formatTime, spotifyTrackId } = require("./libertify.js");

test("Libertify keeps its four navigation actions outside the desktop header", () => {
  const html = readFileSync(join(__dirname, "index.html"), "utf8");
  const section = html.slice(html.indexOf('<main id="libertify"'), html.indexOf('<main class="weather-view"'));
  const header = section.match(/<header class="lib-header">[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header, /data-lib-tab/);
  const nav = section.match(/<nav class="lib-tabs"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/data-lib-tab="([^"]+)"/g)].map(match => match[1]), ["home", "search", "library"]);
  assert.match(nav, /data-lib-action="create"/);
});

test("search history normalizes equivalent queries and stays bounded", () => {
  const { rememberQuery } = require("./libertify.js");
  assert.deepEqual(rememberQuery(["Solace", "Астра"], "  solace  "), ["solace", "Астра"]);
  assert.deepEqual(rememberQuery(["Solace"], "  "), ["Solace"]);
  assert.equal(rememberQuery(Array.from({ length: 12 }, (_, i) => String(i)), "новый").length, 12);
});

test("only an explicit Spotify track URL triggers a Spotify preview", () => {
  const trackId = "4cOdK2wGLETKBW3PvgPWqT";
  assert.equal(spotifyTrackId(` https://open.spotify.com/intl-ru/track/${trackId}?si=abc `), trackId);
  assert.equal(spotifyTrackId(`https://example.com/track/${trackId}`), null);
  assert.equal(spotifyTrackId(`https://open.spotify.com/album/${trackId}`), null);
  assert.equal(spotifyTrackId(`https://open.spotify.com/track/${trackId}/extra`), null);
  assert.equal(spotifyTrackId("Never Gonna Give You Up"), null);
});

test("catalog search covers track, artist, album and playlist names", () => {
  const tracks = [{ id: "1", title: "Neon Tides", artist: "Astra Vale", album: "Ночные волны" }];
  const playlists = [{ id: "2", title: "Лёгкое утро", description: "Плейлист Libertify" }];
  assert.deepEqual(catalogSearch(tracks, playlists, "astra tides").tracks, tracks);
  assert.deepEqual(catalogSearch(tracks, playlists, "ночные волны").tracks, tracks);
  assert.deepEqual(catalogSearch(tracks, playlists, "легкое утро").playlists, playlists);
  assert.deepEqual(catalogSearch(tracks, playlists, "missing"), { tracks: [], playlists: [] });
});

test("time labels use elapsed minutes and seconds", () => {
  assert.equal(formatTime(62.9), "1:02");
  assert.equal(formatTime(NaN), "0:00");
});

test("Spotify search cards start the linked recording or request audio for the exact Spotify ID", async () => {
  const known = "4cOdK2wGLETKBW3PvgPWqT";
  const external = "0VjIjW4GlUZAMYd2vXMi3b";
  const plays = [];
  let startSearch;
  class Element extends EventTarget {
    hidden = true;
    children = [];
    dataset = {};
    style = { setProperty() {}, removeProperty() {} };
    classList = { add() {}, toggle() {} };
    setAttribute() {}
    toggleAttribute() {}
    replaceChildren(...children) { this.children = children; }
    append(...children) { this.children.push(...children); }
  }
  const input = new Element();
  const form = Object.assign(new Element(), { elements: { query: input } });
  const nodes = new Map();
  const root = Object.assign(new Element(), {
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, new Element());
      return nodes.get(selector);
    },
    querySelectorAll(selector) { return selector === "[data-lib-search]" ? [form] : []; },
  });
  const code = readFileSync(join(__dirname, "libertify.js"), "utf8");
  const view = runInNewContext(code + "\nLibertify", {
    document: { createElement: () => new Element() },
    AbortController, AbortSignal, URL,
    setTimeout: callback => { startSearch = callback; },
    clearTimeout() {},
    LibertifyPlayer: { create: () => ({
      getSnapshot: () => ({ favorites: [], recent: [], playlistIds: [] }),
      playQueue: tracks => plays.push(tracks[0].id),
      destroy() {},
    }) },
  }).mount({
    root,
    request: async path => {
      if (path === "api/libertify/catalog") return { tracks: [{ id: "yt-existing", title: "Song", spotifyId: known }] };
      assert.equal(path, "api/libertify/spotify/search?q=Song");
      return { tracks: [{ id: known, title: "Song" }, { id: external, title: "Song (other recording)" }] };
    },
  });
  view.show();
  await new Promise(resolve => setImmediate(resolve));
  input.value = "Song";
  input.dispatchEvent(new Event("input"));
  await startSearch();
  const results = root.querySelector("[data-lib-results]").children.at(-1);
  for (const card of results.children) card.children.at(-1).onclick();
  assert.deepEqual(plays, ["yt-existing", "sp-" + external]);
  view.disconnect();
});
