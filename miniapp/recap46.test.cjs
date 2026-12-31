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
  // Two release sections belong to the same configured release; older entries are not rewritten.
  const published=readFileSync(join(__dirname,"..","patchnotes.txt"),"utf8");
  const date46=published.match(/^## v46 \| ([^|]+) \|/m)[1].trim();
  assert.deepEqual(releases.slice(0,2).map(([,d])=>d),[date46,date46]);
  for(const [v,d,title,items] of releases.slice(2)) {
    const group=published.split(/^## /m).find(x=>x.startsWith(v+" | "));
    assert.ok(group,v);
    const [head,...lines]=group.trim().split(/\r?\n/);
    assert.equal(head,`${v} | ${d} | ${title}`);
    assert.deepEqual(lines.filter(line=>line.startsWith("- ")).map(line=>line.slice(2)),items);
  }

  assert.equal(new Set(releases.map(([v])=>v)).size,releases.length);
  const env={yearlyLog46:releases,esc:String,ic:()=>""};
  runInNewContext(source.slice(source.indexOf("function yearArchive46"),source.indexOf("const yearChapters46")),env);
  const markup=env.yearArchive46();
  assert.ok(markup.indexOf('id="yearSearch46"') < markup.indexOf('class="yrLog46"'));
  assert.equal((markup.match(/<details /g)||[]).length,releases.length);
  assert.doesNotMatch(source,/демо|превью|yearDisc46|yearTracks46|пластинк|проигрывател/iu);
});

test("home and Discord share the seven scenes and production content",()=>{
  assert.match(source,/querySelector\('\.patchWindow'\)\.onclick=showPatch/)
  assert.match(source,/window\.openPatchOnly46=function\(\)\{[^}]*showPatch\(\)/)
  const patch=source.slice(source.indexOf("function showPatch"),source.indexOf("function initPatch46"))
  assert.equal((patch.match(/<section /g)||[]).length,7)
  assert.match(patch,/Для сделок доступна пара BTC\/USD/)
  assert.doesNotMatch(patch,/Сравнивай акции|href=|прототип|превью/i)
  assert.equal((patch.match(/<video\b/g)||[]).length,1);
  assert.match(patch,/<video id="snowClip46" src="static\/snow-motion46\.mp4" controls muted loop playsinline preload="metadata"/);
  const video=readFileSync(join(__dirname,"snow-motion46.mp4"));
  assert.equal(video.length,720190);
  assert.equal(require("node:crypto").createHash("sha256").update(video).digest("hex"),"41ec1eedb35714243c7421acd039894a1286e9212ee978d9dd67c925effdd692");
  assert.match(source,/entry.intersectionRatio>=\.65/);
  assert.match(source,/observer\?\.disconnect\(\);clip\?\.pause\(\)/);
  const css=readFileSync(join(__dirname,"recap46.css"),"utf8")
  for(const [,file] of css.slice(css.indexOf("#release46")).matchAll(/url\('([^']+)'\)/g))
    assert.ok(require("node:fs").existsSync(join(__dirname,file)),file)
})

test("patch search filters individual items, clears, folds and releases listeners",()=>{
  const input={value:""},fold={},none={},progress={style:{}}
  const index={children:[],append(btn){this.children.push(btn)}}
  const scene={getBoundingClientRect:()=>({top:0,height:100}),style:{setProperty(k,v){this[k]=v}}}
  const rows=[]
  const nodes={"input":input,"#pubFold46":fold,"#nothing46":none,".pubIndex46":index,".pubProgress":progress,".pubIntro":scene}
  const el={clientHeight:100,scrollHeight:300,scrollTop:100,
    querySelector:q=>nodes[q],querySelectorAll:q=>q==="details"?rows:[],
    addEventListener(k,f){this[k]=f},removeEventListener(k){delete this[k]}}
  const root={open:true,replaceChildren(){},addEventListener(){},querySelector:()=>el,
    set innerHTML(html){
      for(const [,head,body] of html.matchAll(/<details open><summary>(.*?)<\/summary><ul>(.*?)<\/ul>/g)){
        const items=Array.from(body.matchAll(/<li>(.*?)<\/li>/g),m=>({textContent:m[1]}))
        rows.push({open:true,items,querySelector:()=>({textContent:head.replace(/<[^>]+>/g,"")}),
          querySelectorAll:()=>items,addEventListener(){}})
      }
    }}
  const env={window:{addEventListener:el.addEventListener,removeEventListener:el.removeEventListener},
    document:{createElement:tag=>tag==="dialog"?root:{}},matchMedia:()=>({matches:true}),
    requestAnimationFrame:()=>1,cancelAnimationFrame(){}}
  runInNewContext(source.replace("window.openPatchOnly46=function(){","window.testPatch=showPatch;window.reset=reset;window.openPatchOnly46=function(){"),env)
  env.window.testPatch()
  assert.equal(index.children.length,18)
  assert.equal(progress.style.transform,"scaleX(0.5)")
  assert.equal(scene.style["--show"],1)
  for(const [text,expected] of [["КИТАЙ-город   Скоро",1],["КИТАЙ-город   10:00",0],["__empty__",0],["",18]]){
    input.value=text
    input.oninput()
    assert.equal(rows.filter(s=>!s.hidden).length,expected)
    assert.equal(none.hidden,expected>0)
    if(expected===1)assert.equal(rows.flatMap(r=>r.items).filter(i=>!i.hidden).length,1)
  }
  fold.onclick()
  assert.ok(rows.every(r=>!r.open))
  fold.onclick()
  assert.ok(rows.every(r=>r.open))
  env.window.reset()
  assert.equal(env.window.resize,undefined)
  assert.equal(el.scroll,undefined)
})

test("archive chest uses real static illustration and keeps sealed pets",()=>{
  const chest=source.match(/<div class="pubChest">([\s\S]*?)<\/div><div class="pubPets">/);
  assert.ok(chest);
  assert.match(chest[1],/<img src="\/static\/archive\.svg"[^>]*>/);
  assert.ok(require("node:fs").existsSync(join(__dirname,"archive.svg")));
  const pets=source.slice(chest.index+chest[0].length,source.indexOf('<div class="pubAmount">',chest.index));
  assert.equal((pets.match(/role="img"/g)||[]).length,4);
  assert.doesNotMatch(pets,/<img|onyx|huang|stellochka/i);
});


test("current patch notes use one release date and describe the automatic gift and independent UI controls",()=>{
  const archive=JSON.parse(source.match(/const yearlyLog46=(.*)/)[1]);
  assert.deepEqual(archive.slice(0,2).map(r=>r[1]),["31.12.2026","31.12.2026"]);
  const notes=JSON.parse(source.slice(source.indexOf("const notes=")+12, source.indexOf("\nfunction newsFrame46")).trim());
  const chapter=title=>notes.find(row=>row[0]===title).slice(1).join(" ");
  const short=readFileSync(join(__dirname,"..","patchnotes.txt"),"utf8").split(/^## v44 /m)[0];
  assert.match(short,/## v46 \| 31\.12\.2026 \|/);
  const gift=chapter("Главная и события");
  for(const text of [gift,archive[0][3].join(" "),short]){
    assert.match(text,/1 января 2027(?: года)? в 00:00/);
    assert.match(text,/150 Искр и 100 000 монет/);
    assert.match(text,/зарегистрированным игрокам автоматически начислят/);
    assert.match(text,/одноразовый|один раз/);
    assert.match(text,/не нужно/);
  }
  assert.match(chapter("Биржа и TradingView"),/на обычном графике: включать TradingView для этого не нужно/);
  assert.match(chapter("Биржа и TradingView"),/Заметка открывается отдельным окном после выбора точки/);
  assert.match(chapter("Профиль, оформление и достижения"),/оформление за Искры: первый клик только показывает образ/);
  assert.match(chapter("Premium и Malfoid AI"),/Uncensored — 20/);
  assert.match(chapter("Premium и Malfoid AI"),/В Discord доступно до 20 запросов в сутки/);
  assert.match(chapter("Задания и Искры"),/\/work и \/daily/);
  assert.match(chapter("Главная и события"),/Слоты и Рулетка показываются после готовности сцены/);
  assert.match(chapter("Банк, цели и кредит"),/100 последних операций или 500 с Premium/);
  const taxes=chapter("Экономика, налоги и ставка Центрального банка");
  for(const pattern of [/НДС — 5%/,/Premium освобождён от НДС/,/пошлина продавца 3%/,/Налог на состояние \(0–20%\)/,/Подоходный налог \(0–25%\)/,/от 500 млн — 20%/,/от 25 млн — 25%/,/45%/,/выплаты минус ставки/,/30 минут бездействия/,/убытке налог равен нулю/,/95 000 монет/,/50% выводятся из экономики/]) assert.match(taxes,pattern);
  const mines=chapter("Минное поле");
  assert.match(mines,/99% до 97%/);
  assert.match(mines,/1% до 3%/);
  assert.match(mines,/×24,75 → ×24,25/);
  assert.match(mines,/10 000 000 монет, включая ставку/);
  assert.match(mines,/825 082.*412 371/);
  assert.match(mines,/автоматически фиксирует текущую выплату/);
  assert.match(mines,/вероятность открытия безопасной клетки не изменилась/);
});
