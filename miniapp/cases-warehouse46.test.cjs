const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
test('warehouse has a single reference income header based on actual authenticated pending payout',()=>{
 const source=read('cases-inventory.js'),inventory=source.slice(0,source.indexOf('function petIdentity46'));
 assert.ok(!inventory.includes('shelf.append(album,sort)'));assert.ok(!inventory.includes('Порядок питомцев'));assert.ok(source.includes('function petAlbum35'));
 assert.match(inventory,/const canCollect=typeof pendingIncome==="bigint"&&pendingIncome>0n/);
 assert.match(inventory,/collectButton\.textContent="Собрать · "/);assert.match(inventory,/BigInt\(state\.pending_payout\)/);assert.match(inventory,/state\.cap_hours/);
 assert.match(inventory,/1 запредельный, 3 секретных, до 2 чёрных черепов/);assert.match(inventory,/collectButton\.disabled = .*\|\| !canCollect/);
 const rust=read('../rust/src/miniapp.rs');assert.match(rust,/"pending_payout":pending_payout\.to_string\(\),"cap_hours":cap_hours/);
});
const operationsFixture='../staging/local-preview/operations.js';
test('local test account uses real current Premium state for 40/60 slots and 24/48 hour cap',{skip:!fs.existsSync(path.join(__dirname,operationsFixture))&&'Local preview fixture not present in this checkout'},()=>{
 const operations=read(operationsFixture),source=operations.slice(operations.indexOf('const previewStorageBase46='),operations.indexOf('function inventorySummary46'));
 const make=(base,premium)=>{const context={previewInventory46:{capacity:base,pets:[]},localPremium:()=>premium};vm.runInNewContext(source+';syncPreviewStorage46()',context);return context.previewInventory46};
 assert.deepEqual(make(40,false),{capacity:40,pets:[],cap_hours:24,inventory_full:false});assert.deepEqual(make(40,true),{capacity:60,pets:[],cap_hours:48,inventory_full:false});assert.equal(make(77,true).capacity,77);
 assert.match(operations,/api\/cases'\)\{const premium=syncPreviewStorage46\(\)/);
});

test('pet details upgrade action has its own visible dialog styling and the actual feed price',()=>{
 const js=read('cases-inventory.js'),css=read('cases.css');
 assert.match(js,/className="case-open-button inventoryDetailUpgrade46"/);
 assert.match(js,/feedCost=Number\(entry.feed_cost\?\?numberOf\(entry.upgrade_price\)\)/);
 assert.match(js,/voucherSelect.onchange=.*feedCost-Number/);
 assert.match(css,/\.arc-modal \.inventoryDetailActions46 \.inventoryDetailUpgrade46\{[^}]*background:#a6e2c2;[^}]*color:#11261b/);
 assert.match(css,/\.arc-modal \.inventoryDetailActions46 button\{[^}]*min-height:44px/);
});
