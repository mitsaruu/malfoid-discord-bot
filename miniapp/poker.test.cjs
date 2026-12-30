const test = require("node:test");
const assert = require("node:assert/strict");
const {runInNewContext} = require("node:vm");
const {readFileSync} = require("node:fs");
class Element extends EventTarget {
  children = [];
  classList = {toggle(){},add(){}};
  dataset = {};
  append(...nodes){ this.children.push(...nodes); }
  prepend(node){ this.children.unshift(node); }
  replaceChildren(...nodes){ this.children=nodes; }
  setAttribute(k,v){ this[k]=v; }
  getAttribute(k){ return this[k]; }
  set value(v){ this.val=String(v); }
  get value(){ return this.val; }
  all(){ return [this,...this.children.flatMap(n=>n.all())]; }
}
async function fixture(){
  const root=new Element(), window={}, document=new Element(), calls=[];
  document.createElement=tag=>Object.assign(new Element(),{tag});
  runInNewContext(readFileSync(__dirname+"/poker.js","utf8"),{
    document,window,matchMedia:()=>new Element(),performance,setInterval(){},clearInterval(){}
  });
  const view=window.CasinoGames.poker({root,request:async(action,body)=>{
    calls.push({action,...body});
    return {balance:5000,net:0,table:null};
  }});
  view.show({mode:"solo"});
  await new Promise(setImmediate);
  const click=text=>root.all().find(n=>n.textContent===text).dispatchEvent(new Event("click"));
  return {root,calls,click,fields:root.all().filter(n=>n.tag==="select")};
}
test("five opponents by default, free training",async()=>{
  const {calls,click}=await fixture();
  click("Начать тренировку");
  assert.deepEqual(calls.at(-1),{action:"solo_start",mode:"solo",table_id:null,turn:undefined,bots:5,level:1,tier:0,fast:false});
});
test("quick seats, paid limits and downgrade",async()=>{
  const {calls,click,fields:[count,level,tier,speed]}=await fixture();
  for(const n of [2,6,10]){
    click(n+" мест");
    assert.equal(+count.value+2,n);
  }
  assert.equal(tier.children[4].disabled,true);
  level.value=3;
  level.dispatchEvent(new Event("change"));
  assert.equal(tier.children[6].disabled,false);
  tier.value=6;
  level.value=0;
  level.dispatchEvent(new Event("change"));
  assert.equal(tier.value,"0");
  speed.value=1;
  click("Начать тренировку");
  assert.equal(calls.at(-1).bots,9);
  assert.equal(calls.at(-1).fast,true);
});
