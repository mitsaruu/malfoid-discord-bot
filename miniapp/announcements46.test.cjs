const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const read=file=>fs.readFileSync(__dirname+"/"+file,"utf8");
test("Kitay-gorod: Kyiv countdown, ICS and calendar share one release instant",()=>{
  const start=Date.UTC(2026,11,30,19);
  let now=start-1000;
  class Clock extends Date {static now(){return now}}
  const api=vm.runInNewContext(read("announcements.js")+"\nannouncements",{Date:Clock,URL,URLSearchParams});
  assert.equal(api.events.length,1);
  assert.equal(api.events[0][2],"30 декабря · 21:00 по Киеву");
  assert.equal(Date.parse(api.events[0][3]),start);
  assert.equal(api.countdown(0),"0 д 00:00:01");
  now=start;
  assert.equal(api.countdown(0),"Время релиза наступило");
  const {ics,link}=api.calendar(0);
  assert.ok(ics.includes("DTSTART:20261230T190000Z"));
  assert.equal(new URL(link).searchParams.get("dates"),"20261230T190000Z/20261230T193000Z");
  assert.equal(read("recap46.js").match(/30 декабря[ ·,]+21:00 по Киеву/g).length,3);
});
