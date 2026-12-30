// The server owns the hand. This view receives the same public snapshot as the 2D table.
window.malfoidDealer = function ({root, avatars, game, table, controls, modes, status, clock}) {
  const section = document.createElement('section');
  section.className = 'dealer-room';
  section.hidden = true;
  section.innerHTML = `
    <div class="dealer-view">
      <div class="dealer-badge"><span>Malfoid</span><strong></strong></div>
      <div class="dealer-pot"></div>
      <div class="dealer-hands"></div>
      <div class="dealer-players"></div>
    </div>
    <details class="dealer-roster" hidden><summary>Игроки и ставки</summary><div></div></details>
    <div class="dealer-info"><span role="status"></span><span class="dealer-caption"></span><span class="dealer-time"></span></div>`;
  table.before(section);
  const view = section.querySelector('.dealer-view');
  const label = section.querySelector('[role=status]');
  const extra = section.querySelector('.dealer-caption');
  const timer = section.querySelector('.dealer-time');
  const dealer = section.querySelector('strong');
  const pot = section.querySelector('.dealer-pot');
  const hands = section.querySelector('.dealer-hands');
  const pins = section.querySelector('.dealer-players');
  const roster = section.querySelector('.dealer-roster');
  const list = roster.querySelector('div');
const value=c=>['2','3','4','5','6','7','8','9','10','J','Q','K','A'].indexOf(c.slice(0,-1))+2
function best(pool){
 let top
 function test(a){
 const freq=v=>a.filter(c=>value(c)===v).length
 const nums=[...new Set(a.map(value))].sort((a,b)=>freq(b)-freq(a)||b-a)
 const wheel=nums.join()==='14,5,4,3,2'
 if(wheel)nums.push(nums.shift())
 const seq=nums.length===5&&(wheel||nums[0]-nums[4]===4),flush=a.every(c=>c.at(-1)===a[0].at(-1))
 const [x,y]=nums.map(freq)
 const rank=seq&&flush?(nums[0]===14?9:8):x===4?7:x===3&&y===2?6:flush?5:seq?4:x===3?3:y===2?2:x===2?1:0
 const score=[0,1,2,3,4].reduce((s,i)=>s*15+(nums[i]||0),rank)
 if(!top||score>top.score)top={rank,score,cards:nums.flatMap(n=>a.filter(c=>value(c)===n))}
 }
 function choose(start,a){if(a.length===5)return test(a);for(let i=start;i<=pool.length-5+a.length;i++)choose(i+1,a.concat(pool[i]))}
 choose(0,[]);return top
}

  const bar=document.createElement('div')
  bar.className='v37-look'
  for(const [text,fn] of [['↶',()=>scene.turn(1)],['−',()=>scene.zoomBy(-.5)],['Карты +',()=>scene.zoomBy(.5)],['По центру',()=>scene.center()],['Весь стол',()=>scene.focus(2)],['↷',()=>scene.turn(-1)]]){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;if(text==='−'||text==='Карты +')b.setAttribute('aria-label',text==='−'?'Отдалить карты':'Приблизить карты');bar.append(b)
  }
  section.append(bar)
  function positionSeats(){
    if(!scene || solo || !pins.children.length) return;
    const visible=[];
    scene.anchors().forEach(({x,y,show},i)=>{
      const pin=pins.children[i];
      if(!pin)return;
      pin.hidden=!show;
      pin.style.maxWidth='24%';
      if(show)visible.push({pin,x,y,active:pin.classList.contains('current')});
    });
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h)return;
    const boxes=visible.map(item=>({...item,width:item.pin.offsetWidth,height:item.pin.offsetHeight}));
    const occupied=[{x:60,y:h*.04+15,width:120,height:30}];
    for(const box of boxes.sort((a,b)=>Number(b.active)-Number(a.active))){
      const {pin,width,height}=box;
      const x=Math.max(width/2+4,Math.min(w-width/2-4,box.x*w/100));
      const base=Math.max(height/2+4,Math.min(h-height/2-4,box.y*h/100));
      let y=base;
      for(let k=0;k<=20;k++){
        const row=base+(k<5?-k:k-4)*(height+6);
        if(row<height/2+3||row>h-height/2-3)continue;
        if(!occupied.some(b=>Math.abs(b.x-x)<(b.width+width)/2+4 && Math.abs(b.y-row)<(b.height+height)/2+4)){
          y=row;break;
        }
      }
      occupied.push({x,y,width,height});
      pin.style.left=x+'px';
      pin.style.top=y+'px';
    }
  }
  new ResizeObserver(()=>requestAnimationFrame(positionSeats)).observe(view);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = '3D';
  toggle.hidden = true;
  toggle.title = 'Переключить вид стола';
  modes.append(toggle);

  let firstPreview = Boolean(window.dealerPreview);
  let scene, snapshot, generation = 0, loading = false, enabled = true, solo = false;
  let delayTimer, messageKey;
  let slow=false,playback;
  if(window.dealerPreview){
    playback=document.createElement('div');
    playback.className='demo-playback';
    playback.innerHTML='<button type="button" class="repeat" aria-label="Повторить раздачу">↻ Повтор<span>ить раздачу</span></button><button type="button" aria-pressed="false" title="Замедлить раздачу">1×</button>';
    view.append(playback);
    const [repeat,speed]=playback.children;
    function replay(){
      if(!scene||!snapshot?.table)return;
      clearTimeout(delayTimer);
      scene.restart();
      messageKey=undefined;
      update(snapshot,solo,true);
    }
    repeat.onclick=replay;
    speed.onclick=()=>{
      slow=!slow;
      speed.textContent=slow?'0,5×':'1×';
      speed.setAttribute('aria-pressed',String(slow));
      replay();
    };
  }
  function reset() {
    generation++;
    clearTimeout(delayTimer);
    controls.inert = false;
    loading = false;
    scene?.dispose();
    scene = null;
    view.querySelector('canvas')?.remove();
    section.hidden = true;
    root.classList.remove('casino-3d');
    toggle.setAttribute('aria-pressed','false');
    messageKey = undefined;
  }
  function failed() {
    reset();
    enabled = false;
    toggle.textContent = 'Повторить 3D';
    toggle.title = 'Не удалось включить WebGL. Доступен обычный стол.';
  }
  async function load() {
    const gen = ++generation;
    loading = true;
    toggle.textContent = '3D…';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    view.prepend(canvas);
    try {
      const module = await (window.dealerPreview?.module ?? import('./dealer-scene.js?v=39'));
      if (gen !== generation) return;
      const result = await module.createScene(canvas,game,window.dealerPreview?.model,()=>{
        if (gen === generation) failed();
      });
      if (gen !== generation) { result.dispose(); return; }
      scene = result;
      loading = false;
      toggle.textContent = '3D';
      toggle.title = 'Переключить вид стола';
      toggle.setAttribute('aria-pressed','true');
      section.hidden = false;
      root.classList.add('casino-3d');
      update(snapshot, solo, firstPreview);
      firstPreview = false;
    } catch (e) {
      if (gen === generation) { console.warn('Malfoid 3D',e); failed(); }
    }
  }
  function tick() {
    if(scene && game==='poker'){
      const left=Number(clock.textContent.match(/(\d+)\s*с/)?.[1]||0)
      timer.style.setProperty('--time',Math.min(360,left*12)+'deg')
      timer.classList.toggle('countdown',!clock.hidden && snapshot?.table?.status==='playing')
    }
    if (scene) timer.textContent = clock.hidden || window.dealerPreview ? '' : clock.textContent;
  }
  function update(data, isSolo, animate) {
    snapshot = data;
    solo = isSolo;
    toggle.hidden = false;
    section.classList.toggle('dealer-online',!solo);
    if(game==='poker'&&!solo){
      dealer.previousElementSibling.textContent='Дилер · Malfoid';
    }
    if (!enabled) {
      if (scene || loading) { reset(); toggle.textContent = '3D'; }
      return 0;
    }
    if (!scene) {
      if (!loading) void load();
      return 0;
    }
    let duration;
    try {
      duration = scene.sync(data, animate, slow, !solo);
      if (playback) playback.hidden = !data?.table;
    } catch (error) { console.warn('Malfoid 3D', error); failed(); return 0; }
    const t = data?.table;
    tick();
    if(t){
      const index=solo?0:game==='poker'?t.you:t.players.findIndex(p=>p.id===data.user_id)
      scene.setEye(Math.max(0,index??0),positionSeats)
      if(game==='poker'&&t.status==='finished'){
        const winner=t.seats.filter(p=>p.won>0&&p.cards?.length===2)
        const pool=winner.length===1?[...winner[0].cards,...t.board]:[]
        if(pool.length>=5&&pool.every(Boolean))scene.highlight(best(pool).cards)
      }
      if((t.status==='finished'||t.phase==='result')&&section.dataset.lastResult!==String(t.id)){
        section.dataset.lastResult=String(t.id)
        const p=t.seats?.[index]
        scene.react(Math.sign(p?p.won+p.returned-p.committed:t.players?.[index]?.hands.reduce((v,h)=>v+h.payout-h.bet,0)||0))
      }
    }
    const key = JSON.stringify([solo,data?.user_id,t?.you,t?.id, t?.turn, t?.phase, t?.status, t?.dealer, t?.players, t?.board, t?.seats, status.textContent]);
    if (key === messageKey) return 0;
    messageKey = key;
    clearTimeout(delayTimer);
    function summary() {
      controls.inert = false;
      hands.replaceChildren();
      label.textContent = status.textContent;
      dealer.textContent = pot.textContent = extra.textContent = '';
      pins.replaceChildren();
      list.replaceChildren();
      roster.hidden = solo || !t;
      if(roster.hidden) roster.open=false;
      pot.removeAttribute('aria-label');
      dealer.parentElement.removeAttribute('aria-label');
      if (!t) return;
      const fmt = n => Number(n).toLocaleString('ru-RU');
      const net = n => (n>0?'+':'') + fmt(n);
      const hand = (text,cards,active) => {
        const tag = document.createElement('span');
        tag.textContent = text;
        tag.className = active ? 'current' : '';
        tag.setAttribute('aria-label', text + ' · ' + (cards??[]).join(' '));
        hands.append(tag);
      };
      if (!solo) {
        const poker=game==='poker';
        const players=poker?t.seats:t.players;
        const lobby=t.phase==='lobby'||t.status==='lobby';
        roster.querySelector('summary').textContent='Игроки и ставки · '+players.length;
        players.forEach((p,i)=>{
          const mine=poker?i===t.you:p.id===data.user_id;
          const name=mine?'Вы':p.name;
          const active=poker?t.actor===i:p.hands.some(h=>h.active);
          const chip=document.createElement('span');
          const line=document.createElement('div');
          chip.classList.toggle('current',active);
          chip.classList.toggle('mine',mine);
          let brief,full;
          if(poker){
            const role=[t.dealer===i?'D':'',t.small_blind_seat===i?'SB':'',t.big_blind_seat===i?'BB':''].filter(Boolean).join(' ');
            brief=p.folded?'Пас':p.won?'+'+fmt(p.won):p.all_in?'Олл-ин':fmt(p.stack);
            brief=[role,brief,p.street_bet?'· '+fmt(p.street_bet):''].filter(Boolean).join(' ');const cards=p.cards?.join(' ')??(lobby||p.folded?'':'Карты закрыты');
            full=[role,cards,'Стек '+fmt(p.stack),p.street_bet?'Ставка '+fmt(p.street_bet):'',
              p.folded?'Пас':'',p.all_in?'Олл-ин':'',p.won?'Выигрыш '+fmt(p.won):'',p.returned?'Возврат '+fmt(p.returned):''].filter(Boolean).join(' · ');
          }else{
            brief=p.hands.map(h=>(h.active&&p.hands.length>1?'›':'')+h.total).join('/')||fmt(p.bet);
            full=p.hands.map(h=>[h.active?'Ходит':'',h.cards.join(' ')+' = '+h.total,
              'Ставка '+fmt(h.bet),h.payout!=null?'Итог '+net(h.payout-h.bet):''].filter(Boolean).join(' · ')).join(' / ')||'Ставка '+fmt(p.bet);
          }
          const who=document.createElement('b');
          who.textContent=name;
          if(avatars)chip.append(avatars.image(p.id,name,active));
          chip.append(who,document.createTextNode(brief));
          line.textContent=(i+1)+'. '+name+' · '+full;
          chip.title=line.textContent;
          pins.append(chip);
          list.append(line);
        });
        if(poker){
          pot.textContent='Банк · '+fmt(t.pot);
          const me=t.seats[t.you];
          extra.textContent=me?.cards?'Карты · '+me.cards.join(' '):'';
          const last=table.querySelector('.poker-last:not([hidden])');
          if(last)extra.textContent+=(extra.textContent?'   ·   ':'')+last.textContent;
        }else{
          dealer.textContent=t.dealer?.total??'';
          const mine=players.find(p=>p.id===data.user_id);
          if(mine){
            mine.hands.forEach((h,i)=>hand('№'+(i+1)+' · '+h.total+' · '+fmt(h.bet),h.cards,h.active));const stake=mine.hands.reduce((sum,h)=>sum+h.bet,0)||mine.bet;
            pot.textContent='Ставка · '+fmt(stake);
            if(t.phase==='result'&&!t.refunded)extra.textContent='Итог · '+net(mine.hands.reduce((s,h)=>s+h.payout-h.bet,0));
            else extra.textContent=mine.hands.map(h=>(h.active?'› ':'')+h.cards.join(' ')+' = '+h.total).join('  /  ');
          }
        }
        positionSeats();
        return;
      }
      if (game === 'blackjack') {
        const mine = t.players.find(p=>p.id === data.user_id)?.hands ?? [];
        dealer.textContent = t.dealer?.total ?? '';
        dealer.parentElement.setAttribute('aria-label','Malfoid · '+ (t.dealer?.cards??[]).map(c=>c??'закрытая карта').join(' '));
        mine.forEach(h=>hand((mine.length===1?'Вы · ':'')+h.total+' · '+fmt(h.bet),h.cards,h.active));
        const total = mine.reduce((s,h)=>s+h.bet,0);
        if (total) pot.textContent = 'Ставка · '+fmt(total);
        if (t.phase==='result' && !t.refunded) {
          const gain = mine.reduce((s,h)=>s+h.payout-h.bet,0);
          label.textContent = (mine[0]?.outcome==='blackjack'?'Блэкджек':gain>0?'Вы выиграли':gain<0?'Победа Malfoid':'Ничья')+(gain?'  '+net(gain):'');
          extra.textContent = mine.map(h=>h.total+' против '+t.dealer.total).join('  ·  ');
        }
      } else {
        const me=t.seats[t.you], other=t.seats[1-t.you];
        dealer.textContent = fmt(other.stack);
        dealer.parentElement.setAttribute('aria-label','Malfoid · '+(other.cards??['карты закрыты']).join(' '));
        hand('Вы · '+fmt(me.stack),me.cards,t.actor===t.you);
        pot.textContent='Банк · '+fmt(t.pot);
        if (t.board.length) pot.setAttribute('aria-label',pot.textContent+' · '+t.board.join(' '));
        else pot.removeAttribute('aria-label');
        extra.textContent = table.querySelector('.poker-last')?.textContent ?? '';
        if(!t.last_action)extra.textContent = 'Блайнды '+data.small_blind+' / '+data.big_blind;
        if(t.status==='finished'){
          const gain = me.won+me.returned-me.committed;
          label.textContent = (gain>0?'Вы выиграли':gain<0?'Победа Malfoid':'Банк разделён')+(gain?'  '+net(gain):'');
          if(me.rank!=null)extra.textContent=['Старшая карта','Пара','Две пары','Тройка','Стрит','Флеш','Фулл-хаус','Каре','Стрит-флеш'][me.rank];
        }
      }
    }
    // A poll or somebody else's move must never block online controls or
    // cut off a running deal just because the turn/clock changed.
    if (!solo) { summary(); return duration; }
    if (duration) {
      controls.inert = true;
      label.textContent = 'Malfoid раздаёт карты…';
      extra.textContent = '';
      hands.replaceChildren();
      dealer.textContent = pot.textContent = '';
      delayTimer = setTimeout(()=>{ scene.settle(); summary(); },duration);
    } else { scene.settle(); summary(); }
    return duration;
  }
  toggle.addEventListener('click',()=>{
    enabled = !enabled;
    update(snapshot,solo,false);
  });
  return {update,tick,hide:reset,get active(){return Boolean(scene)}};
};
