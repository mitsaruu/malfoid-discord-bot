"use strict";

(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const toggle = document.getElementById("game-audio-toggle");
  const slider = document.getElementById("game-audio-volume");
  const storageKey = "malfoid-game-audio";
  const clips = new Map();
  const caseClips = new Map();
  const active = new Set();
  const loops = new Set();
  const lastCue = new Map();
  let context, premiumClip, premiumVoice, lastPremiumReceipt = 0;
  let mix;
  let effectsBus, caseBus, caseLimiter, effectsVolume=1;
  let master;
  let enabled = true;
  let volume = 50;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved?.enabled === "boolean") enabled = saved.enabled;
    if (Number.isFinite(saved?.volume)) volume = Math.max(0, Math.min(100, Math.round(saved.volume)));
  } catch { /* The Activity can run without browser storage. */ }

  const tone = (duration, gain, from, to = from, offset = 0) => ({ duration, gain, from, to, offset });
  const noise = (duration, gain, cutoff, offset = 0) => ({ duration, gain, cutoff, offset });
  const wood = (gain, pitch) => [tone(.067, gain, pitch, pitch * .77), noise(.05, gain * .65, 630)];
  const warmPair = (lower, higher) => [tone(.22, .105, lower), tone(.28, .09, higher, higher, .105)];
  const warmChord = (notes, duration, level) => notes.map((frequency, index) =>
    tone(duration, level, frequency, frequency, index * .026));
  const effects = {
    "roulette.tick": wood(.034, 337),
    "roulette.launch": [noise(.16, .08, 460), tone(.17, .082, 140, 101)],
    "roulette.land": wood(.085, 245),
    "roulette.win": warmPair(174.61, 261.63),
    "roulette.loss": [noise(.22, .058, 420), tone(.20, .050, 149, 139)],
    "cards.deal": [noise(.132, .085, 1220), noise(.084, .035, 500)],
    "cards.place": [noise(.058, .042, 410), tone(.064, .022, 122, 85)],
    "cards.flip": [noise(.117, .101, 1050), tone(.072, .023, 181, 139, .032)],
    "cards.bet": [tone(.084, .060, 245, 152), noise(.069, .070, 670), tone(.062, .041, 291, 212, .047)],
    "round.win": warmChord([130.81, 196, 261.63], .34, .067),
    "round.loss": [tone(.30, .11, 176, 138)],
    "round.push": [tone(.24, .085, 164.81)],
    "mines.safe": [...wood(.066, 271), tone(.195, .066, 329.63, 317, .032)],
    "mines.blast": [tone(.215, .145, 90, 43), noise(.25, .16, 300)],
    "coin.launch": [noise(.123, .054, 760), tone(.14, .061, 243, 339)],
    "coin.land": [...wood(.067, 324), tone(.116, .040, 221, 193, .065)],
    "inventory.sell": [
      noise(.028, .11, 4200), tone(.21, .17, 1568), tone(.13, .10, 2640),
      tone(.11, .08, 2093, 2093, .044),
    ],
    "rocket.count": [tone(.085, .047, 135)],
    "rocket.launch": [noise(.36, .12, 405), tone(.325, .102, 65, 96)],
    "rocket.cashout": warmPair(164.81, 246.94),
    "rocket.crash": [tone(.205, .14, 89, 49), noise(.22, .13, 345)],
    // One original crystal shimmer for a confirmed Premium purchase. The
    // inharmonic bell partials overlap instead of forming a musical melody.
    "premium.success": [
      noise(.18, .035, 3100), tone(.24, .043, 390, 690),
      tone(.91, .112, 660, 660, .065), tone(.74, .084, 1039, 1039, .07),
      tone(.63, .055, 1473, 1473, .075), tone(.48, .045, 2531, 2531, .085),
      tone(.37, .027, 3457, 3457, .092), noise(.28, .024, 6600, .068),
    ],
  };

  const quietCues = new Set(["roulette.tick",
    "cards.deal", "cards.place", "cards.flip", "cards.bet", "rocket.count"]);
  const minGap = { "roulette.tick": .065, "premium.success": 1.8 };
  // Gains calibrated against decoded peaks/RMS of the existing local SFX.
  // The source assets remain unchanged; each volume control is applied once.
  const caseSounds = {
    opening: { file: "case-opening.mp3", level: 5.2 },
    secret: { file: "case-secret.mp3", level: .30 },
    legendary: { file: "drop46-legendary.wav", level: 4.0 },
    mythic: { file: "drop46-mythic.mp3", level: 1.8 },
    arcane: { file: "drop46-arcane.mp3", level: 2.1 },
    beyond: { file: "drop46-beyond.mp3", level: 3.2 },
    summonGold: { file: "drop46-summonGold.mp3", level: 1.45 },
    summonWand: { file: "drop46-summonWand.mp3", level: 1.08 },
    summonPurple: { file: "drop46-summonPurple.mp3", level: 1.35 },
    summonBlue: { file: "drop46-summonBlue.mp3", level: 1.5 },
    summonPet: { file: "drop46-summonPet.mp3", level: 1.5 },
    summonStar: { file: "drop46-summonStar.mp3", level: .95 },
    summonBook: { file: "drop46-summonBook.mp3", level: 1.0 },
  };

  function renderSettings() {
    if (toggle) {
      toggle.disabled = !Audio;
      toggle.setAttribute("aria-pressed", String(Boolean(Audio && enabled)));
      toggle.textContent = enabled ? "Звук вкл." : "Звук выкл.";
    }
    if (slider) {
      slider.value = String(volume);
      slider.disabled = !Audio || !enabled;
    }
    if (master) master.gain.setTargetAtTime(enabled ? volume / 100 : 0, context.currentTime, .02);
    caseBus?.gain.setTargetAtTime(enabled ? volume / 100 * effectsVolume : 0, context.currentTime, .02);
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify({ enabled, volume })); }
    catch { /* Settings still apply for this visit. */ }
  }

  function prepareAudio() {
    if (!Audio || context || !enabled || document.hidden) return;
    try {
      context = new Audio();
      master = context.createGain();
      mix = context.createDynamicsCompressor?.() || master;
      if (mix !== master) {
        mix.threshold.value = -23;
        mix.knee.value = 12;
        mix.ratio.value = 5;
        mix.attack.value = .012;
        mix.release.value = .16;
        mix.connect(master);
      }
      effectsBus=context.createGain();
      effectsBus.gain.value=effectsVolume; effectsBus.connect(mix);
      // Cases use the demo's own cue gain and a light protective limiter,
      // not the unrelated quiet game-effects compressor. Both sliders still apply.
      caseBus=context.createGain();caseBus.gain.value=volume/100*effectsVolume;
      caseLimiter=context.createDynamicsCompressor?.();
      if(caseLimiter){
        caseLimiter.threshold.value=-4;caseLimiter.knee.value=0;caseLimiter.ratio.value=20;
        caseLimiter.attack.value=.001;caseLimiter.release.value=.09;
        caseBus.connect(caseLimiter);master.connect(caseLimiter);caseLimiter.connect(context.destination);
      }else {caseBus.connect(context.destination);master.connect(context.destination);}
      context.addEventListener?.("statechange", refreshAudio);
      renderSettings();
    } catch { /* Some clients do not expose usable audio output. */ }
  }

  async function unlock() {
    prepareAudio();
    try {
      if (enabled && !document.hidden && context && context.state !== "running") await context.resume();
    } catch { /* This client did not permit playback yet. */ }
    refreshAudio();
  }

  function periodicBed(name) {
    const duration = 3.2;
    const rate = Math.min(context.sampleRate, 12000);
    const frames = Math.round(duration * rate);
    const buffer = context.createBuffer(1, frames, rate);
    const samples = buffer.getChannelData(0);
    const partials = [[57, .025], [82, .016], [126, .012], [173, .010], [228, .006], [283, .005], [368, .003], [449, .002]];
    // Integer cycles close every partial and its slow modulation at the loop seam.
    for (const [index, [frequency, gain]] of partials.entries()) {
      const cycles = Math.round(frequency * duration);
      const offset = index * 2.39996;
      for (let frame = 0; frame < frames; frame++) {
        const phase = 2 * Math.PI * frame / frames;
        const drift = .87 + .13 * Math.sin(phase * (1 + index % 2) + offset);
        samples[frame] += Math.sin(cycles * phase + offset + .5 * Math.sin(phase + offset)) * gain * drift;
      }
    }
    const texture = Float32Array.from({ length: frames }, () => Math.random() * 2 - 1);
    let low = 0;
    let high = 0;
    for (let frame = -Math.ceil(rate / 20); frame < frames; frame++) {
      const sample = texture[(frame + frames) % frames];
      high += .28 * (sample - high);
      low += .061 * (sample - low);
      if (frame >= 0) {
        const drift = .82 + .18 * Math.sin(2 * Math.PI * frame / frames);
        samples[frame] += (high - low) * .040 * drift;
      }
    }
    return buffer;
  }

  function effectBuffer(layers) {
    const rate = context.sampleRate;
    const length = Math.max(...layers.map(({ offset, duration }) => offset + duration));
    const buffer = context.createBuffer(1, Math.ceil(length * rate), rate);
    const samples = buffer.getChannelData(0);
    for (const { offset, duration, gain, cutoff, from, to } of layers) {
      const start = Math.round(offset * rate);
      const frames = Math.min(samples.length - start, Math.round(duration * rate));
      const filter = cutoff ? 1 - Math.exp(-2 * Math.PI * cutoff / rate) : 0;
      const attack = rate * Math.min(.031, duration / 4);
      let phase = 0;
      let low = 0;
      for (let frame = 0; frame < frames; frame++) {
        const progress = frame / frames;
        const rise = Math.min(1, frame / attack);
        const envelope = rise * rise * (1 - progress) ** 2;
        let value;
        if (cutoff) {
          low += filter * (Math.random() * 2 - 1 - low);
          value = low;
        } else {
          phase += 2 * Math.PI * (from + (to - from) * progress) / rate;
          value = Math.sin(phase);
        }
        samples[start + frame] += value * gain * envelope;
      }
    }
    return buffer;
  }

  function clipFor(name) {
    if (!clips.has(name)) clips.set(name, effects[name] ? effectBuffer(effects[name]) : periodicBed(name));
    return clips.get(name);
  }

  function loadCaseSound(name) {
    if (!caseClips.has(name)) {
      const load = (async () => {
        const response = await fetch(`static/${caseSounds[name].file}`);
        if (!response.ok) throw new Error("Case sound unavailable");
        return context.decodeAudioData(await response.arrayBuffer());
      })().catch(() => {
        caseClips.delete(name);
        return null;
      });
      caseClips.set(name, load);
    }
    return caseClips.get(name);
  }

  // The downloaded ElevenLabs SFX v3 asset is decoded once; no runtime API key or service call.
  function loadPremiumSound() {
    if (!premiumClip) premiumClip = (async()=>{
      try {
        const response = await fetch("static/premium-success46.wav");
        if (!response.ok) return null;
        return await context.decodeAudioData(await response.arrayBuffer());
      } catch { return null; }
    })();
    return premiumClip;
  }

  function prepareCaseSounds() {
    prepareAudio();
    if (!context) return;
    for (const name of Object.keys(caseSounds)) if (!name.startsWith("summon")) void loadCaseSound(name);
  }

  function playCaseSound(name, startOffset = 0) {
    if (!enabled || !volume || !effectsVolume || document.hidden || !Object.hasOwn(caseSounds, name)) return;
    const started = performance.now();
    let cancelled = false;
    let voice;
    void unlock().then(async () => {
      if (cancelled || !canPlay()) return;
      const buffer = await loadCaseSound(name);
      const offset = Math.max(0,Number(startOffset)||0) + (name === "opening" ? (performance.now() - started) / 1000 : 0);
      if (cancelled || !canPlay() || !buffer || offset >= buffer.duration) return;
      voice = startSound(`case.${name}`, context.currentTime, false, caseSounds[name].level, { buffer, offset });
    });
    return (fadeMs = 0) => {
      cancelled = true;
      if (voice) stop(voice, fadeMs / 4000);
    };
  }

  function playCaseStar(index,count) {
    if(!enabled||!volume||!effectsVolume||document.hidden||!Number.isInteger(index)||index<0||index>=count||count>7)return;
    let voice,cancelled=false;
    void unlock().then(()=>{
      if(cancelled||!canPlay()||!effectsVolume)return;
      const rate=context.sampleRate,last=index===count-1,key=`case.star.${index}.${last}`;
      if(!clips.has(key)){
        const duration=.19*(last?1.95:1)+.01,buffer=context.createBuffer(1,Math.ceil(duration*rate),rate),samples=buffer.getChannelData(0);
        for(const [ratio,peak,tail] of [[1,.074,.19],[2.38,.032,.12],[3.72,.013,.06]]){
          const f=(1280+148*index)*ratio,end=tail*(last?1.95:1);
          if(f>=rate/2)continue;
          let phase=0;
          for(let i=0;i<samples.length;i++){
            const t=i/rate;if(t>=end)break;
            const frequency=f*(t<.03?Math.pow(1.04,1-t/.03):1);
            phase+=2*Math.PI*frequency/rate;
            const envelope=t<.006?.0001*Math.pow(peak/.0001,t/.006):peak*Math.pow(.0001/peak,(t-.006)/(end-.006));
            samples[i]+=Math.sin(phase)*envelope;
          }
        }
        clips.set(key,buffer);
      }
      voice=startSound("case.star",context.currentTime,false,2.2,{buffer:clips.get(key)});
    });
    return ()=>{cancelled=true;if(voice)stop(voice,.006)};
  }

  function canPlay() {
    return enabled && volume > 0 && effectsVolume > 0 && !document.hidden && context?.state === "running";
  }

  function disconnect(voice) {
    active.delete(voice);
    voice.source.disconnect();
    voice.gain.disconnect();
    voice.filter?.disconnect();
  }

  function retarget(voice, level, fade) {
    const now = context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(level, Math.max(now, voice.start), fade);
  }

  function stop(voice, fade = 0) {
    if (!active.has(voice)) return;
    if (fade && voice.start <= context.currentTime) {
      retarget(voice, 0, fade);
      voice.source.stop(context.currentTime + 4 * fade);
    } else {
      voice.source.onended = null;
      voice.source.stop();
      disconnect(voice);
    }
  }

  function stopSounds(includeUi) {
    for (const voice of active) {
      if (includeUi || !voice.name.startsWith("ui.")) stop(voice);
    }
    if (includeUi) lastCue.clear();
  }

  function startSound(name, start, loop, level, { buffer = clipFor(name), offset = 0 } = {}) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = name === "rocket.flight" ? context.createBiquadFilter?.() : undefined;
    const voice = { source, gain, filter, name, start, end: loop ? Infinity : start + buffer.duration - offset };
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = loop ? 0 : level;
    if (filter) {
      filter.type = "lowpass";
      filter.frequency.value = 505;
      source.connect(filter);
      filter.connect(gain);
    } else source.connect(gain);
    gain.connect((name === "premium.success.file" || name.startsWith("case."))&&caseBus?caseBus:effectsBus);
    source.onended = () => disconnect(voice);
    active.add(voice);
    source.start(start, offset);
    return voice;
  }

  function play(name, delay = 0) {
    if (!canPlay() || !Object.hasOwn(effects, name)) return false;
    const start = context.currentTime + Math.max(0, Number(delay) || 0) / 1000;
    const gap = minGap[name];
    if (gap && start - (lastCue.get(name) ?? -Infinity) < gap) return false;
    let simultaneous = 0;
    for (const voice of active) {
      if (!voice.source.loop && voice.start <= start + .015 && voice.end > start) simultaneous++;
    }
    if (active.size >= 24 || (quietCues.has(name) && simultaneous >= 4)) return false;
    startSound(name, start, false, 1.35 / (1 + simultaneous * .43));
    if (gap) lastCue.set(name, start);
    return true;
  }

  function tuneLoop(loop) {
    retarget(loop.voice, .56 + loop.intensity * .33, .10);
    loop.voice.filter?.frequency.setTargetAtTime(505 + loop.intensity * 290, context.currentTime, .14);
  }

  function refreshLoops() {
    if (!canPlay()) return;
    for (const loop of loops) {
      if (active.has(loop.voice)) continue;
      loop.voice = startSound(loop.name, context.currentTime, true, 0);
      tuneLoop(loop);
    }
  }

  function startLoop(name) {
    if (name !== "rocket.flight") return () => {};
    const loop = { name, intensity: .25, voice: undefined };
    loops.add(loop);
    refreshLoops();
    const end = () => {
      loops.delete(loop);
      if (loop.voice) stop(loop.voice, .035);
    };
    end.setIntensity = (level) => {
      if (!Number.isFinite(level)) return;
      loop.intensity = Math.max(0, Math.min(1, level));
      if (active.has(loop.voice)) tuneLoop(loop);
    };
    return end;
  }

  function refreshAudio() { refreshLoops(); }

  function quietView() {
    return ["cases", "slots"].includes(document.body?.dataset.game);
  }

  function buttonAt(target) {
    if (quietView()) return null;
    const button = target?.closest?.("button, summary, [role='button']");
    if (["cases", "slots"].includes(button?.dataset?.game)) return null;
    return button && !button.disabled && button.getAttribute?.("aria-disabled") !== "true" ? button : null;
  }

  window.GameAudio = {
    channels(_music,effects){
      effectsVolume=Number.isFinite(effects)?Math.max(0,Math.min(100,effects))/100:effectsVolume;
      if(!effectsVolume && context)stopSounds(true);
      effectsBus?.gain.setTargetAtTime(effectsVolume,context.currentTime,.025);
      caseBus?.gain.setTargetAtTime(enabled?volume/100*effectsVolume:0,context.currentTime,.025);
      refreshLoops();
    },
    play, startLoop, prepareCaseSounds, playCaseSound, playCaseStar,
    // The confirmation gesture unlocks the parent context silently. Play only
    // on receipt of a successful, newly extended server entitlement.
    async preparePremiumPurchase() {
      await unlock();
      if (canPlay() && effectsVolume > 0) void loadPremiumSound();
    },
    async premiumPurchased(until) {
      if (!enabled || !volume || effectsVolume <= 0 || document.hidden) return false;
      await unlock();
      if (!canPlay() || effectsVolume <= 0) return false;
      const buffer = await loadPremiumSound();
      if (!canPlay() || effectsVolume <= 0) return false;
      const start = context.currentTime, receipt = Number(until);
      const verifiedReceipt = Number.isFinite(receipt) && receipt > 0;
      if (verifiedReceipt ? receipt <= lastPremiumReceipt : start - (lastCue.get("premium.success") ?? -Infinity) < minGap["premium.success"]) return false;
      if (verifiedReceipt) lastPremiumReceipt = receipt;
      if (premiumVoice) stop(premiumVoice, .02);
      lastCue.set("premium.success", start);
      premiumVoice = buffer ? startSound("premium.success.file", start, false, 1.2, {buffer}) : startSound("premium.success", start, false, 1);
      return true;
    },
    async inventorySold(signal) {
      if (!enabled || !volume || document.hidden) return;
      await unlock();
      if (!signal.aborted) play("inventory.sell");
    },
    stopGame() { loops.clear(); stopSounds(false); },
    // Existing callers stay compatible, but there is intentionally no lobby soundtrack.
    setLobby() {}, menuReady() {},
  };

  document.addEventListener("click", async (event) => {
    if (!event.isTrusted) return;
    await unlock();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (!event.isTrusted || !["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    void unlock();
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopSounds(true);
    else refreshAudio();
  });

  toggle?.addEventListener("click", async () => {
    enabled = !enabled;
    if (!enabled) stopSounds(true);
    renderSettings();
    save();
    if (enabled) {
      await unlock();
    }
  });
  slider?.addEventListener("input", () => {
    volume = Number(slider.value);
    if (!volume) stopSounds(true);
    renderSettings();
    save();
    refreshAudio();
  });
  renderSettings();
})();
