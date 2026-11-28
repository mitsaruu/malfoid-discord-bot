const assert = require("node:assert/strict");
const test = require("node:test");
const { catalogSearch, formatTime, spotifyTrackId } = require("./libertify.js");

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
