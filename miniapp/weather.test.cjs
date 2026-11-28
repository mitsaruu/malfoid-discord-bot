const test = require("node:test");
const assert = require("node:assert/strict");
const { temperature, localPhase, forecastStart, storedPlace } = require("./weather.js");

test("temperature conversion uses the selected unit and preserves missing values", () => {
  assert.equal(temperature(-10, "C"), "-10°");
  assert.equal(temperature(-10, "F"), "14°");
  assert.equal(temperature(null, "F"), "—");
});

test("scene selection uses the local forecast time and sunrise and sunset", () => {
  const phase = (hour, day) => localPhase(
    { time: `2026-11-28T${hour}`, is_day: day },
    "2026-11-28T08:00", "2026-11-28T16:00",
  );
  assert.equal(phase("08:20", 1), "morning");
  assert.equal(phase("12:20", 1), "day");
  assert.equal(phase("16:15", 0), "evening");
  assert.equal(phase("21:30", 0), "night");
});

test("hourly forecast starts with the current local hour across midnight", () => {
  const hours = ["2026-11-28T22:00", "2026-11-28T23:00", "2026-11-29T00:00"];
  assert.equal(forecastStart(hours, "2026-11-28T23:45"), 1);
  assert.equal(forecastStart(hours, "2026-11-29T00:15"), 2);
});

test("invalid saved coordinates return the default city", () => {
  assert.equal(storedPlace('{"name":"Тест","latitude":91,"longitude":40}').name, "Москва");
  assert.equal(storedPlace("broken").name, "Москва");
  assert.equal(storedPlace('{"name":"Берлин","latitude":52.52,"longitude":13.41}').name, "Берлин");
});
