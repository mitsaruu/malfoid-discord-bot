(window.CasinoGames ||= {}).roulette = function ({ root, request, avatar }) {
  const wheelOrder = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const red = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const tone = (number) => number === 0 ? "green" : red.has(number) ? "red" : "black";
  const colors = { green: "#247f51", red: "#ad3545", black: "#282b36" };
  const colorNames = { green: "Зеро", red: "Красное", black: "Чёрное" };
  const format = new Intl.NumberFormat("ru");
  const signed = new Intl.NumberFormat("ru", { signDisplay: "exceptZero" });
  const avatars = window.createGameAvatars?.(avatar);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const pocketAngle = 360 / wheelOrder.length;
  const launchRadius = 49;
  const trackRadius = 45.4;
  const pocketRadius = 34.2;
  const pocketInterval = 1000;
  const pollInterval = 800;
  const tickSpacing = 75;
  const outcomeDelay = 180;
  const launchAngle = pocketAngle * .65;
  const easeOut = (progress) => 1 - (1 - progress) ** 3;

  function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  const view = element("div", "", "roulette-view");
  const header = element("header", "", "roulette-header");
  const title = element("div");
  title.append(element("h1", "Рулетка"), element("p", "Общий стол сервера"));
  const wallet = element("strong", "", "roulette-wallet");
  header.append(title, wallet);

  const wheel = element("canvas", "", "roulette-wheel");
  wheel.width = wheel.height = 900;
  wheel.setAttribute("aria-hidden", "true");
  const ball = element("span", "", "roulette-ball");
  ball.setAttribute("aria-hidden", "true");
  ball.hidden = true;
  const wheelFrame = element("div", "", "roulette-wheel-frame");
  wheelFrame.append(wheel, ball);
  const resultNumber = element("strong", "—", "roulette-result-number");
  const resultLabel = element("span", "Ожидаем первый результат");
  const resultReadout = element("div", "", "roulette-readout");
  resultReadout.setAttribute("aria-live", "polite");
  resultReadout.append(resultNumber, resultLabel);
  const wheelPanel = element("div", "", "roulette-wheel-panel");
  wheelPanel.append(wheelFrame, resultReadout);

  const betsPanel = element("section", "", "roulette-bets-panel");
  const betsTitle = element("h2", "Ставки раунда");
  betsTitle.id = "roulette-bets-title";
  betsPanel.setAttribute("aria-labelledby", betsTitle.id);
  const betsEmpty = element("p", "Ставок пока нет", "roulette-bets-empty");
  const betsList = element("ul", "", "roulette-bets");
  betsPanel.append(betsTitle, betsEmpty, betsList);

  const table = element("section", "", "roulette-table");
  table.setAttribute("aria-label", "Стол ставок");
  const tableHeader = element("div", "", "roulette-table-header");
  const tableState = element("strong", "Загружаем стол…");
  const tableCount = element("p");
  const tableInfo = element("div");
  tableInfo.append(tableState, tableCount);
  const clock = element("time", "", "roulette-clock");
  tableHeader.append(tableInfo, clock);
  const board = element("div", "", "roulette-board");
  const cells = new Map();
  const labels = new Map();
  let selected = null;
  let visible = false;
  let pageSuspended = false;
  let generation = 0;
  let pollTimer;
  let tickTimer;
  let state = null;
  let phaseEndsAt = 0;
  let sending = false;
  let pending = null;
  let syncError = "";
  let feedbackText = "";
  let feedbackTone = "";
  let renderedResultKey;
  let renderedBetsKey;
  let renderedHistoryKey;
  let rotation = 0;
  let ballAngle = 0;
  let ballRadius = trackRadius;
  let animationFrame = null;
  let idle = null;
  let spin = null;
  let lastTickAt = -Infinity;

  function addCell(key, label, column, row, mobileColumn, mobileRow, color = "", type = "group") {
    const control = element("button", label, "roulette-cell roulette-cell--" + type);
    control.type = "button";
    control.dataset.tone = color;
    control.style.setProperty("--column", column);
    control.style.setProperty("--row", row);
    control.style.setProperty("--mobile-column", mobileColumn);
    control.style.setProperty("--mobile-row", mobileRow);
    control.addEventListener("click", () => {
      if (control.disabled) return;
      selected = key;
      feedbackText = "";
      renderControls();
      renderFeedback();
    });
    labels.set(key, label);
    cells.set(key, control);
    board.append(control);
  }

  addCell("0", "0", "1", "1 / span 3", "1 / -1", "1", "green", "zero");
  for (let number = 1; number <= 36; number++) {
    const index = number - 1;
    addCell(String(number), String(number), String(2 + Math.floor(index / 3)), String(3 - index % 3),
      String(1 + index % 6), String(2 + Math.floor(index / 6)), tone(number), "number");
  }
  ["1st", "2nd", "3rd"].forEach((key, index) => {
    addCell(key, (index + 1) + "-я кол.", "14", String(3 - index), (1 + index * 2) + " / span 2", "8");
  });
  ["1-12", "13-24", "25-36"].forEach((key, index) => {
    addCell(key, key.replace("-", "–"), (2 + 4 * index) + " / span 4", "4", (1 + index * 2) + " / span 2", "9");
  });
  const outside = [
    ["1-18", "1–18"], ["even", "Чётное"], ["red", "Красное", "red"],
    ["black", "Чёрное", "black"], ["odd", "Нечётное"], ["19-36", "19–36"],
  ];
  outside.forEach(([key, label, color], index) => {
    addCell(key, label, (2 + 2 * index) + " / span 2", "5",
      (1 + (index % 3) * 2) + " / span 2", String(10 + Math.floor(index / 3)), color);
  });

  const form = element("form", "", "roulette-form");
  const amountLabel = element("label", "Ставка в монетах");
  const amount = element("input");
  amount.type = "text";
  amount.inputMode = "numeric";
  amount.maxLength = 12;
  amount.autocomplete = "off";
  amount.required = true;
  amountLabel.append(amount);
  const all = element("button", "Максимум", "roulette-secondary");
  all.type = "button";
  all.addEventListener("click", () => {
    amount.value = String(Math.min(state.balance, state.max_bet));
  });
  const submit = element("button", "Поставить", "roulette-submit");
  submit.type = "submit";
  const actions = element("div", "", "roulette-actions");
  actions.append(amountLabel, all, submit);
  const selection = element("p", "", "roulette-selection");
  form.append(selection, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitBet();
  });
  const feedback = element("p", "", "roulette-feedback");
  feedback.setAttribute("role", "status");
  const own = element("p", "", "roulette-own");
  table.append(tableHeader, board, form, feedback, own);

  const stage = element("div", "", "roulette-stage");
  stage.append(wheelPanel, table);
  const results = element("section", "", "roulette-panel");
  results.hidden = true;
  const resultsList = element("ul", "", "roulette-results");
  results.append(element("h2", "Итоги раунда"), resultsList);
  const rules = element("details", "", "roulette-panel");
  rules.append(
    element("summary", "Правила и выплаты"),
    element("p", "Ставки открыты 15 секунд. Затем колесо вращается, и после показа итогов сразу начинается новый раунд."),
    element("p", "Цвет, чётность и половина поля — ×2. Дюжина и колонка — ×3. Точное число — ×36."),
    element("p", "Выплаты включают поставленные монеты. При выпадении зеро выигрывают только ставки на 0."),
  );
  const main = element("div", "", "roulette-main");
  main.append(stage, results, rules);
  const history = element("section", "", "roulette-history");
  const historyTitle = element("h2", "Прошлые прокруты");
  historyTitle.id = "roulette-history-title";
  history.setAttribute("aria-labelledby", historyTitle.id);
  const historyEmpty = element("p", "Загружаем историю…", "roulette-history-empty");
  const historyList = element("ol", "", "roulette-history-list");
  historyList.setAttribute("role", "list");
  historyList.hidden = true;
  history.append(historyTitle, historyEmpty, historyList);
  const layout = element("div", "", "roulette-layout");
  layout.append(betsPanel, main, history);
  view.append(header, layout);
  root.replaceChildren(view);

  function drawWheel() {
    const ctx = wheel.getContext("2d");
    if (!ctx) return;
    const step = pocketAngle * Math.PI / 180;
    ctx.translate(450, 450);
    ctx.scale(1.5, 1.5);

    function disk(radius, color) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    }

    disk(294, "#362c25");
    disk(288, "#a7855e");
    disk(277, "#222521");
    disk(268, "#554a3c");
    disk(258, "#181d1b");
    wheelOrder.forEach((number, index) => {
      const angle = -Math.PI / 2 + index * step;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 251, angle - step / 2, angle + step / 2);
      ctx.closePath();
      ctx.fillStyle = colors[tone(number)];
      ctx.fill();
      ctx.strokeStyle = "#e3d3ae80";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.save();
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = "#fff6e8";
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(number, 0, -224);
      ctx.restore();
    });
    disk(194, "#ac8964");
    disk(191, "#222926");
    disk(170, "#78644f");
    const inner = ctx.createRadialGradient(0, -18, 9, 0, 0, 166);
    inner.addColorStop(0, "#725c43");
    inner.addColorStop(1, "#362f29");
    disk(167, inner);
    disk(56, "#312d26");
    disk(49, "#b09168");
    disk(40, "#4a3e30");
    disk(19, "#a7855e");
    disk(12, "#d5b68f");
  }
  drawWheel();

  function renderHistory() {
    if (!state) return;
    const rounds = state.history ?? [];
    const key = rounds[0]?.id ?? null;
    if (renderedHistoryKey === key) return;
    renderedHistoryKey = key;
    historyEmpty.hidden = rounds.length > 0;
    historyEmpty.textContent = "Прокрутов пока нет.";
    historyList.hidden = rounds.length === 0;
    historyList.replaceChildren(...rounds.map(({ number }) => {
      const color = tone(number);
      const row = element("li");
      const badge = element("strong", String(number), "roulette-history-number");
      badge.dataset.tone = color;
      row.append(badge, element("span", color === "green" ? "Зелёное" : colorNames[color]));
      return row;
    }));
  }

  function renderResult(result) {
    const phase = state?.round.phase;
    const key = result ? "result:" + result.id : phase;
    if (key === renderedResultKey) return;
    renderedResultKey = key;
    if (Number.isInteger(result?.number)) {
      const color = tone(result.number);
      resultNumber.textContent = result.number;
      resultNumber.dataset.tone = color;
      resultLabel.textContent = colorNames[color];
    } else {
      resultNumber.textContent = "—";
      delete resultNumber.dataset.tone;
      resultLabel.textContent = result ? "Ставки возвращены" :
        phase === "spinning" ? "Колесо вращается" : "Ожидаем результат";
    }
    results.hidden = !result?.players?.length;
    resultsList.replaceChildren(...(result?.players ?? []).map((player) => {
      const row = element("li");
      const net = element("strong", signed.format(player.net));
      net.dataset.net = player.net > 0 ? "win" : player.net < 0 ? "loss" : "even";
      row.append(element("span", player.name + (player.id === state?.user_id ? " (вы)" : "")), net);
      return row;
    }));
  }

  function renderBets(result) {
    const round = result ?? state?.round;
    const bets = round?.bets ?? [];
    // The server appends stakes in placement order and settles each round once.
    const key = round ? round.id + ":" + bets.length + ":" + Boolean(result) : null;
    if (key === renderedBetsKey) return;
    renderedBetsKey = key;
    betsEmpty.hidden = bets.length > 0;
    betsList.replaceChildren(...bets.map((bet) => {
      const row = element("li");
      const identity = element("div", "", "roulette-bet-identity");
      const name = bet.name + (bet.user_id === state.user_id ? " (вы)" : "");
      identity.append(
        element("strong", name, "roulette-bet-name"),
        element("span", labels.get(bet.space) ?? bet.space, "roulette-bet-position"),
      );
      const amounts = element("div", "", "roulette-bet-values");
      amounts.append(element("strong", format.format(bet.amount), "roulette-bet-amount"));
      if (result && Number.isFinite(bet.payout)) {
        const payout = element("span",
          (result.refunded ? "Возврат " : "Выплата ") + format.format(bet.payout), "roulette-bet-payout");
        payout.dataset.win = String(!result.refunded && bet.payout > 0);
        amounts.append(payout);
      }
      const image = avatars?.image(bet.user_id, bet.name);
      if (image) row.append(image);
      row.append(identity, amounts);
      return row;
    }));
  }

  function rotateWheel(angle, now) {
    if (angle === rotation) return;
    const previousPocket = Math.floor(rotation / pocketAngle + 1e-9);
    rotation = angle;
    wheel.style.transform = "rotate(" + angle + "deg)";
    // Sample the painted angle and drop crossings that are too close or share a frame.
    if (now !== undefined && now - lastTickAt >= tickSpacing &&
        Math.floor(angle / pocketAngle + 1e-9) > previousPocket) {
      lastTickAt = now;
      window.GameAudio?.play?.("roulette.tick");
    }
  }

  function placeBall(angle, radius) {
    if (!ball.hidden && angle === ballAngle && radius === ballRadius) return;
    ballAngle = angle;
    ballRadius = radius;
    const radians = angle * Math.PI / 180;
    ball.style.left = (50 + radius * Math.sin(radians)) + "%";
    ball.style.top = (50 - radius * Math.cos(radians)) + "%";
    ball.hidden = false;
  }

  function canAnimate() {
    return visible && !pageSuspended && !document.hidden;
  }

  function pauseWheel() {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    idle = null;
  }

  function startIdleWheel() {
    if (!canAnimate() || spin || animationFrame !== null) return;
    idle = { startedAt: performance.now(), from: rotation };
    animationFrame = requestAnimationFrame(animateWheel);
  }

  function winningRotation(number) {
    return (360 - wheelOrder.indexOf(number) * pocketAngle) % 360;
  }

  function playResult(result) {
    window.GameAudio?.play?.("roulette.land");
    const net = result.players?.find((player) => player.id === state.user_id)?.net;
    if (Number.isFinite(net) && net !== 0) {
      window.GameAudio?.play?.(net > 0 ? "roulette.win" : "roulette.loss", outcomeDelay);
    }
  }

  function resultForRound() {
    const round = state?.round;
    return round?.phase === "results" && state.last_result?.id === round.id ? state.last_result : null;
  }

  function paintSpin(now, audible = false) {
    const { from, to } = spin;
    const duration = state.round.duration_ms;
    const progress = Math.min(1, Math.max(0, 1 - (phaseEndsAt - now) / duration));
    const turn = easeOut(progress);
    const launch = easeOut(Math.min(1, progress / .11));
    const drop = Math.max(0, (progress - .82) / .18) ** 2;
    rotateWheel(from + (to - from) * turn, audible ? now : undefined);
    placeBall(launchAngle + (-3 * 360 - launchAngle) * turn,
      launchRadius + (trackRadius - launchRadius) * launch + (pocketRadius - trackRadius) * drop);
    return progress < 1;
  }

  function animateWheel(now) {
    animationFrame = null;
    if (!canAnimate()) return;
    if (spin) {
      if (!paintSpin(now, true)) return;
    } else {
      const elapsed = Math.max(0, now - idle.startedAt);
      const position = elapsed / pocketInterval;
      const pocket = Math.floor(position);
      const angle = idle.from + (globalThis.gameReduced || reduceMotion.matches ? pocket : position) * pocketAngle;
      rotateWheel(angle, now);
    }
    animationFrame = requestAnimationFrame(animateWheel);
  }

  function syncMotion(previous) {
    if (!canAnimate()) return;
    const round = state?.round;
    if (round?.phase === "spinning" && !globalThis.gameReduced && !reduceMotion.matches) {
      if (spin?.id !== round.id) {
        pauseWheel();
        const from = rotation;
        const to = from + (winningRotation(round.number) - from % 360 + 360) % 360 + 3 * 360;
        spin = { id: round.id, from, to };
        if (previous?.id === round.id && previous.phase === "betting" &&
            round.duration_ms - round.remaining_ms <= pollInterval) {
          window.GameAudio?.play?.("roulette.launch");
        }
      }
      if (animationFrame === null && paintSpin(performance.now())) {
        animationFrame = requestAnimationFrame(animateWheel);
      }
      return;
    }
    if (spin) pauseWheel();
    spin = null;
    const result = resultForRound();
    if (Number.isInteger(result?.number)) {
      pauseWheel();
      rotateWheel(winningRotation(result.number));
      placeBall(0, pocketRadius);
      if (previous?.id === result.id && previous.phase === "spinning") playResult(result);
      return;
    }
    ball.hidden = true;
    if (round?.phase === "spinning") pauseWheel();
    else startIdleWheel();
  }

  function suspend() {
    pauseWheel();
    clearTimeout(pollTimer);
  }

  function resume() {
    if (!canAnimate()) return;
    syncMotion();
    tick();
    clearTimeout(pollTimer);
    void refresh();
  }

  reduceMotion.addEventListener("change", () => {
    pauseWheel();
    syncMotion();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else resume();
  });
  window.addEventListener("pagehide", () => {
    pageSuspended = true;
    suspend();
  });
  window.addEventListener("pageshow", () => {
    pageSuspended = false;
    resume();
  });

  function renderFeedback() {
    const message = (pending && !sending ? "Ответ на ставку потерян. Повторите отправку, чтобы проверить ту же ставку." : "")
      || syncError || feedbackText
      || (state && state.balance < state.min_bet ? "В кошельке меньше минимальной ставки." : "");
    if (feedback.textContent !== message) feedback.textContent = message;
    feedback.dataset.tone = (pending || syncError) ? "error" : feedbackTone;
  }

  function bettingOpen() {
    return state?.round.phase === "betting" && performance.now() < phaseEndsAt;
  }

  function renderControls() {
    const locked = !bettingOpen() || Boolean(syncError) || sending ||
      state.round.bet_count >= state.max_bets ||
      state.balance < state.min_bet;
    const totals = new Map();
    for (const bet of state?.round?.your_bets ?? []) {
      totals.set(bet.space, (totals.get(bet.space) ?? 0) + bet.amount);
    }
    for (const [key, control] of cells) {
      const total = totals.get(key);
      control.setAttribute("aria-pressed", String(key === selected));
      control.classList.toggle("roulette-cell--wagered", total !== undefined);
      if(total)control.dataset.wager=Intl.NumberFormat("ru",{notation:"compact"}).format(total);
      else delete control.dataset.wager;
      control.setAttribute("aria-label", labels.get(key) + (total ? " · поставлено " + format.format(total) : ""));
      control.disabled = locked || Boolean(pending);
    }
    const multiplier = selected === null ? "" : /^\d+$/.test(selected) ? "×36" :
      ["1st", "2nd", "3rd", "1-12", "13-24", "25-36"].includes(selected) ? "×3" : "×2";
    selection.textContent = selected === null ? "Выберите клетку" : labels.get(selected) + " · " + multiplier;
    amount.disabled = all.disabled = locked || Boolean(pending);
    submit.disabled = sending || (pending ? !state || Boolean(syncError) : locked || selected === null);
    submit.textContent = sending ? "Отправляем…" : pending ? "Проверить ставку" : "Поставить";
    own.textContent = totals.size ? "Ваши ставки · " +
      [...totals].map(([key, total]) => labels.get(key) + " — " + format.format(total)).join(" · ") : "";
  }

  function tick() {
    const round = state?.round;
    const seconds = round ? Math.max(0, Math.ceil((phaseEndsAt - performance.now()) / 1000)) : 0;
    const text = seconds ? "0:" + String(seconds).padStart(2, "0") : "";
    if (clock.textContent !== text) clock.textContent = text;
    const status = !state ? (syncError ? "Стол недоступен" : "Загружаем стол…") :
      round.phase === "refunding" ? "Возвращаем ставки" :
      round.phase === "results" ? "Итоги раунда" :
      round.phase === "spinning" ? "Колесо вращается" :
      seconds ? "Ставки открыты" : "Ставки закрыты";
    if (tableState.textContent !== status) {
      tableState.textContent = status;
      renderControls();
    }
  }

  function render() {
    const result = resultForRound();
    renderResult(result);
    renderBets(result);
    renderHistory();
    wallet.textContent = state ? "Баланс " + format.format(state.balance) : "";
    tableCount.textContent = state?.round
      ? "Игроки " + state.round.player_count + " · Ставки " + state.round.bet_count + " / " + state.max_bets
      : "";
    if (state && !amount.value) amount.value = state.min_bet;
    tick();
    renderControls();
    renderFeedback();
  }

  function accept(data) {
    const round = data?.round;
    if (typeof data?.round_id !== "string" || !Number.isFinite(data.balance) ||
        round?.id !== data.round_id || !Number.isFinite(round.remaining_ms) ||
        !["betting", "spinning", "results", "refunding"].includes(round.phase) ||
        (round.phase === "spinning" &&
          (!(round.duration_ms > 0) || !wheelOrder.includes(round.number)))) {
      throw new Error("Сервер вернул неполные данные стола.");
    }
    const previous = state?.round;
    state = data;
    phaseEndsAt = performance.now() + round.remaining_ms;
    syncError = "";
    const source = pending && [data.last_result, round, data.last_wagered_round]
      .find((candidate) => candidate?.id === pending.round_id);
    const receipt = source?.your_bets?.find((bet) => bet.request_id === pending.request_id);
    syncMotion(previous);
    if (receipt) {
      pending = null;
      feedbackText = source.refunded ? "Ставка возвращена." :
        "Ставка принята · " + format.format(receipt.amount) + " · " + labels.get(receipt.space);
      feedbackTone = "ok";
    }
  }

  function schedule() {
    clearTimeout(pollTimer);
    const remaining = Math.ceil(phaseEndsAt - performance.now());
    if (canAnimate()) pollTimer = setTimeout(refresh, remaining > 0 ? Math.min(pollInterval, remaining) : pollInterval);
  }

  async function refresh() {
    if (!canAnimate() || sending) return;
    const token = ++generation;
    try {
      const data = await request("state");
      if (token === generation) accept(data);
    } catch (error) {
      if (token === generation) syncError = error.message || "Не удалось обновить стол.";
    } finally {
      if (token === generation) {
        render();
        schedule();
      }
    }
  }

  async function submitBet() {
    if (!visible || submit.disabled) return;
    if (!pending) {
      if (!bettingOpen()) return;
      const value = amount.value.trim();
      if (!/^\d+$/.test(value) || Number(value) < state.min_bet || Number(value) > Math.min(state.balance, state.max_bet)) {
        feedbackTone = "error";
        feedbackText = "Введите сумму от " + format.format(state.min_bet) + " до " +
          format.format(Math.min(state.balance, state.max_bet)) + " монет.";
        renderFeedback();
        return;
      }
      pending = { round_id: state.round_id, request_id: crypto.randomUUID(), bet: value, space: selected };
    }
    clearTimeout(pollTimer);
    const token = ++generation;
    sending = true;
    feedbackText = "";
    render();
    try {
      const data = await request("bet", pending);
      if (token === generation) {
        accept(data);
        if (typeof data.bet_error === "string") {
          pending = null;
          feedbackText = data.bet_error;
          feedbackTone = "error";
        }
      }
    } catch {
      // The server might have committed before the connection dropped. Keep the same request ID.
    } finally {
      sending = false;
      if (visible) {
        render();
        if (pending || token !== generation) void refresh();
        else schedule();
      }
    }
  }

  return {
    show() {
      if (visible) return;
      visible = true;
      render();
      startIdleWheel();
      tickTimer = setInterval(tick, 120);
      void refresh();
    },
    hide() {
      visible = false;
      generation++;
      clearTimeout(pollTimer);
      clearInterval(tickTimer);
      suspend();
      spin = null;
      ball.hidden = true;
      state = null;
      syncError = "";
      avatars?.clear();
      render();
    },
  };
};

;(()=>{
function mountCasino38(game, options, classic) {
  const { root, request } = options;
  let frame, fallback, active=false, pending=null;
  let readyTimer=0, measureFrame=0, fitObserver=null, resizeObserver=null, loaded=false;
  const clearWarm=()=>{
    root.classList?.remove?.('casinoWarmup46');
    root.removeAttribute?.('aria-hidden');root.inert=false;
    root.style.removeProperty?.('--casino-warm-left46');root.style.removeProperty?.('--casino-warm-width46');
  };
  function warmWidth(){
    if(!pending||!frame)return;
    const content=document.getElementById('activity-content');
    if(!content)return;
    const desktop=innerWidth>=781,rail=desktop?document.querySelector('.activity-sidebar'):null;
    const left=desktop&&!document.body.classList.contains('fold341')?(rail?.getBoundingClientRect().width||0):0;
    // The target game uses a stable scrollbar gutter, even when the old
    // subpage does not. Measure the actual platform scrollbar first.
    const probe=document.createElement('div');
    probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;width:100px;height:100px;overflow:scroll;left:-200px;top:0';
    document.body.append(probe);const gutter=probe.offsetWidth-probe.clientWidth;probe.remove();
    const total=innerWidth-left-gutter;
    const width=Math.max(1,desktop?Math.min(total,1750)-82:total-28);
    root.style.setProperty('--casino-warm-left46',(left+(desktop?36:14))+'px');
    root.style.setProperty('--casino-warm-width46',width+'px');
  }
  function stopMeasure(){clearTimeout(readyTimer);readyTimer=0;if(measureFrame)cancelAnimationFrame(measureFrame);measureFrame=0;}
  function stopObservers(){fitObserver?.disconnect();fitObserver=null;resizeObserver?.disconnect();resizeObserver=null;window.removeEventListener('resize',warmWidth);}
  function fit(pane){
    const inner=pane.contentDocument?.querySelector('main');
    if(frame!==pane||!inner)return 0;
    const height=Math.ceil(inner.getBoundingClientRect().height+inner.offsetTop+24);
    if(height>100&&Math.abs(pane.clientHeight-height)>2)pane.style.height=height+'px';
    return height;
  }
  function finish(pane,rules){
    if(frame!==pane)return;
    stopMeasure();
    const help=pane.contentDocument?.querySelector('#help');
    rules.disabled=!help;rules.onclick=()=>help?.click();
    fit(pane);const inner=pane.contentDocument?.querySelector('main');
    if(typeof ResizeObserver==='function'&&inner&&!fitObserver){fitObserver=new ResizeObserver(()=>fit(pane));fitObserver.observe(inner);}
    if(pending){const resolve=pending.resolve;pending=null;resizeObserver?.disconnect();resizeObserver=null;window.removeEventListener('resize',warmWidth);resolve(true);}
  }
  function fallbackReady(pane){
    if(frame!==pane)return;
    stopMeasure();stopObservers();pane.remove();frame=null;
    fallback=classic(options);
    if(pending){const resolve=pending.resolve;pending=null;resolve(true);}
    else if(active)fallback.show();
  }
  function start(warm){
    if(frame||fallback)return;
    const header=document.createElement('header');header.className='casino-header frameHeader46';
    const title=document.createElement('h1');title.textContent=root.getAttribute('aria-label');
    const wallet=document.createElement('p');wallet.className='casino-balance';
    const rules=document.createElement('button');rules.type='button';rules.className='frameRules46';rules.textContent='Правила';rules.disabled=true;
    header.append(title,wallet,rules);
    const pane=document.createElement('iframe');frame=pane;loaded=false;
    pane.className='casinoFrame46';
    pane.style.cssText='display:block;width:100%;max-width:100%;min-width:0;height:780px;border:0;box-sizing:border-box';
    pane.title=title.textContent;pane.gameActive46=!warm;
    pane.gameRequest=async(action,fields)=>{
      if(frame!==pane||!pane.isConnected)throw new Error("Игра закрыта.");
      if(!pane.gameActive46&&action!=='state')throw new Error("Игра ещё не открыта.");
      const response=await request(action,fields);
      if(frame!==pane||!pane.isConnected)throw new Error("Игра закрыта.");
      if(Number.isFinite(response?.balance))wallet.textContent=response.balance.toLocaleString('ru-RU')+' монет';
      return response;
    };
    // Require the full child load and the first authenticated state render,
    // then observe two stable measured frames including the final iframe size.
    let prior='',stable=0;
    const measure=()=>{
      measureFrame=0;if(frame!==pane)return;
      if(!loaded||!pane.ready||!pane.gameDataReady46)return;
      const height=fit(pane),width=pane.clientWidth,key=width+'|'+height+'|'+pane.clientHeight;
      stable=key===prior?stable+1:0;prior=key;
      if(height>100&&width>100&&Math.abs(height-pane.clientHeight)<=2&&stable>=2)finish(pane,rules);
      else measureFrame=requestAnimationFrame(measure);
    };
    const queueMeasure=()=>{if(!measureFrame)measureFrame=requestAnimationFrame(measure)};
    pane.gameReady46=queueMeasure;
    pane.onload=()=>{
      if(frame!==pane)return;
      loaded=true;
      if(!pane.ready){fallbackReady(pane);return}
      if(!warm){finish(pane,rules);return}
      queueMeasure();
    };
    pane.onerror=()=>fallbackReady(pane);
    pane.src="static/v38.html?v=4754&game="+game;
    root.replaceChildren(header,pane);
    if(warm){warmWidth();window.addEventListener('resize',warmWidth);if(typeof ResizeObserver==='function'){const rail=document.querySelector('.activity-sidebar'),content=document.getElementById('activity-content');resizeObserver=new ResizeObserver(warmWidth);if(rail)resizeObserver.observe(rail);if(content)resizeObserver.observe(content);}readyTimer=setTimeout(()=>fallbackReady(pane),9000);}
  }
  function prepare(){
    if(fallback)return Promise.resolve(true);
    if(pending)return pending.promise;
    if(frame)return Promise.resolve(true);
    let resolve;const promise=new Promise(r=>resolve=r);pending={promise,resolve};
    root.classList.add('casinoWarmup46');root.setAttribute('aria-hidden','true');root.inert=true;
    start(true);return promise;
  }
  function cancelPrepare(){
    if(active)return;
    stopMeasure();stopObservers();
    if(frame){frame.remove();frame=null;}
    if(fallback){fallback.hide?.();}
    const job=pending;pending=null;job?.resolve(false);clearWarm();
    if(!fallback)root.replaceChildren();
  }
  function show(){
    active=true;clearWarm();
    if(fallback)return fallback.show();
    if(!frame)start(false);
    if(frame){frame.gameActive46=true;fit(frame);}
    window.scrollTo?.({top:0,left:0,behavior:'instant'});
  }
  return {prepare,cancelPrepare,show,hide(){
    active=false;stopMeasure();stopObservers();fallback?.hide();
    const job=pending;pending=null;job?.resolve(false);
    if(frame){frame.gameActive46=false;frame.remove();frame=null;}
    clearWarm();
  }};
}

for(const game of ['slots','roulette']){
 const classic=window.CasinoGames[game]
 if(classic)window.CasinoGames[game]=options=>mountCasino38(game,options,classic)
}
})()

// Training is local, non-monetary and separate from all authenticated game requests.
;(()=>{
const practiceIcons46={"cherry": "\n<svg\n  class=\"lucide lucide-cherry\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M2 17a5 5 0 0 0 10 0c0-2.76-2.5-5-5-3-2.5-2-5 .24-5 3\" />\n  <path d=\"M12 17a5 5 0 0 0 10 0c0-2.76-2.5-5-5-3-2.5-2-5 .24-5 3\" />\n  <path d=\"M7 14c3.22-2.91 4.29-8.75 5-12 1.66 2.38 4.94 9 5 12\" />\n  <path d=\"M22 9c-4.29 0-7.14-2.33-10-7 5.71 0 10 4.67 10 7\" />\n</svg>\n", "citrus": "\n<svg\n  class=\"lucide lucide-citrus\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M21.66 17.67a1.08 1.08 0 0 1-.04 1.6A12 12 0 0 1 4.73 2.38a1.1 1.1 0 0 1 1.61-.04z\" />\n  <path d=\"M19.65 15.66A8 8 0 0 1 8.35 4.34\" />\n  <path d=\"m14 10-5.5 5.5\" />\n  <path d=\"M14 17.85V10H6.15\" />\n</svg>\n", "gem": "\n<svg\n  class=\"lucide lucide-gem\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10.5 3 8 9l4 13 4-13-2.5-6\" />\n  <path d=\"M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z\" />\n  <path d=\"M2 9h20\" />\n</svg>\n", "clover": "\n<svg\n  class=\"lucide lucide-clover\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M16.17 7.83 2 22\" />\n  <path d=\"M4.02 12a2.827 2.827 0 1 1 3.81-4.17A2.827 2.827 0 1 1 12 4.02a2.827 2.827 0 1 1 4.17 3.81A2.827 2.827 0 1 1 19.98 12a2.827 2.827 0 1 1-3.81 4.17A2.827 2.827 0 1 1 12 19.98a2.827 2.827 0 1 1-4.17-3.81A1 1 0 1 1 4 12\" />\n  <path d=\"m7.83 7.83 8.34 8.34\" />\n</svg>\n", "grape": "\n<svg\n  class=\"lucide lucide-grape\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M22 5V2l-5.89 5.89\" />\n  <circle cx=\"16.6\" cy=\"15.89\" r=\"3\" />\n  <circle cx=\"8.11\" cy=\"7.4\" r=\"3\" />\n  <circle cx=\"12.35\" cy=\"11.65\" r=\"3\" />\n  <circle cx=\"13.91\" cy=\"5.85\" r=\"3\" />\n  <circle cx=\"18.15\" cy=\"10.09\" r=\"3\" />\n  <circle cx=\"6.56\" cy=\"13.2\" r=\"3\" />\n  <circle cx=\"10.8\" cy=\"17.44\" r=\"3\" />\n  <circle cx=\"5\" cy=\"19\" r=\"3\" />\n</svg>\n", "bell": "\n<svg\n  class=\"lucide lucide-bell\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10.268 21a2 2 0 0 0 3.464 0\" />\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" />\n</svg>\n", "star": "\n<svg\n  class=\"lucide lucide-star\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\" />\n</svg>\n", "crown": "\n<svg\n  class=\"lucide lucide-crown\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z\" />\n  <path d=\"M5 21h14\" />\n</svg>\n", "bird": "\n<svg\n  class=\"lucide lucide-bird\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M16 7h.01\" />\n  <path d=\"M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20\" />\n  <path d=\"m20 7 2 .5-2 .5\" />\n  <path d=\"M10 18v3\" />\n  <path d=\"M14 17.75V21\" />\n  <path d=\"M7 18a6 6 0 0 0 3.84-10.61\" />\n</svg>\n"};
const fruit46=['cherry','citrus','gem','clover','grape','bell','star'],wheel46=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const color46=i=>i===0?'#268765':i%2?'#b84550':'#1c2226',icon46=(name,size=64)=>(practiceIcons46[name]||practiceIcons46.star).replace(/width="24"/,'width="'+size+'"').replace(/height="24"/,'height="'+size+'"');
const fmt=n=>n.toLocaleString('ru-RU'),node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
function wrapPractice(game,options,classic){
 const view=classic(options),root=options.root;if(!root?.querySelector||!root?.classList)return view;const slot=game==='slots',wheel=game==='roulette';let panel,toggle,timer,anim=[],busy=false,score=10000,history=[],selected=0,last=null,stake=100;const storage='malfoid.local.practice46:'+game;
 try{const saved=JSON.parse(localStorage.getItem(storage));if(Number.isFinite(saved?.score)&&saved.score>=0){score=saved.score;history=Array.isArray(saved.history)?saved.history.slice(0,20):[];last=history[0]||null}}catch{}
 const save=()=>{try{localStorage.setItem(storage,JSON.stringify({score,history}))}catch{}};
 const btn=(t,fn,cls='practiceButton46')=>{const b=node('button',cls,t);b.type='button';b.onclick=fn;return b};
 function dismiss(){clearTimeout(timer);anim.forEach(a=>a.cancel());anim=[];busy=false;panel?.remove();panel=null;root.classList.remove('arcadeTrainingOpen46');if(toggle)toggle.textContent='Тренировка'}
 function render(){if(!panel)return;panel.replaceChildren();const head=node('div','practiceHead46');head.append(node('b','practicePill46','Тренировка · '+fmt(score)+' очков'),node('small','','Отдельно от кошелька и прогресса'),btn('К обычной игре',dismiss));
 const scene=node('div','practiceScene46 '+(slot?'practiceSlots46':wheel?'practiceRoulette46':'practiceCoin46'));
 let drums=[],disc;
 if(slot){const tiles=node('div','practiceDrums46');for(const index of last?.values||[0,2,5]){const d=node('div','practiceDrum46');d.innerHTML=icon46(fruit46[index],innerWidth<700?44:80);tiles.append(d);drums.push(d)}scene.append(tiles)}
 else if(wheel){disc=node('div','practiceWheel46');disc.style.background='repeating-conic-gradient(from -4.865deg,'+wheel46.map((v,i)=>color46(i)+' '+i*360/37+'deg '+(i+1)*360/37+'deg').join(',')+')';disc.style.transform='rotate('+(-Math.max(0,wheel46.indexOf(Number(last?.out||0)))*360/37)+'deg)';wheel46.forEach((v,i)=>{const n=node('span','',String(v));n.style.transform='rotate('+i*360/37+'deg)';disc.append(n)});scene.append(disc,node('i','practicePointer46'))}
 else{disc=node('div','practiceCoinScene46');disc.innerHTML=icon46(last?.out==='Решка'?'crown':'bird',80);scene.append(disc)}
 const result=node('b','practiceResult46',last?(slot?(last.net>0?'WIN':'Без совпадений'):last.out)+' · '+(last.net>0?'+':'')+fmt(last.net):'');scene.append(result);
 const opts=node('div','practiceOpts46'),field=node('label','');field.append(node('small','','Учебные очки'));const amount=node('input','');Object.assign(amount,{type:'number',min:1,max:Math.min(score,10000),value:Math.min(stake,Math.max(1,score))});amount.setAttribute('aria-label','Учебные очки');amount.oninput=()=>stake=Number(amount.value);field.append(amount);
 if(slot)opts.append(node('small','','Два одинаковых · ×2 / Три · ×10'));else if(wheel){const sel=node('select','');sel.setAttribute('aria-label','Исход тренировки');['Красное','Чёрное',...Array.from({length:37},(_,i)=>'Номер '+i)].forEach((name,i)=>sel.add(new Option(name,i)));sel.value=String(selected);sel.onchange=()=>selected=Number(sel.value);opts.append(sel)}else {const choices=node('div','practiceSides46');['Орёл','Решка'].forEach((x,i)=>{const b=btn(x,()=>{selected=i;render()});b.setAttribute('aria-pressed',String(i===selected));choices.append(b)});opts.append(choices)}
 const launch=btn(score?(slot?'Крутить':wheel?'Запуск':'Подбросить'):'Новая тренировка',()=>{
 if(busy)return;if(!score){score=10000;last=null;history=[];save();render();return}const n=amount.valueAsNumber;if(!Number.isSafeInteger(n)||n<1||n>Math.min(score,10000)){amount.reportValidity();return}stake=n;let net=0,out,values;busy=true;for(const el of opts.querySelectorAll('button,select,input'))el.disabled=true;
 const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,rnd=n=>Math.floor(Math.random()*n);
 if(slot){values=Array.from({length:3},()=>rnd(7));const count=new Set(values).size;net=n*(count===1?10:count===2?2:0)-n;out=values.join('-');drums.forEach((d,i)=>{d.innerHTML=icon46(fruit46[values[i]],innerWidth<700?44:80);if(!reduce&&d.animate)anim.push(d.animate([{transform:'translateY(-65%)',filter:'blur(8px)'},{transform:'translateY(25%)',filter:'blur(4px)'},{transform:'translateY(0)',filter:'none'}],{iterations:5+i*2,duration:160}))})}
 else if(wheel){const j=rnd(37),number=wheel46[j];out=String(number);const match=selected<2?(j!==0&&j%2===1-selected):selected-2===number;net=n*(match?(selected<2?2:36):0)-n;if(!reduce&&disc.animate)anim.push(disc.animate([{transform:disc.style.transform},{transform:'rotate('+(2160-j*360/37)+'deg)'}],{duration:2450,fill:'forwards',easing:'cubic-bezier(.15,.55,.18,1)'}))}
 else{const j=rnd(2);out=j?'Решка':'Орёл';net=n*(j===selected?2:0)-n;disc.innerHTML=icon46(j?'crown':'bird',80);if(!reduce&&disc.animate)anim.push(disc.animate([{transform:'translateY(0) rotateX(0)'},{transform:'translateY(-55px) rotateX(770deg)'},{transform:'translateY(0) rotateX(1440deg)'}],{duration:1200,easing:'ease-in-out'}))}
 score+=net;last={out,net,...(values?{values}:{}),at:Date.now()};history.unshift(last);history=history.slice(0,20);save();timer=setTimeout(()=>{busy=false;anim.forEach(a=>a.cancel());anim=[];render()},reduce?0:wheel?2520:slot?1480:1240);
 },'practiceLaunch46');opts.append(field,launch);
 const log=node('section','practiceLog46'),logHead=node('div','practiceHead46');logHead.append(node('h3','','Последние раунды'),btn('Разобрать с Малфоид',()=>{dismiss();if(!window.askMalfoidContext46?.())document.querySelector('[data-route46="ai"]')?.click()}));log.append(logHead);if(!history.length)log.append(node('small','','Здесь появятся результаты тренировок.'));for(const item of history.slice(0,8)){const line=node('div','practiceHistoryRow46');line.append(node('span','',slot?(item.net>0?'Совпадение':'Без совпадений'):item.out),node('b','', (item.net>0?'+':'')+fmt(item.net)));log.append(line)}panel.append(head,scene,opts,log);
 }
 function open(){if(panel){dismiss();return}panel=node('section','arcadeTraining46');panel.setAttribute('aria-label','Тренировка без списания игровых монет');root.append(panel);root.classList.add('arcadeTrainingOpen46');toggle.textContent='К обычной игре';render();}
 function install(){const header=root.querySelector('header,.casino-header,.coinflip-header');if(!header||header.querySelector('.practiceToggle46'))return;toggle=btn('Тренировка',open,'practiceToggle46');header.append(toggle)}
 return {...view,show(){const r=view.show();install();if(!toggle)setTimeout(install,100);return r},hide(){dismiss();view.hide?.();toggle=null},disconnect(...args){dismiss();view.disconnect?.(...args)}};
}
window.wrapArcadePractice46=wrapPractice;
for(const game of ['slots','roulette']){const base=window.CasinoGames[game];if(base)window.CasinoGames[game]=opts=>wrapPractice(game,opts,base)}
})();
