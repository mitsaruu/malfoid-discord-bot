(() => {
"use strict";
const markets=[
  ["Криптовалюты","BTC ETH SOL BNB XRP DOGE TON ADA LTC TRX AVAX LINK DOT SHIB PEPE"],
  ["Акции США","NVDA AAPL MSFT GOOGL TSLA AMZN META AMD INTC NFLX KO MCD RBLX TTWO DIS"],
  ["Акции США · кандидаты","JPM V MA WMT COST NKE PEP SBUX ORCL CRM QCOM AVGO UBER ABNB F"],
  ["Мосбиржа · кандидаты","SBER VTBR GAZP LKOH ROSN NVTK TATN YDEX GMKN PLZL"]
].flatMap(([sector,list])=>list.split(" ").map(symbol=>({symbol,sector})));
const closed=new Set(["sell","close","take","stop","liquidation"]);
function report(rows){
  let start=null,held=0,count=0,wins=0,total=0,peak=0,drawdown=0,fees=0,best=null,worst=null,trades=0;
  const days=new Map(),lines=["UTC,Symbol,Action,USD,BalanceChange,Fee,NetPnL,HeldSeconds"];
  for(const [ts,kind,price,amount,fee,pnl] of rows){
    const stamp=new Date(ts*1000).toISOString();
    let duration="";
    fees+=Math.round(fee*100);
    if(kind==="long"||kind==="short")start=ts;
    if(closed.has(kind)){
      if(kind!=="sell"&&start!==null){
        duration=Math.max(0,ts-start);held+=duration;count++;start=null;
      }
      const cents=Math.round(pnl*100),day=stamp.slice(0,10);
      trades++;wins+=cents>0;total+=cents;peak=Math.max(peak,total);drawdown=Math.max(drawdown,peak-total);
      best=Math.max(best??pnl,pnl);worst=Math.min(worst??pnl,pnl);
      days.set(day,(days.get(day)||0)+cents);
    }
    lines.push([stamp,"BTC/USD",kind,(price/100).toFixed(2),amount,fee,closed.has(kind)?pnl:"",duration].join(","));
  }
  return {trades,wins,total:total/100,fees:fees/100,best,worst,drawdown:drawdown/100,seconds:count?Math.round(held/count):null,days,csv:lines.join("\r\n")};
}
if(typeof module!=="undefined"&&module.exports){module.exports={markets,report};return}
function chartView(canvas, label) {
  const ctx=canvas.getContext("2d");
  let rows=[], interval=5, count=0, offset=0, cursor, drag, state;
  const price=n=>(n/100).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2});
  const time=t=>new Date(t*1000).toLocaleString("ru-RU",interval>=240?{day:"2-digit",month:"short"}:{hour:"2-digit",minute:"2-digit"});
  function paint() {
    const w=canvas.clientWidth,h=canvas.clientHeight,r=devicePixelRatio||1;
    if(!w||!h) return;
    canvas.width=w*r; canvas.height=h*r; ctx.scale(r,r);
    ctx.font="11px system-ui";ctx.textBaseline="middle";
    if(!rows.length){ctx.fillStyle="#a6ada7";ctx.fillText("Загружаем свечи Kraken…",16,h/2);return;}
    const end=rows.length-offset, data=rows.slice(Math.max(0,end-count),end);
    const width=w-76,step=width/data.length, up="#68d9a1", down="#fa808b";
    const upper=Math.max(...data.map(row=>row[2])),lower=Math.min(...data.map(row=>row[3]));
    const span=Math.max(100,upper-lower), y=v=>16+(upper-v)*(h-56)/span;
    function line(x1,y1,x2,y2,color,dash=[]){
      ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    const grid="#2a302d";
    for(let i=0;i<6;i++){
      const n=upper-span*i/5;
      line(0,y(n),width,y(n),grid);ctx.fillStyle="#a6ada7";ctx.fillText(price(n),width+7,y(n));
    }
    const spacing=Math.max(1,Math.ceil(76/step));
    data.forEach(([t,o,high,low,c],i)=>{
      const x=step*(i+.5), size=Math.max(1,step*.67),color=c>=o?up:down;
      if(i%spacing===0){
        line(x,4,x,h-26,grid);ctx.fillStyle="#a6ada7";ctx.fillText(time(t),Math.max(1,x-16),h-10);
      }
      line(x,y(high),x,y(low),color);
      ctx.fillStyle=color;ctx.fillRect(x-size/2,Math.min(y(o),y(c)),size,Math.max(1,Math.abs(y(c)-y(o))));
    });
    function marker(n,color,title){
      if(!n) return;
      const yy=Math.max(10,Math.min(h-31,y(n)));
      const text=(y(n)<0?"↑ ":y(n)>h-26?"↓ ":"")+title+" "+price(n);
      line(0,yy,width,yy,color,[4,4]);
      const len=ctx.measureText(text).width+11, x=title?0:w-len;
      ctx.fillStyle=color;ctx.fillRect(x,yy-9,len,18);ctx.fillStyle="#0a1712";ctx.fillText(text,x+5,yy);
    }
    const a=state?.position;
    if(a){marker(a.entry,"#aac6f2","Вход");marker(a.liq,"#ffb96a","Ликв.");}
    if(!offset) marker(state?.price,"#a9dec0","");
    let index=data.length-1;
    if(cursor!=null){index=Math.max(0,Math.min(index,Math.floor(cursor/step)));const x=(index+.5)*step;line(x,0,x,h-26,"#bdc9bf",[3,3]);}
    const [ts,o,hi,lo,c]=data[index];
    label.textContent=`${time(ts)}   Откр. ${price(o)}   Макс. ${price(hi)}   Мин. ${price(lo)}   Закр. ${price(c)}`;
  }
  function zoom(dir){
    count=Math.min(300,Math.max(12,Math.round(count*(dir>0?.76:1.32))));
    offset=Math.min(offset,Math.max(0,rows.length-count));paint();
  }
  canvas.onwheel=e=>{if(e.ctrlKey||e.shiftKey){e.preventDefault();zoom(-e.deltaY);}};
  const fingers=new Map();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId,e.clientX);
    drag={x:e.clientX,offset,count,distance:Math.abs([...fingers.values()][0]-e.clientX)};
  };
  canvas.onpointermove=e=>{
    cursor=e.clientX-canvas.getBoundingClientRect().left;
    if(drag && fingers.has(e.pointerId)){
      fingers.set(e.pointerId,e.clientX);
      if(fingers.size===2 && drag.distance){
        const [l,r]=fingers.values();count=Math.max(12,Math.min(300,Math.round(drag.count*drag.distance/Math.max(1,Math.abs(l-r)))));
      }else if(fingers.size===1){
        offset=Math.round(drag.offset+(e.clientX-drag.x)*count/(canvas.clientWidth-76));
      }
      offset=Math.max(0,Math.min(offset,rows.length-Math.min(count,rows.length)));
    }
    paint();
  };
  canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId);drag=null;cursor=null;paint();};
  canvas.onpointerleave=()=>{cursor=null;paint();};
  new ResizeObserver(paint).observe(canvas);
  function tick(s){
    state=s;
    if(rows.length && s.live){
      const bucket=Math.floor(s.time/(interval*60000))*interval*60;
      const bar=rows.at(-1),p=s.price;
      if(bucket===bar[0]){bar[2]=Math.max(p,bar[2]);bar[3]=Math.min(p,bar[3]);bar[4]=p;}
      if(bucket>bar[0]) {rows.push([bucket,p,p,p,p]);if(offset) offset++;}
    }
    paint();
  }
  return {zoom,tick,reset(n){interval=n;offset=0;rows=[];label.textContent="";count=canvas.clientWidth<520?36:78;paint();},
    latest(){offset=0;paint();}, load(data){rows=data;offset=Math.min(offset,Math.max(0,rows.length-count));if(state)tick(state);else paint();}};
}

function mount({root,request}) {
  const num=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2}), usd=n=>n?(n/100).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
  const signed=n=>(n>0?"+":"")+num(n), btc=q=>(q/1e8).toFixed(8);
  const names={buy:"Покупка",sell:"Продажа",long:"Лонг",short:"Шорт",edit:"Изменение SL / TP",stop:"Стоп-лосс",take:"Тейк-профит",liquidation:"Ликвидация",close:"Закрытие"};
  const $=id=>root.querySelector("#ex-"+id);
  const group=(id,items)=>`<div class="ex-group" id="ex-${id}">${items.map(([v,label])=>`<button type="button" value="${v}">${label}</button>`).join("")}</div>`;
  root.innerHTML=`
    <header class="ex-head">
      <div><h1>Malfoid <span>Exchange</span></h1><small>Игровая биржа · 1 монета = 1 USD</small></div>
      <div class="ex-wallet"><small>Свободно монет</small><strong id="ex-balance">—</strong></div>
    </header>
    <div id="ex-notice" role="status" hidden><span></span><button aria-label="Прочитано">×</button></div>
    <div class="ex-grid">
      <section class="ex-chart">
        <div class="ex-quote"><i>₿</i><div><h2>BTC / USD</h2><small>Kraken <span id="ex-change"></span></small></div>
          <div class="ex-current"><strong id="ex-price">—</strong><small id="ex-live">Подключение…</small></div></div>
        <details id="ex-catalog"><summary>Активы и избранное</summary>
          <div class="ex-analysis"><input type="search" id="ex-search" aria-label="Поиск по тикеру" placeholder="Тикер"><button id="ex-stars" aria-pressed="false">★ Избранное</button></div>
          <small>Торги открыты только для BTC/USD. Остальные активы ожидают проверки котировок.</small>
          <div id="ex-list"></div>
        </details>
        <div class="ex-tools">
          ${group("interval",[[1,"1м"],[5,"5м"],[15,"15м"],[30,"30м"],[60,"1ч"],[240,"4ч"],[1440,"1д"],[10080,"1н"],[43200,"1М"]])}
          <div><button id="ex-minus" aria-label="Отдалить">−</button><button id="ex-plus" aria-label="Приблизить">+</button><button id="ex-latest" title="К последней свече" aria-label="К последней свече">⇥</button></div>
        </div>
        <div id="ex-tv-group" hidden>
          <div class="ex-analysis">
            <button id="ex-style" title="Переключить между свечами и линией">Свечи</button>
            <button id="ex-volume">Объём</button>
            <button id="ex-full">На весь экран</button>
            <button id="ex-terminal-btn" hidden>TradingView</button>
          </div>
          <div id="ex-terminal" hidden>
            <div class="ex-analysis">
              <select id="ex-indicator" aria-label="Технический индикатор"></select>
              <small id="ex-legend"></small>
              <button id="ex-draw" aria-expanded="false">Рисовать</button>
              <button id="ex-csv">CSV</button>
              <select id="ex-layout" aria-label="Количество графиков BTC"><option value="1">1 график</option><option value="2">2 графика</option><option value="3">3 графика</option><option value="4">4 графика</option></select>
            </div>
            <div id="ex-drawing" hidden>
              <div id="ex-pens" class="ex-analysis"></div>
              <div class="ex-analysis">
                <input id="ex-note" aria-label="Текст заметки" placeholder="Текст заметки" maxlength="40" hidden>
                <small id="ex-hint" aria-live="polite"></small><button id="ex-undo">Отменить</button>
              </div>
            </div>
          </div>
        </div>
        <small id="ex-ohlc"></small>
        <div class="ex-housing" data-ai-no-swipe hidden><div id="ex-tv"></div><svg id="ex-marks" aria-hidden="true"></svg></div>
        <div id="ex-panels" hidden></div>
        <small id="ex-attribution" hidden><a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView Lightweight Charts™</a> © 2025 TradingView, Inc. · <a href="static/lightweight-charts-LICENSE.txt" target="_blank" rel="noopener noreferrer">Apache 2.0</a></small>
        <canvas id="ex-plot" data-ai-no-swipe aria-label="Свечи BTC/USD"></canvas>
      </section>
      <section class="ex-ticket">
        ${group("mode",[["spot","Спот"],["margin","С плечом"]])}
        ${group("side",[[1,"Купить"],[-1,"Продать"]])}
        <form id="ex-form">
          <div class="ex-line"><label id="ex-label" for="ex-amount">Сумма</label><small id="ex-available"></small></div>
          <div class="ex-field"><input id="ex-amount" autocomplete="off" inputmode="decimal" placeholder="От 100" required><span id="ex-unit">монет</span></div>
          ${group("pct",[25,50,75,100].map(n=>[n,n+"%"]))}
          <div id="ex-lever"><small>Изолированное плечо</small>
            ${group("leverage",[1,2,3,5,10].map(n=>[n,"×"+n]))}
          </div>
          <div id="ex-levels">
            <label>Стоп-лосс<input inputmode="decimal" placeholder="Цена, USD" id="ex-sl"></label>
            <label>Тейк-профит<input inputmode="decimal" placeholder="Цена, USD" id="ex-tp"></label>
          </div>
          <div id="ex-estimate"></div>
          <button type="submit" class="ex-primary" id="ex-submit" disabled>Купить BTC</button>
          <small id="ex-result" role="status"></small>
        </form>
        <details><summary>Комиссия 0,1% · Правила</summary>
          <p>Курс равен цене последней сделки на Kraken. Покупки и позиции от 100 до 10 млн монет. Списывается указанная сумма, включая комиссию за вход. Комиссии и результат округляются до 0,01 монеты. Дробный остаток хранится на бирже, целые монеты доступны во всех играх.</p>
          <p>Спот позволяет хранить и продавать доли BTC. Лонг приносит прибыль при росте цены, шорт — при падении. Плечо умножает и прибыль, и убыток. Одна позиция на сервер, риск ограничен внесённой суммой.</p>
          <p>Стоп и цель необязательны. Закрытие по первой сделке, пересёкшей уровень, даже когда приложение закрыто. При сбое торги приостанавливаются до сверки истории. Ввод и вывод реальных денег недоступны.</p>
        </details>
      </section>
      <section class="ex-assets">
        ${group("tab",[["portfolio","Портфель"],["history","История"],["top","Рейтинг"]])}
        <div id="ex-alert" hidden>
          <div class="ex-analysis"><input id="ex-target" inputmode="decimal" placeholder="Уровень BTC в USD" aria-label="Цена оповещения в USD">
          <button id="ex-watch">Оповестить</button><button id="ex-cancel">Снять</button></div>
          <small id="ex-signal" role="status"></small>
        </div>
        <div id="ex-portfolio">
          <div id="ex-allocation"></div><div id="ex-realized"></div>
          <div class="ex-asset"><b>Bitcoin <small>Спот</small></b><span id="ex-hold"></span></div>
          <div id="ex-position"></div>
        </div>
        <div id="ex-filters" hidden><div class="ex-analysis">
          <select id="ex-kind" aria-label="Тип операции"><option value="">Все операции</option>${Object.entries(names).map(([v,n])=>`<option value="${v}">${n}</option>`).join("")}</select>
          <button id="ex-report" hidden>Аналитика и CSV</button></div><div id="ex-summary"></div></div>
        <div id="ex-table" hidden></div>
      </section>
    </div>`;
  const chart=window.LightweightCharts&&window.marketChart46?window.marketChart46(root,request):chartView($("plot"),$("ohlc"));
  $("attribution").hidden=!chart.sourceInterval;
  if(!chart.sourceInterval)for(const b of $("interval").children)b.hidden=[30,10080,43200].includes(+b.value);
  let dayOpen=0,lastDayRead=0;
  let s,active=false,busy=false,polling=false,timer,chartTimer,chartToken=0,serial=0;
  let mode="spot",side=1,leverage=2,interval=5,tab="portfolio",editing=0,pending=null;
  const isSell=()=>mode==="spot"&&side===-1;
  const value=id=>$(id).value.trim().replace(",",".");
  const level=id=>!value(id)?0:/^\d+(\.\d{1,2})?$/.test(value(id))?Math.round(Number(value(id))*100):-1;
  function select(id,v){
    for(const btn of $(id).children) btn.setAttribute("aria-pressed",String(btn.value===String(v)));
  }
  function bind(id,fn){
    $(id).onclick=e=>{if(e.target.tagName==="BUTTON")fn(e.target.value);};
  }
  function msg(text,bad=false){$("result").textContent=text;$("result").className=bad?"ex-loss":"";}
  function reset(){
    editing=0;$("form").reset();msg("");render();
  }
  function estimate(){
    const n=Number(value("amount")),p=s?.price||0,margin=mode==="margin",sell=isSell();
    const sats=Math.round(n*1e8);
    const gross=sell&&Number.isSafeInteger(sats)?Number((BigInt(sats)*BigInt(p)+50000000n)/100000000n):n*100;
    const feeCents=Math.round(margin?gross*leverage/(1000+leverage):gross/1000),fee=feeCents/100,stake=(gross-feeCents)/100;
    const valid=sell?/^\d+(\.\d{1,8})?$/.test(value("amount")) && n>0 && Math.round(n*1e8)<=s?.sats && (gross>=10000||Math.round(n*1e8)===s?.sats)
      :/^\d+$/.test(value("amount")) && n>=100 && n<=Math.min(s?.balance,1e7);
    $("estimate").textContent=editing?"Укажите уровни в USD. Пустое поле снимает ограничение.":
      !p||!valid?(sell?"От 100 монет или весь остаток BTC":"От 100 монет, включая комиссию"):
      `${margin?"Объём "+num(stake*leverage)+" мон.":sell?"К зачислению "+num(stake)+" мон.":"≈ "+btc(Number(BigInt(gross-feeCents)*100000000n/BigInt(p)))+" BTC"} · Комиссия ${num(fee)}`;
    if(margin && !editing && valid && p){
      const threshold=p*(1-side/leverage)/(1-side*.001);
      $("estimate").textContent+=" · Ликвидация ≈ "+usd(threshold)+" USD";
    }
    $("submit").disabled=busy||!s?.live||(!editing&&!valid)||(margin&&!!s?.position&&!editing);
  }
  let scope="",favorites=new Set(),onlyStars=false,tableToken=0,reportToken=0;
  function catalog(){
    const query=value("search").toUpperCase();
    $("list").replaceChildren();
    for(const {symbol,sector} of markets){
      const star=favorites.has(symbol);
      if((onlyStars&&!star)||!symbol.includes(query))continue;
      const row=document.createElement("div"),button=document.createElement("button");
      row.className="ex-asset";button.textContent=(star?"★ ":"☆ ")+symbol;
      button.setAttribute("aria-pressed",String(star));
      button.onclick=()=>{
        if(!scope)return;
        star?favorites.delete(symbol):favorites.add(symbol);
        try{localStorage.setItem(scope,JSON.stringify([...favorites]))}catch{msg("Избранное сохранено только до закрытия страницы.",true)}
        catalog();
      };
      row.append(button,symbol==="BTC"?"Bitcoin · Kraken":sector+" · недоступно");
      $("list").append(row);
    }
    if(!$("list").childElementCount)$("list").textContent="Нет активов";
  }
  $("search").oninput=catalog;
  $("stars").onclick=()=>{onlyStars=!onlyStars;$("stars").setAttribute("aria-pressed",String(onlyStars));catalog()};
  async function watch(target){
    try{await request("alert",{target});$("target").value="";await refresh()}
    catch(e){msg(e.message,true)}
  }
  $("watch").onclick=()=>level("target")>0?watch(level("target")):msg("Введите цену в USD.",true);
  $("cancel").onclick=()=>watch(0);
  function render(){
    const margin=mode==="margin",sell=isSell(),a=s?.position;
    if(editing && editing!==a?.id){editing=0;$("form").reset();}
    select("mode",mode);select("side",side);select("leverage",leverage);
    $("side").children[0].textContent=margin?"Лонг":"Купить";$("side").children[1].textContent=margin?"Шорт":"Продать";
    $("side").hidden=!!editing;
    $("lever").hidden=!margin||!!editing;$("levels").hidden=!margin;
    $("label").textContent=editing?"Цена входа":sell?"Количество":margin?"Залог с комиссией":"Сумма";
    $("amount").parentElement.hidden=$("pct").hidden=!!editing;
    $("amount").disabled=!!editing;
    $("amount").placeholder=sell?"0,00000000":"От 100";
    $("unit").textContent=sell?"BTC":"монет";
    $("available").textContent=editing?usd(a.entry):sell?btc(s?.sats||0)+" BTC":num(s?.balance||0)+" мон.";
    $("submit").textContent=editing?"Сохранить уровни":margin?(a?"Уже есть позиция":side===1?"Открыть лонг":"Открыть шорт"):sell?"Продать BTC":"Купить BTC";
    $("submit").classList.toggle("ex-red",side<0&&!editing);
    estimate();
    if(!s)return;
    const key="malfoid:stars:"+s.chartScope;
    if(scope!==key){
      scope=key;
      try{favorites=new Set(JSON.parse(localStorage.getItem(scope)))}catch{favorites=new Set()}
      catalog();
    }
    $("alert").hidden=!s.premium&&!s.alert;
    $("target").hidden=$("watch").hidden=$("report").hidden=!s.premium;
    $("cancel").hidden=!s.alert;
    $("watch").disabled=!s.live;
    const alert=s.alert;
    const signal=alert?.hit?`BTC достиг ${usd(alert.hit)} USD · ${new Date(alert.time).toLocaleString("ru-RU")}`:
      alert?`BTC ${alert.up?"≥":"≤"} ${usd(alert.target)} USD · уведомление здесь`:"Одно оповещение внутри биржи";
    if($("signal").textContent!==signal)$("signal").textContent=signal;
    const marginValue=a?a.stake+a.pnl:0,assets=s.net+marginValue;
    $("allocation").textContent=s.live&&assets>0?`После закрытия · ${num(assets)} мон. · Спот ${num(s.net*100/assets)}% · Позиция ${num(marginValue*100/assets)}%`:"";
    $("realized").innerHTML=Number.isFinite(s.realizedDay)
      ? "Закрыто за 24 ч · "+s.closedDay+"<br>Результат с учётом комиссий · "+pnl(s.realizedDay) : "";
    $("balance").textContent=num(s.balance);$("price").textContent=usd(s.price);
    if(dayOpen && s.price){
      const change=100*(s.price/dayOpen-1);
      $("change").className=change>=0?"ex-gain":"ex-loss";
      $("change").textContent=(change>0?"+":"")+change.toFixed(2).replace(".",",")+"% за 24 ч";
    }
    $("live").textContent=s.live?"● В эфире · "+new Date(s.time).toLocaleTimeString("ru-RU"):"Торги приостановлены";
    $("live").className=s.live?"ex-gain":"ex-loss";
    $("hold").innerHTML=btc(s.sats)+" BTC"+(s.sats&&s.price?`<small>Себестоимость ${num(s.cost)} · После продажи ${num(s.net)} мон. · ${pnl(s.net-s.cost)}</small>`:"");
    $("position").innerHTML=a?`
      <div class="ex-asset"><b>${a.leverage>0?"Лонг":"Шорт"} ×${Math.abs(a.leverage)} <small>Залог ${num(a.margin)} · Вход ${num(a.entryFee)} · Выход ≈ ${num(a.exitFee)}</small></b>
        <strong>${s.price?pnl(a.pnl):"—"}</strong></div>
      <div class="ex-stats">${[["Вход",a.entry],["Ликвидация",a.liq],["Стоп-лосс",a.sl],["Тейк-профит",a.tp]].map(([k,v])=>`<div><small>${k}</small>${usd(v)}</div>`).join("")}</div>
      <div class="ex-actions"><button data-do="edit">${editing?"Отмена":"Стоп и цель"}</button><button class="ex-loss" data-do="close" ${busy||!s.live?"disabled":""}>Закрыть позицию</button></div>`
      :`<small>Открытых позиций с плечом нет</small>`;
    $("notice").hidden=!s.notice;
    if(s.notice){
      const [,kind,result,p]=s.notice;
      $("notice").firstChild.textContent=`${names[kind]} по ${usd(p)} USD · ${signed(result)} монет`;
    }
    chart.tick(s);
  }
  function pnl(n){return `<span class="${n>=0?"ex-gain":"ex-loss"}">${signed(n)} мон.</span>`;}
  async function table(cursors=[]){
    if(!Array.isArray(cursors))cursors=[];
    const token=++tableToken;
    reportToken++;$("summary").replaceChildren();$("report").disabled=false;
    $("filters").hidden=tab!=="history";
    const view=tab;select("tab",tab);
    $("portfolio").hidden=tab!=="portfolio";$("table").hidden=tab==="portfolio";
    if(tab==="portfolio")return;
    $("table").textContent="Загружаем…";
    try{
      const history=view==="history";
      let data=await request(view,history?{kind:$("kind").value,before:cursors.at(-1)}:{});
      if(token!==tableToken)return;
      const more=history&&data.length>50;
      if(more)data=data.slice(0,50);
      $("table").textContent=data.length?(history?"Страница "+(cursors.length+1)+" · изменение баланса":"Прибыль по закрытым сделкам на сервере"):"Здесь пока нет сделок.";
      data.forEach((row,i)=>{
        const el=document.createElement("div");el.className="ex-asset";
        const title=document.createElement("b"),info=document.createElement("span");
        if(view==="history"){
          const [ts,kind,p,amount,fee,result]=row;
          title.textContent=names[kind];
          const sub=document.createElement("small");
          sub.textContent=`${new Date(ts*1000).toLocaleString("ru-RU")} · ${usd(p)} USD`;
          title.append(sub);
          info.innerHTML=`${signed(amount)}<small>Ком. ${num(fee)}${closed.has(kind)?" · "+pnl(result):""}</small>`;
        }else{
          title.textContent=`${i+1}. ${row[0]}${row[2]?" · Вы":""}`;info.innerHTML=pnl(row[1]);
        }
        el.append(title,info);$("table").append(el);
      });
      if(history&&(more||cursors.length)){
        const nav=document.createElement("div");nav.className="ex-actions";
        const page=(label,next)=>{
          const button=document.createElement("button");
          button.textContent=label;button.onclick=()=>{
            table(next);
            $("filters").scrollIntoView({block:"nearest"});
          };
          nav.append(button);
        };
        if(cursors.length)page("← Новее",cursors.slice(0,-1));
        if(more)page("Ранее →",[...cursors,data.at(-1)[6]]);
        $("table").append(nav);
      }
    }catch(e){if(token===tableToken)$("table").textContent=e.message;}
  }
  $("kind").onchange=table;
  $("report").onclick=async()=>{
    if(!s?.premium)return;
    const token=++reportToken,box=$("summary"),rows=[];
    $("report").disabled=true;box.textContent="Собираем все операции…";
    try{
      for(;;){
        const page=await request("report",rows.length?{before:rows.at(-1)[6]}:{});
        if(token!==reportToken)return;
        rows.push(...page);
        if(page.length<500)break;
      }
      if(!rows.length){box.textContent="Нет операций";return}
      const r=report(rows.reverse());
      box.textContent=`За всё время · Комиссии ${num(r.fees)} мон.`;
      if(r.trades){
        const summary=document.createElement("p");
        summary.textContent=`Закрыто ${r.trades} · прибыльных ${num(100*r.wins/r.trades)}% · итог ${signed(r.total)} мон. · лучшая ${signed(r.best)} · худшая ${signed(r.worst)} · максимальная просадка ${num(r.drawdown)} мон.`+
          (r.seconds===null?"":` · среднее удержание с плечом ${num(r.seconds)} с`);
        const calendar=document.createElement("details");
        calendar.innerHTML="<summary>Результат по дням · UTC</summary>";
        for(const [day,cents] of [...r.days].reverse()){
          const line=document.createElement("div");line.innerHTML=day+" · "+pnl(cents/100);calendar.append(line);
        }
        box.append(summary,calendar);
      }
      const save=document.createElement("button");save.textContent="Скачать все операции CSV";
      save.onclick=()=>{
        if(!s?.premium||token!==reportToken)return;
        const a=document.createElement("a");
        a.href=URL.createObjectURL(new Blob([r.csv],{type:"text/csv;charset=utf-8"}));
        a.download="BTC-USD-trades.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
      };
      box.append(save);
    }catch(e){if(token===reportToken)box.textContent=e.message}
    finally{if(token===reportToken)$("report").disabled=false}
  };
  async function refresh(){
    const n=++serial;
    try{
      const data=await request("state");
      if(n!==serial||!active)return;
      const settled=s&&(s.position&&!data.position||s.premium!==data.premium||s.chartScope!==data.chartScope);
      s=data;render();if(settled)table();
    }catch(e){
      if(n!==serial)return;
      if(s){s.live=false;render();}msg(e.message,true);
    }
  }
  async function poll(){
    if(!active||document.hidden||polling||busy)return;
    polling=true;await refresh();polling=false;
  }
  async function candles(){
    clearTimeout(chartTimer);
    const token=++chartToken;
    let retry=false;
    try{
      const rows=await request("chart",{interval:chart.sourceInterval?.(interval)??interval});
      if(token!==chartToken)return;
      chart.load(rows);
      if(Date.now()-lastDayRead>300000){
        const reference=interval===5?rows:await request("chart",{interval:5}).catch(()=>[]);
        const yesterday=(s?.time || Date.now())/1000-86400;
        const candle=reference.findLast(row=>row[0]<=yesterday);
        if(candle && yesterday-candle[0]<300){dayOpen=candle[1];lastDayRead=Date.now();}
      }
    }catch(e){if(token===chartToken){$("ohlc").textContent=e.message;retry=true;}}
    if(active&&token===chartToken)chartTimer=setTimeout(candles,retry?4000:30000);
  }
  async function send(action,fields){
    if(busy||!s?.live)return;
    busy=true;serial++;estimate();msg("Отправляем заявку…");
    const signature=JSON.stringify([action,fields]);
    if(pending?.signature!==signature)pending={signature,request:crypto.randomUUID(),quote:s.price};
    try{
      const res=await request(action,{...fields,quote:pending.quote,request:pending.request});
      pending=null;editing=0;$("form").reset();
      msg(res.repeat?"Эта заявка уже исполнена":action==="edit"?"Уровни сохранены":`Исполнено по ${usd(res.price)} USD`);
    }catch(e){
      if(e.status && e.status<500)pending=null;
      msg(pending?"Связь прервалась. Проверьте историю или повторите ту же заявку.":e.message,true);
    }finally{
      await refresh();busy=false;render();table();
    }
  }
  bind("interval",v=>{interval=+v;select("interval",v);chart.reset(interval);candles();});
  bind("side",v=>{side=+v;reset();});
  bind("mode",v=>{mode=v;side=1;reset();});
  bind("leverage",v=>{leverage=+v;select("leverage",v);estimate();});
  bind("tab",v=>{tab=v;table();});
  bind("pct",v=>{
    if(!s)return;
    $("amount").value=isSell()?btc(Math.floor(s.sats*v/100)):String(Math.floor(Math.min(1e7,s.balance)*v/100));estimate();
  });
  $("minus").onclick=()=>chart.zoom(-1);$("plus").onclick=()=>chart.zoom(1);$("latest").onclick=()=>chart.latest();
  $("form").oninput=estimate;
  $("form").onsubmit=e=>{
    e.preventDefault();if($("submit").disabled)return;
    if(mode==="spot")return isSell()?send("sell",{sats:Math.round(Number(value("amount"))*1e8)}):send("buy",{amount:Number(value("amount"))});
    const levels={sl:level("sl"),tp:level("tp")};
    if(editing)return send("edit",{id:editing,...levels});
    send("open",{amount:Number(value("amount")),leverage:side*leverage,...levels});
  };
  $("position").onclick=e=>{
    const a=s?.position;if(!a||busy)return;
    if(e.target.dataset.do==="close"){
      msg("");
      return send("close",{id:a.id});
    }
    if(e.target.dataset.do==="edit"){
      if(editing)return reset();
      editing=a.id;mode="margin";side=Math.sign(a.leverage);
      $("sl").value=a.sl?a.sl/100:"";$("tp").value=a.tp?a.tp/100:"";
      msg("");render();$("sl").focus();
    }
  };
  $("notice").lastChild.onclick=async()=>{
    try{await request("ack",{id:s.notice[0]});await refresh();}catch(e){msg(e.message,true);}
  };
  return {
    show(){active=true;select("interval",interval);chart.reset(interval);render();table();poll();candles();timer=setInterval(poll,2000);},
    hide(){reportToken++;tableToken++;chart.hide?.();active=false;serial++;chartToken++;clearTimeout(chartTimer);clearInterval(timer);if(s)s.live=false;}
  };
}

(window.CasinoGames ||= {}).exchange = mount;
})();
