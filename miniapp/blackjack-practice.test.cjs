const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname + '/table_blackjack.js', 'utf8');
function practice(pair,extra=false){
  const init=source.slice(source.indexOf('let practiceRound='),source.indexOf('const dock =',source.indexOf('let practiceRound=')));
  const hands=[{cards:pair,bet:50}];
  if(extra)hands.push({cards:['5♥','6♦'],bet:50});
  return vm.runInNewContext(init + `
    local={phase:'playing',players:[{hands}]};
    up=['10♠','8♣'];shoe=['8♦','4♠','10♥'];
    training('split')
  `,{hands});
}
test('Practice closes both split aces after one card each, 21 is not natural',()=>{
  const {table,actions}=practice(['A♥','A♣']);
  const [a,b]=table.players[0].hands;
  assert.equal(table.phase,'result');
  assert.equal(a.cards.join(),'A♥,10♥');
  assert.equal(b.cards.join(),'A♣,4♠');
  assert.equal(a.payout,100);
  assert.equal(b.outcome,'loss');
  assert.equal(actions.join(),'join');
});
test('Split aces skip only those two hands',()=>{
  const {table}=practice(['A♥','A♣'],true);
  assert.equal(table.phase,'playing');
  assert.equal(table.players[0].hands.findIndex(h=>h.active),2);
});
test('Other split pairs still allow hit and double',()=>{
  const {table,actions}=practice(['7♥','7♣']);
  assert.ok(table.players[0].hands[0].active);
  assert.ok(actions.includes('hit')&&actions.includes('double'));
});
