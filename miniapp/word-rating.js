function createWordRating(root, request, avatar) {
  const month = root.querySelector("input");
  const rows = root.querySelector("tbody");
  const you = root.querySelector("tfoot");
  const status = root.querySelector("[role=status]");
  const content = root.querySelector(".word-stats");
  const tabs = [...root.querySelectorAll("[data-rating-lang]")];
  const decimals = new Intl.NumberFormat("ru", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  let lang, current;
  const avatars = window.createGameAvatars?.(avatar);
  function node(tag, value) {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    return element;
  }
  function makeRow(row, own) {
    const line = node("tr");
    const position = node("td", row.rank ?? "—");
    const name = node(own ? "th" : "td");
    if (own) name.scope = "row";
    const label = node("span");
    const face = avatars?.image(row.id, row.name) ?? node("span", (row.name?.trim().slice(0, 1) || "?").toUpperCase());
    face.className = "rating-avatar";
    face.setAttribute("aria-hidden", "true");
    label.append(face, node("span", own ? "Вы" : row.name));
    name.append(label);
    line.append(position, name, node("td", row.wins), node("td", row.average === null ? "—" : decimals.format(row.average)));
    if (!own && row.rank <= 3) position.className = "rating-place-" + row.rank;
    return line;
  }
  const views = [...root.querySelectorAll("[data-view]")];
  const match = root.querySelector(".word-match");
  const table = root.querySelector("table");
  let page = "stats", live, opponent, selected, following = true;
  function showPage(next) {
    page = next;
    views.forEach(tab => tab.setAttribute("aria-pressed", String(tab.dataset.view === page)));
    table.hidden = page !== "rating";
    if (!status.textContent && !rows.children.length && page === "rating") status.textContent = "За этот месяц ещё нет завершённых игр.";
    if (page !== "rating" && status.textContent.startsWith("За этот")) status.textContent = "";
    content.hidden = page !== "stats";
    match.hidden = page !== "match";
    month.hidden = status.hidden = page === "match";
    if (page === "match") renderMatch();
  }
  for (const tab of views) tab.onclick = () => showPage(tab.dataset.view);
  function renderMatch() {
    match.replaceChildren(node("h3", "Кто угадает быстрее?"));
    if (!live || live.lang !== lang) {
      match.append(node("p", "Откройте эту игру на поле, чтобы сравнить результаты за сегодня."));
      return;
    }
    const mine = live.players.find(p => p.me);
    const others = live.players.filter(p => !p.me);
    const game = GAMES[lang].name;
    const day = live.day.split("-").reverse().join(".");
    match.append(node("p", game + " · " + day + " · Слово одно для всех на сервере. Побеждает тот, кто угадает за меньшее число попыток."));
    const friend = others.find(p => p.id === opponent) || others[0];
    if (friend) {
      opponent = friend.id;
      const picker = node("select");
      picker.setAttribute("aria-label", "Соперник");
      for (const other of others) {
        const option = node("option", other.name);
        option.value = other.id;
        picker.append(option);
      }
      picker.value = opponent;
      picker.onchange = () => { opponent = picker.value; renderMatch(); };
      const score = node("div");
      score.className = "word-score";
      for (const p of [mine,friend]) {
        const side = node("div");
        const attempts = p?.marks.length || 0;
        side.append(node("span", p === friend ? p.name : "Вы"), node("strong", (p?.finished && !p.won ? "×" : attempts) + "/6"),
          node("small", p?.won ? "Угадано" : p?.finished ? "Не угадано" : attempts ? "В игре" : "До старта"));
        score.append(side);
      }
      match.append(picker, score, node("strong", wordDuel(mine,friend)));
    } else match.append(node("p", "Пока нет соперников. Пригласите друга открыть игру на этом сервере."));
    const button = node("button", "Скопировать вызов");
    button.type = "button";
    const message = node("p");
    message.setAttribute("aria-live","polite");
    button.onclick = async () => {
      const phrase = "Malfoid · " + game + " · " + day + ". Кто угадает за меньшее число попыток? Открой «Слово дня» на этом сервере." +
        (mine?.finished ? " Мой результат — " + (mine.won ? mine.marks.length : "×") + "/6." : "");
      try { await navigator.clipboard.writeText(phrase); message.textContent = "Вызов скопирован"; }
      catch { message.textContent = phrase; }
    };
    match.append(button,message);
  }
  function render(data) {
    rows.replaceChildren(...data.top.map(row => makeRow(row, false)));
    you.replaceChildren(makeRow(data.me, true));
    status.textContent = page === "rating" && !data.top.length ? "За этот месяц ещё нет завершённых игр." : "";
    const stats = node("div");
    stats.className = "word-overview";
    for (const [label,value] of [["Угадано",data.me.wins+"/"+data.me.played],["Серия",data.streak??"—"],["Рекорд",data.best??"—"]]) {
      const metric = node("div");
      metric.append(node("small",label),node("strong",value));
      stats.append(metric);
    }
    content.replaceChildren(stats);
    if (data.days) {
      const grid = node("div");
      grid.className = "word-days";
      const caption = node("p");
      caption.setAttribute("aria-live","polite");
      for (const title of ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"]) grid.append(node("small",title));
      const days = wordMonth(data.month,data.days);
      if (!days.some(d=>d.day===selected)) selected = days.find(d=>d.day===data.today)?.day || data.days.at(-1)?.day;
      for (const {day,number,first,tries} of days) {
        const cell = node("button",number);
        cell.type = "button";
        if (first) cell.style.gridColumnStart = first;
        cell.className = tries === null ? "lost" : tries ? "won" : "";
        if (day === data.today) cell.setAttribute("aria-current","date");
        cell.disabled = day > data.today;
        const info = day.split("-").reverse().join(".") + " · " +
          (tries === null ? "Не угадано" : tries ? "Угадано с "+tries+"-й попытки" : "Нет результата");
        cell.setAttribute("aria-label",info);
        cell.setAttribute("aria-pressed",String(day===selected));
        if (day===selected) caption.textContent = info;
        cell.onclick = () => {
          grid.querySelector('[aria-pressed=true]')?.setAttribute("aria-pressed","false");
          selected = day;
          cell.setAttribute("aria-pressed","true");
          caption.textContent = info;
        };
        grid.append(cell);
      }
      content.append(grid,caption);
    }
    const list = node("ol");
    list.className = "rating-distribution";
    const max = Math.max(1,...data.me.distribution);
    data.me.distribution.forEach((value,i)=>{
      const item = node("li");
      const track = node("div"), bar = node("i");
      bar.style.width = (value*100/max)+"%";
      track.append(bar);
      item.append(node("span",i+1),track,node("strong",value));
      list.append(item);
    });
    content.append(node("h3","Попытки до победы"),list);
  }
  async function load() {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    status.textContent = "Загружаем рейтинг…";
    try {
      const data = await request(lang, following ? "" : month.value, controller.signal);
      if (!controller.signal.aborted) {
        month.value = data.month;
        render(data);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        rows.replaceChildren();
        you.replaceChildren();
        content.replaceChildren();
        status.textContent = error.message || "Рейтинг недоступен.";
      }
    }
  }
  function setLang(value) {
    if (lang !== value) { opponent = selected = null; }
    lang = value;
    if (page === "match") renderMatch();
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.ratingLang === lang));
    void load();
  }
  for (const tab of tabs) tab.onclick = () => setLang(tab.dataset.ratingLang);
  month.onchange = () => { following = !month.value; selected = null; void load(); };
  showPage("stats");
  return {
    show(value) { root.hidden = false; setLang(value); },
    players(data) { live = data; if (page === "match") renderMatch(); },
    refresh(rollover) { if (rollover) following=true; if (!root.hidden) void load(); },
    hide() { root.hidden = true; current?.abort(); avatars?.clear(); },
  };
}

function wordDuel(a,b) {
  if (!a?.finished || !b?.finished) return "Ждём завершения обеих игр";
  const points = p => p.won ? 7-p.marks.length : 0;
  const delta = points(a)-points(b);
  return delta === 0 ? "Ничья" : delta > 0 ? "Вы победили" : "Победил соперник";
}

function wordMonth(month, results) {
  const [year,m] = month.split("-").map(Number);
  const first = (new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7+1;
  const byDay = new Map(results.map(r=>[r.day,r.tries]));
  return Array.from({length:new Date(Date.UTC(year,m,0)).getUTCDate()},(_,i)=>{
    const day = month+"-"+String(i+1).padStart(2,"0");
    return { day, number:i+1, first:i===0 ? first : null, tries:byDay.get(day) };
  });
}
