"use strict";

// A rare specimen is known only after its own authenticated discovery. Do not infer
// that onyx or huang are unlocked from the historical stellochka flag.
function caseDisplayName46(name) {
  const text=String(name??"");return text?text[0].toLocaleUpperCase("ru-RU")+text.slice(1):text;
}
function casePetSpecial46(pet) {
  return ["stellochka", "onyx", "huang"].includes(pet?.key) || ["secret", "beyond"].includes(pet?.rarity);
}
function casePetHidden46(pet, discovered) {
  return casePetSpecial46(pet) && (!pet?.key || (pet.hidden !== false && !discovered.has(pet.key)));
}
function casePetArtSpec46(pet, hide, source, secretSprite) {
  const known = ["stellochka", "onyx", "huang"].includes(pet.key);
  const key = known ? pet.key : pet.rarity === "beyond" ? "huang" : "stellochka";
  // Stellochka's authenticated base64 artwork belongs to her alone.
  const ownSource = key === "stellochka"
    ? (typeof source === "string" && source.startsWith("data:image/") ? source : secretSprite ? `data:image/webp;base64,${secretSprite}` : undefined)
    : `static/pets/${key}.webp`;
  const hidden = Boolean(hide || !known || !ownSource);
  return { key, hidden, source: hidden ? undefined : ownSource };
}

const caseRarityOrder46=["common","rare","epic","legendary","mythic","secret","beyond"];
function caseGroups46(item){
  const groups=caseRarityOrder46.map(rarity=>{const pets=item.pets.filter(p=>p.rarity===rarity),base=pets.every(p=>Number.isFinite(p.chance))?pets.reduce((n,p)=>n+p.chance,0):null;return {rarity,pets,base,next:base}}).filter(g=>g.pets.length);
  const floor=item.pity?.beyond===1?"beyond":item.pity?.left===1?groups.find(g=>g.pets[0].rarity_name===item.pity.rarity)?.rarity:null;
  if(floor&&groups.every(g=>g.base!==null)){
    const target=groups.find(g=>g.rarity===floor),rank=caseRarityOrder46.indexOf(floor);
    if(target)for(const g of groups)if(caseRarityOrder46.indexOf(g.rarity)<rank){target.next+=g.base;g.next=0}
  }
  return groups;
}
// Animate just the selected strip surface; no reload/purchase or card animation is restarted.
function caseTabTravel46(host,before,selected){
  if(!host||!before||!selected||globalThis.gameReduced||matchMedia("(prefers-reduced-motion: reduce)").matches||!selected.getBoundingClientRect)return;
  const target=selected.getBoundingClientRect(),frame=host.getBoundingClientRect();if(!before.width||!before.height||!target.width||!target.height||!frame.width)return;
  const dx=before.left-target.left,dy=before.top-target.top;
  if(Math.abs(dx)+Math.abs(dy)<2)return;
  host.querySelector(".caseTabMarker46")?.remove();host.classList.remove("caseTabMoving46");const mark=document.createElement("span");mark.className="caseTabMarker46";mark.setAttribute("aria-hidden","true");
  const color=getComputedStyle(selected);Object.assign(mark.style,{left:(target.left-frame.left+(host.scrollLeft||0))+"px",top:(target.top-frame.top+(host.scrollTop||0))+"px",width:target.width+"px",height:target.height+"px",borderRadius:color.borderRadius,background:color.backgroundColor==="rgba(0, 0, 0, 0)"?"#264538":color.backgroundColor});
  host.append(mark);host.classList.add("caseTabMoving46");
  const finish=()=>{if(mark.isConnected){mark.remove();host.classList.remove("caseTabMoving46")}};
  const animation=mark.animate?.([{transform:`translate(${dx}px,${dy}px) scale(${before.width/target.width},${before.height/target.height})`},{transform:"none"}],{duration:225,easing:"cubic-bezier(.19,.85,.25,1)"});
  if(animation)animation.onfinish=finish;else finish();setTimeout(finish,300);
}

function createCaseReel(track, pets, renderCard) {
  const weights = { common: 100, rare: 55, epic: 28, legendary: 12, mythic: 3, secret: 0.2, beyond: 0.02 };
  const groups = Object.entries(weights).map(([rarity, weight]) => ({
    pets: pets.filter((pet) => pet.rarity === rarity),
    weight,
  })).filter((group) => group.pets.length);
  const total = groups.reduce((sum, group) => sum + group.weight, 0);
  const reducedMotion = globalThis.gameReduced || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = 5435;
  const hold = 140;
  const speed = 0.008;
  const startPosition = 6;
  const started = performance.now();
  let previousFrame = started;
  let position = startPosition;
  let frame;
  let finishTimer;
  let fadeTimer;
  let landing = null;
  let stopped = false;

  function fill(through) {
    while (track.children.length <= through) {
      let roll = Math.random() * total;
      const group = groups.find((candidate) => (roll -= candidate.weight) < 0);
      const choices = group?.pets || pets;
      track.append(renderCard(choices[Math.floor(Math.random() * choices.length)]));
    }
  }

  function stop() {
    stopped = true;
    cancelAnimationFrame(frame);
    clearTimeout(finishTimer);
    clearTimeout(fadeTimer);
    landing?.resolve();
    landing = null;
  }

  function animate(now) {
    if (landing) {
      const progress = Math.min(1, Math.max(0, (now - landing.start) / landing.duration));
      position = landing.from + (landing.to - landing.from) * (1 - (1 - progress) ** 2);
    } else {
      position += Math.min(48, Math.max(0, now - previousFrame)) * speed;
    }
    previousFrame = now;
    fill(Math.ceil(position) + 7);
    track.style.setProperty("--case-reel-position", position);
    if (landing && now >= landing.start + landing.duration + hold) stop();
    else frame = requestAnimationFrame(animate);
  }

  track.replaceChildren();
  fill(startPosition + 7);
  track.style.setProperty("--case-reel-position", startPosition);
  if (!reducedMotion) frame = requestAnimationFrame(animate);

  return {
    land(pet, fadeOpening) {
      if (stopped) return Promise.resolve();
      const start = performance.now();
      const remaining = Math.max(900, started + duration - start - hold);
      const untilReveal = reducedMotion ? Math.max(0, started + duration - start) : remaining + hold;
      if (fadeOpening) fadeTimer = setTimeout(() => fadeOpening(hold), Math.max(0, untilReveal - hold));
      if (reducedMotion) return new Promise((resolve) => {
        landing = { resolve };
        finishTimer = setTimeout(stop, untilReveal);
      });
      const to = Math.ceil(position + remaining * speed / 2);
      fill(to + 7);
      const winner = renderCard(pet);
      winner.dataset.caseWinner46 = "true";
      track.children[to].replaceWith(winner);
      return new Promise((resolve) => {
        landing = { from: position, to, start, duration: remaining, resolve };
      });
    },
    stop,
  };
}

// The ten lanes are independent visual tracks, never independent purchases.
function createCaseBatchReel46(panel, count, pets, renderCard) {
  const group=document.createElement("div");
  group.className="caseBatchReelsGrid46";group.style.setProperty("--case-lanes46",String(Math.min(5,count)));
  const reels=[];
  for(let i=0;i<count;i++){
    const lane=document.createElement("div"),windowEl=document.createElement("div"),track=document.createElement("div"),marker=document.createElement("span"),label=document.createElement("small");
    lane.className="caseBatchReel46";
    windowEl.className="case-reel-window";track.className="case-reel-track";marker.className="case-reel-marker";
    label.className="caseBatchLaneLabel46";label.textContent=String(i+1).padStart(2,"0");
    windowEl.append(track);lane.append(label,windowEl,marker);group.append(lane);
    reels.push(createCaseReel(track,pets,renderCard));
  }
  panel.classList.add("caseBatchReels46");panel.append(group);
  let stopped=false;
  return {
    land(items,fadeOpening){
      if(stopped)return Promise.resolve();
      if(!Array.isArray(items)||items.length!==reels.length||items.some(x=>!x?.pet))throw new Error("Invalid batch results");
      // All target cards are placed before yielding. Every lane lands in the
      // original response order, including repeated pets.
      return Promise.all(reels.map((reel,i)=>reel.land(items[i].pet,i===0?fadeOpening:undefined)));
    },
    stop(){if(stopped)return;stopped=true;for(const reel of reels)reel.stop();group.remove();panel.classList.remove("caseBatchReels46");}
  };
}

function createCasesView({ root, name, storageKey, catalogue, inventoryRequest, leaderboardRequest, leaderboardAvatar, tradesRequest, giftRequest, openCase, history, avatar }) {
  const nameEl = root.querySelector("#cases-name");
  const initial = root.querySelector("#cases-initial");
  const avatarEl = root.querySelector("#cases-avatar");
  const balance = root.querySelector("#cases-balance");
  const grid = root.querySelector("#cases-grid");
  const template = root.querySelector("#cases-card-template");
  const status = root.querySelector("#cases-status");
  const retry = root.querySelector("#cases-retry");
  const cataloguePanel = root.querySelector("#cases-catalogue");
  const catalogueTitle = root.querySelector("#cases-title");
  const casesHome = root.querySelector("#cases-home");
  const warehouseTab = root.querySelector("#cases-warehouse-tab");
  const warehousePanel = root.querySelector("#cases-warehouse");
  const warehouseTitle = root.querySelector("#cases-warehouse-title");
  const upgradeTab = root.querySelector("#cases-upgrade");
  const upgradePanel = root.querySelector("#cases-upgrade-panel");
  const upgradeTitle = root.querySelector("#cases-upgrade-title");
  const contractTab = root.querySelector("#cases-contract");
  const contractPanel = root.querySelector("#cases-contract-panel");
  const contractTitle = root.querySelector("#cases-contract-title");
  const leaderboardTab = root.querySelector("#cases-leaderboard");
  const leaderboardPanel = root.querySelector("#cases-leaderboard-panel");
  const leaderboardTitle = root.querySelector("#cases-leaderboard-title");
  const tradesTab = root.querySelector("#cases-trades-tab");
  const tradesPanel = root.querySelector("#cases-trades");
  tradesTab.hidden = true;
  leaderboardTab.hidden = true;
  const tradesTitle = root.querySelector("#cases-trades-title");
  const casePanel = root.querySelector("#cases-case");
  const caseTitle = root.querySelector("#cases-case-title");
  const caseArt = root.querySelector(".case-stage-art");
  const petsGrid = root.querySelector("#cases-pets");
  const petTemplate = root.querySelector("#cases-pet-template");
  const openButton = root.querySelector("#cases-open");
  const openActions = root.querySelector("#cases-open-actions");
  const fastButton = openActions.querySelector("[data-fast-open]");
  const countHost=openActions.querySelector(".caseCount46"),premiumGate=countHost.querySelector('[data-case-count="10"]');
  let quantity=1,openingSpeed46="normal";
  const quantitySelect=document.createElement("select"),speedSelect=document.createElement("select"),speedRow=document.createElement("div"),speedLabel=document.createElement("span");
  quantitySelect.id="cases-quantity46";quantitySelect.setAttribute("aria-label","Количество кейсов");
  for(let i=1;i<=10;i++){const option=document.createElement("option");option.value=String(i);option.textContent="×"+i;quantitySelect.append(option)}
  speedSelect.id="cases-speed46";speedSelect.setAttribute("aria-label","Скорость открытия");
  for(const [value,label] of [["normal","Обычная"],["fast","Быстрая"]]){const o=document.createElement("option");o.value=value;o.textContent=label;speedSelect.append(o)}
  premiumGate.textContent="×10 и быстрое открытие · Premium";premiumGate.className="casePremiumGate46";
  countHost.replaceChildren(quantitySelect,premiumGate);speedRow.className="caseQuantity46 caseSpeed46";speedLabel.textContent="Скорость";speedRow.append(speedLabel,speedSelect);countHost.parentElement.after(speedRow);fastButton.hidden=true;
  const batchList=document.createElement("div");batchList.className="caseBatchResults46";batchList.hidden=true;root.querySelector("#cases-result").append(batchList);
  const openLabel = root.querySelector("#cases-open-label");
  const openPrice = root.querySelector("#cases-open-price");
  const openUnit = root.querySelector(".case-open-unit");
  const reelPanel = root.querySelector("#cases-reel");
  const reelTrack = root.querySelector("#cases-reel-track");
  const reelTemplate = root.querySelector("#cases-reel-card-template");
  const rollChest46=document.createElement("div");rollChest46.className="case-art caseRollChest46";rollChest46.setAttribute("aria-hidden","true");reelPanel.prepend(rollChest46);
  const openStatus = root.querySelector("#cases-open-status");
  const resultPanel = root.querySelector("#cases-result");
  const resultChest46=document.createElement("div");resultChest46.className="case-art caseResultChest46";resultChest46.setAttribute("aria-hidden","true");resultPanel.prepend(resultChest46);
  let starTimers46=[],starVoices46=[],starSoundFor46=null;
  function caseStars46(pet,fast,audible=false){
    const stars=document.createElement("span");stars.className="caseStars46";stars.setAttribute("aria-label",String(pet.stars)+" звёзд");
    for(let i=0;i<pet.stars;i++){const star=document.createElement("i");star.textContent="★";star.setAttribute("aria-hidden","true");star.style.animationDelay=((fast?350:1000)+i*145)+"ms";stars.append(star)}
    return stars;
  }
  function featuredCaseEntry46(result){return (result.results?.length?result.results:[result]).reduce((a,b)=>caseRarityOrder46.indexOf(b.pet.rarity)>caseRarityOrder46.indexOf(a.pet.rarity)?b:a)}
  function featuredCasePet46(result){return featuredCaseEntry46(result).pet}
  function caseStarSounds46(result){
    if(starSoundFor46===result.request46)return;starSoundFor46=result.request46;
    const count=featuredCasePet46(result).stars;
    if(!Number.isInteger(count)||count<1||count>7)return;
    for(let i=0;i<count;i++)starTimers46.push(setTimeout(()=>{if(starSoundFor46===result.request46&&!resultPanel.hidden)starVoices46.push(window.GameAudio?.playCaseStar?.(i,count))},(reducedMotion.matches?0:result.fast?350:1000)+i*145));
  }
  const secretVideo = root.querySelector("#cases-secret-video");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const resultName = root.querySelector("#cases-result-name");
  const resultRarity = root.querySelector("#cases-result-rarity");
  const resultIncome = root.querySelector("#cases-result-income");
  const resultSalePrice = root.querySelector("#cases-result-sale-price");
  const resultActions = root.querySelector("#cases-result-actions");
  const againButton = root.querySelector("#cases-open-again");
  const historyList = root.querySelector("#cases-history-list");
  const historySection46=root.querySelector(".cases-history");if(historySection46)casePanel.append(historySection46);
  const historyStatus = root.querySelector("#cases-history-status");
  // The actual demo opens a native dialog, then swaps reel -> reward -> receipt.
  // Reuse the original track and result nodes so the existing purchase lifecycle,
  // request_id settlement and all per-result identities remain authoritative.
  const experience46=document.createElement("dialog"),experienceHead46=document.createElement("header"),experienceTitle46=document.createElement("h2"),exit46=document.createElement("button"),experienceFooter46=document.createElement("footer"),mute46=document.createElement("button"),skip46=document.createElement("button"),rareStage46=document.createElement("section"),featuredDrop46=document.createElement("div"),featuredReward46=document.createElement("div");
  experience46.className="caseExperience46";experience46.setAttribute("aria-labelledby","case-experience-title46");
  experienceHead46.className="caseExperienceHead46";experienceTitle46.id="case-experience-title46";
  exit46.type=mute46.type=skip46.type="button";exit46.className="caseExperienceExit46";exit46.textContent="×";exit46.setAttribute("aria-label","Закрыть");
  mute46.className="caseExperienceMute46";skip46.className="caseExperienceSkip46";skip46.textContent="Пропустить";
  experienceHead46.append(experienceTitle46,exit46);experienceFooter46.className="caseExperienceFooter46";
  featuredDrop46.className="caseFeaturedDrop46";featuredReward46.className="caseFeaturedReward46";
  featuredReward46.append(resultPanel.querySelector(".case-result-media"),resultPanel.querySelector(".case-result-info"));
  featuredDrop46.append(resultChest46,featuredReward46);resultPanel.prepend(featuredDrop46);
  resultPanel.querySelector(".case-result-values").hidden=true;
  resultActions.querySelector("#cases-result-back").hidden=true;againButton.textContent="Забрать";
  experienceFooter46.append(mute46,skip46,resultActions);rareStage46.className="caseRareStage46";rareStage46.hidden=true;
  experience46.append(experienceHead46,reelPanel,rareStage46,resultPanel,experienceFooter46);casePanel.append(experience46);
  let rareFrame46=0,rareReceipt46=null,rareEntries46=[],rareIndex46=0,rareDone46=false,rareCue46=0;
  function syncCaseMute46(){
    const b=document.getElementById("game-audio-toggle"),on=b?.getAttribute("aria-pressed")==="true";
    mute46.setAttribute("aria-label",on?"Выключить звук":"Включить звук");mute46.setAttribute("aria-pressed",String(!on));
    mute46.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 3 6 7H3v10h3l5 4z"/>'+(on?'<path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>':'<path d="m15 9 6 6m0-6-6 6"/>')+'</svg>';
  }
  mute46.onclick=()=>{document.getElementById("game-audio-toggle")?.click();syncCaseMute46()};
  function dismissCaseExperience46(){
    stopOpening();resetResult();if(experience46.open)experience46.close();showPurchase();
  }
  exit46.onclick=dismissCaseExperience46;
  experience46.addEventListener("cancel",e=>{e.preventDefault();dismissCaseExperience46()});
  skip46.onclick=()=>{if(activeOpening?.received&&activeOpening.animation){stopSound();activeOpening.skipped=true;activeOpening.animation.stop()}};
  function openCaseExperience46(phase,count,title){
    experience46.dataset.phase=phase;experience46.dataset.count=String(count);experienceTitle46.textContent=title;
    if(phase==="rare")experienceHead46.insertBefore(mute46,exit46);else experienceFooter46.prepend(mute46);
    syncCaseMute46();if(!experience46.open){experience46.showModal();exit46.focus({preventScroll:true})}
  }
  function stopRareCase46(){
    cancelAnimationFrame(rareFrame46);rareFrame46=0;clearTimeout(rareCue46);rareCue46=0;
    rareStage46.replaceChildren();rareStage46.hidden=true;
  }
  function showRareCase46(result,index){
    stopRareCase46();rareIndex46=index;const entry=rareEntries46[index],pet=entry.pet;
    const accents={stellochka:["#ffaf55","#ff4b11",2.2],onyx:["#d7a4ff","#9250ff",2.7],huang:["#ceff73","#68ffb5",3.5]},[accent,deep,T]=accents[pet.key];
    const pace=result.fast?.35:1,instant=reducedMotion.matches||globalThis.gameReduced;
    rareStage46.dataset.relic=pet.key;rareStage46.style.setProperty("--rare-accent46",accent);rareStage46.style.setProperty("--rare-deep46",deep);experience46.style.setProperty("--rare-accent46",accent);
    const canvas=document.createElement("canvas"),chest=document.createElement("div"),portrait=renderReelCard(pet),read=document.createElement("div"),grade=document.createElement("small"),name=document.createElement("strong"),income=document.createElement("b");
    canvas.className="caseRareField46";canvas.setAttribute("aria-hidden","true");chest.className="case-art caseRareChest46";
    portrait.className="caseRarePortrait46";portrait.querySelector(".caseReelPetLabel46")?.remove();
    showPetArt(portrait,pet,pet.key==="stellochka"&&result.sprite?"data:image/webp;base64,"+result.sprite:undefined,{hidden:false,size:400,framed:true});
    read.className="caseRareRead46";grade.className="caseRareGrade46";grade.textContent=pet.rarity_name;name.textContent=caseDisplayName46(pet.name);income.textContent="+"+entry.income;
    const stars=caseStars46(pet,false);for(const [i,star] of [...stars.children].entries())star.style.animationDelay=(instant?0:((T+.52)*pace+i*.145)*1000)+"ms";
    read.append(grade,name,stars,income);rareStage46.append(canvas,chest,portrait,read);rareStage46.hidden=false;
    openCaseExperience46("rare",result.results?.length||1,"Кейс · "+selectedCase.name);
    const ctx=canvas.getContext("2d",{alpha:false}),start=performance.now();
    const fade=(a,b,t)=>{const v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*(3-2*v)};
    let last=-100,w=0,h=0,dpr=1;
    againButton.disabled=!instant;againButton.textContent=index+1<rareEntries46.length?"Дальше":result.results?.length>1?"К итогам":"Забрать";
    function tick(now){
      if(!experience46.open||rareStage46.hidden)return;
      if(now-last<26&&!instant){rareFrame46=requestAnimationFrame(tick);return}last=now;
      const t=instant?T+2.55:Math.max(0,(now-start)/1000/pace),d=t-T,dim=fade(.75,1.52,t),arr=fade(-.19,.46,d),ignition=fade(.05,.56,t),land=fade(.45,1.1,d);
      if(w!==rareStage46.clientWidth||h!==rareStage46.clientHeight){w=rareStage46.clientWidth;h=rareStage46.clientHeight;dpr=Math.min(1.65,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
      if(ctx&&w&&h){ctx.setTransform(dpr,0,0,dpr,0,0);window.MalfoidRelic46?.caseField?.(ctx,pet.key,w,h,t)}
      const power=fade(.55,1.27,t),lit=fade(-.03,.54,d),hit=fade(-.05,.08,d)*(1-fade(.08,.47,d));
      chest.style.opacity=1-dim;chest.style.transform=`translate(-50%,-50%) scale(${.56+.44*ignition+.14*power-.84*dim}) rotate(${power*5*Math.sin(40*t)}deg)`;chest.style.filter=`brightness(${1+power*1.5}) drop-shadow(0 0 24px ${deep}88)`;
      let scale=d<0?.74+.26*fade(-.6,.02,d):1+.16*Math.sin(d*6)*Math.exp(-d*3);
      if(pet.key==="huang"){scale=.81+.19*arr+.025*Math.sin(d*7)*(1-land);const shutter=fade(-.24,1.15,d)*120;portrait.style.maskImage=shutter<110?`linear-gradient(#000 ${shutter-8}%,transparent ${shutter+2}%)`:"none"}
      portrait.style.opacity=dim*fade(-.84,-.35,d);portrait.style.transform=`translate(-50%,calc(-50% + ${(1-arr)*32}px)) scale(${scale})`;portrait.style.filter=lit===1&&!hit?"none":`brightness(${lit+1.6*hit}) drop-shadow(0 0 22px ${accent}91)`;
      read.style.opacity=land;read.style.transform=`translate(-50%,${(1-land)*16}px)`;if(land>=1)againButton.disabled=false;
      if(!instant)rareFrame46=requestAnimationFrame(tick);
    }
    tick(start);
    rareCue46=setTimeout(()=>{if(experience46.open&&!rareStage46.hidden)playSound(pet.rarity==="beyond"?"beyond":"arcane")},instant?0:T*pace*1000);
    for(let i=0;i<pet.stars;i++)starTimers46.push(setTimeout(()=>{if(experience46.open&&!rareStage46.hidden&&rareIndex46===index)starVoices46.push(window.GameAudio?.playCaseStar?.(i,pet.stars))},instant?i*145:((T+.52)*pace+i*.145)*1000));
  }

  const openingTemplate = root.querySelector("#cases-opening-template");
  const plural = new Intl.PluralRules("ru");
  const coinForms = { one: "монета", few: "монеты", many: "монет", other: "монеты" };
  const illustratedPets = new Set([
    "valera", "gena", "tolik", "frog", "arkady", "tamara", "boris",
    "igor", "edik", "zhorik", "hermes", "vasily", "lyudmila", "lion", "danya_dog",
    "sergey", "foidka_romana", "fat_oleg", "shorts", "green", "onyx", "huang",
  ]);
  let pending = null;
  let historyTimer = null;
  let historyRead = 0;
  let historyRows = new Map();
  let casesById = new Map();
  let selectedCase = null,lastChosenCase46="archive";
  let pendingPurchase = null;
  let purchaseBusy = false;
  let purchaseResult = null;
  let purchaseMessage = null;
  let activeOpening = null;
  let stopCaseSound;
  let revealVersion = 0;
  const discovered46 = new Set();
  let secretSprite = null;
  let balanceVersion = 0;
  let inventoryFull = false, inventoryUsage46=null;
  const fullMessage = "у вас полный склад, продайте лишних питомцев";

  const leaderboard = createCasesLeaderboard({
    root: leaderboardPanel, request: leaderboardRequest, avatar: leaderboardAvatar, showPetArt, showSecretSilhouette,
  });
  const trades = createCasesTrades({
    root: tradesPanel, request: tradesRequest, giftRequest, inventoryRequest, avatar: leaderboardAvatar,
    onSettled: () => { warehouse.reload(); upgrade.reload(); contract.reload(); leaderboard.reload(); },
  });
  const warehouse = createCasesInventory({
    root: warehousePanel,
    request: inventoryRequest,
    showPetArt,
    balanceVersion: () => balanceVersion,
    canMutate: () => !purchaseBusy && !upgrade.isMutating() && !contract.isMutating(),
    onSettled: () => { showPurchase(); upgrade.reload(); contract.reload(); leaderboard.reload(); },
    updateAccount,
  });
  const upgrade = createCasesUpgrade({
    root: upgradePanel,
    request: inventoryRequest,
    showPetArt,
    balanceVersion: () => balanceVersion,
    canMutate: () => !purchaseBusy && !warehouse.isMutating() && !contract.isMutating(),
    onSettled: () => { showPurchase(); warehouse.reload(); contract.reload(); leaderboard.reload(); reloadHistory(); },
    updateAccount,
  });
  const contract = createCasesContract({
    root: contractPanel,
    request: inventoryRequest,
    showPetArt,
    balanceVersion: () => balanceVersion,
    canMutate: () => !purchaseBusy && !warehouse.isMutating() && !upgrade.isMutating(),
    onSettled: () => { showPurchase(); warehouse.reload(); upgrade.reload(); leaderboard.reload(); },
    updateAccount,
  });

  function updateAccount(state, version) {
    if (!pending) return;
    if (version === undefined) balanceVersion += 1;
    else if (version !== balanceVersion) return;
    balance.textContent = state.balance;
    const used=Number.isFinite(state.inventory_count)?state.inventory_count:Array.isArray(state.pets)?state.pets.length:null,cap=state.inventory_capacity??state.capacity;
    if(used!==null&&Number.isFinite(cap))inventoryUsage46=[used,cap];
    if (typeof state.inventory_full === "boolean") {
      inventoryFull = state.inventory_full;
      if (!inventoryFull && purchaseMessage?.text === fullMessage) purchaseMessage = null;
    }
  }

  try {
    const saved = storageKey && JSON.parse(sessionStorage.getItem(storageKey));
    if (typeof saved?.case === "string" && typeof saved.request_id === "string" && /^\d+$/.test(saved.expected_price)) {
      pendingPurchase = saved;
    }
  } catch {
    // Повтор запроса остаётся доступен в текущей вкладке.
  }

  function rememberPurchase(order) {
    pendingPurchase = order;
    if (!storageKey) return;
    try {
      if (order) sessionStorage.setItem(storageKey, JSON.stringify(order));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // В некоторых клиентах Discord хранилище Activity недоступно.
    }
  }

  function firstLetter(nickname) {
    return [...nickname][0]?.toLocaleUpperCase("ru") || "?";
  }

  function showName(nickname) {
    nameEl.textContent = nickname;
    nameEl.title = nickname;
    initial.textContent = firstLetter(nickname);
  }

  function showCatalogue(cases) {
    casesById = new Map(cases.map((item) => [item.id, item]));
    const cards = cases.map((item) => {
      const card = template.content.firstElementChild.cloneNode(true);
      card.dataset.case = item.id;
      const button = card.querySelector("button");
      button.disabled = !Array.isArray(item.pets) || !item.pets.length || !item.cost;
      button.addEventListener("click", () => showCase(item, true));
      card.querySelector(".case-name").textContent = item.name;
      card.querySelector(".case-count").textContent = "Видов питомцев · " + (item.pets?.length || 0);
      card.querySelector(".case-amount").textContent = item.price;
      return card;
    });
    grid.replaceChildren(...cards);
  }

  function showSection(panel, title, tab = casesHome) {
    const nav=root.querySelector(".cases-nav"),prior=nav?.querySelector('[aria-current="page"]'),before=prior!==tab?prior?.getBoundingClientRect?.():null;
    if (panel !== warehousePanel) warehouse.hide();
    if (panel !== upgradePanel) upgrade.hide();
    if (panel !== contractPanel) contract.hide();
    if (panel !== leaderboardPanel) leaderboard.hide();
    if (panel !== tradesPanel) trades.hide();
    if (panel !== casePanel) {
      selectedCase = null;
      if(experience46.open)experience46.close();
      stopOpening();
      resetResult();
    }
    for (const section of [cataloguePanel, albumPanel, casePanel, warehousePanel, upgradePanel, contractPanel, leaderboardPanel, tradesPanel]) section.hidden = section !== panel;
    for (const button of [casesHome, albumTab, warehouseTab, upgradeTab, contractTab, leaderboardTab, tradesTab]) {
      if (button === tab) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    if(prior&&prior!==tab){
      caseTabTravel46(nav,before,tab);
      if(!globalThis.gameReduced&&!reducedMotion.matches&&panel!==upgradePanel&&panel!==contractPanel)panel.animate?.([{opacity:.78},{opacity:1}],{duration:155,easing:"ease-out"});
    }
    root.setAttribute("aria-labelledby", title.id);
    const collectionTitle=root.querySelector(".collectionTitle46");
    collectionTitle.textContent = panel === casePanel || panel === cataloguePanel ? "Кейсы" : panel === albumPanel ? "Альбом" : panel===upgradePanel?"Апгрейдер":title.textContent;
    collectionTitle.setAttribute("aria-hidden",String(panel!==tradesPanel));
    if(panel===tradesPanel){collectionTitle.tabIndex=-1;collectionTitle.setAttribute("role","heading");collectionTitle.setAttribute("aria-level","1")}else{collectionTitle.removeAttribute("tabindex");collectionTitle.removeAttribute("role");collectionTitle.removeAttribute("aria-level")}

  }

  function stopSound() {
    stopCaseSound?.();
    stopCaseSound = undefined;
  }

  function playSound(name, offset=0) {
    stopSound();
    stopCaseSound = window.GameAudio?.playCaseSound(name,offset);
  }

  function stopSecretVideo() {
    if (secretVideo.hidden) return;
    secretVideo.hidden = true;
    secretVideo.pause();
    secretVideo.currentTime = 0;
  }

  function stopCaseEffects() {
    starTimers46.forEach(clearTimeout);starTimers46=[];starVoices46.forEach(stop=>stop?.());starVoices46=[];starSoundFor46=null;
    revealVersion += 1;
    stopSound();
    stopSecretVideo();
  }

  function resetResult() {
    if (purchaseResult) showPetArt(resultPanel, { emoji: "" }, null);
    purchaseResult = null;
    stopRareCase46();rareReceipt46=null;rareEntries46=[];rareDone46=false;againButton.disabled=false;
    batchList.replaceChildren();delete batchList.dataset.renderedFor46;resultPanel.removeAttribute("data-batch46");
    stopCaseEffects();
  }

  function stopOpening() {
    const animation = activeOpening?.animation;
    activeOpening = null;
    if (animation) {
      animation.stop();
      reelTrack.replaceChildren();
    }
  }

  const collection = document.createElement("section");
  collection.className = "collection35";
  collection.hidden = true;
  grid.after(collection);
  const albumTab = document.createElement("button");
  albumTab.type = "button";
  albumTab.id = "cases-album-tab";
  albumTab.textContent = "Альбом";
  warehouseTab.after(albumTab);
  const albumPanel = document.createElement("section");
  albumPanel.id = "cases-album";
  albumPanel.className = "case-view";
  albumPanel.hidden = true;
  albumTab.setAttribute("aria-controls", albumPanel.id);
  cataloguePanel.after(albumPanel);
  const albumTitle = document.createElement("h1");
  albumTitle.id = "cases-album-title";
  albumTitle.textContent = "Альбом";
  albumPanel.setAttribute("aria-labelledby",albumTitle.id);
  albumTab.onclick = async () => {
    const library = document.getElementById("game-lobby")?.library;
    if (!library || !pending) return;
    const signal = pending.signal;
    const loading = document.createElement("p");
    loading.textContent = "Загружаем коллекцию…";
    albumPanel.replaceChildren(albumTitle,loading);
    showSection(albumPanel,albumTitle,albumTab);
    try {
      const state = await inventoryRequest(null, undefined, signal);
      if (signal.aborted || albumPanel.hidden || !albumPanel.contains(loading)) return;
      rememberDiscovery46(state);
      const all = new Map(library.species);
      for (const group of casesById.values()) {
        for (const pet of group.pets || []) all.set(petIdentity46(pet),pet);
      }
      const album = petAlbum35(state.pets, all, showPetArt, state.secret_sprite, state.album);
      const summary=document.createElement("section");summary.className="albumSummary46";const head=document.createElement("div");head.className="albumHead46";const label=document.createElement("b"),newBadge=document.createElement("small");label.textContent="Альбом · "+album.count;newBadge.textContent="Новинки · "+album.newCount+" / 4";head.append(label,newBadge);const meter=document.createElement("progress");meter.value=album.ratio;summary.append(head,meter);album.render(albumPanel);const caption=albumPanel.querySelector(":scope>p:last-of-type");if(caption&&caption!==loading)summary.append(caption);loading.replaceWith(summary);
    } catch (error) {
      if (!signal.aborted) loading.textContent = error.message;
    }
  };
  let summaryVersion = 0;
  async function refreshCollection() {
    const signal = pending?.signal;
    if (!signal || cataloguePanel.hidden) return;
    const version = ++summaryVersion;
    collection.hidden = true;
    try {
      const state = await inventoryRequest(null, undefined, signal);
      if (signal.aborted || version !== summaryVersion || cataloguePanel.hidden || selectedCase) return;
      const library = document.getElementById("game-lobby")?.library;
      if (!library || !state.pets) return;
      rememberDiscovery46(state);
      const all = new Map();
      for (const item of casesById.values()) {
        for (const pet of item.pets || []) all.set(petIdentity46(pet), pet);
      }
      const album = petAlbum35(state.pets, all, showPetArt, state.secret_sprite, state.album);
      collection.innerHTML = '<div><h2>Моя коллекция</h2><button type="button">Профиль →</button></div><div class="metrics35"></div><progress></progress><div><button type="button">Открыть альбом</button><button type="button">На склад →</button></div>';
      const metrics = collection.querySelector(".metrics35");
      for (const [label, value] of [["Открыто видов", album.count], ["Активные", state.pets.filter(p=>p.active).length+" / "+state.active_limit], ["Доход в час", "+"+Number(state.hourly_income).toLocaleString("ru-RU")]]) {
        const cell = document.createElement("span");
        const amount = document.createElement("strong");
        amount.textContent = value;
        cell.append(label, amount);
        metrics.append(cell);
      }
      collection.querySelector("progress").value = album.ratio;
      const [profile, browse, storage] = collection.querySelectorAll("button");
      profile.onclick = () => {
        const box = library.dialog("Профиль коллекционера");
        const title = document.createElement("h3");
        title.textContent = nameEl.textContent+" · Склад "+state.pets.length+" / "+state.capacity;
        box.append(title, metrics.cloneNode(true));
        album.render(box, true);
      };
      browse.onclick = () => albumTab.click();
      storage.onclick = showWarehouse;
      collection.hidden = false;
    } catch (error) {
      if (!signal.aborted) console.warn("Коллекция недоступна", error.message);
    }
  }

  function showCatalogueScreen(focus = false) {
    const previous = selectedCase?.id;
    showSection(cataloguePanel, catalogueTitle);
    for (const tile of grid.children) tile.querySelector("button").removeAttribute("aria-pressed");
    refreshCollection();
    if (focus) {
      const card = previous && grid.querySelector(`[data-case="${CSS.escape(previous)}"] button`);
      (card || catalogueTitle).focus({preventScroll:true});
    }
  }

  function showWarehouse() {
    showSection(warehousePanel, warehouseTitle, warehouseTab);
    warehouse.show();
    warehouseTitle.focus({preventScroll:true});
  }

  function showUpgrade() {
    showSection(upgradePanel, upgradeTitle, upgradeTab);
    upgrade.show();
    if(!reducedMotion.matches)upgradePanel.animate?.([{opacity:.78},{opacity:1}],{duration:155,easing:"ease-out"});
    upgradeTitle.focus({preventScroll:true});
  }

  function showContract() {
    showSection(contractPanel, contractTitle, contractTab);
    contract.show();
    if(!reducedMotion.matches)contractPanel.animate?.([{opacity:.78},{opacity:1}],{duration:155,easing:"ease-out"});
    contractTitle.focus({preventScroll:true});
  }

  function showLeaderboard() {
    showSection(leaderboardPanel, leaderboardTitle, leaderboardTab);
    leaderboard.show();
    leaderboardTitle.focus({preventScroll:true});
  }

  function showSecretSilhouette(container) {
    showPetArt(container, { rarity: "secret", emoji: "?" }, undefined, { hidden: true, framed: false });
  }

  function concealed46(pet) {
    return casePetHidden46(pet, discovered46);
  }
  function rememberDiscovery46(state) {
    for (const pet of [...(state.album || []), ...(state.pets || []).map(x => x.pet || x)]) {
      if (pet?.key && casePetSpecial46(pet)) discovered46.add(pet.key);
    }
    if (discovered46.has("stellochka") && state.secret_sprite) secretSprite = state.secret_sprite;
  }
  function showReelPet(container, pet) {
    showPetArt(container, pet, undefined, { hidden: concealed46(pet) });
  }

  function renderReelCard(pet) {
    const card = reelTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.rarity = pet.rarity;
    showReelPet(card, pet);
    const label=document.createElement("b");label.className="caseReelPetLabel46";label.textContent=concealed46(pet)?"???":caseDisplayName46(pet.name);card.append(label);
    return card;
  }

  function pct46(value){return Number.isFinite(value)?value.toLocaleString("ru-RU",{maximumFractionDigits:5})+"%":"—"}
  function renderContents(item) {
    const groups=caseGroups46(item).map(group=>{
      const wrap=document.createElement("section"),head=document.createElement("div"),label=document.createElement("strong"),total=document.createElement("b"),list=document.createElement("ul");
      wrap.className="caseRarity46";wrap.dataset.rarity=group.rarity;head.className="caseRarityHead46";list.className="case-pets caseRarityPets46";list.setAttribute("role","list");
      label.textContent=group.pets[0].rarity_name+" · "+"★".repeat(group.pets[0].stars||caseRarityOrder46.indexOf(group.rarity)+1);total.textContent=pct46(group.next)+"  ("+pct46(group.base)+")";head.append(label,total);
      for(const pet of group.pets){
        const card=petTemplate.content.firstElementChild.cloneNode(true);card.dataset.rarity=pet.rarity;
        const concealed=concealed46(pet);card.querySelector(".case-pet-name").textContent=concealed?"?":caseDisplayName46(pet.name);
        const chance=group.next!==null?group.next/group.pets.length:null,income=pet.income_per_hour??pet.income;
        card.querySelector(".case-pet-detail46").textContent=pct46(chance)+(!concealed&&Number.isFinite(income)?" · "+income.toLocaleString("ru-RU")+"/ч":"");
        card.querySelector(".case-pet-rarity").textContent=pet.rarity_name;showReelPet(card,pet);card.tabIndex=0;card.setAttribute("role","button");card.setAttribute("aria-label",concealed?"Скрытый питомец · "+pet.rarity_name:pet.name);const inspect=()=>petDetails46(pet,showPetArt,{concealed,owned:pet.key&&discovered46.has(pet.key)?true:null,source:pet.key==="stellochka"&&secretSprite?"data:image/webp;base64,"+secretSprite:undefined,probability:chance});card.onclick=inspect;card.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();inspect()}};list.append(card);
      }
      wrap.append(head,list);return wrap;
    });
    petsGrid.replaceChildren(...groups);
    const intro=root.querySelector("#cases-pity46");if(intro){intro.hidden=false;intro.textContent="На ближайшее открытие · базовая вероятность в скобках. Внутри редкости все виды равновероятны."}
  }
  function renderPity46(item){
    const pity=root.querySelector("#cases-opening-pity46");pity.hidden=!item.pity;pity.replaceChildren();if(!item.pity)return;
    const fallback={cheap:20,medium:12,expensive:30,secret:150,archive:70};
    for(const [label,left,max] of [[item.pity.rarity+" или выше",item.pity.left,item.pity.max??fallback[item.id]],["Особый гарант",item.pity.beyond,item.pity.beyond_max??500]]){
      if(!Number.isFinite(left)||!Number.isFinite(max)||max<=0)continue;
      const line=document.createElement("div"),head=document.createElement("div"),desc=document.createElement("small"),count=document.createElement("strong"),bar=document.createElement("progress");
      head.className="casePityHead46";desc.textContent=label;count.textContent=left+" до гаранта";head.append(desc,count);bar.max=max;bar.value=Math.max(0,Math.min(max,max-left));bar.setAttribute("aria-label",label+": "+left+" до гаранта");line.append(head,bar);pity.append(line);
    }
  }

  function showCase(item, focus = false) {
    if (selectedCase?.id !== item.id) {
      quantity=1;openingSpeed46="normal";
      stopOpening();
      resetResult();
    }
    selectedCase = item;lastChosenCase46=item.id;
    casePanel.dataset.case = item.id;
    caseTitle.textContent = item.name;
    const index = [...casesById.keys()].indexOf(item.id);
    root.querySelector("#cases-stage-caption46").textContent = `Кейс ${String(index + 1).padStart(2, "0")} / ${item.name}`;
    root.querySelector("#cases-stage-subtitle46").textContent=item.id==="archive"?"Легендарный или выше · двойной гарант":item.pets.filter(p=>p.rarity===caseRarityOrder46[index+1]).length+" вида в следующей редкости";
    renderPity46(item);
    openPrice.textContent = item.price;
    openUnit.textContent = coinForms[plural.select(Number(item.cost.slice(-2)))];
    renderContents(item);
    showSection(casePanel, caseTitle);
    cataloguePanel.hidden = false;
    collection.hidden = true;
    for (const tile of grid.children) tile.querySelector("button").setAttribute("aria-pressed", String(tile.dataset.case === item.id));
    const choice=grid.querySelector('[aria-pressed="true"]');
    if(choice && grid.scrollWidth>grid.clientWidth) {
      const area=grid.getBoundingClientRect(),box=choice.getBoundingClientRect();
      if(box.left<area.left||box.right>area.right) grid.scrollLeft+=box.left-area.left+(box.width-area.width)/2;
    }
    showPurchase();
    if (focus) {
      caseTitle.focus({ preventScroll: true });
    }
  }

  function showPurchase() {
    if (!selectedCase) return;
    const current = pendingPurchase?.case === selectedCase.id;
    const anotherCase = pendingPurchase && !current;
    const opening = activeOpening?.caseId === selectedCase.id;
    const rolling = opening && Boolean(activeOpening.animation);
    const result = !opening && purchaseResult?.caseId === selectedCase.id ? purchaseResult : null;
    caseArt.hidden = false;
    openActions.hidden = false;
    reelPanel.hidden = !rolling;
    resultPanel.hidden = !result;
    resultActions.hidden = !result;skip46.hidden=!rolling||selectedCase.premium!==true;skip46.disabled=!activeOpening?.received;
    if(rolling)openCaseExperience46("rolling",Number(pendingPurchase?.count||quantity),selectedCase.name);
    if(result){
      const special=(result.results||[result]).filter(x=>casePetSpecial46(x.pet));
      if(special.length&&rareReceipt46!==result.request46){rareReceipt46=result.request46;rareEntries46=special;rareDone46=false;showRareCase46(result,0)}
      if(special.length&&!rareDone46){resultPanel.hidden=true;resultActions.hidden=false}
      else{rareStage46.hidden=true;againButton.disabled=false;againButton.textContent="Забрать";openCaseExperience46("result",result.results?.length||1,"Результат ×"+(result.results?.length||1))}
    }else if(!rolling&&experience46.open){experience46.close();openButton.focus({preventScroll:true})}
    const n=Number(pendingPurchase?.count||quantity);
    const full = (inventoryFull || inventoryUsage46&&inventoryUsage46[1]-inventoryUsage46[0]<n) && !current;
    root.querySelector("#cases-opening-capacity46").textContent = inventoryUsage46?inventoryUsage46.join(" / "):full?"Склад заполнен":"Склад";
    openButton.disabled = purchaseBusy || warehouse.isMutating() || upgrade.isMutating() || contract.isMutating() || Boolean(anotherCase) || full;
    fastButton.disabled = openButton.disabled;
    const premium=selectedCase.premium===true,locked=purchaseBusy||Boolean(pendingPurchase);
    quantitySelect.hidden=!premium;premiumGate.hidden=premium;speedRow.hidden=!premium;
    quantitySelect.disabled=locked;premiumGate.disabled=locked;speedSelect.disabled=locked;
    quantitySelect.value=String(n);speedSelect.value=(pendingPurchase?pendingPurchase.fast:openingSpeed46==="fast")?"fast":"normal";
    openPrice.textContent=(BigInt(selectedCase.cost)*BigInt(n)).toLocaleString("ru-RU");
    fastButton.textContent = selectedCase.premium !== true ? "Быстро открыть · Premium" : "Быстро открыть";
    openLabel.textContent = current ? (purchaseBusy ? "Открываем…" : "Повторить запрос") : "Открыть ×"+n;
    let message = purchaseMessage?.caseId === selectedCase.id ? purchaseMessage.text : "";
    if (opening) {
      message = "Открываем кейс…";
    } else if (full) {
      message = fullMessage;
    } else if (anotherCase) {
      const earlier = casesById.get(pendingPurchase.case);
      message = earlier ? `Сначала завершите открытие кейса «${earlier.name}».` : "Сначала завершите предыдущее открытие.";
    } else if (current && !purchaseBusy && !message) {
      message = "Уточните результат предыдущего открытия.";
    }
    openStatus.textContent = message;
    openStatus.hidden = !message;

    batchList.hidden=!result;
    resultPanel.toggleAttribute("data-batch46",(result?.results?.length||1)>1);
    resultPanel.toggleAttribute("data-rare-summary46",Boolean(result&&rareDone46));
    if (result) {
      if(batchList.dataset.renderedFor46!==String(result.request46)){
        batchList.dataset.renderedFor46=String(result.request46);
        batchList.replaceChildren(...(result.results?.length?result.results:[result]).map((item,i)=>{
          const row=document.createElement("article"),name=document.createElement("b"),meta=document.createElement("small"),art=renderReelCard(item.pet),income=document.createElement("span");
          row.className="caseBatchItem46";row.dataset.rarity=item.pet.rarity;row.dataset.resultIndex46=String(i);
          art.className="caseBatchArt46";art.querySelector(".caseReelPetLabel46")?.remove();
          showPetArt(art,item.pet,item.pet.key==="stellochka"&&result.sprite?"data:image/webp;base64,"+result.sprite:undefined,{hidden:false,size:42,framed:false});
          name.textContent=caseDisplayName46(item.pet.name);meta.textContent="★".repeat(item.pet.stars)+" · "+(item.recycled?"Разобран":item.pet.rarity_name);
          income.className="caseBatchIncome46";income.textContent=item.recycled?"":"+"+item.income;
          row.append(art,name,meta,income);return row;
        }));
      }
      const {pet,income,sale_price:salePrice}=featuredCaseEntry46(result),sprite=result.sprite;
      resultPanel.style.setProperty("--case-reveal-pace46",result.fast?".35s":"1s");
      if(!rareEntries46.length)caseStarSounds46(result);
      resultPanel.dataset.rarity=pet.rarity;resultPanel.toggleAttribute("data-fast",result.fast);
      resultName.textContent=caseDisplayName46(pet.name);
      if(resultRarity.dataset.starsFor!==String(result.request46)){resultRarity.textContent=pet.rarity_name;resultRarity.dataset.starsFor=String(result.request46);resultRarity.append(caseStars46(pet,result.fast))}
      resultIncome.textContent=income;resultSalePrice.textContent=salePrice;
      showPetArt(featuredReward46,pet,pet.key==="stellochka"&&sprite?"data:image/webp;base64,"+sprite:undefined,{hidden:false,size:152,framed:true});
    }
  }

  async function purchase(fast = false) {
    if (!pending || !selectedCase || (fast && !pendingPurchase && selectedCase.premium !== true) || purchaseBusy || warehouse.isMutating() || upgrade.isMutating() || contract.isMutating() ||
        (pendingPurchase && pendingPurchase.case !== selectedCase.id)) return;
    const item = selectedCase;
    const isRetry = Boolean(pendingPurchase);
    if (inventoryFull && !isRetry) return;
    const order = pendingPurchase || { case: item.id, request_id: crypto.randomUUID(), expected_price: item.cost, count:quantity, fast:Boolean(fast) };
    if(order.count>1&&item.premium!==true&&!isRetry)return;
    fast=Boolean(order.fast);
    rememberPurchase(order);
    purchaseBusy = true;
    resetResult();
    purchaseMessage = null;
    const animation = fast ? null : order.count>1 ? createCaseBatchReel46(reelPanel,order.count,item.pets,renderReelCard) : createCaseReel(reelTrack, item.pets, renderReelCard);
    const opening = { caseId: item.id, animation };
    activeOpening = opening;
    if (!fast) playSound("opening");
    showPurchase();
    try {
      let response = await openCase(order);
      if (!response.pet || typeof response.balance !== "string") throw new Error("Неполный ответ сервера");
      if(order.count>1&&(!Array.isArray(response.results)||response.results.length!==order.count||response.results.some(r=>!r?.pet?.key)))throw new Error("Invalid batch response");
      updateAccount(response);if(activeOpening===opening){opening.received=true;skip46.disabled=false;}
      const high=featuredCasePet46(response).rarity;
      if (animation) await animation.land(order.count>1?response.results:response.pet, caseRarityOrder46.indexOf(high)>=3 ? (duration) => stopCaseSound?.(duration) : undefined);
      if(response.auto_pending){const finished=await openCase({...order,finish:true});if(!Array.isArray(finished.results))throw new Error("Не получен итог авторазбора");response=finished;updateAccount(response)}
      rememberPurchase(null);
      if (activeOpening === opening) purchaseResult = { ...response, request46: performance.now(), caseId: item.id, fast };
      for(const r of response.results||[response])if(casePetSpecial46(r.pet)&&r.pet.key)discovered46.add(r.pet.key);
      if (response.sprite) secretSprite = response.sprite;
      for (const entry of casesById.values()) {
        if (entry.id === item.id && response.pity) entry.pity = response.pity;
        for (const pet of entry.pets || []) if (pet.key && (response.results||[response]).some(r=>r.pet.key===pet.key)) pet.hidden = false;
      }
      if (selectedCase?.id === item.id) {renderContents(selectedCase);renderPity46(selectedCase)}
    } catch (error) {
      if (activeOpening === opening) stopSound();
      if (error.status === 400 || error.status === 409 || (!isRetry && [401, 403].includes(error.status))) {
        rememberPurchase(null);
      }
      if (error.message === fullMessage) {
        inventoryFull = true;
        balanceVersion += 1;
      }
      purchaseMessage = {
        caseId: item.id,
        text: error.status < 500 ? error.message : "Ответ не получен. Повторите тот же запрос.",
      };
      if (error.status === 409 && pending) loadCatalogue(pending.signal);
    } finally {
      const visible = activeOpening === opening;
      if (visible) stopOpening();
      purchaseBusy = false;
      showPurchase();
      if (visible && purchaseResult) {
        const {rarity,key}=featuredCasePet46(purchaseResult);
        if(!rareEntries46.length){
          if(["legendary","mythic","secret","beyond"].includes(rarity))playSound(rarity==="secret"?"arcane":rarity);
          else if(fast||opening.skipped)playSound("opening",6.095);
        }
      }
      warehouse.reload();
      upgrade.reload();
      contract.reload();
      leaderboard.reload();
      reloadHistory();
    }
  }

  async function showAvatar(image, signal, openingId) {
    try {
      const blob = await avatar(signal, openingId);
      if (!blob || signal.aborted) return;
      const url = URL.createObjectURL(blob);
      try {
        image.src = url;
        await image.decode();
        if (!signal.aborted) image.hidden = false;
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      // При ошибке загрузки остаётся первая буква ника.
    }
  }

  function showPetArt(container, pet, source, options = {}) {
    const emoji = container.querySelector("[data-pet-emoji]");
    const image = container.querySelector("[data-pet-image]");
    if (!emoji || !image) return;
    const art = image.parentElement;
    // Result previews are reused: remove the previous animated component and stale src
    // before inserting a different specimen or hiding it again.
    const oldHost = art.querySelector(":scope > .case-relic-host46");
    const special = casePetSpecial46(pet);
    const hidden = special && (options.hidden ?? concealed46(pet));
    const spec = special && casePetArtSpec46(pet, hidden, source, secretSprite);
    const size = options.size || 98, framed = options.framed ?? false;
    if (spec && oldHost?.relicState46) {
      const old = oldHost.relicState46;
      if (old.key === spec.key && old.hidden === spec.hidden && old.source === spec.source && old.size === size && old.framed === framed) return;
    }
    oldHost?.remove();
    image.onload = null;
    image.removeAttribute("src");
    image.toggleAttribute("data-tall-sprite", pet.key === "fat_oleg" || pet.key === "hermes");
    image.dataset.kind46 = "";
    emoji.textContent = pet.emoji || "";
    emoji.hidden = false;
    image.hidden = true;
    if (special) {
      if (!hidden && pet.key) discovered46.add(pet.key);
      const {key} = spec;
      const helper = window.MalfoidRelic46;
      emoji.textContent = spec.hidden ? "?" : pet.emoji || "";
      if (helper?.art) {
        const host = document.createElement("span");
        host.className = "case-relic-host46";
        host.toggleAttribute("data-locked46", spec.hidden);
        // Never attach a raw rare-species asset to a locked component.
        const component = helper.art(key, { source: spec.source, hidden: spec.hidden, size, framed });
        if (component?.nodeType) {
          host.relicState46 = { ...spec, size, framed };
          host.append(component);
          emoji.hidden = true;
          art.append(host);
          return;
        }
      }
      // Safe fallback if the optional art component is unavailable. Locked paths only.
      source = spec.hidden ? `static/${key === "onyx" ? "shadow21.png" : key === "huang" ? "shadow22.png" : "secret-pet-silhouette.webp"}` : spec.source;
    } else if (source === undefined) {
      source = illustratedPets.has(pet.key) ? `static/pets/${pet.key}.webp` : null;
    }
    if (!source) return;
    image.onload = () => {
      emoji.hidden = true;
      image.hidden = false;
    };
    image.src = source;
  }

  function showHistoryArt(container, pet) {
    const hidden = concealed46(pet);
    container.toggleAttribute("data-secret", hidden && pet.rarity === "secret");
    showPetArt(container, pet, undefined, { hidden, size: 33, framed: false });
  }

  function historyPetName46(pet) {
    return concealed46(pet) ? `${pet.rarity_name || (pet.rarity === "beyond" ? "Запредельный" : "Секретный")} питомец` : pet.name;
  }
  function historyVisual46(opening) {
    const spec = pet => pet ? [pet.key, historyPetName46(pet), concealed46(pet), pet.key === "stellochka" && Boolean(secretSprite)] : null;
    return JSON.stringify([spec(opening.pet), spec(opening.upgrade?.source)]);
  }

  function renderHistoryUpgrade(row, opening) {
    const { source, won } = opening.upgrade;
    row.dataset.upgrade = won ? "won" : "lost";
    const outcome = won ? "Апгрейд удачный" : "Апгрейд неудачный";
    row.querySelector(".case-opening-chest").hidden = true;
    const art = row.querySelector("[data-history-source]");
    const pet = source || { name: "Питомец", emoji: "?" };
    art.title = historyPetName46(pet);
    art.hidden = false;
    showHistoryArt(art, pet);
    return `${historyPetName46(pet)} → ${historyPetName46(opening.pet)}. ${outcome}.`;
  }

  function renderHistory(openings, signal) {
    const displayedIds = [...historyRows.keys()];
    if (openings.length === displayedIds.length && openings.every((item, index) => item.id === displayedIds[index] && historyRows.get(item.id)?.dataset.art46 === historyVisual46(item))) return;
    const nextRows = new Map();
    for (const opening of openings) {
      let row = historyRows.get(opening.id);
      const artKey = historyVisual46(opening);
      if (!row || row.dataset.art46 !== artKey) {
        row = openingTemplate.content.firstElementChild.cloneNode(true);
        row.dataset.art46 = artKey;
        row.dataset.rarity = opening.pet.rarity;
        row.toggleAttribute("data-me", opening.me === true);
        const nameEl = row.querySelector(".case-opening-name");
        nameEl.textContent = opening.me ? `${opening.name} · вы` : opening.name;
        nameEl.title = opening.name;
        row.querySelector(".case-opening-initial").textContent = firstLetter(opening.name);
        let label;
        if (opening.upgrade) {
          label = renderHistoryUpgrade(row, opening);
        } else {
          const chest = row.querySelector(".case-opening-chest");
          const caseName = opening.case_name ? `Кейс «${opening.case_name}»` : "Кейс";
          chest.title = caseName;
          if (opening.case_key) chest.dataset.case = opening.case_key;
          label = `${caseName} → ${historyPetName46(opening.pet)}`;
        }
        const target = row.querySelector("[data-history-target]");
        if (opening.upgrade) target.title = historyPetName46(opening.pet);
        showHistoryArt(target, opening.pet);
        row.querySelector(".case-opening-pet").setAttribute("aria-label", label);
        showAvatar(row.querySelector(".case-opening-avatar img"), signal, opening.id);
      }
      nextRows.set(opening.id, row);
    }
    historyList.replaceChildren(...nextRows.values());
    historyRows = nextRows;
  }

  async function refreshHistory(signal) {
    clearTimeout(historyTimer);
    const read = ++historyRead;
    try {
      const { openings } = await history(signal);
      if (signal.aborted || read !== historyRead) return;
      const visible = openings.filter((event) =>
        !event.me || historyRows.has(event.id) || !(event.upgrade ? upgrade.isMutating() : purchaseBusy));
      renderHistory(visible, signal);
      historyStatus.textContent = "Пока нет открытий и апгрейдов.";
      historyStatus.hidden = visible.length > 0;
    } catch {
      if (signal.aborted || read !== historyRead) return;
      historyStatus.textContent = "Не удалось загрузить историю.";
      historyStatus.hidden = false;
    }
    historyTimer = setTimeout(() => refreshHistory(signal), 10000);
  }

  function reloadHistory() {
    if (pending) void refreshHistory(pending.signal);
  }

  function hide() {
    pending?.abort();
    pending = null;
    clearTimeout(historyTimer);
    historyRows.clear();
    historyList.replaceChildren();
    showCatalogueScreen();
  }

  async function loadCatalogue(signal) {
    const version = balanceVersion;
    retry.hidden = true;
    status.hidden = grid.hasChildNodes();
    status.textContent = "Загружаем каталог…";
    try {
      const data = await catalogue(signal);
      if (signal.aborted) return;
      for (const group of data.cases || []) for (const pet of group.pets || []) {
        if (pet.key && casePetSpecial46(pet) && pet.hidden === false) discovered46.add(pet.key);
      }
      if (data.secret_unlocked && (discovered46.has("stellochka") || activeOpening?.caseId !== "secret")) {
        discovered46.add("stellochka");
        secretSprite = data.secret_sprite || secretSprite;
      }
      showCatalogue(data.cases);
      // Any public history response that arrived before the authenticated catalogue
      // can now be re-rendered with the correct per-specimen permission.
      reloadHistory();
      refreshCollection();
      showName(data.name);
      updateAccount(data, version);
      const updated = selectedCase && casesById.get(selectedCase.id);
      if (updated?.pets && updated.cost) showCase(updated);
      else if (!cataloguePanel.hidden && !selectedCase) {
        const first = data.cases.find(item=>item.id===lastChosenCase46 && item.pets?.length && item.cost)||data.cases.find(item=>item.id==="archive" && item.pets?.length && item.cost);
        if (first) showCase(first);
      }
      status.hidden = true;
      if (avatarEl.hidden) await showAvatar(avatarEl, signal);
    } catch (error) {
      if (signal.aborted) return;
      status.textContent = error.message;
      status.hidden = false;
      retry.hidden = false;
    }
  }

  function show() {
    hide();
    window.GameAudio?.prepareCaseSounds();
    pending = new AbortController();
    const { signal } = pending;
    historyStatus.textContent = "Загружаем историю…";
    historyStatus.hidden = false;
    balance.textContent = "—";
    refreshHistory(signal);
    loadCatalogue(signal);
  }

  function disconnect(reason) {
    hide();
    balance.textContent = "—";
    avatarEl.hidden = true;
    showName("Игрок Discord");
    status.textContent = reason;
    status.hidden = false;
    historyStatus.hidden = true;
    retry.hidden = true;
  }

  showName(name);
  retry.addEventListener("click", () => { if (pending) loadCatalogue(pending.signal); });
  casesHome.addEventListener("click", (event) => {
    event.preventDefault();
    const item=casesById.get(lastChosenCase46)||casesById.get("archive");
    if(item?.pets?.length&&item.cost)showCase(item,true);else showCatalogueScreen(true);
  });
  warehouseTab.addEventListener("click", showWarehouse);
  upgradeTab.addEventListener("click", showUpgrade);
  contractTab.addEventListener("click", showContract);
  leaderboardTab.addEventListener("click", showLeaderboard);
  tradesTab.addEventListener("click", () => {
    showSection(tradesPanel, tradesTitle, tradesTab);
    trades.show();
    root.querySelector(".collectionTitle46").focus({preventScroll:true});
  });
  root.querySelector("#cases-back").addEventListener("click", () => showCatalogueScreen(true));
  root.querySelector("#cases-result-back").addEventListener("click", () => showCatalogueScreen(true));
  function casePremium46(desiredCount=null){
    const library=document.getElementById("game-lobby")?.library,caseId=selectedCase?.id;
    library?.openPremium?.(async()=>{if(pending&&!pending.signal.aborted){await loadCatalogue(pending.signal);if(selectedCase?.id===caseId&&selectedCase.premium===true&&desiredCount){quantity=desiredCount;showPurchase()}}})
  }
  function confirmOpening46(fast=false){
    if(purchaseBusy||!selectedCase)return;if(pendingPurchase)return purchase(Boolean(pendingPurchase.fast));
    if((fast||quantity>1)&&selectedCase.premium!==true)return casePremium46();
    const item=selectedCase,n=quantity,dialog=document.createElement("dialog");dialog.className="caseConfirm46";
    const title=document.createElement("h2");title.textContent="Открыть "+item.name+" ×"+n+"?";
    const desc=document.createElement("p");desc.textContent="Будет списано "+(BigInt(item.cost)*BigInt(n)).toLocaleString("ru-RU")+" монет. "+(inventoryUsage46?"На складе останется "+(inventoryUsage46[1]-inventoryUsage46[0]-n)+" свободных мест.":"");
    const actions=document.createElement("div"),cancel=document.createElement("button"),yes=document.createElement("button");cancel.type=yes.type="button";cancel.textContent="Отмена";yes.textContent="Подтвердить";yes.className="case-open-button";cancel.onclick=()=>dialog.close();yes.onclick=()=>{dialog.close();if(selectedCase?.id===item.id&&quantity===n)void purchase(fast)};actions.append(cancel,yes);dialog.append(title,desc,actions);dialog.addEventListener("close",()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();cancel.focus();
  }
  premiumGate.addEventListener("click",()=>casePremium46(10));
  quantitySelect.addEventListener("change",()=>{if(selectedCase?.premium===true){quantity=Number(quantitySelect.value);showPurchase()}else casePremium46()});
  speedSelect.addEventListener("change",()=>{if(selectedCase?.premium===true){openingSpeed46=speedSelect.value;showPurchase()}else casePremium46()});
  openButton.addEventListener("click", () => confirmOpening46(openingSpeed46==="fast"));
  againButton.addEventListener("click",()=>{
    if(!purchaseResult)return;
    if(!rareDone46&&rareEntries46.length){
      if(rareIndex46+1<rareEntries46.length){starTimers46.forEach(clearTimeout);starTimers46=[];starVoices46.forEach(stop=>stop?.());starVoices46=[];showRareCase46(purchaseResult,rareIndex46+1);return}
      if((purchaseResult.results?.length||1)>1){stopRareCase46();rareDone46=true;showPurchase();return}
    }
    dismissCaseExperience46();
  });
  fastButton.addEventListener("click", () => confirmOpening46(true));
  root.querySelector(".caseProfileButton46")?.addEventListener("click",()=>document.querySelector("#game-lobby .arc-user")?.click());
  root.querySelector(".caseAlerts46")?.addEventListener("click",()=>document.querySelector("#game-lobby .arc-alerts")?.click());
  const personalHistoryButton46=root.querySelector("[data-case-history]");
  if(personalHistoryButton46){personalHistoryButton46.textContent="Мои открытия";personalHistoryButton46.className="casePersonalHistoryLink46";root.querySelector("#cases-history-title")?.after(personalHistoryButton46)}
  root.querySelector(".caseTools46")?.remove();
  root.querySelector("[data-case-history]")?.addEventListener("click",async()=>{
    const library=document.getElementById("game-lobby")?.library;if(!library?.dialog||!pending)return;const box=library.dialog("Мои открытия");box.classList.add("casePersonalHistory46");const content=document.createElement("div");content.textContent="Загружаем историю…";box.append(content);
    try{const data=await history(pending.signal),personal=data.personal;if(!box.isConnected)return;content.replaceChildren();if(!personal){content.textContent="Личная история пока недоступна.";return}
      const summary=document.createElement("div");summary.className="casePersonalSummary46";const total=document.createElement("b");total.textContent="Всего открытий · "+Number(personal.total||0).toLocaleString("ru-RU");summary.append(total);if(personal.stats){const stats=document.createElement("small");stats.textContent="Особые · "+personal.stats.rare+" · Известные расходы · "+BigInt(personal.stats.spent||0).toLocaleString("ru-RU")+" монет ("+personal.stats.priced+" открытий)";summary.append(stats)}else{const p=document.createElement("small");p.textContent="Подробная статистика доступна в Premium.";summary.append(p)}content.append(summary);
      for(const item of personal.entries||[]){if(!item.pet)continue;const row=document.createElement("div"),art=document.createElement("div"),text=document.createElement("div"),name=document.createElement("b"),meta=document.createElement("small");row.className="casePersonalRow46";art.innerHTML='<span data-pet-emoji></span><img alt="" data-pet-image hidden>';showPetArt(art,item.pet,item.pet.key==="stellochka"&&secretSprite?"data:image/webp;base64,"+secretSprite:undefined,{hidden:concealed46(item.pet),size:52});name.textContent=historyPetName46(item.pet);meta.textContent=(item.case_name||"Кейс")+(item.at?" · "+new Date(item.at*1000).toLocaleString("ru-RU"):"");text.append(name,meta);row.append(art,text);content.append(row)}
      if(!personal.entries?.length){const empty=document.createElement("p");empty.textContent="Здесь появятся ваши открытия.";content.append(empty)}
    }catch{if(box.isConnected)content.textContent="Не удалось загрузить историю. Попробуйте ещё раз."}
  });

  secretVideo.addEventListener("ended", stopSecretVideo);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopCaseEffects();
  });
  return { show, hide, disconnect };
}
