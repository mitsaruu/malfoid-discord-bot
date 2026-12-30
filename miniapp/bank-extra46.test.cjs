const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
require("./bank-extra46.js");
const rates=Array.from(read("../rust/src/bank46/tax.sql").split(";")[0].matchAll(/\((\d+),(\d+),(\d+)\)/g),m=>m.slice(1).map(Number));
for (const [assets,earned,amount,expected] of [
  [32000000,600000,300000,246000],[32000000,480000,100000,82400],
  [0,0,50000,50000],[500000000,25000000,100000,55000]
]) test("bank net "+expected,()=>{
  assert.equal(globalThis.BankExtra46.calculate({assets,earned,rates},amount).net,expected);
});
test("local JS and CSS are packaged and routed",()=>{
  const router=read("../rust/src/miniapp.rs")+read("../rust/src/libertify.rs");
  const names=Array.from(read("index.html").matchAll(/(?:href|src)="static\/([\w.-]+\.(?:css|js))\b/g),m=>m[1]);
  assert.ok(names.includes("poker.css"));
  for(const name of names){
    assert.ok(fs.existsSync(path.join(__dirname,name)),name);
    assert.ok(router.includes('"'+name+'"'),name);
  }
});
