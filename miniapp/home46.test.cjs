const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync(require("node:path").join(__dirname,"index.html"),"utf8");
test("featured game remains Malfoid blackjack",()=>{
 const i=html.indexOf('class="game-card game-card-feature"');
 assert.ok(i>=0);
 const card=html.slice(i,html.indexOf("</button>",i));
 assert.match(card,/data-game="blackjack"/);
 assert.match(card,/Блэкджек/);
 assert.match(card,/3D-столом с Малфоид/);
});
test("featured art is local and routed",()=>{
 assert.ok(fs.existsSync(require("node:path").join(__dirname,"dealer-hall.webp")));
 assert.match(fs.readFileSync(require("node:path").join(__dirname,"style.css"),"utf8"),/data-game="blackjack"[^}]*\.game-cover|game-card-feature\[data-game="blackjack"]/s);
 assert.match(fs.readFileSync(require("node:path").join(__dirname,"../rust/src/miniapp.rs"),"utf8"),/dealer-hall\.webp/);
});

test("every lobby game has exactly one card and favorite control source",()=>{
 const library=fs.readFileSync(require("node:path").join(__dirname,"library.js"),"utf8");
 const keys=library.match(/const order=\[([^\]]+)\]/)[1].replaceAll("'","").split(",");
 const cards=[...html.matchAll(/<button[^>]*class="game-card(?: [^"]*)?"[^>]*data-game="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(cards.sort(),keys.sort());
});
