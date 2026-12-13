(() => {
"use strict";
function probabilityChart(points,first,side) {
  if(points.length<2) return '<div class="pm-empty">История цен пока недоступна</div>';
  const last=points.at(-1)[0], start=points[0][0];
  const series=points.map(([time,p])=>[12+376*(time-start)/Math.max(1,last-start), 120-110*(side?1-p/1e6:p/1e6)]);
  const path=series.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const date=t=>new Date(t*1000).toLocaleDateString("ru-RU",{day:"numeric",month:"short"});
  return `<div class="pm-chart ${side?"pm-pink":""}">
    <div><b>${first}</b><small>За неделю</small></div>
    <svg viewBox="0 0 430 140" role="img" aria-label="Изменение рыночной оценки">
      <defs><linearGradient id="pm-gradient" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/>
      </linearGradient></defs>
      ${[10,65,120].map((y,i)=>`<path d="M12 ${y}H388" stroke="var(--line)" stroke-dasharray="3 4"/><text x="395" y="${y+4}" fill="var(--muted)" font-size="12">${100-i*50}%</text>`).join("")}
      <polygon points="12,120 ${path} 388,120" fill="url(#pm-gradient)"/>
      <polyline points="${path}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="388" cy="${series.at(-1)[1]}" r="4" fill="currentColor"/>
    </svg>
    <div><small>${date(start)}</small><small>${date(last)}</small></div>
  </div>`;
}

function mount({root,request,openExternal}) {
  const scale=1e6;
  const $=id=>root.querySelector("#pm-"+id);
  const esc=v=>String(v).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const num=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:4});
  const signed=n=>`${n>0?"+":""}${num(n)}`;
  const pct=n=>num(n/10000)+"%";
  const price=n=>n?num(n/scale):"—";
  const date=t=>new Date(t*1000).toLocaleString("ru-RU",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
  const gain=n=>`<b class="${n<0?"pm-negative":"pm-positive"}">${signed(n)}</b>`;
  const categories=["Все","Политика","Спорт","Криптовалюты","Технологии","Культура"];
  const tabs={catalog:"События",positions:"Портфель",history:"История",top:"Рейтинг"};
  const labels={buy:"Покупка",sell:"Продажа",settled:"Результат"};
  let restoreY=0;
  let active=false, busy=false, loading=false, tab="catalog", category="Все", selected=null, side=0, selling=false;
  let catalog=[], state={positions:[],notices:[],balance:0}, quote=null, points=null;
  let epoch=0, detail=0, latest=0, poll, watch, refresh, pending, lastCheck=0;
  root.innerHTML=`
    <div class="pm-head">
      <div><h1>Malfoid <span>Market</span></h1><small>Прогнозы на игровые монеты</small></div>
      <div class="pm-wallet"><small>Баланс</small><strong id="pm-balance">—</strong></div>
    </div>
    <div id="pm-notices" role="status"></div>
    <nav id="pm-nav" aria-label="Прогнозы">${Object.entries(tabs).map(([v,t])=>`<button data-tab="${v}">${t}</button>`).join("")}</nav>
    <div id="pm-filter">
      <div class="pm-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg>
        <input id="pm-query" type="search" placeholder="Поиск по событиям и участникам" aria-label="Поиск событий">
      </div>
      <div id="pm-categories" data-ai-no-swipe>${categories.map(c=>`<button data-cat="${c}">${c}</button>`).join("")}</div>
    </div>
    <div id="pm-error" role="alert" hidden></div>
    <div class="pm-layout">
      <section><div class="pm-heading"><h2 id="pm-title">События</h2><small id="pm-count"></small></div>
        <div id="pm-list"></div>
      </section>
      <aside id="pm-detail" hidden>
        <div class="pm-line"><small id="pm-tag"></small><button data-close aria-label="Закрыть событие">×</button></div>
        <h2 id="pm-question"></h2>
        <small id="pm-end"></small>
        <div id="pm-chart"></div>
        <div id="pm-outcomes"></div>
        <div class="pm-line pm-modes"><button data-mode="buy">Купить</button><button data-mode="sell">Продать</button></div>
        <form id="pm-form">
          <div class="pm-line"><label id="pm-unit" for="pm-amount">Сумма в монетах</label><small id="pm-limit"></small></div>
          <div class="pm-field"><input id="pm-amount" inputmode="numeric" pattern="[0-9]+" autocomplete="off" required><button type="button" data-max>Макс.</button></div>
          <div id="pm-estimate"></div>
          <button type="submit" id="pm-submit" disabled>Купить</button>
          <div id="pm-msg" role="status"></div>
        </form>
        <small id="pm-fresh"></small>
        <details><summary>Как рассчитывается прогноз</summary>
          <p>Покупка по лучшей цене предложения, продажа по лучшей цене спроса. Объём заявок на Polymarket в симуляции не учитывается. Цена может измениться до подтверждения.</p>
          <p>Одна выигравшая доля приносит одну монету, проигравшая — ноль. При разделении учитываем долю выплаты Polymarket. Списания округляем вверх, зачисления вниз.</p>
          <p>Минимум 10 монет. Лимит на вопрос — 100 000 долей. После окончания торгов ждём официального результата. Игровые монеты нельзя вывести на Polymarket.</p>
        </details>
        <a id="pm-source" target="_blank" rel="noopener noreferrer">Правила события на Polymarket ↗</a>
      </aside>
    </div>
    <footer>Данные Polymarket · Все сделки виртуальные</footer>`;
  function setError(text=""){
    $("error").hidden=!text;
    $("error").textContent=text;
    if(text)$("error").insertAdjacentHTML("beforeend",' <button data-retry>Повторить</button>');
  }
  function message(text="",bad=false){
    $("msg").textContent=text;
    $("msg").className=bad?"pm-negative":"pm-positive";
  }
  function held(i=side){
    return state.positions.find(p=>p.info.id===selected?.id&&p.side===i)?.shares||0;
  }
  function header(){
    $("balance").textContent=num(state.balance);
    $("notices").innerHTML=state.notices.map(n=>`<div class="pm-notice">
      <div><b>Прогноз рассчитан · +${num(n.coins)} мон.</b><div>${esc(n.question)} · ${esc(n.label)}</div></div>
      <button data-ack="${n.id}" aria-label="Отметить прочитанным">×</button></div>`).join("");
    for(const btn of $("nav").children)btn.setAttribute("aria-pressed",String(btn.dataset.tab===tab));
    for(const btn of $("categories").children)btn.setAttribute("aria-pressed",String(btn.dataset.cat===category));
    $("filter").hidden=tab!=="catalog";
    $("title").textContent={catalog:category==="Все"?"Популярное":category,positions:"Мои прогнозы",top:"Прибыль на сервере",history:"Последние операции"}[tab];
  }
  function card(row){
    const active=selected?.id===row.id;
    const percent=row.price/10000;
    return `<article class="pm-card" data-current="${active}" data-market="${esc(row.id)}">
      <div class="pm-line"><small class="pm-chip">${esc(row.category)}</small><small>${date(row.end)}</small></div>
      <button class="pm-title" data-index="0">${esc(row.question)}</button>
      <div class="pm-bar"><span style="width:${percent}%"></span></div>
      <div class="pm-pair">${row.labels.map((label,i)=>`<button data-index="${i}"><span>${esc(label)}</span><b>${pct(i?scale-row.price:row.price)}</b></button>`).join("")}</div>
      <small>Объём за 24 ч · $${num(row.volume)}</small>
    </article>`;
  }
  function list(){
    header();
    const isCatalog=tab==="catalog";
    $("list").className=isCatalog?"pm-cards":"";
    if(isCatalog){
      const query=$("query").value.trim().toLowerCase();
      const seen=new Set();
      const rows=catalog.filter(r=>{
        if(seen.has(r.id)||category!=="Все"&&category!==r.category||!([r.question,...r.labels].join(" ").toLowerCase().includes(query)))return false;
        seen.add(r.id);return true;
      });
      $("count").textContent=`${rows.length} · Polymarket`;
      $("list").innerHTML=rows.map(card).join("")||`<p class="pm-empty">${catalog.length?"По этим условиям событий нет.":loading?"Загружаем события…":"Ждём события от Polymarket. Обновим автоматически."}</p>`;
    }else if(tab==="positions"){
      $("count").textContent="Вложено "+num(state.positions.reduce((sum,p)=>sum+p.cost,0))+" мон.";
      $("list").innerHTML=state.positions.map(({info:r,side:i,shares,cost})=>`
        <button class="pm-row" data-market="${esc(r.id)}" data-index="${i}" data-owned="1">
          <div><small>${esc(r.category)} · ${date(r.end)}</small><b>${esc(r.question)}</b>
          <span>${esc(r.labels[i])} · ${num(shares)} долей</span></div>
          <div><small>Вложено</small><strong>${num(cost)}</strong><small>${r.end*1000<=Date.now()?"Ждём итог":"Открыть →"}</small></div>
        </button>`).join("")||'<p class="pm-empty">Здесь появятся купленные доли.</p>';
    }
  }
  async function ledger(){
    const n=++latest, view=tab;
    header();$("count").textContent=view==="top"?"Закрытые сделки":"До 50 записей";
    $("list").className="";$("list").textContent="Загружаем…";
    try{
      const data=await request(view);
      if(n!==latest||view!==tab)return;
      $("list").innerHTML=data.map((r,i)=>view==="top"?
        `<div class="pm-row"><div>${i+1}. ${esc(r.name)}${r.me?" · Вы":""}</div>${gain(r.pnl)}</div>`:
        `<div class="pm-row"><div><small>${date(r.time)} · ${labels[r.kind]}</small><b>${esc(r.question)}</b><span>${esc(r.label)} · ${num(r.shares)} долей</span></div>
          <div>${gain(r.coins)}<small>монет</small>${r.kind!=="buy"?`<small>Итог ${signed(r.pnl)}</small>`:""}</div></div>`).join("")||'<p class="pm-empty">Пока нет операций.</p>';
    }catch(e){if(n===latest)setError(e.message);}
  }
  function estimate(){
    const p=(selling?quote?.bid:quote?.ask)?.[side]||0;
    const max=selling?held():Math.min(state.balance,Math.floor((100000-held(0)-held(1))*p/scale));
    $("limit").textContent=`Доступно ${num(Math.max(0,max))}`;
    $("unit").textContent=selling?"Количество долей":"Сумма в монетах";
    $("amount").placeholder=selling?"От 1":"От 10";
    const amount=Number($("amount").value);
    const valid=/^\d+$/.test($("amount").value)&&amount>=(selling?1:10)&&amount<=max&&p>0;
    const qty=valid?(selling?amount:Math.floor(amount*scale/p)):0;
    const credit=Math.floor(qty*p/scale);
    $("submit").disabled=busy||!quote?.open||!valid||selling&&credit===0||Date.now()-lastCheck>22000;
    $("submit").textContent=(selling?"Продать":"Купить")+" · "+selected.labels[side];
    $("estimate").textContent=!quote?"Получаем котировки…":!quote.open?"Торги закрыты. Ожидается результат.":!p?"Сейчас нет встречной цены.":
      selling&&!held()?"У вас нет долей этого исхода.":!valid?`Цена доли ${price(p)} мон.`:
      selling?`К зачислению ${num(credit)} мон.`:`${num(qty)} долей · При выигрыше ${num(qty)} мон. · Прибыль ${signed(qty-Math.ceil(qty*p/scale))}`;
    return max;
  }
  function ticket(){
    if(!selected)return;
    $("outcomes").innerHTML=selected.labels.map((label,i)=>`<button data-side="${i}" aria-pressed="${i===side}"><b>${esc(label)}</b>
      <small>Купить ${price(quote?.ask[i])}</small><small>Продать ${price(quote?.bid[i])}</small></button>`).join("");
    for(const btn of root.querySelectorAll("[data-mode]"))btn.setAttribute("aria-pressed",String((btn.dataset.mode==="sell")===selling));
    $("chart").innerHTML=points?probabilityChart(points,esc(selected.labels[side]),side):'<div class="pm-empty">Загружаем график…</div>';
    $("fresh").textContent=quote?.open?"Котировка Polymarket · "+new Date(quote.time*1000).toLocaleTimeString("ru-RU"):"";
    estimate();
  }
  async function prices(){
    const n=detail;
    if(!active||!selected||busy||document.hidden)return;
    const market=selected.id;
    try{
      const data=await request("quote",{market});
      if(n!==detail||busy)return;
      quote=data;lastCheck=Date.now();ticket();
    }catch(e){
      if(n!==detail||busy)return;
      quote=null;ticket();$("estimate").textContent=e.message;
    }
  }
  function close(){
    detail++;clearInterval(watch);selected=null;quote=null;$("detail").hidden=true;
    root.removeAttribute("data-selected");
    for(const el of root.querySelectorAll("[data-current=true]"))el.dataset.current="false";
  }
  function showMarket(r,i,owned){
    if(!r||busy)return;
    restoreY=window.scrollY;close();selected=r;side=i;selling=owned;points=null;
    root.dataset.selected="true";$("detail").hidden=false;
    $("amount").value="";message();
    $("tag").textContent=r.category;$("question").textContent=r.question;
    $("end").textContent="Окончание · "+date(r.end);
    $("source").hidden=!r.slug;
    $("source").href="https://polymarket.com/event/"+encodeURIComponent(r.slug);
    ticket();list();
    const n=detail;
    request("chart",{market:r.id}).catch(()=>[]).then(data=>{if(n===detail){points=data;ticket();}});
    prices();watch=setInterval(prices,10000);
    $("detail").scrollTop=0;
    if(root.clientWidth<=890)$("detail").scrollIntoView({block:"start"});
  }
  async function load(includeCatalog){
    if(!active||loading)return;
    const n=epoch;
    loading=true;
    try{
      const [next,rows]=await Promise.all([request("state"),includeCatalog?request("catalog"):Promise.resolve(null)]);
      if(n!==epoch)return;
      state=next;
      if(rows)catalog=rows;
      setError();
      if(tab==="positions"||tab==="catalog"&&rows)list();else header();
      if(selected)estimate();
    }catch(e){if(n===epoch)setError(e.message);}
    finally{if(n===epoch)loading=false;}
  }
  async function submit(e){
    e.preventDefault();
    if(!selected||busy)return;
    estimate();if($("submit").disabled){prices();return;}
    const action=selling?"sell":"buy";
    const fields={market:selected.id,side,amount:Number($("amount").value),price:(selling?quote.bid:quote.ask)[side]};
    const signature=JSON.stringify([action,fields.market,fields.side,fields.amount]);
    if(pending?.signature!==signature)pending={signature,key:crypto.randomUUID()};
    busy=true;estimate();message("Подтверждаем цену…");
    const n=detail;
    try{
      const result=await request(action,{...fields,request:pending.key});
      pending=null;
      if(n===detail){
        $("amount").value="";
        message(result.repeat?"Заявка уже исполнена":`${selling?"Продано":"Куплено"} ${num(result.shares)} долей · ${signed(result.coins)} мон.`);
      }
    }catch(err){
      if(err.status&&err.status<500)pending=null;
      if(n===detail)message(pending?"Проверьте историю или повторите ту же заявку.":err.message,true);
    }finally{
      busy=false;
      if(active){
        epoch++;loading=false;await load(false);
        if(n===detail)prices();
      }
    }
  }
  if(openExternal)$("source").onclick=async e=>{
    e.preventDefault();
    try{await openExternal($("source").href);}
    catch{message("Discord не открыл ссылку. Попробуйте ещё раз.",true);}
  };
  $("query").oninput=list;
  $("amount").oninput=estimate;
  $("form").onsubmit=submit;
  root.addEventListener("click",async e=>{
    const button=e.target.closest("button");if(!button||busy)return;
    const d=button.dataset;
    if(d.tab){
      tab=d.tab;latest++;close();setError();
      if(tab==="history"||tab==="top")ledger();else {list();load(!catalog.length);}
    }else if(d.cat){category=d.cat;list();}
    else if(d.ack){
      try{await request("ack",{id:Number(d.ack)});await load(false);}catch(err){setError(err.message);}
    }else if("retry" in d){if(tab==="history"||tab==="top")ledger();else load(true);}
    else if("close" in d){close();if(root.clientWidth<=890)window.scrollTo(0,restoreY);}
    else if("index" in d){
      const id=button.closest("[data-market]").dataset.market;
      showMarket(catalog.find(r=>r.id===id)||state.positions.find(p=>p.info.id===id)?.info,+d.index,!!d.owned);
    }else if(d.mode||"side" in d){
      if(d.mode)selling=d.mode==="sell";else side=+d.side;
      $("amount").value="";message();ticket();
    }else if("max" in d){$("amount").value=String(estimate());estimate();}
  });
  return {
    show(){
      active=true;tab="catalog";load(true);list();
      poll=setInterval(()=>{if(!document.hidden&&!busy)load(!catalog.length);},12000);
      refresh=setInterval(()=>{if(!document.hidden&&!busy)load(true);},60000);
    },
    hide(){active=false;epoch++;latest++;loading=false;close();clearInterval(poll);clearInterval(refresh);}
  };
}
(window.CasinoGames ||= {}).forecasts = mount;
})();
