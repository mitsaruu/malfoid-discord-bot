const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

// Run the production polling function, with only its HTTP/DOM boundary replaced.
const app = readFileSync(join(__dirname, '../../miniapp/app.js'), 'utf8');
const polling = app.slice(app.indexOf('let refreshingPlayers = false;'), app.indexOf('// ---------- Справка ----------'));

test('a cached page without the new shell can still finish opening the lobby', async () => {
  const gameSwitch = { hidden: true };
  const audio = { hidden: true };
  const calls = [];
  const context = vm.createContext({
    gameSwitch, document: { getElementById: id => id === 'game-audio' ? audio : null },
    params: new Map([['frame_id', 'frame']]), crypto: { randomUUID: () => 'nonce' },
    buildBoard() {}, setLanguage() {}, loading() {}, setInterval() {}, connectToDiscord() {},
    async discordCommand() { return { code: 'code' }; },
    async api() { return { session: 'session' }; },
    loadingFailed(message) { calls.push(message); }, openGame(game) { calls.push(game); },
    hideSplash() { calls.push('loaded'); }, session: null,
  });
  const start = app.slice(app.indexOf('async function start()'), app.lastIndexOf('\nstart();'));
  await vm.runInContext(`${start}\nstart();`, context);
  assert.deepEqual(calls, ['lobby', 'loaded']);
  assert.equal(gameSwitch.hidden, false);
  assert.equal(audio.hidden, false);
});

test('an unanswered Discord command times out and removes its waiter', async () => {
  let timer;
  const context = vm.createContext({
    crypto: { randomUUID: () => 'test-nonce' }, pending: new Map(),
    discordWindow: { postMessage() {} }, discordTarget: 'https://discord.com', OP: { FRAME: 1 },
    setTimeout: callback => { timer = callback; }, clearTimeout() {},
  });
  vm.runInContext(app.slice(app.indexOf('function discordCommand('), app.indexOf('function connectToDiscord(')), context);
  const result = vm.runInContext('discordCommand("AUTHORIZE", {})', context);
  assert.equal(typeof timer, 'function');
  timer();
  await assert.rejects(result, /Discord не ответил/);
  assert.equal(context.pending.size, 0);
});

for (const [platform, version, expectedSdk] of [
  ['mobile', '250.1', '2.5.0'], ['mobile', '249.1', undefined], ['desktop', null, '2.5.0'],
]) {
  test(`Discord handshake supports ${platform} ${version ?? ''} and receives READY from its bridge`, async () => {
    let receive;
    const sent = [];
    const parent = { postMessage: (data, origin) => sent.push({ data, origin }) };
    const context = vm.createContext({
      URL, window: { parent, addEventListener: (_, listener) => { receive = listener; } },
      location: { origin: 'https://123.discordsays.com' }, document: { referrer: 'https://discord.com/' },
      params: new Map([['platform', platform], ['mobile_app_version', version], ['frame_id', 'frame']]),
      setTimeout: () => 1, clearTimeout() {},
    });
    vm.runInContext(app.slice(app.indexOf('const OP ='), app.indexOf('// ---------- Запросы к серверу бота')), context);
    const connected = vm.runInContext('connectToDiscord("123")', context);
    assert.equal(sent[0].data[1].sdk_version, expectedSdk);
    const ready = [1, { cmd: 'DISPATCH', evt: 'READY' }];
    receive({ source: {}, origin: 'https://discord.com', data: ready });
    assert.equal(vm.runInContext('onReady !== null', context), true);
    const origin = platform === 'mobile' ? 'null' : 'https://discord.com';
    receive({ source: parent, origin, data: ready });
    assert.equal(vm.runInContext('onReady', context), null);
    await connected;
  });
}

test('authorization keeps using the handshake target and accepts a matching native reply', async () => {
  let receive;
  const sent = [];
  const origin = 'https://discord.com';
  const activityOrigin = 'https://123.discordsays.com';
  const parent = { postMessage: (data, target) => sent.push({ data, target }) };
  const context = vm.createContext({
    URL, window: { parent, addEventListener: (_, listener) => { receive = listener; } },
    location: { origin: activityOrigin }, document: { referrer: `${origin}/` },
    params: new Map([['platform', 'mobile'], ['frame_id', 'frame']]),
    setTimeout: () => 1, clearTimeout() {}, crypto: { randomUUID: () => 'auth-nonce' },
  });
  vm.runInContext(app.slice(app.indexOf('const OP ='), app.indexOf('// ---------- Запросы к серверу бота')), context);
  const connected = vm.runInContext('connectToDiscord("123")', context);
  receive({ source: parent, origin: activityOrigin, data: [1, { cmd: 'DISPATCH', evt: 'READY' }] });
  await connected;
  const authorization = vm.runInContext('discordCommand("AUTHORIZE", {})', context);
  assert.deepEqual(sent.map(message => message.target), [origin, origin]);

  const reply = [1, { cmd: 'AUTHORIZE', nonce: 'auth-nonce', data: { code: 'valid-code' } }];
  receive({ source: {}, origin, data: reply });
  receive({ source: parent, origin: 'https://foreign.example', data: reply });
  receive({ source: parent, origin, data: [1, { ...reply[1], nonce: 'other' }] });
  assert.equal(vm.runInContext('pending.size', context), 1);
  receive({ source: parent, origin: 'null', data: reply });
  assert.equal(vm.runInContext('pending.size', context), 0);
  assert.deepEqual(await authorization, { code: 'valid-code' });
});
function fixture(api) {
  const calls = [];
  const context = vm.createContext({
    session: 'test', document: { hidden: false }, lang: 'ru', busy: false,
    state: { day: '2026-11-15', finished: true }, typed: 'КОШКА', playersKey: 'old',
    api, renderPlayers: () => calls.push('players'), render: () => calls.push('board'),
    showGameStatus: () => calls.push('status'),
  });
  vm.runInContext(polling, context);
  return { context, calls, refresh: () => vm.runInContext('refreshPlayers()', context) };
}

test('an open finished game rolls over and clears yesterday input', async () => {
  const paths = [];
  const f = fixture(async path => {
    paths.push(path);
    return path === 'api/players'
      ? { day: '2026-11-16', lang: 'ru' }
      : { state: { day: '2026-11-16', finished: false } };
  });
  await f.refresh();
  assert.deepEqual(paths, ['api/players', 'api/state']);
  assert.equal(f.context.state.day, '2026-11-16');
  assert.equal(f.context.state.finished, false);
  assert.equal(f.context.typed, '');
  assert.equal(f.context.busy, false);
  assert.deepEqual(f.calls, ['players', 'board', 'status']);
});

test('a poll cannot overwrite a guess currently in flight', async () => {
  const f = fixture(async path => {
    assert.equal(path, 'api/players');
    return { day: '2026-11-16', lang: 'ru' };
  });
  f.context.busy = true;
  await f.refresh();
  assert.equal(f.context.state.day, '2026-11-15');
  assert.equal(f.context.typed, 'КОШКА');
  assert.deepEqual(f.calls, ['players']);
});

test('a response from a previous language is ignored', async () => {
  const f = fixture(async () => ({ day: '2026-11-16', lang: 'de' }));
  await f.refresh();
  assert.deepEqual(f.calls, []);
  assert.equal(f.context.state.day, '2026-11-15');
});

test('network failure releases guards so the next poll can recover', async () => {
  let fail = true;
  const f = fixture(async path => {
    if (path === 'api/players') return { day: '2026-11-16', lang: 'ru' };
    if (fail) throw new Error('offline');
    return { state: { day: '2026-11-16', finished: false } };
  });
  await f.refresh();
  assert.equal(f.context.busy, false);
  assert.equal(f.context.typed, 'КОШКА');
  fail = false;
  await f.refresh();
  assert.equal(f.context.state.day, '2026-11-16');
});

test('a guess crossing midnight carries its old date and clears stale input', async () => {
  const f = fixture(async (path, body) => {
    assert.equal(path, 'api/guess');
    assert.equal(body.day, '2026-11-15');
    return { state: { day: '2026-11-16', finished: false, rows: [] }, error: 'Новый день' };
  });
  f.context.state = { day: '2026-11-15', finished: false, rows: [[]] };
  f.context.LENGTH = 5;
  f.context.setStatus = text => f.calls.push(text);
  f.context.shake = () => {};
  const press = app.slice(app.indexOf('async function press(key)'), app.indexOf('window.addEventListener("keydown"'));
  vm.runInContext(press, f.context);
  await vm.runInContext('press("enter")', f.context);
  assert.equal(f.context.state.rows.length, 0);
  assert.equal(f.context.typed, '');
  assert.equal(f.context.busy, false);
  assert.deepEqual(f.calls, ['board', 'Новый день']);
});

test('switching games hides the previous view and stops refreshing word data', async () => {
  const panels = Object.fromEntries(
    ['app', 'cases', 'ai-chat', 'weather', 'libertify', 'rocket', 'poker', 'blackjack', 'mines', 'slots', 'roulette', 'coinflip', 'durak']
      .map(id => [id, { hidden: true }]),
  );
  const calls = [];
  const exits = [];
  const mount = (game) => ({ request }) => ({
    show() { request('state'); },
    hide() { calls.push(`hide ${game}`); },
  });
  const document = { body: { dataset: { game: 'lobby' } }, documentElement: {}, getElementById: id => panels[id], addEventListener() {} };
  const context = vm.createContext({
    crypto: require("node:crypto").webcrypto,
    document, activeGame: null, session: 'test', lang: 'ru', reloadWords: false, gameAvatar: () => null,
    casinoViews: new Map(),
    helpEl: {}, playersEl: {}, gameLobby: { hidden: false }, gameSwitch: { querySelectorAll: () => [] }, navLinks: [],
    rocket: { show() { calls.push('show rocket'); }, hide() { calls.push('hide rocket'); } },
    casesRoot: panels.cases,
    weatherRoot: panels.weather,
    weatherView: { show() { calls.push('show weather'); }, hide() { calls.push('hide weather'); } },
    libertifyRoot: panels.libertify,
    libertifyView: { show() { calls.push('show libertify'); }, hide() { calls.push('hide libertify'); } },
    casesView: { show() { calls.push('show cases'); }, hide() { calls.push('hide cases'); } },
    aiChat: { show() { calls.push('show ai'); }, hide() { calls.push('hide ai'); } },
    window: { CasinoGames: { roulette: mount('roulette'), coinflip: mount('coinflip') } },
    api: (path, body) => {
      if (path === "api/edition46") {
        assert.equal(body.section,"session");
        assert.equal(body.action,"leave");
        assert.match(body.request_id,/^[0-9a-f-]{36}$/);
        exits.push(body.request_id);
      } else calls.push(path);
      return Promise.resolve({});
    },
  });
  vm.runInContext(polling, context);
  vm.runInContext(app.slice(app.indexOf('const casinoTitles'), app.indexOf('const casinoViews')), context);
  vm.runInContext(app.slice(app.indexOf('function ensureCasinoView46('), app.indexOf('\nfor (const button of gameLinks', app.indexOf('function openGame('))), context);
  await vm.runInContext('refreshPlayers()', context);
  vm.runInContext('openGame("rocket"); openGame("roulette"); openGame("coinflip"); openGame("rocket");', context);
  await vm.runInContext('refreshPlayers()', context);
  assert.equal(exits.length,3);
  assert.deepEqual(calls, ['show rocket', 'hide rocket', 'api/games/roulette/state', 'hide roulette',
    'api/games/coinflip/state', 'hide coinflip', 'show rocket']);
  assert.equal(panels.roulette.hidden, true);
  assert.equal(panels.coinflip.hidden, true);
  assert.equal(panels.rocket.hidden, false);
  assert.equal(panels.app.hidden, true);
  assert.equal(context.gameLobby.hidden, true);
  vm.runInContext('openGame("lobby")', context);
  await vm.runInContext('refreshPlayers()', context);
  assert.equal(context.gameLobby.hidden, false);
  assert.equal(document.body.dataset.game, 'lobby');
  assert.equal(panels.rocket.hidden, true);
  assert.equal(calls.at(-1), 'hide rocket');
  vm.runInContext('openGame("cases")', context);
  assert.equal(panels.cases.hidden, false);
  assert.equal(context.gameLobby.hidden, true);
  vm.runInContext('openGame("lobby")', context);
  assert.equal(panels.cases.hidden, true);
  assert.deepEqual(calls.slice(-2), ['show cases', 'hide cases']);
  vm.runInContext('openGame("ai"); openGame("lobby")', context);
  assert.equal(panels['ai-chat'].hidden, true);
  assert.deepEqual(calls.slice(-2), ['show ai', 'hide ai']);
  vm.runInContext('openGame("weather")', context);
  assert.equal(panels.weather.hidden, false);
  assert.equal(context.gameLobby.hidden, true);
  vm.runInContext('openGame("lobby")', context);
  assert.equal(panels.weather.hidden, true);
  assert.deepEqual(calls.slice(-2), ['show weather', 'hide weather']);
  vm.runInContext('openGame("libertify"); openGame("weather")', context);
  assert.equal(panels.libertify.hidden, true);
  assert.equal(panels.weather.hidden, false);
  assert.deepEqual(calls.slice(-3), ['show libertify', 'hide libertify', 'show weather']);
  assert.equal(exits.length,4);
  assert.equal(new Set(exits).size,4);
});

test('Word progress from a second device refreshes once and preserves a draft on unchanged polls',async()=>{
  let n=1;
  const f=fixture(async path=>path==='api/players'
    ? {lang:'ru',day:'2026-11-15',players:[{me:true,marks:Array(n)}]}
    : {state:{lang:'ru',day:'2026-11-15',rows:[{},{}]}});
  f.context.state.rows=[{}];
  await f.refresh();
  assert.equal(f.context.typed,'КОШКА');
  n=2;
  await f.refresh();
  assert.equal(f.context.state.rows.length,2);
  assert.equal(f.context.typed,'');
  await f.refresh();
  assert.equal(f.calls.filter(v=>v==='board').length,1);
});
