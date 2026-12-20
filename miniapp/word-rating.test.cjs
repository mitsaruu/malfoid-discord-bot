const assert=require("node:assert/strict");
const test=require("node:test");
const vm=require("node:vm");
const context=vm.createContext({});
vm.runInContext(require("node:fs").readFileSync(__dirname+"/word-rating.js","utf8"),context);
test("Calendar aligns dates to Monday and distinguishes loss from missing",()=>{
  const days=context.wordMonth("2024-02",[{day:"2024-02-01",tries:null},{day:"2024-02-29",tries:5}]);
  assert.equal(days.length,29);
  assert.equal(days[0].first,4);
  assert.equal(days[0].tries,null);
  assert.equal(days[1].tries,undefined);
  assert.equal(days[28].tries,5);
  assert.equal(context.wordMonth("2026-11",[])[0].first,7);
});
test("Daily competition waits for both results and awards equal scores a draw",()=>{
  const play=n=>({finished:true,won:n<=6,marks:Array(Math.min(n,6))});
  const duel=context.wordDuel;
  assert.equal(duel(play(3),play(4)),"Вы победили");
  assert.equal(duel(play(4),play(4)),"Ничья");
  assert.equal(duel(play(7),play(7)),"Ничья");
  assert.equal(duel(play(7),play(6)),"Победил соперник");
  assert.equal(duel(play(3),undefined),"Ждём завершения обеих игр");
});

test("English keyboard uses all 26 letters and has separate selectors for play and ratings",()=>{
  const read=file=>require("node:fs").readFileSync(__dirname+"/"+file,"utf8");
  const source=read('app.js'), html=read('index.html');
  const games=vm.runInNewContext(source.slice(source.indexOf("const GAMES ="),source.indexOf("let lang ="))+"GAMES");
  assert.equal(games.en.keys[0].join(""),"qwertyuiop");
  assert.equal(games.en.keys.flat().filter(c=>c.length===1).sort().join(""),"abcdefghijklmnopqrstuvwxyz");
  for(const [lang,name] of Object.entries({ru:"5 Букв",de:"5 Buchstaben",en:"5 Letters"})){
    assert.equal(games[lang].name,name);
    assert.ok(html.includes('data-rating-lang="'+lang+'" aria-pressed="false">'+name+'</button>'));
    assert.ok(html.includes('data-lang="'+lang+'"'));
    assert.ok(html.includes('data-rating-lang="'+lang+'"'));
  }
});
