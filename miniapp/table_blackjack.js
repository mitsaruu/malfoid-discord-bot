(window.CasinoGames ||= {}).blackjack = function ({ root, request, avatar }) {
  const amounts = new Intl.NumberFormat("ru");
  const outcomes = {
    blackjack: "Блэкджек",
    win: "Победа",
    push: "Ничья",
    bust: "Перебор",
    loss: "Проигрыш",
  };
  const suits = { "♥": "hearts", "♦": "diamonds", "♠": "spades", "♣": "clubs" };
  const moveLabels = { hit: "Ещё карту", stand: "Хватит", double: "Удвоить", split: "Разделить" };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const avatars = window.createGameAvatars?.(avatar);
  const turnDuration = 225; // casino-turn-card duration
  let mode = "online";
  let visible = false;
  let serial = 0;
  let timer;
  let snapshot = null;
  let handsKey;
  let busy = false;
  let syncError = "";
  let actionError = "";
  let audioSnapshot;
  let audibleCards = new WeakMap();

  function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  function button(text, onClick, primary = false) {
    const control = element("button", text, primary ? "casino-button" : "");
    control.type = "button";
    control.addEventListener("click", onClick);
    return control;
  }

  const solo = button("Один на один", () => selectMode("solo"));
  const online = button("Стол сервера", () => selectMode("online"));
  const modes = element("div", "", "casino-toolbar casino-modes");
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "Режим блэкджека");

  const practice=button("Тренировка",()=>selectMode("practice"))
  modes.append(solo, online,practice);
  const number=element("select")
  number.setAttribute("aria-label","Рук в тренировке")
  for(let i=1;i<=4;i++){const opt=element("option",i===1?"1 рука":i+" руки");opt.value=String(i);number.append(opt)}
  number.value="1"; number.hidden=true; modes.append(number)
  let practiceRound=0,shoe=[],local=null,drawIndex=0,up=[]
  function training(action,fields={}){
    const total=cards=>{
      let n=0,a=0
      for(const c of cards){const v=c.slice(0,-1);if(v==="A")a++;n+=v==="A"?11:Number(v)||10}
      while(n>21&&a-->0)n-=10
      return n
    }
    const natural=h=>!h.split&&h.cards.length===2&&total(h.cards)===21
    if(action==="join"){
      const bet=Number(fields.bet)
      if(!Number.isSafeInteger(bet)||bet<1||bet>10000)throw Error("Учебная ставка от 1 до 10 000")
      shoe=[..."♠♥♦♣"].flatMap(s=>"2 3 4 5 6 7 8 9 10 J Q K A".split(" ").map(v=>v+s))
      for(let i=51;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shoe[i],shoe[j]]=[shoe[j],shoe[i]]}
      up=[shoe.pop(),shoe.pop()]
      const hands=Array.from({length:Number(number.value)||1},()=>({cards:[shoe.pop(),shoe.pop()],bet}))
      local={id:"training-"+(++practiceRound),players:[{id:"local",name:"Тренировка",hands,bet}],phase:"playing"}
      drawIndex=total(up)===21?hands.length:0
    }
    let actions=["join"]
    if(local?.phase==="playing"){
      const hands=local.players[0].hands,h=hands[drawIndex]
      if(action==="split"){
        const c=h.cards.pop();h.split=true;h.cards.push(shoe.pop())
        hands.splice(drawIndex+1,0,{cards:[c,shoe.pop()],bet:h.bet,split:true})
        // Split aces get one card each. Continue with any unrelated hands.
        if(c.slice(0,-1)==="A")drawIndex+=2
      }
      if(action==="hit"||action==="double")h.cards.push(shoe.pop())
      if(action==="double")h.bet*=2
      if(action==="stand"||action==="double")drawIndex++
      while(hands[drawIndex]&&total(hands[drawIndex].cards)>=21)drawIndex++
      const current=hands[drawIndex]
      if(current){
        actions=["hit","stand"]
        if(current.cards.length===2){
          actions.push("double")
          if(hands.length<4&&current.cards[0].slice(0,-1)===current.cards[1].slice(0,-1))actions.push("split")
        }
      }else{
        while(total(up)<17)up.push(shoe.pop())
        local.phase="result"
      }
      local.current_user=current?"local":null
      local.dealer={cards:current?[up[0],null]:up,total:total(current?up.slice(0,1):up)}
      for(const p of hands){
        p.active=p===current;p.total=total(p.cards)
        if(!current){
          const d=total(up),bj=natural({cards:up})
          p.outcome=p.total>21?"bust":natural(p)?(bj?"push":"blackjack"):bj?"loss":d>21||p.total>d?"win":p.total===d?"push":"loss"
          p.payout=p.bet*({blackjack:2.5,win:2,push:1}[p.outcome]||0)
        }
      }
    }
    return JSON.parse(JSON.stringify({user_id:"local",balance:10000,min_bet:1,max_bet:10000,table:local,actions}))
  }

  const dock = element("section", "", "casino-panel casino-dock");
  const wallet = element("p", "", "casino-balance");
  const header = element("header", "", "casino-header");
  header.append(element("h1", "Блэкджек"), wallet);
  const status = element("p");
  const remaining = element("p", "", "casino-timer");
  const tableStatus = element("header", "", "casino-table-status");
  tableStatus.append(status, remaining);
  const feedback = element("p", "", "casino-feedback");
  feedback.setAttribute("role", "status");

  const betForm = element("form", "", "casino-toolbar");
  const label = element("label");
  const stakeLabel = element("span", "Ставка в монетах");
  let coinStake = "", practiceStake = "100";
  const bet = element("input");
  bet.type = "number";
  bet.step = "1";
  bet.required = true;
  bet.inputMode = "numeric";
  label.append(stakeLabel, bet);
  const allIn = button("Максимум", () => {
    bet.value = String(Math.min(snapshot.balance, snapshot.max_bet));
    bet.focus();
  });
  const join = element("button", "Занять место", "casino-button");
  join.type = "submit";
  betForm.append(label, allIn, join);
  betForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void submit("join", { bet: bet.value });
  });

  const lobbyActions = element("div", "", "casino-toolbar");
  const start = button("Начать раздачу", () => submit("start"), true);
  const leave = button("Выйти и вернуть ставку", () => submit("leave"));
  lobbyActions.append(start, leave);

  const dealer = element("section", "", "blackjack-dealer");
  const dealerTop = element("div", "", "blackjack-dealer-top");
  const deck = element("span", "", "casino-deck");
  deck.setAttribute("aria-hidden", "true");
  dealerTop.append(element("h2", "Дилер"), deck);
  const dealerCards = element("div", "", "blackjack-dealer-cards");
  const emptyHand = element("div", "", "casino-cards");
  emptyHand.setAttribute("aria-hidden", "true");
  emptyHand.append(element("span", "", "casino-card casino-card--empty"),
    element("span", "", "casino-card casino-card--empty"));
  dealer.append(dealerTop, dealerCards);
  const moveBar = element("div", "", "casino-toolbar");
  moveBar.setAttribute("role", "group");
  moveBar.setAttribute("aria-label", "Действия с рукой");
  const moves = Object.entries(moveLabels).map(([action, label]) => {
    const control = button(label, () => submit(action), action === "hit");
    moveBar.append(control);
    return { action, control };
  });
  const players = element("div", "", "blackjack-players");
  const felt = element("section", "", "blackjack-felt");
  felt.append(tableStatus, dealer, players);
  dock.append(betForm, lobbyActions, moveBar);
  const rules = element("details", "", "casino-panel");
  rules.append(
    element("summary", "Правила блэкджека"),
    element("p", "Цель — набрать больше очков, чем дилер, не превысив 21. Туз стоит 1 или 11, картинки — 10. Дилер берёт карты до 17 и останавливается на любом 17."),
    element("p", "Победа приносит прибыль в размере ставки. Блэкджек с первых двух карт приносит 3:2 с округлением вниз до целой монеты. При ничьей ставка возвращается."),
    element("p", "Две карты одной стоимости можно разделить на две руки с одинаковыми ставками, всего до четырёх рук. Разделённым тузам дают по одной карте. Удвоение на двух картах добавляет ещё одну карту и завершает руку."),
    element("p", "Стол сервера вмещает от 2 до 7 игроков. Если раздача не началась вовремя, ставки возвращаются. Когда время хода истекает, игрок останавливается на всех своих руках."),
  );
  const trainingIntro = element("section", "", "dealerPoster46");
  trainingIntro.append(element("small", "MALFOID   /   BLACKJACK"), element("h2", "Тренировка"),
    element("span", "От 1 до 4 рук · учебные очки без списаний и наград"));
  root.replaceChildren(header, modes, trainingIntro, felt, dock, feedback, rules);
  const room = window.malfoidDealer?.({root, avatars, game: "blackjack", table: felt, controls: dock, modes, status, clock: remaining });

  felt.addEventListener("animationstart", (event) => {
    const card = event.target;
    if (!visible || document.hidden || !card.isConnected) return;
    if (event.animationName === "casino-deal" && audibleCards.get(card) === "dealing") {
      audibleCards.set(card, "landing");
      window.GameAudio?.play("cards.deal");
    } else if (event.animationName === "casino-turn-card" && audibleCards.get(card) === "turning") {
      audibleCards.delete(card);
      window.GameAudio?.play("cards.flip", turnDuration / 2);
    }
  });
  felt.addEventListener("animationend", (event) => {
    const card = event.target;
    if (event.animationName !== "casino-deal" || audibleCards.get(card) !== "landing") return;
    audibleCards.delete(card);
    if (visible && !document.hidden && card.isConnected) window.GameAudio?.play("cards.place");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      audioSnapshot = undefined;
      audibleCards = new WeakMap();
    }
  });
  motion.addEventListener("change", (event) => {
    if (event.matches) audibleCards = new WeakMap();
  });

  function cardsFor(hand, prepareCard) {
    const display = element("div", "", "casino-cards");
    for (const [index, card] of hand.cards.entries()) {
      const chip = element("span", card ?? "", "casino-card");
      if (card === null) {
        chip.classList.add("casino-card--back");
        chip.setAttribute("role", "img");
        chip.setAttribute("aria-label", "Закрытая карта");
      } else {
        chip.dataset.suit = suits[card.slice(-1)];
      }
      prepareCard(chip, index, card);
      display.append(chip);
    }
    return display;
  }

  function playerPanel(player, table, user, priorPlayer, queueDeal) {
    const section = element("section", "", "casino-seat blackjack-seat");
    const active = player.hands.some((hand) => hand.active);
    section.classList.toggle("casino-seat--own", player.id === user);
    section.classList.toggle("casino-seat--active", active);
    const identity = element("div", "", "game-player-identity");
    if (avatars) identity.append(avatars.image(player.id, player.name, active));
    identity.append(element("h3", player.id === user ? player.name + " (вы)" : player.name));
    section.append(identity);
    if (table.phase === "lobby") {
      section.append(element("p", "Ставка " + amounts.format(player.bet) + " • " +
        (player.id === table.host_id ? "Открывает раздачу" : "Готов к раздаче")));
    }
    const priorHands = priorPlayer?.hands ?? [];
    const priorLengths = priorHands.map((hand) => hand.cards.length);
    if (player.hands.length === priorHands.length + 1) {
      const activeIndex = priorHands.findIndex((hand) => hand.active);
      const cards = priorHands[activeIndex]?.cards;
      if (cards?.length === 2 && player.hands[activeIndex].cards[0] === cards[0] &&
          player.hands[activeIndex + 1].cards[0] === cards[1]) {
        priorLengths.splice(activeIndex, 1, 1, 1);
      }
    }
    const split = priorLengths.length > 0 && priorLengths.length < player.hands.length;
    const heldCards = new Map();
    if (split) {
      // When a poll skips the split turn, reserve the carried first cards
      // before matching the rest of the hand against the previous snapshot.
      for (const hand of priorHands) {
        for (const card of hand.cards) heldCards.set(card, (heldCards.get(card) ?? 0) + 1);
      }
      for (const { cards: [first] } of player.hands) {
        heldCards.set(first, (heldCards.get(first) ?? 0) - 1);
      }
    }
    player.hands.forEach((hand, index) => {
      const handPanel = element("div", "", "blackjack-hand");
      handPanel.classList.toggle("blackjack-hand--active", hand.active);
      const title = player.hands.length > 1 ? "Рука " + (index + 1) + " · " : "";
      const active = hand.active ? " • Ход на этой руке" : "";
      handPanel.append(element("p", title + "Очки " + hand.total + " • Ставка " + amounts.format(hand.bet) + active));
      handPanel.append(cardsFor(hand, (chip, cardIndex, card) => {
        if (!queueDeal) return;
        if (split) {
          if (cardIndex === 0) return;
          const held = heldCards.get(card) ?? 0;
          if (held > 0) {
            heldCards.set(card, held - 1);
            return;
          }
        } else if (cardIndex < (priorLengths[index] ?? 0)) return;
        queueDeal(chip, cardIndex);
      }));
      if (hand.outcome) {
        const net = hand.payout - hand.bet;
        const result = net > 0 ? "+" + amounts.format(net) : amounts.format(net);
        handPanel.append(element("p", outcomes[hand.outcome] + " • " + result, "casino-feedback"));
      }
      section.append(handPanel);
    });
    return section;
  }

  function playInstantDeal(delay) {
    window.GameAudio?.play("cards.deal", delay);
    window.GameAudio?.play("cards.place", delay + 25);
    return delay + 25;
  }

  function animateDeal(cards, turned, playerDraws, audible) {
    if ((!cards.length && !turned) || !visible || document.hidden) return 0;
    if (motion.matches || globalThis.gameReduced) {
      if (!audible) return 0;
      if (!turned) return playInstantDeal(0);
      const flipDelay = playerDraws ? playInstantDeal(0) + 25 : 0;
      window.GameAudio?.play("cards.flip", flipDelay);
      return cards.length > playerDraws ? playInstantDeal(flipDelay + 35) : flipDelay + 25;
    }
    const stagger = Math.min(90, 650 / Math.max(1, cards.length - 1));
    const turnDelay = playerDraws ? (playerDraws - 1) * stagger + 180 : 0;
    let finish = 0;
    if (turned) {
      turned.style.setProperty("--casino-deal-delay", `${turnDelay}ms`);
      if (audible) audibleCards.set(turned, "turning");
      turned.classList.add("casino-card--turned");
      finish = turnDelay + turnDuration;
    }
    if (!cards.length) return finish;
    const origin = deck.getBoundingClientRect();
    const destinations = cards.map((card) => card.getBoundingClientRect());
    cards.forEach((card, index) => {
      const target = destinations[index];
      const delay = turned && index >= playerDraws ? turnDelay + 145 + (index - playerDraws) * stagger : index * stagger;
      card.style.setProperty("--casino-deal-x", `${origin.left - target.left + (origin.width - target.width) / 2}px`);
      card.style.setProperty("--casino-deal-y", `${origin.top - target.top + (origin.height - target.height) / 2}px`);
      card.style.setProperty("--casino-deal-delay", `${delay}ms`);
      if (audible) audibleCards.set(card, "dealing");
      card.classList.add("casino-card--dealt");
      finish = Math.max(finish, delay + 320); // casino-deal duration
    });
    return finish;
  }

  function renderHands(table, you, ownSeat, previous, action, audible) {
    const key = table ? JSON.stringify([table.id, table.phase, table.host_id, table.dealer, table.players, you]) : "";
    if (key === handsKey) return 0;
    handsKey = key;
    const prior = table && previous?.table?.id === table.id ? previous.table : null;
    const opening = table?.dealer && (prior?.phase === "lobby" || (mode !== "online" && action === "join" && previous && !prior));
    const continuing = prior?.phase === "playing";
    const passes = [[], []];
    const playerDeals = [];
    const dealerDeals = [];
    let turned;

    // Collect cards in server seat order before putting the local seat first on screen.
    const queuePlayer = opening ? (card, index) => (passes[index] ?? playerDeals).push(card)
      : continuing ? (card) => playerDeals.push(card) : undefined;
    const panels = (table?.players ?? []).map((player) => playerPanel(
      player, table, you, prior?.players.find((seat) => seat.id === player.id), queuePlayer,
    ));
    if (ownSeat && table.phase !== "lobby") {
      const [ownPanel] = panels.splice(table.players.indexOf(ownSeat), 1);
      panels.unshift(ownPanel);
    }
    players.replaceChildren(...panels);

    if (table?.dealer) {
      const priorCards = prior?.dealer?.cards ?? [];
      dealerCards.replaceChildren(cardsFor(table.dealer, (chip, index, card) => {
        if (opening && index < 2) passes[index].push(chip);
        else if ((opening || continuing) && index >= priorCards.length) dealerDeals.push(chip);
        else if (continuing && priorCards[index] === null && card !== null) turned = chip;
      }), element("p", "Очки " + table.dealer.total));
    } else {
      dealerCards.replaceChildren(emptyHand);
    }

    if (room?.active) return 0;
    return animateDeal([...passes.flat(), ...playerDeals, ...dealerDeals], turned, playerDeals.length, audible);
  }

  function statusText(table, you, seated) {
    if (!snapshot) return syncError ? "Состояние стола недоступно." : "Загрузка стола…";
    if (!table) return mode !== "online" ? "Сыграйте против дилера." : "Стол свободен.";
    if (table.phase === "refunding") return "Возвращаем ставки. Игра продолжится, когда кошелёк будет доступен.";
    if (table.refunded) return "Раздача отменена. Ставки возвращены.";
    if (table.phase === "result") return "Раздача завершена.";
    if (table.phase === "lobby") {
      const seats = table.players.length + " из " + snapshot.max_players;
      if (seated && table.host_id !== you) return "Ждём начала раздачи • " + seats;
      if (table.players.length < 2) return "Для начала нужны два игрока • " + seats;
      return "Игроки за столом • " + seats;
    }
    if (table.current_user === you) return "Ваш ход.";
    const current = table.players.find((player) => player.id === table.current_user);
    return current ? "Ходит " + current.name : "Ход дилера.";
  }

  function render(previous, action, audible) {
    const table = snapshot?.table;
    const you = snapshot?.user_id;
    const actions = snapshot?.actions ?? [];
    const ownSeat = table?.players.find((player) => player.id === you);
    const editable = Boolean(snapshot && !syncError && !busy);
    const canBet = snapshot && (!table || table.refunded ||
      (mode !== "online" && table.phase === "result") ||
      (table.phase === "lobby" && !ownSeat && table.players.length < snapshot.max_players));
    solo.setAttribute("aria-pressed", String(mode === "solo"));
    practice.setAttribute("aria-pressed",String(mode==="practice")); practice.disabled=busy;
    online.setAttribute("aria-pressed", String(mode === "online"));
    solo.disabled = busy;
    online.disabled = busy;
    wallet.textContent = snapshot ? "Баланс " + amounts.format(snapshot.balance) + " монет" : "";
    const trainingMode = mode === "practice";
    wallet.classList.toggle("trainingNotice46",trainingMode);
    number.hidden = !trainingMode || !canBet;
    trainingIntro.hidden = !trainingMode || !canBet || !!table;
    stakeLabel.textContent = trainingMode ? "Учебные очки на руку" : "Ставка в монетах";
    allIn.hidden = trainingMode;
    if (trainingMode) wallet.textContent = "Учебные очки · без списаний";
    status.textContent = statusText(table, you, ownSeat);
    const seconds = Math.ceil((table?.remaining_ms ?? 0) / 1000);
    remaining.textContent = ({
      lobby: "До закрытия лобби ",
      playing: "До конца хода ",
      result: mode === "online" && !table?.refunded ? "До открытия нового стола " : "",
    })[table?.phase] || "";
    remaining.hidden = mode==="practice"||!remaining.textContent;
    if (!remaining.hidden) remaining.append(seconds + " с");
    const message = actionError || syncError || (canBet && !actions.includes("join") ? "В кошельке меньше минимальной ставки." : "");
    if (feedback.textContent !== message) feedback.textContent = message;
    betForm.hidden = !canBet;
    if (canBet) {
      bet.min = String(snapshot.min_bet);
      bet.max = String(Math.min(snapshot.balance, snapshot.max_bet));
      if (!bet.value) bet.value = bet.min;
      join.textContent = trainingMode && !table ? "Начать тренировку" :
        mode !== "online" ? "Сдать карты" : (table?.phase === "lobby" ? "Занять место" : "Открыть стол");
      bet.disabled = allIn.disabled = join.disabled = !editable || !actions.includes("join");
    }
    lobbyActions.hidden = table?.phase !== "lobby" || !ownSeat;
    start.hidden = table?.host_id !== you;
    start.disabled = !editable || !actions.includes("start");
    leave.disabled = !editable || !actions.includes("leave");
    moveBar.hidden = table?.phase !== "playing" || !ownSeat;
    dock.hidden = betForm.hidden && lobbyActions.hidden && moveBar.hidden;
    for (const { action, control } of moves) control.disabled = !editable || !actions.includes(action);
    const duration = renderHands(table, you, ownSeat, previous, action, audible);
    if (!visible) return 0;
    return room?.update(snapshot, mode !== "online", Boolean(previous || action)) || duration;
  }

  function confirmWagerAndGetResultSound(prior) {
    const table = snapshot.table;
    if (!table || table.refunded || table.phase === "refunding") return;
    const sameRound = prior.table?.id === table.id;
    const ownSeat = table.players.find((player) => player.id === snapshot.user_id);
    const priorOwnSeat = sameRound && prior.table.players.some((player) => player.id === snapshot.user_id);
    const newSoloRound = mode !== "online" && !sameRound;
    const joinConfirmed = ownSeat?.bet > 0 && !priorOwnSeat && (table.phase === "lobby" || newSoloRound);
    // Double and split add to the total at risk even when the response pays out.
    const totalBet = (player) => player?.hands.reduce((sum, hand) => sum + hand.bet, 0);
    const wagerConfirmed = sameRound && prior.table.phase === "playing" &&
      table.players.some((player) => totalBet(player) >
        totalBet(prior.table.players.find((seat) => seat.id === player.id)));
    if (joinConfirmed || wagerConfirmed) window.GameAudio?.play("cards.bet");

    const justSettled = sameRound ? prior.table.phase === "playing" || prior.table.phase === "lobby"
      : newSoloRound;
    if (table.phase !== "result" || !justSettled || !ownSeat?.hands.length ||
        !ownSeat.hands.every((hand) => hand.outcome && Number.isFinite(hand.payout) && Number.isFinite(hand.bet))) return;
    const net = ownSeat.hands.reduce((sum, hand) => sum + hand.payout - hand.bet, 0);
    return net > 0 ? "round.win" : net < 0 ? "round.loss" : "round.push";
  }

  function renderResponse(previous, action) {
    const prior = audioSnapshot;
    // The first visible snapshot sets the baseline and does not replay past events.
    audioSnapshot = document.hidden ? undefined : snapshot;
    const audible = Boolean(prior && audioSnapshot);
    const resultSound = audible && confirmWagerAndGetResultSound(prior);
    const dealDuration = render(previous, action, audible);
    // Recoveries render without motion, but the displayed dealer card can still turn face-up.
    const table = snapshot.table;
    const priorTable = prior?.table;
    const reveal = audible && !previous && priorTable?.id === table?.id &&
      priorTable?.dealer?.cards[1] === null && Boolean(table?.dealer?.cards[1]);
    if (reveal && !room?.active) window.GameAudio?.play("cards.flip");
    if (resultSound) window.GameAudio?.play(resultSound, dealDuration || reveal ? dealDuration + 40 : 0);
  }

  function accept(data) {
    if (typeof data?.user_id !== "string" || !Number.isFinite(data.balance) || !Array.isArray(data.actions) ||
        (data.table !== null && !Array.isArray(data.table?.players))) {
      throw new Error("Сервер вернул неполные данные стола.");
    }
    const previous = syncError ? null : snapshot;
    snapshot = data;
    syncError = "";
    return previous;
  }

  async function refresh() {
    if (!visible || busy) return;
    clearTimeout(timer);
    const token = ++serial;
    let previous;
    try {
      const data = mode==="practice"?training("state"):await request("state", { mode });
      if (token === serial) previous = accept(data);
    } catch (error) {
      if (token === serial) syncError = error.message || "Не удалось обновить стол.";
    } finally {
      if (visible && token === serial) {
        if (previous !== undefined) renderResponse(previous);
        else render();
        timer = setTimeout(refresh, snapshot?.table ? 1000 : 1900);
      }
    }
  }

  async function submit(action, fields = {}) {
    if (!visible || busy || syncError || !snapshot?.actions.includes(action)) return;
    clearTimeout(timer);
    const token = ++serial;
    const table = snapshot.table;
    let previous;
    busy = true;
    actionError = "";
    render();
    try {
      const data = mode==="practice"?training(action,fields):await request(action, { ...fields, mode, round: table?.id ?? null, turn: table?.turn });
      if (token === serial) previous = accept(data);
    } catch (error) {
      if (token === serial) actionError = error.message || "Не удалось выполнить действие.";
    } finally {
      busy = false;
      if (visible) {
        if (previous !== undefined && token === serial) renderResponse(previous, action);
        else render();
        void refresh();
      }
    }
  }

  function changeMode(next) {
    if (mode === "practice") practiceStake = bet.value || "100";
    else coinStake = bet.value;
    bet.value = next === "practice" ? practiceStake : coinStake;
    local = null;
    mode = next;
  }

  function selectMode(next) {
    if (mode === next) return;
    window.GameAudio?.stopGame?.();
    audioSnapshot = undefined;
    audibleCards = new WeakMap();
    changeMode(next);
    snapshot = null;
    syncError = actionError = "";
    render();
    void refresh();
  }

  return {
    show(launch) {
      if (visible) return;
      if (launch?.mode === "online" || launch?.mode === "solo") changeMode(launch.mode);
      visible = true;
      snapshot = null;
      syncError = actionError = "";
      render();
      void refresh();
    },
    hide() {
      room?.hide();
      visible = false;
      avatars?.clear();
      audioSnapshot = undefined;
      audibleCards = new WeakMap();
      serial++;
      clearTimeout(timer);
    },
  };
};
