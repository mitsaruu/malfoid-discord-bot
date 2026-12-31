// Все игры используют одну Discord Activity и общую сессию.
// Связь с Discord — по протоколу Embedded App SDK (сообщения postMessage окну Discord),
// ходы и проверка слов — на сервере бота (/api/...), поэтому загаданное слово страница не знает.
"use strict";

const LENGTH = 5;
const ROWS = 6;
// Клавиатура и тексты для каждого языка
const GAMES = {
  en: {
    name: "5 Letters", what: "английское",
    keys: [
      [..."qwertyuiop"],
      [..."asdfghjkl"],
      ["enter", ..."zxcvbnm", "back"],
    ],
  },
  de: {
    name: "5 Buchstaben", what: "немецкое",
    keys: [
      ["q", "w", "e", "r", "t", "z", "u", "i", "o", "p", "ü"],
      ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ö", "ä"],
      ["enter", "y", "x", "c", "v", "b", "n", "m", "back"],
    ],
  },
  ru: {
    name: "5 Букв", what: "русское",
    keys: [
      ["й", "ц", "у", "к", "е", "н", "г", "ш", "щ", "з", "х", "ъ"],
      ["ф", "ы", "в", "а", "п", "р", "о", "л", "д", "ж", "э"],
      ["enter", "я", "ч", "с", "м", "и", "т", "ь", "б", "ю", "back"],
    ],
  },
};
let lang = null;            // какая игра открыта: de или ru
let LETTERS = new Set();    // буквы этой игры

const params = new URLSearchParams(location.search);
if (params.get("platform") === "mobile" || params.has("mobile_app_version")) {
  document.body.dataset.activityPlatform = "mobile";
}
const boardEl = document.getElementById("board");
const keyboardEl = document.getElementById("keyboard");
const statusEl = document.getElementById("status");

let session = null;   // пропуск от сервера бота
let activityProfile = null;
let state = null;     // состояние партии с сервера
let typed = "";       // что игрок сейчас набирает
let busy = false;     // ждём ответа сервера
let activeGame = null;
let aiChat = null;
let weatherView = null;
let libertifyView = null;
let rocket = null;
let casesView = null;
const casesRoot = document.getElementById("cases");
let reloadWords = false;
const casinoTitles = {
  exchange: "Malfoid Exchange", forecasts: "Прогнозы · Malfoid Market",
  mines: "Минное поле", poker: "Техасский холдем", slots: "Слоты", blackjack: "Блэкджек",
  roulette: "Рулетка", coinflip: "Орёл или решка", durak: "Дурак",
};
const casinoViews = new Map();

const gameSwitch = document.getElementById("game-switch");
const gameLobby = document.getElementById("game-lobby");
const aiLink = document.getElementById("activity-ai-link");
const exchangeLink = document.getElementById("activity-exchange-link");
const weatherLink = document.getElementById("activity-weather-link");
const weatherRoot = document.getElementById("weather");
const libertifyLink = document.getElementById("activity-libertify-link");
const libertifyRoot = document.getElementById("libertify");
const navLinks = [...gameSwitch.querySelectorAll("button[data-game]")];
if (aiLink) navLinks.push(aiLink);
if (libertifyLink) navLinks.push(libertifyLink);
if (weatherLink) navLinks.push(weatherLink);
if (exchangeLink && window.CasinoGames?.exchange) {
  navLinks.push(exchangeLink);
  exchangeLink.hidden = false;
}
const forecastsLink = document.getElementById("activity-forecasts-link");
if (forecastsLink && window.CasinoGames?.forecasts) {
  navLinks.push(forecastsLink);
  forecastsLink.hidden = false;
}
const gameLinks = [...navLinks, ...gameLobby.querySelectorAll("button[data-game]")];
const wordsRetry = document.getElementById("words-retry");
const activityMenu = createActivityMenu();

// ---------- Общее меню Activity ----------
function createActivityMenu() {
  const shell = document.getElementById("activity-shell");
  const content = document.getElementById("activity-content");
  const sidebar = document.getElementById("activity-sidebar");
  const toggle = document.getElementById("game-menu-toggle");
  const closeButton = document.getElementById("ai-menu-close");
  const backdrop = document.getElementById("ai-backdrop");
  if (!shell || !content || !sidebar || !toggle || !closeButton || !backdrop) return null;

  const mobile = window.matchMedia("(max-width: 780px)");
  const swipeExclusions = "input, textarea, select, [contenteditable], [role='slider'], [data-ai-no-swipe], .inventory-drag-area";
  let menuOpen = false;
  let gesture = null;

  function focusableControls() {
    return [...sidebar.querySelectorAll("button:not(:disabled), input:not(:disabled)")]
      .filter(control => control.tabIndex >= 0 && control.getClientRects().length);
  }

  function setMenu(open, restoreFocus = true) {
    const wasOpen = menuOpen;
    menuOpen = open && mobile.matches && Boolean(document.body.dataset.game);
    sidebar.inert = mobile.matches ? !menuOpen : document.body.classList.contains("fold341");
    content.inert = menuOpen;
    toggle.setAttribute("aria-expanded", String(menuOpen));
    backdrop.hidden = !mobile.matches;
    if (menuOpen) {
      shell.dataset.menuOpen = "";
      sidebar.setAttribute("role", "dialog");
      sidebar.setAttribute("aria-modal", "true");
      closeButton.focus({ preventScroll: true });
    } else {
      delete shell.dataset.menuOpen;
      sidebar.removeAttribute("role");
      sidebar.removeAttribute("aria-modal");
      if (wasOpen && restoreFocus) {
        const controls = mobile.matches ? [] : focusableControls();
        const target = mobile.matches ? toggle
          : controls.find(control => control.getAttribute("aria-pressed") === "true") ?? controls[0];
        target?.focus({ preventScroll: true });
      }
    }
  }

  function resetGesture() {
    gesture = null;
    delete shell.dataset.menuDragging;
    shell.style.removeProperty("--drawer-offset");
    shell.style.removeProperty("--drawer-opacity");
  }

  function close(restoreFocus = true) {
    resetGesture();
    setMenu(false, restoreFocus);
  }

  function isSwipeExcluded(target) {
    if (target.closest(swipeExclusions)) return true;
    for (let node = target; node && node !== shell; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth && /^(auto|scroll)$/.test(getComputedStyle(node).overflowX)) return true;
    }
    return false;
  }

  function finishGesture(event, finished) {
    if (!gesture) return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === gesture.id);
    if (!touch) return;
    const dx = touch.clientX - gesture.x;
    const dy = Math.abs(touch.clientY - gesture.y);
    const forward = gesture.open ? -dx : dx;
    if (finished) {
      if (forward >= 56 && forward >= dy * 1.5) {
        if (event.cancelable) event.preventDefault();
        setMenu(!gesture.open);
      }
      resetGesture();
    } else if ((dy > 10 && dy >= Math.abs(dx)) || forward < -10) {
      resetGesture();
    } else if (forward > 10 && forward >= dy * 1.5) {
      if (event.cancelable) event.preventDefault();
      const distance = Math.min(1, forward / (sidebar.clientWidth || 320));
      const progress = gesture.open ? 1 - distance : distance;
      shell.dataset.menuDragging = "";
      shell.style.setProperty("--drawer-offset", `${(progress - 1) * 100}%`);
      shell.style.setProperty("--drawer-opacity", String(progress));
    }
  }

  toggle.addEventListener("click", () => setMenu(true));
  closeButton.addEventListener("click", () => close());
  backdrop.addEventListener("click", () => close());
  mobile.addEventListener("change", () => close());
  document.addEventListener("keydown", event => {
    if (!menuOpen || event.target?.closest?.("dialog[open]")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      const controls = focusableControls();
      const first = controls[0];
      const last = controls.at(-1);
      if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
  });
  shell.addEventListener("touchstart", event => {
    resetGesture();
    if (!mobile.matches || !document.body.dataset.game || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if ((!menuOpen && touch.clientX > 24) || isSwipeExcluded(event.target)) return;
    gesture = { id: touch.identifier, x: touch.clientX, y: touch.clientY, open: menuOpen };
  }, { passive: true });
  shell.addEventListener("touchmove", event => finishGesture(event, false), { passive: false });
  shell.addEventListener("touchend", event => finishGesture(event, true), { passive: false });
  shell.addEventListener("touchcancel", resetGesture);
  close(false);
  return { close };
}

// ---------- Связь с Discord (минимальный Embedded App SDK) ----------
const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, HELLO: 3 };
// Handshake compatibility with the Discord Embedded App SDK 2.5 protocol.
const EMBEDDED_SDK_VERSION = "2.5.0";
const MOBILE_SDK_VERSION_MINIMUM = 250;
const discordWindow = window.parent.opener || window.parent;
// Match Discord's production Activity origins, including its opaque native bridge.
const discordOrigins = new Set([
  "https://discord.com", "https://discordapp.com", "https://ptb.discord.com",
  "https://ptb.discordapp.com", "https://canary.discord.com", "https://canary.discordapp.com",
  "https://staging.discord.co", "https://pax.discord.com", location.origin, "null",
]);
const referrerOrigin = document.referrer ? new URL(document.referrer).origin : null;
// READY can arrive through the native bridge. Its origin is not the RPC destination.
const discordTarget = referrerOrigin !== "null" && discordOrigins.has(referrerOrigin) ? referrerOrigin : "*";
const pending = new Map();
let onReady = null;

window.addEventListener("message", (event) => {
  if (event.source !== discordWindow || !discordOrigins.has(event.origin) || !Array.isArray(event.data)) return;
  const [opcode, data] = event.data;
  if (opcode === OP.CLOSE) {
    const reason = "Discord закрыл соединение" + (data?.message ? ": " + data.message : ".");
    for (const waiter of pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error(reason));
    }
    pending.clear();
    session = null;
    cancelCasinoWarmup46();
    gameLobby.library?.enter(null);
    gameLobby.inert = true;
    aiChat?.disconnect(reason);
    weatherView?.hide();
    libertifyView?.disconnect();
    window.GameAudio?.stopGame();
    window.GameAudio?.setLobby(false);
    if (activeGame === "rocket" && rocket) rocket.disconnect(reason);
    else if (activeGame === "cases" && casesView) casesView.disconnect(reason);
    else if (casinoViews.has(activeGame)) {
      casinoViews.get(activeGame).hide();
      const root = document.getElementById(activeGame);
      root.textContent = reason;
    }
    else if (activeGame === "words") setStatus(reason, "error");
    else if (activeGame !== "ai") gameLobby.querySelector("h1").textContent = reason;
    wordRating?.hide();
    for (const button of gameLinks) button.disabled = true;
    return;
  }
  if (opcode !== OP.FRAME || !data) return;
  if (data.cmd === "DISPATCH") {
    if (data.evt === "READY") onReady?.();
    return;
  }
  const waiter = pending.get(data.nonce);
  if (!waiter || (data.evt !== "ERROR" && data.cmd !== waiter.cmd)) return;
  pending.delete(data.nonce);
  clearTimeout(waiter.timer);
  if (data.evt === "ERROR") waiter.reject(new Error((data.data && data.data.message) || "ошибка Discord"));
  else waiter.resolve(data.data);
});

function discordCommand(cmd, args) {
  const nonce = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(nonce);
      reject(new Error("Discord не ответил на " + cmd));
    }, 15000);
    pending.set(nonce, { cmd, resolve, reject, timer });
    try {
      discordWindow.postMessage([OP.FRAME, { cmd, args, nonce }], discordTarget);
    } catch (error) {
      clearTimeout(timer);
      pending.delete(nonce);
      reject(error);
    }
  });
}

function connectToDiscord(clientId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      onReady = null;
      reject(new Error("Discord не подтвердил запуск Activity. Открой мини-приложение заново."));
    }, 15000);
    onReady = () => {
      clearTimeout(timer);
      onReady = null;
      resolve();
    };
    const handshake = {
      v: 1, encoding: "json", client_id: clientId, frame_id: params.get("frame_id"),
    };
    const mobileVersion = Number.parseInt(params.get("mobile_app_version"), 10);
    if (params.get("platform") === "desktop" || mobileVersion >= MOBILE_SDK_VERSION_MINIMUM) {
      handshake.sdk_version = EMBEDDED_SDK_VERSION;
    }
    discordWindow.postMessage([OP.HANDSHAKE, handshake], discordTarget);
  });
}

// ---------- Запросы к серверу бота ----------
async function readAiStream(response, onProgress) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const frame = JSON.parse(line);
        if (frame.saved) return frame.saved;
        if (frame.error) throw Object.assign(new Error(frame.error), { status: frame.status });
        onProgress(frame);
      }
      if (done) throw new Error("Связь прервалась. Повторите отправку.");
    }
  } finally { reader.releaseLock(); }
}

async function api(path, body, { onProgress, signal = AbortSignal.timeout(path === "api/token" ? 40000 : 15000) } = {}) {
  const options = { cache: "no-store", signal, headers: { "Content-Type": "application/json" } };
  if (session) options.headers.Authorization = "Bearer " + session;
  if (body !== undefined) {
    options.method = "POST";
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path, options);
  if (onProgress && response.ok && response.headers.get("content-type")?.includes("application/x-ndjson")) {
    return readAiStream(response, onProgress);
  }
  const data = await response.json().catch(() => {
    if (signal?.aborted) throw signal.reason;
    return {};
  });
  // Only retry a rejected wager, with its exact server-calculated cost and original revision.
  const challenge = /^(?:Подтвердите ставку): (\d+)$/.exec(data.bet_error || data.error);
  if (challenge && body && body.confirmed == null && (path.startsWith("api/games/") || path === "api/rocket/start")) {
    const confirmed = Number(challenge[1]), game = activeGame;
    if (await gameLobby.library?.player?.approve(confirmed) && activeGame === game && !signal.aborted) {
      return api(path, { ...body, confirmed }, { signal });
    }
    if (data.bet_error) data.bet_error = "Ставка отменена.";
    else data.error = "Ставка отменена.";
  }
  if (!response.ok) {
    const error = new Error(data.error || "Сервер бота не ответил (" + response.status + ")");
    error.status = response.status;
    throw error;
  }
  try { gameLobby.library?.observe(path, data, body); } catch { /* Local history must never turn a confirmed move into a network failure. */ }
  return data;
}

async function loadActivityImage(path, signal = AbortSignal.timeout(8000)) {
  if (!session) return null;
  const response = await fetch(path, {
    headers: { Authorization: `Bearer ${session}` }, signal,
  });
  return response.ok ? response.blob() : null;
}

const gameAvatar = user => loadActivityImage(`api/game-avatar/${encodeURIComponent(user)}.png`);
const ratingRoot = document.getElementById("word-rating");
const wordRating = ratingRoot && typeof createWordRating === "function" ? createWordRating(
  ratingRoot,
  (language, month, signal) => api(`api/words/rating?${new URLSearchParams(month ? { lang: language, month } : { lang: language })}`, undefined, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) }),
  user => loadActivityImage(`api/cases/leaderboard/avatar/${encodeURIComponent(user)}.png`),
) : null;

// ---------- Экран загрузки ----------
function loading(text, percent) {
  document.getElementById("splash-text").textContent = text;
  document.getElementById("progress").style.width = percent + "%";
}

function loadingFailed(text) {
  const el = document.getElementById("splash-text");
  el.textContent = text;
  el.className = "splash-text error";
}

function hideSplash() {
  document.getElementById("progress").style.width = "100%";
  setTimeout(() => {
    document.getElementById("splash").classList.add("hide");
    if (session) window.GameAudio?.menuReady();
  }, 350);
}

// ---------- Отрисовка ----------
function setStatus(text, kind) {
  statusEl.textContent = text;
  statusEl.className = "status" + (kind ? " " + kind : "");
}

function buildBoard() {
  boardEl.innerHTML = "";
  for (let r = 0; r < ROWS; r++) {
    const row = document.createElement("div");
    row.className = "row";
    for (let c = 0; c < LENGTH; c++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      row.appendChild(tile);
    }
    boardEl.appendChild(row);
  }
}

function setLanguage(newLang) {
  if (newLang === lang || !GAMES[newLang]) return;
  lang = newLang;
  const game = GAMES[lang];
  LETTERS = new Set(game.keys.flat().filter((key) => key.length === 1));
  if (activeGame === null || activeGame === "words") {
    document.title = game.name;
    document.documentElement.lang = lang;
  }
  document.getElementById("game-name").textContent = game.name;
  document.getElementById("help-what").textContent = game.what;
  for (const button of document.querySelectorAll(".lang")) {
    button.classList.toggle("active", button.dataset.lang === lang);
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  }
  buildKeyboard();
}

function buildKeyboard() {
  keyboardEl.innerHTML = "";
  for (const keys of GAMES[lang].keys) {
    const row = document.createElement("div");
    row.className = "krow";
    for (const key of keys) {
      const button = document.createElement("button");
      button.className = "key" + (key.length > 1 ? " wide" : "");
      button.dataset.key = key;
      button.textContent = key === "enter" ? "Ввод" : key === "back" ? "⌫" : key;
      button.addEventListener("click", () => press(key));
      row.appendChild(button);
    }
    keyboardEl.appendChild(row);
  }
}

function wordMotion() {
  return !window.gameReduced && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function render(animateRow) {
  const rows = boardEl.children;
  for (let r = 0; r < ROWS; r++) {
    const tiles = rows[r].children;
    const guess = state && state.rows[r];
    for (let c = 0; c < LENGTH; c++) {
      const tile = tiles[c];
      let letter = "", cls = "tile";
      if (guess) {
        letter = guess.word[c];
        cls += " " + guess.marks[c];
      } else if (state && r === state.rows.length) {
        letter = typed[c] || "";
        if (letter) cls += " filled";
      }
      tile.textContent = letter;
      tile.className = cls;
      tile.style.animation = guess ? "none" : "";
      if (r === animateRow && guess && wordMotion()) {
        const blank = { color:"var(--text)", backgroundColor:"var(--inset)", borderColor:"var(--line-strong)" };
        tile.animate([
          { ...blank, transform:"perspective(380px) rotateX(0)" },
          { ...blank, transform:"perspective(380px) rotateX(90deg)", offset:.499 },
          { transform:"perspective(380px) rotateX(-90deg)", offset:.5 },
          { transform:"perspective(380px) rotateX(0)" },
        ], { duration:420, delay:c*90, easing:"ease-in-out", fill:"backwards" });
      }
    }
  }
  for (const button of keyboardEl.querySelectorAll(".key")) {
    const mark = state && state.letters[button.dataset.key];
    const reveal = state?.rows[animateRow];
    const column = reveal?.word.lastIndexOf(button.dataset.key) ?? -1;
    const pulse = mark && column >= 0 && !button.classList.contains(mark) && wordMotion();
    const previous = pulse ? getComputedStyle(button).backgroundColor : null;
    button.className = "key" + (button.dataset.key.length > 1 ? " wide" : "") + (mark ? " " + mark : "");
    if (pulse) button.animate([{backgroundColor:previous}, {transform:"translateY(-3px)"}, {transform:"none"}],
      {duration:220,delay:210+column*90,fill:"backwards"});
  }
  if (state) {
    document.getElementById("wallet").hidden = false;
    document.getElementById("balance").textContent = state.balance.toLocaleString("ru-RU");
    document.getElementById("rewards-text").textContent =
      "На каждом языке своё слово дня для всего сервера. Можно сыграть на всех трёх языках. Награда за победу с 1-й…" + state.max_guesses +
      "-й попытки: " + state.rewards.join(" / ") + " монет.";
  }
}

function showGameStatus() {
  if (!state) return;
  if (state.won) {
    const tries = state.rows.length;
    setStatus("🎉 " + state.answer.toUpperCase() + " — угадано с " + tries + "-й попытки" +
      (state.reward ? "! +" + state.reward + " монет" : "!"), "win");
  } else if (state.finished) {
    setStatus("😿 Попытки кончились. Слово будет в итогах дня. Новое слово — завтра.", "error");
  } else {
    const left = state.max_guesses - state.rows.length;
    setStatus("Осталось попыток: " + left);
  }
}

function shake() {
  const row = boardEl.children[state.rows.length];
  if (!row) return;
  row.classList.remove("shake");
  void row.offsetWidth;
  row.classList.add("shake");
}

// ---------- Игроки слева сверху: кто сегодня играет и как подбирает слова ----------
const playersEl = document.getElementById("players");
let playersKey = "";  // чтобы не перерисовывать панель, если ничего не поменялось

function miniBoard(marks) {
  const grid = document.createElement("div");
  grid.className = "mini";
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < LENGTH; c++) {
      const cell = document.createElement("i");
      if (marks[r]) cell.className = marks[r][c];
      grid.appendChild(cell);
    }
  }
  return grid;
}

function renderPlayers(data) {
  const key = JSON.stringify([data.day,data.lang,data.players]);
  if (key === playersKey) return;
  playersKey = key;
  wordRating?.players(data);
  playersEl.innerHTML = "";
  for (const player of data.players) {
    const card = document.createElement("div");
    card.className = "player" + (player.me ? " me" : "") + (player.won ? " done" : player.finished ? " lost" : "");
    card.title = player.name + (player.won ? " — угадал(а) за " + player.marks.length :
      player.finished ? " — не угадал(а)" : " — играет");
    const avatar = document.createElement("img");
    avatar.className = "avatar";
    avatar.alt = player.name;
    const fallback = () => {  // нет аватарки — первая буква имени
      const letter = document.createElement("div");
      letter.className = "avatar";
      letter.textContent = (player.name[0] || "?").toUpperCase();
      avatar.replaceWith(letter);
    };
    fetch("api/avatar/" + data.guild + "/" + player.id + ".png", {
      headers: { Authorization: "Bearer " + session },
      signal: AbortSignal.timeout(8000),
    }).then(async response => {
      if (!response.ok) throw new Error("Аватар недоступен");
      const blob = await response.blob();
      if (!avatar.isConnected) return;
      const url = URL.createObjectURL(blob);
      avatar.onload = () => URL.revokeObjectURL(url);
      avatar.onerror = () => { URL.revokeObjectURL(url); fallback(); };
      avatar.src = url;
    }).catch(fallback);
    card.append(avatar, miniBoard(player.marks));
    playersEl.appendChild(card);
  }
}

let refreshingPlayers = false;
function outsideWords() {
  const game = document.body?.dataset.game;
  return game && game !== "words";
}
async function refreshPlayers() {
  if (!session || document.hidden || refreshingPlayers || outsideWords()) return;
  refreshingPlayers = true;
  try {
    const data = await api("api/players");
    if (outsideWords()) return;
    if (data.lang && data.lang !== lang) return;
    renderPlayers(data);
    // Открытая игра тоже переходит к новому слову после московской полуночи.
    const remote = data.players?.find(player => player.me);
    const advanced = remote && remote.marks.length > state?.rows?.length;
    if (!busy && state && data.day && (data.day !== state.day || advanced)) {
      busy = true;
      try {
        const next = (await api("api/state")).state;
        if (outsideWords() || (next.lang && next.lang !== lang)) return;
        const rollover = next.day !== state.day;
        state = next;
        typed = "";
        playersKey = "";
        render(-1);
        showGameStatus();
        if (typeof wordRating !== "undefined") wordRating?.refresh(rollover);
      } finally {
        busy = false;
      }
    }
  } catch (error) {
    // не страшно — попробуем в следующий раз
  } finally {
    refreshingPlayers = false;
  }
}

// ---------- Справка ----------
const helpEl = document.getElementById("help");
document.getElementById("help-button").addEventListener("click", () => { helpEl.hidden = false; });
document.getElementById("help-close").addEventListener("click", () => { helpEl.hidden = true; });
helpEl.addEventListener("click", (event) => { if (event.target === helpEl) helpEl.hidden = true; });

// ---------- Ввод ----------
async function press(key) {
  if (!state || busy || state.finished) return;
  if (typeof keyboardEl !== "undefined" && wordMotion()) {
    const target = Array.from(keyboardEl.querySelectorAll(".key")).find(b => b.dataset.key === key);
    target?.animate([{ transform:"scale(1)" }, { transform:"scale(.88)" }, { transform:"scale(1)" }], {duration:145});
  }
  if (key === "back") {
    typed = typed.slice(0, -1);
    showGameStatus();
  } else if (key === "enter") {
    if (typed.length < LENGTH) {
      setStatus("Нужно " + LENGTH + " букв", "error");
      shake();
      return;
    }
    busy = true;
    try {
      const previousDay = state.day;
      const data = await api("api/guess", { word: typed, day: previousDay });
      state = data.state;
      if (data.error) {
        if (state.day !== previousDay) {
          typed = "";
          playersKey = "";
          render(-1);
        }
        setStatus(data.error, "error");
        shake();
      } else {
        typed = "";
        render(state.rows.length - 1);
        if (wordMotion()) await new Promise(resolve => setTimeout(resolve, 420 + (LENGTH-1)*90));
        showGameStatus();
        refreshPlayers();
        wordRating?.refresh();
      }
    } catch (error) {
      setStatus(error.message, "error");
    } finally {
      busy = false;
    }
    return;
  } else if (LETTERS.has(key) && typed.length < LENGTH) {
    typed += key;
    showGameStatus();
  }
  render(-1);
}

window.addEventListener("keydown", (event) => {
  if (activeGame !== "words" || event.target?.closest?.("#activity-sidebar, #game-menu-toggle, #words-retry, .word-tools, #word-rating, dialog")) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (!helpEl.hidden) return;
  let key = event.key.toLowerCase();
  if (key === "ё") key = "е";  // в русской игре ё и е — одна буква
  if (key === "enter") press("enter");
  else if (key === "backspace") press("back");
  else if (LETTERS.has(key)) press(key);
  else return;
  event.preventDefault();
});

async function newGame(body) {
  if (busy || !session) return;
  busy = true;
  try {
    state = (await api("api/new", body)).state;
    if (state.lang !== lang) playersKey = "";
    setLanguage(state.lang);
    if (!outsideWords()) wordRating?.show(lang);
    typed = "";
    render(-1);
    showGameStatus();
    refreshPlayers();
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    busy = false;
  }
}

for (const button of document.querySelectorAll(".lang")) {
  // другая игра — сразу её слово дня
  button.addEventListener("click", () => {
    if (button.dataset.lang !== lang) newGame({ lang: button.dataset.lang });
  });
}

function applyWords(next) {
  if (!next) throw new Error("Сервер не вернул слово дня.");
  if (next.day !== state?.day || next.lang !== state?.lang) {
    typed = "";
    playersKey = "";
  }
  state = next;
  setLanguage(state.lang);
  render(-1);
  showGameStatus();
}

async function loadWords() {
  if (!reloadWords || activeGame !== "words" || busy) return;
  reloadWords = false;
  busy = true;
  wordsRetry.hidden = true;
  if (!state) setStatus("Загружаем слово дня…");
  try {
    applyWords((await api("api/state")).state);
    refreshPlayers();
  } catch (error) {
    setStatus(error.message, "error");
    wordsRetry.hidden = false;
  } finally {
    busy = false;
    if (reloadWords) loadWords();
  }
}

function ensureCasinoView46(game) {
  const root = document.getElementById(game);
  if (!casinoViews.has(game)) {
      const mount = window.CasinoGames?.[game];
      if (typeof mount !== "function") {
        root.textContent = "Не удалось загрузить игру. Откройте Activity заново.";
        return null;
      }
      const request = (action, fields = {}) => {
        if (!session) return Promise.reject(new Error("Соединение с Discord закрыто."));
        return api(`api/games/${game}/${action}`, fields);
      };
      const avatar = game === "durak"
        ? (room, user) => loadActivityImage(`api/durak/avatar/${encodeURIComponent(room)}/${encodeURIComponent(user)}.png`)
        : gameAvatar;
      casinoViews.set(game, mount({ root, request, avatar,
        openExternal: url => discordCommand("OPEN_EXTERNAL_LINK", { url }),
        profile: game === "durak" || game === "exchange" ? activityProfile : null,
        openProfile: game === "exchange" ? ()=>gameLobby?.library.openProfile(()=>gameLobby.library.journal?.()) : null,
        openNotifications: game === "exchange" ? ()=>document.querySelector('.arc-alerts')?.click() : null,
        openPatch: game === "exchange" ? ()=>{openGame('lobby');document.querySelector('.patchWindow')?.click()} : null }));
    }
  return casinoViews.get(game);
}
let pendingCasino46=null;
function cancelCasinoWarmup46(){
  const pending=pendingCasino46;if(!pending)return;
  pendingCasino46=null;pending.view.cancelPrepare?.();
}
// The old route stays interactive while a requested v38 frame warms. A
// different route click (including profile/shop) cancels this pending intent.
document.addEventListener("click",e=>{
  if(!pendingCasino46)return;
  const route=e.target.closest?.("[data-route46]")?.dataset.route46;
  if(route&&route!==pendingCasino46.game)cancelCasinoWarmup46();
},true);
function openGame(game, launch, prepared46=false) {
  if(!prepared46){
    if(pendingCasino46?.game===game)return;
    cancelCasinoWarmup46();
    if(game===activeGame)return;
    if(game==="slots"||game==="roulette"){
      const view=ensureCasinoView46(game);
      if(view?.prepare){
        const pending={game,view};pendingCasino46=pending;
        const commit=()=>{if(pendingCasino46!==pending)return;pendingCasino46=null;openGame(game,launch,true);
          const title=document.getElementById(game)?.querySelector("h1");
          if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
        };
        try{Promise.resolve(view.prepare()).then(commit,()=>{if(pendingCasino46===pending){view.cancelPrepare?.();commit()}})}
        catch{view.cancelPrepare?.();commit()}
        return;
      }
    }
  }
  if (game === activeGame) return;
  if (["rocket","blackjack","slots","mines","roulette","coinflip"].includes(activeGame)) {
    void api("api/edition46",{section:"session",action:"leave",request_id:crypto.randomUUID()})
      .catch(()=>{/* The server finalizes idle sessions independently. */});
  }
  window.GameAudio?.stopGame();
  if (activeGame === "ai") aiChat?.hide();
  if (activeGame === "weather") weatherView?.hide();
  if (activeGame === "libertify") libertifyView?.hide();
  if (activeGame === "rocket") rocket?.hide();
  if (activeGame === "cases") casesView?.hide();
  if (activeGame === "words") wordRating?.hide();
  casinoViews.get(activeGame)?.hide();
  activeGame = game;
  document.body.dataset.game = game;
  gameLobby.library?.enter(game);
  window.GameAudio?.setLobby(game === "lobby");
  const words = game === "words";
  const aiRoot = document.getElementById("ai-chat");
  if (aiRoot) aiRoot.hidden = game !== "ai";
  if (weatherRoot) weatherRoot.hidden = game !== "weather";
  if (libertifyRoot) libertifyRoot.hidden = game !== "libertify";
  gameLobby.hidden = game !== "lobby";
  document.getElementById("app").hidden = !words;
  playersEl.hidden = !words;
  document.getElementById("rocket").hidden = game !== "rocket";
  if (casesRoot) casesRoot.hidden = game !== "cases";
  for (const id of Object.keys(casinoTitles)) {
    const view = document.getElementById(id);
    if (view) view.hidden = id !== game;
  }
  helpEl.hidden = true;
  for (const button of navLinks) {
    button.setAttribute("aria-pressed", String(button.dataset.game === game));
  }
  window.MalfoidPages?.highlight(game);
  if (game === "ai") {
    document.title = "Чат с ИИ · Malfoid";
    document.documentElement.lang = "ru";
    aiChat?.show();
  } else if (game === "libertify") {
    document.title = "Libertify · Malfoid";
    document.documentElement.lang = "ru";
    libertifyView?.show();
  } else if (game === "weather") {
    document.title = "Погода · Malfoid";
    document.documentElement.lang = "ru";
    weatherView?.show();
  } else if (game === "lobby") {
    document.title = "Игры Malfoid";
    document.documentElement.lang = "ru";
  } else if (words) {
    document.title = GAMES[lang].name;
    document.documentElement.lang = lang;
    reloadWords = true;
    loadWords();
    wordRating?.show(lang);
  } else if (game === "cases") {
    document.title = "Зверушник";
    document.documentElement.lang = "ru";
    if (casesView) casesView.show();
    else document.getElementById("cases-status").textContent = "Не удалось загрузить каталог. Откройте Activity заново.";
  } else if (game === "rocket") {
    document.title = "Ракетка";
    document.documentElement.lang = "ru";
    if (rocket) rocket.show();
    else {
      document.getElementById("rocket-phase").textContent = "Нет соединения";
      document.getElementById("rocket-message").textContent = "Не удалось загрузить игру. Откройте Activity заново.";
      document.getElementById("rocket-action").textContent = "Запуск недоступен";
    }
  } else {
    const root = document.getElementById(game);
    document.title = casinoTitles[game];
    document.documentElement.lang = "ru";
    const gameView=ensureCasinoView46(game);
    if(!gameView)return;
    gameView.show(launch);
  }
}

for (const button of gameLinks) {
  button.addEventListener("click", () => {
    if (activeGame === button.dataset.game) {
      cancelCasinoWarmup46();
      activityMenu?.close();
      return;
    }
    activityMenu?.close(false);
    openGame(button.dataset.game);
    const navButton = navLinks.find(link => link.dataset.game === activeGame);
    if (navButton && gameSwitch.contains(navButton) && gameSwitch.scrollWidth > gameSwitch.clientWidth) {
      navButton.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    const heading = document.getElementById(navButton?.getAttribute("aria-controls"))?.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    } else if (document.getElementById("game-menu-toggle")?.getClientRects().length) {
      document.getElementById("game-menu-toggle").focus({ preventScroll: true });
    }
  });
}
wordsRetry.addEventListener("click", () => {
  reloadWords = true;
  loadWords();
});

// ---------- Запуск ----------
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && activeGame === "words" && session) {
    refreshPlayers();
    wordRating?.refresh();
  }
});

async function start() {
  buildBoard();
  setLanguage("ru");
  if (!params.get("frame_id")) {
    loadingFailed("Откройте мини-приложение внутри Discord.");
    return;
  }
  try {
    loading("Загружаем игры…", 20);
    const config = await api("api/config");
    loading("Подключаемся к Discord…", 45);
    await connectToDiscord(config.client_id);
    loading("Входим через Discord…", 70);
    const { code } = await discordCommand("AUTHORIZE", {
      client_id: config.client_id, response_type: "code", state: crypto.randomUUID(), prompt: "none", scope: ["identify"],
    });
    const login = await api("api/token", {
      code, guild_id: params.get("guild_id"), channel_id: params.get("channel_id"),
    });
    session = login.session;
    if (login.user_id && login.name) {
      activityProfile = { id: login.user_id, name: login.name, avatar: () => gameAvatar(login.user_id) };
    }
    await discordCommand("AUTHENTICATE", { access_token: login.access_token });
    if (login.read_only && login.game === "patch46") {
      hideSplash();
      window.openPatchOnly46();
      return;
    }
    if (typeof createAiChat === "function" && document.getElementById("ai-chat")) {
      aiChat = createAiChat({
        request: (path, body, signal, onProgress) => api(path, body, { onProgress,
          signal: AbortSignal.any([signal, AbortSignal.timeout(path === "api/ai/send" ? 200000 : 15000)]),
        }),
        image: (turn, signal) => loadActivityImage(
          `api/ai/image/${encodeURIComponent(turn)}`,
          AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        ),
        profile: activityProfile,
        closeMenu: () => activityMenu?.close(false),
      });
      if (aiLink) aiLink.hidden = false;
    }
    if (typeof Weather !== "undefined" && weatherRoot) {
      weatherView = Weather.mount({
        root: weatherRoot,
        request: (path, signal) => api(path, undefined, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }),
        image: (path, signal) => loadActivityImage(path, AbortSignal.any([signal, AbortSignal.timeout(10000)])),
        storageKey: `malfoid:weather:${login.user_id ?? "device"}`,
      });
      if (weatherLink) weatherLink.hidden = false;
    }
    if (typeof Libertify !== "undefined" && typeof LibertifyPlayer !== "undefined" && libertifyRoot) {
      libertifyView = Libertify.mount({
        root: libertifyRoot,
        request: (path, signal) => api(path, undefined, { signal }),
        mutate: (body, signal) => api("api/libertify/playlists", body, { signal }),
        openExternal: url => discordCommand("OPEN_EXTERNAL_LINK", { url }),
        audio: async (path, signal) => {
          const response = await fetch(path, { headers: { Authorization: `Bearer ${session}` }, signal });
          if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error || "Источник не вернул аудио (" + response.status + ").");
          }
          return response.blob();
        },
        profile: activityProfile,
        storageKey: `malfoid:libertify:${login.user_id ?? "device"}`,
      });
      if (libertifyLink) libertifyLink.hidden = false;
    }
    if (typeof createCasesView === "function" && casesRoot) {
      casesView = createCasesView({
        root: casesRoot,
        name: login.name,
        storageKey: login.user_id ? `malfoid:case-opening:${params.get("guild_id")}:${login.user_id}` : null,
        catalogue: (signal) => api("api/cases", undefined, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }),
        leaderboardRequest: (signal) => api("api/cases/leaderboard", undefined, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        }),
        leaderboardAvatar: (user) => loadActivityImage(`api/cases/leaderboard/avatar/${encodeURIComponent(user)}.png`),
        tradesRequest: (body, signal) => api("api/cases/trades", body, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        }),
        giftRequest: (studio, fields, signal) => api("api/rewards", { studio, ...fields }, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        }),
        inventoryRequest: (action, fields, signal) => api(
          action ? `api/cases/inventory/${action}` : "api/cases/inventory",
          fields,
          signal ? { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) } : undefined,
        ),
        openCase: (order) => api("api/cases/open", order),
        history: (signal) => api("api/cases/history", undefined, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }),
        avatar: (signal, openingId) => loadActivityImage(
          openingId ? `api/cases/history/${encodeURIComponent(openingId)}.png` : "api/cases/avatar.png",
          AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        ),
      });
    }
    if (typeof createRocketView === "function") {
      rocket = createRocketView((path, body) => api(path, body, {
        signal: AbortSignal.timeout(path === "api/rocket/start" ? 12000 : 5000),
      }), (user) => loadActivityImage(`api/rocket/avatar/${encodeURIComponent(user)}.png`), gameAvatar);
    }
    if (typeof createGameLibrary === "function" && gameLobby?.querySelector(".game-catalog")) {
      gameLobby.library = createGameLibrary({root:gameLobby,profile:activityProfile,api,
        guild:params.get("guild_id"),navLinks,launch(game, options) {
          activityMenu?.close(false);
          openGame(game, options);
          if(pendingCasino46?.game!==game)window.scrollTo(0, 0);
        }});
      gameLobby.library.player = createPlayerProfile(gameLobby.library, activityProfile, api,
        url => discordCommand("OPEN_EXTERNAL_LINK", { url }));
      void gameLobby.library.player.sync();
      window.mountEdition46?.(gameLobby,api,activityProfile?.name,()=>activityMenu?.close(false),activityProfile);
      installPages46(gameLobby.library);
      window.mountWinter46?.();
      window.mountRecap46?.(gameLobby,api,activityProfile?.name,login.game === "patch46" ? new URLSearchParams("custom_id=patch46") : params);
    }
    gameSwitch.hidden = false;
    document.getElementById("game-audio").hidden = false;
    const initialGame = login.game === "ai" && aiChat ? "ai"
      : login.game === "words" ? "words" : "lobby";
    openGame(initialGame);
    hideSplash();
    setInterval(() => {
      loadWords();
      refreshPlayers();
    }, 2000);
  } catch (error) {
    loadingFailed("Не получилось войти: " + error.message);
  }
}

start();
