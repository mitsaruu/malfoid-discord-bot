const assert=require("node:assert/strict");
const test=require("node:test");
const {aggregate,indicators,bucket,sourceInterval,validMark}=require("./terminal46.js");
const start=Date.UTC(2026,0,1)/1000;
const rows=Array.from({length:120},(_,i)=>[start+i*60,10000+i*100,10200+i*100,9900+i*100,10100+i*100,2,10050+i*100]);
test("30m from 15m candles keeps the first open, last close and real volume",()=>{
 assert.equal(sourceInterval(30),15);
 assert.equal(sourceInterval(10080),1440);
 const a=aggregate([rows[0],rows[15],rows[30]],30);
 assert.deepEqual(a[0],{time:start,open:100,high:117,low:99,close:116,volume:4,traded:432});
 assert.equal(a.length,2);
 assert.equal(aggregate([[start,100,100,100,100,null,null]],1)[0].volume,null);
});
test("calendar months and Monday weeks, including New Year",()=>{
 const ts=d=>Date.parse(d+"T00:00:00Z")/1000;
 assert.equal(bucket(ts("2027-01-03"),10080),ts("2026-12-28"));
 assert.equal(bucket(ts("2027-01-04"),10080),ts("2027-01-04"));
 assert.equal(bucket(ts("2028-02-29"),43200),ts("2028-02-01"));
 assert.equal(bucket(ts("2028-03-01"),43200),ts("2028-03-01"));
});
test("nine indicators calculate over history and preserve warm-up gaps",()=>{
 const b=aggregate(rows,1);
 for(let i=1;i<=9;i++){
   const groups=indicators(b,i);assert.ok(groups.length);
   for(const g of groups){
     assert.equal(g.length,b.length);
     assert(g.every(v=>Number.isFinite(v)||v===null));
     assert(g.some(Number.isFinite));
   }
 }
 assert.equal(indicators(b,1)[0][18],null);
 assert.equal(indicators(b,1)[0][19],110.5);
 assert.equal(indicators(b,2)[0][19],110.5);
 assert.equal(indicators(b,3)[0].at(-1),100);
 assert.equal(indicators(b,4)[0].at(-1),7);
 assert.equal(indicators(b,9)[0].at(-1),3);
});
test("VWAP uses volume, resets at UTC midnight and does not invent missing trades",()=>{
 const b=aggregate([rows[0],rows[1],[start+120,1,1,1,1,null,null],[start+86400,1,1,1,1,1,1]],1);
 assert.deepEqual(indicators(b,6)[0],[100.5,101,null,0.01]);
});
test("drawing storage rejects non-numeric coordinates and oversized strokes",()=>{
 assert.equal(validMark([1,"<script>",1,2,3]),false);
 assert.equal(validMark([7,Array(601).fill([0,5])]),false);
 assert.equal(validMark([5,4,0,1,3,"План"]),true);
 assert.equal(validMark([7,[[1,2],[4,6]]]),true);
});

test("BTC comparison panes exclude the main interval and cap the total at four",()=>{
  const {comparisons}=require("./terminal46.js");
  assert.deepEqual(comparisons(5,1),[]);
  assert.deepEqual(comparisons(60,4),[5,1440,15]);
  assert.deepEqual(comparisons(30,8),[5,60,1440]);
});
