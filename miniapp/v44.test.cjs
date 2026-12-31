const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const source = name => fs.readFileSync(path.join(__dirname,name),'utf8')
function setup(){
 const nodes = new Map()
 const get = selector => {
   if(!nodes.has(selector))nodes.set(selector,{
     dataset:{},style:{setProperty(){},removeProperty(){}},classList:{toggle(){},add(){},remove(){}},insertAdjacentHTML(){},listeners:{},
     addEventListener(type,fn){this.listeners[type]=fn},querySelector(){return null},closest(selector){return get(selector)},contains(){return false},focus(){},scrollIntoView(){},insertBefore(node){node.parentElement=this},append(node){node.parentElement=this},
     getAnimations(){return []},showModal(){this.open=true},close(){const wasOpen=this.open;this.open=false;if(wasOpen)this.listeners.close?.()}
   })
   return nodes.get(selector)
 }
 const events=[]
 const document={body:get('body'),querySelector:get,querySelectorAll:()=>[],
   addEventListener:(type,fn)=>{if(type==='click')events.push(fn)}}
 const rewards={who:'Игрок',avatar:()=>null,read:async ({style,rev})=>({
   now:Date.now(),closet:{style,rev:rev+1,until:{},owned:[0,1,10,20,30]},cash:1
 })}
 const ctx=vm.createContext({document,window:{frameElement:{rewards},addEventListener(){}},matchMedia:()=>({matches:true}),
   setTimeout(){},clearTimeout(){},console})
 const run=code=>vm.runInContext(code,ctx)
 run(source('v40.html').split('<script>')[1].split('</script>')[0])
 run(source('v44.js'))
 run('s={role:null,titles:[],level:[1,0,10],claimed:[],unlocked:[],history:[],pins:[]}; names=[];tab=3;state44={closet:{style:[0,10,20,30],rev:0,until:{},owned:[0,1,10,20,30]},offset:0}')
 async function click(a){
   for(const fn of events)await fn({target:{closest:()=>({dataset:{a}})}})
 }
 return {get,run,click}
}
test('repeat wear, close preview, navigate without reload',async()=>{
 const {get,run,click}=setup()
 for(let n=1;n<=2;n++){
   await click('look44:1')
   assert.notEqual(get('#modal').open,true)
   assert.match(get('#shopPreview46').innerHTML,/data-frame46="1"/)
   assert.equal(run('state44.closet.rev'),n-1)
   await click('apply44:1')
   assert.equal(get('#modal').open,false)
   assert.equal(run('state44.closet.rev'),n)
   assert.equal(run('active44()[0]'),1)
   assert.equal(run('busy44'),false)
 }
 await click('tab:5')
 assert.match(get('#page').innerHTML,/История операций/)
 await click('tab:3')
 assert.equal(get('.profileTitle46').textContent,'Магазин')
 assert.match(get('#page').innerHTML,/shopPage46/)
})
test('subscription expiration preserves souvenir and hides paid features',()=>{
 const {run}=setup()
 run('state44.closet.until[50]=Date.now()+60000;state44.months=3;state44.profile={bio:"<b>test</b>"}')
 assert.equal(run('pinLimit46()'),6)
 assert.match(run('details46(state44)'),/&lt;b&gt;/)
 assert.match(run('marks46(state44)'),/active46/)
 run('state44.closet.until[50]=1;state44.profile=null')
 assert.equal(run('pinLimit46()'),3)
 assert.doesNotMatch(run('marks46(state44)'),/active46/)
 assert.doesNotMatch(run('marks46(state44)'),/memory46/)
 assert.match(run('premiumSouvenir46(state44)'),/premiumSouvenir46/)
 assert.equal(run('details46(state44)'),'')
})
test('new permanent rewards can be previewed in every slot',()=>{
 const {run}=setup()
 for(const id of [101,102,103,104,105,106,114,115,214,215,306,307,404]){
   run('importStyles46([['+id+',"Стиль","#ffe4a8"]]);preview44('+id+')')
   assert.doesNotMatch(run('shopPreview46()'),/undefined|NaN/)
 }
})

test('secret wing uses a restrained gallery treatment',()=>{
 const css=fs.readFileSync(__dirname+'/v44.css','utf8');
 assert.match(css,/\.academy44\{[\s\S]*library46\.webp/);
 assert.match(css,/secretWingSweep46/);
 assert.doesNotMatch(css,/academy44[^}]*particles/i);
});

test('Premium opens as a modal without switching the shop category and uses live subscription state',async()=>{
 const {get,run,click}=setup();run('state44.cash=100000;state44.months=0;category44=1');
 await click('category44:4');assert.equal(run('category44'),1);assert.equal(get('#modal').open,true);
 assert.match(get('#modal').innerHTML,/modalSurface proAd/);assert.match(get('#modal').innerHTML,/Подключить Premium/);assert.match(get('#modal').innerHTML,/data-a="premiumFold46:compare"/);assert.match(get('#modal').innerHTML,/data-a="premiumFold46:rewards"/);
 await click('premiumCheckout46');assert.match(get('#modal').innerHTML,/Стоимость/);assert.match(get('#modal').innerHTML,/data-a="buy44:50"/);assert.match(get('#modal').innerHTML,/Без автопродления/);
 await click('close');assert.equal(run('premiumFlowOpen46'),false);
 run('state44.closet.until[50]=Date.now()+60000;state44.months=3');await click('premium46');assert.match(get('#modal').innerHTML,/Активен до/);assert.match(get('#modal').innerHTML,/Продлить Premium/);assert.match(get('#modal').innerHTML,/3 мес\./);
})

test('shop shows public catalogue before ownership and uses actual spark offers',()=>{
 const {run}=setup();
 run('state44.sparks=500;state44.cosmetics={items:[],catalog:knownRewardStyles46,shop:[{id:501,name:"Lunar",price:75,owned:false},{id:405,name:"Archivist",price:750,owned:false}]};category44=0')
 assert.match(run('shop44()'),/data-a="look44:119"/);
 assert.match(run('shop44()'),/data-a="look44:108"/);
 assert.equal(run('available44(108)'),false);
 run('mine44=1');assert.doesNotMatch(run('shop44()'),/data-a="look44:108"/);
 run('mine44=0;category44=5');assert.match(run('shop44()'),/data-a="look44:501"/);
 assert.match(run('shop44()'),/data-a="look44:405"/);
 run('category44=6');assert.match(run('shop44()'),/data-a="look44:500"/);
 assert.match(run('shop44()'),/data-a="look44:501"/);
 assert.equal(run('product(119).price'),5800);
 assert.equal(run('product(219).price'),13500);
});

test("banner default is not a product and worn banner can be removed through existing control",async()=>{
 const {run,click,get}=setup()
 run('state44.cosmetics={items:[],shop:[],catalog:knownRewardStyles46};category44=1;state44.closet.owned.push(214);state44.closet.style[1]=214')
 assert.doesNotMatch(run('shop44()'),/data-a="look44:10"/)
 assert.doesNotMatch(run('shop44()'),/data-a="previewClear46" disabled/)
 await click("previewClear46")
 assert.equal(run('active44()[1]'),10)
 assert.equal(run('state44.closet.rev'),1)
})

test("four reference kits preview without granting or applying any item",async()=>{
 const {get,run,click}=setup()
 run('state44.cosmetics={items:[],shop:[],catalog:knownRewardStyles46};category44=1')
 const before=run('JSON.stringify(state44.closet)')
 await click('bundle46')
 for(let i=0;i<4;i++){
  assert.match(get('#modal').innerHTML,new RegExp('bundleTry46:'+i))
  await click('bundleTry46:'+i)
  assert.match(get('#modal').innerHTML,/shopHero46/)
  assert.doesNotMatch(get('#modal').innerHTML,/data-a="apply44|data-a="buy44/)
  await click('bundle46')
 }
 assert.equal(run('JSON.stringify(state44.closet)'),before)
})
test("missing presets never crash and full slot does not submit save",async()=>{
 const {run,get,click}=setup()
 await click('styles44')
 assert.equal(get('#modal').open,true)
 assert.match(get('#modal').innerHTML,/stylesReload46/)
 run('state44.closet.presets=[[0,10,20,30]]')
 await click('styles44')
 assert.match(get('#modal').innerHTML,/data-a="save44" disabled/)
 assert.match(get('#modal').innerHTML,/load44:0/)
 await click('save44')
 assert.equal(run('state44.closet.rev'),0)
})

test('inline fit preserves canonical wear and only offers authorized explicit action',()=>{
 const {run,get}=setup();
 run('state44.cosmetics={items:[],catalog:knownRewardStyles46,shop:[{id:501,name:"Lunar",price:75,owned:false}]};importStyles46(knownRewardStyles46);state44.closet.owned.push(119,219,21,31);state44.closet.style=[119,219,21,31];state44.closet.portrait=500;state44.closet.owned.push(500);s.titles[0]="Title"')
 for(const [id,attr,val] of [[120,'frame',120],[220,'class','sc220'],[22,'effect',22],[32,'title',32],[501,'portrait',501]]){
   run('fitCosmetic46('+id+')')
   assert.equal(run('JSON.stringify(active44())'),'[119,219,21,31]')
   assert.equal(run('state44.closet.portrait'),500)
   assert.notEqual(get('#modal').open,true)
   assert.match(run('shopPreview46()'),new RegExp(attr==='class'?val:'data-'+attr+'46="'+val+'"'))
 }
 assert.match(run('shopFitAction46()'),/spark46:501/)
 run('fitRole46(0)')
 assert.match(run('shopPreview46()'),/data-role46="0"/)
 assert.match(run('shopFitAction46()'),/badge:0/)
 run('resetShopFit46()')
 assert.match(run('shopPreview46()'),/data-frame46="119".*data-effect46="21".*data-title46="31".*data-portrait46="500"/)
})

test('Spark category previews the exact pack, offers Spark payment and never writes draft to ownership',()=>{
 const {run,get}=setup();
 run('state44.cosmetics={catalog:knownRewardStyles46,shop:[{id:21,name:"Effect",price:120,owned:false},{id:27,name:"Bestiary",price:240,owned:false},{id:405,name:"Archivist",price:750,owned:false}]};category44=5;importStyles46(knownRewardStyles46)')
 run('fitCosmetic46(21)')
 assert.match(run('shopFitAction46()'),/spark46:21/)
 assert.doesNotMatch(run('shopFitAction46()'),/shopBuy46/)
 run('fitCosmetic46(27)')
 assert.match(run('shopPreview46()'),/sc213".*data-frame46="112".*data-effect46="21"/)
 assert.match(run('shopPreview46()'),/Bestiary/)
 assert.match(run('shopFitAction46()'),/spark46:27/)
 assert.equal(run('JSON.stringify(active44())'),'[0,10,20,30]')
 assert.notEqual(get('#modal').open,true)
 run('state44.cosmetics.shop[1].owned=true;state44.closet.owned.push(112,113,213,21)')
 assert.match(run('shopFitAction46()'),/sparkKitApply46:27/)
 assert.equal(run('JSON.stringify(sparkKitStyle46(27))'),'[112,213,21,30]')
 run('fitCosmetic46(405)')
 assert.match(run('shopPreview46()'),/sc218".*data-frame46="118".*data-effect46="309".*data-title46="405"/)
 assert.match(run('shopFitAction46()'),/spark46:405/)
 assert.equal(run('JSON.stringify(active44())'),'[0,10,20,30]')
})


test('public showroom omits empty or malformed old cosmetic data, labels one real pet, and preserves the multi-pet demo strip',()=>{
 const {run}=setup();
 const base='{name:"Visitor",level:30,look:[0,10,20,30],portrait:0,profile:null,role:null,canTrade:true,pins:[],awards:[],games:[]}';
 const render=pets=>run('publicProfile46({...'+base+',publicPets:'+JSON.stringify(pets)+'},"5678")');
 const empty=render([]);assert.doesNotMatch(empty,/class="publicPets46/);
 const invalid=render([{key:"120",name:"Old cosmetic"},null,{key:"../banner",name:"Wrong path"}]);assert.doesNotMatch(invalid,/class="publicPets46|src="pets\//);
 const single=render([{key:"foidka_romana",name:"Foidka"}]);assert.match(single,/class="publicPets46 publicPetSingle46"/);
 assert.match(single,/src="pets\/foidka_romana.webp"/);assert.match(single,/class="publicPetLabel46">[^<]*Foidka/);
 const multi=render([{key:"valera",name:"Cat"},{key:"lyudmila",name:"Unicorn"},{key:"foidka_romana",name:"Foidka"}]);
 assert.match(multi,/class="publicPets46"/);assert.doesNotMatch(multi,/publicPetSingle46|publicPetLabel46/);
 assert.equal((multi.match(/class="publicPet46"/g)||[]).length,3);
 for(const key of ['valera','lyudmila','foidka_romana'])assert.match(multi,new RegExp('pets/'+key+'\.webp'));
 const mixed=render([{key:"120",name:"legacy"},{key:"valera",name:"Cat"}]);assert.match(mixed,/publicPetSingle46/);assert.doesNotMatch(mixed,/pets\/120.webp|legacy/);
});
