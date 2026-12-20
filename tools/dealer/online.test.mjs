import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {places,chipPlaces} from './online.mjs';

const bundle=readFileSync(new URL('../../miniapp/dealer-scene.js',import.meta.url));
const {layout}=await import('data:text/javascript;base64,'+bundle.toString('base64'));
const deal=(game,t,narrow=false)=>layout(game,{table:t,user_id:'2'},narrow,true);

test('Online poker deals clockwise twice after the button, then the board; only public cards appear',()=>{
  for(let n=2;n<=10;n++){
    const seats=Array.from({length:n},(_,i)=>({id:String(i),cards:i===1?['K♠','7♥']:null}));
    const t={you:1,dealer:0,board:[],status:'lobby',seats};
    assert.deepEqual(deal('poker',t),[]);
    t.status='playing';
    const order=seats.map((_,i)=>(i+1)%n);
    const open=deal('poker',t);
    assert.deepEqual(open.map(d=>d.seat),order.concat(order));
    assert.deepEqual(open.map(d=>d.value).filter(Boolean),seats[1].cards);
    t.board=['Q♥','7♣','2♣'];
    const flop=deal('poker',t);
    assert.deepEqual(flop.slice(0,2*n),open);
    assert.deepEqual(flop.slice(-3).map(d=>d.value),t.board);
    seats[0].folded=true;
    assert.ok(!deal('poker',t).some(c=>c.seat===0));
    seats[1].cards=null;t.you=null;
    assert.ok(deal('poker',t).filter(c=>c.seat!=null).every(c=>c.value===null));
    t.status='finished';seats[1].cards=['K♠','7♥'];
    assert.equal(deal('poker',t).length,5);
  }
});

test('Online blackjack includes everyone before the dealer each pass and preserves the hole card until showdown',()=>{
  for(let n=2;n<=7;n++){
    const players=Array.from({length:n},(_,i)=>({id:String(i),hands:[{cards:['8♥','8♣']}]}));
    const t={players,phase:'playing',dealer:{cards:['4♦',null]}};
    const cards=deal('blackjack',t);
    const order=[...players.keys(),undefined];
    assert.deepEqual(cards.map(d=>d.seat),order.concat(order));
    assert.equal(cards.at(-1).value,null);
    players[0].hands=[{cards:['8♥','2♣']},{cards:['8♣','K♠']}];
    const split=deal('blackjack',t);
    assert.deepEqual(split.filter(d=>d.seat!==0),cards.filter(d=>d.seat!==0));
    assert.equal(new Set(split.map(c=>c.key)).size,cards.length+2);
    t.phase='result';t.dealer.cards=['4♦','9♦','7♥'];
    assert.deepEqual(deal('blackjack',t).filter(c=>c.seat==null).map(d=>d.value),t.dealer.cards);
  }
});

test('Full tables keep all cards inside their seat even with four split hands and narrow viewports',()=>{
  for(const narrow of [false,true])for(const game of ['poker','blackjack']){
    const t={seats:Array.from({length:10},()=>({cards:null})),you:7,dealer:2,board:[],
      players:Array.from({length:7},(_,i)=>({id:String(i),hands:Array.from({length:4},()=>({cards:['3♣','2♣','8♥']}))}))};
    if(game==='blackjack')t.dealer={cards:['K♦',null]};
    const seats=places(game,{table:t,user_id:'2'},narrow);
    assert.ok(seats[game==='poker'?7:2].front);
    const cards=deal(game,t,narrow);
    assert.equal(cards.length,game==='poker'?20:86);
    for(const c of cards.filter(c=>c.seat!=null)){
      const s=seats[c.seat];
      assert.ok(c.w>0 && Math.abs(c.x-s.x)+c.w/2<s.width/2);
    }
    assert.deepEqual(deal(game,{...t,remaining_ms:10},narrow),cards);
  }
});

test('Solo stacks follow both hands even when my seat changes; multiplayer keeps circular seats',()=>{
  for(const you of [0,1]){
    const state={table:{you,seats:[{cards:['Q♥','K♥']},{cards:['J♠','7♥']}],board:[]}}
    const hands=layout('poker',state)
    const spots=chipPlaces('poker',state,false)
    for(const p of spots){
      assert.equal(p.z,hands.find(c=>c.key===(p.index===you?'p0':'d0')).z)
      assert.equal(p.x,0)
      assert.equal(p.dz,p.index===you?1:-1)
    }
    assert.deepEqual(chipPlaces('poker',state,true),places('poker',state))
  }
})
