"use strict";

function createGameLibrary({root,profile,api,guild,navLinks}) {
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
  root.innerHTML=`
    <header class="arc-top">
      <div class="arc-intro"><small></small><h1 tabindex="-1">Все игры</h1></div>
      <label class="arc-search">${icon('search')}<input type="search" aria-label="Поиск игр" placeholder="Найти игру"></label>
      <div class="arc-account">
        <button aria-label="Настройки" class="arc-options">${icon('tune')}</button>
        <button aria-label="Уведомления" class="arc-alerts">${icon('bell')}</button>
        <button class="arc-user" aria-label="Профиль игрока"><span><strong>—</strong><small></small></span><i></i></button>
      </div>
    </header>
    <div class="arc-feature">
      <div class="arc-story">
        <small>КАРТОЧНЫЙ ЗАЛ</small><h2>Блэкджек</h2>
        <p>Один на один с&nbsp;Малфоид за&nbsp;3D-столом.</p>
        <button class="arc-start">За стол ${icon('next')}</button>
      </div>
      <aside class="arc-return"><h3></h3><div></div></aside>
    </div>
    <section class="arc-recent"><h3>Недавно играли</h3><div></div></section>
    <div class="arc-tools"><nav aria-label="Фильтр игр"></nav><small></small></div>
    <div class="arc-grid"></div><p class="arc-empty" hidden></p>`;
  const find=s=>root.querySelector(s);
  find('.arc-intro small').textContent='Привет, '+who;
  const portrait=find('.arc-user i');
  portrait.textContent=who[0].toUpperCase();
  profile?.avatar?.().then(blob=>{
    if(!blob)return;
    const img=el('img','');img.alt='';img.src=URL.createObjectURL(blob);
    img.onload=()=>URL.revokeObjectURL(img.src);
    portrait.replaceChildren(img);
  }).catch(()=>{});
  find('.arc-start').onclick=()=>go('blackjack');
  let selected='Все',now,stats={},incoming=0;
  const search=find('.arc-search input');
  const filters=['Все','Избранное','Карты','Аркада','Казино'];
  for(const title of filters){
    const b=button('',title,()=>{selected=title;refresh()});
    find('.arc-tools nav').append(b);
  }
  for(const b of original){
    const k=b.dataset.game;
    names[k]=b.querySelector('strong').textContent;
    b.classList.remove('game-card-feature');
    const card=cards[k]=el('article','arc-tile');
    card.dataset.id=k;
    b.title=b.querySelector('small').textContent;
    const label=b.querySelector('.game-card-info');
    label.replaceChildren(label.querySelector('strong'),counters[k]=el('small','arc-count',groups[k]));
    const star=stars[k]=button('arc-star','',()=>{
      prefs.stars=prefs.stars.includes(k)?prefs.stars.filter(v=>v!==k):[...prefs.stars,k];
      save();refresh();
    });
    star.innerHTML=icon('star');
    card.append(b,star);
  }
  find('.arc-grid').append(...order.map(k=>cards[k]));
  function quick(k,caption){
    const b=button('arc-quick','',()=>go(k));
    const text=el('span','');
    text.append(el('strong','',names[k]),el('small','',caption));
    const pic=el('span','arc-mini');pic.innerHTML=icon(k);
    b.append(pic,text);b.dataset.id=k;
    return b;
  }
  function refresh(){
    const query=search.value.trim().toLowerCase().replaceAll('ё','е');
    const filtering=!!query||selected!=='Все';
    find('.arc-feature').hidden=filtering;
    find('.arc-recent').hidden=filtering||!prefs.recent.length;
    find('.arc-recent div').replaceChildren(...prefs.recent.map(k=>quick(k,groups[k])));
    const current=order.filter(k=>prefs.unfinished[k]);
    const choices=current.length?current:prefs.stars.length?prefs.stars:['cases','rocket','words'];
    find('.arc-return h3').textContent=current.length?'Продолжить игру':prefs.stars.length?'Избранное':'Быстрый доступ';
    find('.arc-return div').replaceChildren(...choices.slice(0,3).map(k=>quick(k,prefs.unfinished[k]||groups[k])));
    let total=0;
    for(const k of order){
      const on=prefs.stars.includes(k);
      stars[k].setAttribute('aria-pressed',String(on));
      stars[k].setAttribute('aria-label',(on?'Убрать из избранного · ':'В избранное · ')+names[k]);
      const n=stats.counts?.[k];
      counters[k].textContent=stats.counts?money(n||0)+' в игре':groups[k];
      counters[k].classList.toggle('online',n>0);
      const show=(selected==='Все'||(selected==='Избранное'?on:groups[k]===selected))&&names[k].toLowerCase().replaceAll('ё','е').includes(query);
      cards[k].hidden=!show;
      if(show)total++;
    }
    for(const b of find('.arc-tools nav').children)b.setAttribute('aria-pressed',String(selected===b.textContent));
    find('.arc-tools small').textContent=total+' из '+order.length;
    find('.arc-empty').hidden=!!total;
    find('.arc-empty').textContent=query?'Совпадений нет. Попробуйте другое название.':'Нажмите звезду на обложке, чтобы закрепить игру.';
    find('.arc-alerts').classList.toggle('unread',incoming>0||!!prefs.unread);
    find('.arc-user strong').textContent=stats.balance!=null?money(stats.balance):'—';
    find('.arc-user small').textContent=stats.level!=null?'Уровень '+stats.level:'Профиль';
  }
  search.oninput=refresh;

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
    if(incoming)box.append(button('arc-start','Входящие трейды · '+incoming,()=>{
      box.close();go('cases');document.getElementById('cases-trades-tab').click();
    }));
    history(box,prefs.log.slice(0,6));
  };
  find('.arc-user').onclick=()=>{
    const box=dialog(who);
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
    box.append(el('h3','','Достижения'));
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
  let words;
  const share=button('','Скопировать результат',async()=>{
    if(!words?.finished)return;
    const marks={correct:'🟩',present:'🟨',absent:'⬛'};
    const text=[(words.lang==='ru'?'5 букв':'Wortjagd')+' · '+words.day+' · '+(words.won?words.rows.length:'×')+'/6',
      ...words.rows.map(r=>r.marks.map(m=>marks[m]||'⬛').join(''))].join('\n');
    try{await navigator.clipboard.writeText(text);share.textContent='Скопировано для Discord'}
    catch{const box=dialog('Результат без ответа');const field=el('textarea','');field.rows=8;field.value=text;box.append(field);field.select()}
  });
  const calendar=button('','Календарь',()=>{
    if(!words)return;
    const box=dialog('Календарь · '+(words.lang==='ru'?'5 букв':'Wortjagd'));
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
    const game=document.hidden?'':now;
    try{
      const data=await api('api/library',{game});
      if(game==='lobby'&&now===game){stats=data;refresh()}
    }catch{/* Keep the catalog usable without presence. */}
  }
  setInterval(()=>{if(!document.hidden&&(now==='lobby'||names[now]))void pulse()},22000);
  document.addEventListener('visibilitychange',pulse);
  function enter(k){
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
      refresh();
      api('api/cases/trades').then(data=>{
        incoming=data.offers.filter(o=>o.recipient===data.viewer&&o.status==='pending').length;
        refresh();
      }).catch(()=>{});
    }
    if(k==='lobby'||names[k])void pulse();
  }
  return {enter,observe,prefs,save,dialog,species};
}
