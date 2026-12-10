function createWordRating(root, request, avatar) {
  const month = root.querySelector("input");
  const rows = root.querySelector("tbody");
  const you = root.querySelector("tfoot");
  const status = root.querySelector("[role=status]");
  const content = root.querySelector("details > div");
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
  function render(data) {
    rows.replaceChildren(...data.top.map(row => makeRow(row, false)));
    you.replaceChildren(makeRow(data.me, true));
    status.textContent = data.top.length ? "" : "За этот месяц ещё нет завершённых игр.";
    content.replaceChildren(node("p", `Сыграно: ${data.me.played} · Угадано: ${data.me.wins}`));
    if (data.me.played) {
      const list = node("ol");
      list.className = "rating-distribution";
      data.me.distribution.forEach((value, i) => {
        const row = node("li", `${i + 1} — ${value}`);
        const bar = node("meter");
        bar.max = Math.max(1, ...data.me.distribution);
        bar.value = value;
        bar.setAttribute("aria-label", `Угадано с ${i + 1}-й попытки`);
        row.append(bar);
        list.append(row);
      });
      content.append(list);
    }
  }
  async function load() {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    status.textContent = "Загружаем рейтинг…";
    try {
      const data = await request(lang, month.value, controller.signal);
      if (!controller.signal.aborted) {
        if (!month.value) month.value = data.month;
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
    lang = value;
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.ratingLang === lang));
    void load();
  }
  for (const tab of tabs) tab.onclick = () => setLang(tab.dataset.ratingLang);
  month.onchange = load;
  return {
    show(value) { root.hidden = false; setLang(lang ?? value); },
    refresh() { if (!root.hidden) void load(); },
    hide() { root.hidden = true; current?.abort(); avatars?.clear(); },
  };
}
