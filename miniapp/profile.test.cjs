const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('./app.js'),'utf8');
const code = source.slice(source.indexOf('async function api('),source.indexOf('async function loadActivityImage('));
function session(approve, roulette = false) {
  const calls = [];
  const fetch = async (_, { body }) => {
    const data = JSON.parse(body);
    calls.push(data);
    if (data.confirmed === 250) return Response.json({ accepted: true });
    const text = 'Подтвердите ставку: 250';
    return roulette ? Response.json({ bet_error: text }) : Response.json({ error: text }, {status:409});
  };
  const make = Function('gameLobby','fetch','let activeGame="lobby",session="test";\n'+code+'\nreturn api');
  const api = make({library:{player:{approve}}},fetch);
  return {api,calls};
}
for(const roulette of [true,false]) {
  const path = roulette ? 'api/games/roulette/bet' : 'api/games/slots/spin';
  test('Confirmation preserves request identity and exact amount: '+path, async()=>{
    const {api,calls} = session(async n=>n===250,roulette);
    const order = {request_id:'unique',bet:'all',expected_round:'34'};
    assert.equal((await api(path,order)).accepted,true);
    assert.deepEqual(calls,[order,{...order,confirmed:250}]);
  });
  test('Cancel never retries the stake: '+path,async()=>{
    const {api,calls} = session(async()=>false,roulette);
    if (roulette) assert.match((await api(path,{})).bet_error,/отменена/);
    else await assert.rejects(api(path,{}),/отменена/);
    assert.equal(calls.length,1);
  });
}
