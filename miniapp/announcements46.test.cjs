const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const read=file=>fs.readFileSync(__dirname+"/"+file,"utf8");
test("Kitay-gorod has no invented release date, countdown or calendar export",()=>{
  let now=Date.UTC(2026,11,31,8)-1000;
  class Clock extends Date {static now(){return now}}
  const api=vm.runInNewContext(read("announcements.js")+"\nannouncements",{Date:Clock,URL,URLSearchParams});
  assert.equal(api.events.length,1);
  assert.equal(api.events[0][2],"Скоро");
  assert.equal(api.events[0][3],null);
  assert.equal(api.countdown(0),"Скоро");
  now+=86400*1000;
  assert.equal(api.countdown(0),"Скоро");
  assert.equal(api.calendar(0),null);
  let modal;
  api.show(0,(title,html)=>{modal={title,html};return {};});
  assert.equal(modal.title,"Китай-город");
  assert.match(modal.html,/Скоро/);
  assert.match(modal.html,/Дату релиза объявим позже/);
  assert.doesNotMatch(modal.html,/data-calendar|data-ics|Google Календарь|NaN|10:00/);
  const recap=read("recap46.js");
  assert.doesNotMatch(recap,/31 декабря[ ·,]+10:00 по Киеву/);
  assert.match(recap,/eventRow\('Скоро','Китай-город'/);
});
