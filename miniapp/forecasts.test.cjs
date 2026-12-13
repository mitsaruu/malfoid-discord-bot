const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const test = require("node:test");
const source = readFileSync(join(__dirname,"forecasts.js"),"utf8");

const question = {
  id:"market-1", question:"Будет ли <тест>?", price:400000, volume:100,
  labels:["Да","Нет"], category:"Культура", end:1900000000, slug:"sample"
};
const frame = () => new Promise(resolve => setImmediate(resolve));

async function setup(onTrade) {
  const timers = new Map(), nodes = new Map(), window = {};
  const root = {
    dataset:{},clientWidth:1024,
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector,{children:[],dataset:{},value:"",setAttribute(){}});
      return nodes.get(selector);
    },
    querySelectorAll:()=>[],
    addEventListener(type,fn){this[type]=fn;},
    removeAttribute(){}
  };
  vm.runInNewContext(source,{
    window,document:{hidden:false},crypto:require("node:crypto").webcrypto,
    setInterval(fn,ms){timers.set(ms,fn);return ms;},clearInterval(ms){timers.delete(ms);}
  });
  const calls = [];
  const request = async (action,body) => {
    if(action==="catalog")return [question];
    if(action==="state")return {positions:[],notices:[],balance:2000};
    if(action==="chart")return [[1800000000,350000],[1800000500,400000]];
    if(action==="quote")return {ask:[400000,620000],bid:[380000,600000],time:1800000000,open:true};
    calls.push({action,body});
    return onTrade(calls.length);
  };
  const view = window.CasinoGames.forecasts({root,request});
  view.show();
  await frame();
  const element = key=>nodes.get("#pm-"+key);
  const click = dataset=>root.click({target:{closest:()=>({dataset,closest:()=>({dataset:{market:question.id}})})}});
  await click({index:"0"});
  await frame();
  const amount = element("amount");
  amount.value="1000";
  amount.oninput();
  return {view,element,click,timers,calls,submit:()=>element("form").onsubmit({preventDefault(){}})};
}

test("prediction ticket uses executable ask, escapes market text and cancels polling on hide",async()=>{
  const {element,click,view,timers}=await setup();
  assert.match(element("list").innerHTML,/&lt;тест&gt;/);
  assert.match(element("estimate").textContent,/2\s500 долей/);
  assert.match(element("chart").innerHTML,/polyline/);
  await click({mode:"sell"});
  assert.equal(element("submit").disabled,true);
  view.hide();
  assert.equal(timers.size,0);
});

test("prediction orders suppress double submits and retry network failures with the same id",async()=>{
  const {submit,calls,view}=await setup(n=>{
    if(n===1)throw Error("transport");
    return {repeat:true};
  });
  await Promise.all([submit(),submit()]);
  await frame();
  assert.equal(calls.length,1);
  assert.equal(calls[0].action,"buy");
  assert.equal(calls[0].body.price,400000);
  await submit();
  assert.equal(calls[0].body.request,calls[1].body.request);
  view.hide();
});
