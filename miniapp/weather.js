"use strict";

const Weather = (() => {
  const iconPaths = {
    cloud: '<path d="M6 17a4 4 0 1 1 .5-8 6 6 0 0 1 11 1A3.5 3.5 0 0 1 18 17z"/><path d="M12 2v2m7 1-1 1M4 4l2 2"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    arrow: '<path d="m9 6 6 6-6 6"/>',
    loc: '<path d="m3 11 18-8-8 18-2-8z"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    sliders: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="#263c34"/><circle cx="15" cy="12" r="2" fill="#263c34"/><circle cx="8" cy="17" r="2" fill="#263c34"/>',
    wind: '<path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7a3 3 0 1 1-3 3"/>',
    drop: '<path d="M12 3c-3 5-6 8-6 12a6 6 0 0 0 12 0c0-4-3-7-6-12z"/>',
    rain: '<path d="M5 14a4 4 0 0 1 1-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 1 7M8 17l-1 3m5-3-1 3m5-3-1 3"/>',
    sunrise: '<path d="M3 19h18M5 15h14M7 15a5 5 0 0 1 10 0M12 3v4M5 7l2 2m12-2-2 2"/>',
    sunset: '<path d="M3 19h18M5 15h14M7 15a5 5 0 0 1 10 0M12 3v4m-2-2 2 2 2-2"/>',
    eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2"/>',
  };
  const descriptions = {
    0:'Ясно', 1:'Преимущественно ясно', 2:'Переменная облачность', 3:'Облачно',
    45:'Туман', 48:'Изморозь и туман', 51:'Небольшая морось', 53:'Морось',
    55:'Сильная морось', 56:'Ледяная морось', 57:'Сильная ледяная морось', 61:'Небольшой дождь',
    63:'Дождь', 65:'Сильный дождь', 66:'Ледяной дождь', 67:'Сильный ледяной дождь',
    71:'Небольшой снег', 73:'Снег', 75:'Сильный снег', 77:'Снежная крупа',
    80:'Небольшой ливень', 81:'Ливень', 82:'Сильный ливень', 85:'Снежный заряд',
    86:'Сильный снежный заряд', 95:'Гроза', 96:'Гроза с градом', 99:'Сильная гроза с градом',
  };
  const scenes = {
    clear:{morning:['r6AEiIVTSQk','#536b70,#a87758,#23322a'],day:['LcP4sM9SjpI','#477e9d,#416f73,#173a30'],evening:['cyuCLOp2LWo','#766d85,#b47b58,#243b3b'],night:['L95xDkSSuWw','#13233e,#253b57,#101b28']},
    cloud:{day:['2rKu-Bs9JnE','#727e84,#3d5555,#172b2b'],night:['krqX8F0voAE','#233449,#344a58,#131c27']},
    rain:{day:['wItftxG98s8','#526c65,#28494a,#111f26'],night:['R9wiKs0USP8','#263b49,#4e4840,#111d22']},
    storm:{day:['98mac9dxVfM','#505364,#323a4e,#151c28'],night:['P9buz4Nq2uM','#1b233c,#30334c,#111723']},
    snow:{day:['VNhb6ecuMZc','#8da7b6,#506b7f,#263a4c'],night:['L8p9qMMiCWs','#283e59,#576477,#17283e']},
    fog:{day:['y40yp7zfK1Q','#94a7a5,#58716e,#283b3e'],night:['n6ENxJilEK8','#334a55,#53676e,#1c2b34']},
  };

  function weatherIcon(code, day = true) {
    const kind = weatherKind(code);
    const sun = day?'<circle cx="31" cy="29" r="15" fill="#f9d58b"/><g stroke="#ffe0a0" stroke-width="3" stroke-linecap="round"><path d="M31 7v5m0 34v5M9 29h5m34 0h5M15 13l4 4m24 24 4 4M15 45l4-4m24-24 4-4"/></g>':'<path d="M39 9a21 21 0 1 0 15 34A19 19 0 0 1 39 9z" fill="#dce9ff"/><path d="m52 8 1.7 4 4.3 1.7-4.3 1.7-1.7 4-1.7-4-4.3-1.7 4.3-1.7z" fill="#eaf4ff"/>';
    const cloud = '<path d="M17 50a12 12 0 0 1-1-24 16 16 0 0 1 31-1 13 13 0 0 1 1 25z" fill="#dce9eb"/><path d="M17 50a12 12 0 0 1-12-10c13 6 41 7 56-2a13 13 0 0 1-13 12z" fill="#acc1cf" opacity=".72"/>';
    let out = kind === 'clear'?sun:kind === 'cloud' && code < 3?`<g transform="translate(-4 -4) scale(.82)">${sun}</g><g transform="translate(5 13) scale(.9)">${cloud}</g>`:cloud;
    if (kind === 'rain') out+='<path d="m17 55-4 8m18-8-4 8m18-8-4 8" stroke="#90d7ed" stroke-width="3" stroke-linecap="round"/>';
    if (kind === 'snow') out+='<g fill="#e3f5ff"><circle cx="17" cy="58" r="2.6"/><circle cx="31" cy="62" r="2.6"/><circle cx="46" cy="58" r="2.6"/></g>';
    if (kind === 'storm') out+='<path d="m35 44-12 14h9l-4 10 15-16H33z" fill="#f7d17b"/>';
    if (kind === 'fog') out='<g opacity=".65" transform="translate(2 -9)">'+cloud+'</g><path d="M8 43h48M13 51h40M5 59h49" stroke="#d0e1e1" stroke-width="3" stroke-linecap="round"/>';
    return `<svg viewBox="0 0 66 68" width="100%" height="100%" aria-hidden="true">${out}</svg>`
  }

  const defaultPlace = { name: "Москва", latitude: 55.7558, longitude: 37.6176 };
  const dayLabel = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const weekday = new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "UTC" });
  const compass = ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"];

  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + iconPaths[name] + '</svg>';
  }

  function weatherKind(code) {
    if (code === 0) return "clear";
    if (code === 45 || code === 48) return "fog";
    if (code >= 95) return "storm";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    return code >= 51 ? "rain" : "cloud";
  }

  const description = code => Number.isInteger(code) && descriptions[code] || "Нет данных";
  const timeOf = value => typeof value === "string" ? (/T(\d{2}:\d{2})/.exec(value)?.[1] ?? "—") : "—";
  const minutes = value => {
    const parts = timeOf(value).split(":");
    return Number(parts[0]) * 60 + Number(parts[1]);
  };

  function localPhase(current, sunrise, sunset) {
    const now = minutes(current.time);
    const rise = minutes(sunrise);
    const set = minutes(sunset);
    if (Number.isFinite(rise) && now >= rise - 45 && now < rise + 90) return "morning";
    if (Number.isFinite(set) && now >= set - 75 && now < set + 40) return "evening";
    return current.is_day ? "day" : "night";
  }

  function temperature(value, unit) {
    if (!Number.isFinite(value)) return "—";
    return Math.round(unit === "F" ? value * 9 / 5 + 32 : value) + "°";
  }

  function forecastStart(hours, currentTime) {
    const hour = currentTime?.slice(0, 13) + ":00";
    const index = hours.findIndex(time => time >= hour);
    return index < 0 ? 0 : index;
  }

  function validPlace(place) {
    return typeof place?.name === "string" && place.name.trim()
      && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90
      && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180;
  }

  function storedPlace(value) {
    try {
      const place = JSON.parse(value);
      if (validPlace(place)) return { name: place.name, latitude: place.latitude, longitude: place.longitude };
    } catch {
      // Storage may hold an older value.
    }
    return defaultPlace;
  }

  function calendarDate(iso) {
    const date = new Date(iso.slice(0, 10) + "T12:00:00Z");
    return Number.isNaN(date.valueOf()) ? null : date;
  }

  function validForecast(value) {
    const { current, hourly, daily } = value ?? {};
    const hourlyFields = ["temperature_2m", "weather_code", "precipitation_probability", "is_day"];
    const dailyFields = ["temperature_2m_min", "temperature_2m_max", "weather_code", "sunrise", "sunset"];
    return typeof current?.time === "string" && calendarDate(current.time)
      && Array.isArray(hourly?.time) && hourly.time.length > 0
      && Array.isArray(daily?.time) && daily.time.length > 0 && daily.time.every(day => typeof day === "string" && calendarDate(day))
      && hourlyFields.every(key => Array.isArray(hourly[key]) && hourly[key].length === hourly.time.length)
      && dailyFields.every(key => Array.isArray(daily[key]) && daily[key].length === daily.time.length);
  }

  function mount({ root, request, image, storageKey }) {
    const field = name => root.querySelector("#weather-" + name);
    const searchInput = field("search");
    const suggestions = field("suggestions");
    const locationButton = field("loc");
    const panels = field("panels");
    const credit = field("credit");
    const photos = [...root.querySelectorAll(".scene img")];
    const photoLinks = document.createElement("a");
    photoLinks.target = "_blank";
    photoLinks.rel = "noopener";
    photoLinks.textContent = "Unsplash";

    for (const element of root.querySelectorAll("[data-icon]")) {
      element.insertAdjacentHTML("afterbegin", icon(element.dataset.icon));
    }

    function readSetting(name) {
      try { return localStorage.getItem(storageKey + ":" + name); } catch { return null; }
    }

    function saveSetting(name, value) {
      try { localStorage.setItem(storageKey + ":" + name, value); } catch { /* Optional local storage. */ }
    }

    let unit = readSetting("unit") === "F" ? "F" : "C";
    let place = storedPlace(readSetting("place"));
    let forecast;
    let forecastAt = 0;
    let active = false;
    let refreshTimer;
    let forecastRequest;
    let pictureRequest;
    let searchRequest;
    let searchTimer;
    let locationSequence = 0;
    let sceneKey;
    let activePhoto = 0;
    let retry;

    const degree = value => temperature(value, unit);
    const displayPercent = value => Number.isFinite(value) ? value + "%" : "—";

    function notice(message, tryAgain) {
      field("notice-text").textContent = message;
      field("notice").hidden = !message;
      field("retry").hidden = !tryAgain;
      retry = tryAgain;
    }

    function updateUnits() {
      for (const value of ["C", "F"]) {
        const button = field(value.toLowerCase());
        button.classList.toggle("selected", unit === value);
        button.setAttribute("aria-pressed", String(unit === value));
      }
    }

    async function updateScene(current, sunrise, sunset) {
      const kind = weatherKind(current.weather_code);
      const phase = localPhase(current, sunrise, sunset);
      const palette = scenes[kind];
      const variant = Object.hasOwn(palette, phase) ? phase : (phase === "night" || phase === "evening" ? "night" : "day");
      const [id, colors] = palette[variant];
      const previousKey = sceneKey;
      sceneKey = id + ":" + phase;
      if (sceneKey === previousKey) return;
      pictureRequest?.abort();
      const controller = new AbortController();
      pictureRequest = controller;
      root.style.setProperty("--gradient", "linear-gradient(145deg," + colors + ")");
      root.style.setProperty("--glass", kind === "snow" && phase !== "night" ? "rgba(18,35,43,.76)" : "rgba(15,30,29,.63)");
      photos.forEach(photo => photo.classList.remove("visible"));
      credit.textContent = "";

      let url;
      try {
        const width = window.matchMedia("(max-width: 800px)").matches ? 1400 : 2200;
        const blob = await image("api/weather/scene/" + id + "?w=" + width, controller.signal);
        if (controller.signal.aborted) return;
        if (!blob) throw new Error("Missing landscape");
        url = URL.createObjectURL(blob);
        const next = 1 - activePhoto;
        const photo = photos[next];
        photo.src = url;
        await photo.decode();
        if (controller.signal.aborted) return;
        photo.style.filter = variant === "night" && kind !== "clear" && kind !== "rain" ? "brightness(.47) saturate(.72)" : "none";
        photo.classList.add("visible");
        activePhoto = next;
        photoLinks.href = "https://unsplash.com/photos/" + id;
        credit.replaceChildren("Фон: ", photoLinks);
      } catch {
        if (!controller.signal.aborted) credit.textContent = "Фон: погодный градиент";
      } finally {
        if (url) URL.revokeObjectURL(url);
        if (pictureRequest === controller) pictureRequest = null;
      }
    }

    function renderMetrics(current, daily, chance) {
      const direction = compass[(Math.round(current.wind_direction_10m / 45) + 8) % 8];
      const wind = Number.isFinite(current.wind_speed_10m)
        ? Math.round(current.wind_speed_10m / 3.6) + " м/с" + (direction ? " · " + direction : "") : "—";
      const metrics = [
        ["wind", "Ветер", wind],
        ["drop", "Влажность", displayPercent(current.relative_humidity_2m)],
        ["rain", "Вероятность осадков", displayPercent(chance)],
        ["sunrise", "Восход", timeOf(daily.sunrise[0])],
        ["sunset", "Закат", timeOf(daily.sunset[0])],
        ["eye", "Часовой пояс", typeof forecast.timezone === "string" ? forecast.timezone.replaceAll("_", " ") : "—"],
      ];
      field("metrics").innerHTML = metrics.map(([name, label]) =>
        '<div class="metric"><div class="metric-label">' + icon(name) + label +
        '</div><div class="metric-value"></div></div>').join("");
      [...field("metrics").querySelectorAll(".metric-value")].forEach((element, index) => {
        element.textContent = metrics[index][2];
        if (metrics[index][0] === "eye") element.classList.add("timezone");
      });
    }

    function renderChart(indices, hourly, current) {
      const chart = field("chart");
      const series = indices.slice(0, 12).map((index, i) => i ? hourly.temperature_2m[index] : current.temperature_2m);
      chart.hidden = series.length < 2 || !series.every(Number.isFinite);
      if (chart.hidden) return;
      const low = Math.min(...series) - 1;
      const high = Math.max(...series) + 1;
      const points = series.map((value, i) => [14 + i * 472 / (series.length - 1), 77 - (value - low) / (high - low) * 52]);
      const poly = points.map(point => point.join(",")).join(" ");
      const labels = points.map(([x, y], i) => {
        const last = i === points.length - 1;
        if (i % 3 !== 0 && !last) return "";
        const align = i === 0 ? "start" : last ? "end" : "middle";
        return '<circle cx="' + x + '" cy="' + y + '" r="3" fill="#a8dfc6"/>'
          + '<text x="' + x + '" y="' + (y - 10) + '" text-anchor="' + align + '">' + degree(series[i]) + '</text>'
          + '<text x="' + x + '" y="100" text-anchor="' + align + '">' + timeOf(hourly.time[indices[i]]) + '</text>';
      }).join("");
      chart.innerHTML = '<defs><linearGradient id="weather-chart-area" x1="0" y1="0" x2="0" y2="1">'
        + '<stop stop-color="#a8dfc6" stop-opacity=".26"/><stop offset="1" stop-color="#a8dfc6" stop-opacity="0"/>'
        + '</linearGradient></defs><path d="M14 83H486" stroke="#ffffff22"/>'
        + '<polygon points="14,83 ' + poly + ' 486,83" fill="url(#weather-chart-area)"/>'
        + '<polyline points="' + poly + '" fill="none" stroke="#a8dfc6" stroke-width="2.3" stroke-linejoin="round"/>' + labels;
    }

    function renderForecast({ resetHours = false } = {}) {
      updateUnits();
      if (!forecast) return;
      const { current, hourly, daily } = forecast;
      field("city").textContent = place.name;
      field("localtime").textContent = dayLabel.format(calendarDate(current.time)) + " · " + timeOf(current.time) + " местное время";
      const now = degree(current.temperature_2m);
      field("temp").innerHTML = now === "—" ? now : now.slice(0, -1) + "<sup>°</sup>";
      field("large-icon").innerHTML = weatherIcon(current.weather_code, Boolean(current.is_day));
      field("condition").textContent = description(current.weather_code);
      field("feels").textContent = "Ощущается как " + degree(current.apparent_temperature);
      field("maxmin").textContent = "↑ " + degree(daily.temperature_2m_max[0]) + "  ↓ " + degree(daily.temperature_2m_min[0]);

      const start = forecastStart(hourly.time, current.time);
      const indices = Array.from({ length: Math.min(24, hourly.time.length - start) }, (_, offset) => start + offset);
      const hourStrip = field("hours");
      const scrollLeft = resetHours ? 0 : hourStrip.scrollLeft;
      hourStrip.innerHTML = indices.map((i, offset) => {
        const item = offset ? {
          time: timeOf(hourly.time[i]), code: hourly.weather_code[i],
          day: hourly.is_day[i], temp: hourly.temperature_2m[i],
        } : { time: "Сейчас", code: current.weather_code, day: current.is_day, temp: current.temperature_2m };
        return '<div class="hour' + (offset ? "" : " now") + '"><span class="hour-time">' + item.time + '</span>'
          + weatherIcon(item.code, Boolean(item.day)) + '<span class="hour-temp">' + degree(item.temp)
          + '</span><span class="hour-rain">' + displayPercent(hourly.precipitation_probability[i]) + '</span></div>';
      }).join("");
      hourStrip.scrollLeft = scrollLeft;

      const low = Math.min(...daily.temperature_2m_min.filter(Number.isFinite));
      const high = Math.max(...daily.temperature_2m_max.filter(Number.isFinite));
      const span = Math.max(1, high - low);
      field("week").innerHTML = daily.time.slice(0, 7).map((date, index) => {
        const min = daily.temperature_2m_min[index];
        const max = daily.temperature_2m_max[index];
        const hasRange = Number.isFinite(min) && Number.isFinite(max) && Number.isFinite(span);
        const left = hasRange ? (min - low) / span * 100 : 0;
        const width = hasRange ? Math.min(100 - left, Math.max(3, (max - min) / span * 100)) : 0;
        const day = index ? weekday.format(calendarDate(date)) : "Сегодня";
        return '<div class="week-row"><span>' + day + '</span><span title="' + description(daily.weather_code[index]) + '">'
          + weatherIcon(daily.weather_code[index]) + '</span><span class="low">' + degree(min)
          + '</span><span class="range" role="img" aria-label="От ' + degree(min) + ' до ' + degree(max)
          + '"><i style="left:' + left + '%;width:' + width + '%"></i></span><span class="high">' + degree(max) + '</span></div>';
      }).join("");
      renderMetrics(current, daily, hourly.precipitation_probability[start]);
      renderChart(indices, hourly, current);
      field("summary").textContent = "Сегодня: от " + degree(daily.temperature_2m_min[0]) + " до "
        + degree(daily.temperature_2m_max[0]) + ". " + description(daily.weather_code[0]) + ".";
      panels.hidden = false;
      void updateScene(current, daily.sunrise[0], daily.sunset[0]);
    }

    async function load(target, { persist = false } = {}) {
      forecastRequest?.abort();
      const controller = new AbortController();
      forecastRequest = controller;
      root.classList.add("loading");
      panels.setAttribute("aria-busy", "true");
      notice(forecast ? "Обновляем прогноз…" : "Загружаем прогноз…");
      try {
        const params = new URLSearchParams({ latitude: target.latitude, longitude: target.longitude });
        const result = await request("api/weather/forecast?" + params, controller.signal);
        if (controller.signal.aborted) return;
        if (!validForecast(result)) throw new Error("Invalid forecast");
        const resetHours = !forecast || target !== place;
        forecast = result;
        forecastAt = Date.now();
        place = target;
        if (persist) saveSetting("place", JSON.stringify(target));
        renderForecast({ resetHours });
        notice("");
      } catch {
        if (!controller.signal.aborted) {
          notice("Не удалось загрузить прогноз для «" + target.name + "»."
            + (forecast ? " Показан предыдущий прогноз." : ""), () => load(target, { persist }));
        }
      } finally {
        if (forecastRequest === controller) {
          root.classList.remove("loading");
          panels.setAttribute("aria-busy", "false");
          forecastRequest = null;
        }
      }
    }

    function setChoices(items) {
      suggestions.replaceChildren();
      searchInput.setAttribute("aria-expanded", String(items.length > 0));
      for (const item of items) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = item.name;
        const region = document.createElement("small");
        region.textContent = [item.admin1, item.country].filter(value => typeof value === "string" && value).join(", ");
        if (region.textContent) button.append(region);
        button.onclick = () => {
          locationSequence += 1;
          locationButton.disabled = false;
          setChoices([]);
          searchInput.value = "";
          void load({ name: item.name, latitude: item.latitude, longitude: item.longitude }, { persist: true });
        };
        suggestions.append(button);
      }
    }

    async function search(name, submitted) {
      if (name.length < 2) return;
      searchRequest?.abort();
      const controller = new AbortController();
      searchRequest = controller;
      try {
        const data = await request("api/weather/search?" + new URLSearchParams({ name }), controller.signal);
        if (controller.signal.aborted) return;
        const items = Array.isArray(data?.results) ? data.results.filter(validPlace) : [];
        setChoices(items);
        if (!items.length && submitted) notice("Город не найден. Попробуйте другое название.");
        else if (items.length) {
          if (!forecastRequest) notice("");
          if (submitted) suggestions.firstElementChild?.focus();
        }
      } catch {
        if (!controller.signal.aborted && submitted) {
          notice("Поиск города недоступен. Попробуйте ещё раз.", () => search(name, true));
        }
      } finally {
        if (searchRequest === controller) searchRequest = null;
      }
    }

    function stopSearch() {
      clearTimeout(searchTimer);
      searchRequest?.abort();
      setChoices([]);
    }

    searchInput.addEventListener("input", () => {
      stopSearch();
      searchTimer = setTimeout(() => search(searchInput.value.trim(), false), 300);
    });
    field("search-form").addEventListener("submit", event => {
      event.preventDefault();
      clearTimeout(searchTimer);
      if (suggestions.firstElementChild) suggestions.firstElementChild.focus();
      else void search(searchInput.value.trim(), true);
    });
    field("search-form").addEventListener("keydown", event => {
      if (event.key === "Escape") stopSearch();
      if (event.key === "ArrowDown" && suggestions.firstElementChild) {
        event.preventDefault();
        suggestions.firstElementChild.focus();
      }
    });
    root.addEventListener("click", event => {
      if (!event.target.closest(".search-wrap")) stopSearch();
    });

    locationButton.onclick = () => {
      const fail = () => notice("Геолокация недоступна. Найдите город вручную.");
      if (!navigator.geolocation) return fail();
      const sequence = ++locationSequence;
      locationButton.disabled = true;
      const finish = () => {
        if (!active || locationSequence !== sequence) return false;
        locationButton.disabled = false;
        return true;
      };
      try {
        navigator.geolocation.getCurrentPosition(position => {
          if (!finish()) return;
          const { latitude, longitude } = position.coords;
          void load({ name: "Моё местоположение", latitude, longitude });
        }, () => { if (finish()) fail(); }, { timeout: 12000, maximumAge: 300000 });
      } catch {
        if (finish()) fail();
      }
    };
    field("retry").onclick = () => retry?.();
    for (const value of ["C", "F"]) {
      field(value.toLowerCase()).onclick = () => {
        unit = value;
        saveSetting("unit", unit);
        renderForecast();
      };
    }

    return {
      show() {
        active = true;
        renderForecast();
        if (!forecast || Date.now() - forecastAt >= 900000) void load(place);
        refreshTimer = setInterval(() => {
          if (!document.hidden && !forecastRequest) void load(place);
        }, 900000);
      },
      hide() {
        active = false;
        clearInterval(refreshTimer);
        forecastRequest?.abort();
        if (pictureRequest) {
          pictureRequest.abort();
          sceneKey = undefined;
        }
        stopSearch();
        locationSequence += 1;
        locationButton.disabled = false;
      },
    };
  }

  return { mount, temperature, localPhase, forecastStart, storedPlace };
})();

if (typeof module !== "undefined") module.exports = Weather;
