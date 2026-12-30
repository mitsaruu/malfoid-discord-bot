"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {runInNewContext} = require("node:vm");
const source = readFileSync(join(__dirname,"recap46.js"),"utf8");

test("two news selectors keep rotating after clicks, focus, hover and a swipe", () => {
  const timers = new Map();
  let tick=0;
  const env = {
    setTimeout(fn,ms){timers.set(++tick,{fn,ms});return tick},
    clearTimeout(id){timers.delete(id)},
    matchMedia:()=>({matches:true})
  };
  runInNewContext(source.slice(source.indexOf("function newsFrame46"),source.indexOf("function yearWheel46")),env);
  const html=env.newsFrame46("patch","recap");
  assert.equal((html.match(/<button/g)||[]).length,2);
  assert.doesNotMatch(html,/Остановить|Продолжить|Ⅱ|▶/);
  const cards=[{},{}],dots=cards.map(()=>({setAttribute(k,v){this[k]=v}}));
  const el={querySelector:q=>cards[Number(q===".yearPoster46")],querySelectorAll:()=>dots,classList:{toggle(){}}};
  const stop=env.rotateNews46(el);
  function expect(active) {
    assert.equal(cards[active].inert,false);
    assert.equal(cards[1-active].inert,true);
    assert.equal(dots[active]["aria-pressed"],"true");
    assert.equal(timers.size,1);
    assert.equal(timers.get(tick).ms,7200);
  }
  expect(0);
  el.onmouseenter?.();el.onfocusin?.();
  for(let i=1;i<=12;++i){timers.get(tick).fn();expect(i%2)}
  dots[1].onclick();expect(1);timers.get(tick).fn();expect(0);
  el.ontouchstart({touches:[{clientX:240,clientY:100}]});
  el.ontouchend({changedTouches:[{clientX:10,clientY:98}],preventDefault(){}});
  expect(1);timers.get(tick).fn();expect(0);
  stop();assert.equal(timers.size,0);
});

test("year archive lists v46 and v45 once and scrolls independently of search",()=>{
  const releases=JSON.parse(source.match(/const yearlyLog46=(.*)/)[1]);
  assert.deepEqual(releases.slice(0,2).map(([v])=>v),["v46","v45"]);
  assert.equal(new Set(releases.map(([v])=>v)).size,releases.length);
  const env={yearlyLog46:releases,esc:String,ic:()=>""};
  runInNewContext(source.slice(source.indexOf("function yearArchive46"),source.indexOf("const yearChapters46")),env);
  const markup=env.yearArchive46();
  assert.ok(markup.indexOf('id="yearSearch46"') < markup.indexOf('class="yrLog46"'));
  assert.equal((markup.match(/<details /g)||[]).length,releases.length);
  assert.doesNotMatch(source,/демо|превью|yearDisc46|yearTracks46|пластинк|проигрывател/iu);
});

test("patch search covers the full list and clears after no matches",()=>{
  const input={value:""}, status={}, chapters=[];
  const root={open:true,replaceChildren(){},addEventListener(){},
    querySelectorAll(){return chapters},
    querySelector(name){return name===".findPatch46 input"?input:name===".findPatch46 span"?status:{}},
    set innerHTML(html){chapters.push(...Array.from(html.matchAll(/<section>/g),()=>({hidden:false})))}
  };
  const env={window:{},document:{createElement:()=>root}};
  runInNewContext(source.replace("window.openPatchOnly46=function(){","window.testPatch=showPatch;window.openPatchOnly46=function(){"),env);
  env.window.testPatch();
  assert.equal(chapters.length,18);
  for(const [text,expected] of [["КИТАЙ-город   21:00",1],["__empty__",0],["",18]]){
    input.value=text;
    input.oninput();
    assert.equal(chapters.filter(s=>!s.hidden).length,expected);
  }
});
