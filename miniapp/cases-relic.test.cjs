"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const cases=fs.readFileSync(path.join(__dirname,"cases.js"),"utf8");
const inventory=fs.readFileSync(path.join(__dirname,"cases-inventory.js"),"utf8");
const rare=[{key:"stellochka",rarity:"secret",name:"Стеллочка"},{key:"onyx",rarity:"secret",name:"Чёрный череп"},{key:"huang",rarity:"beyond",name:"Игорь Хуанг"}];
test("rare concealment is per discovered species and defaults safely",()=>{
 const env={};vm.runInNewContext(cases.slice(0,cases.indexOf("function createCaseReel")),env);
 for(const pet of rare){
  assert.equal(env.casePetHidden46(pet,new Set()),true);
  assert.equal(env.casePetHidden46(pet,new Set([pet.key])),false);
  assert.equal(env.casePetHidden46({...pet,hidden:false},new Set()),false);
 }
 assert.equal(env.casePetHidden46({rarity:"secret"},new Set(rare.map(p=>p.key))),true);
 assert.equal(env.casePetHidden46(rare[1],new Set(["stellochka"])),true);
});
test("rare art selection never forwards hidden files or stellochka sprite for onyx",()=>{
 const env={};vm.runInNewContext(cases.slice(0,cases.indexOf("function createCaseReel")),env);
 for(const pet of rare){
  const spec=env.casePetArtSpec46(pet,true,"data:image/webp;base64,supplied","stored");
  assert.equal(spec.hidden,true);assert.equal(spec.source,undefined);
 }
 assert.equal(env.casePetArtSpec46(rare[0],false,undefined,"stored").source,"data:image/webp;base64,stored");
 assert.equal(env.casePetArtSpec46(rare[0],false,undefined,undefined).hidden,true);
 assert.equal(env.casePetArtSpec46(rare[1],false,"data:image/webp;base64,wrong","wrong").source,"static/pets/onyx.webp");
 assert.equal(env.casePetArtSpec46(rare[2],false,"data:image/webp;base64,wrong","wrong").source,"static/pets/huang.webp");
});
test("album keeps separate rare species and passes ownership without wrong sprites",()=>{
 const nodes=[];const document={createElement:()=>({children:[],append(...a){this.children.push(...a)},prepend(...a){this.children.unshift(...a)},setAttribute(){},innerHTML:""})};const env={document};
 vm.runInNewContext(inventory.slice(inventory.indexOf("function petIdentity46")),env);
 const calls=[];const box=document.createElement();const album=env.petAlbum35([],new Map(rare.map(p=>[p.key,p])),(...args)=>calls.push(args),"sprite",[rare[1]]);
 assert.equal(album.count,"1 / 3");album.render(box);
 const concealed=[{mask:"secret1",rarity:"secret",name:"?"},{mask:"secret2",rarity:"secret",name:"?"},{mask:"beyond",rarity:"beyond",name:"?"}];const masks=env.petAlbum35([],new Map(concealed.map(p=>[p.mask,p])),()=>{},null,[rare[1]]);assert.equal(masks.count,"1 / 3");
 assert.deepEqual(calls.map(([,p,src,options])=>[p.key,src,options.hidden]),[["onyx",undefined,false],["huang",undefined,true],["stellochka",undefined,true]]);
 assert.deepEqual(box.children[1].children.map(tile=>tile.children.find(n=>n.className==="albumPetName46").textContent),["Чёрный череп","?","?"]);
 assert.equal(box.children[1].children[0].children.find(n=>n.className==="albumOwned46").textContent,"✓ В альбоме");
 assert.ok(box.children[1].children.every(tile=>tile.children[0].className.includes("albumRareBand46")));
});
