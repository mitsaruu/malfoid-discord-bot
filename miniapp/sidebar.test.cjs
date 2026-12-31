const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");

const html = readFileSync(join(__dirname, "index.html"), "utf8");
const sidebar = html.match(/<aside\b[^>]*id="activity-sidebar"[^>]*>([\s\S]*?)<\/aside>/)?.[1];

test("the sidebar groups optional destinations in one navigation list", () => {
  const sections = sidebar?.match(/<nav\b[^>]*class="activity-sections"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(sections);
  assert.deepEqual(
    [...sections.matchAll(/<button\b[^>]*data-game="([^"]+)"[^>]*>/g)].map(([, game]) => game),
    ["ai", "libertify", "weather", "exchange", "forecasts"],
  );
  for (const [button] of sections.matchAll(/<button\b[^>]*>/g)) {
    assert.match(button, /\shidden(?=[\s>])/);
  }
});

test("every sidebar destination is a native toggle button with a panel target", () => {
  assert.ok(sidebar);
  const buttons = [...sidebar.matchAll(/<button\b([^>]*\bdata-game="([^"]+)"[^>]*)>/g)];
  assert.deepEqual(buttons.map(([, , game]) => game), [
    "ai", "libertify", "weather", "exchange", "forecasts", "lobby", "cases", "words", "rocket", "mines",
    "poker", "durak", "slots", "blackjack", "roulette", "coinflip",
  ]);
  for (const [, attributes, game] of buttons) {
    assert.match(attributes, /\btype="button"/, game);
    assert.match(attributes, /\baria-pressed="false"/, game);
    const target = attributes.match(/\baria-controls="([\w-]+)"/)?.[1];
    assert.ok(target && html.includes(`id="${target}"`), game);
  }
});

const library = readFileSync(join(__dirname, "library.js"), "utf8");
const css = readFileSync(join(__dirname, "library.css"), "utf8");
test("collapsed desktop rail uses the compact hamburger and pending items use a label dot", () => {
  assert.match(library, /collapse=button\('Свернуть меню','m15 6-6 6 6 6'/);
  assert.match(library, /reopen=button\('Развернуть меню','M4 6h16M4 12h16M4 18h16'/);
  assert.doesNotMatch(library, /reopen.innerHTML=.*panel-left-open/);
  assert.match(library, /routeLabel46/);
  assert.match(library, /tasks_pending/);
  assert.match(css, /data-attention46=true.*routeLabel46::after/);
});
