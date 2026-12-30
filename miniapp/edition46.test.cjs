const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const code=fs.readFileSync(path.join(__dirname,"edition46.js"),"utf8");

function launch(reply){
  class Element{
    constructor(tag){this.tag=tag;this.listeners={};this.children=[];this.dataset={};this.style={setProperty(){}};this.classList={add:cls=>this.className+=" "+cls,remove(){}}}
    get lastChild(){return this.children.at(-1)}
    get textContent(){return this.children.map(x=>x.textContent??x).join("")}
    set textContent(t){this.children=[t]}
    append(...items){this.children.push(...items)}
    prepend(...items){this.children.unshift(...items)}
    after(...items){lobby.append(...items)}
    replaceChildren(...items){this.children=items}
    removeAttribute(k){delete this[k]}
    setAttribute(k,v){this[k]=v}
    showModal(){this.open=true}
    focus(){}
    addEventListener(k,f){this.listeners[k]=f}
    querySelector(s){
      if(s===".arc-feature")return feature;
      if(s==="button")return all(this).find(x=>x.tag==="button");
      return null;
    }
  }
  const lobby=new Element("div"),feature=new Element("article"),body=new Element("body");
  const document={body,querySelector:()=>null,createElement:n=>new Element(n)};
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
  const window={GameAudio:{playCaseSound(n){sounds.push(n);return ()=>{}}}};
  vm.runInNewContext(code,{document,window,crypto:require("node:crypto"),setTimeout,clearTimeout:i=>timers.delete(i),matchMedia:()=>({matches:false})});
  window.mountEdition46(lobby,(_,b)=>{calls.push(b);return reply(b)});
  const all=x=>[x,...x.children.filter(c=>c instanceof Element).flatMap(all)];
  const find=name=>all(body).find(x=>x.tag==="button"&&x.textContent.includes(name));
  const css=name=>all(body).filter(x=>x.className?.split(" ").includes(name));
  async function click(name){
    const btn=find(name);assert.ok(btn,"Нет кнопки "+name);
    if(!btn.disabled)await btn.listeners.click();
    await new Promise(resolve=>setImmediate(resolve));
  }
  return {body,click,find,css,calls,sounds,advance};
}
const prize=id=>({id,stars:id<4?5:id<10?4:3});
function summon(b){
  const line=banner=>({banner,odds:[],copies:2,level:4,cost:300,four:2,five:12});
  return {names:["Малфоид","Терновник","Стеллочка","Череп","Единорог","Галерея","Зал","Дракон","Рамка","Чернила","Улыбка","Серебро","Сумерки"],
          lines:[line("character"),line("wand")],active:true,end:1800000000,coins:1000,sparks:500,
          queue:[],keys:0,history:{items:[]},due:[0,0],rates:[100,1],draws:b.action==="draw"?[10,12,4,0,10,10,11,3,4,12].map(prize):[]};
}
test("a ten-pull plays one book, then skip stops at each 5-star award",async()=>{
  const ui=launch(summon);
  await ui.click("Призыв");await ui.click("Призвать ×10");
  assert.equal(ui.css("m46book").length,1);ui.advance(400);
  await ui.click("Пропустить");
  assert.equal(ui.css("solo")[0].textContent.includes("Малфоид"),true);
  assert.equal(ui.find("Дальше").disabled,true);
  await ui.click("Дальше");assert.equal(ui.css("solo")[0].textContent.includes("Малфоид"),true);
  ui.advance(1500);await ui.click("Дальше");
  assert.equal(ui.css("solo")[0].textContent.includes("Череп"),true);
  assert.equal(ui.find("Дальше").disabled,true);
  ui.advance(1500);await ui.click("Дальше");
  assert.equal(ui.css("m46results")[0].children.length,10);
  assert.equal(ui.sounds.filter(x=>x==="summonBook").length,1);
  assert.equal(ui.sounds.filter(x=>x==="summonStar").length,10);
  assert.equal(ui.calls.filter(b=>b.action==="draw").length,1);
});
test("bank requires confirmation and submits a quote token instead of client prices",async()=>{
 const q={title:"Улучшение питомца",product:"pet:1",token:"quote1",days:28,n:280000,total:284900,rate:300,until:1800000000,
  plan:[71960,71470,70980,70490].map((n,i)=>({n,due:1800000000+i*604800,base:70000,int:n-70000}))};
 const ui=launch(()=>({credit:{payments:[],events:[]},goals:[],accounts:[],cap:3,rate:100,coins:800000,sparks:10,quote:q}));
 await ui.click("Банк");await ui.click("Кредит");
 assert.equal(ui.css("m46plan")[0].children.length,4);
 assert.match(ui.body.textContent,/284\s900/);
 await ui.click("Купить в кредит");assert.equal(ui.calls.length,1);
 await ui.click("Подтвердить");
 const b=ui.calls[1];assert.equal(b.action,"borrow");assert.equal(b.token,q.token);
 assert.equal(b.product,q.product);assert.equal(b.days,28);assert.equal(b.n,undefined);assert.ok(b.request_id);
});
test("every registered sound has an asset, and the 4-star award has its own sound",()=>{
 const file=n=>fs.readFileSync(path.join(__dirname,n),"utf8");
 const whitelist=file("../rust/src/miniapp.rs");
 const sounds=Object.fromEntries([...file("audio.js").matchAll(/(\w+): \{ file: "([\w.-]+\.mp3)"/g)].map(([,id,f])=>[id,f]));
 assert.equal(sounds.opening,"case-opening.mp3");
 assert.equal(new Set(["legendary","mythic","arcane","beyond"].map(n=>sounds[n])).size,4);
 for(const name of Object.values(sounds)){
    assert(whitelist.includes('"'+name+'"'));assert.ok(fs.statSync(path.join(__dirname,name)).size>500);
 }
});

test("character, story and free replay leave both draw counters alone",async()=>{
 const ui=launch(summon);
 await ui.click("Призыв");await ui.click("Открыть персонажа");
 assert.equal(ui.css("m46plate").length,1);
 await ui.click("Созвездие");
 assert.equal(ui.css("m46serpent")[0].children.length,6);
 await ui.click("Владычица академии");
 assert.match(ui.body.textContent,/Копия 6/);
 await ui.click("История");assert.match(ui.body.textContent,/Письмо/);
 await ui.click("Палочка");
 assert.match(ui.css("m46picture")[0].innerHTML,/thornCut46/);
 await ui.click("Повтор призыва");ui.advance(1600);
 assert.equal(ui.sounds.filter(x=>x==="summonWand").length,1);
 assert.equal(ui.sounds.filter(x=>x==="summonStar").length,5);
 assert.equal(ui.find("Парный призыв"),undefined);
 await ui.click("Вернуться");
 assert.equal(ui.calls.length,1);
 await ui.click("К призыву");
 assert.equal(ui.calls.at(-1).banner,"wand");
 assert.ok(ui.calls.every(b=>b.action==="state"));
});
test("growth and archive keys submit the chosen line after confirmation",async()=>{
 const ui=launch(b=>({...summon(b),keys:1}));
 await ui.click("Призыв");await ui.click("Открыть персонажа");await ui.click("Палочка");
 await ui.click("Улучшить");assert.equal(ui.calls.length,1);await ui.click("Подтвердить");
 assert.equal(ui.calls[1].action,"level");assert.equal(ui.calls[1].banner,"wand");assert.equal(ui.calls[1].price,300);
 await ui.click("Ключи");await ui.click("Копия · Малфоид");
 await ui.click("Подтвердить");
 assert.equal(ui.calls[2].reward,"copy");assert.equal(ui.calls[2].banner,"character");
});
test("paired replay is unlocked with two complete lines and makes no draw request",async()=>{
 const ui=launch(b=>{const s=summon(b);s.lines.forEach(l=>l.copies=6);return s});
 await ui.click("Призыв");await ui.click("Открыть персонажа");await ui.click("Парный призыв");
 ui.advance(1600);await ui.click("Дальше");ui.advance(1600);await ui.click("Вернуться");
 assert.deepEqual(ui.sounds.filter(x=>x!=="summonStar"),["summonGold","summonWand"]);
 assert.equal(ui.calls.length,1);
});
