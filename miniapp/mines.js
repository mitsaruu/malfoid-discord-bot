"use strict";

(window.CasinoGames ||= {}).mines = function ({ root, request }) {
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(text, className, type = "button") {
    const node = element("button", className, text);
    node.type = type;
    return node;
  }

  const number = new Intl.NumberFormat("ru-RU");
  const multiplier = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const title = element("h1", "", "Минное поле");
  title.id = "mines-title";
  root.setAttribute("aria-labelledby", title.id);
  const wallet = element("p", "casino-balance");
  const header = element("header", "casino-header");
  header.append(title, wallet);
  const layout = element("div", "mines-layout");
  const panel = element("section", "casino-panel mines-controls");
  const form = element("form", "mines-form");
  const betLabel = element("label", "", "Ставка");
  const bet = element("input");
  bet.type = "text";
  bet.inputMode = "numeric";
  bet.autocomplete = "off";
  bet.maxLength = 20;
  bet.required = true;
  betLabel.append(bet);
  const maximum = button("Макс.");
  const countLabel = element("label", "", "Мины");
  const mineCount = element("select");
  for (let count = 1; count <= 24; count++) {
    const option = element("option", "", String(count));
    option.value = String(count);
    mineCount.append(option);
  }
  mineCount.value = "3";
  countLabel.append(mineCount);
  const start = button("Открыть поле", "casino-button", "submit");
  form.append(betLabel, maximum, countLabel, start);
  const controls = element("div", "mines-cashout");
  const cashout = button("Забрать монеты", "casino-button");
  const countdown = element("span", "casino-timer");
  controls.append(cashout, countdown);
  const feedback = element("p", "casino-feedback");
  feedback.setAttribute("role", "status");
  const errorMessage = element("p", "casino-feedback");
  errorMessage.setAttribute("role", "status");
  const retry = button("Обновить состояние");
  const grid = element("div", "mines-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Поле из 25 клеток");
  const tiles = Array.from({ length: 25 }, (_, index) => {
    const tile = button("·", "mines-tile");
    tile.addEventListener("click", () => {
      if (pending || !visible || !ready || !snapshot) return;
      if (snapshot.round?.status !== "active") {
        if (performance.now() < unlock || !form.reportValidity()) return;
        return mutate("start", { expected_round: snapshot.revision, bet: bet.value, mine_count: Number(mineCount.value) }, index);
      }
      if (snapshot.round.cells[index] !== "hidden") return;
      mutate("reveal", { round_id: snapshot.round.id, cell: index });
    });
    grid.append(tile);
    return tile;
  });
  const field = element("section", "mines-field");
  field.append(grid);
  const rules = element("p", "mines-rules");
  const outlook=element("section","mines-outlook");
  panel.append(form, controls, outlook, feedback, errorMessage, retry);
  function forecast(){
    const s=snapshot;
    const r=s?.round?.status==="active"?s.round:null;
    const mines=r?r.mine_count:Number(mineCount.value),opened=r?r.safe_count:0;
    const stake=r?r.stake:Number(bet.value);
    const valid=s&&Number.isSafeInteger(stake)&&stake>=s.min_bet&&stake<=s.max_bet;
    if(!valid||!Number.isInteger(s.house_edge_bps)||!Number.isInteger(mines)||mines<1||mines>24||
      !Number.isInteger(opened)||opened<0||opened>=25-mines){outlook.replaceChildren();return}
    const limit=s.limits?.[mines-1]??s.max_bet;
    if(!r&&stake>limit){
      outlook.replaceChildren(element("small","","Максимальная ставка"),element("strong","",number.format(limit)+" мон."));
      return;
    }
    const safe=25-mines-opened;
    const combinations=(n,k)=>{
      let v=1n;
      for(let j=1;j<=k;j++)v=v*BigInt(n-j+1)/BigInt(j);
      return v;
    };
    const at=k=>BigInt(10000-s.house_edge_bps)*combinations(25,k)/(100n*combinations(25-mines,k));
    const factor=at(opened+1);
    let last=opened+1;
    while(last<25-mines&&BigInt(stake)*at(last+1)/100n<=BigInt(s.max_payout??10000000))last++;
    outlook.replaceChildren(element("small","","Шанс безопасного хода"),
      element("strong","",multiplier.format(100*safe/(25-opened))+"%"),
      element("small","","После следующего кристалла"),
      element("strong","",number.format(BigInt(stake)*factor/100n)+" мон."),
      element("small","","Автовывод после "+last+" из "+(25-mines)+" безопасных клеток"),
      element("strong","",number.format(BigInt(stake)*at(last)/100n)+" мон."));
  }
  for(const field of [bet,mineCount])field.addEventListener("input",forecast);
  layout.append(panel, field);
  root.replaceChildren(header, layout, rules);
  const journal = window.roundJournal?.(root);
  let unlock = 0;

  let visible = false;
  let view = 0;
  let pending = false;
  let ready = false;
  let snapshot = null;
  let reading = null;
  let poll = null;
  let clock = null;
  let expiresAt = 0;
  let failure = "";
  let actionError = "";
  const tileViews = {
    hidden: ["·", "закрыта"],
    safe: ["◆", "безопасна"],
    mine: ["✹", "мина"],
    hit: ["✕", "подрыв"],
  };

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

  function accept(result) {
    const r = result.round;
    if (r && r.status !== "active" && snapshot?.round?.status === "active") {
      unlock = performance.now() + 900;
      const outcome=r.status==="lost"?"✹ Мина":r.status==="paid"?"◆ Выплата":"↩ Возврат";
      journal?.(r,outcome+" · мин "+r.mine_count+" · открыто "+r.safe_count+" · ×"+multiplier.format(r.multiplier/100)+" · итог "+number.format(r.payout-r.stake));
    }
    snapshot = result;
    expiresAt = performance.now() + (result.round?.remaining_ms ?? 0);
    ready = true;
    failure = "";
    if (!bet.value) bet.value = String(result.min_bet);
    setText(rules, `Нажатие на клетку вне раунда запускает новую ставку. Открывай клетки и забирай монеты после любого удачного хода. ` +
      `Через ${result.idle_seconds / 60} мин бездействия сервер выплатит выигрыш. Если ни одной клетки не открыто, ставка вернётся. ` +
      `Теоретическое преимущество игры — ${number.format(result.house_edge_bps / 100)}%. ` +
      `Предел выплаты 10 000 000 монет. Сервер заберёт выигрыш до хода, который превысил бы предел. Коэффициент округляется вниз до сотых, выплата — до целой монеты.`);
  }

  function updateClock() {
    if (snapshot?.round?.status !== "active") return;
    const seconds = Math.max(0, Math.ceil((expiresAt - performance.now()) / 1000));
    setText(countdown, `До авторасчёта ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
  }

  function render(confirmedCell) {
    const round = snapshot?.round;
    const active = round?.status === "active";
    const blocked = pending || !ready;
    setText(wallet, snapshot ? `Баланс ${number.format(snapshot.balance)} 🪙` : "Баланс —");
    bet.disabled = maximum.disabled = mineCount.disabled = start.disabled = blocked || active;
    cashout.disabled = blocked || !active || round.cashout == null;
    cashout.hidden = countdown.hidden = !active;
    controls.hidden = !active;
    retry.hidden = !failure;
    retry.disabled = pending || reading !== null;
    errorMessage.hidden = !(failure || actionError);
    setText(errorMessage, [actionError, failure].filter(Boolean).join(" "));
    if (snapshot) bet.title = `Ставка от ${number.format(snapshot.min_bet)} до ${number.format(snapshot.max_bet)} монет`;
    if (active) mineCount.value = String(round.mine_count);
    setText(cashout, active && round.cashout != null
      ? `Забрать ${number.format(round.cashout)} 🪙`
      : "Забрать монеты");

    let message = snapshot ? "Выбери ставку и число мин." : "Загружаем поле…";
    if (active) {
      const progress = `${round.safe_count} из ${25 - round.mine_count} безопасных клеток`;
      message = `Ставка ${number.format(round.stake)} 🪙 · ${progress} · ${multiplier.format(round.multiplier / 100)}×`;
    } else if (round?.status === "lost") {
      message = `Мина! Ставка ${number.format(round.stake)} 🪙 проиграна.`;
    } else if (round?.status === "paid") {
      message = `${round.timed_out ? "Автовыплата" : "Выплата"} ${number.format(round.payout)} 🪙 · ${multiplier.format(round.multiplier / 100)}×`;
    } else if (round?.status === "refunded") {
      message = `Таймер истёк. Ставка ${number.format(round.payout)} 🪙 возвращена.`;
    }
    setText(feedback, message);
    forecast();
    updateClock();
    for (const [index, tile] of tiles.entries()) {
      const state = round?.cells[index] ?? "hidden";
      const [icon, description] = tileViews[state];
      tile.disabled = blocked || (active && state !== "hidden");
      if (tile.dataset.state !== state) {
        const newlyOpened = tile.dataset.state === "hidden";
        tile.classList.toggle("mines-tile--exploded", index === confirmedCell && state === "hit");
        tile.style.setProperty("--wait",newlyOpened&&!active&&index!==confirmedCell?(index%5+Math.floor(index/5))*38+"ms":"0ms");
        tile.dataset.state = state;
        tile.setAttribute("aria-label", `Ряд ${Math.floor(index / 5) + 1}, клетка ${index % 5 + 1}, ${description}`);
        setText(tile, icon);
        if (newlyOpened && index === confirmedCell && !document.hidden) {
          if (state === "safe") window.GameAudio?.play("mines.safe");
          else if (state === "hit") window.GameAudio?.play("mines.blast");
        }
      }
    }
  }

  function schedule() {
    clearTimeout(poll);
    if (visible && !pending && snapshot?.round?.status === "active") poll = setTimeout(sync, 3000);
  }

  async function sync() {
    if (!visible || pending || reading) return;
    const current = {};
    reading = current;
    render();
    try {
      const result = await request("state");
      if (reading === current) accept(result);
    } catch (error) {
      if (reading === current) {
        ready = false;
        failure = error.message || "Не удалось загрузить поле.";
      }
    } finally {
      if (reading === current) {
        reading = null;
        render();
        schedule();
      }
    }
  }

  async function mutate(action, fields, firstCell = null) {
    if (!visible || pending || !ready) return;
    const current = view;
    clearTimeout(poll);
    reading = null;
    pending = true;
    actionError = "";
    render();
    try {
      accept(await request(action, fields));
      if (firstCell !== null && visible && view === current && snapshot.round?.status === "active") {
        action = "reveal";
        fields = {round_id: snapshot.round.id, cell: firstCell};
        accept(await request(action, fields));
      }
    } catch (error) {
      actionError = error.message || "Не удалось подтвердить ход.";
      ready = false;
      try {
        accept(await request("state"));
      } catch {
        failure = "Обнови поле перед следующим ходом.";
      }
    } finally {
      pending = false;
      if (visible) {
        const round = snapshot?.round;
        let confirmedCell;
        if (current === view && action === "reveal" && round?.id === fields.round_id) {
          const revealed = round.cells[fields.cell];
          if (revealed === "safe" || revealed === "hit") {
            confirmedCell = fields.cell;
            actionError = "";
          }
        }
        render(confirmedCell);
        schedule();
      }
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!snapshot || snapshot.round?.status === "active") return;
    mutate("start", { expected_round: snapshot.revision, bet: bet.value, mine_count: Number(mineCount.value) });
  });
  maximum.addEventListener("click", () => {
    bet.value = String(Math.max(0, Math.min(snapshot.balance, snapshot.limits?.[Number(mineCount.value)-1]??snapshot.max_bet)));
    forecast();
  });
  cashout.addEventListener("click", () => {
    if (snapshot?.round?.cashout != null) mutate("cashout", { round_id: snapshot.round.id });
  });
  retry.addEventListener("click", () => {
    actionError = "";
    sync();
  });
  render();
  return {
    show() {
      if (visible) return;
      visible = true;
      ready = false;
      actionError = "";
      clock = setInterval(updateClock, 1000);
      sync();
      render();
    },
    hide() {
      visible = false;
      view++;
      reading = null;
      for (const tile of tiles) tile.classList.remove("mines-tile--exploded");
      clearTimeout(poll);
      clearInterval(clock);
    },
  };
};

window.roundJournal = function(root) {
  const panel = document.createElement("section");
  panel.className = "journal36";
  panel.hidden = true;
  const title = document.createElement("strong");
  const list = document.createElement("div");
  panel.append(title,list);
  root.append(panel);
  const number = n => n.toLocaleString("ru-RU");
  const signed = n => (n>0?"+":"")+number(n);
  let total=0, last;
  return (round,label) => {
    if(last===round.id) return;
    last=round.id;
    const net=(round.payout||0)-round.stake;
    total+=net;
    title.textContent="История раундов · за сессию "+signed(total)+" мон.";
    const row=document.createElement("div");
    row.className="round36";
    const time=new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
    for(const text of [time,label,number(round.stake)+" → "+number(round.payout||0),signed(net)]) {
      const col=document.createElement("span");
      col.textContent=text;
      row.append(col);
    }
    row.lastChild.style.color=net<0?"#ff969e":"#a8e9c8";
    list.prepend(row);
    if(list.childElementCount>30) list.lastChild.remove();
    panel.hidden=false;
  };
};
