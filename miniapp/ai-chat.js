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

  // Restore the actual v44 Discord Activity greeting and composer controls.
  // The authenticated v46 state/handlers and the in-page history are retained.
  if (greeting.querySelector?.(".ai-avatar46")) {
    greeting.innerHTML = "<svg class=\"ai-star\" viewBox=\"0 0 80 80\" aria-hidden=\"true\"><path d=\"M40 3 Q46 30 77 40 Q46 49 40 77 Q33 49 3 40 Q33 30 40 3Z\"/><path d=\"M28 49h6m12 0h6M31 49V31l9 15 9-15v18M27 31h4m18 0h4\"/></svg>\n            <h2 id=\"ai-greeting-title\">Добро пожаловать</h2>\n            <p>Чем займёмся сегодня?</p>\n            <div class=\"ai-suggestions\">\n              <button type=\"button\" data-starter=\"Объясни по шагам, как решить эту задачу: \"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 3h14v18H5zM9 7h6m-6 5h1m4 0h1m-6 4h1m4 0h1\"/></svg><span>Разобрать задачу</span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 18 18 6M7 6h11v11\"/></svg></button>\n              <button type=\"button\" data-starter=\"Напиши код и объясни, как он работает. Задача: \"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18\"/></svg><span>Написать код</span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 18 18 6M7 6h11v11\"/></svg></button>\n              <button type=\"button\" data-starter=\"Расскажи, что известно о \"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6\"/></svg><span>Найти информацию</span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 18 18 6M7 6h11v11\"/></svg></button>\n              <button type=\"button\" data-starter=\"Давай поболтаем. Как прошёл твой день?\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 4h16v13H9l-5 4zM8 9h8m-8 4h5\"/></svg><span>Просто поболтать</span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 18 18 6M7 6h11v11\"/></svg></button>\n            </div>";
    attach.querySelector?.("svg path")?.setAttribute("d","M3 12h18M12 3v18");
    const meter=root.querySelector(".ai-meter"), premiumControl=byId("ai-premium46");
    if(meter&&premiumControl)meter.append(premiumControl);
    const statusHint=byId("ai-context-status46");
    if(meter&&statusHint)meter.after(statusHint);
    const quotaSummary=byId("ai-summary46"), settingsEnergy=root.querySelector("#ai-settings section");
    if(settingsEnergy&&quotaSummary)settingsEnergy.prepend(quotaSummary);
    const disclosure=[...(root.querySelectorAll("#ai-settings small"))].find(node=>node.textContent.includes("Для приватных тем"));
    if(disclosure)disclosure.textContent="Сообщения, файлы и выбранные данные обрабатывает Google; текстовые запросы в Uncensored — StarIMG. Новый чат не отключает общую память. Не отправляйте конфиденциальные данные. Поиск исключает игровые данные.";
  }
  const mobile = window.matchMedia("(max-width: 780px)");
  const historyToggle=byId("ai-history-toggle46");
  const closeHistory=()=>{root.classList.remove("history-open46");historyToggle?.setAttribute("aria-expanded","false")};
  historyToggle?.addEventListener("click",()=>{const open=root.classList.toggle("history-open46");historyToggle.setAttribute("aria-expanded",String(open))});
  root.addEventListener("keydown",e=>{if(e.key==="Escape"&&root.classList.contains("history-open46"))closeHistory()});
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
    market: "Рынок", economy: "Экономика", profile: "Профиль и достижения", bank:"Банк", summon:"Призыв", tasks:"Задания", trades:"Трейды" };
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
  const picker = byId("ai-picker");
  const toggles = [...(root.querySelectorAll?.(".ai-picker-toggle") ?? [])];
  const choices = [...(root.querySelectorAll?.("[data-choice]") ?? [])];
  const web = byId("ai-web");
  const names = { auto: "Авто", hydrogen: "Malfoid Pro", flash_lite: "Malfoid Air", ultra: "Malfoid Ultra", uncensored: "Malfoid Uncensored" };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const organizer = byId("ai-organize");
  const storageKey = profile?.id && "malfoid:chats:" + profile.id;
  const labels = new Map();
  const personalKey=storageKey&&storageKey+":preferences";
  let personal=null;
  try {const saved=personalKey&&JSON.parse(localStorage.getItem(personalKey)||"null");if(saved&&["classic","sarcastic","friendly","cold","professional","custom"].includes(saved.style)&&["short","detailed"].includes(saved.length))personal=saved;}catch{}
  const premium=()=>quota?.capacity===80;
  function displayPersonal(){const name=byId("ai-head-name46"),display=premium()&&personal?.name?personal.name:"Malfoid AI";if(name)name.textContent=premium()&&personal?.name?personal.name:"Малфоид";title.textContent=conversations.get(chatId)?.chat?.title||display;root.dataset.theme46=premium()&&["emerald","amethyst","amber"].includes(personal?.theme)?personal.theme:"emerald";}
  function storeLabels(){try{if(storageKey)localStorage.setItem(storageKey,JSON.stringify([...labels]));}catch{historyStatus.textContent="Метки сохранятся только до закрытия приложения.";}}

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
  let pendingContext46 = null;
  const contextualSessions46 = new Map();
  let activeContext46 = null, askDialog46 = null, askControls46 = null, askOrigin46 = null;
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
    if(Number.isFinite(turn.cost))reply.append(element("small","ai-cost46",`ϟ −${turn.cost}`));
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
      if(turn.prompt&&!turn.image&&!turn.mime){const again=element("button","ai-text-button","Повторить");again.type="button";again.addEventListener("click",()=>{if(pending||currentDraft().file)return;const d=currentDraft();d.text=turn.prompt;d.attempt=null;restoreDraft();form.requestSubmit?.()});reply.append(again);}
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
    title.textContent = conversation?.chat.title || (premium()&&personal?.name?personal.name:"Malfoid AI");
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

  const priceOf = key => key === "ultra" ? quota?.ultra_cost ?? 40 : key === "uncensored" ? quota?.uncensored_cost ?? 20 : key === "hydrogen" ? quota?.pro_cost ?? 20 : quota?.basic_cost ?? 2;
  function renderComposer() {
    renderAsk46();
    const draft = currentDraft();
    displayPersonal();
    const sending = pending?.chatId === chatId;
    const limited = quota?.remaining === 0;
    const star = draft.model === "uncensored";

    const cost = priceOf(draft.model);
    const insufficient = quota?.energy != null ? quota.energy < cost : draft.model === "hydrogen" && limited;
    if (panel) {
      const label=byId("ai-options-label");
      label.textContent = draft.context&&draft.context!=="web"?`Источники ${keysOf(draft.context).length}/${sourceLimit()}`:modeNames[draft.mode];
      label.hidden=(!draft.context||draft.context==="web")&&draft.mode==="normal";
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
      const price = button.querySelector("span"); if (price && key !== "auto") price.textContent = String(priceOf(key));
      if (pro) button.querySelector("small").textContent = limited ? "До 00:00 МСК" : "Сложные задачи";
    }
    if (web) {
      web.disabled = star || sending || Boolean(connectionError);
      web.setAttribute("aria-pressed", String(draft.context === "web"));
    }
    if (quota?.capacity) byId("ai-charge")?.style.setProperty("--charge", String(quota.energy / quota.capacity));
    const retrying = Boolean(draft.attempt);
    send.disabled = Boolean(connectionError || pending || pendingContext46 || detailRequest || threadError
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
    const info=byId("ai-context-status46");if(info)info.textContent=(window.MalfoidLocalPreview46?"Локальные тестовые ответы · без обращения к модели":draft.model==="uncensored"?"StarIMG · текстовый режим":"Google · облачный режим")+" · "+modeNames[draft.mode]+" · "+(draft.context==="web"?"Google Поиск включён":"Веб отключён");
    const summary = byId("ai-summary46");
    if (summary && quota?.energy != null) summary.textContent = `ϟ ${quota.energy} / ${quota.capacity} · ${quota.remaining} / ${quota.limit} сообщений · 00:00 МСК`;
    const effortPanel=byId("ai-effort46");
    if(effortPanel){effortPanel.hidden=!star;for(const e of (effortPanel.querySelectorAll?.("[data-effort46]")||[])){e.disabled=thinking?.disabled;e.setAttribute("aria-pressed",String(e.dataset.effort46===draft.thinking));}}
    const inlinePeriod=byId("ai-period-inline46");if(inlinePeriod){inlinePeriod.value=String(draft.period||7);for(const opt of inlinePeriod.options||[])opt.disabled=Number(opt.value)>(quota?.history_days??(quota?.capacity===80?90:7));inlinePeriod.disabled=sending;}
    const priceInline=byId("ai-price46");if(priceInline)priceInline.textContent="Списание · "+price;
    const chips=byId("ai-context-chips46");if(chips?.replaceChildren){chips.replaceChildren(...keysOf(draft.context).map(key=>{const b=element("button","ai-source-chip46",(contextNames[key]||key)+" ×");b.type="button";b.disabled=sending;b.addEventListener("click",()=>{draft.context=keysOf(draft.context).filter(x=>x!==key).join(",");draft.attempt=null;renderComposer()});return b;}));}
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

  // Compact mobile conversation strip from the demo. The full history drawer,
  // projects and search remain available through the history button.
  let mobileThreads46=null,mobileCurrent46=null,mobilePin46=null;
  const workspace46=root.querySelector?.(".ai-workspace");
  if(workspace46?.parentElement){
    mobileThreads46=element("div","ai-mobile-threads46");const fresh=element("button","ai-mobile-new46","+ Новый чат");fresh.type="button";fresh.onclick=()=>selectChat(null);mobileCurrent46=element("button","ai-mobile-current46","Новая беседа");mobileCurrent46.type="button";mobileCurrent46.onclick=()=>historyToggle?.click();mobilePin46=element("button","ai-mobile-pin46","◇");mobilePin46.type="button";mobilePin46.setAttribute("aria-label","Закрепить текущий чат");mobilePin46.onclick=()=>{const row=[...historyList.querySelectorAll(".ai-history-link")].find(b=>b.dataset.chatId===chatId)?.parentElement;row?.querySelector(".ai-pin46")?.click()};mobileThreads46.append(fresh,mobileCurrent46,mobilePin46);workspace46.parentElement.insertBefore(mobileThreads46,workspace46);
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
    items.sort((a,b)=>Number(Boolean(labels.get(b.id)?.pin))-Number(Boolean(labels.get(a.id)?.pin)));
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
      const pin=element("button","ai-pin46",label?.pin?"◆":"◇");pin.type="button";pin.setAttribute("aria-label",(label?.pin?"Открепить · ":"Закрепить · ")+chat.title);pin.setAttribute("aria-pressed",String(Boolean(label?.pin)));pin.addEventListener("click",()=>{const old=labels.get(chat.id)||{project:"",star:false};if(!old.pin&&[...labels.values()].filter(x=>x.pin).length>=(premium()?15:3)){historyStatus.textContent="Лимит закреплений";return;}labels.set(chat.id,{...old,pin:!old.pin});storeLabels();renderHistory()});
      row.append(button, more, pin);
      return row;
    }));
    if(mobileCurrent46){const current=(chats||[]).find(chat=>chat.id===chatId),pin=Boolean(current&&labels.get(current.id)?.pin);mobileCurrent46.textContent=current?.title||"Новая беседа";mobilePin46.disabled=!current;mobilePin46.textContent=pin?"◆":"◇";mobilePin46.setAttribute("aria-pressed",String(pin));}
    restoredFocus?.focus({ preventScroll: true });
  }

  organizer?.addEventListener("close", () => {
    if (organizer.returnValue !== "save") return;
    const project = byId("ai-project").value.trim();
    const star = byId("ai-star-chat").checked;
    const pin=Boolean(labels.get(editingChat)?.pin);
    if (project || star || pin) labels.set(editingChat, pin?{ project, star,pin }:{ project,star });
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
    renderAsk46();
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
      closeHistory();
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

  // The toolbar is a contextual conversation, not navigation. A saved server
  // reply joins the same authenticated history; opening the dialog is read-only.
  function sourceFromRoute46(){
    let route=document.querySelector?.("[data-route46][aria-current=page]")?.dataset.route46
      || document.querySelector?.("main.page46:not([hidden])")?.dataset.route || document.body.dataset.game;
    if(document.getElementById("cases-trades")?.hidden===false&&["cases","trades"].includes(route))route="trades";
    const key=({cases:"pets",workshop:"pets",characters:"summon",libertify:"music",shop:"profile"})[route]||route;
    return Object.hasOwn(contextNames,key)?key:"";
  }
  const askThinkingOptions46=[["none","Без рассуждений"],["minimal","Минимум"],["low","Низкий"],["medium","Средний"],["high","Высокий"],["xhigh","Максимальный"]];
  function askThinkingAllowed46(model,level){
    return ["low","medium","high"].includes(level)||model==="uncensored"&&["none","minimal","xhigh"].includes(level)||model==="flash_lite"&&level==="minimal";
  }
  function renderAsk46(){
    if(!askDialog46?.open||!activeContext46)return;
    const d=activeContext46,c=askControls46;
    c.input.value=d.text;c.model.value=d.model;c.context.checked=d.include;
    if(!askThinkingAllowed46(d.model,d.thinking))d.thinking="medium";
    for(const option of c.thinking.options){const allowed=askThinkingAllowed46(d.model,option.value);option.disabled=option.hidden=!allowed;}
    c.thinking.value=d.thinking;c.thinking.disabled=!!pendingContext46||d.loading;
    c.context.disabled=!d.source||!!pendingContext46;c.input.readOnly=!!pendingContext46||d.loading;c.model.disabled=!!pendingContext46||d.loading;
    c.source.textContent=d.source?contextNames[d.source]:"Без игровых данных";
    const cost=priceOf(d.model),available=quota?.energy;
    c.meter.textContent=available==null?"Энергия · загрузка…":`Энергия ${available} из ${quota.capacity}`;
    c.cost.textContent=`✦ ${cost} энергии за ответ`;
    c.bar.style.width=(available==null||!quota.capacity?0:Math.min(100,Math.max(0,100*available/quota.capacity)))+"%";
    c.bar.parentElement.setAttribute("aria-valuenow",String(available??0));c.bar.parentElement.setAttribute("aria-valuemax",String(quota?.capacity||40));
    c.answer.replaceChildren();
    if(d.result?.turns?.length){
      for(const turn of d.result.turns){
        const question=element("p","askContextQuestion46",turn.prompt||"");
        const response=element("div","askContextReply46");
        if(turn.answer_html){
          response.innerHTML=turn.answer_html;
          for(const link of response.querySelectorAll("a[href]")){link.target="_blank";link.rel="noopener noreferrer"}
        }else response.textContent=turn.answer||"";
        c.answer.append(question,response);
      }
    }
    if(pendingContext46?.state===d)c.answer.append(element("p","askContextReply46",d.partial||"Готовлю ответ…"));
    if(!c.answer.childElementCount){
      const empty=element("div","askContextEmpty46");empty.append(element("i","askContextEmptyMark46","✦"),element("strong","","О чём спросим?"),element("span","","Задай вопрос об игре или обсуди любую тему. При желании можно использовать данные текущей страницы."));c.answer.append(empty);
    }
    c.answer.hidden=false;
    c.status.textContent=connectionError||d.error||(d.loading?"Загружаем доступную энергию…":pendingContext46&&pendingContext46.state!==d||pending?"Дождитесь завершения другого запроса.":"");
    c.retry.hidden=!d.loadError;
    c.send.disabled=!!(connectionError||pending||pendingContext46||d.loading||d.loadError||!d.text.trim()||available==null||available<cost&&!d.attempt);
    c.send.textContent=d.attempt?"Повторить отправку":`Спросить · ${cost}`;
    c.answer.scrollTop=c.answer.scrollHeight;
  }
  async function readAskQuota46(d){
    if(d.loading||connectionError)return;
    d.loading=true;d.loadError=false;d.error="";renderAsk46();
    const revision=writeRevision;
    try{
      const result=await request("api/ai",undefined,connection.signal);
      if(connection.signal.aborted)return;
      if(revision===writeRevision)updateQuota(result.quota);
      if(!quota)throw new Error("Не удалось проверить доступную энергию.");
    }catch(error){if(!connection.signal.aborted){d.error=errorText(error);d.loadError=true}}
    finally{d.loading=false;renderAsk46()}
  }
  async function sendAsk46(event){
    event.preventDefault();renderAsk46();
    const d=activeContext46,c=askControls46;if(!d||c.send.disabled)return;
    const body={request_id:d.attempt||crypto.randomUUID(),prompt:d.text.trim(),model:d.model,thinking:d.thinking,mode:"normal",stream:true};
    if(d.chatId)body.chat_id=d.chatId;
    if(d.include&&d.source)body.context=d.source;
    if(premium()&&personal)body.personalization={style:personal.style,length:personal.length,instructions:personal.instructions||""};
    d.attempt=body.request_id;d.error="";d.partial="";const current={state:d};pendingContext46=current;renderAsk46();renderComposer();
    if(touchKeyboard.matches)c.input.blur();
    try{
      const result=await request("api/ai/send",body,connection.signal,frame=>{
        if(frame.reset)d.partial="";
        if(frame.delta)d.partial+=frame.delta;
        if(activeContext46===d)renderAsk46();
      });
      if(connection.signal.aborted)return;
      d.result=result;d.chatId=result.chat.id;d.text="";d.attempt=null;d.partial="";
      writeRevision++;conversations.set(result.chat.id,result);
      chats=[result.chat,...(chats??[]).filter(x=>x.id!==result.chat.id)];historyStatus.textContent="";renderHistory();
      updateQuota(result.quota);
    }catch(error){if(!connection.signal.aborted){d.error=errorText(error);d.partial=""}}
    finally{if(pendingContext46===current)pendingContext46=null;renderAsk46();renderComposer()}
  }
  function openAsk46(origin){
    const source=sourceFromRoute46();
    if(askDialog46?.open)return true;
    if(!contextualSessions46.has(source))contextualSessions46.set(source,{source,include:!!source,model:"flash_lite",thinking:"medium",text:"",chatId:null,result:null,attempt:null,error:"",partial:"",loading:false,loadError:false});
    activeContext46=contextualSessions46.get(source);askOrigin46=origin||document.activeElement;
    if(!askDialog46){
      const box=askDialog46=element("dialog","askContextDialog46");box.setAttribute("aria-label","Спросить Малфоид");
      const head=element("header","askContextHeader46"),heading=element("h2","","Спросить Малфоид"),close=element("button","askContextClose46","×");
      const identity=element("div","askContextIdentity46"),brand=element("div","askContextBrand46","✦"),titles=element("div","askContextTitle46");brand.setAttribute("aria-hidden","true");titles.append(element("small","askContextEyebrow46","MALFOID AI"),heading,element("p","","Быстрый разговор на текущей странице"));identity.append(brand,titles);
      close.type="button";close.dataset.askClose="";close.setAttribute("aria-label","Закрыть");close.onclick=()=>box.close();head.append(identity,close);
      const meter=element("p","askContextMeter46"),answer=element("div","askContextAnswer46"),budget=element("section","askContextBudget46"),meterRow=element("div","askContextMeterRow46"),track=element("div","askContextTrack46"),bar=element("i","askContextBar46"),cost=element("span","askContextCost46");track.setAttribute("role","progressbar");track.setAttribute("aria-label","Доступная энергия");track.setAttribute("aria-valuemin","0");meterRow.append(meter,cost);track.append(bar);budget.append(meterRow,track);answer.setAttribute("aria-live","polite");
      const form=element("form","askContextForm46"),sourceLabel=element("label","askContextSource46"),sourceName=element("span"),include=element("input");include.type="checkbox";sourceLabel.append(include,element("span","","Источник: "),sourceName);
      const modelLabel=element("label","askContextModel46","Модель"),modelSelect=element("select"),thinkingLabel=element("label","askContextThinking46","Уровень рассуждений"),thinkingSelect=element("select");modelSelect.setAttribute("aria-label","Модель");thinkingSelect.setAttribute("aria-label","Уровень рассуждений");
      for(const key of ["flash_lite","hydrogen","ultra","uncensored"]){const option=element("option","",names[key]);option.value=key;modelSelect.append(option)}
      modelLabel.append(modelSelect);
      for(const [key,label] of askThinkingOptions46){const option=element("option","",label);option.value=key;thinkingSelect.append(option)}
      thinkingLabel.append(thinkingSelect);const settings=element("div","askContextSettings46");settings.append(modelLabel,thinkingLabel);
      const input=element("textarea","askContextPrompt46");input.placeholder="Напишите вопрос…";input.setAttribute("aria-label","Вопрос Малфоид");input.rows=3;input.maxLength=12000;
      const error=element("p","askContextStatus46");error.setAttribute("role","status");const actions=element("div","askContextActions46"),retry=element("button","","Обновить энергию"),send=element("button","askContextSend46","Спросить");send.type="submit";retry.type="button";retry.hidden=true;actions.append(retry,send);
      form.append(settings,sourceLabel,input,error,actions);box.append(head,budget,answer,form);document.body.append(box);
      askControls46={meter,cost,bar,answer,source:sourceName,context:include,model:modelSelect,thinking:thinkingSelect,input,status:error,retry,send};
      input.addEventListener("input",()=>{const d=activeContext46;d.text=input.value;d.attempt=null;d.error="";renderAsk46()});
      modelSelect.addEventListener("change",()=>{const d=activeContext46,next=modelSelect.value;if(d.model==="uncensored"&&next!==d.model){d.starThinking=d.thinking;d.thinking=d.standardThinking||"medium";}else if(next==="uncensored"&&next!==d.model){d.standardThinking=d.thinking;d.thinking=d.starThinking||"medium";}d.model=next;if(!askThinkingAllowed46(next,d.thinking))d.thinking="medium";d.attempt=null;d.error="";renderAsk46()});
      thinkingSelect.addEventListener("change",()=>{const d=activeContext46;if(askThinkingAllowed46(d.model,thinkingSelect.value)){d.thinking=thinkingSelect.value;d.attempt=null;d.error="";}renderAsk46()});
      include.addEventListener("change",()=>{const d=activeContext46;d.include=include.checked;d.attempt=null;d.error="";renderAsk46()});
      retry.onclick=()=>void readAskQuota46(activeContext46);form.addEventListener("submit",sendAsk46);
      box.addEventListener("close",()=>{if(box.open)return;if(askOrigin46?.isConnected)askOrigin46.focus?.({preventScroll:true});askOrigin46=null;activeContext46=null});
    }
    askDialog46.dataset.source=source;askDialog46.showModal();renderAsk46();
    if(!pendingContext46)void readAskQuota46(activeContext46);
    askControls46.input.focus({preventScroll:true});return true;
  }
  window.askMalfoidContext46=openAsk46;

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
        if(premium()&&personal)body.personalization={style:personal.style,length:personal.length,instructions:personal.instructions||""};
        if (draft.context === "web") body.web = true;
        else if (draft.context) {body.context = draft.context.includes(",") ? keysOf(draft.context) : draft.context; if(draft.period)body.period_days=draft.period;}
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
  function openSettings46() {
    const draft = currentDraft();
    byId("ai-mode").value = draft.mode;
    selected = keysOf(draft.context);
    const personalPanel=byId("ai-personal46");if(personalPanel){personalPanel.hidden=!premium();if(premium()){byId("ai-personal-name46").value=personal?.name||"";byId("ai-personality46").value=personal?.style||"classic";byId("ai-length46").value=personal?.length||"detailed";byId("ai-personal-notes46").value=personal?.instructions||"";byId("ai-theme46").value=personal?.theme||"emerald";byId("ai-export46").disabled=chatId===null;}}
    const period=byId("ai-period46");if(period){period.value=String(draft.period||7);for(const opt of period.options||[])opt.disabled=Number(opt.value)>(quota?.history_days??(quota?.capacity===80?90:7));}
    renderSources();
    byId("ai-memory").value = memory ?? "";
    byId("ai-memory").disabled = memory === null;
    byId("ai-settings-error").textContent = "";
    panel.showModal();
  }
  const sourceDialog46=byId("ai-sources46");
  function showSourceGrid46(){const grid=byId("ai-source-grid46"),count=byId("ai-source-count46");if(!grid?.replaceChildren)return;
    count.textContent=selected.includes("web")?"Google Поиск · игровые источники отключены":`Выбрано ${selected.length} / ${sourceLimit()}`;
    grid.replaceChildren(...Object.entries(contextNames).map(([key,title])=>{const b=element("button","ai-source-option46",title);b.type="button";b.dataset.context46=key;b.setAttribute("aria-pressed",String(selected.includes(key)));b.disabled=key==="web"&&currentDraft().model==="uncensored"||!selected.includes(key)&&key!=="web"&&!selected.includes("web")&&sourceLimit()>1&&selected.length>=sourceLimit();b.addEventListener("click",()=>{if(selected.includes(key))selected=selected.filter(x=>x!==key);else{if(key==="web"||selected.includes("web")||sourceLimit()===1)selected=[];if(selected.length<sourceLimit())selected.push(key);}showSourceGrid46()});return b;}));
  }
  // The legacy gear opens the original settings sheet, where source selection,
  // memory, data period, and Premium preferences share a single save boundary.
  byId("ai-options")?.addEventListener("click",openSettings46);
  let sourceBeforeGrid46=null,sourceApplied46=false;
  if(sourceSelect?.parentElement&&sourceDialog46?.showModal){
    const openGrid=element("button","ai-source-grid-open46","Выбрать источники");openGrid.id="ai-source-grid-open46";openGrid.type="button";
    sourceList.after(openGrid);
    openGrid.addEventListener("click",()=>{sourceBeforeGrid46=[...selected];sourceApplied46=false;showSourceGrid46();sourceDialog46.showModal()});
  }
  byId("ai-source-close46")?.addEventListener("click",()=>sourceDialog46.close());
  byId("ai-source-save46")?.addEventListener("click",()=>{sourceApplied46=true;sourceDialog46.close();renderSources()});
  sourceDialog46?.addEventListener("close",()=>{if(!sourceApplied46&&sourceBeforeGrid46)selected=sourceBeforeGrid46;sourceBeforeGrid46=null;sourceApplied46=false;renderSources()});
  byId("ai-export46")?.addEventListener("click",()=>{const c=conversations.get(chatId);if(!premium()||!c)return;const data=JSON.stringify({chat:c.chat,turns:c.turns},null,2);const u=URL.createObjectURL(new Blob([data],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="Malfoid-AI-chat.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)});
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
      const period=Number(byId("ai-period46")?.value)||7;
      if (mode !== draft.mode || context !== draft.context || period!==(draft.period||7)) draft.attempt = null;
      Object.assign(draft, { mode, context, period, error: "" });
      if(premium()&&byId("ai-personality46")?.value){personal={name:byId("ai-personal-name46").value.trim().slice(0,32),style:byId("ai-personality46").value,length:byId("ai-length46").value,instructions:byId("ai-personal-notes46").value.trim().slice(0,500),theme:byId("ai-theme46").value};draft.attempt=null;try{if(personalKey)localStorage.setItem(personalKey,JSON.stringify(personal))}catch{}}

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
    const minCost = priceOf(nextModel);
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
  byId("ai-config46")?.addEventListener("click",openSettings46);
  byId("ai-period-inline46")?.addEventListener("change",event=>{const d=currentDraft();d.period=Number(event.target.value)||7;d.attempt=null;renderComposer()});
  byId("ai-premium46")?.addEventListener("click",async()=>{const l=typeof gameLobby!=="undefined"?gameLobby.library:window.gameLobby?.library;try{if(typeof l?.openPremium==="function"&&(await l.openPremium())!==false)return}catch{}currentDraft().error="Окно Premium сейчас недоступно.";renderComposer()});
  byId("ai-back46")?.addEventListener("click",()=>{const target=document.querySelector('[data-route46="lobby"],[data-route46="home"],[data-game="lobby"]');if(target)target.click();else closeMenu?.()});
  for(const button of byId("ai-effort46")?.querySelectorAll?.("[data-effort46]")||[]) button.addEventListener("click",()=>{thinking.value=button.dataset.effort46;updateChoices()});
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
      if(button.dataset.source46){currentDraft().context=button.dataset.source46;currentDraft().attempt=null;}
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
      for (const modal of [sourceDialog46, panel, picker, organizer]) if (modal?.open) modal.close();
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
