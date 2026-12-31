const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = () => readFileSync(join(__dirname, 'audio.js'), 'utf8');

function fixture(saved, fetchAmbient) {
  const listeners = new Map();
  const events = [];
  const targets = [];
  let state = saved;
  const makeNode = (id) => ({
    value: '', disabled: false,
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, callback) { listeners.set(`${id}:${name}`, callback); },
  });
  const toggle = makeNode('toggle');
  const volume = makeNode('volume');
  const param = () => ({ value: 0, setValueAtTime() {}, cancelScheduledValues() {},
    setTargetAtTime(...args) { this.value=args[0];targets.push(args); } });
  const node = () => ({ connect(destination) {this.output=destination;}, disconnect() {}, gain: param(), frequency: param() });
  class AudioContext {
    state = 'suspended';
    currentTime = 3;
    sampleRate = 8000;
    resume() { this.state = 'running'; return Promise.resolve(); }
    decodeAudioData(bytes) { return Promise.resolve(bytes); }
    createGain() { return node(); }
    createBuffer(_, length) {
      const channel = new Float32Array(length);
      return { getChannelData: () => channel, duration: length / this.sampleRate };
    }
    createBufferSource() { return this.source(); }
    source() {
      const source = { ...node(), stopAt: undefined, start(when) { this.startAt = when; },
        stop(when = 0) { this.stopAt = when; }, };
      events.push(source);
      return source;
    }
  }
  const document = { hidden: false, getElementById: (id) => id === 'game-audio-toggle' ? toggle : volume,
    addEventListener: (name, callback) => listeners.set(name, callback) };
  const window = { AudioContext };
  runInNewContext(source(), {
    window, document, fetch: fetchAmbient, performance: { now: () => 100 },
    localStorage: { getItem: () => state, setItem: (_, value) => { state = value; } },
  });
  return { audio: window.GameAudio, listeners, events, targets, document, toggle, volume, saved: () => JSON.parse(state) };
}

test('only a real click enables effects and delayed game sounds are cancelled on view switch', async () => {
  const f = fixture();
  const event = { isTrusted: true, target: { closest: () => null } };
  f.audio.play('mines.safe');
  f.listeners.get('click')({ ...event, isTrusted: false });
  f.audio.play('mines.safe');
  assert.equal(f.events.length, 0);
  await f.listeners.get('click')(event);
  f.audio.play('cards.deal', 120);
  f.audio.play('mines.safe');
  assert.ok(f.events.length >= 2);
  assert.equal(f.events[0].startAt, 3.12);
  f.audio.stopGame();
  assert.ok(f.events.every(({ stopAt }) => stopAt === 0));
});

test('mute and volume survive reopening and muting stops a flight loop', async () => {
  const f = fixture('{"enabled":true,"volume":55}');
  assert.equal(f.volume.value, '55');
  await f.listeners.get('click')({ isTrusted: true, target: { closest: () => null } });
  const stop = f.audio.startLoop('rocket.flight');
  assert.equal(typeof stop, 'function');
  assert.ok(f.events.some(({ loop }) => loop));
  await f.listeners.get('toggle:click')();
  assert.ok(f.events.every(({ stopAt }) => stopAt === 0));
  assert.equal(f.toggle['aria-pressed'], 'false');
  assert.deepEqual(f.saved(), { enabled: false, volume: 55 });
  const before = f.events.length;
  f.audio.play('roulette.launch');
  assert.equal(f.events.length, before);
  stop();
});

test('hover and focus never start playback, and hiding stops active audio', async () => {
  const f = fixture();
  const button = { disabled: false, getAttribute: () => null };
  const event = { isTrusted: true, target: { closest: () => button } };
  await f.listeners.get('click')({ ...event, target: { closest: () => null } });
  assert.equal(f.listeners.has('pointerover'), false);
  assert.equal(f.listeners.has('focusin'), false);
  assert.equal(f.events.length, 0);
  await f.listeners.get('click')(event);
  assert.equal(f.events.length, 0);
  f.volume.value = '32';
  f.listeners.get('volume:input')();
  assert.deepEqual(f.saved(), { enabled: true, volume: 32 });
  f.audio.play('mines.safe');
  f.audio.play('mines.blast');
  assert.notEqual(f.events.at(-1).buffer, f.events.at(-2).buffer);
  f.document.hidden = true;
  f.listeners.get('visibilitychange')();
  assert.ok(f.events.every(({ stopAt }) => stopAt === 0));
  f.audio.play('roulette.tick');
  assert.equal(f.events.length, 2);
});

test('slots navigation and controls are silent', async () => {
  const f = fixture();
  f.document.body = { dataset: { game: 'lobby' } };
  const target = { closest: () => ({ dataset: { game: 'slots' } }) };
  const click = { isTrusted: true, target };
  await f.listeners.get('click')(click);
  f.document.body.dataset.game = 'slots';
  const control = { isTrusted: true, target: { closest: () => ({}) } };
  await f.listeners.get('click')(control);
  assert.equal(f.events.length, 0);
});

test('lobby never fetches or starts music, even after audio unlock and navigation', async () => {
  const requests = [];
  const f = fixture(undefined, async url => { requests.push(url); return { ok:false }; });
  const event = { isTrusted:true, target:{ closest:()=>null } };
  f.audio.setLobby(true); f.audio.menuReady();
  await f.listeners.get('click')(event);
  await new Promise(setImmediate);
  f.audio.setLobby(false); f.audio.setLobby(true); f.audio.menuReady();
  assert.deepEqual(requests, []);
  assert.equal(f.events.length, 0);
  assert.equal(f.audio.play('menu.ready'), false);
  assert.equal(f.audio.play('mines.safe'), true);
  assert.equal(f.events.length, 1);
});

test('keyboard focus stays silent until activation, and fast repeated sounds are limited', async () => {
  const f = fixture();
  const button = { disabled: false, getAttribute: () => null };
  const event = { isTrusted: true, target: { closest: () => button } };
  await f.listeners.get('click')({ ...event, target: { closest: () => null } });
  f.listeners.get('keydown')({ isTrusted: true, key: 'Tab' });
  assert.equal(f.events.length, 0);
  await f.listeners.get('click')(event);
  assert.equal(f.events.length, 0);
  assert.equal(f.audio.play('ui.click'), false);
  for (let i = 0; i < 20; i++) f.audio.play('roulette.tick');
  assert.ok(f.events.length < 10);
});

test('flight loop begins on unlock, adjusts intensity, and fades at the end', async () => {
  const f = fixture();
  const stop = f.audio.startLoop('rocket.flight');
  assert.equal(f.events.length, 0);
  await f.listeners.get('click')({ isTrusted: true, target: { closest: () => null } });
  const flight = f.events[0];
  assert.ok(flight.loop);
  const before = f.targets.at(-1)[0];
  stop.setIntensity(1);
  assert.ok(f.targets.at(-1)[0] > before);
  stop();
  assert.equal(f.targets.at(-1)[0], 0);
  assert.ok(flight.stopAt > flight.startAt);
  f.document.hidden = true;
  f.listeners.get('visibilitychange')();
  assert.equal(flight.stopAt, 0);
});

test('safe and mine outcomes differ at the same volume and have soft edges', async () => {
  const f = fixture();
  await f.listeners.get('click')({ isTrusted: true, target: { closest: () => null } });
  f.audio.play('mines.safe');
  f.audio.play('mines.blast');
  const [safe, blast] = f.events.map(event => event.buffer.getChannelData(0));
  for (const clip of [safe, blast]) {
    assert.equal(clip[0], 0);
    assert.ok(Math.abs(clip.at(-1)) < .001);
    assert.ok(clip.some(sample => Math.abs(sample) > .02));
    assert.ok(clip.every(sample => Math.abs(sample) < .24));
  }
  const tail = safe.slice(-Math.floor(safe.length / 2));
  const safeCrossings = tail.reduce((count, sample, index) => count + (index > 0 && sample * tail[index - 1] < 0), 0);
  assert.ok(safeCrossings > 40, 'the wooden safe-cell cue retains a distinct tonal tail');
  assert.notDeepEqual(safe, blast);
});


test('Premium confirmation is one short original sound, not a click; mute and effects volume respected', async () => {
  const f = fixture();
  await f.audio.preparePremiumPurchase();
  assert.equal(f.events.length, 0, 'preparing a real checkout is silent');
  await f.audio.premiumPurchased();
  assert.equal(f.events.length, 1);
  const clip=f.events[0].buffer.getChannelData(0);
  assert.ok(f.events[0].buffer.duration > .65 && f.events[0].buffer.duration < 1.5);
  assert.ok(clip.some(x=>Math.abs(x)>.035));
  assert.equal(clip[0],0);assert.ok(Math.abs(clip.at(-1))<.001);
  assert.ok(clip.every(x=>Number.isFinite(x)&&Math.abs(x)<.55));
  await f.audio.premiumPurchased();assert.equal(f.events.length,1,'duplicate confirmation cannot stack sound');
  f.audio.channels(100,0);await f.audio.premiumPurchased();assert.equal(f.events.length,1);
  const disabled=fixture('{"enabled":false,"volume":50}');
  await disabled.audio.preparePremiumPurchase();await disabled.audio.premiumPurchased();assert.equal(disabled.events.length,0);
});

test("discrete case star impact starts one buffer, respects mute and effects slider",async()=>{
 const f=fixture('{"enabled":true,"volume":50}');
 await f.listeners.get('click')({isTrusted:true,target:{closest:()=>null}});
 const before=f.events.length;
 f.audio.playCaseStar(0,1);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.events.length,before+1);
 assert.ok(f.events.at(-1).buffer.duration>.15&&f.events.at(-1).buffer.duration<.5);
 f.audio.channels(100,0);f.audio.playCaseStar(1,2);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.events.length,before+1);
 f.audio.channels(100,100);await f.listeners.get('toggle:click')();
 f.audio.playCaseStar(0,1);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.events.length,before+1);
});


test("Premium plays the downloaded ElevenLabs clip exactly once after success", async()=>{
 const requested=[],clip={duration:2,channels:2};
 const f=fixture(undefined,async url=>{requested.push(url);return {ok:true,arrayBuffer:async()=>clip}});
 await f.audio.preparePremiumPurchase();
 assert.deepEqual(requested,["static/premium-success46.wav"]);
 assert.equal(f.events.length,0);
 await Promise.all([f.audio.premiumPurchased(),f.audio.premiumPurchased()]);
 assert.equal(f.events.length,1);assert.equal(f.events[0].buffer,clip);
 assert.deepEqual(requested,["static/premium-success46.wav"]);
 const muted=fixture('{"enabled":false,"volume":50}',async()=>{throw Error("unexpected fetch")});
 await muted.audio.preparePremiumPurchase();await muted.audio.premiumPurchased();assert.equal(muted.events.length,0);
});


test("A second confirmed renewal plays even before the previous reward tail finishes", async()=>{
 const clip={duration:2};const f=fixture(undefined,async()=>({ok:true,arrayBuffer:async()=>clip}));
 await f.audio.preparePremiumPurchase();
 await f.audio.premiumPurchased(1900000000000);
 await f.audio.premiumPurchased(1900000000000);
 await f.audio.premiumPurchased(1902600000000);
 assert.equal(f.events.length,2);assert.ok(f.events[0].stopAt!==undefined);
});

test("summon plays through the same calibrated cue path as cases and mute prevents buffer starts", async()=>{
 const clip={duration:10},f=fixture('{"enabled":true,"volume":50}',async()=>({ok:true,arrayBuffer:async()=>clip}));
 await f.listeners.get('click')({isTrusted:true,target:{closest:()=>null}});
 f.audio.playCaseSound('opening');f.audio.playCaseSound('summonGold');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.events.length,2);
 const [opening,summon]=f.events;
 assert.equal(opening.output.output,summon.output.output,'summon should not be double-attenuated by game bus');
 assert.ok(opening.output.gain.value>=4);
 assert.ok(summon.output.gain.value>=1);
 assert.equal(summon.output.output.gain.value,.5);
 f.audio.channels(100,0);
 f.audio.playCaseSound('summonGold');f.audio.play('mines.safe');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.events.length,2);
 assert.equal(summon.output.output.gain.value,0);
 f.audio.channels(100,100);f.volume.value='0';f.listeners.get('volume:input')();
 f.audio.playCaseSound('opening');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.events.length,2);
 assert.equal(f.saved().volume,0);
});
test("ordinary effects gain obeys the user's actual selected slider value",async()=>{
 const f=fixture('{"enabled":true,"volume":50}');
 await f.listeners.get('click')({isTrusted:true,target:{closest:()=>null}});
 f.audio.play('mines.safe');
 assert.equal(f.events[0].output.output.output.gain.value,.5);
});
