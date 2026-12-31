const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const localPreview='../staging/local-preview/';
const fixtureMissing=file=>!fs.existsSync(path.join(__dirname,localPreview,file))&&'Local preview fixture not present in this checkout';
test('fast upgrade uses authenticated Premium inventory metadata and rechecks the receipt before any mutation',()=>{
 const client=read('cases-upgrade.js'),rust=read('../rust/src/miniapp.rs');
 assert.match(client,/premium=state.premium===true/);assert.match(client,/normalMode.checked=true;syncSpeed46/);assert.match(client,/library\?\.openPremium\?\./);assert.match(client,/fastMode.checked&&premium/);assert.match(client,/target: target.pet.key, fast/);
 const api=rust.slice(rust.indexOf('async fn cases_pet_upgrade('),rust.indexOf('fn pet_stake_selection('));assert.match(api,/None=>false/);assert.match(api,/v46::premium/);assert.match(api,/StatusCode::FORBIDDEN/);assert.ok(api.indexOf('StatusCode::FORBIDDEN')<api.indexOf('pets::upgrade_pet'));
 assert.match(rust,/"active_limit": pets::ACTIVE_PET_LIMIT, "premium":premium/);
});
test('local preview fast upgrade rejects unauthorized Premium before mutating pets',{skip:fixtureMissing('preview-state.js')},()=>{
 const fixture=read(localPreview+'preview-state.js');
 const handler=fixture.slice(fixture.indexOf('if(path==="api/cases/inventory/transform")'));assert.ok(handler.indexOf('status:403')<handler.indexOf('state.pets=state.pets.filter'));
});
test('local preview upgrade inventory synchronizes Premium metadata',{skip:fixtureMissing('operations.js')},()=>{
 const operations=read(localPreview+'operations.js');assert.match(operations,/s.premium=syncPreviewStorage46/);
});
test('album top rarity and actual speed pill retain reduced-motion support',()=>{
 const css=read('cases.css');assert.match(css,/albumRareIridescence46/);assert.match(css,/albumRarity46\{grid-row:1;position:static/);assert.match(css,/inventory|album/);assert.match(css,/--upgrade-speed-index/);assert.match(css,/transition:transform \.225s/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/\.album35\{gap:16px!important/);assert.match(css,/\.album35\{gap:12px!important/);
});

test('upgrader card sizes to long names and formats the authenticated sale price without altering chance',()=>{
 const js=read('cases-upgrade.js'),css=read('cases.css');
 assert.match(js,/price.textContent = number.format\(BigInt\(entry.sale_price\)\) \+ " монет"/);
 assert.match(js,/value.append\(level, " ", price\)/);
 assert.match(js,/from \* UPGRADE_CHANCE_SCALE\) \/ to/);
 assert.match(css,/#cases-upgrade-panel \.upgrade-options\{[^}]*grid-auto-rows:max-content/);
 assert.match(css,/#cases-upgrade-panel \.upgrade-options button\{[^}]*height:auto;min-height:118px;max-height:none/);
 assert.match(css,/#cases-upgrade-panel \.upgrade-pet-content :is\([^}]*overflow-wrap:anywhere/);
});
