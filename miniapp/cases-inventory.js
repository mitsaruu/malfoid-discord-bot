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
  let vouchers=[],pendingIncome=null,capHours=null;
  // Reference header: the real storage count and restrictions form one left-hand row.
  const metadata=document.createElement("div"),incomeDetails=document.createElement("small");
  metadata.className="inventoryMeta46";incomeDetails.className="inventoryLimits46";
  count.before(metadata);metadata.append(count,incomeDetails);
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
    count.textContent = Number.isFinite(capacity) ? `Склад · ${pets.length} / ${capacity}` : "";
    incomeDetails.textContent=(Number.isFinite(capHours)?`До ${capHours} ч · `:"")+"1 запредельный, 3 секретных, до 2 чёрных черепов";
    root.toggleAttribute("data-selling", selling);
    actions.hidden = !pets.length;
    // The server exposes the exact pending payout; do not estimate from hourly income.
    const canCollect=typeof pendingIncome==="bigint"&&pendingIncome>0n;
    collectButton.textContent="Собрать · "+(typeof pendingIncome==="bigint"?money.format(pendingIncome):"—");
    collectButton.disabled = !enabled || selling || !pets.length || !canCollect;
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
      const pet=pets.find(x=>x.id===card.dataset.petId);
      pick.disabled = !enabled || (selling && (liked(card.dataset.petId)||pet?.bound||pet?.locked));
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

  // Ordering remains the authenticated server's sorted inventory. The warehouse does not
  // duplicate the independent Album route or expose a second sorting strip.
  let library;
  const liked=id=>library?.prefs.pets.includes(id) ?? false;
  const numberOf=v=>Number(String(v).replace(/[^0-9]/g,""));
  function showPet(entry){
    const box=library.dialog(entry.pet.name);
    const art=template.content.querySelector(".case-pet-art").cloneNode(true);
    art.classList.add("portrait35");
    showPetArt(art, entry.pet, entry.pet.key === "stellochka" && secretSprite ? "data:image/webp;base64,"+secretSprite : undefined, { hidden: false });
    const select=document.createElement("select");select.className="arc-sort";
    select.add(new Option("Сравнить с питомцем",""));
    for(const p of pets)if(p.id!==entry.id)select.add(new Option(p.pet.name+" · ур. "+p.level,p.id));
    const details=document.createElement("div");
    const next = document.createElement("p");
    const costText=amount=>money.format(amount)+" монет";
    const feedCost=Number(entry.feed_cost??numberOf(entry.upgrade_price));
    next.textContent = entry.upgrade_price ? "Уровень "+(Number(entry.level)+1)+" · "+costText(feedCost) : "Максимальный уровень";
    const actions=document.createElement("div");actions.className="inventoryDetailActions46";
    const upgradeAction=document.createElement("button");upgradeAction.type="button";upgradeAction.className="case-open-button inventoryDetailUpgrade46";upgradeAction.textContent=entry.upgrade_price?"Прокачать · "+costText(feedCost):"Макс. уровень";upgradeAction.disabled=!entry.upgrade_price||!ready||mutating||!canMutate();
    const voucherSelect=document.createElement("select");voucherSelect.className="arc-sort";voucherSelect.add(new Option("Без купона",""));
     const eligible=!['secret','beyond'].includes(entry.pet.rarity)&&entry.upgrade_price;
     if(eligible)for(const value of [...new Set(vouchers)])voucherSelect.add(new Option("Купон −"+money.format(value)+" монет",String(value)));
     voucherSelect.hidden=!eligible||!vouchers.length;
     voucherSelect.onchange=()=>{const cost=Math.max(0,feedCost-Number(voucherSelect.value||0));upgradeAction.textContent="Прокачать · "+costText(cost)};
     upgradeAction.onclick=()=>{box.close?.();void mutate("upgrade",{id:entry.id,level:entry.level,...(voucherSelect.value?{voucher:Number(voucherSelect.value)}:{})})};
    const favorite=document.createElement("button");favorite.type="button";favorite.className="arc-sort";
    const paint=()=>{favorite.textContent=liked(entry.id)?"★ Убрать из избранного":"☆ В избранное";favorite.setAttribute("aria-pressed",String(liked(entry.id)))};
    favorite.onclick=()=>{library.prefs.pets=liked(entry.id)?library.prefs.pets.filter(id=>id!==entry.id):[...library.prefs.pets,entry.id];library.save();paint();syncControls();void library.player?.sync({kind:"pets",item:String(entry.id),on:liked(entry.id)})};paint();
    actions.append(upgradeAction,favorite);if(entry.bound){const note=document.createElement("p");note.textContent="Привязанная копия · продажа и обмен недоступны";box.append(note);if(!entry.active&&!liked(entry.id)){const release=document.createElement("button");release.type="button";release.textContent="Освободить без выплаты";release.onclick=()=>{if(confirm("Освободить привязанную копию без выплаты?")){box.close?.();void mutate("release",{release:entry.id})}};actions.append(release)}}box.append(art,select,details,next,voucherSelect,actions);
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
    const cards = pets.map((entry) => {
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
      card.querySelector(".inventory-income").textContent = entry.active ? entry.income : (entry.income_rate||entry.income);
      card.querySelector(".inventory-income").title = entry.active ? "Доход активного питомца" : "Потенциальный доход после активации";
      card.querySelector(".inventory-level").textContent = entry.level;
      card.querySelector(".inventory-pick").setAttribute("aria-label","Открыть питомца "+entry.pet.name+", уровень "+entry.level);
      card.querySelector(".inventory-sale-price > span:last-child").textContent = money.format(BigInt(entry.sale_price));
      showPetArt(card, entry.pet, entry.pet.key === "stellochka" && secretSprite
        ? `data:image/webp;base64,${secretSprite}` : undefined, { hidden: false });

      const upgrade = card.querySelector(".inventory-upgrade");
      upgrade.dataset.max = String(!entry.upgrade_price);
      upgrade.textContent = entry.upgrade_price ? `Прокачать · ${entry.upgrade_price}` : "Макс. уровень";
      upgrade.addEventListener("click", () => vouchers.length&&library&&!['secret','beyond'].includes(entry.pet.rarity)?showPet(entry):mutate("upgrade", { id: entry.id, level: entry.level }));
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
      card.addEventListener("click", (event) => {
        if(!selling){if(ready&&!mutating&&library&&!dragged&&!event.target.closest(".pet-more,.inventory-upgrade"))showPet(entry);return;}
        if (!ready || mutating || !canMutate()) return;
        if(liked(entry.id)||entry.bound||entry.locked){status.textContent="Питомец защищён от продажи.";return}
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
      hourly.textContent = `${money.format(BigInt(state.hourly_income))} / ч`;
      capacity = state.capacity;
      activeLimit = state.active_limit;
      secretSprite = state.secret_sprite;
      vouchers=Array.isArray(state.vouchers)?state.vouchers.filter(x=>[2000,10000].includes(x)):[];
      pendingIncome=(typeof state.pending_payout==="string"&&/^\d+$/.test(state.pending_payout))?BigInt(state.pending_payout):null;
      capHours=Number.isSafeInteger(state.cap_hours)&&state.cap_hours>0?state.cap_hours:null;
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
      collect: "Собираем доход…", sell: "Продаём питомцев…", upgrade: "Прокачиваем питомца…", move: "Обновляем состав…", release:"Освобождаем копию…",
    }[action];
    syncControls();
    let notice;
    try {
      const result = await request(action==="release"?"sell":action, fields);
      if (typeof result.balance === "string") updateAccount(result);
      if (action === "sell") {
        const sold = new Set(fields.ids);
        pets = pets.filter((entry) => !sold.has(entry.id));
        selling = false;
        selected.clear();
        renderPets();
        notice = `Продано ${fields.ids.length}. Начислено ${result.payout}.`;
        if (view === currentView) void window.GameAudio?.inventorySold(currentView.signal);
      } else if(action==="release"){if(!result.released)throw new Error("Копия не освобождена");notice="Копия освобождена без выплаты.";} else if (action === "collect") {
        pendingIncome=0n;notice = `Собрано ${result.payout}.`;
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
      hourly.textContent = "—";pendingIncome=null;capHours=null;capacity=undefined;
      collectButton.textContent="Собрать · —";
      secretSprite = null;
    },
    reload() { if (view && !mutating) load(); },
    isMutating: () => mutating,
  };
}

function petIdentity46(pet){return pet.key||({secret1:"stellochka",secret2:"onyx",beyond:"huang"})[pet.mask]||pet.name;}
function petDetails46(pet,showArt,{concealed=false,owned=null,source,probability}={}){
  const library=document.getElementById("game-lobby")?.library;if(!library?.dialog)return;
  const name=concealed?"Скрытый питомец":pet.name,box=library.dialog(name);box.classList.add("petDetail46");
  const art=document.createElement("div");art.className="petDetailArt46";art.innerHTML='<span data-pet-emoji></span><img alt="" data-pet-image hidden>';showArt(art,pet,concealed?undefined:source,{hidden:concealed,size:150});
  const label=document.createElement("b");label.textContent=pet.rarity_name||({common:"Обычный",rare:"Редкий",epic:"Эпический",legendary:"Легендарный",mythic:"Мифический",secret:"Секретный",beyond:"Запредельный"})[pet.rarity]||"Питомец";
  const detail=document.createElement("p");detail.textContent=concealed?"Скрыто до первой находки.":(owned===null?"В составе кейса":owned?"Открыт в альбоме":"В альбоме пока не найден");box.append(art,label,detail);
  if(!concealed&&Number.isFinite(pet.income_per_hour??pet.income)){const v=document.createElement("p");v.textContent="Доход в час · "+(pet.income_per_hour??pet.income).toLocaleString("ru-RU")+" монет";box.append(v)}
  if(Number.isFinite(probability)){const v=document.createElement("p");v.textContent="Шанс ближайшего открытия · "+probability.toLocaleString("ru-RU",{maximumFractionDigits:5})+"%";box.append(v)}
}
function petAlbum35(entries, catalogue, showArt, sprite, discoveries = []) {
  const identity=petIdentity46,newKeys=["green","shorts","onyx","huang"],rarities=["common","rare","epic","legendary","mythic","secret","beyond"];
  const owned=new Map(entries.map(entry=>[identity(entry.pet),entry.pet]));
  for(const pet of discoveries)owned.set(identity(pet),pet);
  const species=new Map([...catalogue.values()].map(pet=>[identity(pet),pet]));
  for(const [key,pet] of owned)species.set(key,pet);
  const newCount=newKeys.filter(k=>owned.has(k)).length;
  return {count:owned.size+" / "+species.size,ratio:owned.size/Math.max(1,species.size),newCount,
    render(box,profile=false){
      const grid=document.createElement("div");grid.className="album35";
      const order=[...species].sort(([ka,a],[kb,b])=>{const ia=newKeys.indexOf(ka),ib=newKeys.indexOf(kb);return (ia<0?10+rarities.indexOf(a.rarity):ia)-(ib<0?10+rarities.indexOf(b.rarity):ib)});
      for(const [key,pet] of order){
        const present=owned.has(key);if(profile&&!present)continue;
        const tile=document.createElement("button");tile.type="button";const special=["secret","beyond"].includes(pet.rarity)||["stellochka","onyx","huang"].includes(key),hidden=special&&!present;tile.className=(present?"owned35":"missing35")+(hidden?" sealed35":"")+(newKeys.includes(key)?" newSpecies35":"");tile.setAttribute?.("data-rarity",pet.rarity);
        tile.innerHTML='<div><span data-pet-emoji></span><img alt="" data-pet-image hidden></div>';
        const source=present&&key==="stellochka"&&sprite?"data:image/webp;base64,"+sprite:undefined;showArt(tile,pet,source,{hidden,size:98});
        const display=hidden?"?":String(pet.name||"Питомец");const name=document.createElement("b");name.className="albumPetName46";name.textContent=hidden?display:display.charAt(0).toLocaleUpperCase("ru-RU")+display.slice(1);
        const rarity=document.createElement("small");rarity.className="albumRarity46"+(special?" albumRareBand46":"");rarity.textContent=pet.rarity_name||({common:"Обычный",rare:"Редкий",epic:"Эпический",legendary:"Легендарный",mythic:"Мифический",secret:"Секретный",beyond:"Запредельный"})[pet.rarity]||"";tile.prepend(rarity);
        const status=document.createElement("small");status.className="albumOwned46";status.textContent=present?"✓ В альбоме":hidden?"":"Не найден";tile.append(name,status);tile.setAttribute("aria-label",hidden?rarity.textContent+" питомец · Не найден":name.textContent+" · "+status.textContent);tile.onclick=()=>petDetails46(pet,showArt,{concealed:hidden,owned:present,source});grid.append(tile);
      }
      const caption=document.createElement("p");caption.textContent=profile?"Открытые виды":"Записи остаются после продажи. Все четыре новинки открывают баннер «Запретный архив».";box.append(caption,grid);
    }};
}
