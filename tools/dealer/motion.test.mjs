import test from 'node:test';
import assert from 'node:assert/strict';
import {release,contact,travel,timing,pitch} from './motion.mjs';

for (const [key,x,z,value] of [
  ['d1',.08,.462,null],['d0',-.09,.533,'K♦'],['p0',-.083,1.037,'8♠'],
  ['p1',.075,1.082,'Q♥'],['b0',-.32,.804,'10♠'],['b4',.32,.804,'J♦']
]) {
  test('Controlled landing '+key+' at '+z,()=>{
    const card={key,x,z,value,i:Number(key[1])};
    Object.assign(card,timing(card));
    const {beat,end,glide}=card;
    const start=beat*release;
    assert.ok(beat*contact<start&&end>=beat&&end>=start+glide);
    assert.deepEqual(travel(card,0),travel(card,start));
    let prior=travel(card,start);
    for(let i=1;i<=200;i++){
      const part=travel(card,start+i/200*glide);
      assert.ok(part.roll<=prior.roll&&part.lift<=prior.lift&&part.slide>=prior.slide);
      if(!value)assert.equal(part.roll,1);
      prior=part;
    }
    const last=travel(card,end+1);
    assert.equal(last.roll,value?0:1);
    assert.equal(last.lift,0);
    assert.equal(last.slide,1);
    assert.equal(last.momentum,0);
  });
}

test('Pitch never jumps, reverses direction or overshoots a seat',()=>{
  for(const x of [-.32,-.06,.04,.32]) for(const vx of [-2,0,.03,2]){
    let prev=0;
    for(let i=0;i<=100;i++){
      const t=i/100;
      const p=pitch(0,x,vx,t*t*(3-2*t),t*(1-t)**2);
      assert.ok(p/x>=prev&&p/x<=1);
      prev=p/x;
    }
    assert.equal(prev,1);
  }
});
