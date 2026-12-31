(() => {
"use strict";
const markets=[
  ["Криптовалюты","USD",[
    ["BTC","Bitcoin"],
    ["ETH","Ethereum"],
    ["SOL","Solana"],
    ["BNB","BNB"],
    ["XRP","XRP"],
    ["DOGE","Dogecoin"],
    ["TON","Toncoin"],
    ["ADA","Cardano"],
    ["LTC","Litecoin"],
    ["TRX","TRON"],
    ["AVAX","Avalanche"],
    ["LINK","Chainlink"],
    ["DOT","Polkadot"],
    ["SHIB","Shiba Inu"],
    ["PEPE","Pepe"],
  ]],
  ["Акции США","USD",[
    ["NVDA","NVIDIA"],
    ["AAPL","Apple Inc."],
    ["MSFT","Microsoft"],
    ["GOOGL","Alphabet"],
    ["TSLA","Tesla"],
    ["AMZN","Amazon"],
    ["META","Meta Platforms"],
    ["AMD","AMD"],
    ["INTC","Intel"],
    ["NFLX","Netflix"],
    ["KO","Coca-Cola"],
    ["MCD","McDonald’s"],
    ["RBLX","Roblox"],
    ["TTWO","Take-Two"],
    ["DIS","Disney"],
    ["JPM","JPMorgan Chase"],
    ["V","Visa"],
    ["MA","Mastercard"],
    ["WMT","Walmart"],
    ["COST","Costco"],
    ["NKE","Nike"],
    ["PEP","PepsiCo"],
    ["SBUX","Starbucks"],
    ["ORCL","Oracle"],
    ["CRM","Salesforce"],
    ["QCOM","Qualcomm"],
    ["AVGO","Broadcom"],
    ["UBER","Uber"],
    ["ABNB","Airbnb"],
    ["F","Ford"],
  ]],
  ["Московская биржа","RUB",[
    ["SBER","Сбербанк"],
    ["VTBR","ВТБ"],
    ["GAZP","Газпром"],
    ["LKOH","Лукойл"],
    ["ROSN","Роснефть"],
    ["NVTK","НОВАТЭК"],
    ["TATN","Татнефть"],
    ["YDEX","Яндекс"],
    ["GMKN","Норникель"],
    ["PLZL","Полюс"],
  ]],
].flatMap(([sector,currency,items])=>items.map(([symbol,name])=>({symbol,name,sector,currency})));
const sectors=[...new Set(markets.map(m=>m.sector))];
const ranges46=[["1 день",60,24],["5 дней",60,120],["1 месяц",240,180],["3 месяца",1440,90],["6 месяцев",1440,180],["1 год",10080,52],["5 лет",43200,60]];
const badge46=m=>{const i=markets.indexOf(m),bg=["#e78a26","#636ed0","#6943a0","#b5840f","#3977a1","#b89639","#2d8dcc","#3764bc","#7c8798","#aa464f","#d24955","#4658ac","#be438b","#e65d29","#387347","#598a36","#485653","#397db5","#2a8b77","#c23c4f"];return `<span class="tickerBadge46" style="background:${bg[i]||bg[(i*3)%bg.length]}">${["₿","Ξ","S","B","X","Ð"][i]||m.symbol.slice(0,2)}</span>`};
const icon46=(name)=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${({star:"m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z",search:"M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 5 5",bell:"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",chart:"M3 19V5m0 14h18M6 14l5-5 4 3 5-7",volume:"M4 20v-6m5 6V7m5 13v-9m5 9V3",full:"M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",pen:"m4 20 4-1L20 7l-4-4L4 15v5Z",gem:"M6 3h12l4 6-10 13L2 9l4-6ZM2 9h20M10.5 3 8 9l4 13 4-13-2.5-6",chevron:"m6 9 6 6 6-6",candles:"M8 3v3m0 8v7m8-18v5m0 8v5M5 6h6v8H5zM13 8h6v8h-6z"})[name]||""}"/></svg>`;
// Exact tool order and Lucide outlines from the supplied Exchange drawing desk.
const penIcons46=["mouse-pointer-2","trending-up","square","chart-no-axes-combined","list-filter","message-square","ruler","pencil"];
const penOrder46=[7,1,2,3,4,5,6,0];
const penGlyphs46={"mouse-pointer-2": "<path d=\"M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z\" />", "trending-up": "<path d=\"M16 7h6v6\" />\n  <path d=\"m22 7-8.5 8.5-5-5L2 17\" />", "square": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" />", "chart-no-axes-combined": "<path d=\"M12 16v5\" />\n  <path d=\"M16 14.639V21\" />\n  <path d=\"M20 10.656V21\" />\n  <path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\" />\n  <path d=\"M4 18.463V21\" />\n  <path d=\"M8 14.656V21\" />", "list-filter": "<path d=\"M2 5h20\" />\n  <path d=\"M6 12h12\" />\n  <path d=\"M9 19h6\" />", "message-square": "<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\" />", "ruler": "<path d=\"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z\" />\n  <path d=\"m14.5 12.5 2-2\" />\n  <path d=\"m11.5 9.5 2-2\" />\n  <path d=\"m8.5 6.5 2-2\" />\n  <path d=\"m17.5 15.5 2-2\" />", "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" />\n  <path d=\"m15 5 4 4\" />", "gem": "<path d=\"M10.5 3 8 9l4 13 4-13-2.5-6\" />\n  <path d=\"M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z\" />\n  <path d=\"M2 9h20\" />", "undo-2": "<path d=\"M9 14 4 9l5-5\" />\n  <path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11\" />"};
const penIcon46=(name,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${penGlyphs46[name]}</svg>`;
function preparePenRail46(root){
  const pens=root.querySelector("#ex-pens"),draw=root.querySelector("#ex-drawing"),shortcut=root.querySelector("#ex-draw-shortcut");
  for(const i of penOrder46){
    const b=pens.querySelector(`[data-pen="${i}"]`);
    if(!b)continue;
    const label=b.textContent;b.setAttribute("aria-label",label);b.title=label;
    b.innerHTML=penIcon46(penIcons46[i]);pens.append(b);
  }
  const sync=()=>shortcut.setAttribute("aria-expanded",String(!draw.hidden));
  new MutationObserver(sync).observe(draw,{attributes:true,attributeFilter:["hidden"]});sync();
}
function findMarkets(query,sector="",stars=null){
  const normalize=text=>text.toLowerCase().replace(/[’'\s.]/g,"");
  const needle=normalize(query);
  return markets.filter(m=>(!sector||m.sector===sector)&&(!stars||stars.has(m.symbol))&&
    [m.symbol,m.name,m.symbol+"/"+m.currency].some(text=>normalize(text).includes(needle)));
}
function livePrice(symbol,state){
  return symbol==="BTC"&&state?.live===true&&Number.isSafeInteger(state.price)&&state.price>0?state.price:null;
}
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
// Premium is a modal owned by the shared application; never navigate away from the desk.
async function openExchangePremium46(library,refresh){
  if(typeof library?.openPremium!=="function")return false;
  await library.openPremium();
  if(refresh)await refresh();
  return true;
}
if(typeof module!=="undefined"&&module.exports){module.exports={markets,report,findMarkets,livePrice,openExchangePremium46};return}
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

function mount({root,request,profile,openProfile,openNotifications,openPatch}) {
  const num=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2}), usd=n=>n?(n/100).toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
  const signed=n=>(n>0?"+":"")+num(n), btc=q=>(q/1e8).toFixed(8);
  const names={buy:"Покупка",sell:"Продажа",long:"Лонг",short:"Шорт",edit:"Изменение SL / TP",stop:"Стоп-лосс",take:"Тейк-профит",liquidation:"Ликвидация",close:"Закрытие"};
  const $=id=>root.querySelector("#ex-"+id);
  const group=(id,items)=>`<div class="ex-group" id="ex-${id}">${items.map(([v,label])=>id==="page"&&v==="analytics"?`<button type="button" value="${v}" title="Функция Premium" aria-description="Функция Premium">${label}<span class="exPremiumTab46" aria-hidden="true">${penIcon46("gem",14)}</span></button>`:`<button type="button" value="${v}">${label}</button>`).join("")}</div>`;
  root.innerHTML=`
    <header class="ex-head">
      <div><h1>Malfoid <span>Exchange</span></h1><small>Игровая биржа · 1 монета = 1 USD</small></div>
      <div class="ex-account46"><button id="ex-profile" type="button" aria-label="Профиль игрока" title="Профиль игрока"><span id="ex-avatar" aria-hidden="true">M</span><span id="ex-profile-name"></span></button><div class="ex-wallet"><span class="ex-coin46" aria-hidden="true"></span><strong id="ex-balance">—</strong></div><button type="button" id="ex-bell" aria-label="Уведомления">${icon46("bell")}</button></div>
    </header>
    <button id="ex-patch" type="button">Патчноут v45–46</button>
    ${group("page",[["overview","Обзор"],["trading","Торговля"],["portfolio","Портфель"],["history","Сделки"],["analytics","Аналитика"]])}
    <div id="ex-notice" role="status" hidden><span></span><button aria-label="Прочитано">×</button></div>
    <div class="ex-overview46" id="ex-overview46" hidden><div class="ex-summary-cards46"><article><small>Портфель</small><strong id="ex-overview-value46">—</strong><small>Оценка активов и свободные монеты</small></article><article><small>Свободные монеты</small><strong id="ex-overview-balance46">—</strong><small>Доступно для торговли</small></article><article><small>Открытые позиции</small><strong id="ex-overview-positions46">—</strong><small id="ex-overview-result46"></small></article></div><div class="ex-movers46"><article><h2>Рост за 24 часа</h2><p id="ex-rising46">Нет подтверждённых котировок</p></article><article><h2>Снижение за 24 часа</h2><p id="ex-falling46">Нет подтверждённых котировок</p></article></div></div><div class="ex-grid">
      <section id="ex-catalog" aria-label="Каталог инструментов">
        <div class="ex-line"><h2>Котировки</h2><span class="ex-watch-tools46"><button id="ex-stars" aria-pressed="false" aria-label="Только избранные" title="Только избранные">${icon46("star")}</button><button id="ex-search-toggle" aria-label="Найти инструмент" aria-expanded="false" title="Найти инструмент">${icon46("search")}</button></span></div>
        <div class="ex-analysis" id="ex-watch-filters" hidden>
          <input type="search" id="ex-search" aria-label="Поиск по тикеру или названию" placeholder="Тикер или название">
          <select id="ex-sector" aria-label="Рынок"><option value="">Все рынки</option>${sectors.map(name=>`<option>${name}</option>`).join("")}</select><small id="ex-count" role="status"></small>
        </div>
        <div class="ex-watch-legend46"><span>Тикер</span><span>Цена</span><span>24 ч</span></div>
        <div id="ex-list" data-ai-no-swipe></div>
        <div class="ex-watch-footer46"><div class="ex-line"><small>Портфель</small><b id="ex-watch-wallet">—</b></div><div class="ex-line"><small>Открытых позиций</small><b id="ex-watch-positions">—</b></div></div>
      </section>
      <section id="ex-detail" hidden aria-live="polite">
        <small id="ex-market"></small><h2 id="ex-title"></h2><button id="ex-detail-star" type="button" aria-label="В избранное">${icon46("star")}</button>
        <p>Нет данных о цене и её изменении за 24 ч. График недоступен.</p>
        <button id="ex-back">Вернуться к BTC / USD</button>
      </section>
      <section class="ex-chart" id="ex-bitcoin">
        <div class="ex-quote"><i>₿</i><div><h2>Bitcoin</h2><small>BTC / USD · Kraken</small></div>
          <button type="button" class="ex-market-picker" id="ex-market-picker" aria-label="Выбрать инструмент" title="Выбрать инструмент">${icon46("chevron")}</button><button type="button" class="ex-identity-star46" id="ex-symbol-star" aria-label="В избранное">${icon46("star")}</button><button type="button" id="ex-open-ticket">Купить / Long / Short</button></div>
        <div class="ex-dayquote46"><div class="ex-current"><strong id="ex-price">—</strong><small>USD <span id="ex-change"></span></small><small id="ex-live">Подключение…</small></div><div class="ex-daystats46"><span>Мин. за 24 ч<strong id="ex-low46">—</strong></span><span>Макс. за 24 ч<strong id="ex-high46">—</strong></span></div></div>
        <div class="ex-toolbar46"><div class="ex-tools">
          <button type="button" id="ex-asset-search46" aria-label="Выбрать актив" title="Выбрать актив">${icon46("search")}</button>
          <select id="ex-timeframe" aria-label="Интервал графика">${[[1,"1м"],[5,"5м"],[15,"15м"],[30,"30м"],[60,"1ч"],[240,"4ч"],[1440,"1д"],[10080,"1н"],[43200,"1М"]].map(([n,label])=>`<option value="${n}">${label}</option>`).join("")}</select>
          <div hidden>${group("interval",[[1,"1м"],[5,"5м"],[15,"15м"],[30,"30м"],[60,"1ч"],[240,"4ч"],[1440,"1д"],[10080,"1н"],[43200,"1М"]])}</div>
          <div><button id="ex-minus" aria-label="Отдалить">−</button><button id="ex-plus" aria-label="Приблизить">+</button><button id="ex-latest" title="К последней свече" aria-label="К последней свече">⇥</button></div>
        </div>
        <div id="ex-tv-group" hidden>
          <div class="ex-analysis">
            <button id="ex-style" title="Переключить между свечами и линией" aria-label="Свечи или линия">${icon46("chart")}</button>
            <button id="ex-volume" aria-label="Объём">${icon46("volume")}</button>
            <button id="ex-draw-shortcut" title="Рисование доступно с Premium" aria-expanded="false" aria-controls="ex-drawing" disabled>${icon46("pen")} Рисовать ${icon46("gem")}</button>
            <button id="ex-terminal-btn" hidden>${icon46("gem")} TradingView</button><button id="ex-premium-terminal46" type="button" hidden title="Расширенный TradingView доступен с Premium">${icon46("gem")} TradingView</button><button id="ex-full" aria-label="На весь экран">${icon46("full")}</button>
          </div>
        </div></div>
        <div id="ex-terminal" hidden>
          <div class="ex-analysis">
            <select id="ex-indicator" aria-label="Технический индикатор"></select>
            <select id="ex-compare46" aria-label="Сравнить интервалы BTC/USD" title="Доступна реальная история BTC/USD в разных интервалах"><option value="0">Сравнить</option><option value="5">BTC · 5 мин</option><option value="15">BTC · 15 мин</option><option value="60">BTC · 1 ч</option><option value="1440">BTC · 1 д</option></select>
            <select id="ex-layout" aria-label="Количество графиков BTC"><option value="1">1 график</option><option value="2">2 графика</option><option value="3">3 графика</option><option value="4">4 графика</option></select>
            <button id="ex-alert-toggle46" aria-label="Оповещение" title="Оповещение">${icon46("bell")}</button>
            <details class="ex-export46"><summary aria-label="Дополнительные функции" title="Дополнительные функции">⋯</summary><button id="ex-csv">Экспорт CSV</button></details>
            <button id="ex-draw" aria-expanded="false" aria-hidden="true" hidden>Рисовать</button>
            <small id="ex-legend"></small>
          </div>
        </div>
        <div class="ex-desk-board46">
          <aside id="ex-drawing" aria-label="Инструменты рисования" hidden>
            <div id="ex-pens" role="group" aria-label="Инструменты графика"></div>
          </aside>
          <div class="ex-desk-chart46">
            <div class="ex-pen-meta46"><b class="ex-plot-label46">BTC/USD</b><small id="ex-ohlc"></small><div class="ex-pen-actions46">
              <button id="ex-undo" type="button" title="Удалить последнюю отметку">${penIcon46("undo-2",14)} Отменить</button>
            </div></div>
            <div class="ex-housing" data-ai-no-swipe hidden><div id="ex-tv"></div><svg id="ex-marks" aria-hidden="true"></svg><small id="ex-hint" aria-live="polite"></small></div>
            <div id="ex-panels" hidden></div>
          </div>
        </div>
        <canvas id="ex-plot" data-ai-no-swipe aria-label="Свечи BTC/USD"></canvas>
        <div id="ex-range" class="ex-range46">${ranges46.map(([label],i)=>`<button value="${i}" type="button">${label}<small id="ex-return-${i}">—</small></button>`).join("")}</div>
        <small id="ex-attribution" hidden><a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView Lightweight Charts™</a> © 2025 TradingView, Inc. · <a href="static/lightweight-charts-LICENSE.txt" target="_blank" rel="noopener noreferrer">Apache 2.0</a></small>
      </section>
      <section class="ex-ticket" id="ex-ticket">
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
      <div id="ex-peers" class="ex-peers46" aria-label="Другие инструменты"></div>
      <section class="ex-assets">
        <p id="ex-analytics-note">Расширенная аналитика и экспорт операций доступны с Premium. Реальные сделки отражаются в истории.</p>
        ${group("tab",[["portfolio","Портфель"],["history","История"],["top","Рейтинг"]])}
        <button type="button" id="ex-portfolio-alert46" hidden>${icon46("bell")} Оповещение</button>
        <div id="ex-portfolio"><div class="ex-portfolio-summary46"><div><small>Оценка</small><h2 id="ex-portfolio-value46">—</h2></div><button type="button" class="ex-primary" id="ex-portfolio-buy46">Купить</button></div><div id="ex-empty46" class="ex-empty46" hidden><b>Пока нет активов</b><small>Купите BTC или откройте позицию, чтобы увидеть её здесь.</small></div>
          <div id="ex-allocation"></div><div id="ex-realized"></div>
          <div class="ex-asset"><b>Bitcoin <small>Спот</small></b><span id="ex-hold"></span></div>
          <div id="ex-position"></div>
        </div>
        <div id="ex-filters" hidden><div class="ex-analysis">
          <select id="ex-kind" aria-label="Тип операции"><option value="">Все операции</option>${Object.entries(names).map(([v,n])=>`<option value="${v}">${n}</option>`).join("")}</select>
          <button id="ex-report" hidden>Аналитика и CSV</button></div><div id="ex-summary"></div></div>
        <div id="ex-table" hidden></div>
      </section>
    </div>
    <dialog id="ex-note-dialog46" aria-labelledby="ex-note-title46">
      <form id="ex-note-form46">
        <div class="ex-line"><h2 id="ex-note-title46">Заметка</h2><button type="button" id="ex-note-close46" aria-label="Закрыть"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg></button></div>
        <input id="ex-note" aria-label="Текст заметки" maxlength="40" required autofocus>
        <button type="submit" id="ex-note-add46" class="ex-primary">Добавить</button>
      </form>
    </dialog>
    <dialog id="ex-alert-dialog46" aria-labelledby="ex-alert-title46">
      <div class="ex-line"><h2 id="ex-alert-title46">Оповещение BTC/USD</h2><button id="ex-alert-close46" type="button" aria-label="Закрыть">×</button></div>
      <div id="ex-alert" hidden><div class="ex-analysis"><input id="ex-target" inputmode="decimal" placeholder="Уровень BTC в USD" aria-label="Цена оповещения в USD">
      <button id="ex-watch" type="button">Оповестить</button><button id="ex-cancel" type="button">Снять</button></div>
      <small id="ex-signal" role="status"></small><small id="ex-alert-error46" role="alert"></small></div>
    </dialog>`;
  $("profile").hidden=!profile||!openProfile;$("bell").hidden=!openNotifications;$("patch").hidden=!openPatch;
  $("avatar").textContent=(profile?.name||"M").slice(0,1).toUpperCase();$("profile-name").textContent=profile?.name||"M";
  $("profile").onclick=()=>openProfile?.();$("bell").onclick=()=>openNotifications?.();$("patch").onclick=()=>openPatch?.();
  if(profile?.avatar)Promise.resolve(profile.avatar()).then(blob=>{if(blob){const img=document.createElement("img");img.alt="";img.src=URL.createObjectURL(blob);$("avatar").replaceChildren(img);addEventListener("unload",()=>URL.revokeObjectURL(img.src),{once:true})}}).catch(()=>{});
  const chart=window.LightweightCharts&&window.marketChart46?window.marketChart46(root,request):chartView($("plot"),$("ohlc"));
  if(chart.sourceInterval)preparePenRail46(root);
  $("attribution").hidden=!chart.sourceInterval;
  if(!chart.sourceInterval){for(const b of $("interval").children)b.hidden=[30,10080,43200].includes(+b.value);for(const option of $("timeframe").options)option.disabled=[30,10080,43200].includes(+option.value);}
  let dayOpen=0,lastDayRead=0;
  let s,active=false,busy=false,polling=false,timer,chartTimer,chartToken=0,serial=0;
  let mode="spot",side=1,leverage=2,interval=60,tab="portfolio",editing=0,pending=null;
  let page="trading",rangeIndex=1,chartRows=[];root.dataset.exchangePage=page;
  select("range",rangeIndex);
  function updateRanges(){
    const latest=chartRows.at(-1);
    ranges46.forEach(([,tf,count],i)=>{const label=$("return-"+i);if(!label)return;const start=latest?.[0]-tf*60*count;const prior=latest&&chartRows.findLast(row=>row[0]<=start);const pct=prior&&prior[4]>0&&start-prior[0]<=Math.max(60,interval*60)?100*(latest[4]/prior[4]-1):null;label.textContent=pct==null?"—":(pct>=0?"+":"")+pct.toFixed(2).replace(".",",")+"%";label.className=pct==null?"":pct>=0?"ex-gain":"ex-loss";});
  }
  let premiumPending46=false;
  async function requestPremium46(){
    if(premiumPending46)return;
    premiumPending46=true;
    try{
      const library=typeof gameLobby!=="undefined"?gameLobby.library:null;
      if(!await openExchangePremium46(library,()=>active?poll():null))msg("Не удалось открыть Premium. Попробуйте ещё раз.",true);
    }catch(e){msg(e.message||"Не удалось открыть Premium.",true)}
    finally{premiumPending46=false;}
  }
  function selectPage(view){
    // Don't open Analytics or leave Exchange while entitlement is absent/unknown.
    if(view==="analytics"&&!s?.premium){if(!s){void refresh().then(()=>{if(active&&s?.premium)selectPage(view);else if(active&&s)void requestPremium46()});}else void requestPremium46();return;}
    if($("alert-dialog46").open)$("alert-dialog46").close();
    page=view;root.dataset.exchangePage=page;select("page",page);$("overview46").hidden=page!=="overview";
    if(view==="overview"||view==="portfolio")tab="portfolio";
    else if(view==="history"||view==="analytics")tab="history";
    if(view!=="trading"&&view!=="overview")void table();
  }
  select("page",page);

  const isSell=()=>mode==="spot"&&side===-1;
  const value=id=>$(id).value.trim().replace(",",".");
  const level=id=>!value(id)?0:/^\d+(\.\d{1,2})?$/.test(value(id))?Math.round(Number(value(id))*100):-1;
  function select(id,v){
    for(const btn of $(id).children) btn.setAttribute("aria-pressed",String(btn.value===String(v)));
  }
  function bind(id,fn){
    $(id).onclick=e=>{const b=e.target.closest?.("button");if(b&&b.parentElement===$(id)&&!b.disabled)fn(b.value);};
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
  let selected=markets[0];
  function choose(m){
    if(page!=="trading")selectPage("trading");
    selected=m;
    const bitcoin=m.symbol==="BTC";
    $("bitcoin").hidden=!bitcoin;
    $("ticket").hidden=!bitcoin;
    $("detail").hidden=bitcoin;
    $("market").textContent=m.sector;
    $("title").textContent=m.name+" · "+m.symbol+" / "+m.currency;
    for(const button of $("list").querySelectorAll("[data-symbol]"))
      button.setAttribute("aria-pressed",String(button.dataset.symbol===m.symbol));
    updateStars46();renderPeers46();
  }
  function catalog(){
    const items=findMarkets($("search").value,$("sector").value,onlyStars?favorites:null);
    $("count").textContent=items.length+" из "+markets.length;
    const list=$("list");
    list.replaceChildren();
    for(const sector of sectors){
      const group=items.filter(m=>m.sector===sector);
      if(!group.length)continue;
      const heading=document.createElement("summary"),block=document.createElement("details");
      heading.textContent=sector+" · "+group.length;
      block.open=true;block.append(heading);
      for(const m of group){
        const row=document.createElement("div"),view=document.createElement("button"),star=document.createElement("button");
        row.className="ex-instrument";
        view.dataset.symbol=m.symbol;
        view.setAttribute("aria-pressed",String(selected===m));
        // Only static catalog labels are used as markup.
        view.innerHTML=`<span class="ex-ticker46">${badge46(m)}<span>${m.symbol}<small>${m.name}</small></span></span><small${m.symbol==="BTC"?' id="ex-btc-row"':""} title="Нет текущей котировки">—</small><small${m.symbol==="BTC"?' id="ex-btc-move"':""} title="Нет изменения за 24 часа">—</small>`;
        view.onclick=()=>choose(m);
        const saved=favorites.has(m.symbol);
        star.textContent=saved?"★":"☆";
        star.setAttribute("aria-label",(saved?"Удалить из избранного ":"В избранное ")+m.symbol);
        star.setAttribute("aria-pressed",String(saved));
        star.onclick=()=>toggleFavorite46(m);
        row.append(view,star);block.append(row);
      }
      list.append(block);
    }
    if(!items.length)list.textContent=onlyStars&&!favorites.size?"Добавьте активы в избранное кнопкой ☆":"Нет активов по заданным условиям";
    updateQuote();updateStars46();renderPeers46();
  }
  function toggleFavorite46(m){
    favorites.has(m.symbol)?favorites.delete(m.symbol):favorites.add(m.symbol);
    if(scope)try{localStorage.setItem(scope,JSON.stringify([...favorites]))}catch{msg("Избранное сохранено только до закрытия страницы.",true)}
    catalog();
  }
  function updateStars46(){for(const key of ["symbol-star","detail-star"]){const b=$(key);const saved=favorites.has(selected.symbol);b.setAttribute("aria-pressed",String(saved));b.setAttribute("aria-label",saved?"Убрать из избранного":"В избранное");}}
  function renderPeers46(){
    const group=markets.filter(m=>m.sector===selected.sector),i=group.indexOf(selected);const box=$("peers");if(!box)return;
    box.replaceChildren(...Array.from({length:Math.min(4,group.length-1)},(_,j)=>{const m=group[(i+j+1)%group.length],b=document.createElement("button");b.type="button";b.className="ex-peer46";
      b.innerHTML=`<span>${badge46(m)} <b>${m.symbol}</b></span><span><strong>${livePrice(m.symbol,s)?usd(livePrice(m.symbol,s)):"—"}</strong><small>${m.symbol==="BTC"&&$("change").textContent?$("change").textContent:"Нет данных"}</small></span>`;b.onclick=()=>choose(m);return b;}));
  }
  function updateQuote(){
    const price=livePrice("BTC",s);
    const row=$("btc-row"),move=$("btc-move");
    $("price").textContent=usd(price);
    $("live").textContent=price?"● В эфире · "+new Date(s.time).toLocaleTimeString("ru-RU"):"Нет текущей цены";
    $("live").className=price?"ex-gain":"";
    $("change").textContent="";
    if(price && dayOpen>0 && Date.now()-lastDayRead<360000){
      const change=100*(price/dayOpen-1);
      $("change").className=change>=0?"ex-gain":"ex-loss";
      $("change").textContent=(change>0?"+":"")+change.toFixed(2).replace(".",",")+"% за 24 ч";
      $("rising46").textContent=change>0?"BTC · "+$("change").textContent:"Нет подтверждённых растущих инструментов";
      $("falling46").textContent=change<0?"BTC · "+$("change").textContent:"Нет подтверждённых снижающихся инструментов";
    }
    if(row){
      const lastKnown=Number.isSafeInteger(s?.price)&&s.price>0?s.price:null;
      row.textContent=price?usd(price):lastKnown?usd(lastKnown)+"*":"—";
      row.title=price?"Текущая котировка":lastKnown?"Последняя известная котировка · торги приостановлены":"Нет текущей котировки";
      row.classList.toggle("ex-stale46",!price&&!!lastKnown);
    }
    if(move){move.textContent=$("change").textContent.replace(" за 24 ч","")||"—";move.className=$("change").className;}
  }
  $("search").oninput=$("sector").onchange=catalog;
  $("stars").onclick=()=>{onlyStars=!onlyStars;$("stars").setAttribute("aria-pressed",String(onlyStars));catalog()};
  function toggleSearch46(show){$("watch-filters").hidden=!show;$("search-toggle").setAttribute("aria-expanded",String(show));if(show)$("search").focus({preventScroll:true});}
  $("search-toggle").onclick=()=>toggleSearch46($("watch-filters").hidden);
  $("symbol-star").onclick=$("detail-star").onclick=()=>toggleFavorite46(selected);
  $("back").onclick=()=>choose(markets[0]);
  const openCatalog46=()=>{$("catalog").scrollIntoView({block:"start"});toggleSearch46(true);};
  $("market-picker").onclick=$("asset-search46").onclick=openCatalog46;
  $("open-ticket").onclick=()=>{$("ticket").scrollIntoView({block:"start",behavior:"smooth"});if(!$("amount").disabled)$("amount").focus({preventScroll:true});};
  catalog();
  function showAlert46(){
    if(!s?.premium&&!s?.alert){void requestPremium46();return;}
    $("alert-error46").textContent="";if(!$("alert-dialog46").open)$("alert-dialog46").showModal();
  }
  $("alert-toggle46").onclick=$("portfolio-alert46").onclick=showAlert46;
  $("alert-close46").onclick=()=>$("alert-dialog46").close();
  $("alert-dialog46").onclick=e=>{if(e.target===$("alert-dialog46"))$("alert-dialog46").close()};
  async function watch(target){
    $("alert-error46").textContent="";
    try{await request("alert",{target});$("target").value="";await refresh()}
    catch(e){$("alert-error46").textContent=e.message;msg(e.message,true)}
  }
  $("watch").onclick=()=>level("target")>0?watch(level("target")):($("alert-error46").textContent="Введите цену в USD.");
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
    updateQuote();
    if(!s)return;
    const key="malfoid:stars:"+s.chartScope;
    if(scope!==key){
      scope=key;
      try{favorites=new Set(JSON.parse(localStorage.getItem(scope)))}catch{favorites=new Set()}
      catalog();
    }
    const hasTerminal=!!chart.sourceInterval, advanced=!!(s.premium&&s.chartScope);
    $("draw-shortcut").disabled=!hasTerminal||(s.premium&&!advanced);
    $("draw-shortcut").title=advanced?"Открыть инструменты рисования":s.premium?"Расширенный график пока недоступен":"Рисование доступно с Premium";
    $("draw-shortcut").innerHTML=icon46("pen")+" Рисовать"+(advanced?"":" "+icon46("gem"));
    $("premium-terminal46").hidden=!hasTerminal||!!s.premium;
    $("overview-balance46").textContent=num(s.balance)+" мон.";
    const total=Number(s.balance)+Number(s.net||0)+Number(a?Math.max(0,a.stake+a.pnl):0);
    $("overview-value46").textContent=$("portfolio-value46").textContent=num(total)+" мон.";
    $("overview-positions46").textContent=String((s.sats?1:0)+(a?1:0));
    $("overview-result46").textContent=Number.isFinite(s.realizedDay)?"Результат за 24 ч · "+signed(s.realizedDay)+" мон.":"";
    $("empty46").hidden=Boolean(s.sats||a);
    $("alert").hidden=!s.premium&&!s.alert;$("portfolio-alert46").hidden=tab!=="portfolio"||$("alert").hidden;
    $("alert-toggle46").setAttribute("aria-pressed",String(!!s.alert));
    if($("alert-dialog46").open&&$("alert").hidden)$("alert-dialog46").close();
    $("target").hidden=$("watch").hidden=$("report").hidden=!s.premium;
    $("cancel").hidden=!s.alert;
    $("watch").disabled=!s.live;
    const alert=s.alert;
    const signal=alert?.hit?`BTC достиг ${usd(alert.hit)} USD · ${new Date(alert.time).toLocaleString("ru-RU")}`:
      alert?`BTC ${alert.up?"≥":"≤"} ${usd(alert.target)} USD · уведомление здесь`:"Одно оповещение внутри биржи";
    if($("signal").textContent!==signal)$("signal").textContent=signal;
    const marginValue=a?a.stake+a.pnl:0,assets=s.net+marginValue;
    $("watch-wallet").textContent=Number.isFinite(assets)?num(assets)+" мон.":"—";$("watch-positions").textContent=a?"1":"0";renderPeers46();
    $("allocation").textContent=s.live&&assets>0?`После закрытия · ${num(assets)} мон. · Спот ${num(s.net*100/assets)}% · Позиция ${num(marginValue*100/assets)}%`:"";
    $("realized").innerHTML=Number.isFinite(s.realizedDay)
      ? "Закрыто за 24 ч · "+s.closedDay+"<br>Результат с учётом комиссий · "+pnl(s.realizedDay) : "";
    $("balance").textContent=num(s.balance);$("price").textContent=usd(s.price);
    if(dayOpen && s.price){
      const change=100*(s.price/dayOpen-1);
      $("change").className=change>=0?"ex-gain":"ex-loss";
      $("change").textContent=(change>0?"+":"")+change.toFixed(2).replace(".",",")+"% за 24 ч";
      $("rising46").textContent=change>0?"BTC · "+$("change").textContent:"Нет подтверждённых растущих инструментов";
      $("falling46").textContent=change<0?"BTC · "+$("change").textContent:"Нет подтверждённых снижающихся инструментов";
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
    // terminal46 is the state owner; this only paints the current control glyph.
    syncStyleIcon46();
  }
  function pnl(n){return `<span class="${n>=0?"ex-gain":"ex-loss"}">${signed(n)} мон.</span>`;}
  async function table(cursors=[]){
    if(!Array.isArray(cursors))cursors=[];
    const token=++tableToken;
    reportToken++;$("summary").replaceChildren();$("report").disabled=false;
    $("filters").hidden=tab!=="history";
    const view=tab;select("tab",tab);
    $("portfolio").hidden=tab!=="portfolio";$("table").hidden=tab==="portfolio";
    $("portfolio-alert46").hidden=tab!=="portfolio"||(!s?.premium&&!s?.alert);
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
      chartRows=rows;updateRanges();chart.load(rows);
      const end=rows.at(-1)?.[0],day=rows.filter(r=>r[0]>=end-86400);const covered=day.length>1&&rows[0][0]<=end-86400&&interval<=60;
      $("low46").textContent=covered?usd(Math.min(...day.map(r=>r[3]))):"—";
      $("high46").textContent=covered?usd(Math.max(...day.map(r=>r[2]))):"—";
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
  function changeInterval(v,index=-1){interval=+v;rangeIndex=index;$("timeframe").value=String(interval);select("interval",interval);select("range",rangeIndex);chartRows=[];updateRanges();chart.reset(interval,index>=0?ranges46[index][2]:null);candles();}
  $("range").onclick=e=>{const b=e.target.closest("button");if(!b)return;const i=Number(b.value);changeInterval(ranges46[i][1],i);};
  function syncStyleIcon46(){
    const style=$("style"),name=style.getAttribute?.("aria-label")==="Свечи"?"candles":"chart";
    if(style.dataset.glyph!==name){style.dataset.glyph=name;style.innerHTML=icon46(name);}
  }
  $("style").addEventListener("click",syncStyleIcon46);
  $("premium-terminal46").onclick=()=>requestPremium46();
  $("draw-shortcut").onclick=()=>{if(!s)return;if(!s.premium){void requestPremium46();return;}if(!s.chartScope)return;chart.toggleDrawing?.();};
  bind("interval",changeInterval);$("timeframe").value=String(interval);$("timeframe").onchange=()=>changeInterval($("timeframe").value);
  bind("side",v=>{side=+v;reset();});
  bind("mode",v=>{mode=v;side=1;reset();});
  bind("leverage",v=>{leverage=+v;select("leverage",v);estimate();});
  bind("page",selectPage);
  $("portfolio-buy46").onclick=()=>{choose(markets[0]);selectPage("trading")};
  bind("tab",v=>{if(!["portfolio","history","top"].includes(v))return;tab=v;table();});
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
      choose(markets[0]);selectPage("trading");
      $("sl").value=a.sl?a.sl/100:"";$("tp").value=a.tp?a.tp/100:"";
      msg("");render();$("sl").focus();
    }
  };
  $("notice").lastChild.onclick=async()=>{
    try{await request("ack",{id:s.notice[0]});await refresh();}catch(e){msg(e.message,true);}
  };
  return {
    show(){active=true;select("interval",interval);chart.reset(interval,rangeIndex>=0?ranges46[rangeIndex][2]:null);render();table();poll();candles();timer=setInterval(poll,2000);},
    hide(){if($("alert-dialog46").open)$("alert-dialog46").close();reportToken++;tableToken++;chart.hide?.();active=false;serial++;chartToken++;clearTimeout(chartTimer);clearInterval(timer);if(s)s.live=false;}
  };
}

(window.CasinoGames ||= {}).exchange = mount;
})();
