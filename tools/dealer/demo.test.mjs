import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blackjack,poker,strength} from './demo.mjs';
import {readFileSync} from 'node:fs';
const bundle = readFileSync(new URL('../../miniapp/dealer-scene.js',import.meta.url));
const {layout} = await import('data:text/javascript;base64,'+bundle.toString('base64'));

test('Blackjack conceals hole card and carries the split into settlement',()=>{
  const move=blackjack();
  const start=move('state');
  assert.equal(start.table.dealer.cards[1],null);
  const cards=layout('blackjack',start);
  assert.deepEqual(cards.map(d=>d.value),['8♠','K♦','8♥',null]);
  const after=move('split');
  assert.equal(after.balance,1800);
  assert.equal(after.table.players[0].hands.length,2);
  assert.equal(layout('blackjack',after,true).length,6);
  let result=move('state');
  while(result.table.phase==='playing')result=move('stand');
  assert.ok(result.table.dealer.cards[1]);
  assert.equal(result.balance,1800+result.table.players[0].hands.reduce((s,h)=>s+h.payout,0));
  assert.deepEqual(move('state'),result);
  assert.equal(move('join',{bet:100}).table.id,'2');
});

test('Holdem compares kickers, flushes, straights and full houses',()=>{
  const ordered=['A♦ 2♣ 5♠ 6♦ 8♣','2♦ 2♣ K♥ J♠ 4♠','2♥ 2♠ A♥ 4♠ K♦',
    '2♥ 2♠ A♥ A♠ K♦','3♥ 3♠ 3♦ J♠ K♦','2♥ 3♠ 4♦ 5♠ A♦','2♥ 3♠ 4♦ 5♠ 6♦',
    '2♥ 3♥ 5♥ 6♥ 9♥','3♥ 3♠ 3♦ J♠ J♦','3♥ 3♠ 3♦ 3♣ J♦','10♣ J♣ Q♣ K♣ A♣'];
  const list=ordered.map(s=>strength(s.split(' ')));
  assert.ok(list.every((x,i)=>!i||x>list[i-1]));
});
test('Holdem deals, keeps the flop in place, reveals opponent only at showdown',()=>{
  const play=poker();
  const first=play('state');
  assert.equal(first.table.seats[1].cards,null);
  assert.equal(layout('poker',first).filter(c=>c.value==null).length,2);
  const flop=play('call');
  assert.equal(flop.table.board.length,3);
  const next=state=>play(state.table.actions.check?'check':'call');
  const turn=next(flop);
  const board=s=>layout('poker',s,true).filter(d=>d.key.startsWith('b'));
  assert.deepEqual(board(turn).slice(0,3),board(flop));
  const showdown=next(next(turn)).table;
  assert.equal(showdown.board.length,5);
  assert.equal(showdown.status,'finished');
  assert.equal(showdown.seats[1].cards.length,2);
  assert.equal(showdown.seats.reduce((s,p)=>s+p.stack,0),400);
  assert.equal(play('solo_start').table.id,'2');
});
test('Fold, raise and all-in preserve chips and keep folded cards hidden',()=>{
  for(const a of ['fold','raise','all_in']){
    const play=poker();
    let t=play(a,{amount:30}).table;
    if(a==='fold')assert.equal(t.seats[1].cards,null);
    if(t.status==='playing')t=play('fold').table;
    assert.equal(t.status,'finished');
    assert.equal(t.seats.reduce((s,p)=>s+p.stack,0),400);
  }
});
