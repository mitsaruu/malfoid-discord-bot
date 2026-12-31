"use strict";

// A public showcase can only fetch the member selected by the user.
function publicProfileRequest46(target){
  if(typeof target!=="string"||!/^[1-9][0-9]{0,18}$/.test(target)||BigInt(target)>9223372036854775807n)return null;
  return {studio:"visit",target};
}

// Reference tab motion fallback: preserve the DOM and glide only the active pill.
// Applied to single-selection sibling buttons, including newly mounted service screens.
function installSharedTabMotion46(doc){
  if(!doc||doc.__tabMotion46)return;
  doc.__tabMotion46=true;
  const win=doc.defaultView;
  const motionOff=()=>{let parentReduced=false;try{parentReduced=!!win.parent.gameReduced}catch{}return win.matchMedia('(prefers-reduced-motion: reduce)').matches||win.gameReduced||parentReduced};
  const selected='[aria-pressed="true"],[aria-selected="true"],[aria-current="page"]';
  const tabLike='nav,[role=tablist],[class*=Tabs],[class*=tabs],.chips,.strip,.ex-group';
  const selection=group=>{const peers=buttons(group),semantic=peers.filter(e=>e.matches(selected));return semantic.length?semantic:group.matches(tabLike)?peers.filter(e=>e.matches('.current,.active,.sel,.selected,.primary')):[]};
  const buttons=group=>Array.from(group.children).filter(e=>e.matches('button,[role=tab],a[href]'));
  doc.addEventListener('click',event=>{
    const clicked=event.target.closest?.('button,[role=tab],a[href]');
    const group=clicked?.parentElement;
    if(!group||clicked.disabled||clicked.closest('.m46folio,.activity-navigation')||group.matches('.m46 .taskTabs46,.m46 .financeTabs46'))return;
    const collection=group.matches('.cases-nav,.collectionNav46');
    if(motionOff()&&!collection)return;
    const priorScroll=group.scrollLeft||0;
    const peers=buttons(group),active=selection(group);
    if(peers.length<2||active.length!==1||active[0]===clicked)return;
    const old=active[0],before=old.getBoundingClientRect();
    if(!before.width||!before.height)return;
    const ink=win.getComputedStyle(old).backgroundColor,index=peers.indexOf(clicked),key=clicked.getAttribute('data-a')||clicked.getAttribute('data-lib-tab')||clicked.getAttribute('data-tab')||clicked.value||clicked.innerText.trim();
    const groupSelector=group.id?'#'+win.CSS.escape(group.id):group.matches(tabLike)&&group.classList.length?'.'+win.CSS.escape(group.classList[0]):null;
    let tries=0;
    function after(){
      const host=collection?[...doc.querySelectorAll('.cases-nav,.collectionNav46')].find(e=>e.getClientRects().length):group.isConnected?group:groupSelector?[...doc.querySelectorAll(groupSelector)].find(e=>e.getClientRects().length):null;
      if(!host){if(collection&&++tries<60)win.requestAnimationFrame(after);return;}
      const next=selection(host),target=next[0];
      const targetKey=target&&(target.getAttribute('data-a')||target.getAttribute('data-lib-tab')||target.getAttribute('data-tab')||target.value||target.innerText.trim());
      if(next.length!==1||!(target===clicked||(targetKey===key&&(collection||buttons(host).indexOf(target)===index)))){if(++tries<(collection?60:4))win.requestAnimationFrame(after);return;}
      if(collection&&host!==group){
        host.scrollLeft=priorScroll;
        const bar=host.getBoundingClientRect(),pill=target.getBoundingClientRect();
        if(pill.left<bar.left+3||pill.right>bar.right-3)
          host.scrollLeft+=pill.left-bar.left-(host.clientWidth-pill.width)/2;
      }
      if(motionOff()||target.classList.contains('slidingMark46')||host.querySelector('.caseTabMarker46'))return;
      const rect=target.getBoundingClientRect();if(!rect.width||!rect.height)return;
      host.querySelectorAll('.sharedSlide46').forEach(e=>e.classList.remove('sharedSlide46','sharedUnderline46'));
      target.style.setProperty('--sharedFrom46',`translate(${before.left-rect.left}px,${before.top-rect.top}px) scale(${before.width/rect.width},${before.height/rect.height})`);
      const underline=ink==='rgba(0, 0, 0, 0)'&&host.matches('nav:not(#pm-nav),.wardrobeTabs46');
      target.style.setProperty('--sharedInk46',ink==='rgba(0, 0, 0, 0)'?(underline?'#a6e2c2':'#294637'):ink);
      target.classList.remove('sharedSlide46','sharedUnderline46');void target.offsetWidth;target.classList.add('sharedSlide46');if(underline)target.classList.add('sharedUnderline46');
      const run=target.__sharedSlideRun46=(target.__sharedSlideRun46||0)+1;
      const done=()=>{if(target.__sharedSlideRun46===run)target.classList.remove('sharedSlide46','sharedUnderline46')};
      target.addEventListener('animationend',e=>{if(e.animationName==='sharedTabGlide46')done()},{once:true});
      win.setTimeout(done,360);
    }
    win.requestAnimationFrame(after);
  },true);
}
if(typeof document!=='undefined')installSharedTabMotion46(document);

function wordGameName(lang) {
  return lang==='en'?'5 Letters':lang==='de'?'5 Buchstaben':'5 Букв';
}

// Keep only public lobby details and the viewer's own progress, never cards.
function gameLobbySummary(snapshots,now=Date.now()){
  const rooms=[],games=[];
  const amount=n=>Number(n).toLocaleString('ru-RU');
  function addRoom(game,t,players,max,price,until){
    if(!players.length||players.length>=max)return;
    rooms.push({game,id:t.id,price,max,n:players.length,until,mode:'online',
      players:players.map(p=>p.name||'Игрок')});
  }
  for(const {game,mode,data,at} of snapshots){
    const t=data.table;
    if(game==='mines'){
      if(data.round?.status==='active')games.push({game,details:'Открыто клеток · '+data.round.safe_count});
    }else if(game==='words'){
      const me=data.players?.find(player=>player.me);
      if(me&&!me.finished&&me.marks.length)games.push({game,details:wordGameName(data.lang)+' · '+me.marks.length+' из 6'});
    }else if(game==='durak'){
      const r=data.room;
      if(mode==='solo'){
        if(data.game?.status==='playing')games.push({game,mode,details:'Карт в руке · '+data.game.hand.length});
      }else if(r){
        if(['playing','waiting'].includes(r.status))games.push({game,mode,id:r.id,
          turn:r.game?.turn===data.you&&!!data.you,details:r.status==='waiting'?'Ожидание игроков':'Онлайн · '+r.players.length+' за столом'});
      }else for(const room of data.rooms||[]){
        addRoom(game,room,room.players,room.capacity,(room.mode==='transfer'?'Переводной':'Подкидной')+
          (room.stake?' · '+amount(room.stake)+' мон.':' · бесплатно'));
      }
    }else if(t){
      const poker=game==='poker',waiting=(poker?t.status:t.phase)==='lobby';
      if(!waiting&&(poker?t.status:t.phase)!=='playing')continue;
      const until=t.remaining_ms==null?null:at+t.remaining_ms;
      if(until!=null&&until<=now)continue;
      const players=poker?t.seats:t.players;
      const seated=poker?Number.isInteger(t.you)&&!!players[t.you]:players.some(p=>p.id===data.user_id);
      if(seated){
        const turn=!waiting&&(poker?t.you===t.actor:t.current_user===data.user_id);
        games.push({game,mode,id:t.id,turn,until,details:waiting?'Ожидание игроков':
          mode==='online'?'Онлайн · '+players.length+' за столом':poker?'Холдем · 1 на 1':'Против Малфоид'});
      }else if(waiting&&mode==='online'){
        addRoom(game,t,players,poker?data.max_seats:data.max_players,
          poker?'Взнос от '+amount(data.min_buy_in):'Ставка от '+amount(data.min_bet),until);
      }
    }
  }
  games.sort((a,b)=>Number(!!b.turn)-Number(!!a.turn)||(a.until??Infinity)-(b.until??Infinity));
  return {rooms,games};
}


function createGameLibrary({root,profile,api,guild,navLinks,launch}) {
  const paths={
    lobby:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    cases:'M7 14q5-9 10 0c5 6-1 7-5 5-4 2-10 1-5-5Z M5 10a1.6 2 0 1 1-3 0 1.6 2 0 1 1 3 0 M10 6a1.6 2 0 1 1-3 0 1.6 2 0 1 1 3 0 M17 6a1.6 2 0 1 1-3 0 1.6 2 0 1 1 3 0 M22 10a1.6 2 0 1 1-3 0 1.6 2 0 1 1 3 0',
    words:'M4 20 11 4h2l7 16M7 14h10',
    rocket:'M7 13Q11 3 21 3q0 10-10 14z M8 11 3 10l4-4 5-1M13 16l1 5 4-4 1-5 M6 16l-3 5 5-3 M16 8h.1',
    mines:'M2 9l5-6h10l5 6-10 12zM2 9h20M12 21 8 9l4-6 4 6-4 12',
    poker:'M12 3C10 6 3 10 3 14s6 6 9 2c3 4 9 2 9-2S14 6 12 3z M12 16v5m-3 0h6',
    durak:'M7 7h12v14H7z M5 17 2 5l12-3 .5 2 M13 11l2 3-2 3-2-3z',
    slots:'M2 6h20v13H2zM9 6v13m6-13v13M5 11h1l-1 3m6-3h1l-1 3m6-3h1l-1 3',
    blackjack:'M4 3h16v18H4z M8 15l4-8 4 8 M10 13h4',
    roulette:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 2v5m0 10v5M2 12h5m10 0h5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    coinflip:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M9 15V9l3 4 3-4v6',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
    star:'M12 2l3 6.4 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1z',
    bell:'M4 17q2-3 2-8a6 6 0 0 1 12 0q0 5 2 8zM10 20q2 3 4 0',
    tune:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zM12 15h4v4h-4z',
    next:'M5 12h14m-6-6 6 6-6 6', close:'M6 6l12 12M6 18 18 6'
  };
  function icon(key){
    return '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
  }
  function el(tag,cls,text){
    const item=document.createElement(tag);item.className=cls;
    if(text!=null)item.textContent=text;
    return item;
  }
  function button(cls,text,run){
    const b=el('button',cls,text);b.type='button';b.onclick=run;return b;
  }
  const who=profile?.name||'Игрок';
  const storage='malfoid:games:'+guild+':'+profile?.id;
  let prefs={recent:[],stars:[],log:[],unfinished:{},pets:[],themes:{},days:{}};
  try{Object.assign(prefs,JSON.parse(localStorage.getItem(storage)))}catch{}
  if(window.dealerPreview)prefs.unfinished={};
  const save=()=>{try{localStorage.setItem(storage,JSON.stringify(prefs))}catch{}};
  const go=k=>navLinks.find(b=>b.dataset.game===k)?.click();
  const money=n=>Number(n).toLocaleString('ru-RU');
  const names={},cards={},counters={},stars={};
  const catalog=root.querySelector('.game-catalog');
  const original=[...catalog.children];
  for(const b of navLinks){
    if(paths[b.dataset.game])b.querySelector('span').innerHTML=icon(b.dataset.game);
  }
  const groups={cases:'Коллекция',words:'Головоломка',rocket:'Аркада',mines:'Аркада',poker:'Карты',blackjack:'Карты',durak:'Карты',roulette:'Казино',slots:'Казино',coinflip:'Аркада'};
  const order=['cases','rocket','words','mines','poker','durak','slots','blackjack','roulette','coinflip'];
  prefs.stars=prefs.stars.filter(k=>order.includes(k));
  prefs.recent=prefs.recent.filter(k=>order.includes(k));
  paths.gear='M10 2h4l.6 2.4 2 .9 2.2-1.1 2.5 3.2-1.5 2 .4 2.1 2.1 1.4-1.2 4-2.7.1-1.5 1.5.1 2.3-3.8 1.2-1.6-2h-1.8l-1.7 1.1-3.2-2 .4-2.6-1-1.6-2.4-.7V10l2.4-.8 1-1.9-.4-2.3 3.2-2L10 4Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0';
  paths.people='M15 20v-1a6 6 0 0 0-12 0v1M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M16 4a3 3 0 0 1 0 6M18 14q4 1 4 6';
  paths.down='M6 9l6 6 6-6';
  root.innerHTML=`
    <header class="arc-top">
      <div class="arc-intro"><h1 tabindex="-1"></h1></div>
      <label class="arc-search">${icon('search')}<input type="search" autocomplete="off" aria-label="Найти игру" placeholder="Найти игру"><kbd>/</kbd></label>
      <div class="winterHome46"></div>
      <div class="arc-account">
        <button aria-label="Настройки" title="Настройки игр" class="arc-options">${icon('gear')}</button>
        <button aria-label="Уведомления" title="Уведомления" class="arc-alerts">${icon('bell')}</button>
        <button class="arc-user" aria-label="Профиль игрока"><span><strong>—</strong><small>Профиль</small></span><i></i></button>
      </div>
    </header>
    <div class="arc-feature">
      <section class="arc-story">
        <small></small><h2></h2><p></p><button class="arc-start"><span></span>${icon('next')}</button>
      </section>
      <aside class="v-rooms">
        <button class="v-room-head" aria-expanded="false" aria-controls="v-list">${icon('poker')}Открытые столы <span>…</span>${icon('down')}</button>
        <div id="v-list"><div class="v-items"></div></div>
      </aside>
    </div>
    <section class="v-shortcuts">
      <header><h2>Быстрый доступ</h2><nav aria-label="Быстрый доступ"><button>Избранное</button><button>Недавние</button></nav>
      <div class="v-arrows"><button aria-label="Прокрутить влево">${icon('next')}</button><button aria-label="Прокрутить вправо">${icon('next')}</button></div></header>
      <div class="v-strip"></div>
    </section>
    <div class="arc-tools"><h2>Все игры</h2><nav aria-label="Фильтр игр"></nav></div>
    <div class="arc-grid"></div><section class="arc-empty" role="status"><h3>Ничего не найдено</h3><p>Попробуйте другое название или категорию.</p><button class="v-link">Сбросить поиск</button></section>
`;
  const find=s=>root.querySelector(s);
  find('h1').textContent='Привет, '+who;
  const portrait=find('.arc-user i');
  portrait.textContent=who[0].toUpperCase();portrait.dataset.username46=who;
  profile?.avatar?.().then(blob=>{
    if(!blob)return;
    const img=el('img','');img.alt='';img.src=URL.createObjectURL(blob);
    // The shared header mirrors reuse the avatar URL; keep it valid until document teardown.
    portrait.replaceChildren(img);
  }).catch(()=>{});
  let selected='Все',now,stats={},incoming=0,tab=prefs.stars.length?0:1;
  let incomingFromPing=false;
  function updateIncoming(count){if(!Number.isFinite(count)||count<0)return;incoming=count;find('.arc-alerts').classList.toggle('unread',incoming>0||!!prefs.unread||games.some(g=>g.turn));}
  document.addEventListener('malfoid:trade-attention',e=>{incomingFromPing=true;updateIncoming(e.detail)});
  let quickKey='',heroKey='',tableKey='';
  const search=find('.arc-search input'),strip=find('.v-strip'),head=find('.v-room-head');
  const small=matchMedia('(max-width:980px)');
  const toggleRooms=open=>{head.setAttribute('aria-expanded',String(open));head.disabled=false;find('#v-list').inert=!open};
  head.onclick=()=>{prefs.showRooms=head.getAttribute('aria-expanded')!=='true';toggleRooms(prefs.showRooms);save()};
  toggleRooms(!small.matches);
  const tabs=[...find('.v-shortcuts nav').children];
  tabs.forEach((b,i)=>b.onclick=()=>{tab=i;refresh()});
  const arrows=find('.v-arrows');
  function arrowState(){
    arrows.hidden=strip.scrollWidth<=strip.clientWidth+3;
    arrows.firstElementChild.disabled=strip.scrollLeft<2;
    arrows.lastElementChild.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-3;
  }
  new ResizeObserver(arrowState).observe(strip);
  strip.onscroll=arrowState;
  [...arrows.children].forEach((b,i)=>b.onclick=()=>strip.scrollBy({left:(i?1:-1)*strip.clientWidth*.76,behavior:window.gameReduced?'instant':'smooth'}));
  function pop(node){
    if(window.gameReduced||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    node.animate([{opacity:.18,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:270,easing:'ease-out'});
  }
  function roomDetail(room){
    const modal=dialog(names[room.game]);
    modal.classList.add('v-detail');
    const banner=el('div','v-crop');
    banner.append(picture(room.game));
    modal.append(banner,el('div','arc-line',room.price+' · '+room.n+' из '+room.max+' мест занято'));
    const players=el('div','v-players');
    for(const person of room.players){
      const badge=el('span','',person);
      badge.prepend(el('b','',person[0]));players.append(badge);
    }
    modal.append(players,el('p','','Переход не списывает монеты. Подтвердите участие за столом.'));
    modal.append(button('arc-start','Перейти к столу →',()=>{modal.close();openTable(room)}));
  }
  // Catalogue art from v32. Featured banners use their own 3-column sheet.
  function classicPicture(k){
    const art=el('i','v-img classic-cover');
    art.dataset.art=k;
    const i=['words','rocket','mines','poker','slots','blackjack','roulette','coinflip'].indexOf(k);
    if(i>=0){
      art.style.setProperty('--xx',(i%2)*100+'%');
      art.style.setProperty('--yy',Math.floor(i/2)*100/3+'%');
    }else if(k==='durak'){
      art.setAttribute('aria-hidden','true');
      art.innerHTML='<b>9♥</b><b>Q♣</b><b>A♦</b>';
      art.style.background='url("static/durak46.svg") center/cover no-repeat';
    }
    return art;
  }
  function picture(k){
    const i=k==='cat'?10:order.indexOf(k);
    const art=el('i','v-img');
    art.style.setProperty('--xx',(i%3)*50+'%');
    art.style.setProperty('--yy',Math.floor(i/3)*100/3+'%');
    return art;
  }
  for(const title of ['Все','Избранное','Карты','Аркады','Казино']){
    const b=button('',title,()=>{selected=title;refresh();pop(find('.arc-grid'))});
    if(title==='Избранное'){
      b.className='v-favorites';
      b.setAttribute('aria-label',title);
      b.innerHTML=icon('star')+'<span>Избранное</span>';
    }
    find('.arc-tools nav').append(b);
  }
  for(const b of original){
    const k=b.dataset.game;
    names[k]=b.querySelector('strong').textContent;
    b.classList.remove('game-card-feature');
    const card=cards[k]=el('article','arc-tile');
    card.dataset.id=k;card.style.setProperty('--i',order.indexOf(k));
    b.title=b.querySelector('small').textContent;
    const label=b.querySelector('.game-card-info');
    label.replaceChildren(label.querySelector('strong'),counters[k]=el('small','arc-count',groups[k]));
    b.querySelector('.game-cover').replaceChildren(classicPicture(k));
    const star=stars[k]=button('arc-star','',()=>{
      prefs.stars=prefs.stars.includes(k)?prefs.stars.filter(v=>v!==k):[k,...prefs.stars];
      if(prefs.stars.includes(k))tab=0;
      void root.library?.player?.sync({kind:'stars',item:k,on:prefs.stars.includes(k)});
      save();refresh();
      if(!window.gameReduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches)star.querySelector('svg').animate([{transform:'scale(.7)'},{transform:'scale(1.33) rotate(-12deg)'},{transform:'none'}],{duration:320});
    });
    star.innerHTML=icon('star');
    card.append(b,star);
  }
  find('.arc-grid').append(...order.map(k=>cards[k]));
  function quick(k){
    const b=button('v-quick','',()=>go(k));
    const crop=el('span','v-crop');crop.append(classicPicture(k));
    const caption=el('span','v-caption',names[k]);caption.insertAdjacentHTML('beforeend',icon('next'));
    b.append(crop,caption);b.dataset.id=k;
    return b;
  }
  let rooms=[],games=[],loading=true,failed=false,revision=0,timer,controller;
  function openTable(item){
    if(now!=='lobby')return;
    launch(item.game,{mode:item.mode,roomId:item.id});
  }
  async function checkTables(){
    if(now!=='lobby'||document.hidden)return;
    const token=++revision;
    clearTimeout(timer);
    controller?.abort();
    controller=new AbortController();
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(7000)]);
    // Recheck idle solo modes on entry, then poll only existing games and public rooms.
    const requests=[['poker','online'],['blackjack','online'],['durak','online']];
    for(const key of ['poker','blackjack','durak','mines']){
      if(loading||failed||games.some(g=>g.game===key&&g.mode!=='online'))requests.push([key,'solo']);
    }
    // /state also updates a message in Discord. The read-only player list is enough here.
    const checkWord=loading||Date.now()-wordChecked>60000;
    if(checkWord)requests.push(['words']);
    const results=await Promise.allSettled(requests.map(async([game,mode])=>{
      const action=game==='durak'&&mode==='online'?'online_state':'state';
      const path=game==='words'?'api/players':'api/games/'+game+'/'+action;
      const body=game==='words'?undefined:game==='poker'||game==='blackjack'?{mode}:{};
      const data=await api(path,body,{signal});
      return {game,mode,data,at:Date.now()};
    }));
    if(token!==revision)return;
    controller=null;loading=false;
    failed=results.some((r,i)=>requests[i][0]!=='words'&&r.status==='rejected'&&r.reason?.status!==403);
    const ok=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
    const previousWord=games.find(g=>g.game==='words');
    ({rooms,games}=gameLobbySummary(ok));
    if(checkWord)wordChecked=Date.now();
    else if(previousWord)games.push(previousWord);
    refresh();
    const deadlines=[...rooms,...games].filter(x=>x.until).map(x=>x.until-Date.now()+120);
    timer=setTimeout(checkTables,Math.max(1200,Math.min(15000,...deadlines)));
  }
  function stopChecks(){
    revision++;clearTimeout(timer);controller?.abort();controller=null;
  }
  function clock(){
    if(now!=='lobby'||document.hidden)return;
    const active=games[0];
    if(active?.turn&&active.until){
      const seconds=Math.ceil((active.until-Date.now())/1000);
      find('.arc-story small').textContent=seconds>0?'Ваш ход · '+seconds+' с':'Обновляем стол';
    }
  }
  setInterval(clock,1000);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopChecks();
    else if(now==='lobby')checkTables();
  });
  function renderSpotlight(){
    const active=games.find(x=>x.game==='blackjack'),room=null;
    const target='blackjack';
    const details=active?.details||room?.price||(['blackjack','poker'].includes(target)?'За 3D-столом с Малфоид':cards[target].querySelector('button').title);
    const key=[target,details,active?.turn,active?.mode,active?.id,room?.id].join('/');
    if(heroKey!==key){
      heroKey=key;
      const story=find('.arc-story');story.dataset.key=target;
      story.querySelector('.v-crop')?.remove();
      if(!['poker','blackjack'].includes(target)){
        const art=el('div','v-crop');art.append(picture(target));story.prepend(art);
      }
      find('.arc-story small').textContent=active?(active.turn?'Ваш ход':'Продолжить игру'):room?'Есть места':'Попробуйте сегодня';
      find('.arc-story h2').textContent=names[target];
      find('.arc-story p').textContent=details;
      const cta=find('.arc-start');
      const table=active&&groups[target]==='Карты';
      cta.querySelector('span').textContent=table?'Вернуться за стол':active?'Продолжить':room?'Посмотреть стол':'Играть';
      cta.dataset.table=table?'yes':'no';
      cta.setAttribute('aria-label',cta.querySelector('span').textContent);
      cta.onclick=()=>active?openTable(active):room?roomDetail(rooms[0]):go(target);
      pop(story);
    }
    clock();
    const listKey=JSON.stringify([loading,failed,rooms.map(({until,...item})=>item)]);
    if(tableKey!==listKey){
      tableKey=listKey;
      head.querySelector('span').textContent=loading?'…':failed&&!rooms.length?'—':rooms.length;
      const list=find('.v-items');list.replaceChildren();
      for(const r of rooms){
        const row=button('v-room','',()=>roomDetail(r));
        row.dataset.id=r.game;
        const caption=el('span','');
        caption.append(el('b','',names[r.game]),el('small','',r.price));
        const count=el('span','v-cap',r.n+'/'+r.max);
        count.insertAdjacentHTML('afterbegin',icon('people'));
        row.append(el('i','',{poker:'♣',blackjack:'♠',durak:'♦'}[r.game]),caption,count);
        row.insertAdjacentHTML('beforeend',icon('next'));
        list.append(row);
      }
      if(loading)list.append(el('p','','Проверяем столы…'));
      else if(!rooms.length){
        list.append(el('p','',failed?'Не все столы доступны.':'Свободных столов пока нет.'));
        const links=el('div','v-create');
        for(const game of ['poker','blackjack','durak'])links.append(button('v-link',names[game],()=>openTable({game,mode:'online'})));
        list.append(links);
      }
      if(failed)list.append(button('v-link','Обновить столы',()=>checkTables()));
    }
  }

  function refresh(){
    const query=search.value.trim().toLowerCase().replaceAll('ё','е');
    find('.arc-feature').hidden=!!query;
    root.classList.toggle('searching',!!query);
    find('.v-shortcuts').hidden=!!query;
    renderSpotlight();
    const arr=tab?prefs.recent:prefs.stars;
    const key=tab+':'+arr.join(',');
    if(key!==quickKey){
      quickKey=key;
      tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(tab===i)));
      strip.replaceChildren(...arr.map(quick));strip.scrollLeft=0;
      if(!arr.length)strip.append(el('p','',tab?'Здесь появятся последние четыре игры.':'Отметьте звёздочкой игру в каталоге.'));
      pop(strip);requestAnimationFrame(arrowState);
    }
    let total=0;
    for(const k of order){
      const on=prefs.stars.includes(k);
      stars[k].setAttribute('aria-pressed',String(on));
      stars[k].setAttribute('aria-label',(on?'Убрать из избранного · ':'В избранное · ')+names[k]);
      const n=stats.counts?(stats.counts[k]||0):null;
      counters[k].textContent=n!=null?money(n)+' в игре':groups[k];
      counters[k].classList.toggle('online',n>0);
      const show=(selected==='Все'||(selected==='Избранное'&&on)||groups[k]===(selected==='Аркады'?'Аркада':selected))&&names[k].toLowerCase().replaceAll('ё','е').includes(query);
      cards[k].hidden=!show;
      if(show)total++;
    }
    for(const b of find('.arc-tools nav').children)b.setAttribute('aria-pressed',String(selected===b.textContent));
    find('.arc-tools h2').textContent=query?'Найдено · '+total:'Все игры';
    find('.arc-empty').hidden=!!total;
    find('.arc-empty p').textContent=selected==='Избранное'&&!prefs.stars.length?'Нажмите звезду на обложке игры, чтобы добавить её в избранное.':'Попробуйте другое название или категорию.';
    find('.arc-alerts').classList.toggle('unread',incoming>0||!!prefs.unread||games.some(g=>g.turn));
    find('.arc-user strong').textContent=stats.balance!=null?money(stats.balance):'—';
    find('.arc-user small').textContent=stats.level!=null?'Уровень '+stats.level:'Профиль';
    find('.arc-search kbd').hidden=!!query;
  }
  find('.arc-empty button').onclick=()=>{search.value='';selected='Все';refresh();search.focus()};
  search.oninput=refresh;
  document.addEventListener('keydown',e=>{
    if(now!=='lobby'||document.querySelector('dialog[open],main.page46:not([hidden])'))return;
    if(e.key==='/'&&document.activeElement!==search){e.preventDefault();search.focus()}
    if(e.key==='Escape'){search.value='';selected='Все';refresh();search.blur()}
  });

  function dialog(title){
    const modal=el('dialog','arc-modal');
    const header=el('header','');
    const close=button('','',()=>modal.close());
    close.setAttribute('aria-label','Закрыть');close.innerHTML=icon('close');
    header.append(el('h2','',title),close);
    modal.append(header);
    modal.onclose=()=>modal.remove();
    document.body.append(modal);modal.showModal();
    return modal;
  }
  function history(box,list){
    if(!list.length)box.append(el('p','','Здесь появятся результаты завершённых игр.'));
    for(const entry of list.slice(0,20)){
      const row=el('div','arc-line');
      row.append(el('span','',names[entry.k]),el('small','',new Date(entry.date).toLocaleDateString('ru-RU')),el('strong','',entry.note));
      box.append(row);
    }
  }
  find('.arc-alerts').onclick=()=>{
    prefs.unread=false;save();refresh();
    const box=dialog('Уведомления');
    for(const g of games)box.append(button('arc-line v-link',names[g.game]+' · '+g.details+' →',()=>{
      box.close();openTable(g);
    }));
    if(incoming)box.append(button('arc-start','Входящие трейды · '+incoming,()=>{
      box.close();go('cases');document.getElementById('cases-trades-tab').click();
    }));
    history(box,prefs.log.slice(0,6));
  };
  let profileFrame, profilePending46=null, online = {};
  async function presence44(){
    if(document.hidden)return;
    const selected=document.querySelector('.ready46 [data-route46][aria-current=page]');
    const game=profileFrame?.isConnected?(selected?.dataset.route46||'profile'):selected?.dataset.route46||navLinks.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.game||'lobby';
    try{
      const status=await api('api/rewards',{studio:'ping',page:game});
      online=Object.fromEntries(status.online);
      if(Number.isFinite(status.trade_pending)){incomingFromPing=true;updateIncoming(status.trade_pending);}
      if(typeof status.tasks_pending==='boolean'){
        const task=document.querySelector('[data-route46=tasks]');
        if(task)task.dataset.attention46=String(status.tasks_pending);
      }
      for(const b of new Set([...navLinks,...document.querySelectorAll(".ready46 [data-route46]"),document.querySelector(".pnav34")].filter(Boolean))){
        const n=online[b.dataset.route46||b.dataset.game||"profile"];
        b.querySelector('.online44')?.remove();
        if(n){
          const dot=el('small','online44','● '+n);
          dot.style.cssText='margin-left:auto;color:#62c893;font-size:11px;white-space:nowrap';
          dot.title='Сейчас в разделе';b.append(dot)
        }
      }

    }catch{}
  }
  window.setInterval(presence44,25000);
  document.addEventListener('visibilitychange',presence44);
  document.querySelector('.activity-navigation')?.addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(presence44,350)});
  setTimeout(presence44,1500);
  function cancelProfileWarmup46(){
    const pending=profilePending46;if(!pending)return;
    profilePending46=null;pending.sheet.dispatchEvent(new Event('close'));
  }
  function openProfile(openJournal,initial=0,initialCategory=null,initialAction=null){
    const current=profileFrame?.parentElement;
    // Same profile document for the three adjacent routes. Its bridge performs
    // the authenticated refresh and renders before reporting the selected tab.
    if(current?.isConnected&&!current.hidden){
      try{
        const route=profileFrame.contentWindow?.MalfoidProfileRoute46;
        if(typeof route==='function'&&route(initial,initialCategory,initialAction)){
          profileFrame.rewards.back=legacy=>{window.MalfoidPages.leave(current);if(legacy)openJournal()};
          return;
        }
      }catch{/* A stale or unavailable frame is replaced below, without a flash. */}
    }
    cancelProfileWarmup46();
    const sheet=el('main','page46 profilePage46 profileWarmup46');
    sheet.hidden=true;
    sheet.setAttribute('aria-label','Профиль Malfoid');
    const closeSheet=()=>{if(profilePending46?.sheet===sheet)cancelProfileWarmup46();else window.MalfoidPages.leave(sheet)};
    const frame=el('iframe','');
    frame.title='Профиль Malfoid';
    frame.style.cssText='display:block;width:100%;height:100%;border:0';
    frame.rewards={who,avatarFor:target=>publicProfileRequest46(String(target))?gameAvatar(String(target)):null,rarePets:async()=>{const inv=await api('api/cases/inventory');return {keys:(inv.album||[]).map(x=>x.key),sprite:inv.secret_sprite||null}},avatar:()=>profile?.avatar?.(),read:body=>api('api/rewards',body),marketKey:profile?.id&&guild?'malfoid:market:'+guild+':'+profile.id:null,
      album:async()=>{
        const signal=AbortSignal.timeout(15000);
        const [catalogue,inventory]=await Promise.all([api('api/cases',undefined,{signal}),api('api/cases/inventory',undefined,{signal})]);
        const species=new Map(catalogue.cases.flatMap(group=>group.pets.map(pet=>[petIdentity46(pet),pet])));
        return petAlbum35(inventory.pets,species,()=>{},inventory.secret_sprite,inventory.album).count;
      },patron:()=>api('api/edition46',{section:'bank',action:'state'}),marketLedger:()=>{closeSheet();window.editionPages46?.open('bank','marketLedger')},fund:()=>{closeSheet();window.editionPages46?.open('bank','fund')},back:(legacy)=>{closeSheet();if(legacy)openJournal()}};
    const routeName=initial===3?'shop':initial===4||initial===7?'market':'profile';
    let readyTimer46=0;
    const presentReady=()=>{
      if(profilePending46?.sheet!==sheet||!sheet.isConnected)return;
      clearTimeout(readyTimer46);profilePending46=null;profileFrame=frame;
      sheet.classList.remove('profileWarmup46');sheet.removeAttribute('aria-hidden');
      sheet.style.removeProperty('--profile-warm-left46');sheet.style.removeProperty('--profile-warm-width46');
      window.MalfoidPages.present(sheet,routeName);presence44();
    };
    Object.assign(frame.rewards,{ready:presentReady,notifications:()=>find('.arc-alerts').click(),initial,initialCategory,initialAction,tabChanged:tab=>{if(!sheet.hidden&&profileFrame===frame)window.MalfoidPages?.highlight(tab===3?"shop":tab===4?"market":"profile")},
      go:k=>{closeSheet();go(k)},trades:()=>{closeSheet();go('cases');document.getElementById('cases-trades-tab').click()},tradeWith:target=>{closeSheet();openTradesFor46(String(target))}});
    frame.src='static/v40.html?v=4755';
    frame.addEventListener('load',()=>{
      installSharedTabMotion46(frame.contentDocument);
      // Compatibility with a cached older child: wait for actual content,
      // never expose the initial blank frame or unfinished header.
      const check=()=>{if(profilePending46?.sheet!==sheet)return;
        const doc=frame.contentDocument;
        if(doc?.body?.dataset.tab!=null&&doc.querySelector('#page')?.children.length)presentReady();
        else readyTimer46=setTimeout(check,50);
      };
      clearTimeout(readyTimer46);readyTimer46=setTimeout(check,50);
    });
    sheet.append(frame);
    const content=document.getElementById("activity-content"),left=content.getBoundingClientRect().left;
    sheet.setAttribute('aria-hidden','true');sheet.style.setProperty('--profile-warm-left46',Math.max(0,left)+'px');
    sheet.style.setProperty('--profile-warm-width46',Math.max(0,document.documentElement.clientWidth-left)+'px');
    profilePending46={sheet,frame};content.append(sheet);
    // Premium is a real modal inside the same-origin profile frame. Keep the outer
    // rail inaccessible while it is open, including after viewport changes.
    const railNodes=()=>[document.querySelector('.activity-sidebar'),document.getElementById('desktop-menu-reopen46'),document.getElementById('game-menu-toggle')].filter(Boolean);
    const priorInert=new Map();
    const syncPremiumModal=()=>{
      const open=sheet.isConnected&&!sheet.hidden&&document.body.classList.contains('premiumDialogOpen46');
      for(const node of railNodes()){
        if(open){if(!priorInert.has(node))priorInert.set(node,node.inert);node.inert=true}
        else if(priorInert.has(node)){node.inert=node.matches('.activity-sidebar')?(matchMedia('(min-width:781px)').matches?document.body.classList.contains('fold341'):!node.matches('[aria-modal=true]')):priorInert.get(node);priorInert.delete(node)}
      }
    };
    const premiumObserver=new MutationObserver(syncPremiumModal);
    premiumObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
    premiumObserver.observe(sheet,{attributes:true,attributeFilter:['hidden']});
    window.addEventListener('resize',syncPremiumModal);
    sheet.addEventListener("close",()=>{clearTimeout(readyTimer46);if(profilePending46?.sheet===sheet)profilePending46=null;
      if(profileFrame===frame){document.body.classList.remove('premiumDialogOpen46');profileFrame=null}
      syncPremiumModal();premiumObserver.disconnect();window.removeEventListener('resize',syncPremiumModal);sheet.remove();pulse();presence44()},{once:true});
  };
  // Premium is a modal over the existing route, never a trip to the shop.
  let premiumOverlay46=null,premiumCallbacks46=[];
  function openPremium(onClose){
    if(typeof onClose==="function")premiumCallbacks46.push(onClose);
    const completion=new Promise(resolve=>premiumCallbacks46.push(resolve));
    if(premiumOverlay46?.open)return completion;
    const previous=document.activeElement,overlay=el('dialog','premiumOverlay46'),frame=el('iframe','premiumOverlayFrame46');
    premiumOverlay46=overlay;overlay.setAttribute('aria-label','Malfoid Premium');
    const loading=el('div','premiumOverlayLoading46');
    loading.append(el('span','','Загрузка Premium…'),button('','Закрыть',()=>overlay.close()));
    frame.title='Malfoid Premium';
    const close=()=>{if(overlay.open)overlay.close()};
    frame.rewards={
      who,initial:0,initialCategory:null,premiumOnly:true,
      avatar:()=>profile?.avatar?.(),read:body=>api('api/rewards',body),
      back:close,tabChanged:()=>{},ready:()=>{loading.hidden=true;frame.focus({preventScroll:true})},
      notifications:()=>{},album:async()=>null
    };
    frame.src='static/v40.html?v=4755';
    overlay.append(frame,loading);document.body.append(overlay);
    overlay.addEventListener('close',()=>{
      overlay.remove();if(premiumOverlay46===overlay)premiumOverlay46=null;
      document.body.classList.remove('premiumDialogOpen46');
      if(previous?.isConnected)previous.focus({preventScroll:true});
      const callbacks=premiumCallbacks46;premiumCallbacks46=[];
      void pulse();void root.library?.player?.sync();presence44();
      document.dispatchEvent(new CustomEvent('malfoid:premium-closed'));
      for(const callback of callbacks)try{Promise.resolve(callback()).catch(()=>{})}catch{}
    },{once:true});
    overlay.showModal();document.body.classList.add('premiumDialogOpen46');
    return completion;
  }
  function openTradesFor46(target){
    if(!publicProfileRequest46(target))return;
    go('cases');document.getElementById('cases-trades-tab')?.click();
    document.querySelector('#cases-trades')?.openOffer46?.(target);
  }
  let publicOverlay46=null;
  function openPublicProfile(target,onTrade){
    const request=publicProfileRequest46(target);if(!request)return false;
    if(publicOverlay46?.open)return false;
    const previous=document.activeElement,overlay=el('dialog','publicProfileOverlay46'),frame=el('iframe','publicProfileFrame46'),loading=el('div','publicProfileLoading46');
    publicOverlay46=overlay;overlay.setAttribute('aria-label','Витрина игрока');frame.title='Витрина игрока';
    const close=()=>{if(overlay.open)overlay.close()};let proposed=false;
    loading.append(el('span','','Загрузка профиля…'),button('','Закрыть',close));
    frame.rewards={publicTarget:request.target,who,
      read:body=>{if(body?.studio!=='visit')return Promise.reject(new Error('Профиль доступен только для чтения'));return api('api/rewards',request)},
      avatarFor:target=>String(target)===request.target?gameAvatar(request.target):null,
      back:close,ready:()=>{loading.hidden=true;frame.focus({preventScroll:true})},
      tradeWith:target=>{if(proposed||String(target)!==request.target)return;proposed=true;close();if(typeof onTrade==='function')onTrade(request.target);else openTradesFor46(request.target)}
    };
    frame.src='static/v40.html?v=4755';overlay.append(frame,loading);document.body.append(overlay);
    overlay.addEventListener('close',()=>{overlay.remove();if(publicOverlay46===overlay)publicOverlay46=null;if(!proposed&&previous?.isConnected)previous.focus({preventScroll:true})},{once:true});
    overlay.showModal();return true;
  }
  function deviceStats(){
    const box=dialog(who);
    box.append(button('v-link','Настройки игр',()=>{box.close();find('.arc-options').click()}));
    box.append(el('p','',find('.arc-user small').textContent+' · '+find('.arc-user strong').textContent+' монет'));
    box.append(el('h3','','Результаты на этом устройстве'));
    const controls=el('nav',''),data=el('div','');
    box.append(controls,data);
    for(const [days,label] of [[1,'24 часа'],[7,'7 дней'],[30,'30 дней']]){
      const b=button('',label,()=>{
        for(const child of controls.children)child.setAttribute('aria-pressed',String(b===child));
        const recent=prefs.log.filter(l=>Date.now()-l.date<days*86400000);
        const net=recent.reduce((a,l)=>a+(l.net||0),0);
        const wins=recent.filter(l=>l.win).length,losses=recent.filter(l=>l.win===false).length;
        data.replaceChildren(el('p','',recent.length+' партий · '+wins+' побед · '+losses+' поражений'),
          el('h3','','Итог · '+(net>0?'+':'')+money(net)+' монет'));
        history(data,recent);
      });
      controls.append(b);
    }
    controls.children[0].click();
    const days=Object.keys(prefs.days);
    const poly=days.some(k=>k.endsWith('/ru')&&prefs.days[k].won&&prefs.days[k.slice(0,-2)+'de']?.won);
    const best=days.reduce((a,k)=>Math.max(a,streak(k.slice(-2),k.slice(0,10))),0);
    const victories=prefs.log.filter(l=>l.k==='durak'&&l.win).length;
    box.append(el('h3','','Личные рекорды устройства'));
    for(const [name,n,target] of [['Коллекционер',prefs.collection||0,50],['Лингвист',best,30],['Стратег',victories,50],['Полиглот',Number(poly),1]]){
      const row=el('div','arc-line',name);
      row.append(el('strong','',n>=target?'Получено':n+' / '+target));box.append(row);
    }
    box.append(el('h3','','Избранное'),el('p','',prefs.stars.map(k=>names[k]).join(' · ')||'Нет избранных игр'));
  };
  function streak(language,until){
    const date=new Date(until+'T12:00:00Z');
    let wins=0;
    while(Number.isFinite(date.getTime())&&prefs.days[date.toISOString().slice(0,10)+'/'+language]?.won){
      wins++;date.setUTCDate(date.getUTCDate()-1);
    }
    return wins;
  }
  const wordTools=el('div','word-tools');
  let words,wordChecked=0;
  const share=button('','Скопировать результат',async()=>{
    if(!words?.finished)return;
    const marks={correct:'🟩',present:'🟨',absent:'⬛'};
    const text=[wordGameName(words.lang)+' · '+words.day+' · '+(words.won?words.rows.length:'×')+'/6',
      ...words.rows.map(r=>r.marks.map(m=>marks[m]||'⬛').join(''))].join('\n');
    try{await navigator.clipboard.writeText(text);share.textContent='Скопировано для Discord'}
    catch{const box=dialog('Результат без ответа');const field=el('textarea','');field.rows=8;field.value=text;box.append(field);field.select()}
  });
  const calendar=button('','Календарь',()=>{
    if(!words)return;
    const box=dialog('Календарь · '+wordGameName(words.lang));
    const month=el('input','arc-sort'),grid=el('div','arc-calendar');
    month.type='month';month.value=month.max=words.day.slice(0,7);
    function paint(){
      if(!month.value)return;
      const [y,m]=month.value.split('-').map(Number);
      grid.replaceChildren();
      for(const d of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(el('small','',d));
      for(let d=1;d<=new Date(y,m,0).getDate();d++){
        const s=prefs.days[month.value+'-'+String(d).padStart(2,'0')+'/'+words.lang];
        const tile=el('span',s?s.won?'win':'lose':'',d);
        if(d===1)tile.style.gridColumnStart=String((new Date(y,m-1,1).getDay()+6)%7+1);
        tile.title=s?s.won?'Угадано за '+s.rows:'Не угадано':'Нет записи';
        grid.append(tile);
      }
    }
    const last=new Date(words.day+'T12:00:00Z');
    if(!words.finished)last.setUTCDate(last.getUTCDate()-1);
    box.append(el('p','','Серия побед · '+streak(words.lang,last.toISOString().slice(0,10))+' дн.'),month,grid,
      el('small','','Зелёный — победа, бордовый — поражение. История сохраняется на этом устройстве.'));
    month.onchange=paint;paint();
  });
  wordTools.append(calendar,share);share.hidden=true;calendar.disabled=true;
  (document.querySelector('#app .wordPlay46')||document.getElementById('app')).append(wordTools);
  function apply(){
    window.gameReduced=!!(prefs.static||prefs.lite);
    window.gameEco=!!prefs.lite;
    window.GameAudio?.channels?.(0,100);
    document.body.classList.toggle('arc-lite',!!prefs.lite);
    document.body.classList.toggle('arc-static',!!prefs.static||!!prefs.lite);
    document.body.dataset.coin=prefs.themes.coinflip||'classic';
    document.body.dataset.reels=prefs.themes.slots||'classic';
    document.body.dataset.back=prefs.themes.durak||'classic';
  }
  apply();
  find('.arc-options').onclick=()=>{
    const box=dialog('Настройки игр');
    for(const [key,text] of [['static','Отключить анимации'],['lite','Экономичный режим']]){
      const label=el('label','arc-line',text);
      const input=el('input','');input.type='checkbox';input.checked=!!prefs[key];
      input.onchange=()=>{prefs[key]=input.checked;save();apply()};
      label.append(input);box.append(label);
    }
    for(const [k,text,titles] of [['coinflip','Монета',['Шампань','Серебро','Медь']],['slots','Барабаны',['Золото','Аметист','Нефрит']],['durak','Рубашка карт',['Синяя','Вишнёвая','Хвойная']]]){
      const label=el('label','arc-line',text),select=el('select','');
      titles.forEach((v,i)=>select.add(new Option(v,['classic','alt','green'][i])));
      select.value=prefs.themes[k]||'classic';
      select.onchange=()=>{prefs.themes[k]=select.value;save();apply()};
      label.append(select);box.append(label);
    }
  };
  function result(k,id,net,note,win){
    if(!Number.isFinite(net))return;
    const key=k+'/'+id;
    if(!id||prefs.log.some(l=>l.key===key))return;
    prefs.log.unshift({k,key,net,note:note??((net>0?'+':'')+money(net)),win:win??(net===0?null:net>0),date:Date.now()});
    prefs.log.length=Math.min(500,prefs.log.length);
    prefs.unread=true;
    save();
    const area=document.getElementById(k)?.querySelector('.arc-log');
    if(area)renderLog(area,k);
  }
  function renderLog(area,k){
    const list=prefs.log.filter(l=>l.k===k);
    const count=list.filter(l=>l.win).length;
    area.replaceChildren(el('summary','','История · '+list.length+'  /  Побед · '+count));
    history(area,list.slice(0,8));
  }
  const tracked=new Set();
  const species=new Map();
  function observe(path,data,body){
    if(path==="api/cases")for(const group of data.cases||[])for(const pet of group.pets)
      species.set(petIdentity46(pet),pet);
    if(path==='api/cases/inventory'&&data.pets){
      prefs.collection=new Set(data.pets.map(e=>e.pet.key||e.pet.name)).size;save();
    }
    const [,area,sub,action]=path.split('/');
    if(now==='lobby'&&area==='games'&&['state','online_state'].includes(action))return;
    const k=area==='games'?sub:area==='rocket'?'rocket':null;
    const t=data?.table;
    if(k&&names[k]){
      if(!['durak','mines','coinflip','slots','blackjack','poker','rocket','roulette'].includes(k))return;
      const round=data.round,game=data.game;
      const progress=k==='mines'&&round?.status==='active'?'Открыто клеток · '+round.safe_count:
        k==='durak'&&game?.status==='playing'?'Карт в руке · '+game.hand.length:
        (k==='blackjack'&&t?.phase==='playing'||k==='poker'&&t?.status==='playing')?'За столом':null;
      if(prefs.unfinished[k]!==progress){prefs.unfinished[k]=progress;save()}
      const paid=data.spin||data.flip||(round&&['lost','paid'].includes(round.status)?round:null);
      if(paid&&action!=='state')result(k,paid.id,Number(paid.payout||0)-paid.stake);
      if(k==='blackjack'&&t?.phase==='result'&&action!=='state'&&!t.refunded){
        const hands=t.players.find(p=>p.id===data.user_id)?.hands;
        if(hands)result(k,t.id,hands.reduce((a,h)=>a+h.payout-h.bet,0));
      }
      if(k==='poker'&&t?.status==='finished'&&action!=='state'){
        const me=t.seats[t.you];
        if(me){
          const net=me.won+me.returned-me.committed;
          if(body?.mode==='solo')result(k,t.id,0,(net>0?'+':'')+money(net)+' фишек',net===0?null:net>0);
          else result(k,t.id,net);
        }
      }
      if(k==='durak'&&game&&action==='move'&&game.status!=='playing')
        result(k,game.revision,0,game.message||'Партия завершена',game.status==='won');
      if(k==='roulette'&&data.last_result){
        const me=data.last_result.players?.find(p=>p.id===data.user_id);
        if(me&&tracked.has(k))result(k,data.last_result.id,me.net);
      }
      const f=data.flight;
      if(f&&f.stake!=null&&tracked.has(k)&&(f.payout!=null||f.status==='crashed'))
        result(k,f.id,(f.payout||0)-f.stake);
      tracked.add(k);
    }
    if(['state','guess','new'].includes(area)&&data.state){
      const s=data.state;
      words=s;calendar.disabled=false;share.hidden=!s.finished;share.textContent='Скопировать результат';
      prefs.unfinished.words=!s.finished&&s.rows.length?'Попыток · '+s.rows.length:null;
      if(s.finished){
        prefs.days[s.day+'/'+s.lang]={rows:s.rows.length,won:s.won};
        if(area==='guess')result('words',s.day+'/'+s.lang,Number(s.reward)||0,s.won?s.rows.length+' / 6':'× / 6',s.won);
      }
      save();
    }
  }
  async function pulse(){
    if(!now)return;
    const game=document.hidden?'':now;
    try{
      const data=await api('api/library',{game});
      if(game==='lobby'&&now===game){
        stats=data;refresh();
        root.library?.player?.updateCash();
        void root.library?.player?.sync();
      }else if(game==='cases'&&now===game)void root.library?.player?.sync()
    }catch{/* Keep the catalog usable without presence. */}
  }
  setInterval(()=>{if(!document.hidden&&(now==='lobby'||names[now]))void pulse()},22000);
  document.addEventListener('visibilitychange',pulse);
  function enter(k){
    stopChecks();
    now=k;
    if(names[k]){
      prefs.recent=[k,...prefs.recent.filter(x=>x!==k)].slice(0,4);save();
      const appendLog=()=>{
        const host=document.getElementById(k);
        if(!host||k==='cases'||host.querySelector('.arc-log'))return;
        const area=el('details','arc-log');
        renderLog(area,k);host.append(area);
      };
      // The v38 route is already mounted and measured before openGame commits.
      // Include its journal in that same first paint instead of growing next rAF.
      if((k==='slots'||k==='roulette')&&document.getElementById(k)?.querySelector('.casinoFrame46')?.gameDataReady46)appendLog();
      else requestAnimationFrame(appendLog);
    }
    if(k==='lobby'){
      rooms=[];games=[];loading=true;failed=false;
      selected='Все';search.value='';tab=prefs.stars.length?0:1;
      refresh();void checkTables();
      api('api/cases/trades').then(data=>{
        if(!incomingFromPing)updateIncoming(data.offers.filter(o=>o.recipient===data.viewer&&o.status==='pending').length);
        refresh();
      }).catch(()=>{});
    }
    if(k==='lobby'||names[k])void pulse();
  }
  const library44={openProfile,openPremium,openPublicProfile,cancelProfileWarmup46,deviceStats,toggleRooms,enter,observe,prefs,save,dialog,species,go,icon,picture,refresh,apply,openTable,
    get stats(){return stats},get incoming(){return incoming},get games(){return games}};
  document.getElementById('market44')?.addEventListener('click',()=>openProfile(()=>library44.journal?.(),4));
  document.getElementById('gifts44')?.addEventListener('click',()=>openProfile(()=>library44.journal?.(),7));
  return library44;
}

function setupLibraryLayout(root,lib){
  const {prefs,save}=lib;
  const sidebar=document.querySelector('.activity-sidebar');
  const nav=sidebar.querySelector('.activity-navigation');
  const tools=root.querySelector('.arc-tools');
  const events=root.querySelector('.events34');
  const story=root.querySelector('.arc-story');
  const small=matchMedia('(max-width:980px)');
  const button=(title,svg,run)=>{
    const b=document.createElement('button');
    b.type='button';b.title=title;b.setAttribute('aria-label',title);
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+svg+'"/></svg>';
    b.onclick=run;
    return b
  };
  const wide=matchMedia('(min-width:781px)');
  const collapse=button('Свернуть меню','m15 6-6 6 6 6',()=>setFolded(true));
  collapse.className='rail341';
  collapse.setAttribute('aria-controls','activity-sidebar');sidebar.querySelector('.activity-sidebar-header').append(collapse);
  const reopen=button('Развернуть меню','M4 6h16M4 12h16M4 18h16',()=>setFolded(false));
  reopen.id='desktop-menu-reopen46';reopen.setAttribute('aria-controls','activity-sidebar');
  const content=document.getElementById('activity-content');
  content.prepend(reopen);
  let railFrameDoc=null,railFrameObserver=null,railFrameButton=null,railPending=false;
  function placeReopen(){
    const panel=document.querySelector('main.page46:not([hidden])')||[...content.querySelectorAll(':scope>main')].find(x=>!x.hidden&&x.getClientRects().length);
    const doc=panel?.querySelector('iframe')?.contentDocument||null;
    if(doc!==railFrameDoc||(doc&&!railFrameObserver)){railFrameObserver?.disconnect();railFrameObserver=null;railFrameButton?.remove();railFrameButton=null;railFrameDoc=doc;const observed=doc?.body||doc?.documentElement;if(observed){railFrameObserver=new MutationObserver(scheduleRail);railFrameObserver.observe(observed,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','data-tab']})}}
    const folded=wide.matches&&!!prefs.folded;
    if(doc&&folded){
      const title=doc.querySelector('main>header .profileTitle46,main>header h1');
      if(title){if(!railFrameButton){railFrameButton=doc.importNode(reopen,true);railFrameButton.id='frame-menu-reopen46';railFrameButton.className='frame-menu-reopen46';railFrameButton.hidden=false;railFrameButton.onclick=()=>setFolded(false)}
        if(railFrameButton.parentNode!==title)title.prepend(railFrameButton);reopen.hidden=true;return}
    }
    railFrameButton?.remove();railFrameButton=null;
    const headings=panel?.querySelectorAll('.arc-intro h1,.pageTitle46,.collectionTitle46,h1');
    const title=headings&&[...headings].find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    if(title&&folded){if(reopen.parentNode!==title)title.prepend(reopen)}else if(reopen.parentNode!==content)content.prepend(reopen);
    reopen.hidden=!folded;
  }
  function scheduleRail(){if(!railPending){railPending=true;requestAnimationFrame(()=>{railPending=false;placeReopen()})}}
  const railObserver=new MutationObserver(scheduleRail);railObserver.observe(content,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  document.addEventListener('load',e=>{if(e.target instanceof HTMLIFrameElement)scheduleRail()},true);
  function setFolded(on){prefs.folded=on;save();rail();window.dispatchEvent(new Event('resize'));requestAnimationFrame(()=>{(on?reopen:collapse).focus({preventScroll:true})})}
  for(const link of nav.querySelectorAll('button')){
    const name=link.textContent.trim();
    if(!link.title)link.title=name;
    if(!link.hasAttribute('aria-label'))link.setAttribute('aria-label',name)
  }
  function rail(){
    const folded=wide.matches&&!!prefs.folded;
    document.body.classList.toggle('fold341',folded);
    // The full rail moves out of view, rather than changing the buttons to icon-only mode.
    if(wide.matches)sidebar.inert=folded;
    else sidebar.inert=!sidebar.matches('[aria-modal=true]');
    collapse.setAttribute('aria-expanded',String(!folded));
    reopen.hidden=!folded;reopen.setAttribute('aria-expanded',String(!folded));placeReopen();
  }
  wide.addEventListener('change',rail);rail();
  let scroll=0,inner=0;
  nav.addEventListener('click',()=>{
    scroll=sidebar.scrollTop;inner=nav.scrollTop;
    requestAnimationFrame(()=>{sidebar.scrollTop=scroll;nav.scrollTop=inner})
  },true);
  const modes=document.createElement('div');modes.className='modes341';
  tools.append(modes);
  function mode(compact){
    prefs.compact=compact;save();layout()
  }
  const normal=button('Обычный вид','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',()=>mode(false));
  const compact=button('Компактный вид','M4 5h3m4 0h9M4 12h3m4 0h9M4 19h3m4 0h9',()=>mode(true));
  const calendar=button('События','M3 5h18v16H3z M3 10h18M8 3v4m8-4v4',()=>{
    prefs.hideEvents=!prefs.hideEvents;save();layout()
  });
  const modeIcon46=(name,body)=>'<svg class="lucide lucide-'+name+'" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
  calendar.innerHTML=modeIcon46('calendar-days','<path d="M8 2v3"></path><path d="M16 2v3"></path><rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18"></path><path d="M8 13h.01"></path><path d="M12 13h.01"></path><path d="M16 13h.01"></path><path d="M8 17h.01"></path><path d="M12 17h.01"></path><path d="M16 17h.01"></path>');
  normal.innerHTML=modeIcon46('layout-grid','<rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect>');
  compact.innerHTML=modeIcon46('list','<path d="M3 5h.01"></path><path d="M3 12h.01"></path><path d="M3 19h.01"></path><path d="M8 5h13"></path><path d="M8 12h13"></path><path d="M8 19h13"></path>');
  modes.append(calendar,normal,compact);
  const deck=document.createElement('div');deck.className='deck341';
  story.after(deck);deck.append(events);
  const dots=document.createElement('div');dots.className='dots341';deck.append(dots);
  const slides=[...events.children];
  slides.forEach((card,i)=>{
    const dot=document.createElement('button');
    dot.setAttribute('aria-label',card.querySelector('b').textContent);
    dot.onclick=()=>events.scrollTo({left:i*events.clientWidth,behavior:window.gameReduced?'instant':'smooth'});
    dots.append(dot)
  });
  function mark(){
    const idx=Math.round(events.scrollLeft/(events.clientWidth||1));
    [...dots.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===idx)))
  }
  events.addEventListener('scroll',mark);mark();dots.hidden=slides.length<2;
  function layout(){
    const dense=!!prefs.compact;
    root.classList.toggle('dense341',dense);
    root.classList.toggle('noEvents341',dense||!!prefs.hideEvents);
    compact.setAttribute('aria-pressed',String(dense));
    normal.setAttribute('aria-pressed',String(!dense));
    calendar.hidden=dense;
    calendar.setAttribute('aria-pressed',String(!prefs.hideEvents));
    calendar.title=prefs.hideEvents?'Показать события':'Скрыть события';
    lib.toggleRooms(prefs.showRooms??(!dense&&!small.matches));
  }
  small.addEventListener('change',layout);layout();
  if(slides.length<2)return;
  setInterval(()=>{
    if(document.hidden||window.gameReduced||matchMedia('(prefers-reduced-motion: reduce)').matches||
       !events.offsetWidth||deck.matches(':hover,:focus-within')||!matchMedia('(hover:hover)').matches)return;
    const i=events.scrollLeft>events.clientWidth/2?0:1;
    dots.children[i].click()
  },9500)
}

function installPages46(lib){
  const nav=document.querySelector('.activity-navigation');
  const games=document.getElementById('game-switch');
  const pages=window.editionPages46;
  if(!nav||!games||!pages)return;
  const ids='ai libertify weather exchange forecasts lobby profile tasks summon characters shop bank economy market cases trades words rocket mines poker durak slots blackjack roulette coinflip'.split(' ');
  const labels='Malfoid AI|Libertify|Погода|Биржа|Прогнозы|Все игры|Мой профиль|Задания|Призыв|Персонажи|Магазин|Банк|Экономика|Рынок|Зверушник|Трейды|5 Букв|Ракетка|Минное поле|Покер|Дурак|Слоты|Блэкджек|Рулетка|Орёл или решка'.split('|');
  const glyphs=[
  "<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\" />",
  "<path d=\"M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19\" /> <circle cx=\"18\" cy=\"16\" r=\"3\" /> <circle cx=\"6\" cy=\"19\" r=\"3\" />",
  "<path d=\"M12 2v2\" /> <path d=\"m4.93 4.93 1.41 1.41\" /> <path d=\"M20 12h2\" /> <path d=\"m19.07 4.93-1.41 1.41\" /> <path d=\"M15.947 12.65a4 4 0 0 0-5.925-4.128\" /> <path d=\"M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6\" />",
  "<path d=\"M9 5v4\" /> <rect width=\"4\" height=\"6\" x=\"7\" y=\"9\" rx=\"1\" /> <path d=\"M9 15v2\" /> <path d=\"M17 3v2\" /> <rect width=\"4\" height=\"8\" x=\"15\" y=\"5\" rx=\"1\" /> <path d=\"M17 13v3\" /> <path d=\"M3 3v16a2 2 0 0 0 2 2h16\" />",
  "<path d=\"M12 16v5\" /> <path d=\"M16 14.639V21\" /> <path d=\"M20 10.656V21\" /> <path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\" /> <path d=\"M4 18.463V21\" /> <path d=\"M8 14.656V21\" />",
  "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />",
  "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /> <circle cx=\"12\" cy=\"7\" r=\"4\" />",
  "<path d=\"M13 5h8\" /> <path d=\"M13 12h8\" /> <path d=\"M13 19h8\" /> <path d=\"m3 17 2 2 4-4\" /> <path d=\"m3 7 2 2 4-4\" />",
  "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /> <path d=\"M20 2v4\" /> <path d=\"M22 4h-4\" /> <circle cx=\"4\" cy=\"20\" r=\"2\" />",
  "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" />",
  "<path d=\"M16 10a4 4 0 0 1-8 0\" /> <path d=\"M3.103 6.034h17.794\" /> <path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\" />",
  "<path d=\"M10 18v-7\" /> <path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\" /> <path d=\"M14 18v-7\" /> <path d=\"M18 18v-7\" /> <path d=\"M3 22h18\" /> <path d=\"M6 18v-7\" />",
  "<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\" /> <path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\" />",
  "<path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\" /> <path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\" /> <path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\" />",
  "<circle cx=\"11\" cy=\"4\" r=\"2\" /> <circle cx=\"18\" cy=\"8\" r=\"2\" /> <circle cx=\"20\" cy=\"16\" r=\"2\" /> <path d=\"M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045q-.64-2.065-2.7-2.705A3.5 3.5 0 0 1 5.5 10Z\" />",
  "<path d=\"m16 3 4 4-4 4\" /> <path d=\"M20 7H4\" /> <path d=\"m8 21-4-4 4-4\" /> <path d=\"M4 17h16\" />",
  "<path d=\"m5 8 6 6\" /> <path d=\"m4 14 6-6 2-3\" /> <path d=\"M2 5h12\" /> <path d=\"M7 2h1\" /> <path d=\"m22 22-5-10-5 10\" /> <path d=\"M14 18h6\" />",
  "<path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\" /> <path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\" /> <path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\" /> <path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\" />",
  "<circle cx=\"11\" cy=\"13\" r=\"9\" /> <path d=\"M14.35 4.65 16.3 2.7a2.41 2.41 0 0 1 3.4 0l1.6 1.6a2.4 2.4 0 0 1 0 3.4l-1.95 1.95\" /> <path d=\"m22 2-1.5 1.5\" />",
  "<path d=\"M12 18v4\" /> <path d=\"M2 14.499a5.5 5.5 0 0 0 9.591 3.675.6.6 0 0 1 .818.001A5.5 5.5 0 0 0 22 14.5c0-2.29-1.5-4-3-5.5l-5.492-5.312a2 2 0 0 0-3-.02L5 8.999c-1.5 1.5-3 3.2-3 5.5\" />",
  "<path d=\"M17.28 9.05a5.5 5.5 0 1 0-10.56 0A5.5 5.5 0 1 0 12 17.66a5.5 5.5 0 1 0 5.28-8.6Z\" /> <path d=\"M12 17.66V22\" />",
  "<rect width=\"12\" height=\"12\" x=\"2\" y=\"10\" rx=\"2\" ry=\"2\" /> <path d=\"m17.92 14 3.5-3.5a2.24 2.24 0 0 0 0-3l-5-4.92a2.24 2.24 0 0 0-3 0L10 6\" /> <path d=\"M6 18h.01\" /> <path d=\"M10 14h.01\" /> <path d=\"M15 6h.01\" /> <path d=\"M18 9h.01\" />",
  "<path d=\"M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0Z\" />",
  "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"6\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />",
  "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\" /> <path d=\"M12 18V6\" />"
];
  const approvedIcons46={"Malfoid AI": "<svg class=\"lucide lucide-message-square\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"></path>\n</svg>", "Libertify": "<svg class=\"lucide lucide-music\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19\"></path>\n  <circle cx=\"18\" cy=\"16\" r=\"3\"></circle>\n  <circle cx=\"6\" cy=\"19\" r=\"3\"></circle>\n</svg>", "Погода": "<svg class=\"lucide lucide-cloud-sun\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M12 2v2\"></path>\n  <path d=\"m4.93 4.93 1.41 1.41\"></path>\n  <path d=\"M20 12h2\"></path>\n  <path d=\"m19.07 4.93-1.41 1.41\"></path>\n  <path d=\"M15.947 12.65a4 4 0 0 0-5.925-4.128\"></path>\n  <path d=\"M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6\"></path>\n</svg>", "Биржа": "<svg class=\"lucide lucide-chart-candlestick\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M9 5v4\"></path>\n  <rect width=\"4\" height=\"6\" x=\"7\" y=\"9\" rx=\"1\"></rect>\n  <path d=\"M9 15v2\"></path>\n  <path d=\"M17 3v2\"></path>\n  <rect width=\"4\" height=\"8\" x=\"15\" y=\"5\" rx=\"1\"></rect>\n  <path d=\"M17 13v3\"></path>\n  <path d=\"M3 3v16a2 2 0 0 0 2 2h16\"></path>\n</svg>", "Прогнозы": "<svg class=\"lucide lucide-chart-no-axes-combined\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M12 16v5\"></path>\n  <path d=\"M16 14.639V21\"></path>\n  <path d=\"M20 10.656V21\"></path>\n  <path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\"></path>\n  <path d=\"M4 18.463V21\"></path>\n  <path d=\"M8 14.656V21\"></path>\n</svg>", "Все игры": "<svg class=\"lucide lucide-layout-grid\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"></rect>\n  <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"></rect>\n  <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"></rect>\n  <rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"></rect>\n</svg>", "Мой профиль": "<svg class=\"lucide lucide-user\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"></path>\n  <circle cx=\"12\" cy=\"7\" r=\"4\"></circle>\n</svg>", "Задания": "<svg class=\"lucide lucide-list-checks\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M13 5h8\"></path>\n  <path d=\"M13 12h8\"></path>\n  <path d=\"M13 19h8\"></path>\n  <path d=\"m3 17 2 2 4-4\"></path>\n  <path d=\"m3 7 2 2 4-4\"></path>\n</svg>", "Призыв": "<svg class=\"lucide lucide-sparkles\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path>\n  <path d=\"M20 2v4\"></path>\n  <path d=\"M22 4h-4\"></path>\n  <circle cx=\"4\" cy=\"20\" r=\"2\"></circle>\n</svg>", "Персонажи": "<svg class=\"lucide lucide-users\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"></path>\n  <path d=\"M16 3.128a4 4 0 0 1 0 7.744\"></path>\n  <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"></path>\n  <circle cx=\"9\" cy=\"7\" r=\"4\"></circle>\n</svg>", "Магазин": "<svg class=\"lucide lucide-shopping-bag\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M16 10a4 4 0 0 1-8 0\"></path>\n  <path d=\"M3.103 6.034h17.794\"></path>\n  <path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\"></path>\n</svg>", "Банк": "<svg class=\"lucide lucide-landmark\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M10 18v-7\"></path>\n  <path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"></path>\n  <path d=\"M14 18v-7\"></path>\n  <path d=\"M18 18v-7\"></path>\n  <path d=\"M3 22h18\"></path>\n  <path d=\"M6 18v-7\"></path>\n</svg>", "Экономика": "<svg class=\"lucide lucide-chart-pie\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\"></path>\n  <path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\"></path>\n</svg>", "Рынок": "<svg class=\"lucide lucide-store\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\"></path>\n  <path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\"></path>\n  <path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\"></path>\n</svg>", "Зверушник": "<svg class=\"lucide lucide-paw-print\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <circle cx=\"11\" cy=\"4\" r=\"2\"></circle>\n  <circle cx=\"18\" cy=\"8\" r=\"2\"></circle>\n  <circle cx=\"20\" cy=\"16\" r=\"2\"></circle>\n  <path d=\"M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045q-.64-2.065-2.7-2.705A3.5 3.5 0 0 1 5.5 10Z\"></path>\n</svg>", "Трейды": "<svg class=\"lucide lucide-arrow-right-left\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"m16 3 4 4-4 4\"></path>\n  <path d=\"M20 7H4\"></path>\n  <path d=\"m8 21-4-4 4-4\"></path>\n  <path d=\"M4 17h16\"></path>\n</svg>", "5 Букв": "<svg class=\"lucide lucide-languages\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"m5 8 6 6\"></path>\n  <path d=\"m4 14 6-6 2-3\"></path>\n  <path d=\"M2 5h12\"></path>\n  <path d=\"M7 2h1\"></path>\n  <path d=\"m22 22-5-10-5 10\"></path>\n  <path d=\"M14 18h6\"></path>\n</svg>", "Ракетка": "<svg class=\"lucide lucide-rocket\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"></path>\n  <path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09\"></path>\n  <path d=\"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z\"></path>\n  <path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05\"></path>\n</svg>", "Минное поле": "<svg class=\"lucide lucide-bomb\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <circle cx=\"11\" cy=\"13\" r=\"9\"></circle>\n  <path d=\"M14.35 4.65 16.3 2.7a2.41 2.41 0 0 1 3.4 0l1.6 1.6a2.4 2.4 0 0 1 0 3.4l-1.95 1.95\"></path>\n  <path d=\"m22 2-1.5 1.5\"></path>\n</svg>", "Покер": "<svg class=\"lucide lucide-spade\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M12 18v4\"></path>\n  <path d=\"M2 14.499a5.5 5.5 0 0 0 9.591 3.675.6.6 0 0 1 .818.001A5.5 5.5 0 0 0 22 14.5c0-2.29-1.5-4-3-5.5l-5.492-5.312a2 2 0 0 0-3-.02L5 8.999c-1.5 1.5-3 3.2-3 5.5\"></path>\n</svg>", "Дурак": "<svg class=\"lucide lucide-club\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M17.28 9.05a5.5 5.5 0 1 0-10.56 0A5.5 5.5 0 1 0 12 17.66a5.5 5.5 0 1 0 5.28-8.6Z\"></path>\n  <path d=\"M12 17.66V22\"></path>\n</svg>", "Слоты": "<svg class=\"lucide lucide-dices\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <rect width=\"12\" height=\"12\" x=\"2\" y=\"10\" rx=\"2\" ry=\"2\"></rect>\n  <path d=\"m17.92 14 3.5-3.5a2.24 2.24 0 0 0 0-3l-5-4.92a2.24 2.24 0 0 0-3 0L10 6\"></path>\n  <path d=\"M6 18h.01\"></path>\n  <path d=\"M10 14h.01\"></path>\n  <path d=\"M15 6h.01\"></path>\n  <path d=\"M18 9h.01\"></path>\n</svg>", "Блэкджек": "<svg class=\"lucide lucide-diamond\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0Z\"></path>\n</svg>", "Рулетка": "<svg class=\"lucide lucide-target\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <circle cx=\"12\" cy=\"12\" r=\"10\"></circle>\n  <circle cx=\"12\" cy=\"12\" r=\"6\"></circle>\n  <circle cx=\"12\" cy=\"12\" r=\"2\"></circle>\n</svg>", "Орёл или решка": "<svg class=\"lucide lucide-circle-dollar-sign\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <circle cx=\"12\" cy=\"12\" r=\"10\"></circle>\n  <path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\"></path>\n  <path d=\"M12 18V6\"></path>\n</svg>"};
  const buttons=new Map();
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let page=null,selected=null;
  const mark=document.createElement('i');
  mark.className='railLight46';mark.setAttribute('aria-hidden','true');
  nav.prepend(mark);
  function paint(){
    if(!selected||!selected.offsetWidth)return;
    const rect=selected.getBoundingClientRect(),base=nav.getBoundingClientRect();
    mark.style.width=rect.width+'px';mark.style.height=rect.height+'px';
    mark.style.transform='translate3d('+(rect.left-base.left+nav.scrollLeft)+'px,'+(rect.top-base.top+nav.scrollTop)+'px,0)';
    mark.hidden=false;
  }
  function highlight(id){
    if(id==='workshop')id='cases';
    if(!buttons.has(id))return;
    const next=buttons.get(id),sameRoute=selected===next;
    selected=next;
    for(const button of buttons.values()){
      button.setAttribute('aria-pressed',String(selected===button));
      if(button===selected)button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    }
    const rail=nav.closest('.activity-sidebar');
    if(!sameRoute&&rail&&selected.offsetWidth){
      const box=selected.getBoundingClientRect(),edge=rail.getBoundingClientRect();
      const header=rail.querySelector('.activity-sidebar-header');
      const top=Math.max(edge.top+8,header?.getBoundingClientRect().bottom+4||0);
      if(box.bottom>edge.bottom-12)rail.scrollTop+=box.bottom-edge.bottom+18;
      else if(box.top<top)rail.scrollTop+=box.top-top-6;
    }
    paint();requestAnimationFrame(paint);
  }
  function animate(el,direction=1){
    if(el&&!reduced()&&!window.gameReduced)el.animate([{opacity:.56},{opacity:1}],{duration:285,easing:'cubic-bezier(.19,.85,.25,1)'});
  }
  function leave(expected){
    if(!page||(expected&&page!==expected))return;
    const old=page;
    page=null;
    old.hidden=true;
    document.body.classList.remove('subpage46');
    old.dispatchEvent(new Event('close'));
    highlight(document.body.dataset.game);
  }
  function present(panel,id){
    if(!panel.classList.contains('profilePage46'))lib.cancelProfileWarmup46?.();
    const from=selected?.dataset.route46;
    const within=(["summon","characters"].includes(id)&&["summon","characters"].includes(from))||(id==='workshop'&&from==='cases');
    if(page!==panel)leave();
    if(document.body.dataset.game!=='lobby'&&id!=='workshop')lib.go('lobby');
    page=panel;
    activityMenu?.close(false);
    document.body.classList.add('subpage46');
    panel.hidden=false;
    highlight(id);
    if(panel.classList.contains('profilePage46'))window.scrollTo({top:0,left:0,behavior:'instant'});
    else if(!within)animate(panel,ids.indexOf(from)>ids.indexOf(id)?-1:1);
  }
  window.MalfoidPages={present,highlight,leave};
  function open(id){
    activityMenu?.close(false);
    if(id==='market'||id==='shop')return lib.openProfile(()=>lib.journal?.(),id==='market'?4:3);
    if(document.body.dataset.game!=='lobby'&&id!=='trades')lib.go('lobby');
    if(id==='trades'){
      lib.go('cases');
      document.getElementById('cases-trades-tab').click();
      highlight(id);return;
    }
    pages.open(id==='characters'?'summon':id==='economy'?'bank':id,['characters','economy'].includes(id)?id:'');
  }
  ids.forEach((id,i)=>{
    let b=id==='profile'?nav.querySelector('.pnav34'):id==='tasks'?pages.rail:nav.querySelector('[data-game="'+id+'"]');
    if(!b){
      b=document.createElement('button');b.type='button';
      b.onclick=()=>open(id);
    }
    buttons.set(id,b);
    b.dataset.route46=id;b.title=labels[i];b.setAttribute('aria-label',labels[i]);
    const badge=b.querySelector('.m46badge');
    const approved=approvedIcons46[labels[i]]||approvedIcons46[id==="words"?"5 Букв":labels[i]];
    b.innerHTML='<span aria-hidden="true">'+(approved||'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+glyphs[i]+'</svg>')+'</span>';
    const label=document.createElement('span');label.className='routeLabel46';label.textContent=labels[i];b.append(label);if(badge){badge.hidden=true;badge.setAttribute('aria-hidden','true');b.append(badge);}
    if(i>=5)games.append(b);
  });
  const divider=document.createElement('hr');divider.className='railDivider46';divider.setAttribute('aria-hidden','true');games.insertBefore(divider,buttons.get('words'));
  const tasks=buttons.get('tasks'),trades=buttons.get('trades');
  const markAttention=(button,on,description)=>{if(!button)return;button.dataset.attention46=String(!!on);if(on)button.setAttribute('aria-description',description);else button.removeAttribute('aria-description')};
  const syncCount=()=>{
    markAttention(trades,lib.incoming>0,'Есть входящие трейды');
    for(const id of ['durak','poker','blackjack'])markAttention(buttons.get(id),lib.games.some(g=>g.game===id&&g.turn),'Ваш ход');
    if(tasks?.dataset.attention46==='true')tasks.setAttribute('aria-description','Есть незавершённые задания');else tasks?.removeAttribute('aria-description');
  };
  syncCount();setInterval(syncCount,1200);
  const obs=new ResizeObserver(paint);obs.observe(nav);obs.observe(games);
  nav.addEventListener('click',e=>{
    const button=e.target.closest('button[data-route46]');
    if(!button)return;
    if(page===pages.panel&&pages.locked()){
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    const key=button.dataset.route46;
    const wasWorkshop=page?.dataset.route==='workshop';
    // Keep the current rendered page until the profile route is ready.
    // Adjacent profile/shop/market buttons reuse that already-mounted frame.
    if(['profile','shop','market'].includes(key))return;
    lib.cancelProfileWarmup46?.();
    if(page!==pages.panel||!['tasks','bank','economy','summon','characters'].includes(key))leave();
    if(key==='cases'&&document.body.dataset.game==='cases')document.getElementById('cases-home').click();
    if(button.dataset.game){
      highlight(key);
      if(!(wasWorkshop&&key==='cases'))requestAnimationFrame(()=>animate(document.getElementById(button.getAttribute('aria-controls'))));
    }
  },true);
  document.getElementById('cases-trades-tab').addEventListener('click',()=>highlight('trades'));
  document.querySelector('.cases-nav').addEventListener('click',e=>{
    if(!e.target.closest('#cases-trades-tab,#market44'))highlight('cases');
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&page&&!page.hidden&&!pages.locked()&&!document.querySelector('dialog:modal'))leaveAndRestore();
  });
  function leaveAndRestore(){leave();highlight(document.body.dataset.game)}

  nav.classList.add('ready46');
  document.body.classList.add('shell46');
  highlight('lobby');
}
