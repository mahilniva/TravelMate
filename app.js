let destinations = [];
let map = null;
let touristPlaces = [];
let activeDestinationMarker = null;

// Map layer globals
const OOTY_BOUNDS = window.L ? L.latLngBounds([11.30, 76.55], [11.55, 76.85]) : null;
let osmBaseLayer = null;
let ootyOfflineLayer = null;
let destinationMarkersGroup = null;
let searchMarkersGroup = null;
let poiMarkersGroup = null;
let mapResizeObserver = null;

// Connect HTML elements
const destinationList = document.getElementById("destinationList");
const searchInput = document.getElementById("searchInput");
const details = document.getElementById("details");

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function makeOfflineArtwork(label = "Destination") {
  const clean = String(label || "Destination")
    .replace(/[<>&"]/g, "")
    .slice(0, 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380">
    <rect width="640" height="380" fill="#1E4D3A"/>
    <rect x="22" y="22" width="596" height="336" rx="22" fill="none" stroke="#DDD0BC" stroke-opacity="0.45"/>
    <text x="320" y="182" text-anchor="middle" fill="#F5F1E8" font-family="Georgia, serif" font-size="30">${clean}</text>
    <text x="320" y="220" text-anchor="middle" fill="#E0A22B" font-family="sans-serif" font-size="13" letter-spacing="3">TRAVELMATE</text>
  </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

// ------------------------------------------------------------
// Light / Dark Theme Switcher
// ------------------------------------------------------------
function applyTravelMateTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);

  const meta = document.getElementById("tmThemeColor");
  if (meta) meta.setAttribute("content", next === "dark" ? "#0A0F0D" : "#ECE9E0");

  const btn = document.getElementById("themeToggleBtn");
  if (btn) {
    const label = next === "dark" ? "Switch to light theme" : "Switch to dark theme";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.setAttribute("aria-pressed", String(next === "dark"));
  }

  if (typeof window.syncTravelMateMapTheme === "function") {
    window.syncTravelMateMapTheme(next);
  }

  try {
    localStorage.setItem("travelMateTheme", next);
  } catch (_) {}
}

function toggleTravelMateTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyTravelMateTheme(current === "dark" ? "light" : "dark");
}

window.toggleTravelMateTheme = toggleTravelMateTheme;

document.addEventListener("DOMContentLoaded", () => {
  const initialTheme = document.documentElement.getAttribute("data-theme") || "light";
  applyTravelMateTheme(initialTheme);

  const btn = document.getElementById("themeToggleBtn");
  if (btn) btn.addEventListener("click", toggleTravelMateTheme);
});

// ------------------------------------------------------------
// Live Bento Dashboard Widget Sync
// ------------------------------------------------------------
function updateBentoWidgets() {
  try {
    const budgetEl = document.getElementById("bentoBudgetValue");
    const budgetSubEl = document.getElementById("bentoBudgetSub");
    const savedBudget = JSON.parse(localStorage.getItem("travelMateBudget"));
    if (budgetEl) {
      if (savedBudget && Number.isFinite(Number(savedBudget.total))) {
        budgetEl.textContent = "₹" + Number(savedBudget.total).toLocaleString("en-IN", {
          maximumFractionDigits: 0
        });
        if (budgetSubEl) budgetSubEl.textContent = "Estimated total saved on device";
      } else {
        budgetEl.textContent = "₹0";
        if (budgetSubEl) budgetSubEl.textContent = "Stay, food & travel";
      }
    }

    const tripEl = document.getElementById("bentoTripValue");
    const tripSubEl = document.getElementById("bentoTripSub");
    const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
    const tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
    if (tripEl) {
      if (savedDates && savedDates.totalDays) {
        tripEl.textContent = `${savedDates.totalDays} Day${savedDates.totalDays === 1 ? "" : "s"}`;
        if (tripSubEl) {
          tripSubEl.textContent =
            tripPlaces.length > 0
              ? `${tripPlaces.length} stop${tripPlaces.length === 1 ? "" : "s"} · ${savedDates.startDate}`
              : `${savedDates.startDate} to ${savedDates.endDate}`;
        }
      } else if (tripPlaces.length > 0) {
        tripEl.textContent = `${tripPlaces.length} Stop${tripPlaces.length === 1 ? "" : "s"}`;
        if (tripSubEl) tripSubEl.textContent = "Add dates to complete plan";
      } else {
        tripEl.textContent = "Plan";
        if (tripSubEl) tripSubEl.textContent = "Set dates & day-wise stops";
      }
    }

    const packVal = document.getElementById("bentoPackValue");
    const packSub = document.getElementById("bentoPackSub");
    const packBar = document.getElementById("bentoPackBar");
    const items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
    const totalItems = items.length;
    const packedItems = items.filter((item) => item.packed).length;
    const pct = totalItems === 0 ? 0 : Math.round((packedItems / totalItems) * 100);
    if (packVal) packVal.textContent = `${pct}%`;
    if (packSub) packSub.textContent = `${packedItems}/${totalItems} items`;
    if (packBar) packBar.style.width = `${pct}%`;

    const favVal = document.getElementById("bentoFavValue");
    const favSub = document.getElementById("bentoFavSub");
    const favs = JSON.parse(localStorage.getItem("travelMateFavourites")) || [];
    if (favVal) favVal.textContent = String(favs.length);
    if (favSub) favSub.textContent = favs.length > 0 ? favs[0] : "Favourites";

    const destCountEl = document.getElementById("bentoDestCount");
    if (destCountEl) destCountEl.textContent = String(Array.isArray(destinations) ? destinations.length : 0);

    const weatherVal = document.getElementById("bentoWeatherValue");
    const weatherSub = document.getElementById("bentoWeatherSub");
    if (window.__tmLastWeather && weatherVal) {
      weatherVal.textContent = `${window.__tmLastWeather.temp}°C`;
      if (weatherSub) weatherSub.textContent = window.__tmLastWeather.place;
    }

    const currVal = document.getElementById("bentoCurrencyValue");
    const currSub = document.getElementById("bentoCurrencySub");
    if (window.__tmLastConversion && currVal) {
      currVal.textContent = window.__tmLastConversion.headline;
      if (currSub) currSub.textContent = window.__tmLastConversion.sub;
    }
  } catch (_) {}
}
window.updateBentoWidgets = updateBentoWidgets;

// ------------------------------------------------------------
// 6-Page Navigation Controller (Top Bar + Mobile Bottom Dock)
// ------------------------------------------------------------
const TM_VALID_PAGES = ["explore", "map", "plan", "budget", "favourites", "tools"];
const TM_PAGE_ALIASES = {
  home: "explore",
  explore: "explore",
  map: "map",
  maps: "map",
  plan: "plan",
  "my-trips": "plan",
  budget: "budget",
  favourites: "favourites",
  favorites: "favourites",
  tools: "tools",
  essentials: "tools"
};
const TM_MY_TRIPS_PAGES = new Set(["plan", "budget", "favourites"]);

let currentTravelMatePage = "explore";

function resolveTravelMatePage(raw = "") {
  const key = String(raw || "").replace(/^#/, "").trim().toLowerCase();
  return TM_PAGE_ALIASES[key] || "explore";
}

function syncTravelMateNav() {
  document.querySelectorAll(".nav-links [data-tm-tab], #tmBottomDock [data-tm-tab]").forEach((link) => {
    const isActive = link.dataset.tmTab === currentTravelMatePage;
    link.classList.toggle("is-active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

function switchTravelMatePage(pageName, options = {}) {
  const { skipScroll = false, updateHash = true } = options;
  const target = TM_VALID_PAGES.includes(pageName)
    ? pageName
    : resolveTravelMatePage(pageName);

  currentTravelMatePage = target;

  document.querySelectorAll("[data-tm-page]").forEach((el) => {
    el.classList.toggle("tm-page-hidden", el.dataset.tmPage !== target);
  });

  const myTripsSection = document.getElementById("my-trips");
  if (myTripsSection) {
    myTripsSection.classList.toggle("tm-page-hidden", !TM_MY_TRIPS_PAGES.has(target));
  }

  syncTravelMateNav();

  const navLinks = document.getElementById("navLinks");
  const navToggle = document.querySelector(".nav-toggle");
  if (navLinks && navLinks.classList.contains("is-open")) {
    navLinks.classList.remove("is-open");
    if (navToggle) navToggle.setAttribute("aria-expanded", "false");
  }

  if (updateHash && window.location.hash !== `#${target}`) {
    try {
      history.replaceState(null, "", `#${target}`);
    } catch (_) {
      window.location.hash = `#${target}`;
    }
  }

  if (!skipScroll) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (target === "map") {
    setTimeout(() => {
      if (window.map && typeof window.map.invalidateSize === "function") {
        window.map.invalidateSize();
        updateMapCoverageBanner();
      }
    }, 90);
  }
}

window.switchTravelMatePage = switchTravelMatePage;
window.syncTravelMateNav = syncTravelMateNav;

document.addEventListener("click", (event) => {
  const tabTrigger = event.target.closest("[data-tm-tab]");
  if (!tabTrigger) return;
  event.preventDefault();
  switchTravelMatePage(tabTrigger.dataset.tmTab);
});

window.addEventListener("hashchange", () => {
  switchTravelMatePage(resolveTravelMatePage(window.location.hash), {
    updateHash: false
  });
});

// ------------------------------------------------------------
// Initial Destination Data
// ------------------------------------------------------------
const sampleDestinations = [
  {
    name: "Ooty",
    country: "India",
    description: "A beautiful hill station known for tea gardens and cool climate.",
    entryFee: "Varies by attraction",
    bestTime: "October to June"
  },
  {
    name: "Taj Mahal",
    country: "India",
    description: "A famous marble monument in Agra.",
    entryFee: "Check official ticket information",
    bestTime: "October to March"
  },
  {
    name: "Eiffel Tower",
    country: "France",
    description: "A famous landmark in Paris.",
    entryFee: "Ticket required",
    bestTime: "April to June"
  },
  {
    name: "Tokyo Tower",
    country: "Japan",
    description: "A popular observation tower in Tokyo.",
    entryFee: "Ticket required",
    bestTime: "March to May"
  },
  {
    name: "Statue of Liberty",
    country: "USA",
    description: "A famous monument in New York.",
    entryFee: "Ticket required for some areas",
    bestTime: "April to June"
  },
  {
    name: "Colosseum",
    country: "Italy",
    description: "An ancient Roman amphitheatre in Rome.",
    entryFee: "Ticket required",
    bestTime: "April to June"
  },
  {
    name: "Burj Khalifa",
    country: "UAE",
    description: "A famous skyscraper in Dubai.",
    entryFee: "Ticket required",
    bestTime: "November to March"
  },
  {
    name: "Sydney Opera House",
    country: "Australia",
    description: "An iconic performing arts centre in Sydney.",
    entryFee: "Varies by event or tour",
    bestTime: "September to November"
  }
];

function displayDestinations(places) {
  if (!destinationList) return;
  destinationList.innerHTML = "";

  if (!Array.isArray(places) || places.length === 0) {
    destinationList.innerHTML = '<p class="muted-copy">No destinations found.</p>';
    return;
  }

  places.forEach((place) => {
    const card = document.createElement("div");
    card.className = "destination-card";

    const heading = document.createElement("h3");
    heading.textContent = place.name;

    const loc = document.createElement("p");
    const locStrong = document.createElement("strong");
    locStrong.textContent = "Location: ";
    loc.appendChild(locStrong);
    loc.appendChild(document.createTextNode(place.country || ""));

    const desc = document.createElement("p");
    desc.textContent = place.description || "";

    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.textContent = "View Details";
    detailsBtn.addEventListener("click", () => showDetails(place.name));

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.textContent = "View on Map";
    mapBtn.addEventListener("click", () => showOnMap(place.name));

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.textContent = "♥ Add to Favourites";
    favBtn.addEventListener("click", () => addToFavourites(place.name));

    card.append(heading, loc, desc, detailsBtn, mapBtn, favBtn);
    destinationList.appendChild(card);
  });
}

function showDetails(name) {
  const place = destinations.find((item) => item.name === name);
  if (!place || !details) return;

  details.innerHTML = `
    <p class="panel-kicker">Destination Details</p>
    <h2>${escapeHtml(place.name)}</h2>
    <p><strong>Location:</strong> ${escapeHtml(place.country || "")}</p>
    <p><strong>About:</strong> ${escapeHtml(place.description || "")}</p>
    <p><strong>Entry Fee:</strong> ${escapeHtml(place.entryFee || "Information not available")}</p>
    <p><strong>Best Time to Visit:</strong> ${escapeHtml(place.bestTime || "Information not available")}</p>
  `;

  switchTravelMatePage("explore", { skipScroll: true });
  setTimeout(() => {
    details.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 60);
}

if (searchInput) {
  searchInput.addEventListener("input", function () {
    const searchText = searchInput.value.toLowerCase();
    const filteredPlaces = destinations.filter(
      (place) =>
        (place.name || "").toLowerCase().includes(searchText) ||
        (place.country || "").toLowerCase().includes(searchText)
    );
    displayDestinations(filteredPlaces);
  });
}

async function startApp() {
  try {
    await openDatabase();
    let savedPlaces = await getDestinations();

    if (!savedPlaces || savedPlaces.length === 0) {
      await saveDestinations(sampleDestinations);
      savedPlaces = await getDestinations();
    }

    destinations = savedPlaces;
    displayDestinations(destinations);
    updateBentoWidgets();
    console.log("TravelMate is ready!");
  } catch (error) {
    console.error("Database error:", error);
    if (details) {
      details.innerHTML = "<p>Unable to load saved destinations.</p>";
    }
  }
}

startApp();

// Register Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then(() => console.log("Offline support activated!"))
      .catch((error) => console.error("Service Worker error:", error));
  });
}

// ------------------------------------------------------------
// Currency Converter
// ------------------------------------------------------------
async function convertCurrency() {
  const amount = Number(document.getElementById("amount").value);
  const from = document.getElementById("fromCurrency").value;
  const to = document.getElementById("toCurrency").value;

  const resultElement = document.getElementById("conversionResult");
  const statusElement = document.getElementById("rateStatus");

  if (!Number.isFinite(amount) || amount <= 0) {
    resultElement.textContent = "Please enter a valid amount.";
    return;
  }

  delete statusElement.dataset.tmRateWarned;

  try {
    let savedData;
    let usingOfflineRates = false;

    try {
      const response = await fetch("https://open.er-api.com/v6/latest/INR");
      if (!response.ok) throw new Error("Network request failed");

      const data = await response.json();
      if (data.result !== "success" || !data.rates) {
        throw new Error("Exchange rate data unavailable");
      }

      savedData = {
        base: "INR",
        rates: data.rates,
        updatedAt: data.time_last_update_utc
      };

      await saveCurrencyRates(savedData);
    } catch (_) {
      usingOfflineRates = true;
      savedData = await getCurrencyRates("INR");
    }

    if (!savedData || !savedData.rates) {
      throw new Error("No saved exchange rates available.");
    }

    const fromRate = Number(savedData.rates[from]);
    const toRate = Number(savedData.rates[to]);

    if (
      !Number.isFinite(fromRate) ||
      fromRate <= 0 ||
      !Number.isFinite(toRate) ||
      toRate <= 0
    ) {
      throw new Error("Selected currency is unavailable.");
    }

    const convertedAmount = (amount / fromRate) * toRate;
    const formatted = `${amount} ${from} = ${convertedAmount.toFixed(2)} ${to}`;

    resultElement.textContent = formatted;
    statusElement.textContent = usingOfflineRates
      ? `Using saved offline rates (last updated: ${savedData.updatedAt})`
      : `Rates last updated: ${savedData.updatedAt}`;

    window.__tmLastConversion = {
      headline: formatted,
      sub: usingOfflineRates ? "Saved offline rate" : "Live rate cached"
    };
    updateBentoWidgets();
  } catch (error) {
    resultElement.textContent = error.message || "Couldn't convert currency right now.";
    statusElement.textContent =
      "Please connect to the internet to download rates for the first time.";
    console.error("Currency conversion error:", error);
  }
}

const convertBtnEl = document.getElementById("convertBtn");
if (convertBtnEl) convertBtnEl.addEventListener("click", convertCurrency);

// ------------------------------------------------------------
// P0 #3 & #4: Global Interactive Map + Scoped Ooty Offline Vector
// ------------------------------------------------------------
function setMapStatusBanner(message, isOffline = false) {
  const banner = document.getElementById("mapStatusBanner");
  if (!banner) return;
  banner.textContent = message;
  banner.classList.toggle("is-offline", Boolean(isOffline));
}

function createOotyOfflineLayer(theme = "light") {
  if (!window.protomapsL || !OOTY_BOUNDS) return null;
  return protomapsL.leafletLayer({
    url: "./ooty.pmtiles",
    flavor: theme === "dark" ? "dark" : "light",
    lang: "en",
    bounds: OOTY_BOUNDS,
    maxNativeZoom: 14,
    maxZoom: 18
  });
}

function buildMapLayerControl() {
  if (!map) return;
  const baseMaps = {};
  if (osmBaseLayer) baseMaps["Worldwide Map (Online / Cached)"] = osmBaseLayer;
  if (ootyOfflineLayer) baseMaps["Ooty Offline Map (Local Vector)"] = ootyOfflineLayer;
  if (Object.keys(baseMaps).length > 0) {
    window.__tmLayerControl = L.control.layers(baseMaps, {}, { collapsed: true }).addTo(map);
  }
}

function syncTravelMateMapTheme(theme) {
  if (!map || !window.protomapsL) return;
  const wasActive = ootyOfflineLayer && map.hasLayer(ootyOfflineLayer);
  if (ootyOfflineLayer) map.removeLayer(ootyOfflineLayer);
  ootyOfflineLayer = createOotyOfflineLayer(theme);
  if (wasActive && ootyOfflineLayer) ootyOfflineLayer.addTo(map);
  if (window.__tmLayerControl) {
    map.removeControl(window.__tmLayerControl);
    buildMapLayerControl();
  }
}
window.syncTravelMateMapTheme = syncTravelMateMapTheme;

function updateMapCoverageBanner() {
  if (!map || !OOTY_BOUNDS) return;
  const insideOoty = OOTY_BOUNDS.contains(map.getCenter());

  if (!navigator.onLine) {
    if (insideOoty && ootyOfflineLayer) {
      if (!map.hasLayer(ootyOfflineLayer)) {
        if (osmBaseLayer && map.hasLayer(osmBaseLayer)) map.removeLayer(osmBaseLayer);
        ootyOfflineLayer.addTo(map);
      }
      setMapStatusBanner("Offline · Showing Ooty offline map", true);
    } else {
      setMapStatusBanner("Offline · Showing previously cached tiles only", true);
    }
  } else {
    if (osmBaseLayer && !map.hasLayer(osmBaseLayer)) {
      if (ootyOfflineLayer && map.hasLayer(ootyOfflineLayer)) map.removeLayer(ootyOfflineLayer);
      osmBaseLayer.addTo(map);
    }
    setMapStatusBanner(
      insideOoty
        ? "Online · Worldwide map (Ooty offline pack available)"
        : "Online · Worldwide map active",
      false
    );
  }
}

function initializeTravelMap() {
  const mapEl = document.getElementById("travelMap");
  if (!mapEl || !window.L) {
    setMapStatusBanner("Map library unavailable offline — reconnect once to cache", true);
    return;
  }

  map = L.map("travelMap", {
    center: [20.5937, 78.9629],
    zoom: 5,
    zoomControl: true
  });
  window.map = map;

  const activeTheme = document.documentElement.getAttribute("data-theme") || "light";

  osmBaseLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    crossOrigin: true,
    className: "osm-world-tiles",
    attribution: "&copy; OpenStreetMap contributors"
  });

  ootyOfflineLayer = createOotyOfflineLayer(activeTheme);

  if (navigator.onLine || !ootyOfflineLayer) {
    osmBaseLayer.addTo(map);
  } else {
    map.setView([11.4102, 76.6950], 12);
    ootyOfflineLayer.addTo(map);
  }

  buildMapLayerControl();

  destinationMarkersGroup = L.layerGroup().addTo(map);
  searchMarkersGroup = L.layerGroup().addTo(map);
  poiMarkersGroup = L.layerGroup().addTo(map);

  touristPlaces = [
    { name: "Ooty", coordinates: [11.4102, 76.6950], description: "Hill station in Tamil Nadu, India." },
    { name: "Taj Mahal", coordinates: [27.1751, 78.0421], description: "Iconic marble monument in Agra, India." },
    { name: "Eiffel Tower", coordinates: [48.8584, 2.2945], description: "Famous landmark in Paris, France." },
    { name: "Tokyo Tower", coordinates: [35.6586, 139.7454], description: "Observation tower in Tokyo, Japan." },
    { name: "Statue of Liberty", coordinates: [40.6892, -74.0445], description: "Monument in New York, USA." },
    { name: "Colosseum", coordinates: [41.8902, 12.4922], description: "Ancient amphitheatre in Rome, Italy." },
    { name: "Burj Khalifa", coordinates: [25.1972, 55.2744], description: "Skyscraper in Dubai, UAE." },
    { name: "Sydney Opera House", coordinates: [-33.8568, 151.2153], description: "Performing arts centre in Sydney, Australia." }
  ];

  touristPlaces.forEach((place) => {
    const marker = L.marker(place.coordinates).addTo(destinationMarkersGroup);
    marker.bindPopup(`<b>${escapeHtml(place.name)}</b><br>${escapeHtml(place.description)}`);
    place.marker = marker;
  });

  let tileErrorCount = 0;
  osmBaseLayer.on("tileerror", () => {
    tileErrorCount += 1;
    if (!navigator.onLine) {
      updateMapCoverageBanner();
    } else if (tileErrorCount >= 4) {
      setMapStatusBanner("Some map tiles failed to load — check connection", true);
    }
  });
  osmBaseLayer.on("tileload", () => {
    tileErrorCount = 0;
  });

  map.on("moveend", updateMapCoverageBanner);
  window.addEventListener("online", updateMapCoverageBanner);
  window.addEventListener("offline", updateMapCoverageBanner);
  updateMapCoverageBanner();

  if (window.ResizeObserver) {
    mapResizeObserver = new ResizeObserver(() => {
      if (map && mapEl.offsetWidth > 0 && mapEl.offsetHeight > 0) {
        map.invalidateSize();
      }
    });
    mapResizeObserver.observe(mapEl);
  }
}

async function showOnMap(destinationName) {
  const normalize = (name) =>
    String(name || "").toLowerCase().trim().split(",")[0].trim();

  let place = touristPlaces.find(
    (item) => normalize(item.name) === normalize(destinationName)
  );

  if (!place && Array.isArray(destinations)) {
    place = destinations.find(
      (item) => normalize(item.name) === normalize(destinationName)
    );
  }

  switchTravelMatePage("map", { skipScroll: true });

  if (
    !place ||
    !Array.isArray(place.coordinates) ||
    place.coordinates.length !== 2 ||
    !Number.isFinite(Number(place.coordinates[0])) ||
    !Number.isFinite(Number(place.coordinates[1]))
  ) {
    if (!navigator.onLine) {
      setMapStatusBanner(`Offline · Coordinates aren't saved for "${destinationName}"`, true);
      window.alert(`You're offline and coordinates aren't saved for ${destinationName}.`);
      return;
    }

    setMapStatusBanner(`Finding "${destinationName}"...`, false);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(destinationName)}`
      );
      if (!response.ok) throw new Error("Lookup failed");
      const data = await response.json();
      if (!Array.isArray(data) || !data.length) throw new Error("Not found");

      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Invalid coordinates");

      place = place
        ? { ...place, coordinates: [lat, lon] }
        : {
            name: destinationName,
            country: data[0].display_name || destinationName,
            description: "Located via worldwide search.",
            entryFee: "Information not available",
            bestTime: "Information not available",
            coordinates: [lat, lon]
          };

      const existingIdx = destinations.findIndex(
        (item) => normalize(item.name) === normalize(place.name)
      );
      if (existingIdx >= 0) destinations[existingIdx] = place;
      else destinations.push(place);

      if (typeof saveDestinations === "function") {
        await saveDestinations([place]);
      }
      updateBentoWidgets();
    } catch (_) {
      setMapStatusBanner(`Could not find "${destinationName}"`, true);
      window.alert(`We couldn't find coordinates for ${destinationName}.`);
      return;
    }
  }

  const targetCoords = [Number(place.coordinates[0]), Number(place.coordinates[1])];
  window.currentLatitude = targetCoords[0];
  window.currentLongitude = targetCoords[1];

  setTimeout(() => {
    if (!map) return;
    map.invalidateSize();
    updateMapCoverageBanner();
    map.flyTo(targetCoords, 13, { duration: 0.9 });

    if (activeDestinationMarker) {
      activeDestinationMarker.closePopup();
    }

    if (!place.marker) {
      place.marker = L.marker(targetCoords)
        .addTo(searchMarkersGroup || map)
        .bindPopup(`<b>${escapeHtml(place.name)}</b>`);
    }

    activeDestinationMarker = place.marker;
    place.marker.openPopup();

    document.getElementById("travelMap").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }, 140);
}

// ------------------------------------------------------------
// Nearby Attractions (dynamic location query + offline SVG)
// ------------------------------------------------------------
async function getAttractionImage(attractionName, contextPlace = "") {
  const cleanName = String(attractionName || "").trim();
  const cleanContext = String(contextPlace || "").trim().split(",")[0].trim();
  const searchQuery = cleanContext ? `${cleanName} ${cleanContext}` : cleanName;

  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: searchQuery,
    gsrnamespace: "6",
    gsrlimit: "5",
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: "600",
    format: "json",
    origin: "*"
  });

  try {
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (!response.ok) return null;
    const data = await response.json();
    const pages = Object.values(data.query?.pages || []);
    const image = pages.find((page) => page.imageinfo?.[0]?.thumburl);
    return image?.imageinfo?.[0]?.thumburl || null;
  } catch (error) {
    console.log("Image search failed:", error);
    return null;
  }
}
window.getAttractionImage = getAttractionImage;

async function loadNearbyAttractions(latitude, longitude, contextPlace = "") {
  const attractionsList = document.getElementById("attractionsList");
  if (!attractionsList) return;

  attractionsList.textContent = "Finding nearby attractions...";

  const query = `
    [out:json][timeout:25];
    (
      nwr(around:5000,${latitude},${longitude})
        ["name"]["tourism"~"attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium|artwork|botanical_garden"];
      nwr(around:5000,${latitude},${longitude})
        ["name"]["historic"~"monument|memorial|castle|archaeological_site|ruins|fort|palace|manor|city_gate|battlefield|wayside_shrine"];
      nwr(around:5000,${latitude},${longitude})
        ["name"]["leisure"~"park|garden|nature_reserve"];
      nwr(around:5000,${latitude},${longitude})
        ["name"]["natural"~"beach|cave_entrance|peak|waterfall"];
      nwr(around:5000,${latitude},${longitude})
        ["name"]["building"~"church|cathedral"];
    );
    out center tags;
  `;

  try {
    const servers = [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://overpass.private.coffee/api/interpreter"
    ];

    let data = null;
    for (const server of servers) {
      try {
        const response = await fetch(server, {
          method: "POST",
          body: new URLSearchParams({ data: query })
        });
        if (!response.ok) continue;
        data = await response.json();
        break;
      } catch (_) {
        console.log("Attraction server failed:", server);
      }
    }

    if (!data || !Array.isArray(data.elements)) {
      throw new Error("All attraction servers are unavailable");
    }

    attractionsList.innerHTML = "";
    const attractions = data.elements.slice(0, 25);

    if (attractions.length === 0) {
      attractionsList.textContent = "No nearby attractions found.";
      return;
    }

    attractions.forEach((item) => {
      const placeTitle = item.tags?.name || "Tourist attraction";
      const fallbackArt = makeOfflineArtwork(placeTitle);

      const card = document.createElement("div");
      card.className = "attraction-card";

      const image = document.createElement("img");
      image.alt = placeTitle;
      image.className = "attraction-image";
      image.loading = "lazy";
      image.src = fallbackArt;
      image.onerror = () => {
        image.onerror = null;
        image.src = fallbackArt;
      };

      getAttractionImage(placeTitle, contextPlace).then((imageUrl) => {
        if (imageUrl) image.src = imageUrl;
      });

      const name = document.createElement("h3");
      name.textContent = placeTitle;

      const category = document.createElement("p");
      category.textContent =
        item.tags?.tourism ||
        item.tags?.historic ||
        item.tags?.leisure ||
        item.tags?.natural ||
        item.tags?.building ||
        "Tourist attraction";

      card.append(image, name, category);

      const lat = item.lat ?? item.center?.lat;
      const lon = item.lon ?? item.center?.lon;

      if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "View on Map";
        button.addEventListener("click", () => {
          switchTravelMatePage("map", { skipScroll: true });
          setTimeout(() => {
            if (!map) return;
            map.invalidateSize();
            updateMapCoverageBanner();
            map.flyTo([Number(lat), Number(lon)], 16);
            L.marker([Number(lat), Number(lon)])
              .addTo(poiMarkersGroup || map)
              .bindPopup(`<b>${escapeHtml(placeTitle)}</b>`)
              .openPopup();
            document.getElementById("travelMap").scrollIntoView({
              behavior: "smooth",
              block: "center"
            });
          }, 90);
        });
        card.appendChild(button);
      }

      attractionsList.appendChild(card);
    });
  } catch (error) {
    console.error("Attraction error:", error);
    attractionsList.textContent =
      "Unable to load attractions right now. Check your connection and try again.";
  }
}

// ------------------------------------------------------------
// Worldwide Location Search
// ------------------------------------------------------------
async function searchLocation() {
  const searchText = document.getElementById("locationSearch").value.trim();

  if (!searchText) {
    window.alert("Please enter a location!");
    return;
  }

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(searchText)}&limit=5`
    );
    if (!response.ok) throw new Error("Location search failed.");

    const results = await response.json();
    if (!Array.isArray(results) || results.length === 0) {
      window.alert("Location not found. Try another search!");
      return;
    }

    const place = results[0];
    const latitude = Number(place.lat);
    const longitude = Number(place.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new Error("Location coordinates weren't found.");
    }

    const newDestinations = [];

    results.forEach((result) => {
      const rLat = Number(result.lat);
      const rLon = Number(result.lon);
      if (!Number.isFinite(rLat) || !Number.isFinite(rLon)) return;

      const newDestination = {
        name: result.name || searchText,
        country: result.display_name,
        description: "Explore this location and discover its attractions.",
        entryFee: "Information not available",
        bestTime: "Information not available",
        coordinates: [rLat, rLon]
      };

      const alreadyExists = destinations.some(
        (item) => item.name.toLowerCase() === newDestination.name.toLowerCase()
      );

      if (!alreadyExists) {
        destinations.push(newDestination);
        newDestinations.push(newDestination);
      }
    });

    if (newDestinations.length > 0) {
      await saveDestinations(newDestinations);
    }

    displayDestinations(destinations);
    updateBentoWidgets();

    window.currentLatitude = latitude;
    window.currentLongitude = longitude;

    switchTravelMatePage("map", { skipScroll: true });

    setTimeout(() => {
      if (!map) return;
      map.invalidateSize();
      if (searchMarkersGroup) searchMarkersGroup.clearLayers();
      map.flyTo([latitude, longitude], 12);
      updateMapCoverageBanner();

      L.marker([latitude, longitude])
        .addTo(searchMarkersGroup || map)
        .bindPopup(`<b>${escapeHtml(place.display_name)}</b>`)
        .openPopup();

      document.getElementById("travelMap").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }, 90);

    loadNearbyAttractions(latitude, longitude, place.name || searchText);
  } catch (error) {
    console.error("Location search error:", error);
    window.alert("Unable to search. Please check your internet connection.");
  }
}

const locationSearchBtnEl = document.getElementById("locationSearchBtn");
if (locationSearchBtnEl) locationSearchBtnEl.addEventListener("click", searchLocation);

const locationSearchEl = document.getElementById("locationSearch");
if (locationSearchEl) {
  locationSearchEl.addEventListener("keypress", function (event) {
    if (event.key === "Enter") searchLocation();
  });
}

initializeTravelMap();

// ------------------------------------------------------------
// Weather
// ------------------------------------------------------------
async function getWeather() {
  const location = document.getElementById("weatherLocation").value.trim();
  const result = document.getElementById("weatherResult");

  if (!location) {
    result.innerHTML = "<p>Please enter a destination!</p>";
    return;
  }

  result.innerHTML = "<p>Loading weather...</p>";

  try {
    const geoResponse = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`
    );
    if (!geoResponse.ok) throw new Error("Weather lookup failed.");

    const geoData = await geoResponse.json();
    if (!geoData.results || geoData.results.length === 0) {
      result.innerHTML = "<p>We couldn't find that place.</p>";
      return;
    }

    const place = geoData.results[0];
    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto`
    );
    if (!weatherResponse.ok) throw new Error("Weather data unavailable.");

    const weatherData = await weatherResponse.json();
    const weather = weatherData.current;

    result.innerHTML = `
      <h3>${escapeHtml(place.name)}, ${escapeHtml(place.country || "")}</h3>
      <h2>${escapeHtml(weather.temperature_2m)}°C</h2>
      <p>Feels Like: ${escapeHtml(weather.apparent_temperature)}°C</p>
      <p>Humidity: ${escapeHtml(weather.relative_humidity_2m)}%</p>
      <p>Wind Speed: ${escapeHtml(weather.wind_speed_10m)} km/h</p>
      <p>Precipitation: ${escapeHtml(weather.precipitation)} mm</p>
    `;

    window.__tmLastWeather = {
      temp: weather.temperature_2m,
      place: `${place.name} · Feels ${weather.apparent_temperature}°C`
    };
    updateBentoWidgets();
  } catch (error) {
    result.innerHTML = "<p>Unable to fetch weather. Check your internet connection.</p>";
    console.error(error);
  }
}

// ------------------------------------------------------------
// P0 #3: Distance & Route Calculator (draws route polyline!)
// ------------------------------------------------------------
async function calculateDistance() {
  const start = document.getElementById("startLocation").value.trim();
  const end = document.getElementById("endLocation").value.trim();
  const result = document.getElementById("distanceResult");

  if (!start || !end) {
    result.innerHTML = "<p>Please enter both locations!</p>";
    return;
  }

  if (!navigator.onLine) {
    result.innerHTML = "<p>You're offline. Calculating new routes requires an internet connection.</p>";
    return;
  }

  result.innerHTML = "<p>Calculating route...</p>";

  try {
    async function getCoordinates(place) {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(place)}`
      );
      if (!response.ok) throw new Error("Unable to look up " + place);

      const data = await response.json();
      if (!Array.isArray(data) || !data.length) {
        throw new Error(place + " not found!");
      }

      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        throw new Error("Location coordinates weren't found for " + place);
      }

      return { lat, lon };
    }

    const origin = await getCoordinates(start);
    const destination = await getCoordinates(end);

    const routeResponse = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson`
    );
    if (!routeResponse.ok) throw new Error("Unable to calculate route right now.");

    const routeData = await routeResponse.json();
    if (!routeData.routes || !routeData.routes.length) {
      throw new Error("No route found between those stops.");
    }

    const route = routeData.routes[0];
    const distance = (route.distance / 1000).toFixed(2);
    const totalMinutes = Math.round(route.duration / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (map && route.geometry && Array.isArray(route.geometry.coordinates)) {
      const coords = route.geometry.coordinates.map((pt) => [pt[1], pt[0]]);
      if (gpsRouteLine) map.removeLayer(gpsRouteLine);
      if (searchMarkersGroup) searchMarkersGroup.clearLayers();

      gpsRouteLine = L.polyline(coords, { color: "#257BD1", weight: 5, opacity: 0.9 }).addTo(map);
      L.marker([origin.lat, origin.lon]).addTo(searchMarkersGroup || map).bindPopup(`<b>Start:</b> ${escapeHtml(start)}`);
      L.marker([destination.lat, destination.lon]).addTo(searchMarkersGroup || map).bindPopup(`<b>End:</b> ${escapeHtml(end)}`);

      switchTravelMatePage("map", { skipScroll: true });
      setTimeout(() => {
        map.invalidateSize();
        updateMapCoverageBanner();
        map.fitBounds(gpsRouteLine.getBounds(), { padding: [36, 36] });
      }, 120);
    }

    result.innerHTML = `
      <h3>Route Details</h3>
      <p>From: ${escapeHtml(start)}</p>
      <p>To: ${escapeHtml(end)}</p>
      <h2>${distance} km</h2>
      <p>Estimated time: ${hours > 0 ? hours + " hours " : ""}${minutes} minutes</p>
      <p>Travel mode: Driving · Route shown on map.</p>
    `;
  } catch (error) {
    result.innerHTML = `<p>${escapeHtml(error.message || "Unable to calculate route. Check your internet connection.")}</p>`;
    console.error(error);
  }
}

// ------------------------------------------------------------
// P0 #1: Clean Translator + Offline Dictionary + Cache
// ------------------------------------------------------------
const OFFLINE_DICTIONARY = {
  "hello": { ta: "வணக்கம்", hi: "नमस्ते", fr: "Bonjour", es: "Hola" },
  "hi": { ta: "வணக்கம்", hi: "नमस्ते", fr: "Salut", es: "Hola" },
  "good morning": { ta: "காலை வணக்கம்", hi: "सुप्रभात", fr: "Bonjour", es: "Buenos días" },
  "good evening": { ta: "மாலை வணக்கம்", hi: "शुभ संध्या", fr: "Bonsoir", es: "Buenas tardes" },
  "thank you": { ta: "நன்றி", hi: "धन्यवाद", fr: "Merci", es: "Gracias" },
  "please": { ta: "தயவுசெய்து", hi: "कृपया", fr: "S'il vous plaît", es: "Por favor" },
  "sorry": { ta: "மன்னிக்கவும்", hi: "माफ़ कीजिए", fr: "Désolé", es: "Lo siento" },
  "yes": { ta: "ஆம்", hi: "हाँ", fr: "Oui", es: "Sí" },
  "no": { ta: "இல்லை", hi: "नहीं", fr: "Non", es: "No" },
  "where is the hotel": { ta: "ஹோட்டல் எங்கே?", hi: "होटल कहाँ है?", fr: "Où est l'hôtel ?", es: "¿Dónde está el hotel?" },
  "where is the station": { ta: "ரயில் நிலையம் எங்கே?", hi: "स्टेशन कहाँ है?", fr: "Où est la gare ?", es: "¿Dónde está la estación?" },
  "where is the railway station": { ta: "ரயில் நிலையம் எங்கே?", hi: "रेलवे स्टेशन कहाँ है?", fr: "Où est la gare ?", es: "¿Dónde está la estación de tren?" },
  "where is the bus stop": { ta: "பேருந்து நிறுத்தம் எங்கே?", hi: "बस स्टॉप कहाँ है?", fr: "Où est l'arrêt de bus ?", es: "¿Dónde está la parada de autobús?" },
  "where is the hospital": { ta: "மருத்துவமனை எங்கே?", hi: "अस्पताल कहाँ है?", fr: "Où est l'hôpital ?", es: "¿Dónde está el hospital?" },
  "how much does this cost": { ta: "இது எவ்வளவு?", hi: "यह कितने का है?", fr: "Combien ça coûte ?", es: "¿Cuánto cuesta esto?" },
  "how much is this": { ta: "இது எவ்வளவு?", hi: "यह कितने का है?", fr: "Combien ça coûte ?", es: "¿Cuánto cuesta?" },
  "please help me": { ta: "தயவுசெய்து உதவுங்கள்", hi: "कृपया मेरी मदद करें", fr: "Aidez-moi s'il vous plaît", es: "Por favor, ayúdeme" },
  "help": { ta: "உதவி", hi: "मदद", fr: "À l'aide", es: "Ayuda" },
  "i need a doctor": { ta: "எனக்கு மருத்துவர் வேண்டும்", hi: "मुझे डॉक्टर चाहिए", fr: "J'ai besoin d'un médecin", es: "Necesito un médico" },
  "water": { ta: "தண்ணீர்", hi: "पानी", fr: "Eau", es: "Agua" },
  "food": { ta: "உணவு", hi: "खाना", fr: "Nourriture", es: "Comida" },
  "bill please": { ta: "பில் கொடுங்கள்", hi: "बिल दीजिए", fr: "L'addition s'il vous plaît", es: "La cuenta por favor" }
};

function normalizePhraseKey(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[.!?,;:]+$/g, "")
    .replace(/\s+/g, " ");
}

function getTranslationCache() {
  try {
    return JSON.parse(localStorage.getItem("travelMateTranslations")) || {};
  } catch (_) {
    return {};
  }
}

function saveTranslationCache(key, value) {
  try {
    const cache = getTranslationCache();
    cache[key] = value;
    const keys = Object.keys(cache);
    if (keys.length > 150) delete cache[keys[0]];
    localStorage.setItem("travelMateTranslations", JSON.stringify(cache));
  } catch (_) {}
}

function lookupOfflineTranslation(text, fromLang, toLang) {
  const norm = normalizePhraseKey(text);
  if (!norm) return null;

  const cache = getTranslationCache();
  const cacheKey = `${fromLang}|${toLang}|${norm}`;
  if (cache[cacheKey]) return { text: cache[cacheKey], source: "Cached offline" };

  if (fromLang === "en" && OFFLINE_DICTIONARY[norm]?.[toLang]) {
    return { text: OFFLINE_DICTIONARY[norm][toLang], source: "Offline phrasebook" };
  }

  if (toLang === "en") {
    for (const [enPhrase, langMap] of Object.entries(OFFLINE_DICTIONARY)) {
      if (langMap[fromLang] && normalizePhraseKey(langMap[fromLang]) === norm) {
        return { text: enPhrase.charAt(0).toUpperCase() + enPhrase.slice(1), source: "Offline phrasebook" };
      }
    }
  }

  return null;
}

function isBadTranslationOutput(sourceText, candidate) {
  const src = String(sourceText || "").trim();
  const out = String(candidate || "").trim();
  if (!out) return true;
  const lower = out.toLowerCase();
  return (
    lower.includes("mymemory warning") ||
    lower.includes("query length limit") ||
    lower.includes("invalid language pair") ||
    lower.includes("quota finished") ||
    lower.includes("please select two distinct languages") ||
    (src.split(/\s+/).length >= 2 && /^[a-z]{1,2}$/i.test(out))
  );
}

function renderTranslationResult(text, badgeLabel, isOffline = false) {
  const result = document.getElementById("translationResult");
  if (!result) return;
  window.__tmLastTranslation = text;
  result.innerHTML = `
    <span class="translate-badge ${isOffline ? "is-offline" : ""}">${escapeHtml(badgeLabel)}</span>
    <p style="font-size:1.12rem;font-weight:600;margin:0.2rem 0 0;">${escapeHtml(text)}</p>
  `;
}

function swapTranslationLanguages() {
  const fromEl = document.getElementById("sourceLanguage");
  const toEl = document.getElementById("targetLanguage");
  if (!fromEl || !toEl) return;
  const temp = fromEl.value;
  fromEl.value = toEl.value;
  toEl.value = temp;
}
window.swapTranslationLanguages = swapTranslationLanguages;

function copyTranslationText() {
  const text = window.__tmLastTranslation;
  if (!text) return window.alert("Nothing to copy yet.");
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => window.alert("Translation copied!"));
  } else {
    window.alert("Copy isn't supported in this browser.");
  }
}
window.copyTranslationText = copyTranslationText;

function speakTranslationText() {
  const text = window.__tmLastTranslation;
  if (!text) return window.alert("Translate something first.");
  if (!("speechSynthesis" in window)) return window.alert("Audio playback isn't supported here.");
  const toLang = document.getElementById("targetLanguage")?.value || "en";
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = toLang;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
window.speakTranslationText = speakTranslationText;

function clearTranslation() {
  const input = document.getElementById("translateInput");
  const result = document.getElementById("translationResult");
  if (input) input.value = "";
  window.__tmLastTranslation = "";
  if (result) result.innerHTML = '<p class="muted-copy">Your translation will appear here.</p>';
}
window.clearTranslation = clearTranslation;

async function translateText() {
  const inputEl = document.getElementById("translateInput");
  const fromLang = document.getElementById("sourceLanguage")?.value || "en";
  const toLang = document.getElementById("targetLanguage")?.value || "ta";
  const result = document.getElementById("translationResult");
  const text = (inputEl?.value || "").trim();

  if (!text) {
    result.innerHTML = "<p>Please enter text to translate!</p>";
    return;
  }

  if (fromLang === toLang) {
    renderTranslationResult(text, "Same language selected", false);
    return;
  }

  const offlineHit = lookupOfflineTranslation(text, fromLang, toLang);
  if (!navigator.onLine) {
    if (offlineHit) {
      renderTranslationResult(offlineHit.text, offlineHit.source, true);
    } else {
      window.__tmLastTranslation = "";
      result.innerHTML = "<p>You're offline and this phrase isn't saved yet. Connect once to translate it, or use the Offline Travel Phrasebook below.</p>";
    }
    return;
  }

  result.innerHTML = "<p>Translating...</p>";

  try {
    const response = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(fromLang)}|${encodeURIComponent(toLang)}`
    );

    if (response.status === 429) throw new Error("quota");
    if (!response.ok) throw new Error("network");

    const data = await response.json();
    const status = Number(data?.responseStatus);
    if (status === 429) throw new Error("quota");

    let candidate = data?.responseData?.translatedText;

    if (
      (isBadTranslationOutput(text, candidate) ||
        normalizePhraseKey(candidate) === normalizePhraseKey(text)) &&
      Array.isArray(data?.matches)
    ) {
      const better = data.matches.find(
        (m) =>
          m?.translation &&
          !isBadTranslationOutput(text, m.translation) &&
          normalizePhraseKey(m.translation) !== normalizePhraseKey(text)
      );
      if (better) candidate = better.translation;
    }

    if (status !== 200 || isBadTranslationOutput(text, candidate)) {
      if (offlineHit) {
        renderTranslationResult(offlineHit.text, offlineHit.source + " (fallback)", true);
        return;
      }
      throw new Error("incomplete");
    }

    saveTranslationCache(`${fromLang}|${toLang}|${normalizePhraseKey(text)}`, candidate);
    renderTranslationResult(candidate, "Live translation · Saved offline", false);
  } catch (error) {
    if (offlineHit) {
      renderTranslationResult(offlineHit.text, offlineHit.source, true);
      return;
    }
    window.__tmLastTranslation = "";
    if (error.message === "quota") {
      result.innerHTML = "<p>Translation limit reached for now. Please try again shortly or use the Offline Travel Phrasebook below.</p>";
    } else {
      result.innerHTML = "<p>Couldn't translate right now. Check your internet connection or use the Offline Travel Phrasebook below.</p>";
    }
    console.error("Translation error:", error);
  }
}

// ------------------------------------------------------------
// Offline Travel Phrasebook
// ------------------------------------------------------------
const travelPhrases = [
  { english: "Hello", tamil: "வணக்கம்", hindi: "नमस्ते" },
  { english: "Thank you", tamil: "நன்றி", hindi: "धन्यवाद" },
  { english: "Where is the hotel?", tamil: "ஹோட்டல் எங்கே?", hindi: "होटल कहाँ है?" },
  { english: "How much does this cost?", tamil: "இது எவ்வளவு?", hindi: "यह कितने का है?" },
  { english: "Where is the railway station?", tamil: "ரயில் நிலையம் எங்கே?", hindi: "रेलवे स्टेशन कहाँ है?" },
  { english: "Please help me", tamil: "தயவுசெய்து உதவுங்கள்", hindi: "कृपया मेरी मदद करें" },
  { english: "I need a doctor", tamil: "எனக்கு மருத்துவர் வேண்டும்", hindi: "मुझे डॉक्टर चाहिए" }
];

function displayTravelPhrases() {
  const list = document.getElementById("phrasebookList");
  if (!list) return;

  list.innerHTML = travelPhrases
    .map(
      (phrase) => `
        <div class="phrase-card">
          <p><strong>English:</strong> ${escapeHtml(phrase.english)}</p>
          <p><strong>Tamil:</strong> ${escapeHtml(phrase.tamil)}</p>
          <p><strong>Hindi:</strong> ${escapeHtml(phrase.hindi)}</p>
        </div>
      `
    )
    .join("");
}

// ------------------------------------------------------------
// Nearby Facilities
// ------------------------------------------------------------
async function loadNearbyFacilities(latitude, longitude) {
  const list = document.getElementById("facilitiesList");
  const type = document.getElementById("facilityType").value;

  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
    list.textContent = "Please search for a destination or activate GPS first!";
    return;
  }

  const filters = {
    food: '["amenity"~"restaurant|cafe|fast_food"]',
    hotel: '["tourism"~"hotel|hostel|guest_house"]',
    hospital: '["amenity"~"hospital|clinic"]',
    pharmacy: '["amenity"="pharmacy"]',
    atm: '["amenity"="atm"]',
    transport: '["railway"="station"]'
  };

  const filter = filters[type];
  const transportClause =
    type === "transport"
      ? `
          node(around:5000,${latitude},${longitude})["railway"="station"];
          way(around:5000,${latitude},${longitude})["railway"="station"];
          node(around:5000,${latitude},${longitude})["amenity"="bus_station"];
          way(around:5000,${latitude},${longitude})["amenity"="bus_station"];
        `
      : `
          node(around:5000,${latitude},${longitude})${filter};
          way(around:5000,${latitude},${longitude})${filter};
        `;

  const query = `
    [out:json][timeout:25];
    (
      ${transportClause}
    );
    out center tags;
  `;

  list.textContent = "Finding nearby facilities...";

  const servers = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];

  try {
    let data = null;
    for (const server of servers) {
      try {
        const response = await fetch(server, {
          method: "POST",
          body: new URLSearchParams({ data: query })
        });
        if (response.ok) {
          data = await response.json();
          break;
        }
      } catch (_) {
        console.log("Facility server failed:", server);
      }
    }

    if (!data || !Array.isArray(data.elements)) {
      throw new Error("Facility servers are unavailable.");
    }

    list.innerHTML = "";
    const facilities = data.elements.slice(0, 20);

    if (facilities.length === 0) {
      list.textContent = "No nearby facilities found.";
      return;
    }

    facilities.forEach((item) => {
      const name = item.tags?.name || "Unnamed facility";
      const lat = item.lat ?? item.center?.lat;
      const lon = item.lon ?? item.center?.lon;

      if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return;

      const card = document.createElement("div");
      card.className = "facility-card";

      const heading = document.createElement("h3");
      heading.textContent = name;

      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "View on Map";
      button.onclick = () => {
        switchTravelMatePage("map", { skipScroll: true });
        setTimeout(() => {
          if (!map) return;
          const travelMap = document.getElementById("travelMap");
          travelMap.scrollIntoView({ behavior: "smooth", block: "center" });
          map.invalidateSize();
          updateMapCoverageBanner();
          map.flyTo([Number(lat), Number(lon)], 16);
          L.marker([Number(lat), Number(lon)])
            .addTo(poiMarkersGroup || map)
            .bindPopup(`<b>${escapeHtml(name)}</b>`)
            .openPopup();
        }, 120);
      };

      card.append(heading, button);
      list.appendChild(card);
    });
  } catch (error) {
    list.textContent =
      "Unable to load facilities right now. Check your connection and try again.";
    console.error(error);
  }
}
window.loadNearbyFacilities = loadNearbyFacilities;

// ------------------------------------------------------------
// Favourites
// ------------------------------------------------------------
function addToFavourites(placeName) {
  let favourites = JSON.parse(localStorage.getItem("travelMateFavourites")) || [];

  if (favourites.includes(placeName)) {
    window.alert("Already added to Favourites!");
    return;
  }

  favourites.push(placeName);
  localStorage.setItem("travelMateFavourites", JSON.stringify(favourites));
  displayFavourites();
  updateBentoWidgets();
  window.alert(placeName + " added to Favourites!");
}

function displayFavourites() {
  const favouritesList = document.getElementById("favouritesList");
  if (!favouritesList) return;

  const favourites = JSON.parse(localStorage.getItem("travelMateFavourites")) || [];

  if (favourites.length === 0) {
    favouritesList.innerHTML = '<p class="muted-copy">No favourite destinations saved yet.</p>';
    return;
  }

  favouritesList.innerHTML = "";

  favourites.forEach((name) => {
    const card = document.createElement("div");
    card.className = "destination-card";

    const heading = document.createElement("h3");
    heading.textContent = name;

    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.textContent = "View Details";
    detailsBtn.addEventListener("click", () => showDetails(name));

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.textContent = "View on Map";
    mapBtn.addEventListener("click", () => showOnMap(name));

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => removeFromFavourites(name));

    card.append(heading, detailsBtn, mapBtn, removeBtn);
    favouritesList.appendChild(card);
  });
}

function removeFromFavourites(placeName) {
  let favourites = JSON.parse(localStorage.getItem("travelMateFavourites")) || [];
  favourites = favourites.filter((name) => name !== placeName);
  localStorage.setItem("travelMateFavourites", JSON.stringify(favourites));
  displayFavourites();
  updateBentoWidgets();
  window.alert(placeName + " removed from Favourites!");
}

// ------------------------------------------------------------
// Trip Planner
// ------------------------------------------------------------
function addTripDestination() {
  const input = document.getElementById("tripDestination");
  const dayInput = document.getElementById("tripDay");

  const placeName = input.value.trim();
  const day = Number(dayInput.value);

  if (placeName === "") {
    window.alert("Please enter a destination!");
    return;
  }

  if (!Number.isInteger(day) || day < 1) {
    window.alert("Please enter a valid day number!");
    return;
  }

  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
  if (savedDates && day > savedDates.totalDays) {
    window.alert(
      "Your trip has only " + savedDates.totalDays + " days. Please select a valid day!"
    );
    return;
  }

  let tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
  tripPlaces = tripPlaces.map((place) =>
    typeof place === "string" ? { name: place, day: 1 } : place
  );

  if (tripPlaces.some((place) => place.name.toLowerCase() === placeName.toLowerCase())) {
    window.alert("This destination is already in your trip!");
    return;
  }

  tripPlaces.push({ name: placeName, day });
  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));

  input.value = "";
  displayTripPlan();
  updateBentoWidgets();
  window.alert(placeName + " added to Day " + day + "!");
}

function displayTripPlan() {
  const tripList = document.getElementById("tripList");
  if (!tripList) return;

  let tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
  tripPlaces = tripPlaces.map((place) =>
    typeof place === "string" ? { name: place, day: 1 } : place
  );
  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));

  if (tripPlaces.length === 0) {
    tripList.innerHTML = '<p class="muted-copy">No destinations added to your trip yet.</p>';
    return;
  }

  tripList.innerHTML = "";

  const days = [...new Set(tripPlaces.map((place) => place.day))].sort((a, b) => a - b);

  days.forEach((day) => {
    const heading = document.createElement("h3");
    heading.textContent = "Day " + day;
    tripList.appendChild(heading);

    tripPlaces.forEach((place) => {
      if (place.day === day) {
        const card = document.createElement("div");
        card.className = "destination-card";

        const name = document.createElement("p");
        name.textContent = place.name;

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit Day";
        editButton.onclick = () => editTripDay(place.name);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "Remove";
        removeButton.onclick = () => removeTripDestination(place.name);

        card.append(name, editButton, removeButton);
        tripList.appendChild(card);
      }
    });
  });
}

function removeTripDestination(placeName) {
  let tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
  tripPlaces = tripPlaces.filter(
    (place) => (typeof place === "string" ? place : place.name) !== placeName
  );
  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));
  displayTripPlan();
  updateBentoWidgets();
}

function editTripDay(placeName) {
  let tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
  const place = tripPlaces.find((item) =>
    typeof item === "string" ? item === placeName : item.name === placeName
  );
  if (!place) return;

  const currentDay = typeof place === "string" ? 1 : place.day;
  const newDay = prompt("Enter the new day number:", currentDay);
  if (newDay === null) return;

  const day = Number(newDay);
  if (!Number.isInteger(day) || day < 1) {
    window.alert("Please enter a valid day number!");
    return;
  }

  tripPlaces = tripPlaces.map((item) => {
    if ((typeof item === "string" ? item : item.name) === placeName) {
      return { name: placeName, day };
    }
    return typeof item === "string" ? { name: item, day: 1 } : item;
  });

  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));
  displayTripPlan();
  updateBentoWidgets();
  window.alert("Trip day updated successfully!");
}

function calculateTripDuration() {
  const startInput = document.getElementById("tripStartDate");
  const endInput = document.getElementById("tripEndDate");
  const durationDisplay = document.getElementById("tripDuration");

  const startDateValue = startInput.value;
  const endDateValue = endInput.value;

  if (!startDateValue || !endDateValue) {
    window.alert("Please select both start and end dates!");
    return;
  }

  const startDate = new Date(startDateValue + "T00:00:00");
  const endDate = new Date(endDateValue + "T00:00:00");

  if (endDate < startDate) {
    window.alert("End date cannot be earlier than start date!");
    durationDisplay.textContent = "Invalid trip dates.";
    return;
  }

  const totalDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
  durationDisplay.textContent = "Your trip duration is " + totalDays + " days.";

  localStorage.setItem(
    "travelMateTripDates",
    JSON.stringify({
      startDate: startDateValue,
      endDate: endDateValue,
      totalDays
    })
  );
  updateBentoWidgets();
}

function loadTripDates() {
  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
  if (!savedDates) return;

  document.getElementById("tripStartDate").value = savedDates.startDate;
  document.getElementById("tripEndDate").value = savedDates.endDate;
  calculateTripDuration();
}

// ------------------------------------------------------------
// Trip Budget Calculator
// ------------------------------------------------------------
function calculateTripBudget() {
  const hotelCost = Number(document.getElementById("hotelCost").value);
  const hotelNights = Number(document.getElementById("hotelNights").value);
  const foodCost = Number(document.getElementById("foodCost").value);
  const transportCost = Number(document.getElementById("transportCost").value);
  const otherCost = Number(document.getElementById("otherCost").value);

  const inputs = [hotelCost, hotelNights, foodCost, transportCost, otherCost];
  if (inputs.some((value) => !Number.isFinite(value) || value < 0)) {
    window.alert("Please enter valid non-negative values!");
    return;
  }

  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
  const tripDays = savedDates ? savedDates.totalDays : 1;

  const accommodationTotal = hotelCost * hotelNights;
  const foodTotal = foodCost * tripDays;
  const totalBudget = accommodationTotal + foodTotal + transportCost + otherCost;

  const budget = {
    accommodation: accommodationTotal,
    food: foodTotal,
    transportation: transportCost,
    other: otherCost,
    total: totalBudget
  };

  localStorage.setItem("travelMateBudget", JSON.stringify(budget));

  document.getElementById("budgetResult").innerHTML = `
    <h3>Your Estimated Trip Budget</h3>
    <p>Accommodation: ₹${accommodationTotal.toFixed(2)}</p>
    <p>Food: ₹${foodTotal.toFixed(2)}</p>
    <p>Transportation: ₹${transportCost.toFixed(2)}</p>
    <p>Other Expenses: ₹${otherCost.toFixed(2)}</p>
    <hr class="divider">
    <h2>Total Budget: ₹${totalBudget.toFixed(2)}</h2>
  `;
  updateBentoWidgets();
}

function loadTripBudget() {
  const savedBudget = JSON.parse(localStorage.getItem("travelMateBudget"));
  if (!savedBudget) return;

  const acc = Number(savedBudget.accommodation || 0);
  const food = Number(savedBudget.food || 0);
  const trans = Number(savedBudget.transportation || 0);
  const other = Number(savedBudget.other || 0);
  const total = Number(savedBudget.total || 0);

  document.getElementById("budgetResult").innerHTML = `
    <h3>Your Estimated Trip Budget</h3>
    <p>Accommodation: ₹${acc.toFixed(2)}</p>
    <p>Food: ₹${food.toFixed(2)}</p>
    <p>Transportation: ₹${trans.toFixed(2)}</p>
    <p>Other Expenses: ₹${other.toFixed(2)}</p>
    <hr class="divider">
    <h2>Total Budget: ₹${total.toFixed(2)}</h2>
  `;
}

// ------------------------------------------------------------
// Packing Checklist
// ------------------------------------------------------------
function addPackingItem() {
  const input = document.getElementById("packingItem");
  const itemName = input.value.trim();

  if (itemName === "") {
    window.alert("Please enter a packing item!");
    return;
  }

  let items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  if (items.some((item) => item.name.toLowerCase() === itemName.toLowerCase())) {
    window.alert("This item is already in your checklist!");
    return;
  }

  items.push({ name: itemName, packed: false });
  localStorage.setItem("travelMatePacking", JSON.stringify(items));

  input.value = "";
  displayPackingList();
  updateBentoWidgets();
}

function displayPackingList() {
  const packingList = document.getElementById("packingList");
  if (!packingList) return;

  const items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  packingList.innerHTML = "";

  if (items.length === 0) {
    packingList.innerHTML = '<p class="muted-copy">Your packing checklist is empty.</p>';
  }

  items.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "packing-item";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(item.packed);
    checkbox.addEventListener("change", () => togglePackingItem(index));

    const name = document.createElement("span");
    name.textContent = item.name;
    if (item.packed) name.style.textDecoration = "line-through";

    label.append(checkbox, name);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.addEventListener("click", () => removePackingItem(index));

    card.append(label, removeButton);
    packingList.appendChild(card);
  });

  updatePackingProgress(items);
}

function togglePackingItem(index) {
  let items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  if (!items[index]) return;
  items[index].packed = !items[index].packed;
  localStorage.setItem("travelMatePacking", JSON.stringify(items));
  displayPackingList();
  updateBentoWidgets();
}

function removePackingItem(index) {
  let items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  items.splice(index, 1);
  localStorage.setItem("travelMatePacking", JSON.stringify(items));
  displayPackingList();
  updateBentoWidgets();
}

function updatePackingProgress(items) {
  const total = items.length;
  const packed = items.filter((item) => item.packed).length;
  const percentage = total === 0 ? 0 : Math.round((packed / total) * 100);
  const el = document.getElementById("packingProgress");
  if (el) el.textContent = `${packed}/${total} items packed (${percentage}%)`;
}

// ------------------------------------------------------------
// Travel History
// ------------------------------------------------------------
function completeCurrentTrip() {
  let tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
  tripPlaces = tripPlaces.map((place) =>
    typeof place === "string" ? { name: place, day: 1 } : place
  );

  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));

  if (tripPlaces.length === 0) {
    window.alert("Please add destinations before completing your trip!");
    return;
  }

  if (!savedDates) {
    window.alert("Please select your trip dates first!");
    return;
  }

  const history = JSON.parse(localStorage.getItem("travelMateHistory")) || [];
  history.push({
    id: Date.now(),
    startDate: savedDates.startDate,
    endDate: savedDates.endDate,
    totalDays: savedDates.totalDays,
    destinations: tripPlaces,
    completedOn: new Date().toLocaleDateString()
  });

  localStorage.setItem("travelMateHistory", JSON.stringify(history));
  localStorage.removeItem("travelMateTrip");

  displayTripPlan();
  displayTravelHistory();
  updateBentoWidgets();
  window.alert("Your trip has been saved to Travel History!");
}

function displayTravelHistory() {
  const historyList = document.getElementById("travelHistoryList");
  if (!historyList) return;

  const history = JSON.parse(localStorage.getItem("travelMateHistory")) || [];
  historyList.innerHTML = "";

  if (history.length === 0) {
    historyList.innerHTML = '<p class="muted-copy">No completed trips yet.</p>';
    return;
  }

  history.forEach((trip) => {
    const card = document.createElement("div");
    card.className = "history-card";

    const heading = document.createElement("h3");
    heading.textContent = "Completed Trip";

    const dates = document.createElement("p");
    dates.textContent = "Travel Dates: " + trip.startDate + " to " + trip.endDate;

    const duration = document.createElement("p");
    duration.textContent = "Duration: " + trip.totalDays + " days";

    const destinationHeading = document.createElement("p");
    destinationHeading.textContent = "Destinations:";

    const ul = document.createElement("ul");
    (trip.destinations || []).forEach((place) => {
      const item = document.createElement("li");
      item.textContent = place.name + " - Day " + place.day;
      ul.appendChild(item);
    });

    const completedDate = document.createElement("p");
    completedDate.textContent = "Saved on: " + trip.completedOn;

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "Remove History";
    removeButton.onclick = () => removeTravelHistory(trip.id);

    card.append(heading, dates, duration, destinationHeading, ul, completedDate, removeButton);
    historyList.appendChild(card);
  });
}

function removeTravelHistory(tripId) {
  let history = JSON.parse(localStorage.getItem("travelMateHistory")) || [];
  history = history.filter((trip) => trip.id !== tripId);
  localStorage.setItem("travelMateHistory", JSON.stringify(history));
  displayTravelHistory();
}

// ------------------------------------------------------------
// Live GPS Tracking & Navigation
// ------------------------------------------------------------
let gpsWatchId = null;
let currentLocationMarker = null;
let gpsRouteLine = null;
let navigationDestination = null;
let navigationLastPosition = null;
let navigationTravelledMeters = 0;
let navigationArrived = false;

function getCurrentLocation() {
  const status = document.getElementById("gpsStatus");

  if (!navigator.geolocation) {
    status.textContent = "GPS is not supported by this browser.";
    return;
  }

  status.textContent = "Detecting your current location...";

  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
  }

  gpsWatchId = navigator.geolocation.watchPosition(
    function (position) {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      window.currentLatitude = latitude;
      window.currentLongitude = longitude;

      if (map) {
        if (currentLocationMarker) {
          currentLocationMarker.setLatLng([latitude, longitude]);
        } else {
          currentLocationMarker = L.marker([latitude, longitude])
            .addTo(map)
            .bindPopup("Your Current Location");
        }
        map.invalidateSize();
        map.setView([latitude, longitude], 15);
        updateMapCoverageBanner();
      }

      const accuracy = position.coords.accuracy;
      const speed = position.coords.speed;

      status.innerHTML =
        "GPS Active<br>" +
        "Latitude: " + latitude.toFixed(5) + "<br>" +
        "Longitude: " + longitude.toFixed(5) + "<br>" +
        "Accuracy: " + Math.round(accuracy) + " metres<br>" +
        "Speed: " + (speed !== null ? (speed * 3.6).toFixed(1) + " km/h" : "Not available");

      updateNavigationProgress(latitude, longitude);
    },
    function (error) {
      status.textContent = "Location issue: " + error.message;
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000
    }
  );
}

function stopGPSTracking() {
  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
  }
  document.getElementById("gpsStatus").textContent = "GPS tracking stopped.";
}

async function getDirectionsFromGPS() {
  const result = document.getElementById("distanceResult");
  const destinationName = document.getElementById("endLocation").value.trim();

  if (!destinationName) {
    result.innerHTML = "<p>Please enter your destination!</p>";
    return;
  }

  if (
    window.currentLatitude === undefined ||
    window.currentLongitude === undefined
  ) {
    result.innerHTML = "<p>Please activate GPS tracking first!</p>";
    return;
  }

  result.innerHTML = "<p>Finding your route...</p>";

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(destinationName)}`
    );
    if (!response.ok) throw new Error("Unable to look up destination right now.");

    const data = await response.json();
    if (!Array.isArray(data) || !data.length) {
      throw new Error("We couldn't find that place.");
    }

    const destinationLat = Number(data[0].lat);
    const destinationLon = Number(data[0].lon);
    if (!Number.isFinite(destinationLat) || !Number.isFinite(destinationLon)) {
      throw new Error("Location coordinates weren't found.");
    }

    const startLat = window.currentLatitude;
    const startLon = window.currentLongitude;

    const routeResponse = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${destinationLon},${destinationLat}?overview=full&geometries=geojson&steps=true`
    );
    if (!routeResponse.ok) throw new Error("No route found between those stops.");

    const routeData = await routeResponse.json();
    if (!routeData.routes || !routeData.routes.length) {
      throw new Error("No route found between those stops.");
    }

    const route = routeData.routes[0];
    navigationDestination = { lat: destinationLat, lon: destinationLon };
    navigationLastPosition = { lat: startLat, lon: startLon };
    navigationTravelledMeters = 0;
    navigationArrived = false;

    const coordinates = route.geometry.coordinates.map((point) => [point[1], point[0]]);

    if (map) {
      if (gpsRouteLine) map.removeLayer(gpsRouteLine);
      gpsRouteLine = L.polyline(coordinates, { color: "#257BD1", weight: 6 }).addTo(map);
      switchTravelMatePage("map", { skipScroll: true });
      setTimeout(() => {
        map.invalidateSize();
        updateMapCoverageBanner();
        map.fitBounds(gpsRouteLine.getBounds(), { padding: [36, 36] });
      }, 90);
    }

    const distance = (route.distance / 1000).toFixed(2);
    const minutes = Math.round(route.duration / 60);

    const instructions = [];
    route.legs.forEach((leg) => {
      leg.steps.forEach((step) => {
        const maneuver = step.maneuver;
        const type = maneuver.type;
        const modifier = maneuver.modifier || "";

        let instruction = "Continue";
        if (type === "depart") instruction = "Start your journey";
        else if (type === "arrive") instruction = "You have arrived at your destination";
        else if (type === "turn") instruction = "Turn " + modifier;
        else if (type === "new name") instruction = "Continue onto " + (step.name || "");
        else if (type === "roundabout" || type === "rotary") instruction = "Enter the roundabout";
        else if (type === "merge") instruction = "Merge " + modifier;
        else if (type === "fork") instruction = "Keep " + modifier;
        else if (type === "end of road") instruction = "At the end of the road, turn " + modifier;
        else if (type === "continue") instruction = "Continue " + modifier;
        else if (type === "uturn") instruction = "Make a U-turn";

        const roadName = step.name && type !== "new name" ? " onto " + step.name : "";
        instructions.push({
          text: (instruction + roadName).trim(),
          distance: (step.distance / 1000).toFixed(2)
        });
      });
    });

    const instructionHTML = instructions
      .map(
        (item, index) => `
          <li>
            <strong>Step ${index + 1}:</strong>
            ${escapeHtml(item.text)}
            <br>
            <small>${item.distance} km</small>
          </li>
        `
      )
      .join("");

    result.innerHTML = `
      <h3>GPS Route Details</h3>
      <div id="navigationProgress">
        <p>Waiting for live GPS updates...</p>
      </div>
      <p>From: Your Current Location</p>
      <p>To: ${escapeHtml(destinationName)}</p>
      <h2>${distance} km</h2>
      <p>Estimated time: ${minutes} minutes</p>
      <p>Travel mode: Driving</p>
      <h3>Turn-by-Turn Instructions</h3>
      <ol class="gps-instructions">${instructionHTML}</ol>
      <p>Route displayed on map.</p>
    `;
  } catch (error) {
    result.innerHTML = `<p>${escapeHtml(error.message || "Unable to fetch directions.")}</p>`;
    console.error("GPS Directions Error:", error);
  }
}

function calculateGPSDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateNavigationProgress(latitude, longitude) {
  if (!navigationDestination || navigationArrived) return;

  if (navigationLastPosition) {
    navigationTravelledMeters += calculateGPSDistance(
      navigationLastPosition.lat,
      navigationLastPosition.lon,
      latitude,
      longitude
    );
  }

  navigationLastPosition = { lat: latitude, lon: longitude };

  const remainingMeters = calculateGPSDistance(
    latitude,
    longitude,
    navigationDestination.lat,
    navigationDestination.lon
  );

  const progressBox = document.getElementById("navigationProgress");
  if (progressBox) {
    progressBox.innerHTML = `
      <h3>Live Navigation Progress</h3>
      <p>Distance travelled: ${(navigationTravelledMeters / 1000).toFixed(2)} km</p>
      <p>Remaining straight-line distance: ${(remainingMeters / 1000).toFixed(2)} km</p>
      <p>GPS tracking: Active</p>
    `;
  }

  if (remainingMeters <= 50 && !navigationArrived) {
    navigationArrived = true;
    if (progressBox) {
      progressBox.innerHTML += "<h3>You have reached your destination!</h3>";
    }
    window.alert("You have reached your destination!");
  }
}

// ------------------------------------------------------------
// Initial Renders & Page Boot
// ------------------------------------------------------------
displayTravelPhrases();
loadTripDates();
loadTripBudget();
displayPackingList();
displayTravelHistory();
displayFavourites();
displayTripPlan();
updateBentoWidgets();
switchTravelMatePage(resolveTravelMatePage(window.location.hash), {
  skipScroll: true,
  updateHash: false
});

// ------------------------------------------------------------
// Offline Card Photos (matches images/ & sw.js)
// ------------------------------------------------------------
(function wireTravelMateCardPhotos() {
  const PHOTO_MAP = {
    "burj khalifa": "./images/burj-khalifa.jpg",
    colosseum: "./images/colosseum.jpg",
    "eiffel tower": "./images/eiffel.jpg",
    eiffel: "./images/eiffel.jpg",
    kodaikanal: "./images/kodaikanal.jpg",
    "mysore palace": "./images/mysore-palace.jpg",
    ooty: "./images/ooty.jpg",
    "taj mahal": "./images/taj mahal.jpg"
  };

  function resolvePhotoSrc(title) {
    const key = String(title || "").trim().toLowerCase();
    if (PHOTO_MAP[key]) return encodeURI(PHOTO_MAP[key]);

    for (const [name, path] of Object.entries(PHOTO_MAP)) {
      if (key.includes(name)) return encodeURI(path);
    }

    const slug = key.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return slug ? encodeURI(`./images/${slug}.jpg`) : "";
  }

  function applyPhotosToContainer(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const cards = container.querySelectorAll(":scope > div, :scope > article");
    cards.forEach((card) => {
      const heading = card.querySelector("h3, h4, strong, .card-title");
      const title = (heading?.textContent || card.dataset.name || "Destination").trim();
      const fallback = makeOfflineArtwork(title);
      const targetSrc = resolvePhotoSrc(title) || fallback;

      let img = card.querySelector("img.tm-card-photo");
      if (!img) {
        img = document.createElement("img");
        img.className = "tm-card-photo";
        img.loading = "lazy";
        img.decoding = "async";
        card.prepend(img);
      }

      img.alt = title;
      if (img.dataset.tmSrc !== targetSrc) {
        img.dataset.tmSrc = targetSrc;
        img.onerror = () => {
          img.onerror = null;
          img.src = fallback;
        };
        img.src = targetSrc;
      }
    });
  }

  function syncAllCardPhotos() {
    applyPhotosToContainer("destinationList");
    applyPhotosToContainer("favouritesList");
  }

  function observeContainers() {
    syncAllCardPhotos();
    ["destinationList", "favouritesList"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.tmPhotoObserved) return;
      el.dataset.tmPhotoObserved = "1";
      new MutationObserver(syncAllCardPhotos).observe(el, {
        childList: true,
        subtree: true
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeContainers);
  } else {
    observeContainers();
  }
  window.addEventListener("load", () => setTimeout(observeContainers, 250));
})();

// ------------------------------------------------------------
// Guard Leaflet Against NaN Coordinates
// ------------------------------------------------------------
(function guardLeafletLatLng() {
  if (!window.L || !L.latLng || L.latLng.__tmGuarded) return;
  const origLatLng = L.latLng.bind(L);

  L.latLng = function (a, b, c) {
    const res = origLatLng(a, b, c);
    if (res && (Number.isNaN(res.lat) || Number.isNaN(res.lng))) {
      const box = document.getElementById("distanceResult");
      if (box) {
        box.innerHTML =
          '<p class="muted-copy">Could not find valid coordinates for that route. Check both locations and try again.</p>';
      }
      throw new Error("TravelMate: skipped invalid NaN coordinates");
    }
    return res;
  };
  L.latLng.__tmGuarded = true;
})();

// ------------------------------------------------------------
// Currency Rate Sanity Check (no fetch monkey-patch)
// ------------------------------------------------------------
(function hardenCurrencyDisplay() {
  function checkCurrencyDisplay() {
    const resultEl = document.getElementById("conversionResult");
    const rateStatusEl = document.getElementById("rateStatus");
    const amount = Number(document.getElementById("amount")?.value || 0);
    const fromCurr = document.getElementById("fromCurrency")?.value;
    const toCurr = document.getElementById("toCurrency")?.value;

    if (!resultEl || !Number.isFinite(amount) || amount <= 0) return;
    if (fromCurr !== "EUR" || toCurr !== "INR") return;

    const rawText = resultEl.textContent || "";
    const parts = rawText.replace(/,/g, "").split("=");
    if (parts.length < 2) return;

    const numericMatch = parts[1].match(/(\d+(?:\.\d+)?)/);
    if (!numericMatch) return;

    const shownInr = Number(numericMatch[1]);
    const impliedRate = shownInr / amount;

    if (impliedRate > 500 || impliedRate < 20) {
      const formattedApprox = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
      }).format(shownInr);

      if (rateStatusEl && !rateStatusEl.dataset.tmRateWarned) {
        rateStatusEl.dataset.tmRateWarned = "1";
        rateStatusEl.textContent = `${rateStatusEl.textContent} · Check cached EUR→INR rate (displayed: ${formattedApprox}, implied ${impliedRate.toFixed(1)}/EUR).`;
      }
    }
  }

  function observeCurrency() {
    const el = document.getElementById("conversionResult");
    if (!el || el.dataset.tmCurrObserved) return;
    el.dataset.tmCurrObserved = "1";
    new MutationObserver(checkCurrencyDisplay).observe(el, {
      childList: true,
      characterData: true,
      subtree: true
    });
    checkCurrencyDisplay();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeCurrency);
  } else {
    observeCurrency();
  }
})();

// ------------------------------------------------------------
// Non-blocking Floating Glass Toast
// ------------------------------------------------------------
(function enableTravelMateToast() {
  if (window.showToast) return;

  function ensureToastContainer() {
    let el = document.getElementById("tmToast");
    if (el) return el;
    el = document.createElement("div");
    el.id = "tmToast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
    return el;
  }

  let hideTimer = null;
  window.showToast = function showToast(message) {
    const el = ensureToastContainer();
    el.textContent = String(message || "");
    el.classList.add("is-visible");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      el.classList.remove("is-visible");
    }, 2600);
  };

  const origAlert = window.alert ? window.alert.bind(window) : null;
  window.alert = function (msg) {
    const text = String(msg || "");
    if (!document.body && origAlert) return origAlert(text);
    window.showToast(text);
  };
})();

// ------------------------------------------------------------
// Keep Visible UI Copy Traveler-Friendly (with deduplication)
// ------------------------------------------------------------
(function cleanDeveloperCopy() {
  const REPLACEMENTS = [
    [/\bIndexedDB\b/gi, "offline storage"],
    [/\bPMTiles\b/gi, "offline map"],
    [/\bLocal\s*Storage\b/gi, "Saved Places"],
    [/\bService\s*Worker\b/gi, "offline support"],
    [/\bCache\s*Storage\b/gi, "offline cache"],
    [/\bOverpass\b/gi, "map search"],
    [/\bOSRM\b/gi, "route engine"],
    [/\bMyMemory\b/gi, "phrase translator"],
    [/\bLatLng\b/gi, "coordinates"],
    [/\bJSON\b/gi, "data"],
    [/\bMissing coordinates\b/gi, "Location coordinates weren't found"],
    [/\bCurrency conversion error;?\b/gi, "Couldn't convert currency right now."],
    [/\bGPS Error:\s*/gi, "Location issue: "],
    [/\bDestination not found\b/gi, "We couldn't find that place"],
    [/\bRoute not available\b/gi, "No route found between those stops"],
    [/\boffline map\s+offline map\b/gi, "offline map"],
    [/\bSaved Places\s+Saved Places\b/gi, "Saved Places"]
  ];

  function scrubString(text) {
    let out = text;
    for (const [pattern, replacement] of REPLACEMENTS) {
      out = out.replace(pattern, replacement);
    }
    return out;
  }

  function scrubRoot(root = document.body) {
    if (!root) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const tag = node.parentElement?.tagName;
        if (!tag || ["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA"].includes(tag)) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue && node.nodeValue.trim()
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      }
    });

    let current;
    while ((current = walker.nextNode())) {
      const updated = scrubString(current.nodeValue);
      if (updated !== current.nodeValue) {
        current.nodeValue = updated;
      }
    }

    root.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => {
      for (const attr of ["placeholder", "title", "aria-label"]) {
        const val = el.getAttribute(attr);
        if (!val) continue;
        const next = scrubString(val);
        if (next !== val) el.setAttribute(attr, next);
      }
    });
  }

  function init() {
    scrubRoot(document.body);
    if (document.body && window.MutationObserver) {
      let timer = null;
      new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(() => scrubRoot(document.body), 80);
      }).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();