import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readCatalogue} from './catalog.mjs';

const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const caseData=readCatalogue(file('../../config/settings.ini'),file('../../rust/src/pets.rs'));
function createLocalPreview(){
  const mocks=file('../dealer/demo.mjs').replaceAll('export function','function')+'\n'+file('services.js')+'\n'+file('fixtures.js');
  const math=Object.create(Math);
  const api=Function('caseData','petImages','Math',mocks)(caseData,{'stellochka.webp':'data:image/webp;base64,private'},math);
  return {api,math};
}

test('preview retains the five configured cases and rarity pools',async()=>{
  const {api}=createLocalPreview();
  const {cases}=await api('api/cases');
  assert.deepEqual(cases.map(p=>p.id),['cheap','medium','expensive','secret','archive']);
  for(const item of cases){
    const expected={cheap:'1500',medium:'5000',expensive:'15000',secret:'50000',archive:'250000'};
    assert.equal(item.cost,expected[item.id]);
    assert.equal(item.pets.some(p=>p.rarity==='secret'),['expensive','secret','archive'].includes(item.id));
    assert.equal(Number(item.price.replace(/\s/g,'')),Number(item.cost));
  }
  assert.equal(new Set(cases.flatMap(c=>c.pets.map(p=>p.key))).size,23);
});

test('case prices exactly mirror Rust legacy defaults, custom configured values and clamp',()=>{
  const rust=file('../../rust/src/pets.rs');
  const defaults=['1500','5000','15000','50000','250000'];
  const costs=config=>readCatalogue('[pets]\nmax_pets=40\n'+config,rust).cases.map(item=>item.cost);
  assert.deepEqual(costs(''),defaults);
  assert.deepEqual(costs('cheap_case_price=1000\nmedium_case_price=3000\nexpensive_case_price=9000\nsecret_case_price=30000\narchive_case_price=0'),defaults);
  assert.deepEqual(costs('cheap_case_price=1777\nmedium_case_price=5200\nexpensive_case_price=23000\nsecret_case_price=35000\narchive_case_price=260000'),['1777','5200','23000','35000','260000']);
  assert.deepEqual(costs('cheap_case_price=-5\nmedium_case_price=0\nexpensive_case_price=invalid\nsecret_case_price=35000\n  SeCrEt_CaSe_PrIcE = 36000'),['1','1','15000','36000','250000']);
});

test('one charge per opening, result values and warehouse match',async()=>{
  const {api}=createLocalPreview();
  const initial=await api('api/library');
  const inventory=()=>api('api/cases/inventory');
  const count=(await inventory()).pets.length;
  const {cases}=await api('api/cases');
  let spent=0;
  for(const item of cases.filter(c=>['cheap','medium','expensive'].includes(c.id))){
    const order={case:item.id,request_id:item.id,expected_price:item.cost};
    const open=()=>api('api/cases/open',order);
    const result=await open();
    assert.deepEqual(await open(),result);
    const stored=(await inventory()).pets[0];
    assert.equal(stored.level,'1');
    assert.equal(stored.pet.key,result.pet.key);
    assert.equal(stored.income_rate,result.income);
    assert.equal(stored.sale_price,result.sale_price.replace(/\s/g,''));
    spent+=Number(item.cost);
    assert.equal((await api('api/library')).balance,initial.balance-spent);
  }
  assert.equal((await inventory()).pets.length,count+3);
  const secret=cases.find(c=>c.id==='secret');
  await assert.rejects(api('api/cases/open',{case:secret.id,expected_price:secret.cost,request_id:'secret'}),/Недостаточно монет/);
  const archive=cases.find(c=>c.id==='archive');
  await assert.rejects(api('api/cases/open',{case:archive.id,expected_price:archive.cost,request_id:'archive'}),/Недостаточно монет/);
  assert.equal((await inventory()).pets.length,count+3);
  await assert.rejects(api('api/cases/open',{case:'cheap',expected_price:'0',request_id:'x'}),{status:409});
  assert.equal((await api('api/library')).balance,initial.balance-spent);
});

test('a secret drop unlocks the illustration only after the win',async()=>{
  const {api,math}=createLocalPreview();
  const catalog=await api('api/cases');
  assert.equal(catalog.secret_unlocked,false);
  assert.equal(catalog.secret_sprite,null);
  math.random=()=>0;
  const result=await api('api/cases/open',{case:'secret',expected_price:catalog.cases[3].cost,request_id:'drop'});
  assert.equal(result.pet.key,'stellochka');
  assert.equal(result.sprite,'private');
  assert.equal((await api('api/cases')).secret_unlocked,true);
});

test('online table preview never uses a solo hand or allows a real stake',async()=>{
  const {api}=createLocalPreview();
  for(const k of ['poker','blackjack']){
    const mode={mode:'online'};
    assert.equal((await api('api/games/'+k+'/state',mode)).table,null);
    await assert.rejects(api('api/games/'+k+'/join',mode),/Discord/);
  }
});
