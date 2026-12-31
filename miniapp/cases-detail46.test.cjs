const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'cases.js'),'utf8');const api=vm.runInNewContext(code+';({caseGroups46})');
const pets=[{rarity:'beyond',rarity_name:'Запредельный',chance:.1},{rarity:'secret',rarity_name:'Секретный',chance:.5},{rarity:'secret',rarity_name:'Секретный',chance:.5},...Array.from({length:4},()=>({rarity:'legendary',rarity_name:'Легендарный',chance:8.75})),...Array.from({length:4},()=>({rarity:'mythic',rarity_name:'Мифический',chance:15.975}))];
const read=pity=>JSON.parse(JSON.stringify(api.caseGroups46({pets,pity}))).map(g=>[g.rarity,g.base,g.next,g.pets.length]);
test('reference archive rows are ascending rarity with true base odds and independent guaranteed floor',()=>{
 assert.deepEqual(read({left:70,beyond:500}),[['legendary',35,35,4],['mythic',63.9,63.9,4],['secret',1,1,2],['beyond',.1,.1,1]]);
 assert.deepEqual(read({left:1,rarity:'Секретный',beyond:500}),[['legendary',35,0,4],['mythic',63.9,0,4],['secret',1,99.9,2],['beyond',.1,.1,1]]);
 assert.equal(read({left:1,rarity:'Секретный',beyond:1}).at(-1)[2],100);
});
test('standalone trade keeps hidden programmatic navigation and shares a single account header',()=>{
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'cases.css'),'utf8');
 for(const name of ['cases-trades-tab','caseProfileButton46','caseAlerts46','market44','data-case-sounds','data-case-history'])assert.ok(html.includes(name));
 assert.match(css,/#cases:has\(#cases-trades:not\(\[hidden\]\)\)>\.cases-header>\.cases-nav/);
 assert.match(css,/#cases-trades>header\.trade-heading\{display:none!important\}/);
 assert.match(code,/arc-alerts/);assert.match(code,/Мои открытия/);assert.match(code,/data.personal/);assert.match(code,/refreshHistory/);
});

test('trade participant presentation is identity-bound, validated and refreshed with member metadata',()=>{
 const trade=fs.readFileSync(path.join(__dirname,'cases-trades.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'cases-trades.css'),'utf8'),backend=fs.readFileSync(path.join(__dirname,'../rust/src/pet_trades.rs'),'utf8');
 assert.match(trade,/m.id\)===String\(id\)/);assert.match(trade,/person\.display_color/);assert.ok(trade.includes("/^#[0-9a-f]{6}$/i"));assert.match(trade,/tradePremiumGem46/);assert.match(trade,/JSON.stringify\(state.members\).*JSON.stringify\(next.members\)/);
 assert.match(trade,/offer.mine\?offer.recipient:offer.sender/);assert.match(css,/tradeNamePrism46/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(backend,/member_style/);assert.match(backend,/end>\?2/);
 assert.match(code,/library\?\.openPremium\?\./);assert.match(code,/caseTabTravel46/);
});
