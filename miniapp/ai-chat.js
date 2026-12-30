"use strict";

function createAiChat({ request, image, profile, closeMenu }) {
  const byId = id => document.getElementById(id);
  const shell = byId("activity-shell");
  const root = byId("ai-chat");
  const title = byId("ai-title");
  const greeting = byId("ai-greeting");
  const historyList = byId("ai-history-list");
  const historyStatus = byId("ai-history-status");
  const historyRetry = byId("ai-history-retry");
  const thread = byId("ai-thread");
  const status = byId("ai-status");
  const chatRetry = byId("ai-chat-retry");
  const form = byId("ai-composer");
  const prompt = byId("ai-prompt");
  const model = byId("ai-model");
  const hydrogen = byId("ai-model-hydrogen");
  const thinking = byId("ai-thinking");
  const minimal = byId("ai-thinking-minimal");
  const fileInput = byId("ai-file");
  const attach = byId("ai-attach");
  const preview = byId("ai-preview");
  const previewImage = byId("ai-preview-image");
  const previewName = byId("ai-preview-name");
  const removeImage = byId("ai-remove-image");
  const send = byId("ai-send");
  const quotaText = byId("ai-quota");
  const mobile = window.matchMedia("(max-width: 780px)");
  const touchKeyboard = window.matchMedia("(pointer: coarse)");
  const viewport = window.visualViewport;
  const connection = new AbortController();
  const drafts = new Map();
  const conversations = new Map();
  const noTurns = [];
  const supportedImages = new Set(["image/png", "image/jpeg", "image/webp"]);
  const maxImageBytes = 4 * 1024 * 1024;

  const panel = byId("ai-panel");
  const historySearch = byId("ai-history-search");
  const modeNames = { normal: "Настройки", character: "Малфоид", brief: "Кратко", study: "Учёба", code: "Код" };
  const contextNames = { exchange: "Биржа", pets: "Питомцы", forecasts: "Прогнозы", music: "Музыка", web: "Google Поиск",
    poker: "Покер", blackjack: "Блэкджек", durak: "Дурак", rocket: "Ракетка", roulette: "Рулетка",
    slots: "Слоты", mines: "Минное поле", coinflip: "Орёл или решка", words: "5 букв",
    market: "Рынок и трейды", economy: "Экономика", profile: "Профиль и достижения" };
  const sourceLimit = () => quota?.source_limit ?? (quota?.capacity === 80 ? 5 : 1);
  const keysOf = context => context ? context.split(",") : [];
  const sourceSelect = byId("ai-context");
  const sourceList = document.createElement("section");
  let selected = [];
  function renderSources() {
    const limit = sourceLimit();
    const count = document.createElement("small");
    count.textContent = selected.includes("web") ? "Поиск без игровых данных" :
      "Источники " + selected.length + "/" + limit + " · до " + (quota?.history_days ?? 7) + " дней";
    sourceList.replaceChildren(count);
    for (const key of selected) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = contextNames[key] + " ×";
      remove.setAttribute("aria-label", "Убрать " + contextNames[key]);
      remove.addEventListener("click", () => {
        selected = selected.filter(item => item !== key);
        renderSources();
      });
      sourceList.append(remove);
    }
    const option = (value, label) => {
      const item = document.createElement("option");
      item.value = value;
      item.textContent = label;
      return item;
    };
    sourceSelect.replaceChildren(option("", selected.length ? "Добавить или сменить источник" : "Без игровых данных"));
    for (const [key,label] of Object.entries(contextNames)) {
      if (selected.includes(key) || (key === "web" && currentDraft().model === "uncensored")) continue;
      const item = option(key,label);
      item.disabled = key !== "web" && limit > 1 && selected.length >= limit;
      sourceSelect.append(item);
    }
    sourceSelect.value = "";
  }
  sourceSelect?.parentElement?.after(sourceList);
  sourceSelect?.addEventListener("change", () => {
    const key = sourceSelect.value;
    if (!key) return;
    if (key === "web" || selected.includes("web") || sourceLimit() === 1) selected = [];
    if (!selected.includes(key) && selected.length < sourceLimit()) selected.push(key);
    renderSources();
  });
  const aiLink = byId("activity-ai-link");
  if (aiLink?.parentElement) {
    const ask = document.createElement("button");
    ask.type = "button";
    ask.textContent = "Спросить Малфоид";
    const gameSource = () => {
      const game = document.body.dataset.game;
      return ({cases:"pets",libertify:"music"})[game] || game;
    };
    const sync = () => {
      ask.hidden = !Object.hasOwn(contextNames, gameSource()) || aiLink.hidden;
      ask.title = contextNames[gameSource()] || "";
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body,{attributes:true,attributeFilter:["data-game"]});
    observer.observe(aiLink,{attributes:true,attributeFilter:["hidden"]});
    ask.addEventListener("click", () => {
      const key = gameSource();
      if (pending || !Object.hasOwn(contextNames,key)) return;
      aiLink.click();
      void selectChat(null);
      Object.assign(currentDraft(), {context:key,attempt:null,error:""});
      renderComposer();
      prompt.focus();
    });
    aiLink.after(ask);
    sync();
  }
  const picker = byId("ai-picker");
  const toggles = [...(root.querySelectorAll?.(".ai-picker-toggle") ?? [])];
  const choices = [...(picker?.querySelectorAll?.("[data-choice]") ?? [])];
  const web = byId("ai-web");
  const names = { auto: "Авто", hydrogen: "Malfoid Pro", flash_lite: "Malfoid Air", ultra: "Malfoid Ultra", uncensored: "Malfoid Uncensored" };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const organizer = byId("ai-organize");
  const storageKey = profile?.id && "malfoid:chats:" + profile.id;
  const labels = new Map();
  try {
    if (storageKey) for (const [id, label] of JSON.parse(localStorage.getItem(storageKey) || "[]")) {
      if (typeof label?.project === "string") labels.set(id, label);
    }
  } catch { /* Хранилище браузера может быть отключено. */ }
  let filterMode = "";
  let editingChat;
  let memory = null;
  let visible = false;
  let chatId = null;
  let chats = null;
  let quota = null;
  let quotaTimer;
  let listRequest = null;
  let detailRequest = null;
  let writeRevision = 0;
  let pending = null;
  let threadError = "";
  let connectionError = "";
  let renderedTurns = noTurns;
  let pendingTurn = null;
  let turnImages = new AbortController();
  let turnImageUrls = [];

  function currentDraft() {
    if (!drafts.has(chatId)) {
      drafts.set(chatId, { text: "", file: null, url: "", model: "auto", thinking: "medium", mode: "normal", context: "", attempt: null, error: "" });
    }
    return drafts.get(chatId);
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function errorText(error) {
    if (error?.name === "TimeoutError") return "Сервер не успел ответить. Попробуйте ещё раз.";
    if (error?.name === "TypeError") return "Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.";
    return error?.message || "Попробуйте ещё раз.";
  }

  function scrollToLatest() {
    thread.scrollTop = thread.scrollHeight;
  }

  function clearTurnImages() {
    turnImages.abort();
    turnImages = new AbortController();
    for (const url of turnImageUrls) URL.revokeObjectURL(url);
    turnImageUrls = [];
  }

  async function loadTurnImage(id, target, signal) {
    try {
      const blob = await image(id, signal);
      if (signal.aborted) return;
      if (!blob) throw new Error();
      const url = URL.createObjectURL(blob);
      turnImageUrls.push(url);
      const img = element("img", "ai-message-image");
      img.alt = "Прикреплённое изображение";
      img.addEventListener("error", () => { target.textContent = "Предпросмотр недоступен."; });
      img.addEventListener("load", () => {
        if (signal.aborted) return;
        const nearEnd = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 72;
        target.replaceChildren(img);
        if (nearEnd) scrollToLatest();
      });
      img.src = url;
    } catch {
      if (!signal.aborted) target.textContent = "Не удалось загрузить изображение.";
    }
  }

  function createTurn(turn, previewUrl = "") {
    const article = element("article", "ai-turn");
    const question = element("div", "ai-question");
    if (turn.prompt) question.append(element("p", "ai-question-text", turn.prompt));
    if (turn.mime === "application/pdf" || turn.mime === "text/plain") {
      question.append(element("small", "ai-file-tag", turn.mime === "application/pdf" ? "Документ PDF" : "Текстовый файл"));
    }
    if (previewUrl) {
      const img = element("img", "ai-message-image");
      img.alt = "Прикреплённое изображение";
      img.src = previewUrl;
      question.append(img);
    } else if (turn.image) {
      const attachment = element("div", "ai-message-attachment", "Загружаем изображение…");
      question.append(attachment);
      void loadTurnImage(turn.id, attachment, turnImages.signal);
    }
    const reply = element("div", "ai-reply");
    const heading = element("h2", "ai-reply-label", names[turn.model] || (turn.pro ? names.hydrogen : turn.pro === false ? names.flash_lite : "Malfoid AI"));
    const star = greeting.querySelector?.(".ai-star")?.cloneNode(true);
    if (star) heading.prepend(star);
    if (turn.model) heading.dataset.model = turn.model;
    if (turn.pro) heading.dataset.pro = "";
    reply.append(heading);
    const answer = element("div", "ai-answer");
    if (turn.answer_html) {
      // The Activity endpoint supplies sanitized HTML. Preserve its native MathML.
      answer.innerHTML = turn.answer_html;
      for (const link of answer.querySelectorAll("a[href]")) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      for (const block of answer.querySelectorAll('table, pre, math[display="block"]')) {
        const region = element("div", "ai-overflow");
        region.tabIndex = 0;
        region.setAttribute("role", "region");
        region.setAttribute("aria-label", block.localName === "table" ? "Таблица"
          : block.localName === "math" ? "Формула" : "Блок кода");
        block.before(region);
        region.append(block);
      }
    } else {
      answer.className += " ai-answer-plain";
      answer.textContent = turn.answer;
    }
    reply.append(answer);
    if (turn.suggestions) {
      const frame = element("iframe", "ai-search-suggestions");
      frame.title = "Запросы Google";
      frame.setAttribute("sandbox", "allow-popups allow-popups-to-escape-sandbox");
      frame.referrerPolicy = "no-referrer";
      frame.srcdoc = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">' + turn.suggestions;
      reply.append(frame);
    }
    if (turn.id) {
      const copy = element("button", "ai-text-button", "Копировать");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(turn.answer);
          copy.textContent = "Скопировано";
        } catch { copy.textContent = "Буфер обмена недоступен"; }
      });
      reply.append(copy);
    }
    article.append(question, reply);
    return article;
  }

  function renderThread() {
    const conversation = conversations.get(chatId);
    const turns = conversation?.turns ?? noTurns;
    const currentPending = pending?.chatId === chatId ? pending : null;
    const welcome = chatId === null && !currentPending;
    const move = visible && !reduceMotion.matches && root.dataset.mode === "welcome" && currentPending;
    const before = move && form.getBoundingClientRect?.().top;
    root.dataset.mode = welcome ? "welcome" : "conversation";
    greeting.hidden = !welcome;
    thread.hidden = welcome;
    thread.setAttribute("aria-busy", String(Boolean(detailRequest)));
    title.textContent = conversation?.chat.title || "Malfoid AI";
    prompt.placeholder = welcome ? "Спросить Malfoid AI" : "Напишите сообщение";
    if (renderedTurns !== turns || !visible) {
      clearTurnImages();
      thread.replaceChildren(...(visible ? turns.map(turn => createTurn(turn)) : []));
      renderedTurns = visible ? turns : noTurns;
      pendingTurn = null;
    }
    if (pendingTurn) {
      pendingTurn.remove();
      pendingTurn = null;
    }
    if (currentPending && visible) {
      pendingTurn = createTurn({ prompt: currentPending.text, mime: currentPending.mime, model: currentPending.model, pro: currentPending.model === "auto" ? undefined : currentPending.model === "hydrogen", answer: currentPending.partial || "Готовлю ответ…" }, currentPending.url);
      pendingTurn.dataset.waiting = String(!currentPending.partial);
      thread.append(pendingTurn);
      if (Number.isFinite(before)) {
        const offset = before - form.getBoundingClientRect().top;
        if (Math.abs(offset) > 2) form.parentElement.animate(
          [{ transform: "translateY(" + offset + "px)" }, { transform: "translateY(0)" }],
          { duration: 350, easing: "cubic-bezier(.2,.8,.25,1)" }
        );
      }
    }
    scrollToLatest();
  }

  function renderComposer() {
    const draft = currentDraft();
    const sending = pending?.chatId === chatId;
    const limited = quota?.remaining === 0;
    const star = draft.model === "uncensored";
    const priceOf = key => key === "ultra" || key === "uncensored" ? quota?.[key + "_cost"] ?? 40 : key === "hydrogen" ? quota?.pro_cost ?? 20 : quota?.basic_cost ?? 2;
    const cost = priceOf(draft.model);
    const insufficient = quota?.energy != null ? quota.energy < cost : draft.model === "hydrogen" && limited;
    if (panel) {
      byId("ai-options-label").textContent = draft.context && draft.context !== "web" ? keysOf(draft.context).map(key => contextNames[key]).join(", ") + " · " + keysOf(draft.context).length + "/" + sourceLimit() : modeNames[draft.mode];
      byId("ai-options-label").hidden = !draft.context && draft.mode === "normal" || draft.context === "web";
      byId("ai-options").setAttribute("aria-label", "Настройки чата · " + byId("ai-options-label").textContent);
      byId("ai-options").disabled = sending || Boolean(connectionError);
      byId("ai-options").dataset.active = String(Boolean(draft.context) || draft.mode !== "normal");
    }
    prompt.readOnly = sending;
    attach.disabled = star || sending || Boolean(connectionError);
    removeImage.disabled = sending;
    if (hydrogen) hydrogen.disabled = limited;
    if (minimal) minimal.disabled = !star && draft.model !== "flash_lite";
    for (const id of ["ai-thinking-none", "ai-thinking-xhigh"]) {
      const option = byId(id);
      if (option) option.disabled = option.hidden = !star;
    }
    if (model) {
      model.value = draft.model;
      model.disabled = sending || Boolean(connectionError);
    }
    if (thinking) {
      thinking.value = draft.thinking;
      thinking.disabled = sending || Boolean(connectionError);
    }
    root.dataset.model = draft.model;
    for (const button of toggles) {
      button.disabled = model.disabled;
      button.querySelector("span").textContent = names[draft.model];
    }
    for (const button of choices) {
      const pro = button.dataset.choice === "hydrogen";
      const key = button.dataset.choice;
      button.disabled = (pro && limited) || (quota?.energy != null && quota.energy < priceOf(key)) || (key === "uncensored" && !!draft.file);
      button.setAttribute("aria-pressed", String(button.dataset.choice === draft.model));
      if (pro) button.querySelector("small").textContent = limited ? "До 00:00 МСК" : "Сложные задачи";
    }
    if (web) {
      web.disabled = star || sending || Boolean(connectionError);
      web.setAttribute("aria-pressed", String(draft.context === "web"));
    }
    if (quota?.capacity) byId("ai-charge")?.style.setProperty("--charge", String(quota.energy / quota.capacity));
    const retrying = Boolean(draft.attempt);
    send.disabled = Boolean(connectionError || pending || detailRequest || threadError
      || !(draft.text.trim() || draft.file) || (insufficient && !retrying));
    const sendLabel = retrying && !sending ? "Повторить отправку" : "Отправить";
    send.setAttribute("aria-label", sendLabel);
    send.title = sendLabel;
    const notice = connectionError || threadError || draft.error
      || (detailRequest ? "Загружаем чат…" : sending && draft.context === "web" ? "Ищу источники…" : "");
    if (status.textContent !== notice) status.textContent = notice;
    status.dataset.error = String(Boolean(connectionError || threadError || draft.error));
    chatRetry.hidden = !threadError || Boolean(connectionError);
    const price = draft.model === "auto" && quota?.remaining ? [cost, quota.pro_cost].join(" или ") : cost;
    const quotaLabel = quota?.energy != null
      ? "Энергия " + quota.energy + "/" + quota.capacity + (insufficient ? " · Сброс в 00:00 МСК" : " · Ответ " + price)
      : limited ? `Malfoid Pro · 0 из ${quota.limit} · Сброс в 00:00 МСК`
      : quota ? `Malfoid Pro · Осталось ${quota.remaining} из ${quota.limit}`
      : "Malfoid Pro · Лимит пока неизвестен";
    if (quotaText.textContent !== quotaLabel) quotaText.textContent = quotaLabel;
    quotaText.dataset.limited = String(insufficient);
  }

  function restoreDraft() {
    const draft = currentDraft();
    prompt.value = draft.text;
    preview.hidden = !draft.file;
    previewName.textContent = draft.file?.name ?? "";
    if (draft.url) {
      previewImage.hidden = false;
      previewImage.src = draft.url;
    } else {
      previewImage.hidden = true;
      previewImage.removeAttribute("src");
    }
    renderComposer();
  }

  function renderHistory() {
    const focused = document.activeElement?.dataset?.chatId;
    let restoredFocus;
    const filter = historySearch?.value.trim().toLowerCase() || "";
    const items = (chats ?? []).filter(chat => {
      const label = labels.get(chat.id);
      if (filterMode && !label?.[filterMode]) return false;
      return (chat.title + " " + (label?.project || "")).toLowerCase().includes(filter);
    });
    if (filterMode === "project") items.sort((a,b) => labels.get(a.id).project.localeCompare(labels.get(b.id).project, "ru"));
    if (chats && !listRequest?.aborted) historyStatus.textContent = items.length ? "" : filterMode
      ? "Нажмите «···» у чата, чтобы добавить его сюда." : filter ? "Чаты не найдены" : "Чатов пока нет";
    historyList.replaceChildren(...items.map(chat => {
      const row = element("li");
      const button = element("button", "ai-history-link", chat.title);
      button.type = "button";
      button.title = chat.title;
      button.dataset.chatId = chat.id;
      if (chat.id === chatId) button.setAttribute("aria-current", "true");
      if (chat.id === focused) restoredFocus = button;
      button.addEventListener("click", () => selectChat(chat.id));
      const label = labels.get(chat.id);
      if (label?.star) button.dataset.star = "";
      if (label?.project) button.append(element("small", "ai-project-tag", label.project));
      const more = element("button", "ai-more", "···");
      more.type = "button";
      more.setAttribute("aria-label", "Избранное и проект · " + chat.title);
      more.addEventListener("click", () => {
        editingChat = chat.id;
        byId("ai-star-chat").checked = Boolean(label?.star);
        byId("ai-project").value = label?.project || "";
        const folders = new Set([...labels.values()].map(item => item.project).filter(Boolean));
        byId("ai-folders").replaceChildren(...Array.from(folders, name => new Option(name, name)));
        organizer.returnValue = "";
        organizer.showModal();
      });
      row.append(button, more);
      return row;
    }));
    restoredFocus?.focus({ preventScroll: true });
  }

  organizer?.addEventListener("close", () => {
    if (organizer.returnValue !== "save") return;
    const project = byId("ai-project").value.trim();
    const star = byId("ai-star-chat").checked;
    if (project || star) labels.set(editingChat, { project, star });
    else labels.delete(editingChat);
    renderHistory();
    try {
      if (storageKey) localStorage.setItem(storageKey, JSON.stringify([...labels]));
    } catch { historyStatus.textContent = "Метки сохранятся только до закрытия приложения."; }
  });
  const filters = { star: byId("ai-favorites"), project: byId("ai-projects") };
  for (const [mode, button] of Object.entries(filters)) {
    button?.addEventListener("click", () => {
      filterMode = filterMode === mode ? "" : mode;
      for (const [key, el] of Object.entries(filters)) el.setAttribute("aria-pressed", String(filterMode === key));
      renderHistory();
    });
  }

  function scheduleQuota(delay) {
    clearTimeout(quotaTimer);
    if (!visible || !quota || connectionError) return;
    const timeToReset = quota.reset_at * 1000 - Date.now();
    quotaTimer = setTimeout(refreshHistory, delay ?? (timeToReset > 0 ? timeToReset + 1000 : 30000));
  }

  function updateQuota(next) {
    if (!next || (quota && next.reset_at < quota.reset_at)) return;
    quota = next;
    scheduleQuota();
    renderComposer();
  }

  async function refreshHistory() {
    if (listRequest || connectionError) return;
    const revision = writeRevision;
    historyRetry.hidden = true;
    if (!chats) historyStatus.textContent = "Загружаем историю…";
    listRequest = request("api/ai", undefined, connection.signal);
    try {
      const result = await listRequest;
      if (connectionError || revision !== writeRevision) return;
      chats = result.chats;
      if (typeof result.memory === "string" && !panel?.open) memory = result.memory;
      historyStatus.textContent = chats.length ? "" : "Чатов пока нет";
      renderHistory();
      updateQuota(result.quota);
    } catch (error) {
      if (connectionError || revision !== writeRevision) return;
      historyStatus.textContent = "Не удалось обновить историю. " + errorText(error);
      historyRetry.hidden = false;
      if (quota && quota.reset_at * 1000 <= Date.now()) scheduleQuota(30000);
    } finally {
      listRequest = null;
      if (revision !== writeRevision) void refreshHistory();
    }
  }

  async function selectChat(id, { fromMenu = true } = {}) {
    detailRequest?.abort();
    chatId = id;
    threadError = "";
    const controller = id === null || connectionError ? null : new AbortController();
    detailRequest = controller;
    restoreDraft();
    renderHistory();
    renderThread();
    if (id === null && visible) updateGreeting();
    if (fromMenu) {
      closeMenu?.();
      if (id === null && !mobile.matches) prompt.focus({ preventScroll: true });
      else title.focus({ preventScroll: true });
    }
    if (!controller) return;
    const revision = writeRevision;
    try {
      const result = await request(`api/ai/chats/${encodeURIComponent(id)}`, undefined, controller.signal);
      if (controller.signal.aborted) return;
      conversations.set(id, result);
      if (revision === writeRevision) updateQuota(result.quota);
    } catch (error) {
      if (!controller.signal.aborted) threadError = "Не удалось открыть чат. " + errorText(error);
    } finally {
      if (detailRequest === controller) {
        detailRequest = null;
        renderThread();
        renderComposer();
      }
    }
  }

  function setAttachment(file, message = "") {
    const draft = currentDraft();
    if (draft.url) URL.revokeObjectURL(draft.url);
    draft.file = file;
    draft.url = file && supportedImages.has(file.type) ? URL.createObjectURL(file) : "";
    draft.attempt = null;
    draft.error = message;
    restoreDraft();
  }

  function attachmentMime(file) {
    if (!file) return "";
    if (supportedImages.has(file.type) || file.type === "application/pdf") return file.type;
    if (file.type === "text/plain" || /\.(txt|csv|md|json|log|py|js|rs|ts)$/i.test(file.name)) return "text/plain";
    return "";
  }

  function encodeAttachment(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({
        mime: attachmentMime(file),
        data: reader.result.split(",", 2)[1],
      });
      reader.onerror = reader.onabort = () => reject(new Error("Не удалось прочитать файл."));
      reader.readAsDataURL(file);
    });
  }

  async function submit(event) {
    event.preventDefault();
    renderComposer();
    if (send.disabled) return;
    const id = chatId;
    const draft = currentDraft();
    const attempt = {
      chatId: id, text: draft.text.trim(), url: draft.url,
      model: draft.model, thinking: draft.thinking,
      partial: "", mime: attachmentMime(draft.file),
      requestId: draft.attempt ?? crypto.randomUUID(),
    };
    let updateCurrentDraft = false;
    draft.error = "";
    pending = attempt;
    if (touchKeyboard.matches) prompt.blur();
    else if (document.activeElement === send) prompt.focus({ preventScroll: true });
    renderComposer();
    renderThread();
    try {
      const body = { request_id: attempt.requestId, prompt: attempt.text };
      if (model) body.model = attempt.model;
      if (thinking) body.thinking = attempt.thinking;
      if (id !== null) body.chat_id = id;
      if (draft.file) body.image = await encodeAttachment(draft.file);
      if (model) {
        body.stream = true;
        body.mode = draft.mode;
        if (draft.context === "web") body.web = true;
        else if (draft.context) body.context = draft.context.includes(",") ? keysOf(draft.context) : draft.context;
      }
      if (connection.signal.aborted) return;
      draft.attempt = attempt.requestId;
      const result = await request("api/ai/send", body, connection.signal, frame => {
        if (frame.reset) attempt.partial = "";
        if (frame.delta) attempt.partial += frame.delta;
        if (chatId !== id || !visible || !pendingTurn) return;
        const stick = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80;
        pendingTurn.dataset.waiting = String(!attempt.partial);
        const text = pendingTurn.querySelector(".ai-answer");
        if (frame.reset) text.textContent = "Готовлю ответ…";
        if (frame.delta) {
          if (attempt.partial === frame.delta) text.textContent = "";
          if (reduceMotion.matches) text.append(frame.delta);
          else {
            const span = element("span", "ai-delta", frame.delta);
            span.addEventListener("animationend", () => {
              if (span.previousSibling?.nodeType === Node.TEXT_NODE) {
                span.previousSibling.appendData(span.textContent);
                span.remove();
              } else span.replaceWith(span.textContent);
            }, { once: true });
            text.append(span);
          }
        }
        if (stick) scrollToLatest();
      });
      if (connection.signal.aborted) return;
      const savedId = result.chat.id;
      writeRevision++;
      conversations.set(savedId, result);
      chats = [result.chat, ...(chats ?? []).filter(chat => chat.id !== savedId)];
      historyStatus.textContent = "";
      if (draft.url) URL.revokeObjectURL(draft.url);
      drafts.delete(id);
      if (!drafts.has(savedId)) {
        drafts.set(savedId, { ...draft, context: "", text: "", file: null, url: "", attempt: null });
      }
      if (id === chatId) {
        updateCurrentDraft = true;
        detailRequest?.abort();
        detailRequest = null;
        threadError = "";
        chatId = savedId;
      }
      updateQuota(result.quota);
      renderHistory();
    } catch (error) {
      if (!connectionError) {
        draft.error = errorText(error);
        if (draft.attempt) {
          writeRevision++;
          void refreshHistory();
        }
      }
    } finally {
      pending = null;
      if (chatId === id || updateCurrentDraft) {
        renderThread();
        restoreDraft();
      } else {
        renderComposer();
      }
    }
  }

  function updateViewport() {
    const atLatest = visible && !thread.hidden && thread.scrollHeight - thread.scrollTop - thread.clientHeight < 72;
    if (visible && mobile.matches && viewport && viewport.scale === 1) {
      shell.style.setProperty("--ai-viewport-height", `${viewport.height}px`);
      shell.style.setProperty("--ai-viewport-top", `${viewport.offsetTop}px`);
      if (window.innerHeight - viewport.height > 100) shell.style.setProperty("--ai-bottom-inset", "0px");
      else shell.style.removeProperty("--ai-bottom-inset");
    } else {
      shell.style.removeProperty("--ai-viewport-height");
      shell.style.removeProperty("--ai-viewport-top");
      shell.style.removeProperty("--ai-bottom-inset");
    }
    if (atLatest) scrollToLatest();
  }

  historySearch?.addEventListener("input", renderHistory);
  byId("ai-options")?.addEventListener("click", () => {
    const draft = currentDraft();
    byId("ai-mode").value = draft.mode;
    selected = keysOf(draft.context);
    renderSources();
    byId("ai-memory").value = memory ?? "";
    byId("ai-memory").disabled = memory === null;
    byId("ai-settings-error").textContent = "";
    panel.showModal();
  });
  byId("ai-dismiss")?.addEventListener("click", () => panel.close());
  byId("ai-settings")?.addEventListener("submit", async event => {
    event.preventDefault();
    const draft = currentDraft();
    const mode = byId("ai-mode").value;
    if (selected.length > sourceLimit()) {
      byId("ai-settings-error").textContent = "Уберите лишние источники.";
      return;
    }
    const context = selected.join(",");
    const note = byId("ai-memory").value.trim();
    const save = byId("ai-apply");
    if (save.disabled) return;
    save.disabled = true;
    try {
      if (memory !== null && note !== memory) {
        const result = await request("api/ai/memory", { memory: note }, connection.signal);
        memory = result.memory;
        writeRevision++;
        draft.attempt = null;
      }
      if (mode !== draft.mode || context !== draft.context) draft.attempt = null;
      Object.assign(draft, { mode, context, error: "" });
      panel.close();
      renderComposer();
    } catch (error) {
      byId("ai-settings-error").textContent = errorText(error);
    } finally { save.disabled = false; }
  });

  function updateChoices() {
    const draft = currentDraft();
    const nextModel = model?.value || "auto";
    let nextThinking = thinking?.value || "medium";
    const minCost = nextModel === "hydrogen" ? 20 : ["ultra","uncensored"].includes(nextModel) ? 40 : 2;
    const unavailable = nextModel !== draft.model && ((nextModel === "hydrogen" && quota?.remaining === 0)
      || (quota?.energy != null && quota.energy < minCost) || (nextModel === "uncensored" && draft.file));
    if (!connectionError && pending?.chatId !== chatId && !unavailable) {
      if (nextModel !== draft.model) {
        if (draft.model === "uncensored") {
          draft.starThinking = draft.thinking;
          nextThinking = draft.standardThinking || "medium";
        } else if (nextModel === "uncensored") {
          draft.standardThinking = draft.thinking;
          nextThinking = draft.starThinking || "medium";
        }
      }
      if (nextModel !== "uncensored" && (["none", "xhigh"].includes(nextThinking)
          || (nextThinking === "minimal" && nextModel !== "flash_lite"))) nextThinking = "medium";
      if (nextModel !== draft.model || nextThinking !== draft.thinking) {
        if (nextModel === "uncensored" && draft.context === "web") draft.context = "";
        draft.model = nextModel;
        draft.thinking = nextThinking;
        draft.attempt = null;
        draft.error = "";
      }
    }
    renderComposer();
  }

  for (const button of toggles) {
    button.addEventListener("click", () => {
      picker.showModal();
      const bounds = button.getBoundingClientRect();
      const top = mobile.matches ? bounds.bottom + 8 : bounds.top - picker.offsetHeight - 8;
      picker.style.top = Math.max(8, Math.min(top, window.innerHeight - picker.offsetHeight - 8)) + "px";
      picker.style.left = Math.max(8, Math.min(window.innerWidth - picker.offsetWidth - 8,
        mobile.matches ? (window.innerWidth - picker.offsetWidth) / 2 : bounds.right - picker.offsetWidth)) + "px";
      picker.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    });
  }
  for (const button of choices) {
    button.addEventListener("click", () => {
      model.value = button.dataset.choice;
      updateChoices();
    });
  }
  byId("ai-picker-done")?.addEventListener("click", () => picker.close());
  picker?.addEventListener("click", event => {
    if (event.target !== picker) return;
    const rect = picker.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) picker.close();
  });
  web?.addEventListener("click", () => {
    const draft = currentDraft();
    draft.context = draft.context === "web" ? "" : "web";
    draft.attempt = null;
    draft.error = "";
    renderComposer();
  });
  for (const button of greeting.querySelectorAll?.("[data-starter]") || []) {
    button.addEventListener("click", () => {
      if (prompt.readOnly || connectionError) return;
      prompt.setRangeText(button.dataset.starter, prompt.selectionStart, prompt.selectionEnd, "end");
      prompt.dispatchEvent(new Event("input"));
      prompt.focus();
    });
  }
  byId("ai-compose-new")?.addEventListener("click", () => selectChat(null));
  model?.addEventListener("change", updateChoices);
  thinking?.addEventListener("change", updateChoices);
  prompt.addEventListener("input", () => {
    const draft = currentDraft();
    if (draft.text.trim() !== prompt.value.trim()) draft.attempt = null;
    draft.text = prompt.value;
    draft.error = "";
    renderComposer();
  });
  prompt.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    if (touchKeyboard.matches && !event.ctrlKey && !event.metaKey) return;
    if (send.disabled) return;
    event.preventDefault();
    form.requestSubmit();
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file || attach.disabled) return;
    if (file.size && file.size <= maxImageBytes && attachmentMime(file)) {
      setAttachment(file);
    } else {
      currentDraft().error = "Поддерживаются изображения PNG, JPEG и WebP, документы PDF и текстовые файлы до 4 МБ.";
      renderComposer();
    }
  });
  previewImage.addEventListener("error", () => { previewImage.hidden = true; });
  attach.addEventListener("click", () => fileInput.click());
  removeImage.addEventListener("click", () => {
    setAttachment(null);
    attach.focus({ preventScroll: true });
  });
  form.addEventListener("submit", submit);
  byId("ai-new-chat").addEventListener("click", () => selectChat(null));
  chatRetry.addEventListener("click", () => selectChat(chatId, { fromMenu: false }));
  historyRetry.addEventListener("click", refreshHistory);
  mobile.addEventListener("change", updateViewport);
  viewport?.addEventListener("resize", updateViewport);
  viewport?.addEventListener("scroll", updateViewport);
  document.addEventListener("visibilitychange", () => {
    if (visible && document.visibilityState === "visible") void refreshHistory();
  });

  function updateGreeting() {
    const hour = new Date().getHours();
    const welcome = hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
    byId("ai-greeting-title").textContent = profile?.name ? welcome + ", " + profile.name : welcome;
  }

  let loadedProfile = false;
  async function loadProfile() {
    if (loadedProfile || !profile || connectionError) return;
    loadedProfile = true;
    byId("ai-profile-name").textContent = profile.name;
    byId("ai-profile-initial").textContent = Array.from(profile.name)[0]?.toUpperCase() ?? "?";
    try {
      const blob = await profile.avatar();
      if (!blob || connectionError) return;
      const avatar = byId("ai-profile-avatar");
      const url = URL.createObjectURL(blob);
      avatar.addEventListener("load", () => {
        avatar.hidden = false;
        URL.revokeObjectURL(url);
      }, { once: true });
      avatar.addEventListener("error", () => URL.revokeObjectURL(url), { once: true });
      avatar.src = url;
    } catch {
      // The profile initial remains visible when the avatar cannot be loaded.
    }
  }

  return {
    show() {
      visible = true;
      updateGreeting();
      updateViewport();
      scheduleQuota();
      restoreDraft();
      renderThread();
      void refreshHistory();
      void loadProfile();
    },
    hide() {
      visible = false;
      for (const modal of [panel, picker, organizer]) if (modal?.open) modal.close();
      updateViewport();
      clearTimeout(quotaTimer);
      renderThread();
    },
    disconnect(reason) {
      connectionError = reason;
      connection.abort();
      detailRequest?.abort();
      detailRequest = null;
      clearTimeout(quotaTimer);
      chatRetry.hidden = historyRetry.hidden = true;
      byId("ai-new-chat").disabled = true;
      historyStatus.textContent = reason;
      renderComposer();
    },
  };
}
