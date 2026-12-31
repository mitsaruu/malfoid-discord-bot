"use strict";

const {test} = require("node:test");
const assert = require("node:assert/strict");
const {createSnow, ground, body, pageFor} = require("./winter46.js");

// Run the same frame and pointer handlers as the canvas, without native graphics.
const gradient = {addColorStop() {}};
const context = new Proxy({
  createLinearGradient: () => gradient,
  createRadialGradient: () => gradient
}, {get: (obj, key) => obj[key] ?? (() => {})});

function setup(cards = [{left:75, top:294, width:750, height:144}], bank = false) {
  const scene = createSnow(context);
  let t = 0;
  const step = (n = 1, fps = 60) => {
    while (n-- > 0) scene.tick(1/fps, t += 1000/fps);
  };
  const pointer = (x, y, extra) => ({
    clientX:x, clientY:y, pointerType:"mouse", pointerId:1, button:0, isPrimary:true,
    buttons:scene.held ? 1 : 0, timeStamp:t, ...extra
  });
  const move = (x, y, extra) => scene.move(pointer(x,y,extra));
  const down = (x, y, extra) => scene.start(pointer(x,y,{buttons:1, ...extra}));
  const up = (extra) => scene.release(pointer(0,0,{buttons:0, ...extra}));
  const layout = () => scene.layout(0,900,500,cards,bank);
  layout();
  return {scene, step, move, down, up, layout};
}

test("a fast brush cuts only its path, including vertical and coalesced strokes", () => {
  const {scene, move} = setup([
    {left:75, top:294, width:375, height:144},
    {left:476, top:294, width:355, height:144}
  ]);
  const [a,b] = scene.ledges;
  const at = x => a.depth[Math.round((x-a.x)/a.step)];
  a.depth.fill(18);
  b.depth.fill(18);
  move(140,a.y-15,{timeStamp:200});
  move(240,a.y-15,{timeStamp:230});
  assert.ok(at(195)>9 && at(195)<15);
  assert.equal(at(129),18);
  assert.equal(at(250),18);
  move(190,a.y-38,{timeStamp:400});
  move(190,a.y+2,{timeStamp:420});
  assert.equal(at(190),0);
  assert.ok(at(205)>9);
  a.depth.fill(18);
  move(120,a.y-1,{timeStamp:570});
  const points = [[120,a.y-43],[340,a.y-43],[340,a.y-1]].map(([clientX,clientY],j) =>
    ({clientX,clientY,timeStamp:580+j*12}));
  move(340,a.y-1,{timeStamp:604,getCoalescedEvents:()=>points});
  assert.equal(at(120),0);
  assert.equal(at(340),0);
  assert.equal(at(205),18);
  for (let j=0;j<20;j++) move(j%2?54:470,a.y-1,{timeStamp:622+j*26});
  assert.ok(a.depth.every(n=>Number.isFinite(n) && n>=0));
  assert.ok(b.depth.every(n=>n===18));
  assert.equal(scene.roll,null);
  assert.equal(scene.stacks.length,0);
});

test("re-entry, long pauses and changed pointers never wipe an imaginary segment", () => {
  const {scene,move} = setup();
  const edge = scene.ledges[0];
  edge.depth.fill(14);
  move(100,295,{timeStamp:5});
  scene.cancel();
  move(500,295,{timeStamp:15});
  move(100,295,{timeStamp:250});
  move(500,295,{timeStamp:265,pointerId:22});
  assert.ok(edge.depth.every(n=>n===14));
});

test("hover rolls and parks a ball, leaving distant snow and the stationary ball alone", () => {
  const {scene,move,step} = setup();
  const edge = scene.ledges[0];
  edge.depth.fill(12);
  for(let x=130;x<=260;x+=5) { move(x,295); step(); }
  assert.ok(scene.roll && scene.roll.r>12);
  move(260,240);
  step(25);
  assert.equal(scene.roll,null);
  assert.equal(scene.held,null);
  assert.equal(scene.stacks.length,1);
  const ball = scene.stacks[0];
  const dx = ball.dx;
  assert.ok(ground(edge,170)>edge.y-10);
  assert.ok(ground(edge,430)<=edge.y-12);
  move(740,180);
  step(4);
  assert.equal(ball.dx,dx);
  assert.equal(scene.held,null);
});

test("cancel, lost mouse buttons and a removed support release the correct pointer", () => {
  const cards = [{left:75,top:294,width:750,height:144}];
  const {scene,down,move,up,layout} = setup(cards);
  assert.ok(down(190,295));
  up({pointerId:8});
  assert.equal(scene.held.id,1);
  move(200,265,{buttons:0});
  assert.equal(scene.held,null);
  assert.ok(down(310,295));
  scene.cancel();
  assert.equal(scene.held,null);
  assert.equal(scene.flights.length,0);
  assert.ok(down(470,295));
  cards.length=0;
  layout();
  assert.equal(scene.held,null);
  assert.equal(scene.flights.length,0);
});

test("a fast mouse move with a lost button returns the snowball to the ridge", () => {
  const {scene,down,move} = setup();
  const edge = scene.ledges[0];
  edge.depth.fill(14);
  const mass = () => edge.depth.reduce((sum,n) => sum+n,0) + (edge.falling||[]).reduce((sum,n) => sum+n,0);
  assert.ok(down(190,295));
  const afterPickup = mass();
  move(650,120,{buttons:0});
  assert.equal(scene.held,null);
  assert.equal(scene.flights.length,0);
  assert.ok(mass()>afterPickup);
  assert.ok(scene.pieces.length);
});

test("brush, tap and side contact never magnetise a ball to its neighbour", () => {
  const {scene,down,move,up,step} = setup();
  assert.ok(down(390,295));
  up();
  step(24);
  for(let x=510;x>=390;x-=3) { move(x,295); step(); }
  step(24);
  assert.deepEqual(scene.stacks.map(s=>s.n),[1,1]);
  const [a,b] = scene.stacks.map(s=>body(s)[0]);
  assert.ok(down(b.x,b.y));
  move(a.x+20,a.y);
  step(18);
  up();
  step(24);
  assert.deepEqual(scene.stacks.map(s=>s.n),[1,1]);
  assert.equal(scene.held,null);
  assert.equal(scene.flights.length,0);
});

test("deliberate touch placement builds two and three levels, a fourth returns snow", () => {
  const {scene,down,move,up,step} = setup([],true);
  const touch = {pointerType:"touch"};
  const bank = scene.ledges[0];
  assert.ok(down(360,480,touch));
  up(touch);
  step(15);
  const before = ground(bank,360);
  for(const n of [2,3,0]){
    const q = body(scene.stacks[0]).at(-1);
    assert.ok(down(490,480,touch));
    move(q.x,q.y-q.r-14,touch);
    step(22);
    up(touch);
    step(12);
    assert.equal(scene.stacks[0]?.n ?? 0,n);
    assert.equal(scene.held,null);
  }
  assert.ok(ground(bank,360)<before-8);
  assert.ok(scene.pieces.length);
});

test("oversized rolls break up on the bank instead of trailing the cursor", () => {
  const {scene,move,step} = setup([],true);
  for(let x=100;x<368;x+=4) { move(x,475); step(); }
  assert.ok(scene.pieces.length);
  assert.equal(scene.roll,null);
  assert.equal(scene.held,null);
  assert.ok(scene.ledges[0].depth.some(n=>n>57));
});

test("drag and throw respect all four panel faces even after partial scrolling", () => {
  for(const fps of [30,60,120]){
    const panel={left:225,top:136,width:430,height:145};
    const {scene,step,down,move,up,layout}=setup([panel,{left:90,top:414,width:715,height:70}]);
    assert.ok(down(380,415));
    const b=scene.held;
    const drag=(x,y,n=fps*.6)=>{
      move(x,y);
      while(n-->0){
        step(1,fps);
        assert.equal(scene.held,b);
        assert.ok(b.x+b.r<=225.001||b.x-b.r>=654.999||b.y+b.r<=136.001||b.y-b.r>=280.999);
      }
    };
    drag(380,20);
    assert.equal(b.y,281+b.r);
    drag(150,345); drag(150,199); drag(720,199);
    assert.equal(b.x,225-b.r);
    drag(150,90); drag(535,72); drag(500,399);
    assert.ok(b.y+b.r<=136);
    drag(730,76); drag(735,211); drag(385,221);
    assert.equal(b.x,655+b.r);
    drag(737,350); drag(418,364);
    panel.top=-61;
    panel.height=342;
    layout();
    drag(418,60,1);
    up();
    assert.equal(scene.held,null);
    assert.ok(scene.flights[0].thrown);
    step(fps,fps);
    assert.ok(!scene.stacks.some(s=>s.edge.top===-61));
  }
});

test("only visible browsing pages accept snow; game and chat screens remain excluded", () => {
  const cases={hidden:false}, lobby={hidden:false,classList:new Set()};
  const catalogue={hidden:false}, trades={hidden:true}, journal={hidden:true};
  const forecasts={hidden:false},exchange={hidden:false,dataset:{exchangePage:"overview"}}; const libertify={hidden:false,querySelector:()=>({dataset:{libPage:"home"}})}; const nodes={forecasts,exchange,libertify,"game-lobby":lobby,cases,"cases-catalogue":catalogue,"cases-trades":trades};
  const doc={body:{dataset:{}},getElementById:id=>nodes[id]};
  lobby.querySelector=selector=>selector===".p34"?journal:null;
  const route=game=>{doc.body.dataset.game=game;return pageFor(doc)?.root};
  assert.equal(route("lobby"),lobby);
  assert.equal(route("cases"),catalogue);
  trades.hidden=false;
  assert.equal(route("cases"),trades);
  assert.equal(route("trades"),trades);
  trades.hidden=true;
  catalogue.hidden=true;
  assert.equal(route("cases"),undefined);
  lobby.hidden=true;
  for(const game of ["lobby","ai","trades","words","poker","rocket","mines","slots",
                     "roulette","coinflip","durak","blackjack","weather"])
    assert.equal(route(game),undefined,game);
   assert.equal(route("libertify"),libertify);assert.equal(pageFor(doc).view,"libertify:home");
   libertify.hidden=true;assert.equal(route("libertify"),undefined);
   assert.equal(route("forecasts"),forecasts);
   forecasts.hidden=true;assert.equal(route("forecasts"),undefined);
   assert.equal(route("exchange"),exchange);assert.equal(pageFor(doc).view,"exchange:overview");
   exchange.dataset.exchangePage="portfolio";assert.equal(pageFor(doc).view,"exchange:portfolio");
   exchange.hidden=true;assert.equal(route("exchange"),undefined);
});


test("snow follows profile/shop frame and visible collection pages",()=>{
 const doc={body:{dataset:{game:"lobby"}},getElementById:()=>null};
 const frameRoot={querySelectorAll:()=>[]};const frame={contentDocument:{body:{dataset:{tab:"3"}},querySelector:q=>q==="main"?frameRoot:null}};
 const panel={classList:{contains:c=>c==="profilePage46"},dataset:{},querySelector:q=>q==="iframe"?frame:null};
 doc.querySelector=()=>panel;
 assert.equal(pageFor(doc).root,frameRoot);assert.equal(pageFor(doc).frame,frame);
 assert.equal(pageFor(doc).view,"profile:3");
 frame.contentDocument.body.dataset.tab="4";assert.equal(pageFor(doc).view,"profile:4");
 const cases={hidden:false}, catalogue={hidden:true}, warehouse={hidden:false};
 doc.querySelector=()=>null;doc.body.dataset.game="cases";doc.getElementById=id=>({cases,"cases-catalogue":catalogue,"cases-warehouse":warehouse}[id]);
 assert.equal(pageFor(doc).root,warehouse);
});

test("short rapid pointer reversals never create a one-frame hover snowball", () => {
  const {scene,move,step}=setup();
  const edge=scene.ledges[0];edge.depth.fill(14);
  for(let n=0;n<12;n++){
    const t=100+n*120;
    move(140,edge.y+1,{timeStamp:t});
    // Two samples can be delivered in the same animation frame during a fast flick.
    move(141,edge.y+1,{timeStamp:t+1});
    move(151,edge.y+1,{timeStamp:t+11});
    assert.equal(scene.roll,null, "a transient sweep must not produce visible ball");
    step(1);
    move(140,edge.y+1,{timeStamp:t+13});
    move(140,edge.y-80,{timeStamp:t+17});
    step(1);
    assert.equal(scene.roll,null);
    assert.equal(scene.stacks.length,0);
  }
});


test("album snow lands on summary and interactive cards, not the inner artwork", () => {
  const album={hidden:false};const cases={hidden:false};
  const doc={body:{dataset:{game:"cases"}},querySelector:()=>null,getElementById:id=>({cases,"cases-album":album}[id])};
  const page=pageFor(doc);assert.equal(page.root,album);
  assert.equal(page.tiles,".albumSummary46,.album35>button");
});

test("trade snow follows incoming proposal and both sidebar boxes",()=>{
 const cases={hidden:false},trades={hidden:false};
 const doc={body:{dataset:{game:"cases"}},querySelector:()=>null,getElementById:id=>({cases,"cases-trades":trades}[id])};
 const page=pageFor(doc);assert.equal(page.root,trades);
 assert.equal(page.tiles,".tradeOffer46,.tradeDesk46");
});
