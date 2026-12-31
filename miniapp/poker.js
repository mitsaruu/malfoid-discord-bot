(window.CasinoGames ||= {}).poker = function ({ root, request, avatar }) {
  const streets = { preflop: "Префлоп", flop: "Флоп", turn: "Тёрн", river: "Ривер" };
  const ranks = ["Старшая карта", "Пара", "Две пары", "Тройка", "Стрит", "Флеш",
    "Фулл-хаус", "Каре", "Стрит-флеш"];
  const suits = { "♣": "clubs", "♦": "diamonds", "♥": "hearts", "♠": "spades" };
  const royalName = "Роял-флеш";
  const royalRanks = ["10", "J", "Q", "K", "A"];
  const moves = { fold: "пас", check: "чек", call: "колл", bet: "ставка", raise: "рейз", all_in: "олл-ин" };
  const fmt = new Intl.NumberFormat("ru-RU");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const avatars = window.createGameAvatars?.(avatar);
  const amount = (value) => Number.isFinite(value) ? fmt.format(value) : "—";

  function node(tag, label, className) {
    const element = document.createElement(tag);
    if (label) element.textContent = label;
    if (className) element.className = className;
    return element;
  }

  function button(label, fn, className) {
    const element = node("button", label, className);
    element.type = "button";
    if (fn) element.addEventListener("click", fn);
    return element;
  }

  function setText(element, label) {
    if (element.textContent !== label) element.textContent = label;
  }

  function makeCards(cards, { count = 0, community = false, queueDeal } = {}) {
    const row = node("div", "", "casino-cards");
    for (const [index, label] of (cards || Array(count).fill(null)).entries()) {
      const card = node("span", label, "casino-card");
      if (label) card.dataset.suit = suits[label.slice(-1)];
      else if (community) {
        card.classList.add("casino-card--empty");
        card.setAttribute("aria-hidden", "true");
      } else {
        card.classList.add("casino-card--back");
        card.setAttribute("role", "img");
        card.setAttribute("aria-label", "Закрытая карта");
      }
      if (label || !community) queueDeal?.(card, index);
      row.append(card);
    }
    return row;
  }

  function rankName(seat, board) {
    if (seat.rank === 8) {
      const cards = new Set([...board, ...(seat.cards ?? [])]);
      if (Object.keys(suits).some((suit) => royalRanks.every((rank) => cards.has(rank + suit)))) {
        return royalName;
      }
    }
    return ranks[seat.rank];
  }

  function makeRankGuide() {
    const guide = node("details", "", "casino-panel poker-rank-guide");
    const examples = [
      [royalName, royalRanks.map((rank) => rank + "♠")],
      [ranks[8], ["5♥", "6♥", "7♥", "8♥", "9♥"]],
      [ranks[7], ["Q♠", "Q♥", "Q♦", "Q♣", "5♠"]],
      [ranks[6], ["J♠", "J♥", "J♦", "4♠", "4♣"]],
      [ranks[5], ["2♦", "5♦", "8♦", "J♦", "K♦"]],
      [ranks[4], ["5♠", "6♥", "7♦", "8♣", "9♥"]],
      [ranks[3], ["7♠", "7♥", "7♦", "J♣", "2♠"]],
      [ranks[2], ["K♠", "K♥", "4♦", "4♣", "9♠"]],
      [ranks[1], ["9♠", "9♥", "A♦", "J♣", "3♠"]],
      [ranks[0], ["A♠", "J♥", "8♦", "5♣", "2♠"]],
    ];
    const list = node("ol");
    for (const [name, cards] of examples) {
      const item = node("li");
      const example = node("div", "", "poker-rank-example");
      example.append(node("strong", name), makeCards(cards));
      item.append(example);
      list.append(item);
    }
    guide.append(
      node("summary", "Комбинации покера"),
      node("p", "От сильнейшей к слабейшей. В холдеме играют лучшие пять карт из семи. Роял-флеш — стрит-флеш от десятки до туза."),
      list,
      node("p", "Масти равны. Туз младший только в стрите A–2–3–4–5. При одинаковом типе комбинации сравнивают её ранги, затем кикеры, если они есть. Если лучшие пять карт равны, банк делится."),
    );
    return guide;
  }

  const modeBar = node("div", "", "casino-toolbar casino-modes");
  modeBar.setAttribute("role", "group");
  modeBar.setAttribute("aria-label", "Режим покера");
  const onlineTab = button("Онлайн", () => select("online"));
  const soloTab = button("Против ботов", () => select("solo"));
  soloTab.dataset.pokerMode = "solo";
  modeBar.append(onlineTab, soloTab);

  const account = node("p", "", "casino-balance");
  const header = node("header", "", "casino-header");
  header.append(node("h1", "Покер"), account);
  const tableInfo = node("p", "", "poker-info");
  const status = node("h2", "Загрузка…");
  status.setAttribute("aria-live", "polite");
  const clock = node("p", "", "casino-timer");
  const tableStatus = node("header", "", "casino-table-status");
  tableStatus.append(status, clock);
  const board = node("div", "", "poker-board");
  const boardTop = node("div", "", "poker-board-top");
  const deck = node("span", "", "casino-deck");
  deck.setAttribute("aria-hidden", "true");
  const last = node("p", "", "poker-last");
  const seats = node("div", "", "poker-seats");
  const felt = node("div", "", "poker-felt");
  felt.append(board, seats);
  const tablePanel = node("section", "", "poker-table");
  tablePanel.append(tableStatus, felt, last);
  const results = node("div", "", "casino-panel");
  const previous = node("p");

  const joinForm = node("form", "", "casino-toolbar");
  const buyInLabel = node("label", "Взнос за место");
  const buyIn = node("input");
  buyIn.type = "text";
  buyIn.maxLength = 32;
  buyIn.required = true;
  buyIn.autocomplete = "off";
  buyIn.placeholder = "100";
  buyInLabel.append(buyIn);
  const join = button("Занять место", null, "casino-button");
  join.type = "submit";
  joinForm.append(buyInLabel, join);
  const lobbyControls = node("div", "", "casino-toolbar");
  const start = button("Начать раздачу", () => act("start"), "casino-button");
  const leave = button("Покинуть стол", () => act("leave"));
  const setup = node("section", "", "casino-panel poker-setup");
  const banner = node("div", "", "dealerPoster46");
  const seatsLabel = node("strong");
  banner.append(node("small", "MALFOID   /   HOLD’EM"), node("h2", "Покер"), node("span", "Малфоид раздаёт карты"), seatsLabel);
  setup.append(banner);
  const levels = ["Новичок", "Обычная", "Эксперт", "Легенда"];
  const blinds = [10, 20, 100, 500, 2000, 10000, 50000];
  function field(title, names, initial) {
    const label = node("label", title);
    const select = node("select");
    names.forEach((name, i) => {
      const option = node("option", name);
      option.value = i;
      select.append(option);
    });
    select.value = initial;
    label.append(select);
    setup.append(label);
    return select;
  }
  const count = field("Соперники", Array.from({length: 9}, (_, i) => String(i+1)), 4);
  const quick = node("div", "", "casino-toolbar");
  const sizes = [2,6,10];
  for (const n of sizes) quick.append(button(n+" мест", () => { count.value = n-2; configure(); }));
  setup.append(quick);
  const level = field("Сложность", levels, 1);
  const tier = field("Стол · блайнды · взнос", ["Учебный", "Начинающий", "Любительский", "Профессиональный", "Высшая лига", "VIP", "Олигарх"].map((name,i) =>
    name+" · "+amount(blinds[i]/2)+"/"+amount(blinds[i])+" · "+(i ? amount(blinds[i]*100) : "бесплатно")), 0);
  const speed = field("Анимация", ["Обычная", "Быстрая"], 0);
  const terms = node("p");
  setup.append(terms);
  const chatter = button("Реплики включены", () => {
    chatter.setAttribute("aria-pressed", String(chatter.getAttribute("aria-pressed") !== "true"));
    setText(chatter, chatter.getAttribute("aria-pressed")==="true" ? "Реплики включены" : "Реплики выключены");
    talk.hidden = chatter.getAttribute("aria-pressed")!=="true";
  });
  chatter.setAttribute("aria-pressed","true");
  const talk = node("p", "", "poker-talk");
  const soloStart = button("Начать тренировку", () => act("solo_start", {
    bots: Number(count.value)+1, level: Number(level.value), tier: Number(tier.value), fast: speed.value==="1"
  }), "casino-button");
  setup.append(soloStart);
  const nextHand = button("Следующая раздача", () => act("solo_start"), "casino-button");
  const cashOut = button("Завершить", () => act("solo_leave"));
  lobbyControls.append(start, leave, nextHand, cashOut);
  function configure() {
    const seats = Number(count.value)+2;
    setText(seatsLabel, "За столом · "+seats);
    Array.from(quick.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(sizes[i]===seats)));
    const limit = [0,3,5,6][level.value];
    Array.from(tier.children).forEach((option,i) => { option.disabled = i>limit; });
    if (+tier.value>limit) tier.value=0;
    setText(terms,+tier.value ? "100 ББ · комиссия после флопа 3%, до 3 ББ. Победы для «Покерфейса» учитываются на Эксперте и Легенде." :
      "1 000 учебных фишек · без списаний и наград");
    setText(soloStart,+tier.value ? "Внести "+amount(blinds[tier.value]*100)+" монет" : "Начать тренировку");
  }
  level.addEventListener("change",configure);
  count.addEventListener("change",configure);
  tier.addEventListener("change",configure);
  configure();

  const handControls = node("div", "", "casino-toolbar");
  const fold = button("Пас", () => act("fold"));
  const check = button("Чек", () => act("check"), "casino-button");
  const call = button("Колл", () => act("call"), "casino-button");
  const allIn = button("Олл-ин", () => act("all_in"));
  const raiseForm = node("form", "", "casino-toolbar");
  const raiseLabel = node("label", "Всего на этой улице");
  const raiseInput = node("input");
  raiseInput.type = "number";
  raiseInput.required = true;
  raiseInput.step = "1";
  raiseLabel.append(raiseInput);
  const raise = button("Рейз");
  raise.type = "submit";
  raiseForm.append(raiseLabel, raise);
  handControls.append(fold, check, call, allIn, raiseForm);
  const controls = node("div", "", "casino-panel casino-dock");
  controls.append(joinForm, lobbyControls, handControls);

  const feedback = node("p", "", "casino-feedback");
  feedback.setAttribute("role", "status");
  root.replaceChildren(header, modeBar, tableInfo, setup, chatter, talk, tablePanel, controls, feedback, results, previous, makeRankGuide());
  const journal=node('details','','v37-history')
  journal.append(node('summary','История раздач · текущая сессия'))
  root.append(journal)
  const recorded=new Set()
  function review(t) {
    const details = node("details");
    details.append(node("summary","Разобрать с Малфоид"));
    details.append(node("p","Оценка по вашим картам и открытой доске против случайных рук. 64 симуляции на решение, без учёта комиссии и будущих ставок."));
    for (const step of t.review) {
      const threshold = Math.round(100*step.price/(step.pot+step.price));
      const note = step.action==="raise" || step.action==="all_in" && step.amount>step.price
        ? "Повышение увеличивает банк и может вынудить соперников сбросить карты. Сравните с "+(step.price?"коллом за "+amount(step.price):"бесплатным чеком")+"."
        : !step.price ? "Чек позволяет продолжить без доплаты."
        : step.chance<threshold ? "Для колла нужно около "+threshold+"%. По этой оценке выгоднее пас."
        : "Порог колла около "+threshold+"%. Уравнять ставку можно по шансам банка.";
      details.append(node("p",streets[step.street]+" · "+(ranks[step.rank]||"Стартовая рука")+" · "+moves[step.action]+
        " · доля банка ≈ "+step.chance+"%. "+note));
    }
    return details;
  }
  function remember(t){
    if(!t||t.status!=='finished'||!t.seats?.[t.you])return
    const key=[mode,t.id].join('/')
    if(recorded.has(key))return
    recorded.add(key)
    const line=node('details')
    line.append(node('summary','№ '+t.id+' · '+(t.board.join(' ')||'Без общих карт')+' · '+amount(t.pot)))
    for(const [i,p] of (t.pots||[]).entries())line.append(node('p',(i?'Побочный '+i:'Основной')+' · '+amount(p.amount)+' · '+p.winners.map(j=>t.seats[j].name).join(', ')))
    for(const [i,s] of t.seats.entries())line.append(node('p',(i===t.you?'Вы':s.name)+' · '+(s.folded?'Пас':s.cards?.filter(Boolean).join(' ')||'Закрыто')+' · '+amount(s.stack)))
    if (t.review?.length) line.append(review(t));
    journal.append(line)
    if(recorded.size>30){recorded.delete(recorded.values().next().value);journal.children[1].remove()}
  }
  const room = window.malfoidDealer?.({root,avatars, game: "poker", table: tablePanel, controls, modes: modeBar, status, clock });

  let visible = false;
  let mode = "online";
  let state;
  let generation = 0;
  let pendingPoll;
  let pendingAction;
  let pollError = false;
  let timer;
  let deadline = 0;
  let tableKey;
  let raiseKey;
  let audioState;
  let audibleDeals = new WeakMap();

  felt.addEventListener("animationstart", (event) => {
    const card = event.target;
    if (event.animationName !== "casino-deal" || audibleDeals.get(card) !== false ||
        !visible || document.hidden || !card.isConnected) return;
    audibleDeals.set(card, true);
    window.GameAudio?.play("cards.deal");
  });
  felt.addEventListener("animationend", (event) => {
    const card = event.target;
    if (event.animationName !== "casino-deal" || !audibleDeals.get(card)) return;
    audibleDeals.delete(card);
    if (visible && !document.hidden && card.isConnected) window.GameAudio?.play("cards.place");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      audioState = undefined;
      audibleDeals = new WeakMap();
    }
  });
  motion.addEventListener("change", (event) => {
    if (event.matches) audibleDeals = new WeakMap();
  });

  function animateDeal(cards, audible) {
    if (!visible || document.hidden) return 0;
    if (!cards.length) return 0;
    if (motion.matches || globalThis.gameReduced || state?.table?.fast) {
      if (audible) {
        window.GameAudio?.play("cards.deal");
        window.GameAudio?.play("cards.place", 25);
      }
      return 25;
    }
    const origin = deck.getBoundingClientRect();
    const destinations = cards.map((card) => card.getBoundingClientRect());
    const stagger = Math.min(90, 650 / Math.max(1, cards.length - 1));
    cards.forEach((card, index) => {
      const target = destinations[index];
      card.style.setProperty("--casino-deal-x", `${origin.left - target.left + (origin.width - target.width) / 2}px`);
      card.style.setProperty("--casino-deal-y", `${origin.top - target.top + (origin.height - target.height) / 2}px`);
      card.style.setProperty("--casino-deal-delay", `${index * stagger}ms`);
      if (audible) audibleDeals.set(card, false);
      card.classList.add("casino-card--dealt");
    });
    return (cards.length - 1) * stagger + 320; // casino-deal duration
  }

  function renderTable(table, previous, action, audible) {
    const tableData = { ...table };
    delete tableData.remaining_ms;
    const key = table ? JSON.stringify(tableData) : state ? mode : "loading";
    if (key === tableKey) return 0;
    tableKey = key;
    board.replaceChildren();
    seats.replaceChildren();
    results.replaceChildren();
    results.hidden = true;
    last.hidden = true;
    boardTop.replaceChildren(deck);
    if (table && table.status !== "lobby") {
      boardTop.prepend(node("p", `Банк · ${amount(table.pot)}`, "poker-pot"));
    }
    board.append(boardTop);
    const priorTable = previous?.table;
    const newHand = table && table.status !== "lobby" && (action === "solo_start" ||
      (priorTable?.id === table.id && priorTable.status === "lobby"));
    const continuing = table && priorTable?.id === table.id && priorTable.status === "playing";
    const boardStart = newHand ? 0 : continuing ? priorTable.board.length : Infinity;
    const boardDeals = [];
    const holeDeals = [];
    board.append(makeCards(Array.from({ length: 5 }, (_, i) => table?.board?.[i]), {
      community: true,
      queueDeal(card, index) {
        if (index >= boardStart) boardDeals.push(card);
      },
    }));
    if (!table) {
      status.textContent = state ? (mode === "online" ? "Свободный стол" : "Против ботов") : "Загрузка…";
      return 0;
    }

    switch (table.status) {
      case "lobby":
        status.textContent = `Набор игроков · ${table.seats.length} из ${state.max_seats}`;
        break;
      case "playing":
        status.textContent = table.actor === table.you ? `${streets[table.street]} · Ваш ход`
          : `${streets[table.street]} · Ходит ${table.seats[table.actor].name}`;
        break;
      case "finished":
        status.textContent = table.pots?.some((pot) => pot.winners.length > 1)
          ? "Раздача завершена · Банк разделён" : "Раздача завершена";
        break;
    }

    if (table.last_action) {
      const action = table.last_action;
      const chips = action.amount ? ` · ${amount(action.amount)}` : "";
      last.hidden = false;
      last.textContent = `${table.seats[action.seat].name} · ${moves[action.kind]}${chips}${action.timed_out ? " по таймеру" : ""}`;
    }

    table.seats.forEach((seat, i) => {
      const player = node("section", "", "casino-seat poker-seat");
      const own = table.you === i;
      const active = table.actor === i;
      const offset = (i - (table.you ?? 0) + table.seats.length) % table.seats.length;
      player.dataset.position = String(Math.round(offset * 10 / table.seats.length));
      player.classList.toggle("casino-seat--own", own);
      player.classList.toggle("casino-seat--active", active);
      const identity = node("div", "", "game-player-identity");
      if (avatars) identity.append(avatars.image(seat.id, seat.name, active));
      identity.append(node("h3", seat.name + (own ? " (вы)" : "")));
      player.append(identity);
      const chips = mode === "solo" && state.big_blind===10 ? "фишек" : "монет";
      const stack = table.status === "finished" && mode === "online" ? "Выплата" : "Стек";
      player.append(node("p", `${stack} ${amount(seat.stack)} ${chips}`, "casino-seat-stack"));
      if (seat.cards || (!own && table.status === "playing" && !seat.folded)) {
        // Deal clockwise from the next seat after the dealer, one card per pass.
        const order = (i - table.dealer - 1 + table.seats.length) % table.seats.length;
        player.append(makeCards(seat.cards, {
          count: 2,
          queueDeal: newHand ? (card, index) => {
            holeDeals[index * table.seats.length + order] = card;
          } : undefined,
        }));
      }
      const details = [];
      if (table.status === "lobby" && i === 0) details.push("Создатель стола");
      if (table.dealer === i) details.push("Баттон");
      if (table.small_blind_seat === i) details.push("Малый блайнд");
      if (table.big_blind_seat === i) details.push("Большой блайнд");
      if (seat.folded) details.push("Пас");
      if (seat.all_in) details.push("Олл-ин");
      if (table.actor === i) details.push("Ходит");
      if (table.status !== "finished" && seat.street_bet) details.push(`Ставка ${amount(seat.street_bet)}`);
      if (seat.rank !== null) details.push(rankName(seat, table.board));
      if (seat.won) details.push(`Выигрыш ${amount(seat.won)}`);
      if (seat.returned) details.push(`Возврат ${amount(seat.returned)}`);
      if (details.length) player.append(node("p", details.join(" · "), "casino-seat-details"));
      seats.append(player);
    });
    if (table.pots?.length) {
      results.hidden = false;
      results.append(node("h2", "Результат"));
      for (const [i, pot] of table.pots.entries()) {
        const winners = pot.winners.map((winner) => table.seats[winner].name).join(", ");
        results.append(node("p", `${i === 0 ? "Основной банк" : `Побочный банк ${i}`} · ${amount(pot.amount)} · ${winners}`));
      }
    }
    if (mode==="solo") {
      const a=table.last_action;
      const lines={fold:"Я пас.",check:"Посмотрим следующую карту.",call:"Уравниваю.",raise:"Поднимем ставки.",bet:"Открываю торги.",all_in:"Всё на стол!"};
      setText(talk,table.status==="finished" ? (table.seats.some(s=>s.rank>=6) ? "Малфоид · Редкая комбинация!" : "Малфоид · Банки распределены.") :
        a && table.seats[a.seat].bot ? table.seats[a.seat].name+" · "+lines[a.kind] : "Малфоид · Ходит "+table.seats[table.actor].name);
      if (table.status==="finished") {
        const me=table.seats[0];
        if (table.review?.length) results.append(review(table));
        results.append(node("p","Ваш результат · "+amount(me.won+me.returned-me.committed)+" · Комиссия стола "+amount(table.fee)));
      }
    }
    if (room?.active) return 0;
    return animateDeal([...holeDeals.filter(Boolean), ...boardDeals], audible);
  }

  function renderClock() {
    const table = state?.table;
    clock.hidden = mode === "solo" || table?.remaining_ms == null;
    if (clock.hidden) return;
    const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    const label = table.status === "lobby" ? "До закрытия лобби" : "До конца хода";
    setText(clock, `${label} · ${seconds} с`);
  }

  function render(previousState, action, audible) {
    const online = mode === "online";
    const table = state?.table;
    const lobby = table?.status === "lobby";
    const finished = table?.status === "finished";
    const seated = table?.you != null;
    const actions = table?.actions;
    const busy = Boolean(pendingAction);

    onlineTab.setAttribute("aria-pressed", String(online));
    soloTab.setAttribute("aria-pressed", String(!online));
    setText(account, Number.isFinite(state?.balance) ? amount(state.balance)+" монет" : "");
    const info = [];
    if (!online && table) {
      if (Number.isInteger(table.level) && levels[table.level]) info.push(levels[table.level]);
      if (Number.isFinite(state.big_blind)) info.push(state.big_blind===10 ? "Тренировка · без списаний" : "Монеты");
    }
    if ((online || table) && Number.isFinite(state?.small_blind) && Number.isFinite(state?.big_blind)) {
      info.push(`Блайнды ${amount(state.small_blind)}/${amount(state.big_blind)}`);
    }
    if (!online && Number.isFinite(state?.net)) info.push("Итог платных раздач с ботами · "+amount(state.net)+" монет");
    setText(tableInfo, info.join(" · "));
    tableInfo.hidden = !info.length;
    const dealDuration = renderTable(table, previousState, action, audible);
    renderClock();

    joinForm.hidden = !online || !state || (table && !finished && (!lobby || seated));
    const full = lobby && table.seats.length >= state.max_seats;
    buyIn.disabled = join.disabled = busy || full;
    if (online && state) {
      buyIn.placeholder = String(Math.max(100, state.min_buy_in));
      buyIn.title = `Взнос от ${amount(state.min_buy_in)} до ${amount(state.max_buy_in)} монет или «всё»`;
    }
    setText(join, full ? "Стол заполнен" : "Занять место");
    start.hidden = !online || !lobby || table.you !== 0;
    start.disabled = busy || !lobby || table.seats.length < 2;
    leave.hidden = !online || !lobby || !seated;
    leave.disabled = busy;
    setup.hidden = online || !state || !!table;
    chatter.hidden = online;
    talk.hidden = online || !table || chatter.getAttribute("aria-pressed")!=="true";
    cashOut.hidden = online || !finished;
    cashOut.disabled = busy;
    if (!cashOut.hidden) setText(cashOut, state.big_blind===10 ? "Завершить тренировку" : "Забрать "+amount(table.seats[0].stack)+" монет");
    nextHand.hidden = online || !finished || !table.can_continue;
    nextHand.disabled = busy;
    soloStart.disabled = busy;
    if (!setup.hidden) configure();
    lobbyControls.hidden = start.hidden && leave.hidden && nextHand.hidden && cashOut.hidden;

    handControls.hidden = !actions;
    fold.disabled = busy || !actions?.fold;
    check.hidden = !actions?.check;
    check.disabled = busy;
    call.hidden = !actions?.call;
    call.disabled = busy;
    if (actions?.call) setText(call, `Колл · ${amount(actions.call)}`);
    allIn.hidden = !actions?.all_in;
    allIn.disabled = busy;
    raiseForm.hidden = !actions?.raise;
    raiseInput.disabled = raise.disabled = busy;
    const nextRaiseKey = actions?.raise ? `${table.id}/${table.turn}` : null;
    if (nextRaiseKey && nextRaiseKey !== raiseKey) {
      raiseInput.min = actions.raise.min;
      raiseInput.max = actions.raise.max;
      raiseInput.value = String(actions.raise.min);
      setText(raise, actions.raise.opening ? "Поставить" : "Повысить");
    }
    raiseKey = nextRaiseKey;
    controls.hidden = joinForm.hidden && lobbyControls.hidden && handControls.hidden;

    previous.hidden = !online || !state?.previous;
    if (!previous.hidden) {
      const prior = state.previous;
      setText(previous, `Предыдущая раздача · В кошелёк начислено ${amount(prior.seats[prior.you].stack)} монет`);
    }
    if (!visible) return 0;
    return room?.update(state, false, !table?.fast && Boolean(previousState || action)) || dealDuration;
  }

  function confirmWagerAndGetResultSound(prior, next) {
    const table = next.table;
    const priorTable = prior.table;
    const sameHand = priorTable && table?.id === priorTable.id;
    // A new lobby can replace the finished hand between polls.
    const settled = sameHand ? table : next.previous;
    const sameSettledHand = priorTable && settled?.id === priorTable.id;
    const ownSeat = table?.seats[table.you];
    const buyInConfirmed = mode === "online" && table?.status === "lobby" &&
      ownSeat?.stack > 0 && (!sameHand || priorTable.you == null);
    const wagerConfirmed = priorTable?.status === "playing" && sameSettledHand &&
      settled.seats.some((seat, index) => seat.committed > priorTable.seats[index]?.committed);
    if (buyInConfirmed || wagerConfirmed) window.GameAudio?.play("cards.bet");

    const newSoloHand = mode === "solo" && !sameHand;
    const result = newSoloHand ? table : sameSettledHand && settled;
    if (result?.status !== "finished" || (!newSoloHand && priorTable.status === "finished")) return;
    const seat = result.seats[result.you];
    if (!seat || ![seat.won, seat.returned, seat.committed].every(Number.isFinite)) return;
    const net = seat.won + seat.returned - seat.committed;
    return net > 0 ? "round.win" : net < 0 ? "round.loss" : "round.push";
  }

  function receive(next, previousState, action) {
    const prior = audioState;
    // The first visible snapshot sets the baseline and does not replay past events.
    audioState = document.hidden ? undefined : next;
    const audible = Boolean(prior && audioState);
    state = next;remember(next.previous);remember(next.table);
    deadline = performance.now() + (state.table?.remaining_ms || 0);
    const resultSound = audible && confirmWagerAndGetResultSound(prior, next);
    const table = next.table;
    const priorTable = prior?.table;
    const reveal = audible && priorTable?.status === "playing" && table?.id === priorTable.id &&
      priorTable.seats.some((seat, index) => index !== priorTable.you && !seat.cards &&
        !seat.folded && table.seats[index]?.cards);
    const dealDuration = render(previousState, action, audible);
    if (reveal && !room?.active) window.GameAudio?.play("cards.flip");
    if (resultSound) window.GameAudio?.play(resultSound, dealDuration || reveal ? dealDuration + 40 : 0);
  }

  async function poll() {
    if (!visible || pendingPoll || pendingAction) return;
    const gen = generation;
    const token = {};
    pendingPoll = token;
    try {
      const next = await request("state", { mode });
      if (!visible || gen !== generation || pendingPoll !== token) return;
      const previousState = pollError ? undefined : state;
      if (pollError) setText(feedback, "");
      pollError = false;
      receive(next, previousState);
    } catch (error) {
      if (!visible || gen !== generation || pendingPoll !== token) return;
      pollError = true;
      setText(feedback, error.message || "Не удалось обновить стол.");
    } finally {
      if (pendingPoll === token) pendingPoll = null;
    }
  }

  async function act(action, extra = {}) {
    if (!visible || !state || pendingAction) return;
    const gen = generation;
    const token = {};
    const previousState = pollError ? undefined : state;
    pendingAction = token;
    pendingPoll = null;
    pollError = false;
    setText(feedback, "");
    render();
    try {
      const table = state.table;
      const next = await request(action, { mode, table_id: table?.id ?? null, turn: table?.turn, ...extra });
      if (visible && gen === generation) receive(next, previousState, action);
    } catch (error) {
      if (visible && gen === generation) setText(feedback, error.message || "Не удалось выполнить ход.");
    } finally {
      if (pendingAction === token) {
        pendingAction = null;
        if (visible && gen === generation) {
          render();
          poll();
        }
      }
    }
  }

  joinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    act("join", { bet: buyIn.value.trim() });
  });
  raiseForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (Number.isSafeInteger(raiseInput.valueAsNumber)) act("raise", { amount: raiseInput.valueAsNumber });
  });

  function reset() {
    generation++;
    audioState = undefined;
    audibleDeals = new WeakMap();
    pendingPoll = null;
    pendingAction = null;
    pollError = false;
    state = undefined;
    tableKey = null;
    setText(feedback, "");
  }

  function select(next) {
    if (mode === next) return;
    window.GameAudio?.stopGame?.();
    mode = next;
    reset();
    render();
    poll();
  }

  return {
    show(launch) {
      if (visible) return;
      if (launch?.mode === "online" || launch?.mode === "solo") mode = launch.mode;
      visible = true;
      render();
      poll();
      timer = setInterval(() => {
        renderClock();
        room?.tick();
        poll();
      }, 1000);
    },
    hide() {
      room?.hide();
      visible = false;
      clearInterval(timer);
      avatars?.clear();
      reset();
    },
  };
};
