function createCasesTrades({ root, request, avatar, onSettled }) {
  const find = (selector) => root.querySelector(selector);
  const results = find("[data-trade-results]");
  const details = find("[data-trade-detail]");
  const search = find("[data-trade-search]");
  const rarity = find("[data-trade-rarity]");
  const dialog = find("dialog");
  const form = dialog.querySelector("form");
  const status = find("[data-trade-status]");
  const formStatus = form.querySelector("[role=status]");
  const tabButtons = [...root.querySelectorAll("[data-trade-tab]")];
  const statuses = { accepted: "Принят", cancelled: "Отменён", rejected: "Отклонён", expired: "Устарел" };
  const avatars = window.createGameAvatars?.(avatar);
  let state, selected, timer, controller;
  let tab = "all";
  let busy = false;

  function node(tag, name, className) {
    const element = document.createElement(tag);
    if (name) element.textContent = name;
    if (className) element.className = className;
    return element;
  }

  function profile(id, name) {
    const line = node("div", "", "trade-profile");
    const face = avatars?.image(id, name) ?? node("span", (name || "?").trim().slice(0, 1).toUpperCase());
    face.classList.add("trade-face");
    line.append(face, node("strong", name));
    return line;
  }

  function animal(pet, label) {
    const card = node("div", "", "trade-pet");
    if (label) card.append(node("span", label, "trade-role"));
    if (!pet) return card;
    const art = node("span", pet.emoji, "trade-pet-art");
    if (pet.key || pet.rarity === "secret") {
      const img = node("img");
      img.alt = "";
      img.addEventListener("load", () => { art.replaceChildren(img); });
      img.src = pet.key ? `static/pets/${encodeURIComponent(pet.key)}.webp` : "static/secret-pet-silhouette.webp";
    }
    card.dataset.rarity = pet.rarity;
    card.append(art, node("strong", pet.name), node("small", `${pet.rarity_name} · ур. ${pet.level}`));
    return card;
  }

  function describe(offer) {
    const mine = offer.sender === state.viewer;
    const incoming = offer.recipient === state.viewer;
    return {
      mine, incoming,
      partner: mine ? offer.recipient : offer.sender,
      name: mine ? offer.recipient_name : offer.sender_name,
      give: incoming ? offer.requested : offer.offered,
      receive: incoming ? offer.offered : offer.requested,
    };
  }

  function renderDetails(offer) {
    details.replaceChildren(node("h3", "Детали обмена"));
    if (!offer) { details.append(node("p", "Выбери предложение.")); return; }
    const { mine, incoming, partner, name, give, receive } = describe(offer);
    details.append(profile(partner, name));
    const cards = node("div", "", "trade-cards");
    cards.append(animal(give, mine || incoming ? "Вы отдаёте" : "Предлагает"),
      animal(receive, mine || incoming ? "Вы получаете" : "Запрашивает"));
    details.append(cards);
    if (offer.status !== "pending") details.append(node("p", statuses[offer.status]));
    else if (!mine && !incoming) details.append(node("p", `Предложение для ${offer.recipient_name}`));
    else {
      const actions = node("div", "", "trade-actions");
      for (const [action, label] of mine ? [["cancel","Отменить"]] : [["accept","Принять обмен"],["reject","Отклонить"]]) {
        const button = node("button", label, action === "accept" ? "trade-accept" : "");
        button.type = "button";
        button.disabled = busy;
        button.onclick = () => mutate({ action, id: offer.id });
        actions.append(button);
      }
      details.append(actions);
    }
  }

  function render() {
    if (!state) return;
    const query = search.value.trim().toLocaleLowerCase("ru");
    const shown = state.offers.filter(offer => {
      const { mine, incoming } = describe(offer);
      const pets = [offer.offered, offer.requested].filter(Boolean);
      const pending = offer.status === "pending";
      return (tab === "mine" ? mine : tab === "history" ? !pending && (mine || incoming)
        : pending && (tab === "incoming" ? incoming : tab === "sent" ? mine : true)) &&
        (!query || pets.some(pet => pet.name.toLocaleLowerCase("ru").includes(query))) &&
        (!rarity.value || pets.some(pet => pet.rarity === rarity.value));
    });
    const current = shown.find(offer => offer.id === selected);
    results.replaceChildren(...shown.map(offer => {
      const { partner, name, give, receive } = describe(offer);
      const button = node("button", "", "trade-row");
      button.type = "button";
      button.setAttribute("aria-pressed", String(current === offer));
      button.append(profile(partner, name), animal(give), node("span", "⇄"), animal(receive));
      button.onclick = () => {
        selected = offer.id;
        render();
        if (matchMedia("(max-width: 760px)").matches) {
          details.focus({ preventScroll: true });
          details.scrollIntoView({ block: "nearest" });
        }
      };
      return button;
    }));
    if (!shown.length) results.append(node("p", "Подходящих предложений нет."));
    renderDetails(current);
  }

  function fill(select, choices, title) {
    select.replaceChildren(new Option(title, ""), ...choices);
  }

  function updateRequested() {
    const owner = form.elements.recipient.value;
    fill(form.elements.requested, state.pets.filter(row => row.owner === owner)
      .map(row => new Option(`${row.pet.name} · ур. ${row.pet.level}`, row.id)), "Выбери питомца");
  }

  find("[data-trade-create]").onclick = () => {
    if (!state || busy || dialog.open) return;
    fill(form.elements.offered, state.pets.filter(row => row.owner === state.viewer)
      .map(row => new Option(`${row.pet.name} · ур. ${row.pet.level}`, row.id)), "Выбери своего питомца");
    const participants = new Map(state.pets.filter(row => row.owner !== state.viewer).map(row => [row.owner, row.name]));
    fill(form.elements.recipient, [...participants].map(([id, name]) => new Option(name, id)), "Выбери участника");
    formStatus.textContent = "";
    updateRequested();
    dialog.showModal();
  };
  form.elements.recipient.onchange = updateRequested;
  form.querySelector("[data-cancel]").onclick = () => dialog.close();
  form.onsubmit = (event) => {
    event.preventDefault();
    mutate({ action: "create", offered: form.elements.offered.value, requested: form.elements.requested.value });
  };
  for (const button of tabButtons) button.onclick = () => {
    tab = button.dataset.tradeTab;
    selected = null;
    tabButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    render();
  };
  search.addEventListener("input", render);
  rarity.addEventListener("change", render);

  async function mutate(body) {
    if (busy) return;
    busy = true;
    clearTimeout(timer);
    const previous = controller;
    previous?.abort();
    controller = new AbortController();
    render();
    form.querySelector("[type=submit]").disabled = true;
    try {
      state = await request(body, controller.signal);
      dialog.close();
      status.textContent = body.action === "create" ? "Предложение создано." : "Предложение обновлено.";
      onSettled();
    } catch (error) {
      (dialog.open ? formStatus : status).textContent = error.message;
    } finally {
      busy = false;
      form.querySelector("[type=submit]").disabled = false;
      if (!root.hidden) {
        render();
        timer = setTimeout(refresh, 8000);
      }
    }
  }

  async function refresh() {
    if (busy || root.hidden) return;
    const current = new AbortController();
    controller = current;
    try {
      const next = await request(undefined, current.signal);
      if (!current.signal.aborted) {
        const changed = !state || JSON.stringify(state.offers) !== JSON.stringify(next.offers);
        state = next;
        if (status.textContent === "Загружаем предложения…" || status.dataset.error) status.textContent = "";
        delete status.dataset.error;
        if (changed) render();
      }
    } catch (error) {
      if (!current.signal.aborted) {
        status.textContent = error.message;
        status.dataset.error = "true";
      }
    } finally {
      if (!current.signal.aborted) timer = setTimeout(refresh, 8000);
    }
  }

  return {
    show() { void refresh(); },
    hide() { clearTimeout(timer); if (!busy) controller?.abort(); dialog.close(); avatars?.clear(); },
  };
}
