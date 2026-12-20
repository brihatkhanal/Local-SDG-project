const STORAGE_KEYS = {
  theme: "ww_theme",
  recent: "ww_recent",
  favourites: "ww_favourites",
  userRecords: "ww_user_records"
};

const MAX_BAR_HOURS = 6;

let allRecords = [];
let currentTole = "Baneshwor";
let currentPastDays = [];
let selectedHistoryDate = null;
let showFavsOnly = false;

const body = document.body;
const themeBtn = document.getElementById("theme-toggle");
const toleInput = document.getElementById("tole-input");
const searchBtn = document.getElementById("search-btn");
const myLocBtn = document.getElementById("my-location-btn");
const messageEl = document.getElementById("message");
const recentList = document.getElementById("recent-list");
const placeEl = document.getElementById("searched-place");
const tipText = document.getElementById("tip-text");
const timeFmtRadios = document.querySelectorAll('input[name="timefmt"]');

const historyPlaceEl = document.getElementById("history-place");
const historySubtitleEl = document.getElementById("history-subtitle");
const historyDateInput = document.getElementById("history-date-input");
const prevDateBtn = document.getElementById("prev-date-btn");
const nextDateBtn = document.getElementById("next-date-btn");
const historyCardHeading = document.getElementById("history-card-heading");
const supplyDaysEl = document.getElementById("supply-days");
const avgHoursEl = document.getElementById("avg-hours");
const avgTankerEl = document.getElementById("avg-tanker");
const poorDaysEl = document.getElementById("poor-days");

const filterSearch = document.getElementById("filter-search");
const filterTole = document.getElementById("filter-tole");
const filterSupply = document.getElementById("filter-supply");
const filterQuality = document.getElementById("filter-quality");
const sortBySelect = document.getElementById("sort-by");
const favFilterBtn = document.getElementById("fav-filter-btn");
const copyLinkBtn = document.getElementById("copy-link-btn");
const recordsGrid = document.getElementById("records-grid");
const recordsEmpty = document.getElementById("records-empty");
const expCountEl = document.getElementById("exp-count");
const expSupplyDaysEl = document.getElementById("exp-supply-days");
const expAvgHoursEl = document.getElementById("exp-avg-hours");
const expFavCountEl = document.getElementById("exp-fav-count");

const recordForm = document.getElementById("record-form");
const formSuccess = document.getElementById("form-success");
const formSupplied = document.getElementById("form-supplied");
const supplyOnlyFields = ["form-start", "form-hours", "form-pressure", "form-quality"].map((id) =>
  document.getElementById(id)
);

/* ---------- helpers ---------- */

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

const readStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable (private mode / quota) - ignore
  }
};

const showMessage = (text) => {
  messageEl.textContent = text;
};

/* ---------- theme ---------- */

const applyTheme = (theme) => {
  const isDark = theme === "dark";
  body.classList.toggle("dark", isDark);
  themeBtn.textContent = isDark ? "☀️ Light" : "🌙 Dark";
  themeBtn.setAttribute("aria-pressed", String(isDark));
};

themeBtn.addEventListener("click", () => {
  const next = body.classList.contains("dark") ? "light" : "dark";
  applyTheme(next);
  writeStorage(STORAGE_KEYS.theme, next);
});

applyTheme(readStorage(STORAGE_KEYS.theme, "light"));

/* ---------- time + formatting ---------- */

const getTimeFmt = () => {
  const checked = document.querySelector('input[name="timefmt"]:checked');
  return checked ? checked.value : "12";
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

const fromMinutes = (mins) => {
  const t = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

const formatClock = (hhmm) => {
  if (getTimeFmt() === "24") return hhmm;
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
};

const formatRange = (rec) => {
  if (!rec.supplied || !rec.startTime) return "--";
  const end = fromMinutes(toMinutes(rec.startTime) + Math.round(rec.hours * 60));
  return `${formatClock(rec.startTime)} – ${formatClock(end)}`;
};

const formatMoney = (amount) =>
  amount === null || amount === undefined || Number.isNaN(amount)
    ? "--"
    : `Rs ${Math.round(amount).toLocaleString("en-IN")}`;

const formatHours = (h) => (h === null || h === undefined ? "--" : `${Number(h.toFixed(1))} h`);

const formatReadableDate = (dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
};

/* ---------- data helpers ---------- */

const getToles = () => [...new Set(allRecords.map((r) => r.tole))].sort();

const getToleDays = (toleName) =>
  allRecords
    .filter((r) => r.tole.toLowerCase() === toleName.toLowerCase())
    .sort((a, b) => a.date.localeCompare(b.date));

// Index of today's record, or of the latest record on/before today, or the first record.
const getTodayIndex = (days) => {
  const todayStr = new Date().toLocaleDateString("en-CA");
  let idx = -1;
  days.forEach((d, i) => {
    if (d.date <= todayStr) idx = i;
  });
  return idx !== -1 ? idx : 0;
};

const computeSummary = (list) => {
  const supplied = list.filter((r) => r.supplied);
  const priced = list.filter((r) => r.tankerPrice !== null && r.tankerPrice !== undefined);
  return {
    count: list.length,
    supplyDays: supplied.length,
    avgHours: supplied.length ? supplied.reduce((s, r) => s + r.hours, 0) / supplied.length : null,
    avgTanker: priced.length ? priced.reduce((s, r) => s + r.tankerPrice, 0) / priced.length : null,
    poorQuality: supplied.filter((r) => r.quality !== "Clear").length
  };
};

/* ---------- report cards ---------- */

const fillCard = (id, rec) => {
  const card = document.getElementById(id);
  const set = (cls, text) => {
    card.querySelector(`.${cls}`).textContent = text;
  };
  card.classList.toggle("card-nosupply", Boolean(rec) && !rec.supplied);

  if (!rec) {
    set("date", "Date: no data");
    set("icon", "❓");
    set("status", "Supply: --");
    set("time", "Time: --");
    set("hours", "Duration: -- h");
    set("pressure", "Pressure: --");
    set("quality", "Quality: --");
    set("tanker", "Tanker: --");
    return;
  }

  set("date", `Date: ${rec.date}`);
  set("icon", rec.supplied ? "💧" : "🚫");
  set("status", rec.supplied ? "Supply: Yes" : "Supply: None");
  set("time", `Time: ${formatRange(rec)}`);
  set("hours", rec.supplied ? `Duration: ${formatHours(rec.hours)}` : "Duration: --");
  set("pressure", `Pressure: ${rec.pressure}`);
  set("quality", `Quality: ${rec.quality}`);
  set(
    "tanker",
    rec.tankerPrice === null || rec.tankerPrice === undefined
      ? "Tanker: not bought"
      : `Tanker: ${formatMoney(rec.tankerPrice)}`
  );
};

const makeTip = (today, tomorrow) => {
  if (!today) return "No tip available.";
  if (!today.supplied) {
    return tomorrow && tomorrow.supplied
      ? `No supply today. Next supply: tomorrow at ${formatClock(tomorrow.startTime)} — store water if you can 🪣`
      : "No supply today — consider ordering a tanker early 🚚";
  }
  if (today.quality === "Muddy") return "Water looks muddy — let it settle, then filter and boil before drinking 🔥";
  if (today.quality === "Slightly cloudy") return "Water is slightly cloudy — filter and boil before drinking 🔥";
  if (today.pressure === "Low") return "Low pressure today — start filling containers as soon as water arrives 🪣";
  return `Supply starts at ${formatClock(today.startTime)} for ${formatHours(today.hours)} — fill your containers 🪣`;
};

/* ---------- history ---------- */

const renderSelectedHistoryCard = (dateStr) => {
  const idx = currentPastDays.findIndex((d) => d.date === dateStr);
  if (idx === -1) {
    historyCardHeading.textContent = "No Data";
    fillCard("card-history", null);
    prevDateBtn.disabled = true;
    nextDateBtn.disabled = true;
    return;
  }
  selectedHistoryDate = dateStr;
  historyDateInput.value = dateStr;
  const day = currentPastDays[idx];
  historyCardHeading.textContent = formatReadableDate(day.date);
  fillCard("card-history", day);
  prevDateBtn.disabled = idx <= 0;
  nextDateBtn.disabled = idx >= currentPastDays.length - 1;
};

const showHistory = (toleName, days, todayIndex) => {
  const start = Math.max(0, todayIndex - 15);
  currentPastDays = days.slice(start, todayIndex);
  historyPlaceEl.textContent = toleName;

  if (currentPastDays.length === 0) {
    historySubtitleEl.textContent = "No historical data available prior to today.";
    supplyDaysEl.textContent = "--";
    avgHoursEl.textContent = "--";
    avgTankerEl.textContent = "--";
    poorDaysEl.textContent = "--";
    historyDateInput.disabled = true;
    renderSelectedHistoryCard(null);
    return;
  }

  const minDate = currentPastDays[0].date;
  const maxDate = currentPastDays[currentPastDays.length - 1].date;
  historySubtitleEl.textContent =
    `Select any date from ${minDate} to ${maxDate} (${currentPastDays.length} days prior to ${days[todayIndex].date})`;

  const summary = computeSummary(currentPastDays);
  supplyDaysEl.textContent = `${summary.supplyDays} of ${summary.count}`;
  avgHoursEl.textContent = formatHours(summary.avgHours);
  avgTankerEl.textContent = formatMoney(summary.avgTanker);
  poorDaysEl.textContent = `${summary.poorQuality} ${summary.poorQuality === 1 ? "day" : "days"}`;

  historyDateInput.disabled = false;
  historyDateInput.min = minDate;
  historyDateInput.max = maxDate;

  const stillValid = currentPastDays.some((d) => d.date === selectedHistoryDate);
  renderSelectedHistoryCard(stillValid ? selectedHistoryDate : maxDate);
};

const showReport = (toleName) => {
  const days = getToleDays(toleName);
  if (days.length === 0) {
    showMessage(`Tole not found. Try: ${getToles().join(", ")}`);
    return false;
  }
  const i = getTodayIndex(days);
  currentTole = days[0].tole;
  placeEl.textContent = currentTole;
  fillCard("card-yesterday", days[i - 1]);
  fillCard("card-today", days[i]);
  fillCard("card-tomorrow", days[i + 1]);
  tipText.textContent = makeTip(days[i], days[i + 1]);
  showHistory(currentTole, days, i);
  return true;
};

/* ---------- recent searches ---------- */

const drawRecent = () => {
  const list = readStorage(STORAGE_KEYS.recent, []);
  recentList.innerHTML = list
    .map((name) => `<li><button type="button" data-tole="${escapeHtml(name)}">${escapeHtml(name)}</button></li>`)
    .join("");
};

const addRecent = (name) => {
  const prev = readStorage(STORAGE_KEYS.recent, []);
  const next = [name, ...prev.filter((n) => n !== name)].slice(0, 5);
  writeStorage(STORAGE_KEYS.recent, next);
  drawRecent();
};

recentList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-tole]");
  if (!btn) return;
  toleInput.value = btn.dataset.tole;
  handleToleSearch();
});

/* ---------- explorer ---------- */

const populateFilterDropdowns = () => {
  const savedTole = filterTole.value;
  const savedQuality = filterQuality.value;

  const toles = getToles();
  const qualities = [
    ...new Set(allRecords.filter((r) => r.supplied).map((r) => r.quality))
  ].sort();

  filterTole.innerHTML =
    `<option value="all">All Toles</option>` +
    toles.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");

  filterQuality.innerHTML =
    `<option value="all">All Qualities</option>` +
    qualities.map((q) => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join("");

  if (toles.includes(savedTole)) filterTole.value = savedTole;
  if (qualities.includes(savedQuality)) filterQuality.value = savedQuality;
};

const getFilteredRecords = () => {
  const query = filterSearch.value.trim().toLowerCase();
  const toleVal = filterTole.value;
  const supplyVal = filterSupply.value;
  const qualityVal = filterQuality.value;
  const favs = readStorage(STORAGE_KEYS.favourites, []);

  const filtered = allRecords.filter((rec) => {
    const matchesQuery =
      !query ||
      rec.tole.toLowerCase().includes(query) ||
      rec.date.toLowerCase().includes(query) ||
      rec.quality.toLowerCase().includes(query);
    const matchesTole = toleVal === "all" || rec.tole === toleVal;
    const matchesSupply =
      supplyVal === "all" || (supplyVal === "yes" ? rec.supplied : !rec.supplied);
    const matchesQuality = qualityVal === "all" || rec.quality === qualityVal;
    const matchesFav = !showFavsOnly || favs.includes(rec.id);
    return matchesQuery && matchesTole && matchesSupply && matchesQuality && matchesFav;
  });

  const [field, dir] = sortBySelect.value.split("-");
  const factor = dir === "asc" ? 1 : -1;
  return [...filtered].sort((a, b) => {
    if (field === "date") return a.date.localeCompare(b.date) * factor;
    // records without a tanker price sort as lowest
    return ((a[field] ?? -1) - (b[field] ?? -1)) * factor;
  });
};

const renderExplorer = () => {
  const list = getFilteredRecords();
  const favs = readStorage(STORAGE_KEYS.favourites, []);
  const summary = computeSummary(list);

  expCountEl.textContent = summary.count;
  expSupplyDaysEl.textContent = summary.supplyDays;
  expAvgHoursEl.textContent = formatHours(summary.avgHours);
  expFavCountEl.textContent = favs.length;

  recordsEmpty.hidden = list.length > 0;

  recordsGrid.innerHTML = list
    .map((rec) => {
      const isFav = favs.includes(rec.id);
      const barWidth = Math.min(100, Math.round((rec.hours / MAX_BAR_HOURS) * 100));
      const tole = escapeHtml(rec.tole);
      const tankerText =
        rec.tankerPrice === null || rec.tankerPrice === undefined
          ? "Tanker: not bought"
          : `Tanker: ${formatMoney(rec.tankerPrice)}`;
      return `
        <article class="card${rec.supplied ? "" : " card-nosupply"}" data-id="${escapeHtml(rec.id)}">
          <div class="record-card-header">
            <h3>${tole}</h3>
            <button
              type="button"
              class="fav-btn"
              data-fav-id="${escapeHtml(rec.id)}"
              aria-pressed="${isFav}"
              aria-label="${isFav ? "Remove bookmark" : "Bookmark"} ${tole} ${escapeHtml(rec.date)}">
              ${isFav ? "★" : "☆"}
            </button>
          </div>
          <p class="date">${formatReadableDate(rec.date)} (${escapeHtml(rec.date)})</p>
          <p class="icon" aria-hidden="true">${rec.supplied ? "💧" : "🚫"}</p>
          <p class="status">${rec.supplied ? "Supply: Yes" : "Supply: None"}</p>
          <p class="time">Time: ${escapeHtml(formatRange(rec))}</p>
          <p class="pressure">Pressure: ${escapeHtml(rec.pressure)}</p>
          <p class="quality">Quality: ${escapeHtml(rec.quality)}</p>
          <p class="tanker">${tankerText}</p>
          <div class="hours-bar-wrap" aria-label="Supply hours bar">
            <div class="hours-bar-label">
              <span>Supply Hours</span>
              <span>${rec.supplied ? formatHours(rec.hours) : "0 h"}</span>
            </div>
            <div class="hours-bar-track">
              <div class="hours-bar-fill" style="width: ${barWidth}%;"></div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
};

recordsGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-fav-id]");
  if (!btn) return;
  const id = btn.dataset.favId;
  const favs = readStorage(STORAGE_KEYS.favourites, []);
  const updated = favs.includes(id) ? favs.filter((item) => item !== id) : [...favs, id];
  writeStorage(STORAGE_KEYS.favourites, updated);
  renderExplorer();
});

const applyUrlParams = () => {
  const params = new URLSearchParams(window.location.search);
  const toleParam = params.get("tole");
  const qualityParam = params.get("quality");
  const supplyParam = params.get("supply");
  const queryParam = params.get("q");
  if (toleParam && [...filterTole.options].some((o) => o.value === toleParam)) {
    filterTole.value = toleParam;
  }
  if (qualityParam && [...filterQuality.options].some((o) => o.value === qualityParam)) {
    filterQuality.value = qualityParam;
  }
  if (supplyParam && [...filterSupply.options].some((o) => o.value === supplyParam)) {
    filterSupply.value = supplyParam;
  }
  if (queryParam) filterSearch.value = queryParam;
};

copyLinkBtn.addEventListener("click", () => {
  const params = new URLSearchParams();
  if (filterTole.value !== "all") params.set("tole", filterTole.value);
  if (filterSupply.value !== "all") params.set("supply", filterSupply.value);
  if (filterQuality.value !== "all") params.set("quality", filterQuality.value);
  if (filterSearch.value.trim()) params.set("q", filterSearch.value.trim());
  const url = `${window.location.origin}${window.location.pathname}${params.toString() ? `?${params}` : ""}#explorer-section`;
  navigator.clipboard?.writeText(url).catch(() => {});
  const original = copyLinkBtn.textContent;
  copyLinkBtn.textContent = "✅ Link Copied!";
  setTimeout(() => { copyLinkBtn.textContent = original; }, 1800);
});

/* ---------- report form ---------- */

const clearErrors = () => {
  document.querySelectorAll(".error-msg").forEach((el) => { el.textContent = ""; });
  formSuccess.textContent = "";
};

const setError = (field, text) => {
  const el = document.getElementById(`err-${field}`);
  if (el) el.textContent = text;
};

// Time, duration, pressure and quality only apply when water actually came.
const syncSupplyFields = () => {
  const noSupply = formSupplied.value === "no";
  supplyOnlyFields.forEach((el) => {
    el.disabled = noSupply;
    if (noSupply) el.value = "";
  });
};

formSupplied.addEventListener("change", syncSupplyFields);

recordForm.addEventListener("submit", (e) => {
  e.preventDefault();
  clearErrors();

  const toleRaw = document.getElementById("form-tole").value.trim();
  const date = document.getElementById("form-date").value;
  const suppliedRaw = formSupplied.value;
  const startTime = document.getElementById("form-start").value;
  const hoursRaw = document.getElementById("form-hours").value;
  const pressure = document.getElementById("form-pressure").value;
  const quality = document.getElementById("form-quality").value;
  const tankerRaw = document.getElementById("form-tanker").value;

  let valid = true;
  if (toleRaw.length < 2) { setError("tole", "Please enter a tole name (at least 2 letters)."); valid = false; }
  if (!date) { setError("date", "Please select a valid date."); valid = false; }
  if (!suppliedRaw) { setError("supplied", "Please say whether water was supplied."); valid = false; }

  const supplied = suppliedRaw === "yes";
  let hours = 0;
  if (supplied) {
    if (!startTime) { setError("startTime", "Enter the time the water started."); valid = false; }
    hours = Number(hoursRaw);
    if (hoursRaw === "" || Number.isNaN(hours) || hours <= 0 || hours > 24) {
      setError("hours", "Duration must be more than 0 and at most 24 hours.");
      valid = false;
    }
    if (!pressure) { setError("pressure", "Please choose a pressure."); valid = false; }
    if (!quality) { setError("quality", "Please choose the water quality."); valid = false; }
  }

  let tankerPrice = null;
  if (tankerRaw !== "") {
    tankerPrice = Number(tankerRaw);
    if (Number.isNaN(tankerPrice) || tankerPrice < 0) {
      setError("tankerPrice", "Tanker price must be 0 or greater.");
      valid = false;
    }
  }

  // Reuse the existing spelling / coordinates if this tole is already known.
  const known = allRecords.find((r) => r.tole.toLowerCase() === toleRaw.toLowerCase());
  const tole = known ? known.tole : toleRaw;

  if (valid && allRecords.some((r) => r.tole.toLowerCase() === tole.toLowerCase() && r.date === date)) {
    setError("date", "A record for this tole and date already exists.");
    valid = false;
  }

  if (!valid) return;

  const newRecord = {
    id: `${tole.toLowerCase().replace(/\s+/g, "-")}-${date}-${Date.now()}`,
    tole,
    lat: known ? known.lat : null,
    lon: known ? known.lon : null,
    date,
    supplied,
    startTime: supplied ? startTime : null,
    hours: supplied ? hours : 0,
    pressure: supplied ? pressure : "N/A",
    quality: supplied ? quality : "N/A",
    tankerPrice
  };

  const saved = readStorage(STORAGE_KEYS.userRecords, []);
  writeStorage(STORAGE_KEYS.userRecords, [newRecord, ...saved]);

  allRecords = [newRecord, ...allRecords];
  populateFilterDropdowns();
  renderExplorer();
  showReport(tole);

  recordForm.reset();
  syncSupplyFields();
  formSuccess.textContent = `Saved observation for ${tole} (${date}) to your browser!`;
});

/* ---------- search + location ---------- */

const handleToleSearch = () => {
  const input = toleInput.value.trim();
  if (!input) {
    showMessage("Please type a tole name first.");
    return;
  }
  const match = getToles().find((t) => t.toLowerCase() === input.toLowerCase());
  if (!match) {
    showMessage(`Tole not found. Try: ${getToles().join(", ")}`);
    return;
  }
  showMessage("");
  if (showReport(match)) addRecent(match);
};

const handleMyLocation = () => {
  if (!navigator.geolocation) {
    showMessage("Geolocation is not supported by your browser.");
    return;
  }
  showMessage("Finding your nearest tole...");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const closest = allRecords
        .filter((rec) => typeof rec.lat === "number" && typeof rec.lon === "number")
        .reduce((best, rec) => {
          const dist = (rec.lat - latitude) ** 2 + (rec.lon - longitude) ** 2;
          return !best || dist < best.dist ? { tole: rec.tole, dist } : best;
        }, null);

      if (closest) {
        toleInput.value = closest.tole;
        showMessage(`Nearest tole with data: ${closest.tole}`);
        if (showReport(closest.tole)) addRecent(closest.tole);
      } else {
        showMessage("No tole with location data is available.");
      }
    },
    () => showMessage("Could not access your location.")
  );
};

/* ---------- startup ---------- */

const loadData = async () => {
  showMessage("Loading water data...");
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} loading data.json`);
    const json = await res.json();
    const userRecords = readStorage(STORAGE_KEYS.userRecords, []);
    allRecords = [...userRecords, ...json.records];
    showMessage("");
  } catch (err) {
    console.error(err);
    showMessage("Could not load data.json. Open this page with VS Code Live Server or GitHub Pages.");
    recordsEmpty.hidden = false;
    recordsEmpty.textContent = "Failed to load water data from data.json. Please run using a local server.";
    return;
  }

  populateFilterDropdowns();
  applyUrlParams();
  drawRecent();
  if (!showReport(currentTole) && allRecords.length > 0) showReport(allRecords[0].tole);
  renderExplorer();
};

searchBtn.addEventListener("click", handleToleSearch);
myLocBtn.addEventListener("click", handleMyLocation);
toleInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleToleSearch();
});

timeFmtRadios.forEach((radio) =>
  radio.addEventListener("change", () => {
    showReport(currentTole);
    renderExplorer();
  })
);

historyDateInput.addEventListener("change", () => {
  if (historyDateInput.value) renderSelectedHistoryCard(historyDateInput.value);
});

prevDateBtn.addEventListener("click", () => {
  const idx = currentPastDays.findIndex((d) => d.date === selectedHistoryDate);
  if (idx > 0) renderSelectedHistoryCard(currentPastDays[idx - 1].date);
});

nextDateBtn.addEventListener("click", () => {
  const idx = currentPastDays.findIndex((d) => d.date === selectedHistoryDate);
  if (idx !== -1 && idx < currentPastDays.length - 1) {
    renderSelectedHistoryCard(currentPastDays[idx + 1].date);
  }
});

[filterSearch, filterTole, filterSupply, filterQuality, sortBySelect].forEach((el) => {
  el.addEventListener("input", renderExplorer);
  el.addEventListener("change", renderExplorer);
});

favFilterBtn.addEventListener("click", () => {
  showFavsOnly = !showFavsOnly;
  favFilterBtn.setAttribute("aria-pressed", String(showFavsOnly));
  favFilterBtn.textContent = showFavsOnly ? "★ Showing Favourites" : "☆ Favourites Only";
  renderExplorer();
});

loadData();
