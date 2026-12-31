const {test}=require('node:test');const assert=require('node:assert/strict');
const relic=require('./relic46.js');
test('all three sealed species use only their silhouette and never request unrevealed art',()=>{
 for(const [key,file] of [['stellochka','secret-pet-silhouette.webp'],['onyx','shadow21.png'],['huang','shadow22.png']]){
  const html=relic.markup(key,{hidden:true,source:'data:image/webp;base64,AAAA',size:45});
  assert.ok(html.includes(file));assert.ok(!html.includes('pets/'));assert.ok(!html.includes('AAAA'));assert.ok(!html.includes('liveArt'));assert.ok(!html.includes('relicAura'));
 }
});
test('unlocked relic art preserves the original clipped layers, unique SVG references, and a private Stellochka texture',()=>{
 const onyx=relic.markup('onyx',{size:45}),again=relic.markup('onyx'),huang=relic.markup('huang');
 assert.match(onyx,/umbra.*miniRelic/);assert.match(onyx,/skullFloat/);assert.match(onyx,/eyeGlow/);assert.match(onyx,/umbraStones/);assert.match(onyx,/clipPath/);assert.match(onyx,/onyx.webp/);
 assert.notEqual(onyx.match(/id="(rpet\d+)src"/)[1],again.match(/id="(rpet\d+)src"/)[1]);
 for(const token of ['coreBreath','coreHead','gpuLift','deckLift','rotor46','ledRun','huang.webp'])assert.ok(huang.includes(token),token);
 assert.match(relic.markup('stellochka'),/secret-pet-silhouette/);
 const star=relic.markup('stellochka',{source:'data:image/webp;base64,AAAA'});assert.match(star,/starLift/);assert.match(star,/flare/);assert.match(star,/AAAA/);
 assert.equal(relic.isRare('valera'),false);
});

test('summon-specific original HQ onyx asset is used only in discovered or confirmed reveal',()=>{
 const source='static/summon-onyx46.png';
 assert.ok(!relic.markup('onyx',{source,hidden:true}).includes('summon-onyx46.png'));
 assert.match(relic.markup('onyx',{source,framed:true}),/summon-onyx46\.png/);
 assert.ok(!relic.markup('huang',{source}).includes('summon-onyx46.png'));
});
