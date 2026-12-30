"use strict";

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
  portrait.textContent=who[0].toUpperCase();
  profile?.avatar?.().then(blob=>{
    if(!blob)return;
    const img=el('img','');img.alt='';img.src=URL.createObjectURL(blob);
    img.onload=()=>URL.revokeObjectURL(img.src);
    portrait.replaceChildren(img);
  }).catch(()=>{});
  let selected='Все',now,stats={},incoming=0,tab=prefs.stars.length?0:1;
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
    find('.v-shortcuts').hidden=!!query||(!prefs.stars.length&&!prefs.recent.length);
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
    if(now!=='lobby'||document.querySelector('dialog[open]'))return;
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
  let profileFrame, online = {};
  async function presence44(){
    if(document.hidden)return;
    const game=profileFrame?.isConnected?'profile':navLinks.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.game||'lobby';
    try{
      online=Object.fromEntries((await api('api/rewards',{studio:'ping',page:game})).online);
      for(const b of [...navLinks,document.querySelector(".pnav34")].filter(Boolean)){
        const n=online[b.dataset.game||"profile"];
        b.querySelector('.online44')?.remove();
        if(n){
          const dot=el('small','online44','● '+n);
          dot.style.cssText='margin-left:auto;color:#62c893;font-size:11px;white-space:nowrap';
          dot.title='Сейчас в разделе';b.append(dot)
        }
      }
      profileFrame?.contentWindow?.refreshNav44?.()
    }catch{}
  }
  window.setInterval(presence44,25000);
  document.addEventListener('visibilitychange',presence44);
  for(const b of navLinks)b.addEventListener('click',()=>setTimeout(presence44,350));
  setTimeout(presence44,1500);
  function openProfile(openJournal,initial=0){
    const sheet=el('dialog','');
    sheet.style.cssText='padding:0;border:none;width:100vw;max-width:none;height:100dvh;max-height:none;background:#0f1111';
    const frame=el('iframe','');
    frame.title='Профиль Malfoid';
    frame.style.cssText='display:block;width:100%;height:100%;border:0';
    frame.rewards={who,avatar:()=>profile?.avatar?.(),read:body=>api('api/rewards',body),
      back:(legacy)=>{sheet.close();if(legacy)openJournal()}};
    profileFrame=frame;
    Object.assign(frame.rewards,{initial,nav:()=>navLinks.filter(b=>!b.hidden).map(b=>[b.dataset.game,b.title||b.lastChild.textContent.trim(),online[b.dataset.game]||0,icon(b.dataset.game)]),
      go:k=>{sheet.close();go(k)},trades:()=>{sheet.close();go('cases');document.getElementById('cases-trades-tab').click()}});
    frame.src='static/v40.html?v=4606';
    sheet.append(frame);
    document.body.append(sheet);
    sheet.onclose=()=>{sheet.remove();profileFrame=null;pulse();presence44()};
    sheet.showModal();presence44();
  };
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
  document.getElementById('app').append(wordTools);
  function apply(){
    window.gameReduced=!!(prefs.static||prefs.lite);
    window.gameEco=!!prefs.lite;
    window.GameAudio?.channels?.(prefs.music??100,prefs.effects??100);
    document.body.classList.toggle('arc-lite',!!prefs.lite);
    document.body.classList.toggle('arc-static',!!prefs.static||!!prefs.lite);
    document.body.dataset.coin=prefs.themes.coinflip||'classic';
    document.body.dataset.reels=prefs.themes.slots||'classic';
    document.body.dataset.back=prefs.themes.durak||'classic';
  }
  apply();
  find('.arc-options').onclick=()=>{
    const box=dialog('Настройки игр');
    for(const [key,text] of [['music','Музыка меню'],['effects','Эффекты']]){
      const label=el('label','arc-line',text),input=el('input','');
      input.type='range';input.min=0;input.max=100;input.value=prefs[key]??100;
      input.oninput=()=>{prefs[key]=Number(input.value);save();apply()};
      label.append(input);box.append(label);
    }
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
      species.set(pet.key||pet.name,pet);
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
      requestAnimationFrame(()=>{
        const host=document.getElementById(k);
        if(!host||k==='cases'||host.querySelector('.arc-log'))return;
        const area=el('details','arc-log');
        renderLog(area,k);host.append(area);
      });
    }
    if(k==='lobby'){
      rooms=[];games=[];loading=true;failed=false;
      selected='Все';search.value='';tab=prefs.stars.length?0:1;
      refresh();void checkTables();
      api('api/cases/trades').then(data=>{
        incoming=data.offers.filter(o=>o.recipient===data.viewer&&o.status==='pending').length;
        refresh();
      }).catch(()=>{});
    }
    if(k==='lobby'||names[k])void pulse();
  }
  const library44={openProfile,deviceStats,toggleRooms,enter,observe,prefs,save,dialog,species,go,icon,picture,refresh,apply,openTable,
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
  const collapse=button('Свернуть меню','M3 4h18v16H3z M9 4v16 M16 9l-3 3 3 3',()=>{
    prefs.folded=!prefs.folded;save();rail();window.dispatchEvent(new Event('resize'))
  });
  collapse.className='rail341';
  sidebar.querySelector('.activity-sidebar-header').append(collapse);
  for(const link of nav.querySelectorAll('button')){
    const name=link.textContent.trim();
    if(!link.title)link.title=name;
    if(!link.hasAttribute('aria-label'))link.setAttribute('aria-label',name)
  }
  function rail(){
    document.body.classList.toggle('fold341',!!prefs.folded);
    collapse.setAttribute('aria-label',collapse.title=prefs.folded?'Развернуть меню':'Свернуть меню');
    collapse.setAttribute('aria-expanded',String(!prefs.folded))
  }
  rail();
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
