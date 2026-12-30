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
     style:{setProperty(){}}, classList:{toggle(){}}, insertAdjacentHTML(){},
     querySelector(){return null},scrollIntoView(){},
     showModal(){this.open=true},close(){this.open=false}
   })
   return nodes.get(selector)
 }
 const events=[]
 const document={body:get('body'),querySelector:get,querySelectorAll:()=>[],
   addEventListener:(type,fn)=>{if(type==='click')events.push(fn)}}
 const rewards={who:'Игрок',avatar:()=>null,read:async ({style,rev})=>({
   now:Date.now(),closet:{style,rev:rev+1,until:{},owned:[0,1,10,20,30]},cash:1
 })}
 const ctx=vm.createContext({document,window:{frameElement:{rewards}},matchMedia:()=>({matches:true}),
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
   assert.equal(get('#modal').open,true)
   await click('apply44:1')
   assert.equal(get('#modal').open,false)
   assert.equal(run('state44.closet.rev'),n)
   assert.equal(run('active44()[0]'),1)
   assert.equal(run('busy44'),false)
 }
 await click('tab:5')
 assert.match(get('#page').innerHTML,/История операций/)
 await click('tab:3')
 assert.match(get('#page').innerHTML,/Магазин/)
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
 assert.match(run('marks46(state44)'),/memory46/)
 assert.equal(run('details46(state44)'),'')
})
test('new permanent rewards can be previewed in every slot',()=>{
 const {run}=setup()
 for(const id of [101,102,103,104,105,106,114,115,214,215,306,307,404]){
   run('importStyles46([['+id+',"Стиль","#ffe4a8"]]);preview44('+id+')')
   assert.doesNotMatch(run('modal.innerHTML'),/undefined|NaN/)
 }
})

test('secret wing uses a restrained gallery treatment',()=>{
 const css=fs.readFileSync(__dirname+'/v44.css','utf8');
 assert.match(css,/\.academy44\{[\s\S]*library46\.webp/);
 assert.match(css,/secretWingSweep46/);
 assert.doesNotMatch(css,/academy44[^}]*particles/i);
});
