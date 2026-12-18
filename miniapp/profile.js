"use strict";

function createPlayerProfile(lib,profile,api) {
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], root=$('#game-lobby');
const icons={back:'M19 12H4m7-7-7 7 7 7',chev:'M9 5l7 7-7 7',user:'M5 21v-2a7 5 0 0 1 14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',shield:'M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z M8 12l3 3 5-6',cup:'M6 3h12v5c0 11-12 11-12 0ZM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 16v5m-5 0h10',arrow:'M3 17l6-6 4 4 8-9m-6 0h6v6',card:'M5 3h14v18H5zM12 7l3 5-3 5-3-5Z',wallet:'M21 7H5a2 2 0 1 1 0-4h13v4M3 5v13q0 2 2 2h16V7M21 11h-6v5h6M18 13.5h.1',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',gem:'M3 9l4-5h10l4 5-9 12-9-12ZM3 9h18M8 9l4 12 4-12-4-5Z',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3',check:'M5 12l4 4L19 6',layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',chart:'M4 20v-6M11 20V4m7 16V9',plus:'M12 5v14M5 12h14',right:'M5 12h14m-6-6 6 6-6 6',left:'M19 12H5m6-6-6 6 6 6'};
const ic=k=>icons[k]?`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`:lib.icon(k);
const btn=(a,t,c='')=>`<button type="button" class="${c}" data-p34="${a}">${t}</button>`,coin='<i class="coin34"></i>',fmt=n=>Math.abs(n).toLocaleString('ru-RU'),sign=n=>(n<0?'−':n>0?'+':'')+fmt(n);
const games={poker:'Покер',rocket:'Ракетка',blackjack:'Блэкджек',mines:'Минное поле',words:'Слово дня',slots:'Слоты',roulette:'Рулетка',durak:'Дурак',coinflip:'Орёл или решка',cases:'Зверушник'};
const events=[['Roblox · Релиз игры','Китай-город','26 декабря · 21:00 МСК','2026-12-26T21:00:00+03:00'],['SpaceX · Окно запуска','Starship · Полёт 16','21 декабря · 00:00 МСК','2026-12-21T00:00:00+03:00']];
$('.arc-feature').insertAdjacentHTML('afterend',`<section class="events34" aria-label="Ближайшие события">${events.map(([tag,title,date],i)=>btn('event'+i,`<small>${tag}</small><b>${title}</b><span>${date}</span><strong class="time34"></strong><i>${ic('chev')}</i>`,'event34')).join('')}</section>`);
const pad=n=>String(n).padStart(2,'0');
function tick(){
 $$('.time34').forEach((el,i)=>{
 const n=Math.ceil((Date.parse(events[i][3])-Date.now())/1000);
 el.textContent=n>0?`${Math.floor(n/86400)} д ${pad(Math.floor(n/3600)%24)}:${pad(Math.floor(n/60)%60)}:${pad(n%60)}`:i?'Проверить окно запуска':'Время релиза наступило';
 })
}
tick();
const nav=$('#game-switch [data-game=lobby]');
nav.insertAdjacentHTML('afterend',btn('profile',`<span>${ic('user')}</span>Мой профиль`,'pnav34'));
root.insertAdjacentHTML('beforeend','<section class="p34" hidden></section>');
const page=$('.p34');
let portrait=$('.brand-mark img').src;
profile?.avatar?.().then(blob=>{
  if(!blob)return;
  portrait=URL.createObjectURL(blob);
  const avatar=page.querySelector('.forest34 img');
  if(avatar)avatar.src=portrait;
}).catch(()=>{});
let tab='Обзор',period=1,kind='Все',rows=[],budget=0,threshold=0,spent=0,earned=[],since='',error='',maxRows=50;
const periods=['День','Неделя','Месяц'],types=['Все','Монеты','Возвраты','Тренировка'];
const group=(key,list,selected)=>`<div class="group34">${list.map((v,i)=>`<button data-p34="${key}${i}" aria-pressed="${v===selected}">${v}</button>`).join('')}</div>`;
const picture=k=>`<i class="v-crop">${lib.picture(k).outerHTML}</i>`;
function gamesForPeriod(){return rows.filter(r=>r.age<[1,7,30][period])}
const total=rs=>rs.reduce((s,r)=>s+r.net,0);
function history(rs){
 return rs.length?rs.map(r=>btn('round:'+r.id,`${picture(r.k)}<div><b>${games[r.k]}</b><small>${r.age===0?'Сегодня':r.age===1?'Вчера':r.age+' дн. назад'} · ${r.time}</small></div><span class="outcome ${r.type==='Возвраты'?'refund34':''}">${r.type==='Возвраты'?'Возврат':r.score>0?'Победа':r.score<0?'Поражение':'Ничья'}</span><strong class="${r.net<0?'loss':r.net>0?'gain':''}">${sign(r.net)} ${r.type==='Тренировка'?'фиш.':coin}</strong>${ic('chev')}`,'log34')).join(''):'<p>За этот период записей нет.</p>'
}
function graph(rs){
 if(!rs.length)return '<p class="empty-chart34">Здесь появится график после первой партии за монеты.</p>';
 const a=[0];for(const r of rs.slice().reverse())a.push(a.at(-1)+r.net);
 const top=a.reduce((x,v)=>Math.max(x,v),1),min=a.reduce((x,v)=>Math.min(x,v),0),pts=a.map((v,i)=>[i*600/(a.length-1||1),107-(v-min)*96/(top-min)]);
 let d='M'+pts[0];
 for(let i=1;i<pts.length;i++){
 const [x,y]=pts[i-1],[u,v]=pts[i],m=(x+u)/2;
 d+=` C${m},${y} ${m},${v} ${u},${v}`
 }
 return `<svg class="graph34" viewBox="0 0 600 120" preserveAspectRatio="none" aria-label="Чистый результат по партиям"><defs><linearGradient id="fade34" x2="0" y2="100%"><stop stop-color="#7fe1ae" stop-opacity=".33"/><stop offset="1" stop-color="#7fe1ae" stop-opacity="0"/></linearGradient></defs><path d="M0 12H600M0 60H600M0 108H600" stroke="#38403c" stroke-dasharray="4 5"/><path d="${d} L600 120H0Z" fill="url(#fade34)"/><path class="stroke34" pathLength="1" d="${d}" fill="none" stroke="#96e2b9" stroke-width="3" vector-effect="non-scaling-stroke"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="5" fill="#adf1ca" stroke="#3b6954" stroke-width="3"/></svg>`
}
function paint(){
 const all=gamesForPeriod(),rs=all.filter(r=>r.type==='Монеты'),net=total(rs),wins=rs.filter(r=>r.score>0).length,loss=rs.filter(r=>r.score<0).length;
 const stats=[['Партий',rs.length],['Победы',wins],['Поражения',loss],['Ничьи',rs.length-wins-loss]];
 const progress=budget?Math.min(100,spent/budget*100):0;
 const tabs=['Обзор','История','Настройки'];
 const recent=kind==='Все'?all:all.filter(r=>r.type===kind);
 const dates=['Сегодня','7 дней','30 дней'];
 page.innerHTML=`<header class="phead34">${btn('home',ic('back'),'square34')}<h1>Мой профиль</h1>${btn('bell',ic('bell'),'square34')}${btn('settings',ic('gear'),'square34')}</header>
 <section class="forest34"><img src="${portrait}" alt=""><div><h2></h2><span></span></div><b>${coin} <span id="cash34">${lib.stats.balance==null?'—':signBalance(lib.stats.balance)}</span></b></section>
 <div class="ptabs34"><nav>${tabs.map((t,i)=>`<button aria-pressed="${tab===t}" data-p34="tab${i}">${t}</button>`).join('')}</nav>${tab!=='Настройки'?group('period',periods,periods[period]):''}</div>
 <div class="body34">${tab==='Обзор'?`<div class="col34"><article><div class="line34"><h3>Чистый результат</h3>${btn('flow',ic('wallet')+' Движение монет','link34')}</div>
 <div class="sum34 ${net<0?'loss':'gain'}">${sign(net)} ${coin}</div>
 ${graph(rs)}<div class="line34 axis34"><span>Начало периода</span><span>${dates[period]} · Партий ${rs.length}</span></div>
 <section class="metrics34">${stats.map(([label,n])=>`<div><small>${label}</small><strong>${n}</strong></div>`).join('')}</section></article>
 <article><div class="line34"><h3>Последние партии</h3>${btn('tab1','Вся история '+ic('chev'),'link34')}</div>${history(all.slice(0,4))}</article></div>
 <div class="col34"><article><div class="line34"><h3>Лимит на день</h3>${btn('limits',ic('shield'),'link34')}</div><div class="spent34"><b>${fmt(spent)}</b> <span>${budget?'из '+fmt(budget):'без лимита'}</span> ${coin}</div><div class="meter34"><i style="width:${progress}%"></i></div><div class="line34"><small>До 00:00 МСК</small>${btn('limits','Изменить','link34')}</div></article>
 <article><div class="line34"><h3>Достижения</h3>${btn('medals','Все '+ic('chev'),'link34')}</div>${medals().slice(0,3).join('')}</article>
 <article><div class="line34"><h3>Избранное</h3>${btn('home',ic('chev'),'link34')}</div><div class="likes34">${lib.prefs.stars.slice(0,4).map(k=>btn('play:'+k,picture(k)+'<small>'+games[k]+'</small>')).join('')||'<small style="grid-column:1/-1">Выберите игру на главной</small>'}</div></article></div>`:
 tab==='История'?`<div class="col34"><article><div class="line34"><h3>Журнал партий</h3>${btn('flow','Движение монет '+ic('chev'),'link34')}</div>${group('kind',types,kind)}${history(recent.slice(0,maxRows))}${recent.length>maxRows?btn('more','Показать ещё','link34'):''}</article></div><div class="col34"><article>${ledger(all)}</article></div>`:settings()}</div>
 <p class="note34">${error||(since?'Учёт с '+since+' МСК · Последние 30 дней':'Загрузка журнала…')}</p>`;
 page.querySelector('.forest34 h2').textContent=profile?.name||'Игрок';
 updateCash();
 if(tab==='Настройки'){
   loadPets();
   if(!since){
     for(const el of page.querySelectorAll('input[type=number],[data-p34=store],[data-p34=bet]'))el.disabled=true;
   }
 }
 for(const [key,label] of Object.entries({home:'Все игры',bell:'Уведомления',settings:'Настройки',limits:'Лимит ставок'})){
   for(const el of page.querySelectorAll('[data-p34="'+key+'"]'))el.setAttribute('aria-label',label);
 }
}
function signBalance(value){return Number(value).toLocaleString('ru-RU')}
function updateCash(){
 const cash=page.querySelector('#cash34');
 if(cash)cash.textContent=lib.stats.balance==null?'—':signBalance(lib.stats.balance);
 const info=page.querySelector('.forest34 div span');
 if(info)info.textContent=lib.stats.level!=null?'Уровень '+lib.stats.level:'На этом сервере';
}
function medals(){
 return [['cup','Стратег','10 побед в картах'],['gem','Коллекционер','Собрать 8 видов питомцев'],['rocket','До звёзд','Вывести на ×5'],['card','Своя игра','Сыграть 50 партий']].map(([key,title,desc],i)=>btn('medals',`<i>${ic(key)}</i><div><b>${title}</b><small>${desc}</small></div>${ic(earned[i]?'check':'lock')}`,'medal34'));
}


function show(on=true){
 if(on&&document.body.dataset.game!=='lobby')lib.go('lobby');
 root.classList.toggle('view34',on);page.hidden=!on;
 $('.pnav34').setAttribute('aria-pressed',String(on));
 nav.setAttribute('aria-pressed',String(!on));
 if(on){paint();void sync()}else if(document.body.dataset.game!=='lobby')nav.setAttribute('aria-pressed','false');window.scrollTo(0,0);
}

const originalProfile=$('.arc-user').onclick;
let sequence=Promise.resolve(),activeTables=[],lastData='',latest=0;
function sync(edit){
 const version=++latest;
 const initial=since?undefined:{stars:lib.prefs.stars,pets:lib.prefs.pets};
 sequence=sequence.then(async()=>{
   try {
     const data=await api('api/profile',{initial,edit});
     if(!Array.isArray(data.rows))throw Error('journal');
     if(version!==latest&&!edit)return true;
     const before=lastData,initialLoad=!since;
     lastData=JSON.stringify(data);
     const id=data.rows[0]?.id;
     if(id&&lib.prefs.lastRound&&id!==lib.prefs.lastRound)lib.prefs.unread=true;
     lib.prefs.lastRound=id||'0';
     if(version===latest){
       lib.prefs.stars=data.stars.filter(k=>Object.hasOwn(games,k));
       lib.prefs.pets=data.pets.map(String);
       document.dispatchEvent(new Event('malfoid:stars'));
     }
     lib.save();lib.refresh();
     rows=data.rows.filter(r=>Object.hasOwn(games,r.k)&&/^\d+$/.test(r.id)).map(r=>({...r,type:types[r.kind+1]}));
     ({budget,threshold,spent,medals:earned,since}=data);
     const changed=before!==lastData||error;
     error='';
     if(!page.hidden&&changed){
       if(tab!=='Настройки'||initialLoad)paint();
       else if(!edit && !page.querySelector('[data-dirty]') && !page.contains(document.activeElement)){
         $('#budget34').value=budget;
         $('#threshold34').value=threshold;
         paintStars()
       }
       else {page.querySelector('.note34').textContent='Учёт с '+since+' МСК · Последние 30 дней';paintStars()}
     }
     return true;
   }catch{
     error='Профиль не обновлён. Проверьте соединение и откройте профиль снова.';
     if(!page.hidden)page.querySelector('.note34').textContent=error;
     if(edit?.item){
       const box=lib.dialog('Не удалось сохранить звезду');
       box.append('Проверьте соединение и повторите действие.');
     }
     return false;
   }
 });
 return sequence
}
function paintStars(){
 for(const el of page.querySelectorAll('[data-pet-star]'))el.setAttribute('aria-pressed',String(lib.prefs.pets.includes(el.dataset.petStar)))
}
async function loadPets(){
 const panel=page.querySelector('.pets34');
 try{
   const data=await api('api/cases/inventory');
   if(!panel.isConnected)return;
   for(const {id,pet} of data.pets.slice(0,8)){
     const el=document.createElement('button');
     el.dataset.petStar=String(id);
     const img=document.createElement('img');img.alt='';
     img.src=pet.rarity==='secret'?'static/secret-pet-silhouette.webp':'static/pets/'+encodeURIComponent(pet.key)+'.webp';
     img.onerror=()=>img.replaceWith(pet.emoji||'');
     el.append(img,pet.name);el.insertAdjacentHTML('beforeend',ic('star'));
     el.onclick=async()=>{
       el.disabled=true;
       await sync({kind:'pets',item:String(id),on:!lib.prefs.pets.includes(String(id))});
       el.disabled=false
     };
     panel.append(el)
   }
   if(!data.pets.length)panel.append('Склад пуст.');
   paintStars()
 }catch{panel.append('Не удалось загрузить питомцев.')}
}
function notify(){
 lib.prefs.unread=false;lib.save();lib.refresh();
 activeTables=lib.games.slice();
 const messages=[];
 if(lib.incoming)messages.push(btn('trade',ic('layers')+'<div><b>Входящие обмены · '+lib.incoming+'</b><small>Открыть трейд</small></div>'+ic('chev'),'medal34'));
 activeTables.forEach((g,i)=>messages.push(btn('resume:'+i,ic(g.game)+`<div><b>${games[g.game]}${g.mode==='online'?' · Онлайн':''}</b><small>Вернуться за стол</small></div>`+ic('chev'),'medal34')));
 for(const r of rows.slice(0,6))messages.push(btn('round:'+r.id,ic('clock')+`<div><b>${games[r.k]} · ${r.kind===1?'Возврат':sign(r.net)+(r.kind===2?' фиш.':' мон.')}</b><small>Посмотреть итог</small></div>`+ic('chev'),'medal34'));
 modal('Уведомления',messages.join('')||'<p>Новых событий нет.</p>')
}

function ledger(all){
 const bank=all.filter(r=>r.type==='Монеты'),refunds=all.filter(r=>r.type==='Возвраты');
 const stakes=rs=>rs.reduce((a,r)=>a+r.stake,0);
 return `<h3>Движение монет</h3>${[['Ставки',-stakes(bank)-stakes(refunds)],['Выплаты',stakes(bank)+total(bank)],['Возвраты',stakes(refunds)],['Чистый итог',total(bank)]].map(([label,v])=>`<div class="line34 gap34">${label}<strong class="${v<0?'loss':'gain'}">${sign(v)} ${coin}</strong></div>`).join('')}<h3>Тренировка</h3><div class="line34 gap34">Отдельный итог <b>${sign(total(all.filter(r=>r.type==='Тренировка')))} фиш.</b></div><small>Возвраты компенсируют ставку. Фишки не меняют баланс монет.</small>`;
}
function settings(){
 return `<div class="col34"><article><div class="line34"><h3>Ставки</h3>${ic('shield')}</div>
 ${[['budget','Лимит расходов на день',budget],['threshold','Подтверждать ставки от',threshold]].map(([k,t,n])=>`<label class="line34 gap34">${t}<input aria-label="${t}" id="${k}34" type="number" inputmode="numeric" min="0" max="9999999" value="${n}"></label>`).join('')}
 <small>Ноль отключает ограничение. Лимит учитывает все игровые ставки и взносы до 00:00 МСК, включая возвращённые. На кейсы, биржу и прогнозы он не распространяется.</small>
 <div class="line34 gap34">${btn('store','Сохранить','mint34')}${btn('bet','Сохранить и проверить →','link34')}</div>
 <div id="limitInfo" role="status"></div></article>
 <article><h3>Защита от продажи</h3><small>Выбранные питомцы отмечены звёздочкой на складе.</small>
 <div class="pets34"></div>${btn('pets','Открыть склад '+ic('chev'),'link34')}</article></div>
 <div class="col34"><article><h3>На этом устройстве</h3>${[['music','Музыка'],['effects','Эффекты'],['static','Без анимаций'],['lite','Экономичный режим']].map(([k,t],i)=>`<label class="line34 gap34">${t}<input data-setting="${k}" ${i<2?`type="range" min="0" max="100" value="${lib.prefs[k]??100}"`:`type="checkbox" ${lib.prefs[k]?'checked':''}`}></label>`).join('')}${btn('themes','Оформление игр '+ic('chev'),'link34')}</article>
 <article><h3>Впечатления от Mini App</h3>${btn('feedback','Оставить отзыв','mint34')}</article><article><h3>На этом сервере</h3><small>Профиль, лимиты и избранное синхронизируются. Старые результаты хранятся отдельно в браузере.</small>${btn('local','Статистика на устройстве','link34')}</article></div>`;
}
function modal(title,content){
 $('dialog[open]')?.close();
 const box=lib.dialog(title);box.classList.add('d34');box.insertAdjacentHTML('beforeend',content);return box;
}
function event(i){
 const [tag,title,date]=events[i];
 modal(title,`<div class="poster34 ${i?'star34':''}"></div><small>${tag}</small><h3>${date}</h3>
 <div id="remain34">${$$('.time34')[i].textContent}</div>
 <p>${i?'Расчётное окно запуска длится 75 минут. SpaceX может изменить дату или время. Таймер показывает начало окна.':'Релиз игры «Китай-город» в Roblox. Зимняя Москва ждёт вас 26 декабря.'}</p>
 ${i?'<p><a href="https://www.spacex.com/launches/starship-flight-16" target="_blank" rel="noopener noreferrer">Страница полёта SpaceX ↗</a></p>':''}
 <div class="line34">${btn('calendar'+i,'В календарь','mint34')}${btn('event'+(1-i),i?'Китай-город →':'Starship →','link34')}</div>`).dataset.event=i;
}
function calendar(i){
 const e=events[i],n=Date.parse(e[3]);
 const utc=x=>new Date(x).toISOString().replaceAll(/[-:]/g,'').slice(0,15)+'Z';
 const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Malfoid//v34//RU','BEGIN:VEVENT','UID:malfoid-'+n+'@local','DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(n),'DTEND:'+utc(n+(i?75:30)*60000),'SUMMARY:'+e[1]+' — '+e[0],...(i?['STATUS:TENTATIVE','URL:https://www.spacex.com/launches/starship-flight-16']:[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
 const a=document.createElement('a');a.download=(i?'Starship-16':'Kitay-gorod')+'.ics';a.href=URL.createObjectURL(new Blob([file],{type:'text/calendar'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
const tags=['Обзор','История','Настройки'];
function screen(i){tab=tags[i];kind='Все';show();updateCash()}
function approve(n,dry=false){
 if(!Number.isSafeInteger(n)||n<=0)return Promise.resolve(false);
 if(dry&&budget&&spent+n>budget){
 modal('Лимит на день',`<p>Осталось ${fmt(Math.max(0,budget-spent))} монет. Ставка ${fmt(n)} превышает лимит.</p>${btn('close','Понятно','mint34')}`);
 return Promise.resolve(false);
 }
 if(dry&&(!threshold||n<threshold)){modal('Проверка ставки','<p>Ставка проходит без подтверждения. Списаний нет.</p>');return Promise.resolve(true)}
 return new Promise(resolve=>{
 const d=modal('Подтвердить ставку?',`<div class="sum34">${fmt(n)} ${coin}</div><p>${dry?'Проверка без списаний. ':''}${dry&&budget?'После ставки останется '+fmt(budget-spent-n)+' из дневного лимита.':''}</p><div class="line34">${btn('close','Отмена','link34')}<button class="mint34" id="yes34">Подтвердить</button></div>`);
 d.querySelector('#yes34').onclick=()=>{resolve(true);d.close();if(dry)modal('Проверка пройдена','<p>Ставка подтверждена. Списаний нет.</p>')};d.onclose=()=>{resolve(false);d.remove()}
 })
}
const originalSettings=$('.arc-options').onclick;
page.oninput=e=>{
 const x=e.target,k=x.dataset.setting;
 if(x.type==='number')x.dataset.dirty='1';
 if(!k)return;
 lib.prefs[k]=x.type==='range'?Number(x.value):x.checked;lib.save();lib.apply();
};
async function storeLimits(){
 const [n,t]=['budget','threshold'].map(k=>$('#'+k+'34').valueAsNumber);
 if(![n,t].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=9999999)){$('#limitInfo').textContent='Введите целые числа от 0 до 9 999 999.';return false}
 const saved=await sync({budget:n,threshold:t});
 const info=$('#limitInfo');
 if(saved)for(const input of page.querySelectorAll('[data-dirty]'))delete input.dataset.dirty;
 if(info)info.textContent=saved?'Настройки сохранены':'Сохранить настройки не удалось';
 return !!info&&saved
}
function changeTab(i){screen(i);$('.ptabs34').scrollIntoView({block:'nearest'})}
async function route(a,b){
 const i=Number(a.slice(-1));
 if(a==='profile'){activityMenu?.close(false);screen(0)}
 if(a==='home')show(false);
 if(a==='bell')notify();
 if(a==='settings'||a==='limits')screen(2);
 if(a==='local')originalProfile();
 if(a==='feedback')feedback();
 if(a==='more'){maxRows+=50;paint()}
 if(a.startsWith('resume:')){
   const table=activeTables[Number(a.slice(7))];
   if(table){$('dialog[open]')?.close();show(false);lib.openTable(table)}
 }
 if(a.startsWith('event'))event(i);
 if(a.startsWith('calendar'))calendar(i);
 if(a.startsWith('tab'))changeTab(i);
 if(a.startsWith('period')){period=i;paint()}
 if(a.startsWith('kind')){kind=types[i];paint()}
 if(a==='flow')modal(periods[period],ledger(gamesForPeriod()));
 if(a==='medals')modal('Достижения',medals().join('')+'<p>Галочкой отмечены полученные награды.</p>');
 if(a.startsWith('round:')){
 const r=rows.find(v=>v.id===a.slice(6));if(!r)return;
 const u=r.type==='Тренировка'?' фиш.':' '+coin;
 modal(games[r.k],`<small>${r.type} · ${r.score>0?'Победа':r.score<0?'Поражение':r.kind===1?'Отмена':'Ничья'} · ${r.time} МСК</small><div class="sum34 ${r.net<0?'loss':'gain'}">${sign(r.net)}${u}</div><div class="line34 gap34">Ставка <b>${fmt(r.stake)}${u}</b></div><div class="line34 gap34">${r.type==='Возвраты'?'Возврат':'Выплата'} <b>${fmt(r.net+r.stake)}${u}</b></div>${btn('play:'+r.k,'Открыть игру '+ic('right'),'mint34')}`);
 }
 if(a.startsWith('play:')||a==='pets'||a==='trade'){
 $('dialog[open]')?.close();show(false);lib.go(a.startsWith('play:')?a.slice(5):'cases');
 if(a==='trade'||a==='pets')$(a==='trade'?'#cases-trades-tab':'#cases-warehouse-tab').click()
 }
 if(a==='store')storeLimits();
 if(a==='themes'){originalSettings();$('dialog[open]').addEventListener('close',()=>{lib.save();lib.apply();paint()})}
 if(a==='bet'&&await storeLimits())modal('Проверка ставки',`<p>Использовано ${fmt(spent)} монет. Эта проверка не тратит монеты.</p><label class="line34 gap34">Сумма <input id="try34" type="number" value="1200" min="1"></label>${btn('checkbet','Проверить','mint34')}`);
 if(a==='checkbet'){const n=$('#try34').valueAsNumber;if(Number.isSafeInteger(n)&&n>0)approve(n,true);else $('#try34').focus()}
 if(a==='close')b.closest('dialog').close();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-p34]');
 if(b){route(b.dataset.p34,b);return}
 if(e.target.closest('#game-switch [data-game],.activity-sections button')&&!page.hidden)show(false);

});
$('.arc-alerts').onclick=notify;$('.arc-options').onclick=()=>screen(2);$('.arc-user').onclick=()=>screen(0);
document.addEventListener('keydown',e=>{if(page.hidden||$('dialog[open]'))return;
 if(e.key==='Escape'){e.stopImmediatePropagation();show(false)}
 if(e.key==='/')e.stopImmediatePropagation()
},true);
setInterval(()=>{
 tick();
 const d=$('dialog[open][data-event]');if(d)d.querySelector('#remain34').textContent=$$('.time34')[+d.dataset.event].textContent;
},1000);


for(let i=0;i<23;i++){
 const star=document.createElement('u');star.className='snow34';star.style.cssText=`left:${(i*79)%63+38}%;animation-delay:-${i*.83}s;animation-duration:${4+i%4}s`;$('.event34').append(star)
}


setupLibraryLayout(root,lib);
function feedback(){
 const d=modal('Оставить отзыв',`<form class="review341">
 <label>Как вам обновление?<select required name="rating"><option value="">Оценка от 1 до 5</option><option value="5">5 — Отлично</option><option value="4">4 — Хорошо</option><option value="3">3 — Средне</option><option value="2">2 — Плохо</option><option value="1">1 — Очень плохо</option></select></label>
 <label>Что стоит изменить?<textarea name="comment" rows="4" maxlength="800" placeholder="Например, стало сложнее найти игру"></textarea></label>
 <small>Отзыв сохранится на сервере для команды Malfoid. Не указывайте личные данные.</small>
 <p role="status"></p><button class="mint34">Отправить</button></form>`);
 const form=d.querySelector('form');
 form.onsubmit=async e=>{
   e.preventDefault();
   const send=form.querySelector('button');if(send.disabled)return;
   send.disabled=true;
   try{
     await api('api/feedback',{rating:+form.elements.rating.value,comment:form.elements.comment.value.trim(),compact:!!lib.prefs.compact});
     form.replaceChildren('Спасибо! Отзыв сохранён.');
   }catch(err){form.querySelector('p').textContent=err.message;send.disabled=false}
 }
}
return {sync,approve,show,updateCash};
}
