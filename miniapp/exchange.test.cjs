const test=require("node:test");
const assert=require("node:assert/strict");
const {markets,report,findMarkets,livePrice}=require("./exchange.js");

test("all 55 preview instruments have names, unique symbols and a currency",()=>{
  assert.equal(markets.length,55);
  assert.equal(new Set(markets.map(m=>m.symbol)).size,55);
  for(const [sector,count,currency] of [["Криптовалюты",15,"USD"],["Акции США",30,"USD"],["Московская биржа",10,"RUB"]]){
    const rows=findMarkets("",sector);
    assert.equal(rows.length,count);
    assert.ok(rows.every(m=>m.name&&m.currency===currency));
  }
});
test("search by ticker, name or pair combines with market and favorites",()=>{
  const symbols=(...args)=>findMarkets(...args).map(m=>m.symbol);
  assert.deepEqual(symbols(" янДекс "),["YDEX"]);
  assert.deepEqual(symbols("mcdonald's"),["MCD"]);
  assert.deepEqual(symbols("sber / rub"),["SBER"]);
  assert.deepEqual(symbols("nVdA"),["NVDA"]);
  assert.deepEqual(symbols("Apple","Московская биржа"),[]);
  assert.deepEqual(symbols("","Акции США",new Set(["BTC","F","MA"])),["MA","F"]);
  assert.deepEqual(symbols("","",new Set()),[]);
});
test("only live BTC receives the server quote, in cents",()=>{
  const state={live:true,price:12345};
  assert.equal(livePrice("BTC",state),12345);
  for(const m of markets.slice(1))assert.equal(livePrice(m.symbol,state),null);
  for(const invalid of [null,{live:false,price:12345},...[0,-1,NaN,Infinity,"123",1.2].map(price=>({live:true,price}))])
    assert.equal(livePrice("BTC",invalid),null);
});
test("net profit, fees and realized drawdown use cents and UTC",()=>{
  const r=report([
    [0,"long",5000000,-100,0.5,0],
    [1,"edit",5000000,0,0,0],
    [2,"sell",5000000,30,0.03,4.12],
    [10,"stop",4999900,93,0.47,-7],
    [86400,"sell",5000100,10,0.01,0],
    [86500,"short",5000100,-100,0.1,0],
    [86510,"take",4999900,102,0.1,2]
  ]);
  assert.equal(r.trades,4);
  assert.equal(r.wins,2);
  assert.equal(r.total,-0.88);
  assert.equal(r.drawdown,7);
  assert.equal(r.best,4.12);
  assert.equal(r.worst,-7);
  assert.equal(r.fees,1.21);
  assert.equal(r.seconds,10);
  assert.deepEqual([...r.days],[["1970-01-01",-288],["1970-01-02",200]]);
  assert.equal(r.csv.split("\r\n").length,8);
  assert.match(r.csv,/stop,49999.00,93,0.47,-7,10/);
});
test("no invented holding time or profit for missing entry or open order",()=>{
  const r=report([[1,"liquidation",123,0,0,-1],[2,"long",123,-100,0.1,0]]);
  assert.equal(r.seconds,null);
  assert.equal(r.best,-1);
  assert.equal(r.trades,1);
  assert.equal(r.drawdown,1);
  assert.equal(report([]).best,null);
});
test("offline catalog opens before requests and never shows the BTC chart for a stock",()=>{
  const window={LightweightCharts:{},marketChart46:root=>{
    const pens=root.querySelector("#ex-pens");
    for(let i=0;i<8;i++){
      const button=element();button.dataset.pen=i;button.textContent="Tool "+i;
      button.onclick=()=>{button.selected=true};pens.append(button);
    }
    return {sourceInterval:true};
  }};
  const element=()=>({
    addEventListener(){},children:[],dataset:{},value:"",textContent:"",
    setAttribute(key,value){this[key]=value},
    append(...items){for(const item of items){this.children=this.children.filter(x=>x!==item);this.children.push(item)}},
    querySelector(selector){const m=selector.match(/data-pen="(\d+)"/);return m?this.children.find(e=>Number(e.dataset.pen)===Number(m[1])):null},
    replaceChildren(){this.children=[]},
    querySelectorAll(){return this.children.flatMap(group=>group.children.slice(1).map(row=>row.children[0]))}
  });
  const nodes={};
  const root={
    dataset:{}, // HTMLElement.dataset is used by the real exchange navigation.
    set innerHTML(html){
      for(const [,id] of html.matchAll(/id="ex-([\w-]+)"/g))nodes[id]=element();
      nodes.notice.lastChild=element();
    },
    querySelector(selector){return nodes[selector.slice(4)]}
  };
  require("node:vm").runInNewContext(require("node:fs").readFileSync(require.resolve("./exchange.js"),"utf8"),
    {window,document:{createElement:element},MutationObserver:class {observe(){}}});
  const requests=[];
  window.CasinoGames.exchange({root,request:action=>requests.push(action)});
  assert.equal(nodes.list.querySelectorAll().length,55);
  assert.deepEqual(nodes.pens.children.map(b=>b.dataset.pen),[7,1,2,3,4,5,6,0]);
  assert.ok(nodes.pens.children.every(b=>b.innerHTML.includes("<svg")&&b["aria-label"]==="Tool "+b.dataset.pen));
  nodes.pens.children[0].onclick();assert.equal(nodes.pens.children[0].selected,true);
  nodes.search.value="яндекс";
  nodes.search.oninput();
  const [stock]=nodes.list.querySelectorAll();
  stock.onclick();
  assert.equal(nodes.bitcoin.hidden,true);
  assert.equal(nodes.ticket.hidden,true);
  assert.equal(nodes.detail.hidden,false);
  assert.match(nodes.title.textContent,/Яндекс · YDEX \/ RUB/);
  nodes.list.children[0].children[1].children[1].onclick();
  nodes.search.value="";
  nodes.stars.onclick();
  assert.deepEqual(nodes.list.querySelectorAll().map(button=>button.dataset.symbol),["YDEX"]);
  nodes.back.onclick();
  assert.equal(nodes.bitcoin.hidden,false);
  assert.equal(nodes.ticket.hidden,false);
  assert.equal(nodes.detail.hidden,true);
  assert.deepEqual(requests,[]);
});

test("Premium opens a modal from the current exchange page, never the profile route", async()=>{
 const {openExchangePremium46}=require("./exchange.js");
 const calls=[];
 const library={openPremium:async()=>{calls.push("modal")},openProfile:()=>calls.push("route")};
 assert.equal(await openExchangePremium46(library,()=>calls.push("refresh")),true);
 assert.deepEqual(calls,["modal","refresh"]);
 assert.equal(await openExchangePremium46({openProfile:()=>calls.push("route")},()=>calls.push("refresh")),false);
 assert.deepEqual(calls,["modal","refresh"]);
});
