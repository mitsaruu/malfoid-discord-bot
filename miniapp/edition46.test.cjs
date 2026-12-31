const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const code=fs.readFileSync(path.join(__dirname,"edition46.js"),"utf8");

function launch(reply,{reduced=false}={}){
  const canvasCalls=[];
  const gradient={addColorStop(){}};
  const ctx=new Proxy({}, {get(target,key){if(key in target)return target[key];if(key==="createRadialGradient"||key==="createLinearGradient")return ()=>gradient;return (...args)=>{if(key==="fillText"||key==="drawImage"||key==="fillRect")canvasCalls.push([key,...args])}}});
  class Element{
    constructor(tag){this.tag=tag;this.listeners={};this.children=[];this.dataset={};this.style={setProperty(){}};this.className="";this.classList={add:cls=>{if(!this.classList.contains(cls))this.className+=" "+cls},remove:cls=>{this.className=this.className.split(" ").filter(x=>x!==cls).join(" ")},contains:cls=>this.className.split(" ").includes(cls),toggle:(cls,force)=>{const add=force===undefined?!this.classList.contains(cls):force;this.classList[add?"add":"remove"](cls);return add}};this.clientWidth=390;this.clientHeight=844}
    get isConnected(){return this===body||this===lobby||!!this.parentNode?.isConnected}
    get options(){return this.tag==="select"?this.children:[]}
    get value(){if(this.tag==="select")return this.options.some(o=>o.value===this._value)?this._value:this.options[0]?.value??"";return this._value??""}
    set value(value){this._value=String(value)}
    add(option){this.append(option)}
    get lastChild(){return this.children.at(-1)}
    get textContent(){return this.children.map(x=>x.textContent??x).join("")}
    set textContent(t){this.children=[t]}
    append(...items){this.children.push(...items);for(const x of items)if(x instanceof Element)x.parentNode=this}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this)}
    getContext(){return ctx}
    removeEventListener(k){delete this.listeners[k]}
    prepend(...items){this.children.unshift(...items)}
    after(...items){lobby.append(...items)}
    replaceChildren(...items){for(const x of this.children)if(x instanceof Element&&x.parentNode===this)x.parentNode=null;this.children=[];this.append(...items)}
    removeAttribute(k){delete this[k]}
    setAttribute(k,v){this[k]=v}
    showModal(){this.open=true}
    close(){this.open=false;this.listeners.close?.()}
    focus(){}
    addEventListener(k,f){this.listeners[k]=f}
    querySelector(s){
      if(s===".arc-feature")return feature;
      if(s==="button")return all(this).find(x=>x.tag==="button");
      return null;
    }
  }
  const lobby=new Element("div"),feature=new Element("article"),body=new Element("body");
  const listeners={};
  const document={body,querySelector:()=>null,createElement:n=>new Element(n),addEventListener(k,f){listeners[k]=f},removeEventListener(k){delete listeners[k]}};
  const calls=[],sounds=[],timers=new Map();
  let time=0,seq=0;
  const setTimeout=(fn,delay)=>{timers.set(++seq,{at:time+delay,fn});return seq};
  function advance(ms){
    const end=time+ms;
    for(;;){
      const entry=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!entry)break;
      time=entry[1].at;timers.delete(entry[0]);entry[1].fn();
    }
    time=end;
  }
  const window={addEventListener(){},removeEventListener(){},GameAudio:{playCaseSound(n){sounds.push(n);return ()=>{}}}};
  const clearTimeout=i=>timers.delete(i);
  class Option extends Element {constructor(text,value){super("option");this.textContent=text;this.value=value}}
  class Image {constructor(){this.complete=true;this.naturalWidth=1774;this.naturalHeight=887;this.width=1774;this.height=887} addEventListener(){}}
  vm.runInNewContext(code,{document,window,Image,Option,devicePixelRatio:1,performance:{now:()=>time},requestAnimationFrame:fn=>setTimeout(fn,16),cancelAnimationFrame:clearTimeout,crypto:require("node:crypto"),setTimeout,clearTimeout,matchMedia:()=>({matches:reduced})});
  window.mountEdition46(lobby,(_,b)=>{calls.push(b);return reply(b)});
  const all=x=>[x,...x.children.filter(c=>c instanceof Element).flatMap(all)];
  const find=name=>all(css("summonFilm46")[0]||body).find(x=>x.tag==="button"&&!x.hidden&&x.textContent.includes(name));
  const css=name=>all(body).filter(x=>x.className?.split(" ").includes(name));
  async function click(name){
    const route=({"Банк":"bank","Призыв":"summon"})[name];
    if(name==="Персонажи")window.editionPages46.open("summon","characters");
    else if(route)window.editionPages46.open(route);
    else{
      const btn=find(name);assert.ok(btn,"Нет кнопки "+name);
      if(!btn.disabled)await btn.listeners.click();
    }
    await new Promise(resolve=>setImmediate(resolve));
  }
  return {body,click,find,css,calls,sounds,advance,window,canvasCalls,keydown:key=>listeners.keydown?.({key,preventDefault(){},stopImmediatePropagation(){}})};
}
const prize=id=>({id,stars:id<4?5:id<10?4:3});
function summon(b){
  const line=banner=>({banner,odds:[],copies:2,level:4,cost:300,four:2,five:12});
  return {names:["Малфоид","Терновник","Стеллочка","Череп","Единорог","Галерея","Зал","Дракон","Рамка","Чернила","Улыбка","Серебро","Сумерки"],
          lines:[line("character"),line("wand")],active:true,end:1800000000,coins:1000,sparks:500,
          queue:[],keys:0,history:{items:[]},due:[0,0],rates:[100,1],draws:b.action==="draw"?[10,12,4,0,10,10,11,3,4,12].map(prize):[]};
}
test("a ten-pull uses one original canvas book, then skip stops at each 5-star award",async()=>{
  const ui=launch(summon);
  await ui.click("Призыв");await ui.click("Призвать ×10");
  assert.equal(ui.css("summonFilm46").length,1);assert.equal(ui.css("summonFilm46")[0].children[0].tag,"canvas");
  ui.advance(400);assert.equal(ui.sounds.length,1);assert.match(ui.sounds[0],/^summon(Gold|Wand|Pet|Purple|Blue)$/);
  const bookCalls=ui.canvasCalls.filter(([op,text])=>op==="fillText"&&text==="M").length;assert.ok(bookCalls>0,"original monogram book rendered to the canvas");
  await ui.click("Пропустить");
  assert.match(ui.css("caption")[0].textContent,/Малфоид/);
  assert.ok(ui.css("summonFilm46")[0].classList.contains("locked"));assert.equal(ui.find("Пропустить"),undefined);
  await ui.click("Дальше");ui.keydown("Escape");assert.match(ui.css("caption")[0].textContent,/Малфоид/);
  ui.advance(4200);assert.equal(ui.css("lit").length,5);await ui.click("Дальше");
  assert.match(ui.css("caption")[0].textContent,/Череп/);
  assert.ok(ui.css("summonFilm46")[0].classList.contains("locked"));assert.equal(ui.find("Пропустить"),undefined);
  ui.advance(3700);assert.equal(ui.css("lit").length,5);await ui.click("Дальше");
  assert.equal(ui.css("summonFilm46").length,0);assert.equal(ui.css("resultCard").length,10);
  assert.equal(ui.css("star5").length,2);
  assert.equal(ui.canvasCalls.filter(([op,text])=>op==="fillText"&&text==="M").length,bookCalls,"no further books within the ten-pull batch");
  await ui.css("resultCard")[0].listeners.click();
  assert.match(ui.css("caption")[0].textContent,/Малфоид/);assert.match(ui.css("caption")[0].textContent,/без списания Искр/);
  ui.advance(6600);await ui.click("Вернуться");
  assert.equal(ui.css("resultCard").length,10);assert.equal(ui.css("summonFilm46").length,0);
  assert.equal(ui.sounds.filter(x=>x==="summonBook").length,0);
  assert.equal(ui.sounds.filter(x=>x==="summonStar").length,0);
  assert.equal(ui.calls.filter(b=>b.action==="draw").length,1);
});
test("reduced motion paints immediate results, preserves single draw and excludes repeated purchase",async()=>{
  const ui=launch(b=>({...summon(b),draws:b.action==="draw"?[prize(0)]:[]}),{reduced:true});
  await ui.click("Призыв");await ui.click("Призвать ×1");
  assert.equal(ui.css("summonFilm46").length,1);assert.equal(ui.css("lit").length,5);assert.ok(!ui.css("summonFilm46")[0].classList.contains("locked"));
  assert.ok(ui.canvasCalls.some(([op])=>op==="drawImage"));await ui.click("К итогам");
  assert.equal(ui.css("resultCard").length,1);assert.equal(ui.calls.filter(b=>b.action==="draw").length,1);
  assert.equal(ui.calls.find(b=>b.action==="draw").count,1);
});
test("bank requires confirmation and submits a quote token instead of client prices",async()=>{
 const q={title:"Улучшение питомца",product:"pet:1",token:"quote1",days:28,n:280000,total:284900,rate:300,until:1800000000,
  plan:[71960,71470,70980,70490].map((n,i)=>({n,due:1800000000+i*604800,base:70000,int:n-70000}))};
 const state={credit:{payments:[],events:[],reasons:[],products:[{product:q.product,title:q.title,n:q.n}],limits:{7:75000,14:145000,28:280000},rate:300,max_payment:75000},goals:[],accounts:[],cap:3,rate:100,coins:800000,sparks:10,server_now:q.until-300};
 const ui=launch(body=>({...state,quote:body.action==="quote"?q:null}));
 await ui.click("Банк");await ui.click("Кредит");await ui.click("28 дней");
 assert.equal(ui.calls.filter(b=>b.action==="quote").length,0);
 ui.advance(149);assert.equal(ui.calls.filter(b=>b.action==="quote").length,0);
 ui.advance(1);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ui.calls.filter(b=>b.action==="quote").length,1);
 const request=ui.calls.find(b=>b.action==="quote");assert.equal(request.product,q.product);assert.equal(request.days,28);assert.ok(request.request_id);assert.equal(request.n,undefined);
 assert.equal(ui.css("bankQuotePlan46")[0].children.length,4);
 assert.match(ui.body.textContent,/284\s900/);
 await ui.click("Оформить кредит");assert.equal(ui.calls.filter(b=>b.action==="borrow").length,0);
 await ui.click("Подтвердить");
 const b=ui.calls.find(b=>b.action==="borrow");assert.equal(b.action,"borrow");assert.equal(b.token,q.token);
 assert.equal(b.product,q.product);assert.equal(b.days,28);assert.equal(b.n,undefined);assert.ok(b.request_id);
});
test("workshop revisit keeps the rendered scene until authoritative state changes",async()=>{
 let meter=51;
 const ui=launch(b=>b.section==="workshop"?{coins:1000,sparks:1278,meter,used:0,owned:0,list:[],history:[],auto:{rarities:[],keep:1,keeps:{}}}:summon(b));
 const open=async route=>{ui.window.editionPages46.open(route);await new Promise(resolve=>setImmediate(resolve));};
 await open("workshop");const first=ui.css("workshopPage46")[0],firstMeter=ui.css("workshopMeter46")[0];assert.ok(first&&firstMeter);
 await open("summon");await open("workshop");assert.equal(ui.css("workshopPage46")[0],first);assert.equal(ui.css("workshopMeter46")[0],firstMeter);
 await ui.click("История");const history=ui.css("workshopPage46")[0];assert.notEqual(history,first);assert.match(history.textContent,/История мастерской/);
 await open("summon");await open("workshop");assert.equal(ui.css("workshopPage46")[0],history);
 meter=76;await open("summon");await open("workshop");const changed=ui.css("workshopPage46")[0];assert.notEqual(changed,history);assert.match(changed.textContent,/76 \/ 100%/);assert.match(changed.textContent,/История мастерской/);
 assert.equal(ui.calls.filter(b=>b.section==="workshop"&&b.action==="state").length,4);assert.ok(ui.calls.every(b=>b.action==="state"),"revisits never replay a mutation");
});

test("every registered sound has an asset, and the 4-star award has its own sound",()=>{
 const file=n=>fs.readFileSync(path.join(__dirname,n),"utf8");
 const whitelist=file("../rust/src/miniapp.rs");
 const sounds=Object.fromEntries([...file("audio.js").matchAll(/(\w+): \{ file: "([\w.-]+\.(?:mp3|wav))"/g)].map(([,id,f])=>[id,f]));
 assert.equal(sounds.opening,"case-opening.mp3");
 assert.equal(new Set(["legendary","mythic","arcane","beyond"].map(n=>sounds[n])).size,4);
 for(const name of Object.values(sounds)){
    assert(whitelist.includes('"'+name+'"'));assert.ok(fs.statSync(path.join(__dirname,name)).size>500);
 }
});

test("character, story and free replay leave both draw counters alone",async()=>{
 const ui=launch(summon);
 await ui.click("Персонажи");
 assert.equal(ui.css("m46plate").length,1);
 await ui.click("Созвездие");
 assert.equal(ui.css("m46serpent")[0].children.length,6);
 await ui.click("Владычица академии");
 assert.match(ui.body.textContent,/Откроется с экземпляром 6/);
 await ui.click("История");assert.match(ui.body.textContent,/Письмо/);
 await ui.click("Палочка");
 assert.match(ui.css("m46picture")[0].innerHTML,/thornCut46/);
 await ui.click("Повтор призыва");ui.advance(6600);
 assert.equal(ui.sounds.filter(x=>x==="summonWand").length,1);
 assert.equal(ui.sounds.filter(x=>x==="summonStar").length,0);
 assert.equal(ui.find("Парный призыв"),undefined);
 await ui.click("Вернуться");
 assert.equal(ui.calls.length,1);
 await ui.click("К призыву");
 assert.equal(ui.calls.at(-1).banner,"wand");
 assert.ok(ui.calls.every(b=>b.action==="state"));
});
test("growth and archive keys submit the chosen line after confirmation",async()=>{
 const ui=launch(b=>({...summon(b),keys:1}));
 await ui.click("Персонажи");await ui.click("Палочка");
 await ui.click("Улучшить");assert.equal(ui.calls.length,1);await ui.click("Подтвердить");
 assert.equal(ui.calls[1].action,"level");assert.equal(ui.calls[1].banner,"wand");assert.equal(ui.calls[1].price,300);
 await ui.click("Ключи");await ui.click("Малфоид");
 await ui.click("Подтвердить");
 assert.equal(ui.calls[2].reward,"copy");assert.equal(ui.calls[2].banner,"character");
});
test("paired replay is unlocked with two complete lines and makes no draw request",async()=>{
 const ui=launch(b=>{const s=summon(b);s.lines.forEach(l=>l.copies=6);return s});
 await ui.click("Персонажи");await ui.click("Парный призыв");
 ui.advance(6600);await ui.click("Дальше");ui.advance(4200);await ui.click("Вернуться");
 assert.deepEqual(ui.sounds.filter(x=>x!=="summonStar"),["summonGold","summonWand"]);
 assert.equal(ui.calls.length,1);
});

test("slow reads cannot replace a newer page or clear its loading flag",async()=>{
 const pending=[];
 const ui=launch(b=>new Promise(resolve=>pending.push(()=>resolve(summon(b)))));
 await ui.click("Призыв");
 await ui.click("Банк");
 await ui.click("Призыв");
 assert.equal(pending.length,3);
 pending[0]();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ui.css("m46")[0]["aria-busy"],"true");
 pending[2]();
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(ui.find("Призвать ×10"));
 pending[1]();
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(ui.find("Призвать ×10"));
 assert.equal(ui.css("m46")[0]["aria-busy"],undefined);
});

test("bank and economy have separate tab sets and share one page",async()=>{
 const ui=launch(()=>({coins:4500,sparks:20,extra:{weeks:[{demand:11,rate:2},{demand:6}]},goals:[],accounts:[],cap:3,rate:100,credit:{rating:600}}));
 ui.window.BankExtra46={pages:{economy:"Экономика"},render:()=>''};
 ui.window.editionPages46.open("bank","economy");
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ui.window.editionPages46.panel.tag,"main");
 assert.ok(ui.find("Сводка"));
 assert.ok(!ui.find("Кредит"));
 await ui.click("Прогноз цен");
 assert.match(ui.body.textContent,/Спрос вырос/);
 assert.equal(ui.window.editionPages46.panel.dataset.route,"economy");
 delete ui.window.BankExtra46;
 await ui.click("Банк");
 assert.ok(!ui.find("Прогноз цен"));
 assert.ok(ui.find("Кредит"));
 assert.equal(ui.window.editionPages46.panel.dataset.route,"bank");
});


test("summon odds, archive keys and history hide undiscovered secret names and sprite; discovered pets use relic art",async()=>{
 const ui=launch(b=>{const s=summon(b);s.lines.forEach(l=>l.odds=[{id:2,stars:5,percent:.21},{id:3,stars:5,percent:.09}]);s.keys=1;s.sprite="secret-fixture";s.discovered_pets=["onyx"];s.history={items:[{id:2,stars:5,at:1800000000},{id:3,stars:5,at:1800000000}]};return s});
 const arts=[];
 ui.window.MalfoidRelic46={isRare:key=>["onyx","stellochka"].includes(key),art:(key,options)=>{arts.push([key,options]);const e=new ui.body.constructor("span");e.className="fixtureRare46";return e}};
 await ui.click("Призыв");await ui.click("Шансы");
 assert.ok(ui.body.textContent.includes("?"));assert.ok(!ui.body.textContent.includes("Стеллочка"));assert.ok(ui.body.textContent.includes("Череп"));
 assert.equal(arts.find(([key])=>key==="stellochka")[1].hidden,true);
 assert.equal(arts.find(([key])=>key==="stellochka")[1].source,undefined);
 assert.equal(arts.find(([key])=>key==="onyx")[1].hidden,false);
 await ui.click("К призыву");await ui.click("История");
 assert.ok(!ui.body.textContent.includes("Стеллочка"));assert.ok(ui.body.textContent.includes("Череп"));
 await ui.click("Персонажи");await ui.click("Ключи ·");
 assert.ok(!ui.body.textContent.includes("Стеллочка"));assert.ok(ui.body.textContent.includes("Череп"));
 assert.equal(arts.filter(([key,o])=>key==="stellochka"&&o.hidden).length,3);
});
test("no discovery field fails closed; confirmed secret draw may reveal authenticated sprite",async()=>{
 const ui=launch(b=>{const s=summon(b);s.sprite="confirmed-fixture";s.lines.forEach(l=>l.odds=[{id:2,stars:5,percent:.21},{id:3,stars:5,percent:.09}]);if(b.action==="draw")s.draws=[prize(2)];return s});
 const arts=[];
 ui.window.MalfoidRelic46={isRare:key=>["onyx","stellochka"].includes(key),art:(key,options)=>{arts.push([key,options]);return new ui.body.constructor("span")}};
 await ui.click("Призыв");await ui.click("Шансы");
 assert.ok(!ui.body.textContent.includes("Стеллочка"));assert.ok(!ui.body.textContent.includes("Череп"));
 await ui.click("К призыву");await ui.click("Призвать ×1");ui.advance(1450);
 assert.match(ui.css("caption")[0].textContent,/Стеллочка/);assert.equal(ui.css("dropMedal").length,1);
 assert.equal(arts.at(-1)[0],"stellochka");assert.equal(arts.at(-1)[1].hidden,false);assert.equal(arts.at(-1)[1].source,"data:image/webp;base64,confirmed-fixture");assert.equal(arts.at(-1)[1].framed,true);
 ui.advance(4000);await ui.click("К итогам");assert.ok(ui.body.textContent.includes("Стеллочка"));assert.equal(arts.at(-1)[1].hidden,false);
});


test("incomplete bank state keeps the selected tab and offers a read-only refresh instead of crashing",async()=>{
 const ui=launch(()=>({coins:4500,sparks:20,extra:{},goals:[],accounts:[],credit:{rating:600},rate:100}));
 ui.window.BankExtra46={pages:{overview:"Обзор",ranks:"Участники",archive:"Архив"},render:()=>{throw new Error("incomplete response reached renderer")}};
 await ui.click("Банк");
 assert.equal(ui.find("Архив"),undefined);
 for(const name of ["Сбор","ЦБ","Цели","Вклады","Облигации"]){
  await ui.click(name);assert.match(ui.body.textContent,/Данные раздела не получены/);
  assert.equal(ui.css("financeTabs46")[0].children.find(b=>b["aria-pressed"]==="true").textContent.trim(),name);
 }
 await ui.click("Обновить данные");assert.equal(ui.calls.at(-1).action,"state");assert.ok(ui.calls.every(b=>b.action==="state"));
});

test("daily and work conflicts refresh authoritative state instead of leaving stale claim buttons",async()=>{
 let paid=false,worked=false;
 const now=Math.floor(Date.now()/1000);
 const ui=launch(b=>{
   if(b.action==="daily"){paid=true;throw Object.assign(new Error("Бонус уже получен."),{status:409})}
   if(b.action==="work"){worked=true;throw Object.assign(new Error("Подработка пока недоступна."),{status:409})}
   return {coins:1000,sparks:10,bonus:paid,work:worked?now+10000:0,server_now:now,daily_base:350,work_range:[250,500],work_cooldown:28800,list:[],limit:1,full:0,milestones:[],special:{active:false,target:3,n:0}};
 });
 ui.window.editionPages46.open("tasks");await new Promise(r=>setImmediate(r));
 await ui.click("Забрать · 350");
 assert.equal(ui.calls.filter(x=>x.action==="state").length,2);
 assert.ok(ui.find("Бонус получен").disabled);
 await ui.click("Забрать /work");
 assert.equal(ui.calls.filter(x=>x.action==="state").length,3);
 assert.equal(ui.find("Обновить"),undefined);
 const cooldown=ui.css("workClaim46")[0];
 assert.ok(cooldown.disabled);assert.match(cooldown.textContent,/^Через \d\d:\d\d:\d\d$/);
 assert.equal(ui.calls.filter(x=>x.action==="daily").length,1);
 assert.equal(ui.calls.filter(x=>x.action==="work").length,1);
});


test("collect sends a single authenticated request and displays only returned balance and remaining income",async()=>{
 let collected=false;
 const ui=launch(b=>{if(b.action==="collect")collected=true;return {...summon(b),coins:collected?1100:1000,sparks:collected?502:500,due:collected?[0,0]:[100,2]}});
 await ui.click("Персонажи");assert.equal(ui.find("Собрать").disabled,false);
 await ui.click("Собрать");assert.equal(ui.find("Собрать").disabled,true);assert.match(ui.css("folioCollected46")[0].textContent,/Получено/);assert.match(ui.css("folioCollected46")[0].textContent,/100/);
 await ui.click("Собрать");assert.equal(ui.calls.filter(b=>b.action==="collect").length,1);assert.equal(ui.calls.find(b=>b.action==="collect").banner,"character");assert.ok(ui.calls.find(b=>b.action==="collect").request_id);
 await ui.click("Созвездие");await ui.click("Персонаж");assert.equal(ui.find("Собрать").disabled,true);
});
test("summon uses exact high-resolution reference asset bytes and one-line label and price nodes",async()=>{
 const hashes={"summon-unicorn46.webp":"c566da157e8d1b614d7a0011068af760e0f412b4ca42075d7afd11fff32a52ea","summon-dragon46.webp":"6ae745e976f6ececcd928e35b225f1243351859efc7eb4a2cd16913e3b1b320d","summon-onyx46.png":"b9b021d2cb02030de4e5687baffb859f25dd55379d5fe3190ec9068184326396"};
 const whitelist=fs.readFileSync(path.join(__dirname,"../rust/src/miniapp.rs"),"utf8");
 for(const [file,hash] of Object.entries(hashes)){assert.equal(require("node:crypto").createHash("sha256").update(fs.readFileSync(path.join(__dirname,file))).digest("hex"),hash);assert.ok(whitelist.includes('"'+file+'"'));assert.ok(code.includes(file))}
 const ui=launch(summon);await ui.click("Призыв");assert.equal(ui.find("Открыть персонажа"),undefined);assert.equal(ui.find("Палочка и уровни"),undefined);assert.equal(ui.css("summonDrawLabel46").length,2);assert.equal(ui.css("summonDrawCost46").length,2);assert.equal(ui.css("summonDrawCost46")[1].textContent,"✦150");
});


test("summon exposes real draw, odds and history only, never local debug controls or folio metadata",async()=>{
 const ui=launch(b=>{const s=summon(b);s.lines.forEach(l=>l.odds=[{id:4,stars:4,percent:1.8},{id:5,stars:4,percent:1.8},{id:6,stars:4,percent:1.8}]);return s});
 ui.window.MalfoidLocalPreview46={summonSample(){throw Error("debug sample should not be user accessible")}};
 await ui.click("Призыв");
 assert.equal(ui.css("summonTry46").length,0);assert.equal(ui.css("summonOwned46").length,0);assert.equal(ui.find("Ключи архива"),undefined);
 assert.equal(ui.css("summonPrize46").length,3);assert.ok(ui.css("summonPrize46").every(x=>x.tag!=="button"));
 assert.ok(ui.find("Призвать ×1"));assert.ok(ui.find("Шансы"));assert.ok(ui.find("История"));
});
