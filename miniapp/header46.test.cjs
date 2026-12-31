"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
test("exchange account keeps nickname, Discord portrait and actual profile bridge",()=>{
 const js=read("exchange.js");assert.match(js,/<span id="ex-profile-name"/);assert.match(js,/\$\("profile-name"\)\.textContent=profile\?\.name/);assert.match(js,/id="ex-profile"[^>]*aria-label="Профиль игрока"/);assert.match(js,/profile\.avatar\(\)/);assert.match(js,/<h1>Malfoid <span>Exchange<\/span><\/h1>/);assert.match(read("forecasts.js"),/<h1>Malfoid <span>Market<\/span><\/h1>/);
 const css=read("exchange.css");assert.match(css,/\.ex-account46\{[^}]*grid-column:2[^}]*justify-self:end/);
});
test("weather and exchange winter controls target their real header",()=>{
 const js=read("winter46.js");assert.match(js,/main\.id==="weather"[\s\S]*?\.weather-main>header/);assert.match(js,/main\.id==="exchange"[\s\S]*?\.ex-head/);
});

test("reference typography uses both exact supplied font assets and distinct heading sizes",()=>{
 const css=read("library.css"),hash=require("node:crypto").createHash;
 const faces=[...css.matchAll(/@font-face\{font-family:MalfoidRef46;[^}]+\}/g)].map(m=>m[0]);
 assert.equal(faces.length,2);
 const actual=faces.map(face=>hash("sha256").update(Buffer.from(face.match(/base64,([A-Za-z0-9+/=]+)/)[1],"base64")).digest("hex"));
 assert.deepEqual(actual,["b287fa8950a9aea1449d095c51ff15270517acad8397b4ccfa273932628426b5","8f0d4877beac82c6ff9ebc3ea7192e5e711aec7dd6dce36fb82f1461544c4a46"]);
 assert.ok(faces.every(x=>!x.includes("font-weight:")));
 assert.match(css,/--page-heading-size46:30px;--page-heading-weight46:850/);assert.match(css,/--page-heading-size46:20px/);
 assert.match(css,/font-size:clamp\(20px,1.8vw,27px\)/);
 assert.match(css,/font-size:clamp\(20px,2.1vw,32px\)/);
});
test("city banner covers the full ultrawide card rather than exposing the background",()=>{
 assert.match(read("library.css"),/event34\[data-p34=event0\]::before\{background-size:max\(100%,clamp\(576px,37.5vw,660px\)\) auto/);
});
