"use strict";

function createCasesInventory({ root, request, showPetArt, balanceVersion, updateAccount, canMutate, onSettled }) {
  const groups = [...root.querySelectorAll(".inventory-group")].map((element) => ({
    element, active: element.dataset.active === "true", grid: element.querySelector("ul"),
    count: element.querySelector(".inventory-group-count"),
  }));
  const count = root.querySelector("#inventory-count");
  const hourly = root.querySelector("#inventory-hourly");
  const template = root.querySelector("#inventory-pet-template");
  const status = root.querySelector("#inventory-status");
  const retry = root.querySelector("#inventory-retry");
  const actions = root.querySelector("#inventory-actions");
  const selection = root.querySelector("#inventory-selection");
  const collectButton = root.querySelector("#inventory-collect");
  const sellButton = root.querySelector("#inventory-sell");
  const cancelButton = root.querySelector("#inventory-cancel");
  const money = new Intl.NumberFormat("ru-RU");
  const selected = new Set();
  let view = null;
  let pets = [];
  let secretSprite = null;
  let discoveries = [];
  let selling = false;
  let ready = false;
  let mutating = false;
  let readVersion = 0;
  let moving = null;
  let capacity;
  let activeLimit;
  let nativeDrag = false;
  let scrollFrame = null;
  let lastScrollFrame;
  let scrollSpeed = 0;

  function stopDragScroll() {
    if (scrollFrame !== null) cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
    lastScrollFrame = undefined;
    scrollSpeed = 0;
  }

  function scrollDuringDrag(time) {
    if (!view || !moving) {
      stopDragScroll();
      return;
    }
    const elapsed = lastScrollFrame === undefined ? 16 : Math.min(time - lastScrollFrame, 32);
    lastScrollFrame = time;
    const delta = Math.sign(scrollSpeed) * Math.ceil(Math.abs(scrollSpeed) * elapsed / 1000);
    const before = window.scrollY;
    window.scrollBy(0, delta);
    if (window.scrollY === before) stopDragScroll();
    else scrollFrame = requestAnimationFrame(scrollDuringDrag);
  }

  function followDragPointer(y) {
    const height = window.innerHeight;
    const edge = Math.min(88, height * .16);
    const top = Math.max(0, (edge - y) / edge);
    const bottom = Math.max(0, (y - (height - edge)) / edge);
    scrollSpeed = y >= 0 && y <= height ? (bottom - top) * 840 : 0;
    if (!scrollSpeed) stopDragScroll();
    else if (scrollFrame === null) scrollFrame = requestAnimationFrame(scrollDuringDrag);
  }

  document.addEventListener("dragover", (event) => {
    if (nativeDrag) followDragPointer(event.clientY);
  });

  function syncControls() {
    const enabled = ready && !mutating && canMutate();
    const source = pets.find((entry) => entry.id === moving);
    const activeCount = pets.filter((entry) => entry.active).length;
    count.textContent = capacity ? `${pets.length} / ${capacity}` : "";
    root.toggleAttribute("data-selling", selling);
    actions.hidden = !pets.length;
    collectButton.disabled = !enabled || selling || !pets.length;
    cancelButton.hidden = !selling;
    cancelButton.disabled = mutating;
    selection.hidden = !selling;
    sellButton.disabled = !enabled || (selling && !selected.size);
    sellButton.textContent = selling && selected.size ? `Продать (${selected.size})` : "Продать";
    if (selling) {
      const total = pets.reduce((sum, entry) => selected.has(entry.id) ? sum + BigInt(entry.sale_price) : sum, 0n);
      selection.textContent = selected.size ? `Выбрано ${selected.size} · ${money.format(total)} монет` : "Выбери питомцев для продажи";
    }

    for (const group of groups) {
      const target = Boolean(source && source.active !== group.active);
      group.count.textContent = group.active && activeLimit ? `${activeCount} / ${activeLimit}` : String(pets.length - activeCount);
      group.element.toggleAttribute("data-drop-target", target && enabled);
    }

    for (const card of root.querySelectorAll(".inventory-pet")) {
      const picked = selling && selected.has(card.dataset.petId);
      const pick = card.querySelector(".inventory-pick");
      const upgrade = card.querySelector(".inventory-upgrade");
      pick.disabled = !selling || !enabled || liked(card.dataset.petId);
      card.querySelector(".pet-more").hidden=selling;
      if (selling) pick.setAttribute("aria-pressed", String(picked));
      else pick.removeAttribute("aria-pressed");
      card.toggleAttribute("data-selected", picked);
      card.querySelector(".inventory-sale-coin").hidden = !picked;
      upgrade.hidden = selling;
      upgrade.disabled = !enabled || upgrade.dataset.max === "true";
      card.querySelector(".inventory-sale-price").hidden = !selling;
      card.draggable = enabled && !selling;
      card.toggleAttribute("data-moving", moving === card.dataset.petId);
    }
  }

  function moveTo(active, replace) {
    const source = pets.find((entry) => entry.id === moving);
    if (!source || source.active === active || selling) return;
    stopDragScroll();
    moving = null;
    mutate("move", { id: source.id, active, ...(replace ? { replace } : {}) });
  }

  for (const group of groups) {
    group.element.addEventListener("dragover", (event) => {
      if (!group.element.hasAttribute("data-drop-target")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    });
    group.element.addEventListener("drop", (event) => {
      if (!group.element.hasAttribute("data-drop-target")) return;
      event.preventDefault();
      moveTo(group.active, event.target.closest(".inventory-pet")?.dataset.petId);
    });
  }

  const sort=document.createElement("select");
  sort.className="arc-sort";
  sort.setAttribute("aria-label","Порядок питомцев");
  for(const [key,name] of [["base","По умолчанию"],["income","По доходу"],["sale_price","По стоимости"],["rarity","По редкости"],["stars","Сначала избранные"]])
    sort.add(new Option(name,key));
  const album=document.createElement("button");
  album.type="button";album.className="arc-sort";
  const shelf=document.createElement("div");shelf.className="pet-tools";
  shelf.append(album,sort);groups[0].element.before(shelf);
  sort.onchange=renderPets;
  // The lobby is initialized after the inventory controller, before its first render.
  let library;
  const liked=id=>library?.prefs.pets.includes(id) ?? false;
  const numberOf=v=>Number(String(v).replace(/[^0-9]/g,""));
  const rarity=["common","rare","epic","legendary","mythic","secret","beyond"];
  function metric(entry){
    return sort.value==="stars"?Number(liked(entry.id)):sort.value==="rarity"?rarity.indexOf(entry.pet.rarity):numberOf(entry[sort.value]);
  }
  function showPet(entry){
    const box=library.dialog(entry.pet.name);
    const art=template.content.querySelector(".case-pet-art").cloneNode(true);
    art.classList.add("portrait35");
    showPetArt(art, entry.pet, entry.pet.rarity === "secret" && entry.pet.key !== "onyx" && secretSprite ? "data:image/webp;base64,"+secretSprite : undefined);
    const select=document.createElement("select");select.className="arc-sort";
    select.add(new Option("Сравнить с питомцем",""));
    for(const p of pets)if(p.id!==entry.id)select.add(new Option(p.pet.name+" · ур. "+p.level,p.id));
    const details=document.createElement("div");
    const next = document.createElement("p");
    next.textContent = entry.upgrade_price ? "Уровень "+(Number(entry.level)+1)+" · "+entry.upgrade_price : "Максимальный уровень";
    box.append(art,select,details,next);
    select.onchange=()=>{
      const other=pets.find(p=>p.id===select.value);
      details.replaceChildren();
      for(const [title,read] of [["Редкость",p=>p.pet.rarity_name],["Уровень",p=>p.level],["Доход",p=>p.income],["Продажа",p=>money.format(BigInt(p.sale_price))]]){
        const line=document.createElement("div");line.className="arc-line";
        for(const text of [title,read(entry),other?read(other):""]){
          const col=document.createElement("span");col.textContent=text;line.append(col);
        }
        if (other && title !== "Редкость") {
          const delta = numberOf(read(other)) - numberOf(read(entry));
          const diff = document.createElement("b");
          diff.textContent = (delta > 0 ? "+" : "") + delta.toLocaleString("ru-RU");
          diff.style.color = delta < 0 ? "#ffaaa4" : "#a9dec0";
          line.lastElementChild.append(" (",diff,")");
        }
        details.append(line);
      }
    };
    select.onchange();
  }
  document.addEventListener("malfoid:stars",()=>{
    if(!library || !root.isConnected)return;
    for(const star of root.querySelectorAll(".pet-more button[aria-pressed]"))star.refreshStar?.();
    syncControls();
  });
  function renderPets() {
    library=document.getElementById("game-lobby")?.library;
    album.hidden=!library;
    const albumView = petAlbum35(pets, library?.species || new Map(), showPetArt, secretSprite, discoveries);
    album.textContent = "Альбом · "+albumView.count;
    album.onclick = () => albumView.render(library.dialog(album.textContent));
    const cards = [...pets].sort((a,b)=>metric(b)-metric(a)).map((entry) => {
      const card = template.content.firstElementChild.cloneNode(true);
      card.dataset.petId = entry.id;
      const buttons=document.createElement("div");buttons.className="pet-more";
      const star=document.createElement("button"),info=document.createElement("button");
      info.type=star.type="button";info.textContent="Подробнее";
      info.onclick=()=>showPet(entry);
      function paintStar(){
        star.textContent=liked(entry.id)?"★":"☆";
        star.setAttribute("aria-pressed",String(liked(entry.id)));
        star.title=liked(entry.id)?"Снять защиту от продажи":"В избранное и защитить от продажи";
        star.setAttribute("aria-label",star.title);
      }
      star.refreshStar=paintStar;
      star.onclick=()=>{
        library.prefs.pets=liked(entry.id)?library.prefs.pets.filter(id=>id!==entry.id):[...library.prefs.pets,entry.id];
        library.save();paintStar();syncControls();
        void library.player?.sync({kind:"pets",item:String(entry.id),on:liked(entry.id)});
      };
      if(library){paintStar();buttons.append(info,star);card.append(buttons);}
      card.dataset.rarity = entry.pet.rarity;
      card.dataset.active = String(entry.active);
      card.querySelector(".case-pet-name").textContent = entry.pet.name;
      card.querySelector(".case-pet-rarity").textContent = entry.pet.rarity_name;
      card.querySelector(".inventory-income").textContent = entry.income;
      card.querySelector(".inventory-level").textContent = entry.level;
      card.querySelector(".inventory-sale-price > span:last-child").textContent = money.format(BigInt(entry.sale_price));
      showPetArt(card, entry.pet, entry.pet.rarity === "secret" && entry.pet.key !== "onyx" && secretSprite
        ? `data:image/webp;base64,${secretSprite}` : undefined);

      const upgrade = card.querySelector(".inventory-upgrade");
      upgrade.dataset.max = String(!entry.upgrade_price);
      upgrade.textContent = entry.upgrade_price ? `Прокачать · ${entry.upgrade_price}` : "Макс. уровень";
      upgrade.addEventListener("click", () => mutate("upgrade", { id: entry.id, level: entry.level }));
      const dragArea = card.querySelector(".inventory-drag-area");
      let gesture;
      let dragged = false;
      dragArea.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "touch" || !event.isPrimary || !card.draggable) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
        dragged = false;
        dragArea.setPointerCapture(event.pointerId);
      });
      dragArea.addEventListener("pointermove", (event) => {
        if (gesture?.id !== event.pointerId) return;
        if (!dragged) {
          if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 10) return;
          dragged = true;
          moving = entry.id;
          syncControls();
        }
        followDragPointer(event.clientY);
      });
      function endTouch(event) {
        if (gesture?.id !== event.pointerId) return;
        gesture = undefined;
        if (!dragged) return;
        stopDragScroll();
        const drop = event.type === "pointerup" && document.elementFromPoint(event.clientX, event.clientY);
        const group = drop && groups.find(({ element }) => element === drop.closest(".inventory-group"));
        if (group) moveTo(group.active, drop.closest(".inventory-pet")?.dataset.petId);
        moving = null;
        syncControls();
      }
      dragArea.addEventListener("pointerup", endTouch);
      dragArea.addEventListener("pointercancel", endTouch);
      dragArea.addEventListener("lostpointercapture", endTouch);
      card.addEventListener("dragstart", (event) => {
        if (!card.draggable || event.target !== card) return;
        moving = entry.id;
        nativeDrag = true;
        event.dataTransfer.setData("text/plain", entry.id);
        event.dataTransfer.effectAllowed = "move";
        syncControls();
      });
      card.addEventListener("drag", (event) => {
        if (nativeDrag && (event.clientX || event.clientY)) followDragPointer(event.clientY);
      });
      card.addEventListener("dragend", () => {
        nativeDrag = false;
        stopDragScroll();
        moving = null;
        syncControls();
      });
      card.addEventListener("click", () => {
        if (!selling || !ready || mutating || !canMutate()) return;
        if(liked(entry.id)){status.textContent="Питомец в избранном и защищён от продажи.";return}
        if (selected.has(entry.id)) selected.delete(entry.id);
        else selected.add(entry.id);
        syncControls();
      });
      return card;
    });
    for (const group of groups) group.grid.replaceChildren(...cards.filter((card) => card.dataset.active === String(group.active)));
    syncControls();
  }

  async function load(notice = "") {
    if (!view) return;
    stopDragScroll();
    const signal = view.signal;
    const version = balanceVersion();
    const read = ++readVersion;
    ready = false;
    retry.hidden = true;
    status.textContent = notice || "Загружаем склад…";
    syncControls();
    try {
      const state = await request(null, undefined, signal);
      if (signal.aborted || read !== readVersion) return;
      if (!Array.isArray(state.pets) || typeof state.balance !== "string" || typeof state.hourly_income !== "string") {
        throw new Error("Склад не загрузился полностью. Попробуй обновить.");
      }
      pets = state.pets;
      hourly.textContent = `${money.format(BigInt(state.hourly_income))} монет/ч`;
      capacity = state.capacity;
      activeLimit = state.active_limit;
      secretSprite = state.secret_sprite;
      discoveries = state.album || [];
      const ids = new Set(pets.map((entry) => entry.id));
      for (const id of selected) if (!ids.has(id)) selected.delete(id);
      if (!ids.has(moving)) moving = null;
      if (!pets.length) selling = false;
      ready = true;
      updateAccount(state, version);
      renderPets();
      status.textContent = notice || (pets.length ? "" : "На складе пока нет питомцев.");
    } catch (error) {
      if (signal.aborted || read !== readVersion) return;
      status.textContent = notice ? `${notice} Склад не обновился.` : error.message;
      retry.hidden = false;
    }
  }

  async function mutate(action, fields) {
    if (!view || !ready || mutating || !canMutate()) return;
    const currentView = view;
    mutating = true;
    status.textContent = {
      collect: "Собираем доход…", sell: "Продаём питомцев…", upgrade: "Прокачиваем питомца…", move: "Обновляем состав…",
    }[action];
    syncControls();
    let notice;
    try {
      const result = await request(action, fields);
      if (typeof result.balance === "string") updateAccount(result);
      if (action === "sell") {
        const sold = new Set(fields.ids);
        pets = pets.filter((entry) => !sold.has(entry.id));
        selling = false;
        selected.clear();
        renderPets();
        notice = `Продано ${fields.ids.length}. Начислено ${result.payout}.`;
        if (view === currentView) void window.GameAudio?.inventorySold(currentView.signal);
      } else if (action === "collect") {
        notice = `Собрано ${result.payout}.`;
      } else if (action === "move") {
        notice = "Состав обновлён.";
      } else {
        notice = `Питомец «${result.name}» достиг уровня ${result.level}.`;
      }
    } catch (error) {
      notice = error.status ? error.message : "Ответ не получен. Проверь изменения на складе.";
    } finally {
      mutating = false;
      onSettled();
      if (view) await load(notice);
    }
  }

  collectButton.addEventListener("click", () => mutate("collect", {}));

  sellButton.addEventListener("click", () => {
    if (!ready || mutating || !canMutate()) return;
    if (selling) {
      if (selected.size) mutate("sell", { ids: [...selected] });
      return;
    }
    selling = true;
    moving = null;
    status.textContent = "";
    syncControls();
    root.querySelector(".inventory-pick")?.focus();
  });

  cancelButton.addEventListener("click", () => {
    selling = false;
    selected.clear();
    syncControls();
    sellButton.focus();
  });

  retry.addEventListener("click", () => load());
  return {
    show() {
      if (view) return;
      view = new AbortController();
      load();
    },
    hide() {
      if (!view) return;
      nativeDrag = false;
      stopDragScroll();
      view.abort();
      view = null;
      ready = false;
      selling = false;
      moving = null;
      selected.clear();
      for (const group of groups) group.grid.replaceChildren();
      pets = [];
      hourly.textContent = "—";
      secretSprite = null;
    },
    reload() { if (view && !mutating) load(); },
    isMutating: () => mutating,
  };
}

function petAlbum35(entries, catalogue, showArt, sprite, discoveries = []) {
  const identity = pet => pet.rarity === "secret" && pet.key !== "onyx" ? "secret" : pet.key || pet.name;
  const owned = new Map(entries.map(entry => [identity(entry.pet), entry.pet]));
  for (const pet of discoveries) owned.set(identity(pet), pet);
  const species = new Map([...catalogue.values()].map(pet => [identity(pet), pet]));
  for (const [key, pet] of owned) species.set(key, pet);
  return {
    count: owned.size+" / "+species.size,
    ratio: owned.size / Math.max(1, species.size),
    render(box, profile = false) {
      const grid = document.createElement("div");
      grid.className = "album35";
      for (const [key, pet] of species) {
        const present = owned.has(key);
        if (profile && !present) continue;
        const tile = document.createElement("div");
        tile.className = present ? "owned35" : "missing35";
        tile.innerHTML = '<div><span data-pet-emoji></span><img alt="" data-pet-image hidden></div>';
        const source = !present && key === "onyx" ? "static/shadow21.png"
          : !present && key === "huang" ? "static/shadow22.png"
          : key !== "secret" ? undefined : present && sprite ? "data:image/webp;base64,"+sprite : "static/secret-pet-silhouette.webp";
        showArt(tile, pet, source);
        tile.append(present ? pet.name : pet.rarity_name || "Секретный");
        grid.append(tile);
      }
      const caption = document.createElement("p");
      caption.textContent = profile ? "Открытые виды" : "Силуэты показывают, каких питомцев вы ещё не получали.";
      box.append(caption, grid);
    }
  };
}
