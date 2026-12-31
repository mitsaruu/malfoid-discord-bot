function createCasesTrades({ root, request, giftRequest, inventoryRequest, avatar, onSettled }) {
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
  let state, selected, timer, controller,giftData=null,inventoryData=null,nextExtras=0;
  const rarityKeys={"Обычный":"common","Редкий":"rare","Эпический":"epic","Легендарный":"legendary","Мифический":"mythic","Секретный":"secret","Запредельный":"beyond"};
  function allOffers46(){return [...state.offers,...(giftData?.lots||[]).filter(l=>l.gift).map(l=>({id:"gift:"+l.id,gift:true,lot:l.id,mine:!!l.mine,status:({open:"pending",sold:"accepted",cancelled:"cancelled",declined:"rejected",closed:"expired",void:"expired"})[l.status]||(l.sold?"accepted":"pending"),sender_name:l.seller,recipient_name:l.buyer,sender:l.sellerId?String(l.sellerId):null,recipient:l.targetId?String(l.targetId):null,offered:{key:l.key||null,mask:l.mask,name:l.name,emoji:"",rarity:rarityKeys[l.rarity]||"common",rarity_name:l.rarity,level:l.level},requested:null}))]}
  async function refreshExtras46(signal,force=false){
    if(!force&&Date.now()<nextExtras)return false;nextExtras=Date.now()+30000;
    const [gift,inventory]=await Promise.allSettled([giftRequest?.("view",{},signal),inventoryRequest?.(null,undefined,signal)]);
    if(signal.aborted)return false;
    if(gift.status==="fulfilled"&&Array.isArray(gift.value?.lots))giftData=gift.value;
    if(inventory.status==="fulfilled"&&Array.isArray(inventory.value?.pets))inventoryData=inventory.value;
    return true;
  }
  let tab = "incoming";
  const sidebar = node("aside","","tradeAside46");
  const warehouse = node("section","","tradeDesk46 tradeWarehouse46");
  const members = node("section","","tradeDesk46");
  details.after(sidebar);
  sidebar.append(details,warehouse,members);
  const create = find("[data-trade-create]");
  const shortcuts=node("div","","tradeNav46");
  const tabs=find(".trade-tabs");
  tabs.before(shortcuts);shortcuts.append(tabs,create);
  find("#cases-trades-title").textContent="Трейды";
  create.textContent="Создать";
  create.prepend(tradeIcon46("plus"));
  // Only the reference's incoming, outgoing and archive tabs are visible.
  // Retain legacy programmatic controls without an additional foldout.
  const filters=find(".trade-filters");filters.hidden=true;
  for(const key of ["all","mine"]){const b=tabButtons.find(b=>b.dataset.tradeTab===key);if(b)b.hidden=true}
  const gifts=find("#gifts44");if(gifts)gifts.hidden=true;
  const archive=tabButtons.find(b=>b.dataset.tradeTab==="history");if(archive)archive.textContent="Архив";
  for(const item of tabButtons)item.setAttribute("aria-pressed",String(tab===item.dataset.tradeTab));

  function renderAside(){
    const mine=state.pets.filter(p=>p.owner===state.viewer);
    const contacts=participants46();
    const header=node("div","","trade-heading");
    const open=node("button","Открыть");
    open.type="button";open.onclick=()=>document.getElementById("cases-warehouse-tab").click();
    open.append(tradeIcon46("chevron",14));
    header.append(node("h3","Твой склад"),open);
    const icons=node("div","","miniPets46");
    for(const entry of mine.slice(0,5))icons.append(animal(entry.pet));
    warehouse.replaceChildren(header,icons);
    function deskStat46(label,value){
      const row=node("div","","tradeDeskStat46");row.append(node("small",label),node("strong",value));return row;
    }
    if(inventoryData&&Number.isFinite(inventoryData.capacity)){
      const cap=inventoryData.capacity,used=inventoryData.pets.length,progress=node("progress");progress.max=Math.max(1,cap);progress.value=used;
      progress.setAttribute("aria-label","Занято мест "+used+" / "+cap);
      warehouse.append(deskStat46("Занято мест",used+" / "+cap),progress);
    }
    if(Number.isFinite(giftData?.giftsToday))warehouse.append(deskStat46("Подарков сегодня",giftData.giftsToday+" / 3"));
    members.replaceChildren(node("h3","Участники"));
    for(const [id,name] of contacts){
      const b=node("div","","tradeMember46");
      const plus=node("button","","tradeMemberAction46");plus.type="button";plus.setAttribute("aria-label","Предложить обмен: "+name);plus.append(tradeIcon46("plus",16,"tradeMemberPlus46"));b.append(profile(id,name),plus);
      plus.onclick=()=>openOffer46(id);
      members.append(b);
    }
    if(!contacts.size)members.append(node("p","Пока нет доступных участников."));
    for(const b of tabButtons){
      const key=b.dataset.tradeTab;
      if(key!=="incoming"&&key!=="sent")continue;
      const n=allOffers46().filter(o=>o.status==="pending"&&(key==="incoming"?describe(o).incoming:describe(o).mine)).length;
      b.textContent=(key==="incoming"?"Входящие":"Исходящие")+" · "+n;
      if(key==="incoming"&&typeof CustomEvent==="function")document.dispatchEvent(new CustomEvent("malfoid:trade-attention",{detail:n}));
    }
  }
  let busy = false;

  function node(tag, name, className) {
    const element = document.createElement(tag);
    if (name) element.textContent = name;
    if (className) element.className = className;
    return element;
  }

  function tradeIcon46(name,size=16,klass=""){
    const paths={gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M12 8H7.5A2.5 2.5 0 1 1 10 5.5L12 8Zm0 0h4.5A2.5 2.5 0 1 0 14 5.5L12 8Z"/>',swap:'<path d="m16 3 4 4-4 4M20 7H4m4 14-4-4 4-4M4 17h16"/>',plus:'<path d="M12 5v14M5 12h14"/>',chevron:'<path d="m9 18 6-6-6-6"/>',alert:'<circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/>'};
    const el=document.createElementNS("http://www.w3.org/2000/svg","svg");
    for(const [key,value] of Object.entries({viewBox:"0 0 24 24",width:size,height:size,fill:"none",stroke:"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",class:klass}))el.setAttribute(key,value);
    el.innerHTML=paths[name]||paths.swap;return el;
  }

  function knownMembers46(){
    const map=new Map();
    for(const m of giftData?.people||[]){if(Array.isArray(m)&&m[0]!=null)map.set(String(m[0]),{id:m[0],name:m[1],premium:m[2]===true||m[2]===1})}
    for(const raw of state?.members||[]){const m=Array.isArray(raw)?{id:raw[0],name:raw[1]}:raw;if(m?.id!=null)map.set(String(m.id),{...map.get(String(m.id)),...m})}
    return [...map.values()];
  }
  function participants46(){
    const people=new Map();
    for(const m of knownMembers46())if(String(m.id)!==String(state.viewer))people.set(String(m.id),m.name||"Участник");
    for(const p of state.pets||[])if(String(p.owner)!==String(state.viewer)&&!people.has(String(p.owner)))people.set(String(p.owner),p.name);
    for(const [id,name] of giftData?.people||[])if(String(id)!==String(state.viewer)&&!people.has(String(id)))people.set(String(id),name);
    return people;
  }
  function profile(id, name, interactive=true) {
    const canOpen=interactive&&id!=null&&String(id)!==String(state?.viewer);
    const line = node(canOpen?"button":"div", "", "trade-profile"+(canOpen?" tradeProfileOpen46":""));
    if(canOpen){
      line.type="button";
      line.setAttribute("aria-label","Открыть профиль: "+(name||id));
      line.onclick=()=>document.getElementById("game-lobby")?.library?.openPublicProfile?.(String(id),()=>openOffer46(id));
    }
    const face = (id?avatars?.image(id, name):null) ?? node("span", (name || "?").trim().slice(0, 1).toUpperCase());
    face.classList.add("trade-face");
    const avatarPalette=["#93e4da","#ceaffc","#ffc896","#fcadc8","#9ccaff","#99d5c7"];
    const avatarIndex=[...participants46().keys()].indexOf(String(id));
    face.style.setProperty("--trade-face-accent",avatarPalette[(avatarIndex<0?avatarPalette.length-1:avatarIndex)%avatarPalette.length]);
    const person=knownMembers46().find(m=>id!=null&&String(m.id)===String(id));
    const meta=node("div","","tradeProfileMeta46"), head=node("div","","tradeProfileName46");
    const nameEl=node("strong",person?.name||name||"Участник","tradeName46");
    const hue=typeof person?.display_color==="string"&&/^#[0-9a-f]{6}$/i.test(person.display_color)?person.display_color:person?.premium===true?"#bfb0ff":"#e2efe9";
    nameEl.style.setProperty("--trade-nick",hue);if(person?.glow===true||person?.premium===true)nameEl.classList.add("tradeNameGlow46");head.append(nameEl);
    if(person?.premium===true){const badge=node("span","","tradePremium46"),icon=node("span","","tradePremiumGem46");icon.setAttribute("aria-hidden","true");icon.innerHTML='<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 13L2 9zM2 9h20M12 22 8 9l4-6 4 6z"/></svg>';badge.append(icon,node("span","Premium"));head.append(badge)}
    meta.append(head);
    const lvl=person?.level;meta.append(node("small","Уровень "+(Number.isFinite(lvl)?lvl:"—"),"tradeProfileLevel46"));
    line.append(face,meta);
    return line;
  }

  function animal(pet, label, giftEmpty=false) {
    const card = node("div", "", "trade-pet");
    if (label) card.append(node("span", label, "trade-role"));
    if (!pet) {card.classList.add("trade-empty46");const emptyArt=node("span","","trade-pet-art");emptyArt.append(tradeIcon46(giftEmpty?"gift":"alert",24));card.append(emptyArt,node("strong",giftEmpty?"Без обмена":"Недоступно"),node("small",giftEmpty?"Ничего взамен":"Питомец недоступен"));return card;}
    const art = node("span", pet.emoji, "trade-pet-art");
    const relic=window.MalfoidRelic46,rare=!!relic?.isRare(pet.key),key=rare?pet.key:pet.mask?petIdentity46(pet):pet.rarity==="beyond"?"huang":pet.rarity==="secret"?"stellochka":null;
    const discovered=!!pet.key&&rare&&((inventoryData?.album||[]).some(x=>x.key===key)||(inventoryData?.pets||[]).some(x=>x.pet?.key===key));
    if(key&&relic){
      const source=discovered&&key==="stellochka"&&inventoryData?.secret_sprite?"data:image/webp;base64,"+inventoryData.secret_sprite:undefined;
      art.replaceChildren(relic.art(key,{hidden:!discovered,source,size:98}));
    }else if (pet.key || pet.rarity === "secret") {
      const img = node("img");
      img.alt = "";
      img.addEventListener("load", () => { art.replaceChildren(img); });
      img.src = pet.key ? `static/pets/${encodeURIComponent(pet.key)}.webp` : "static/secret-pet-silhouette.webp";
    }
    card.dataset.rarity = pet.rarity;
    card.append(art, node("strong", key&&!discovered?"?":pet.name), node("small", `${pet.rarity_name} · ур. ${pet.level}`));
    return card;
  }

  function describe(offer) {
    if(offer.gift)return {mine:offer.mine,incoming:!offer.mine,partner:offer.mine?offer.recipient:offer.sender,name:offer.mine?offer.recipient_name:offer.sender_name,give:offer.mine?offer.offered:null,receive:offer.mine?null:offer.offered};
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
    cards.append(animal(give, mine || incoming ? "Вы отдаёте" : "Предлагает",offer.gift),
      animal(receive, mine || incoming ? "Вы получаете" : "Запрашивает",offer.gift));
    details.append(cards);
    if (offer.status !== "pending") details.append(node("p", statuses[offer.status]));
    else if (!mine && !incoming) details.append(node("p", `Предложение для ${offer.recipient_name}`));
    else {
      const actions = node("div", "", "trade-actions");
      for (const [action, label] of mine ? [["cancel","Отменить"]] : [["accept","Принять обмен"],["reject","Отклонить"]]) {
        const button = node("button", label, action === "accept" ? "trade-accept" : "");
        button.type = "button";
        button.disabled = busy;
        button.onclick = () => confirmTrade46(offer,action);
        actions.append(button);
      }
      details.append(actions);
    }
  }

  function render() {
    if (!state) return;
    const query = search.value.trim().toLocaleLowerCase("ru");
    const shown = allOffers46().filter(offer => {
      const { mine, incoming } = describe(offer);
      const pets = [offer.offered, offer.requested].filter(Boolean);
      const pending = offer.status === "pending";
      return (tab === "mine" ? mine : tab === "history" ? !pending && (mine || incoming)
        : pending && (tab === "incoming" ? incoming : tab === "sent" ? mine : true)) &&
        (!query || pets.some(pet => pet.name.toLocaleLowerCase("ru").includes(query))) &&
        (!rarity.value || pets.some(pet => pet.rarity === rarity.value));
    });
    const current = shown.find(offer => offer.id === selected);
    renderAside();
    details.hidden=!current;
    results.replaceChildren(...shown.map(offer => {
      const { partner, name, give, receive, mine, incoming } = describe(offer);
      const card = node("article", "", "trade-row tradeOffer46");
      const head=node("div","","trade-heading");
      const badge=node("small",offer.status!=="pending"?(statuses[offer.status]||offer.status):offer.gift?"Подарок":"Обмен","tradeKind46"+(offer.gift?" tradeGift46":""));
      badge.prepend(tradeIcon46(offer.gift?"gift":"swap",15));head.append(profile(partner,name),badge);card.append(head);
      const cards=node("div","","trade-cards");
      cards.append(mine||incoming?animal(receive,"Получаешь",offer.gift):animal(give,"Предлагает"),mine||incoming?animal(give,"Отдаёшь",offer.gift):animal(receive,"Запрашивает"));
      cards.insertBefore(tradeIcon46(offer.gift?"gift":"swap",18,"tradeSwapIcon46"),cards.lastElementChild);card.append(cards);
      const actions=node("div","","trade-actions");
      if(offer.status==="pending"&&(mine||incoming)){
        for(const [action,label] of mine?[["cancel","Отменить"]]:[["reject","Отклонить"],["accept","Принять"]]){
          const b=node("button",label,action==="accept"?"trade-accept":"");b.type="button";b.disabled=busy;b.onclick=()=>confirmTrade46(offer,action);actions.append(b);
        }
      }else{
        const b=node("button","Подробнее");b.type="button";b.onclick=()=>{selected=offer.id;render();details.scrollIntoView({block:"nearest"});details.focus({preventScroll:true})};actions.append(b);
      }
      card.append(actions);return card;
    }));
    if (!shown.length) results.append(node("p", "Подходящих предложений нет."));
    renderDetails(current);
  }

  function confirmTrade46(offer,action){
    if(busy||offer.status!=="pending")return;const library=document.getElementById("game-lobby")?.library;
    const execute=()=>offer.gift?mutateGift46(offer,action):mutate({action,id:offer.id});if(!library?.dialog)return execute();
    const title=action==='accept'?(offer.gift?'Принять подарок?':'Принять обмен?'):action==='reject'?'Отклонить предложение?':'Отменить предложение?';const box=library.dialog(title),d=describe(offer),cards=node("div","","trade-cards");cards.append(animal(d.receive,"Получаешь",offer.gift),animal(d.give,"Отдаёшь",offer.gift));box.append(profile(d.partner,d.name,false),cards);
    const actions=node("div","","trade-actions"),cancel=node("button","Назад"),ok=node("button","Подтвердить",action==='accept'?'trade-accept':'');cancel.type=ok.type="button";cancel.onclick=()=>box.close();ok.onclick=()=>{box.close();execute()};actions.append(cancel,ok);box.append(actions);cancel.focus();
  }
  function tradePetLabel46(pet){const key=petIdentity46(pet);if(["secret","beyond"].includes(pet.rarity)&&!(pet.key&&((inventoryData?.album||[]).some(x=>x.key===key)||(inventoryData?.pets||[]).some(x=>x.pet?.key===key))))return "Скрытый питомец";return pet.name;}
  function giftMode46(){const isGift=form.elements.kind?.value==='gift';const label=form.elements.requested.closest("label");label.hidden=isGift;form.elements.requested.required=!isGift;form.querySelector('[type=submit]').textContent=isGift?'Предложить подарок':'Предложить обмен';return isGift}
  function fill(select, choices, title) {
    select.replaceChildren(new Option(title, ""), ...choices);
  }

  function updateRequested() {
    const owner = form.elements.recipient.value;
    fill(form.elements.requested, state.pets.filter(row => row.owner === owner)
      .map(row => new Option(`${tradePetLabel46(row.pet)} · ур. ${row.pet.level}`, row.id)), "Выбери питомца");
  }

  let pendingOffer46=null;
  function openOffer46(id){
    if(id==null||busy)return false;
    const target=String(id);
    if(root.hidden||!state){pendingOffer46=target;return true}
    if(!participants46().has(target))return false;
    if(!dialog.open)create.click();
    if(!dialog.open)return false;
    form.elements.recipient.value=target;updateRequested();return true;
  }
  root.openOffer46=openOffer46;
  function flushOffer46(){
    if(pendingOffer46===null||root.hidden||!state)return;
    const target=pendingOffer46;pendingOffer46=null;openOffer46(target);
  }
  find("[data-trade-create]").onclick = () => {
    if (!state || busy || dialog.open) return;
    fill(form.elements.offered, state.pets.filter(row => row.owner === state.viewer)
      .map(row => new Option(`${tradePetLabel46(row.pet)} · ур. ${row.pet.level}`, row.id)), "Выбери своего питомца");
    const participants = participants46();
    fill(form.elements.recipient, [...participants].map(([id, name]) => new Option(name, id)), "Выбери участника");
    formStatus.textContent = "";
    if(form.elements.kind)form.elements.kind.value="trade";giftMode46();updateRequested();
    dialog.showModal();
  };
  form.elements.recipient.onchange = updateRequested;form.elements.kind?.addEventListener("change",giftMode46);
  form.querySelector("[data-cancel]").onclick = () => dialog.close();
  form.onsubmit = (event) => {
    event.preventDefault();
    if(giftMode46()){void createGift46();return;}
    mutate({ action: "create", offered: form.elements.offered.value, requested: form.elements.requested.value });
  };
  for (const button of tabButtons) button.onclick = () => {
    if(tab===button.dataset.tradeTab)return;
    const prior=tabButtons.find(b=>b.dataset.tradeTab===tab),before=prior?.getBoundingClientRect?.();
    const direction=Math.sign(tabButtons.indexOf(button)-tabButtons.indexOf(prior))||1;
    tab = button.dataset.tradeTab;
    selected = null;
    tabButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    if(state)render();
    if(prior?.parentNode===tabs&&button.parentNode===tabs)caseTabTravel46(tabs,before,button);
    if(!globalThis.gameReduced&&!matchMedia("(prefers-reduced-motion: reduce)").matches)results.animate?.([{opacity:.58,transform:`translateX(${direction*10}px)`},{opacity:1,transform:"none"}],{duration:220,easing:"cubic-bezier(.19,.85,.25,1)"});
  };
  search.addEventListener("input", render);
  rarity.addEventListener("change", render);

  async function createGift46(){
    if(busy||!giftRequest||!dialog.open||!form.reportValidity())return;
    const id=Number(form.elements.offered.value),target=form.elements.recipient.value,pet=state.pets.find(x=>String(x.id)===String(id))?.pet;if(!Number.isSafeInteger(id)||!target||!pet)return;
    const library=document.getElementById("game-lobby")?.library;const execute=async()=>{busy=true;clearTimeout(timer);controller?.abort();controller=new AbortController();form.querySelector('[type=submit]').disabled=true;try{const data=await giftRequest("gift",{id,target,price:0},controller.signal);if(data.error)throw Error(data.error);giftData=data;dialog.close();status.textContent="Подарок предложен.";onSettled();state=await request(undefined,controller.signal);await refreshExtras46(controller.signal,true)}catch(e){formStatus.textContent=e.message}finally{busy=false;form.querySelector('[type=submit]').disabled=false;if(!root.hidden){render();timer=setTimeout(refresh,8000)}}};
    const box=library?.dialog("Подтвердить подарок");if(!box)return;box.append(node("p","Получатель · "+form.elements.recipient.selectedOptions[0].textContent),animal(pet,"Вы отдаёте"));const actions=node("div","","trade-actions"),cancel=node("button","Назад"),yes=node("button","Отправить подарок","trade-accept");cancel.onclick=()=>box.close();yes.onclick=()=>{box.close();void execute()};actions.append(cancel,yes);box.append(actions);
  }
  async function mutateGift46(offer,action){
    if(busy||!giftRequest)return;busy=true;clearTimeout(timer);controller?.abort();controller=new AbortController();render();
    try{
      const result=await giftRequest(action==="accept"?"take":"cancel",{id:offer.lot,...(action==="accept"?{price:0}:{})},controller.signal);
      if(result.error)throw Error(result.error);
      giftData=result;status.textContent=action==="accept"?"Подарок получен.":"Предложение закрыто.";onSettled();
      try{state=await request(undefined,controller.signal);await refreshExtras46(controller.signal,true)}catch{status.textContent+=" Список обновится автоматически."}
    }catch(error){status.textContent=error.message}
    finally{busy=false;if(!root.hidden){render();timer=setTimeout(refresh,8000);}}
  }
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
      await refreshExtras46(controller.signal,true);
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
        const changed = !state || JSON.stringify(state.offers) !== JSON.stringify(next.offers) || JSON.stringify(state.pets)!==JSON.stringify(next.pets) || JSON.stringify(state.members)!==JSON.stringify(next.members);
        state = next;
        if (status.textContent === "Загружаем предложения…" || status.dataset.error) status.textContent = "";
        delete status.dataset.error;
        if(changed)render();
        const extrasChanged=await refreshExtras46(current.signal);
        if(current.signal.aborted)return;
        if(extrasChanged)render();flushOffer46();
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
    show() { nextExtras=0;void refresh(); },
    hide() { pendingOffer46=null;clearTimeout(timer); if (!busy) controller?.abort(); dialog.close(); avatars?.clear(); },
  };
}
