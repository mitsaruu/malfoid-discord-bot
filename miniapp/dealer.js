// The server owns the hand. This view receives the same public snapshot as the 2D table.
window.malfoidDealer = function ({root, game, table, controls, modes, status, clock}) {
  const section = document.createElement('section');
  section.className = 'dealer-room';
  section.hidden = true;
  section.innerHTML = `
    <div class="dealer-view">
      <div class="dealer-badge"><span>Malfoid</span><strong></strong></div>
      <div class="dealer-pot"></div>
      <div class="dealer-hands"></div>
    </div>
    <div class="dealer-info"><span role="status"></span><span class="dealer-caption"></span><span class="dealer-time"></span></div>`;
  table.before(section);
  const view = section.querySelector('.dealer-view');
  const label = section.querySelector('[role=status]');
  const extra = section.querySelector('.dealer-caption');
  const timer = section.querySelector('.dealer-time');
  const dealer = section.querySelector('strong');
  const pot = section.querySelector('.dealer-pot');
  const hands = section.querySelector('.dealer-hands');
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
      update(snapshot,true,true);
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
      const module = await (window.dealerPreview?.module ?? import('./dealer-scene.js?v=2'));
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
      update(snapshot, true, firstPreview);
      firstPreview = false;
    } catch (e) {
      if (gen === generation) { console.warn('Malfoid 3D',e); failed(); }
    }
  }
  function tick() {
    if (scene) timer.textContent = clock.hidden || window.dealerPreview ? '' : clock.textContent;
  }
  function update(data, isSolo, animate) {
    snapshot = data;
    solo = isSolo;
    toggle.hidden = !solo;
    if (!solo || !enabled) {
      if (scene || loading) { reset(); toggle.textContent = '3D'; }
      return 0;
    }
    if (!scene) {
      if (!loading) void load();
      return 0;
    }
    let duration;
    try {
      duration = scene.sync(data, animate, slow);
      if (playback) playback.hidden = !data?.table;
    } catch (error) { console.warn('Malfoid 3D', error); failed(); return 0; }
    const t = data?.table;
    tick();
    const key = JSON.stringify([t?.id, t?.turn, t?.phase, t?.status, t?.dealer, t?.players, t?.board, t?.seats, status.textContent]);
    if (key === messageKey) return 0;
    messageKey = key;
    clearTimeout(delayTimer);
    function summary() {
      controls.inert = false;
      hands.replaceChildren();
      label.textContent = status.textContent;
      dealer.textContent = pot.textContent = extra.textContent = '';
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
      if (game === 'blackjack') {
        const mine = t.players.find(p=>p.id === data.user_id)?.hands ?? [];
        dealer.textContent = t.dealer?.total ?? '';
        dealer.parentElement.setAttribute('aria-label','Malfoid · '+ (t.dealer?.cards??[]).map(c=>c??'закрытая карта').join(' '));
        mine.forEach(h=>hand((mine.length===1?'Вы · ':'')+h.total,h.cards,h.active));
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
