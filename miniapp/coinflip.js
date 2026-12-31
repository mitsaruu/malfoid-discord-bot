"use strict";

(window.CasinoGames ||= {}).coinflip = function ({ root, request }) {
  const sides = { heads: "Орёл", tails: "Решка" };
  const numbers = new Intl.NumberFormat("ru-RU");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let view = 0;
  let snapshot = null;
  let side = "heads";
  let reading = false;
  let pending = false;
  let error = "";
  let animation = null;

  function element(tag, className = "", text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  const header = element("header", "casino-header");
  const wallet = element("p", "casino-balance");
  header.append(element("h1", "", "Орёл или решка"), wallet);

  const stage = element("div", "coinflip-stage");
  stage.setAttribute("aria-hidden", "true");
  const canvas = element("canvas","coin36");
  stage.append(canvas);
  const skip = element("button","casino-button","Пропустить");
  skip.type = "button";
  skip.hidden = true;
  skip.onclick = () => animation?.cancel();
  document.addEventListener("visibilitychange", () => { if(document.hidden) animation?.cancel(); });
  new ResizeObserver(() => { if(visible && !animation) paintCoin(snapshot?.flip?.result==="tails"?1:0); }).observe(stage);

  const form = element("form", "casino-panel coinflip-controls");
  const choices = element("div", "casino-modes casino-toolbar");
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", "Сторона монеты");
  const options = Object.entries(sides).map(([key, title]) => {
    const button = element("button", "", title);
    button.type = "button";
    button.addEventListener("click", () => { side = key; render(); });
    choices.append(button);
    return [key, button];
  });
  const wager = element("div", "casino-toolbar");
  const label = element("label", "", "Ставка в монетах");
  const bet = element("input");
  bet.type = "text";
  bet.inputMode = "numeric";
  bet.autocomplete = "off";
  bet.maxLength = 20;
  bet.required = true;
  label.append(bet);
  const maximum = element("button", "", "Макс.");
  maximum.type = "button";
  maximum.addEventListener("click", () => {
    if (snapshot) bet.value = String(Math.min(snapshot.balance, snapshot.max_bet));
  });
  wager.append(label, maximum);
  const flip = element("button", "casino-button", "Подбросить");
  flip.type = "submit";
  const feedback = element("p", "casino-feedback");
  feedback.setAttribute("role", "status");
  const retry = element("button", "", "Обновить состояние");
  retry.type = "button";
  retry.addEventListener("click", sync);
  form.append(choices, wager, flip, skip, feedback, retry);

  const layout = element("div", "coinflip-layout");
  layout.append(stage, form);
  root.append(header, layout);
  const journal = window.roundJournal?.(root);

  function setText(node, text) {
    if (!text.includes("🪙")) {
      delete node.dataset.coinText46;
      if (node.textContent !== text) node.textContent = text;
      return;
    }
    if (node.dataset.coinText46 === text) return;
    node.dataset.coinText46 = text;
    node.replaceChildren();
    text.split("🪙").forEach((part,i) => {
      if (i) {
        const coin=document.createElement("span");
        coin.className="gameCoin46";coin.setAttribute("role","img");coin.setAttribute("aria-label","монет");
        node.append(coin);
      }
      if (part) node.append(part);
    });
  }

  function render() {
    const result = snapshot?.flip;
    const blocked = pending || reading || !snapshot;
    const canBet = snapshot && snapshot.balance >= snapshot.min_bet;
    if(visible && !animation) paintCoin(result?.result==="tails"?1:0);
    setText(wallet,snapshot ? `Баланс ${numbers.format(snapshot.balance)} 🪙` : "Баланс —");
    for (const [key, button] of options) {
      button.setAttribute("aria-pressed", String(side === key));
      button.disabled = blocked;
    }
    flip.disabled = bet.disabled = maximum.disabled = blocked || !canBet;
    if (snapshot && !bet.value) bet.value = String(snapshot.min_bet);
    retry.hidden = !error || pending || reading;
    const outcome = result ? sides[result.result] + (result.payout
      ? ` · +${numbers.format(result.payout - result.stake)} 🪙`
      : ` · −${numbers.format(result.stake)} 🪙`) : "";
    const message = pending ? "Монета в воздухе…" : reading ? "Загружаем результат…" :
      [error, outcome, snapshot && !canBet ? "Недостаточно монет для ставки." : ""].filter(Boolean).join(" ") ||
      "Угадайте сторону, чтобы удвоить ставку.";
    setText(feedback,message);
  }

  async function sync() {
    if (!visible || pending || reading) return;
    const current = view;
    reading = true;
    error = "";
    render();
    try {
      const state = await request("state");
      if (view === current) snapshot = state;
    } catch (problem) {
      if (view === current) {
        snapshot = null;
        error = problem.message || "Не удалось загрузить монету.";
      }
    } finally {
      if (view === current) {
        reading = false;
        render();
      }
    }
  }

  async function toss(result) {
    let audible = !document.hidden;
    if (audible) window.GameAudio?.play("coin.launch");
    if (!audible || globalThis.gameReduced || motion.matches) return audible;
    const from = snapshot?.flip?.result === "tails" ? 1 : 0;
    const start = performance.now();
    return new Promise(resolve => {
      let frame;
      function finish(sound) {
        cancelAnimationFrame(frame);
        animation = null;
        skip.hidden = true;
        resolve(sound);
      }
      function draw(now) {
        const t = Math.min(1, Math.max(0,(now-start)/1730));
        paintCoin(result === "tails" ? 1 : 0,t,from);
        if(t===1) finish(true);
        else frame=requestAnimationFrame(draw);
      }
      animation = {cancel:()=>finish(false)};
      skip.hidden=false;
      frame=requestAnimationFrame(draw);
    });
  }

function paintCoin(face,t=1,from=face){
 const ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 if(canvas.width!==2*w||canvas.height!==2*h){canvas.width=2*w;canvas.height=2*h}
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h);
 const flight=Math.min(1,t/.72),settle=Math.max(0,(t-.72)/.28);
 const jump=4*flight*(1-flight)+.12*Math.abs(Math.sin(settle*2*Math.PI))*(1-settle);
 const spin=Math.PI*(from+flight*(6+face-from))+.26*Math.sin(settle*5*Math.PI)*(1-settle)+.19;
 const tilt=.17*Math.sin(flight*Math.PI*2)+.08*Math.sin(settle*Math.PI*4)*(1-settle);
 const r=Math.min(w*.23,h*.254)*(1+.09*jump),y=h*.598-jump*h*.27;
 const cos=Math.cos(spin),sin=Math.sin(spin);
 const gradient=(x,y,u,v,colors)=>{let a=ctx.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>a.addColorStop(i/(colors.length-1),s));return a};
 const metal=['#92571c','#ffda85','#fff2bc','#d69338','#f5c769','#915013'];
 ctx.save();ctx.translate(w/2,h*.872);ctx.scale(1,.125);
 const shadow=ctx.createRadialGradient(0,0,0,0,0,r*1.35);shadow.addColorStop(0,'rgba(0,0,0,'+(.82-.56*jump)+')');shadow.addColorStop(1,'transparent');ctx.fillStyle=shadow;ctx.fillRect(-2*r,-2*r,4*r,4*r);ctx.restore();
 ctx.translate(w/2+Math.sin(flight*Math.PI)*r*.12,y);ctx.rotate(tilt);
 function disc(radius,fill){ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
 const thick=.145*r*Math.abs(sin);
 ctx.save();ctx.scale(1,Math.max(.003,Math.abs(cos)));
 const edge=gradient(-r,0,r,0,['#643717','#c67a26','#ffe6a1','#9a5616','#f6c55e','#66360d']);
 for(let i=0;i<=24;i++){ctx.save();ctx.translate(0,thick*(.5-i/24)/Math.max(.003,Math.abs(cos)));disc(r,edge);ctx.restore()}
 ctx.restore();
 for(let i=0;i<=72;i++){
 const a=i*Math.PI/72,x=r*Math.cos(a),z=r*Math.sin(a)*Math.abs(cos);
 ctx.fillStyle=i%2?'#fff0ab88':'#49210b88';ctx.fillRect(x,z-thick/2,1.1,thick)
 }
 ctx.save();ctx.translate(0,-thick/2);ctx.scale(1,Math.max(.001,Math.abs(cos)));
 const shine=gradient(-r,-r,r,r,metal);disc(r,shine);disc(.946*r,'#884813');disc(.925*r,shine);disc(.84*r,'#a25d1f');
 disc(.818*r,gradient(-r,r,r,-r,['#8d501c','#ebb04d','#ffdd8a','#c58931','#ffeca2']));
 for(let j=0;j<80;j++){ctx.save();ctx.rotate(j*Math.PI/40);ctx.translate(0,r*.882);disc(r*.013,'#976020');ctx.restore()}
 ctx.textAlign='center';ctx.textBaseline='middle';
 function relief(text,size,dy){
 ctx.font='bold '+size+'px Georgia';ctx.fillStyle='#ffedaf';ctx.fillText(text,0,dy+2);
 ctx.fillStyle='#774012';ctx.fillText(text,0,dy-1);ctx.fillStyle=gradient(-r,-r,r,r,['#58310f','#bc7420','#6d340b','#d79633']);ctx.fillText(text,0,dy)
 }
 relief(cos>0?'М':'✦',r*1.03,0);relief('M A L F O I D',r*.103,r*.56);relief('✦',r*.18,-r*.59);
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
 const shift=(t*4%1)*r*3-r*1.5;
 ctx.fillStyle=gradient(shift-r*.55,-r*.3,shift+r*.55,r*.3,['#fff0','#fff8','#fff0']);ctx.globalAlpha=t===1?.12:.56;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore()
}

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!visible || pending || reading || !snapshot) return;
    const current = view;
    pending = true;
    error = "";
    const expected = snapshot.flip?.id ?? null;
    render();
    let audibleLanding = false;
    try {
      const state = await request("flip", { bet: bet.value, side, expected_round: expected });
      if (visible && view === current && state.flip.id !== expected) {
        audibleLanding = await toss(state.flip.result);
        journal?.(state.flip, (state.flip.result==="heads"?"М ":"✦ ")+sides[state.flip.result]);
      }
      snapshot = state;
    } catch (problem) {
      snapshot = null;
      if (visible) {
        try { snapshot = await request("state"); }
        catch { /* Следующая попытка начинается с чтения сохранённого результата. */ }
        error = snapshot && (snapshot.flip?.id ?? null) !== expected
          ? "Показан последний сохранённый результат."
          : problem.message || "Не удалось подтвердить ставку.";
      }
    } finally {
      pending = false;
      if (visible) {
        render();
        if (audibleLanding && view === current && !document.hidden) window.GameAudio?.play("coin.land");
      }
    }
  });
  motion.addEventListener("change", (event) => { if (event.matches) animation?.cancel(); });

  return {
    show() {
      if (visible) return;
      visible = true;
      render();
      void sync();
    },
    hide() {
      visible = false;
      view++;
      reading = false;
      animation?.cancel();
    },
  };
};

if(window.CasinoGames?.coinflip&&window.wrapArcadePractice46){const baseCoinflip46=window.CasinoGames.coinflip;window.CasinoGames.coinflip=opts=>window.wrapArcadePractice46('coinflip',opts,baseCoinflip46)}
