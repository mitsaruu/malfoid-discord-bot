const test=require("node:test");
const assert=require("node:assert/strict");
const {markets,report}=require("./exchange.js");

test("catalog keeps distinct symbols and separates candidates",()=>{
  assert.equal(new Set(markets.map(m=>m.symbol)).size,55);
  assert.equal(markets.filter(m=>m.sector.includes("кандидаты")).length,25);
  assert.equal(markets.filter(m=>m.sector==="Криптовалюты").length,15);
});
test("net profit, fees and realized drawdown use cents and UTC",()=>{
  const r=report([
    [0,"long",5000000,-100,0.5,0],
    [1,"edit",5000000,0,0,0],
    [2,"sell",5000000,30,0.03,4.12],
    [10,"stop",4999900,93,0.47,-7],
    [86400,"sell",5000100,10,0.01,0],
    [86500,"short",5000100,-100,0.1,0],
    [86510,"take",4999900,102,0.1,2]
  ]);
  assert.equal(r.trades,4);
  assert.equal(r.wins,2);
  assert.equal(r.total,-0.88);
  assert.equal(r.drawdown,7);
  assert.equal(r.best,4.12);
  assert.equal(r.worst,-7);
  assert.equal(r.fees,1.21);
  assert.equal(r.seconds,10);
  assert.deepEqual([...r.days],[["1970-01-01",-288],["1970-01-02",200]]);
  assert.equal(r.csv.split("\r\n").length,8);
  assert.match(r.csv,/stop,49999.00,93,0.47,-7,10/);
});
test("no invented holding time or profit for missing entry or open order",()=>{
  const r=report([[1,"liquidation",123,0,0,-1],[2,"long",123,-100,0.1,0]]);
  assert.equal(r.seconds,null);
  assert.equal(r.best,-1);
  assert.equal(r.trades,1);
  assert.equal(r.drawdown,1);
  assert.equal(report([]).best,null);
});
