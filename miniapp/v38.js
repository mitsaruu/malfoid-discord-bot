'use strict'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],fmt=n=>n.toLocaleString('ru-RU')
const icons={
 bell:'M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7M10 20q2 2 4 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3M12 17v.2',
 wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M11 12h2',
 slots:'M2 5h20v14H2zM9 5v14m6-14v14M4 10h3l-2 4m6-4h2l-1 4m5-4h3l-2 4',
 undo:'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-2',chev:'M9 5l7 7-7 7',spin:'M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3',
 theme:'M4 14 14 4l6 6-10 10H4Z M10 8l6 6M4 20h16',close:'M5 5l14 14M5 19 19 5'
}
const ic=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
all('[data-i]').forEach(i=>i.outerHTML=ic(i.dataset.i))
const red=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36])
const tone=n=>!n?'green':red.has(n)?'red':'black'
const colors=['#c5ceda','#66ad91','#719eea','#dc6875','#ad8bea','#e7b968']
const chip=(v,i=-1)=>'<span class="chip" style="--c:'+colors[i<0?5:i]+'"><b>'+(v>=1000?(v/1000).toFixed(v>=10000?0:1)+'к':fmt(v))+'</b></span>'
const nominal=[10,25,50,100,250,500]
$('#chips').innerHTML=nominal.map((v,i)=>'<button data-value="'+v+'" class="'+(v===100?'chosen':'')+'">'+chip(v,i)+'</button>').join('')+'<input id="custom" aria-label="Свой номинал" type="number" placeholder="Своя" min="10">'
const names={}
function cell(key,name,col,row,mcol,mrow,cls=''){
 names[key]=name
 $('#board').insertAdjacentHTML('beforeend','<button data-key="'+key+'" class="'+cls+'" style="--x:'+col+';--y:'+row+';--a:'+mcol+';--b:'+mrow+'"><span>'+name+'</span></button>')
}
cell(0,'0',1,'1/span 3','1/-1',1,'green')
for(let k=0;k<36;k++)cell(k+1,k+1,2+Math.floor(k/3),3-k%3,1+k%6,2+Math.floor(k/6),tone(k+1))
for(let k=0;k<3;k++){
 cell('col'+k,'2:1',14,3-k,(1+k*2)+'/span 2',8,'small')
 names['col'+k]=(k+1)+'-я колонка'
 cell('doz'+k,(1+k*12)+'–'+(12+k*12),(2+k*4)+'/span 4',4,(1+k*2)+'/span 2',9,'group')
}
;['1–18','Чёт','Красное','Чёрное','Нечёт','19–36'].forEach((n,i)=>cell('out'+i,n,(2+i*2)+'/span 2',5,i+1,10,'outside '+(i===2?'red':i===3?'black':'')))
const badge=n=>'<span class="badge '+tone(n)+'">'+n+'</span>'
function paintBets(bets,locked){
 all('[data-key] .chip').forEach(el=>el.remove())
 const totals={},mine=bets.filter(b=>b.mine)
 for(const b of bets)totals[b.key]=(totals[b.key]||0)+b.value
 for(const [key,total] of Object.entries(totals)){
  $('[data-key="'+key+'"]').insertAdjacentHTML('beforeend',chip(total,nominal.indexOf(total)))
 }
 $('#stake').innerHTML='Ваши ставки <strong>'+fmt(mine.reduce((t,b)=>t+b.value,0))+'</strong>'
 $('#stickySum').textContent=fmt(mine.reduce((t,b)=>t+b.value,0))
 $('#undo').disabled=locked||!mine.length
 $('#slip').innerHTML=bets.length?bets.slice().reverse().map(b=>'<div class="bet">'+chip(b.value,nominal.indexOf(b.value))+'<b>'+(b.mine?'Вы':b.player)+'</b><span>'+names[b.key]+'</span><strong>'+fmt(b.value)+'</strong>'+(b.mine&&!locked?'<button aria-label="Отменить ставку" data-cancel="'+b.id+'">'+ic('close')+'</button>':'')+'</div>').join(''):'<p>Выберите фишку и нажмите на поле для ставки.</p>'
}
let wheel
if(location.hash!=='#slots')try {wheel=wheel3D($('#wheel'))}catch(e){console.warn(e)}
const fruits=['🍒','🍋','🍇','🥝','Семёрка','💎'],values=[[2,5,15],[3,7,25],[4,9,35],[6,13,50],[7,17,75],[7,24,120]]
const lines=[[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2]],titles=['Верхняя','Средняя','Нижняя','V-образная','Обратная V']
const symbol=n=>n===4?'<span role="img" aria-label="Золотая семёрка" class="seven">7</span>':fruits[n]
$('#rates').innerHTML='<div><small>Символ</small><small>3 шт.</small><small>4 шт.</small><small>5 шт.</small></div>'+values.map((row,i)=>'<div><span>'+symbol(i)+'</span>'+row.map(x=>'<b>×'+x+'</b>').join('')+'</div>').join('')
$('#lines').innerHTML=lines.map((l,i)=>'<button title="'+titles[i]+'" aria-label="'+titles[i]+'">'+Array.from({length:15},(_,j)=>'<i class="'+(l[j%5]===Math.floor(j/5)?'on':'')+'"></i>').join('')+'</button>').join('')
$('#series').innerHTML=[1,3,5,10,15,20,25,30].map(v=>'<option>'+v+'</option>').join('')
const exampleGrid=[[2,0,3,5,1],[1,1,1,1,0],[5,3,4,0,2]]
function machine(grid){
 const board=document.createElement('div');board.className='frame'
 board.innerHTML='<div class="reels">'+grid[0].map((_,c)=>'<div class="reel"><div class="strip">'+grid.map(row=>'<div>'+symbol(row[c])+'</div>').join('')+'</div></div>').join('')+'</div>'
 $('#cabinet').append(board)
 return board
}
function highlight(board,i,count){
 const path=lines[i].slice(0,count)
 path.forEach((y,x)=>board.querySelectorAll('.strip')[x].children[y].classList.add('match'))
 board.querySelector('.reels').insertAdjacentHTML('beforeend','<svg viewBox="0 0 500 300" preserveAspectRatio="none" class="payline"><polyline fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="4" points="'+path.map((v,x)=>(50+100*x)+','+(50+100*v)).join(' ')+'"/></svg>')
}
function view(g){
 $('#roulette').hidden=g!=='roulette';$('#slots').hidden=g!=='slots'
 $('h1').textContent=g==='roulette'?'Рулетка':'Слоты'
 all('[data-game]').forEach(b=>b.classList.toggle('on',b.dataset.game===g))
}
view(location.hash==='#slots'?'slots':'roulette')

;'use strict'
const rouletteTiers=[
 [1,'WIN',157,50],
 [100,'NICE WIN',189,250],
 [500,'BIG WIN',218,750],
 [1000,'SUPER WIN',266,2500],
 [5000,'EPIC WIN',306,7500],
 [10000,'MEGA WIN',348,25000],
 [50000,'ULTRA WIN',21,75000],
 [100000,'LEGENDARY WIN',42,150000]
]
function winLevel(net){
 return Number.isSafeInteger(net)?rouletteTiers.findLastIndex(([min])=>net>=min):-1
}
function personalWin(s){
 const record=s.history[0]
 if(!s.paid||record?.round!==s.round||winLevel(record.net)<0)return null
 return {net:record.net,round:s.round,number:s.result}
}
function setupVictory(dialog,motion){
 let current,seen=-1
 const close=()=>current?.close()
 function celebrate({net,round,number,detail},duration=4200){
  const level=winLevel(net)
  if(level<0)return
  close()
  const [,title,hue]=rouletteTiers[level]
  const box=document.createElement('dialog')
  current=box
  box.className='victory'
  box.setAttribute('aria-label',title+' · плюс '+fmt(net)+' монет')
  box.style.setProperty('--hue',hue)
  box.style.setProperty('--label-scale',Math.min(14,129/title.length)+'vw')
  box.innerHTML=`<div class="rays"></div><div class="glints"></div>
  <div class="reward">
   <div class="prize-emblem"><span></span>
    <svg viewBox="0 0 120 84" width="100%" aria-hidden="true">
     <path d="M17 25 39 42 60 10 81 42 103 25 92 62H28Z M29 69H91V76H29Z" fill="currentColor"/>
     <g fill="#fff5c3"><circle cx="60" cy="8" r="6"/><circle cx="15" cy="23" r="5"/><circle cx="105" cy="23" r="5"/></g>
     <path d="m60 31 9 13-9 12-9-12Z" fill="hsl(${hue} 72% 43%)"/>
    </svg><span></span></div>
   <div class="win-title" data-title="${title}">${title}</div>
   <div class="prize-total" aria-hidden="true"><i class="coin"></i><strong>+0</strong></div>
   <div class="win-detail">${round?'Раунд № '+String(round).slice(-6)+' · Выпало '+number:(detail||'Предпросмотр · Без начисления монет')}</div>
  </div>
  <button class="dismiss">Нажмите, чтобы закрыть</button>`
  document.body.append(box)
  const amount=box.querySelector('strong')
  if(!motion.matches){
   const particles=box.querySelector('.glints')
   for(let i=0;i<24+level*9;i++){
    const p=document.createElement('i')
    p.className=i%4===0?'coin':'spark'
    const a=2*Math.PI*Math.random(),distance=30+Math.random()*48
    p.style.cssText='--x:'+Math.cos(a)*distance+'vmax;--y:'+Math.sin(a)*distance+'vmax;--size:'+(0.4+Math.random()*1.25)+';animation-delay:'+Math.random()*.75+'s;animation-duration:'+(1.15+Math.random()*1.2)+'s'
    particles.append(p)
   }
  }
  box.onclick=()=>box.close()
  box.showModal()
  const start=performance.now(),length=Math.min(duration*.6,850+level*160)
  let frame
  function count(now){
   const t=motion.matches?1:Math.min(1,Math.max(0,(now-start)/length))
   amount.textContent='+'+fmt(Math.floor(net*(1-(1-t)**3)))
   if(t<1)frame=requestAnimationFrame(count)
   else amount.classList.add('settled')
  }
  count(start)
  const timer=setTimeout(()=>box.close(),duration)
  return new Promise(resolve=>{box.onclose=()=>{
   clearTimeout(timer);cancelAnimationFrame(frame);box.remove()
   if(current===box)current=null
   resolve()
  }})
 }
 $('#previewWin').onclick=()=>{
  const picker=dialog('Эффекты выигрыша','<p>Выберите уровень, чтобы посмотреть анимацию. Уровень зависит от чистой прибыли за раунд.</p><div class="tier-menu"></div>')
  rouletteTiers.forEach(([min,name,hue,example])=>{
   const button=document.createElement('button')
   button.style.setProperty('--hue',hue)
   button.innerHTML='<b>'+name+'</b><span>от '+fmt(min)+'</span>'
   button.onclick=()=>{picker.close();celebrate({net:example})}
   picker.querySelector('.tier-menu').append(button)
  })
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()})
 return {
  close,
  async slots(net,example,repeating){
   if(net<=0||document.hidden||$('dialog[open]'))return
   return celebrate({net,detail:example?'Пример · Без начисления монет':'Слоты · Чистый выигрыш'},repeating?1700:3150)
  },
  update(s,active){
   const win=personalWin(s)
   if(!win||seen===s.round)return
   seen=s.round
   if(!active||document.hidden||$('dialog[open]'))return
   const ms=s.start+23000-s.now
   if(ms>650)celebrate(win,Math.min(2800,ms))
  }
 }
}
if(typeof module!=='undefined')module.exports={winLevel,personalWin,rouletteTiers}

;'use strict';
if(window.frameElement?.gameRequest) init();
function init(){

 let state,offset=0,pending=false,polling=false,syncKey='',value=100,viewName=$('#slots').hidden?'roulette':'slots'
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let notifyTimer
 function note(text){
  const n=$('#toast');n.textContent=text;n.hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>n.hidden=true,2500)
 }
 function dialog(title,content){
  const box=document.createElement('dialog');box.className='d34'
  document.querySelector('dialog[open]')?.close()
  box.innerHTML='<div class="bar"><h2>'+title+'</h2><button class="close" aria-label="Закрыть">'+ic('close')+'</button></div>'+content
  document.body.append(box)
  box.querySelector('.close').onclick=()=>box.close()
  box.onclose=()=>box.remove()
  box.onclick=e=>{if(e.target===box&&e.target.getBoundingClientRect().top>e.clientY)box.close()}
  box.showModal()
  return box
 }
 const victory=setupVictory(dialog,motion)
 $('#help').onclick=()=>dialog(viewName==='roulette'?'Правила рулетки':'Правила слотов',viewName==='roulette'?
 '<p>Выберите фишку или введите сумму от 10. Нажатие на поле сразу размещает ставку. Снять последнюю можно кнопкой «Отменить», любую свою — крестиком в списке.</p><p>Приём ставок длится 15 секунд, вращение — 5, результат виден ещё 3 секунды. За точное число выплата ×36, за дюжину или колонку ×3, за остальные группы ×2. Ноль выигрывает только на поле 0.</p><p>На телефоне колонки слева направо начинаются с 1, 2 и 3. В историю попадают последние 10 раундов.</p>':
 '<p>От трёх одинаковых символов подряд с левого края. Нажмите на схему линии под таблицей выплат, чтобы увидеть пример. Каждый набор оплачивается отдельно.</p><p>«Пропустить» завершает анимацию текущего вращения. «Стоп» отменяет оставшиеся запуски серии. На всех автоматах «+» и «−» меняют общую ставку на один набор. Любая кнопка SPIN запускает выбранные наборы вместе. Общая стоимость указана на кнопке «Вращать». Пример выигрыша бесплатный.</p>')
 $('#historyBtn').onclick=()=>dialog('История раундов',state?.history.length?state.history.map(h=>'<div class="bet"><b>№ '+h.round.slice(-6)+'</b>'+badge(h.result)+'<strong>'+(h.net>0?'+':'')+(h.net==null?'—':fmt(h.net))+'</strong></div>').join(''):'<p>Здесь появятся номера и ваш итог после завершения раунда.</p>')
// Both games use the authenticated parent request, including wager confirmations.
 const host=window.frameElement
 const spaces={col0:'1st',col1:'2nd',col2:'3rd',doz0:'1-12',doz1:'13-24',doz2:'25-36',out0:'1-18',out1:'even',out2:'red',out3:'black',out4:'odd',out5:'19-36'}
 const field=Object.fromEntries(Object.entries(spaces).map(([k,v])=>[v,k]))
 const escapeName=name=>String(name).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const receiptNet=new Map()
 let receipt,loaded=false
 function adaptSpin(spin){
  const boards=spin.boards||[spin]
  return {grids:boards.map(b=>b.grid),prize:spin.payout,
   wins:boards.flatMap((board,b)=>board.wins.map(w=>({b,i:w.line,n:w.count,m:w.multiplier})))}
 }
 async function request(a={}){
  const now=Date.now()
  if(viewName==='slots'){
   const spin=a.type==='spin'
   const s=spin?await host.gameRequest('spin',{bet:String(a.value),boards:a.count,expected_round:receipt??null}):await host.gameRequest('state')
   const changed=s.spin&&receipt!==s.spin.id
   receipt=s.spin?.id??null
   if(spin&&!changed)throw Error('Результат уже учтён. Обновите игру.')
   return {now,max:s.max_bet,balance:s.balance,slots:changed?adaptSpin(s.spin):null}
  }
  const action=a.type||'state'
  const fields=action==='bet'?{round_id:a.round,request_id:crypto.randomUUID(),space:spaces[a.key]||a.key,bet:String(a.value)}:
   action==='cancel'?{round_id:a.round,request_id:a.id}:{}
  const s=await host.gameRequest(action,fields)
  const r=s.round,last=s.last_result,paid=r.phase==='results'&&!last?.refunded
  let mineIndex=0
  const bets=r.bets.map(b=>{
   const mine=b.user_id===s.user_id
   return {key:field[b.space]||b.space,value:b.amount,player:escapeName(b.name),mine,id:mine?r.your_bets[mineIndex++].request_id:null}
  })
  if(last&&!last.refunded)receiptNet.set(last.id,last.players.find(p=>p.id===s.user_id)?.net??0)
  if(receiptNet.size>12)receiptNet.delete(receiptNet.keys().next().value)
  const history=s.history.map(h=>({round:h.id,result:h.number,net:receiptNet.get(h.id)}))
  const elapsed=r.phase==='betting'?0:r.phase==='spinning'?15000:20000
  return {round:r.id,balance:s.balance,bets,paid,locked:r.phase!=='betting',result:r.number??last?.number??0,
   start:now-elapsed-r.duration_ms+r.remaining_ms,now:Date.now(),history,error:s.bet_error,refund:r.phase==='refunding'||r.phase==='results'&&last?.refunded}
 }
 function restoreSlots(data){
  if(!data)return
  boards.value=String(data.grids.length)
  buildBoards(data.grids.length)
  displayed=data.grids;results=data.wins;reward=data.prize
  shown.forEach((board,b)=>board.querySelectorAll('.strip').forEach((el,x)=>{
    el.innerHTML=displayed[b].map(r=>'<div>'+symbol(r[x])+'</div>').join('')
  }))
  results.forEach(w=>highlight(shown[w.b],w.i,w.n))
  arcade?.show(displayed,results,reward)
  $('#win').textContent='Последняя выплата · '+fmt(reward)
  $('#breakdown').textContent=results.length?'Линий · '+results.length:'Без совпадений'
  cost()
 }
 let serial=0,applied=0
 async function sync(action){
  const seq=++serial,started=Date.now()
  try{
   const s=await request(action)
   if(s.error)note(s.error)
   if(seq>applied&&(!state||s.now>=state.now)){
    applied=seq;state=s;offset=s.now-(Date.now()+started)/2
    $('#balance').textContent=fmt(s.balance)
    if(viewName==='slots'){
     if(!action)restoreSlots(s.slots)
     loaded=true
     return s
    }
    const key=JSON.stringify([s.round,s.locked,s.paid,s.bets])
    if(syncKey!==key){
     syncKey=key
     paintBets(s.bets,s.locked)
     $('#round').textContent='Раунд № '+s.round.slice(-6)
     $('#past').innerHTML=s.history.length?s.history.map(h=>badge(h.result)).join(''):'<small>Ожидаем первый результат</small>'
     $('#board').classList.toggle('locked',s.locked)
     all('[data-key]').forEach(b=>{b.classList.toggle('hit',s.paid&&String(s.result)===b.dataset.key);b.disabled=s.locked})
     $('#landed').hidden=!s.paid
     victory.update(s,viewName==='roulette')
     if(s.refund){$('#landed').hidden=false;$('#landed').textContent='Возврат ставок'}
     if(s.paid)$('#landed').textContent=s.result+' · '+['Чёрное','Красное','Зеро'][s.result===0?2:+red.has(s.result)]+(s.bets.some(b=>b.mine)?' · '+(s.history[0].net>0?'+':'')+fmt(s.history[0].net):'')
    }
   }
   if(!s.error)return s
  }catch(e){note(e.message||'Нет соединения');if(viewName==='slots'&&action){loaded=false;await sync()}}
 }
 async function poll(){
  if(!polling&&!pending&&host.isConnected&&!document.hidden&&(viewName!=='slots'||!loaded)){polling=true;await sync();polling=false}
 }
 poll();setInterval(poll,900)
 let drawKey='',stageKey=''
 function tick(){
  if(!host.isConnected||!state||viewName!=='roulette'||document.hidden)return
  const t=Date.now()+offset-state.start
  const stage=state.paid?2:state.locked?1:0
  const end=[15000,20000,23000][stage],left=Math.max(0,end-t)
  if(stageKey!==stage){
   if(stageKey!==''&&stage===1)parent.GameAudio?.play?.('roulette.launch')
   if(stageKey!==''&&stage===2){
    parent.GameAudio?.play?.('roulette.land')
    if(state.bets.some(b=>b.mine))parent.GameAudio?.play?.(state.history[0]?.net>0?'roulette.win':'roulette.loss',400)
   }
   stageKey=stage;$('#status b').textContent=['Приём ставок','Вращение','Результат'][stage]
   $('#miniStatus').textContent=$('#status b').textContent
   $('.stage').style.setProperty('--stage',['#a7e4c5','#f2c77f','#f4bdc9'][stage])
  }
  $('#timer').textContent='00:'+String(Math.ceil(left/1000)).padStart(2,'0')
  $('#miniTime').textContent=$('#timer').textContent
  $('.track div').style.width=Math.min(100,left/[150,50,30][stage])+'%'
  const p=stage===1&&!motion.matches?Math.max(0,Math.min(1,(t-15000)/5000)):1
  const n=stage===0||stage===1&&motion.matches?state.history[0]?.result??17:state.result
  const key=n+':'+p
  if(drawKey!==key){
   drawKey=key
   if(stage===1&&wheel&&!motion.matches&&Math.floor(p*37)!==Math.floor(Number(keyPrev)*37))parent.GameAudio?.play?.('roulette.tick')
   keyPrev=p
   if(wheel)wheel(p,n,state.history[0]?.result??17)
   else $('#fallback').style.transform='rotate('+(p*720)+'deg)'
  }
 }
 if(!wheel){
  $('#wheel').hidden=true
  $('.wheelbox').insertAdjacentHTML('afterbegin','<div id="fallback"></div>')
  const order=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26]
  $('#fallback').innerHTML=order.map((n,i)=>'<b class="'+tone(n)+'" style="transform:rotate('+i*360/37+'deg)">'+n+'</b>').join('')
 }
 let lastFrame=0,keyPrev=0
 function frame(ts){
  if(ts-lastFrame>(stageKey===1?15:100)){tick();lastFrame=ts}
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
 all('[data-value]').forEach(b=>b.onclick=()=>{
  $('#custom').value='';value=+b.dataset.value
  all('[data-value]').forEach(c=>c.classList.toggle('chosen',b===c))
 })
 $('#custom').oninput=e=>{value=e.target.valueAsNumber;all('[data-value]').forEach(c=>c.classList.remove('chosen'))}
 async function send(a){
  if(!state||pending||state.locked||Date.now()+offset-state.start>=15000)return
  if(a.type==='bet'&&(!Number.isSafeInteger(a.value)||a.value<10))return note('Минимальная ставка — 10 монет.')
  pending=true
  try{await sync({...a,round:state.round})}finally{pending=false}
 }
 $('#board').onclick=e=>{
  const b=e.target.closest('[data-key]')
  if(b)send({type:'bet',key:b.dataset.key,value})
 }
 $('#undo').onclick=()=>send({type:'cancel',id:state.bets.findLast(b=>b.mine)?.id})
 $('#slip').onclick=e=>{const b=e.target.closest('[data-cancel]');if(b)send({type:'cancel',id:b.dataset.cancel})}
 const theme=$('#theme'),amount=$('#amount'),boards=$('#boards'),series=$('#series')
 let arcade,wants3D=true,activeBoard=0,displayed=[],results=[],reward=0
 const wide=matchMedia('(min-width: 930px)'),framing=$('#framing'),stage=$('#arcade')
 function frameSlots(row){
  stage.dataset.view=row?'row':'single'
  framing.title=row?'Приблизить выбранный автомат':'Показать весь ряд'
  framing.setAttribute('aria-label',framing.title)
  framing.classList.toggle('zoomIn',row)
  arcade?.resize()
 }
 framing.onclick=()=>frameSlots(stage.dataset.view!=='row')
 wide.addEventListener('change',()=>frameSlots(wide.matches))
 frameSlots(wide.matches)
 const hues=[39,270,156,208,349]
 function setMode(real){
  if(spinning)return
  if(real&&!arcade){
   try{
    arcade=createArcade($('#arcade'),{
     busy:()=>spinning,
     spin:()=>play(),
     change:sign=>{
      if(spinning)return
      amount.value=Math.max(10,Math.floor(+amount.value||10)+sign*10)
      cost()
     }
    })
   }catch{
    real=false;$('#real').disabled=true;note('3D недоступно на этом устройстве. Включён режим 2D.')
   }
  }
  wants3D=real
  $('#slots').classList.toggle('in3d',real)
  $('#floor').hidden=!real
  $('#real').setAttribute('aria-pressed',String(real))
  $('#flat').setAttribute('aria-pressed',String(!real))
  if(real){
   arcade.skin(hues[theme.selectedIndex])
   arcade.show(displayed,results,reward)
   arcade.resize()
  }
  cost()
  focusBoard(activeBoard)
 }
 $('#flat').onclick=()=>setMode(false)
 $('#real').onclick=()=>setMode(true)
 let spinning=false,stopped=false,animations=[],shown=[],lastSkip=0
 theme.onchange=()=>{
  const hue=hues[theme.selectedIndex]
  arcade?.skin(hue)
  document.documentElement.style.setProperty('--h',hue)
  document.documentElement.style.setProperty('--accent','hsl('+hue+' 76% 74%)')
  try{localStorage.setItem('v38theme',theme.selectedIndex)}catch{}
 }
 try{theme.selectedIndex=Math.min(4,Math.max(0,Number(localStorage.getItem('v38theme')??({alt:1,green:2}[parent.document.body.dataset.reels]||0))||0))}catch{}
 theme.onchange()
 const randomGrid=()=>Array.from({length:3},()=>Array.from({length:5},()=>Math.floor(Math.random()*6)))
 function cost(){
  arcade?.setStake(+amount.value)
  $('#spin span').textContent='Вращать · '+fmt(Math.max(0,+amount.value)*+boards.value*+series.value)
 }
 const cabinet=$('#cabinet'),nav=$('#boardNav')
 function focusBoard(index){
  activeBoard=index
  if(wants3D){
   arcade?.select(index)
   markBoard()
   return
  }
  if(cabinet.scrollWidth<=cabinet.clientWidth)return
  cabinet.scrollTo({left:shown[index].offsetLeft,behavior:motion.matches?'instant':'smooth'})
 }
 function markBoard(){
  const index=wants3D?activeBoard:Math.round(cabinet.scrollLeft/(shown[1]?.offsetLeft||1))
  Array.from(nav.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
 }
 cabinet.addEventListener('scroll',markBoard)
 function buildBoards(count){
  cabinet.replaceChildren()
  nav.replaceChildren()
  cabinet.dataset.count=count
  activeBoard=0;displayed=Array.from({length:count},randomGrid);results=[];reward=0
  arcade?.show(displayed)
  arcade?.select(0)
  shown=Array.from({length:count},(_,i)=>{
   const board=machine(displayed[i])
   board.setAttribute('aria-label','Набор '+(i+1))
   const button=document.createElement('button')
   button.textContent='Набор '+(i+1)
   button.onclick=()=>focusBoard(i)
   nav.append(button)
   return board
  })
  cabinet.scrollLeft=0
  markBoard()
 }
 function reset(){
  buildBoards(+boards.value)
  $('#win').textContent='5 линий';$('#breakdown').textContent='Слева направо · от 3 совпадений'
  cost()
 }
 reset()
 if(viewName==='slots')setMode(true)
 amount.oninput=series.onchange=cost;boards.onchange=reset
 function skip(){animations.forEach(a=>a.finish())}
 function stopSeries(){stopped=true;skip()}
 $('#skip').onclick=()=>{lastSkip=Date.now();skip()}
 $('#stop').onclick=stopSeries
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSeries();else poll()})
 function clearLines(){
  all('.payline').forEach(el=>el.remove());all('.match').forEach(el=>el.classList.remove('match'))
 }
 function demo(line=1){
  if(spinning)return
  boards.value='1';cost()
  const grid=exampleGrid.map(r=>r.slice())
  if(line!==1){
    grid.forEach((r,y)=>r.forEach((_,x)=>r[x]=(y+x*2)%5))
    lines[line].forEach((y,x)=>grid[y][x]=5)
  }
  const m=line===1?7:120
  return play({grids:[grid],wins:[{b:0,i:line,n:line===1?4:5,m}],prize:m*100})
 }
 $('#example').onclick=()=>demo()
 all('#lines button').forEach((b,i)=>b.onclick=()=>{if(!spinning){$('.machine').scrollIntoView({block:'start'});demo(i)}})
 async function roll(data,stake,example){
  clearLines()
  $('#win').textContent='Вращение…';$('#breakdown').textContent=''
  if(shown.length!==data.grids.length){
   buildBoards(data.grids.length)
  }
  animations=[]
  const strips=shown.map(()=>[])
  shown.forEach((board,b)=>board.querySelectorAll('.strip').forEach((strip,c)=>{
   const count=10+c*3
   const dest=data.grids[b].map(r=>'<div>'+symbol(r[c])+'</div>').join('')
   const filler=Array.from({length:count-3},()=>Math.floor(Math.random()*6))
   const extra=filler.map(n=>'<div>'+symbol(n)+'</div>').join('')
   strip.innerHTML=dest+extra+strip.innerHTML
   const animation=strip.animate([{transform:'translateY(-'+count*100/3+'%)'},{transform:'translateY(1.7%)',offset:.94},{transform:'translateY(0%)'}],{duration:motion.matches||document.hidden?1:1050+c*235,easing:'cubic-bezier(.3,.02,.22,1)'})
   strips[b].push({icons:[...data.grids[b].map(r=>r[c]),...filler,...displayed[b].map(r=>r[c])],offset:count,distance:count,animation})
   animations.push(animation)
   animation.onfinish=()=>{while(strip.children.length>3)strip.lastChild.remove()}
  }))
  if(wants3D){arcade.setStake(stake);arcade.spin(strips)}
  $('#skip').hidden=false
  await Promise.all(animations.map(a=>a.finished))
  $('#skip').hidden=true
  animations.forEach(a=>{const el=a.effect.target;while(el.children.length>3)el.lastChild.remove();a.onfinish=null})
  animations=[]
  displayed=data.grids;results=data.wins;reward=data.prize
  if(wants3D){
   arcade.show(displayed,results,reward)
   if(results.length)focusBoard(results[0].b)
  }
  const sum=data.prize
  $('#win').textContent=(example?'Пример':'Выплата')+' · '+fmt(sum)
  $('#breakdown').textContent=data.wins.length?'':'Без совпадений'
  data.wins.forEach(w=>{
    highlight(shown[w.b],w.i,w.n)
    const line=document.createElement('button')
    line.textContent=(shown.length>1?'№ '+(w.b+1)+' · ':'')+titles[w.i]+' · '+w.n+' симв. · '+fmt(stake)+' × '+w.m+' = '+fmt(w.m*stake)
    line.onclick=()=>{if(wants3D)arcade.highlight(w);focusBoard(w.b);clearLines();highlight(shown[w.b],w.i,w.n)}
    $('#breakdown').append(line)
  })
 }
 async function play(example){
  if(spinning||Date.now()-lastSkip<220)return
  const count=+boards.value,repeats=example?1:+series.value,stake=example?100:+amount.value
  if(!example&&!loaded)return note("Дождитесь загрузки баланса.")
  if(!example&&stake>state.max)return note('Максимальная ставка на набор · '+fmt(state.max))
  if(!example&&(!Number.isSafeInteger(stake)||stake<10||stake*count*repeats>state?.balance))return note('Минимум 10 монет. Проверьте стоимость серии.')
  spinning=true;stopped=false
  if(grab)release(true)
  if(!motion.matches)arm.animate([{top:getComputedStyle(arm).top},{top:'61%',offset:.38},{top:'19%',offset:.88},{top:'21%'}],{duration:570,easing:'ease-in-out'})
  const controls=[$('#flat'),$('#real'),lever,boards,series,amount,$('#spin'),$('#example'),...all('#lines button')]
  controls.forEach(b=>b.disabled=true)
  $('#stop').hidden=repeats===1
  try{
   for(let j=0;j<repeats&&!stopped&&host.isConnected&&!document.hidden;j++){
    if(!example)$('#spin span').textContent=(j+1)+' / '+repeats
    const data=example||(await sync({type:'spin',value:stake,count,ticket:crypto.randomUUID()}))?.slots
    if(!data)break
    await roll(data,stake,!!example)
    const net=data.prize-stake*data.grids.length
    if(net>0&&viewName==='slots'&&!document.hidden){
     await new Promise(resolve=>setTimeout(resolve,480))
     if(viewName==='slots'&&!document.hidden)await victory.slots(net,!!example,repeats>1)
    }
    if(j+1<repeats&&!stopped)await new Promise(r=>setTimeout(r,700))
   }
  }finally{
   $('#stop').hidden=$('#skip').hidden=true
   controls.forEach(b=>b.disabled=false);spinning=false;cost()
  }
 }
 const lever=$('#lever'),arm=$('.arm')
 let grab=null,ignoreClick=false
 function release(cancel=false){
  if(!grab)return
  const {distance}=grab
  grab=null
  lever.classList.remove('drag')
  arm.style.top=''
  ignoreClick=true
  if(!cancel&&(distance>=.36||Math.abs(distance)<.07)) play()
 }
 lever.onpointerdown=e=>{
  if(lever.disabled||grab||e.button!==0)return
  ignoreClick=false
  lever.setPointerCapture(e.pointerId)
  grab={id:e.pointerId,y:e.clientY,distance:0}
  lever.classList.add('drag')
 }
 lever.onpointermove=e=>{
  if(grab?.id!==e.pointerId)return
  grab.distance=(e.clientY-grab.y)/arm.offsetHeight
  arm.style.top=(21+Math.min(1,Math.max(0,grab.distance))*40)+'%'
 }
 lever.onpointerup=e=>{if(grab?.id===e.pointerId)release()}
 lever.onlostpointercapture=lever.onpointercancel=e=>{if(grab?.id===e.pointerId)release(true)}
 lever.onclick=e=>{if(!e.detail||!ignoreClick)play();ignoreClick=false}
 $('#maximum').onclick=()=>{
  if(loaded&&!spinning){amount.value=Math.min(state.max,Math.floor(state.balance/(+boards.value * +series.value)));cost()}
 }
 $('#spin').onclick=()=>play()
 host.ready=true
}
