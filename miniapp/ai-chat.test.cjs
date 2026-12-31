const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

function fixture(request, {
  image = async () => null, clock = { Date, setTimeout, clearTimeout }, legacyMarkup = false, mobile = false, profile = null, localStorage,
} = {}) {
  class Element extends EventTarget {
    hidden = false;
    value = "";
    dataset = {};
    children = [];
    styleValues = new Map();
    style = { setProperty: (key, value) => this.styleValues.set(key, value), removeProperty: key => this.styleValues.delete(key) };
    setAttribute() {}
    removeAttribute() {}
    replaceChildren(...children) { this.children = children; }
    append(...children) { this.children.push(...children); }
    showModal() { this.open = true; }
    remove() {}
    focus() { document.activeElement = this; }
  }
  const nodes = new Map();
  const choiceIds = new Set(["ai-model", "ai-model-hydrogen", "ai-thinking", "ai-thinking-minimal"]);
  const document = Object.assign(new EventTarget(), {
    getElementById(id) {
      if (legacyMarkup && choiceIds.has(id)) return null;
      if (!nodes.has(id)) nodes.set(id, new Element());
      return nodes.get(id);
    },
    createElement() { return new Element(); },
    body: new Element(),
    visibilityState: "visible",
  });
  const window = Object.assign(new EventTarget(), {
    innerWidth: 390,
    matchMedia: () => Object.assign(new EventTarget(), { matches: mobile }),
  });
  const source = readFileSync(join(__dirname, "ai-chat.js"), "utf8");
  const createView = runInNewContext(source + "\ncreateAiChat", {
    document, window, AbortController, URL, crypto, localStorage, ...clock,
    FileReader: class {
      readAsDataURL() {
        this.result = "data:image/png;base64,YnN0";
        this.onload();
      }
    },
  });
  const view = createView({ request, image, profile });
  return { view, get: id => document.getElementById(id) };
}

const settle = () => new Promise(resolve => setImmediate(resolve));
const quota = { limit: 5, remaining: 1, reset_at: Math.floor(Date.now() / 1000) + 60 };

function change(node, value, type = "change") {
  node.value = value;
  node.dispatchEvent(new Event(type));
}

test("the shared mobile drawer opens from the left edge and from its header button", () => {
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) {
      const styleValues = new Map();
      nodes.set(id, Object.assign(new EventTarget(), {
        dataset: {}, clientWidth: 320, scrollWidth: 320, styleValues,
        style: { setProperty: (key, value) => styleValues.set(key, value), removeProperty: key => styleValues.delete(key) },
        closest() { return null; }, setAttribute() {}, removeAttribute() {}, focus() {},
      }));
    }
    return nodes.get(id);
  };
  const document = Object.assign(new EventTarget(), {
    body: { dataset: { game: "libertify" } },
    getElementById: get,
  });
  const source = readFileSync(join(__dirname, "app.js"), "utf8");
  const menuSource = source.slice(source.indexOf("function createActivityMenu()"), source.indexOf("// ---------- Связь с Discord"));
  runInNewContext(menuSource + "\ncreateActivityMenu()", {
    document, window: { matchMedia: () => Object.assign(new EventTarget(), { matches: true }) },
  });
  const shell = get("activity-shell");
  const touch = (type, x, y) => {
    const event = new Event(type, { cancelable: true });
    const point = { clientX: x, clientY: y, identifier: 7 };
    Object.assign(event, { touches: [point], changedTouches: [point] });
    shell.dispatchEvent(event);
    return event;
  };

  touch("touchstart", 5, 100);
  assert.equal(touch("touchmove", 44, 101).defaultPrevented, true);
  assert.equal(shell.styleValues.get("--drawer-offset"), "-87.8125%");
  touch("touchend", 44, 101);
  assert.equal(shell.dataset.menuOpen, undefined);
  assert.equal(shell.styleValues.has("--drawer-offset"), false);

  touch("touchstart", 5, 100);
  touch("touchmove", 74, 103);
  touch("touchend", 74, 103);
  assert.equal(shell.dataset.menuOpen, "");

  touch("touchstart", 270, 100);
  touch("touchmove", 201, 101);
  touch("touchend", 201, 101);
  assert.equal(shell.dataset.menuOpen, undefined);
  assert.equal(get("activity-content").inert, false);

  get("game-menu-toggle").dispatchEvent(new Event("click"));
  assert.equal(shell.dataset.menuOpen, "");
});

test("a failed upload keeps the draft and preview, and retries with the original ID at zero quota", async t => {
  const calls = [];
  const { view, get } = fixture(async (path, body) => {
    if (path === "api/ai") {
      return { chats: [], quota: { ...quota, remaining: calls.length ? 0 : 1 } };
    }
    assert.equal(path, "api/ai/send");
    calls.push(JSON.parse(JSON.stringify(body)));
    if (calls.length === 1) throw Object.assign(new Error("Send failed"), { status: 429 });
    return {
      chat: { id: "created", title: "Prompt" },
      turns: [{ id: "turn", prompt: "Prompt", answer: "Answer", image: false }],
      quota: { ...quota, remaining: 0 },
    };
  });
  t.after(() => view.disconnect("Disconnected"));
  view.show();
  await settle();
  const prompt = get("ai-prompt");
  const preview = get("ai-preview");
  const input = get("ai-file");
  change(get("ai-model"), "hydrogen");
  change(get("ai-thinking"), "high");
  prompt.value = "Prompt";
  prompt.dispatchEvent(new Event("input"));
  input.files = [new File(["bst"], "image.png", { type: "image/png" })];
  input.dispatchEvent(new Event("change"));
  await settle();
  const form = get("ai-composer");
  form.dispatchEvent(new Event("submit", { cancelable: true }));
  await settle();
  assert.equal(prompt.value, "Prompt");
  assert.equal(preview.hidden, false);
  assert.equal(get("ai-model-hydrogen").disabled, true);
  assert.equal(get("ai-send").disabled, false);
  form.dispatchEvent(new Event("submit", { cancelable: true }));
  await settle();
  assert.equal(calls.length, 2);
  assert.ok(calls[0].request_id);
  assert.deepEqual(calls[1], calls[0]);
  assert.equal(calls[1].model, "hydrogen");
  assert.equal(calls[1].thinking, "high");
  assert.deepEqual(calls[1].image, { mime: "image/png", data: "YnN0" });
  assert.equal(prompt.value, "");
  assert.equal(preview.hidden, true);
  assert.equal(get("ai-thread").children.length, 1);
  assert.equal(get("ai-model").value, "hydrogen");
  assert.equal(get("ai-thinking").value, "high");
});

test("an image-only send saves the turn and loads its private attachment", async t => {
  const images = [];
  let sent;
  const { view, get } = fixture(async (path, body) => {
    if (path === "api/ai") return { chats: [], quota };
    sent = body;
    return {
      chat: { id: "created", title: "Image" },
      turns: [{ id: "uploaded", prompt: "", answer: "Answer", image: true }],
      quota: { ...quota, remaining: 0 },
    };
  }, { image: async id => { images.push(id); return new Blob(["bst"], { type: "image/png" }); } });
  t.after(() => view.disconnect("Disconnected"));
  view.show();
  await settle();
  const input = get("ai-file");
  input.files = [new File(["bst"], "image.heic", { type: "image/heic" })];
  input.dispatchEvent(new Event("change"));
  assert.equal(get("ai-preview").hidden, true);
  assert.match(get("ai-status").textContent, /PNG, JPEG и WebP/);
  input.files = [new File(["bst"], "image.png", { type: "image/png" })];
  input.dispatchEvent(new Event("change"));
  assert.equal(get("ai-send").disabled, false);
  get("ai-composer").dispatchEvent(new Event("submit", { cancelable: true }));
  await settle();
  assert.equal(sent.prompt, "");
  assert.equal(sent.image.mime, "image/png");
  assert.equal(sent.model, "auto");
  assert.equal(sent.thinking, "medium");
  assert.deepEqual(images, ["uploaded"]);
  view.hide();
});

test("an open chat refreshes exhausted quota automatically at the server reset time", async t => {
  const reset = Date.UTC(2026, 10, 25, 21);
  let currentTime = reset - 5000;
  let timer;
  const { view, get } = fixture(async path => {
    assert.equal(path, "api/ai");
    const remaining = currentTime < reset ? 0 : 5;
    return { chats: [], quota: { limit: 5, remaining, reset_at: (reset + (remaining ? 86400000 : 0)) / 1000 } };
  }, {
    clock: {
      Date: class extends Date { constructor() { super(currentTime); } static now() { return currentTime; } },
      setTimeout: (callback, delay) => { timer = { callback, delay }; return timer; },
      clearTimeout: () => { timer = null; },
    },
  });
  t.after(() => view.disconnect("Disconnected"));
  view.show();
  await settle();
  const prompt = get("ai-prompt");
  change(prompt, "Draft", "input");
  assert.equal(get("ai-model-hydrogen").disabled, true);
  assert.equal(get("ai-send").disabled, false);
  assert.match(get("ai-quota").textContent, /00:00 МСК/);
  assert.equal(timer.delay, 6000);
  currentTime += timer.delay;
  await timer.callback();
  assert.equal(get("ai-model-hydrogen").disabled, false);
  assert.equal(get("ai-send").disabled, false);
  assert.equal(prompt.value, "Draft");
  assert.match(get("ai-quota").textContent, /Malfoid Pro.*5 из 5/);
});

test("changing either choice starts a new request and minimal is exclusive to Flash-Lite", async t => {
  const calls = [];
  const { view, get } = fixture(async (path, body) => {
    if (path === "api/ai") return { chats: [], quota: { ...quota, remaining: calls.length ? 0 : 1 } };
    calls.push(body);
    throw new Error("Send failed");
  });
  t.after(() => view.disconnect("Disconnected"));
  view.show();
  await settle();
  const model = get("ai-model");
  const thinking = get("ai-thinking");
  const minimal = get("ai-thinking-minimal");
  const send = get("ai-send");
  const submit = async () => {
    get("ai-composer").dispatchEvent(new Event("submit", { cancelable: true }));
    await settle();
  };
  change(get("ai-prompt"), "Draft", "input");
  assert.equal(model.value, "auto");
  assert.equal(thinking.value, "medium");
  assert.equal(minimal.disabled, true);
  change(model, "hydrogen");
  assert.equal(minimal.disabled, true);
  await submit();
  assert.equal(send.disabled, false);
  change(thinking, "low");
  assert.equal(send.disabled, true);
  await submit();
  assert.equal(calls.length, 1);
  change(model, "flash_lite");
  assert.equal(minimal.disabled, false);
  assert.equal(send.disabled, false);
  change(thinking, "minimal");
  await submit();
  assert.equal(calls[1].model, "flash_lite");
  assert.equal(calls[1].thinking, "minimal");
  assert.notEqual(calls[1].request_id, calls[0].request_id);
  change(model, "auto");
  assert.equal(thinking.value, "medium");
  assert.equal(minimal.disabled, true);
  await submit();
  assert.equal(calls[2].model, "auto");
  assert.equal(calls[2].thinking, "medium");
  change(thinking, "low");
  await submit();
  assert.equal(calls[3].model, "auto");
  assert.equal(calls[3].thinking, "low");
  assert.notEqual(calls[3].request_id, calls[2].request_id);
});

test("cached markup sends the legacy payload at zero Hydrogen quota", async t => {
  let sent;
  const { view, get } = fixture(async (path, body) => {
    if (path === "api/ai") return { chats: [], quota: { ...quota, remaining: 0 } };
    sent = body;
    return { chat: { id: "created", title: "Prompt" }, turns: [] };
  }, { legacyMarkup: true });
  t.after(() => view.disconnect("Disconnected"));
  view.show();
  await settle();
  change(get("ai-prompt"), "Draft", "input");
  assert.equal(get("ai-send").disabled, false);
  get("ai-composer").dispatchEvent(new Event("submit", { cancelable: true }));
  await settle();
  assert.equal(sent.prompt, "Draft");
  assert.ok(sent.request_id);
  assert.equal("model" in sent, false);
  assert.equal("thinking" in sent, false);
  assert.equal(get("ai-status").textContent, "");
});

test("energy shows real prices and permits Basic when Pro runs out", async t => {
  const { view, get } = fixture(async () => ({ chats: [], memory: "", quota: {
    ...quota, energy: 18, capacity: 100, basic_cost: 2, pro_cost: 20, remaining: 0,
  } }));
  t.after(() => view.disconnect("Disconnected"));
  view.show();
  await settle();
  change(get("ai-prompt"), "Hello", "input");
  assert.match(get("ai-quota").textContent, /18\/100.*2/);
  assert.equal(get("ai-model-hydrogen").disabled, true);
  assert.equal(get("ai-send").disabled, false);
});

test("projects and favorites persist on the device for only the current Discord profile", async t => {
  const values = new Map();
  const localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  async function login(id) {
    const profile = { id, name: "Кирилл", avatar: async () => null };
    const { view, get } = fixture(async () => ({ chats: [{id:"1", title:"Задача"}, {id:"2", title:"Рим"}], quota }), { profile, localStorage });
    t.after(() => view.disconnect("Disconnected"));
    view.show();
    await settle();
    assert.match(get("ai-greeting-title").textContent, /^(Доброй ночи|Доброе утро|Добрый день|Добрый вечер), /);
    return get;
  }
  const first = await login("a");
  first("ai-history-list").children[0].children[1].dispatchEvent(new Event("click"));
  first("ai-star-chat").checked = true;
  first("ai-project").value = "Математика";
  first("ai-organize").returnValue = "save";
  first("ai-organize").dispatchEvent(new Event("close"));
  for (const id of ["a", "b"]) {
    const get = await login(id);
    for (const filter of ["ai-favorites", "ai-projects"]) {
      get(filter).dispatchEvent(new Event("click"));
      const rows = get("ai-history-list").children;
      assert.equal(rows.length, id === "a" ? 1 : 0);
      if (rows.length) assert.equal(rows[0].children[0].dataset.chatId, "1");
    }
  }
});

test("stream frames survive split UTF-8 bytes and unconfirmed results fail", async () => {
  const source = readFileSync(join(__dirname,"app.js"), "utf8");
  const read = runInNewContext(source.slice(source.indexOf("async function readAiStream"),source.indexOf("async function api("))+";readAiStream", { TextDecoder });
  const reply = frames => new Response(new ReadableStream({
    start(controller) {
      for (const byte of Buffer.from(frames.map(JSON.stringify).join("\n")+"\n")) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    }
  }));
  let partial = "";
  const result = await read(reply([{delta:"Привет "},{delta:"мир"},{saved:{id:5}}]), f=>partial+=f.delta);
  assert.equal(partial,"Привет мир");
  assert.equal(result.id,5);
  await assert.rejects(read(reply([{delta:"текст"}]),()=>{}), /Связь/);
});

for (const key of ["ultra", "uncensored"]) {
  const cost = key === "uncensored" ? 20 : 40;
  test(key + " costs " + cost + ", stays selected and does not fall back to Air", async t => {
    const calls = [];
    const budget = { ...quota, energy:cost, capacity:40, basic_cost:2, pro_cost:20, remaining:cost/20, ultra_cost:40, uncensored_cost:20 };
    const {view,get}=fixture(async(path,body)=>{
      if(path==="api/ai")return {chats:[],memory:"",quota:budget};
      calls.push(body);
      return {chat:{id:"one",title:"Test"},turns:[{id:"one",model:key,prompt:"Hi",answer:"Hello"}],quota:{...budget,energy:0,remaining:0}};
    });
    t.after(()=>view.disconnect("Done"));
    view.show();await settle();
    change(get("ai-model"),key);
    change(get("ai-prompt"),"Hi","input");
    assert.match(get("ai-quota").textContent,new RegExp(cost+"/40.*"+cost));
    assert.equal(get("ai-thinking").disabled,false);
    assert.equal(get("ai-thinking").value,"medium");
    get("ai-composer").dispatchEvent(new Event("submit",{cancelable:true}));
    await settle();
    assert.equal(calls[0].model,key);
    assert.equal(get("ai-model").value,key);
    change(get("ai-prompt"),"Again","input");
    assert.equal(get("ai-send").disabled,true);
  });
}

for (const level of ["none", "minimal", "low", "medium", "high", "xhigh"]) {
  test("Uncensored submits " + level + " only for that model", async t => {
    const calls = [];
    const {view,get}=fixture(async(path,body)=>{
      if(path==="api/ai")return {chats:[],memory:"",quota:{...quota,capacity:80,energy:80}};
      calls.push(body);
      throw new Error("Offline");
    });
    t.after(()=>view.disconnect("Done"));
    view.show();await settle();
    const m=get("ai-model"), effort=get("ai-thinking");
    change(m,"uncensored");
    assert.equal(get("ai-chat").dataset.model, "uncensored");
    assert.equal(effort.value,"medium");
    assert.equal(get("ai-thinking-minimal").disabled,false);
    assert.equal(get("ai-thinking-none").hidden,false);
    change(effort,level);
    change(m,"ultra");
    assert.equal(get("ai-chat").dataset.model, "ultra");
    assert.equal(effort.value,"medium");
    assert.equal(get("ai-thinking-xhigh").hidden,true);
    change(m,"uncensored");
    assert.equal(effort.value,level);
    change(get("ai-prompt"),"Hello","input");
    get("ai-composer").dispatchEvent(new Event("submit",{cancelable:true}));
    await settle();
    assert.equal(calls[0].model,"uncensored");
    assert.equal(calls[0].thinking,level);
  });
}
