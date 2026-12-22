let destinations = [];
let map = null;
let touristPlaces = [];
let activeDestinationMarker = null;
let savedOnlyFilter = false;

// Map layer globals
const OOTY_BOUNDS = window.L ? L.latLngBounds([11.30, 76.55], [11.55, 76.85]) : null;
let osmBaseLayer = null;
let ootyOfflineLayer = null;
let destinationMarkersGroup = null;
let searchMarkersGroup = null;
let poiMarkersGroup = null;
let mapResizeObserver = null;

// Track active requests & caches
let facilitiesAbortController = null;
let facilitiesDebounceTimer = null;
let lastAttrCoords = null;
let lastAttrPlace = "";
const photoFetchInFlight = new Map();

// Connect HTML elements
const destinationList = document.getElementById("destinationList");
const searchInput = document.getElementById("searchInput");
const details = document.getElementById("details");

// ------------------------------------------------------------
// Helpers & Text Sanitization (never leak "unlisted", "null", etc.)
// ------------------------------------------------------------
function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUiLabel(value, fallback = "") {
  const raw = String(value ?? "").trim();
  if (!raw) return fallback;
  if (/^(unlisted|unnamed|unnamed facility|unknown|n\/a|null|undefined|information not available)$/i.test(raw)) {
    return fallback;
  }
  return raw;
}

function sanitizePlaceTitle(tags = {}, fallbackLabel = "Nearby Place") {
  const candidate =
    tags.name ||
    tags["name:en"] ||
    tags.brand ||
    tags.operator ||
    (tags["addr:street"] ? `${fallbackLabel} · ${tags["addr:street"]}` : "");
  return sanitizeUiLabel(candidate, fallbackLabel);
}

// Neutral minimal offline photo placeholder (never a solid green slab)
function makeMinimalOfflinePlaceholder(label = "Place") {
  const clean = sanitizeUiLabel(label, "Destination").replace(/[<>&"]/g, "").slice(0, 28);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#E6E2D8"/>
        <stop offset="100%" stop-color="#D4CFC3"/>
      </linearGradient>
    </defs>
    <rect width="640" height="380" fill="url(#g)"/>
    <g transform="translate(320 156)" fill="none" stroke="#6E756F" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M0 30s-18-16-18-30a18 18 0 0 1 36 0c0 14-18 30-18 30z"/>
      <circle cx="0" cy="0" r="6"/>
    </g>
    <text x="320" y="222" text-anchor="middle" fill="#464E48" font-family="sans-serif" font-size="22" font-weight="600">${clean}</text>
    <text x="320" y="250" text-anchor="middle" fill="#6E756F" font-family="sans-serif" font-size="13">Photo available when online</text>
  </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function getFavouritesList() {
  try {
    return JSON.parse(localStorage.getItem("travelMateFavourites")) || [];
  } catch (_) {
    return [];
  }
}

function isPlaceFavourited(placeName) {
  const target = String(placeName || "").trim().toLowerCase();
  return getFavouritesList().some((n) => String(n).trim().toLowerCase() === target);
}

function syncFavCounters() {
  const count = getFavouritesList().length;
  const navCount = document.getElementById("navFavCount");
  const filterCount = document.getElementById("savedFilterCount");
  const bentoFavVal = document.getElementById("bentoFavValue");
  const navBtn = document.getElementById("navFavFilterBtn");
  const pillBtn = document.getElementById("savedOnlyToggleBtn");

  if (navCount) navCount.textContent = String(count);
  if (filterCount) filterCount.textContent = String(count);
  if (bentoFavVal) bentoFavVal.textContent = String(count);

  if (navBtn) {
    navBtn.classList.toggle("is-active", savedOnlyFilter);
    navBtn.setAttribute("aria-pressed", String(savedOnlyFilter));
  }
  if (pillBtn) {
    pillBtn.classList.toggle("is-active", savedOnlyFilter);
    pillBtn.setAttribute("aria-pressed", String(savedOnlyFilter));
    pillBtn.innerHTML = `${savedOnlyFilter ? "♥" : "♡"} Saved Only (<span id="savedFilterCount">${count}</span>)`;
  }
}

function toggleSavedOnlyFilter(jumpToExplore = false) {
  savedOnlyFilter = !savedOnlyFilter;
  if (jumpToExplore && currentTravelMatePage !== "explore") {
    savedOnlyFilter = true;
    switchTravelMatePage("explore", { skipScroll: true });
    setTimeout(() => {
      document.getElementById("exploreHeading")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 90);
  }
  syncFavCounters();
  if (searchInput) {
    searchInput.dispatchEvent(new Event("input"));
  } else {
    displayDestinations(destinations);
  }
  if (savedOnlyFilter) {
    window.showToast?.(`Showing saved favourites (${getFavouritesList().length})`);
  }
}
window.toggleSavedOnlyFilter = toggleSavedOnlyFilter;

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
  applyTravelMateTheme(document.documentElement.getAttribute("data-theme") || "light");
  document.getElementById("themeToggleBtn")?.addEventListener("click", toggleTravelMateTheme);
});

// ------------------------------------------------------------
// Live Bento Dashboard Sync
// ------------------------------------------------------------
function updateBentoWidgets() {
  try {
    const budgetEl = document.getElementById("bentoBudgetValue");
    const budgetSubEl = document.getElementById("bentoBudgetSub");
    const savedBudget = JSON.parse(localStorage.getItem("travelMateBudget"));
    if (budgetEl) {
      if (savedBudget && Number.isFinite(Number(savedBudget.total))) {
        budgetEl.textContent = "₹" + Number(savedBudget.total).toLocaleString("en-IN", { maximumFractionDigits: 0 });
        if (budgetSubEl) budgetSubEl.textContent = "Estimated total saved";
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
          tripSubEl.textContent = tripPlaces.length > 0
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

    const favs = getFavouritesList();
    const favSub = document.getElementById("bentoFavSub");
    if (favSub) favSub.textContent = favs.length > 0 ? favs[0] : "Tap to filter";
    syncFavCounters();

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
// 9-Tab Clean Router (migrates legacy #favourites gracefully)
// ------------------------------------------------------------
const TM_VALID_PAGES = [
  "explore", "map", "plan", "expenses", "memories", "budget", "assistant", "translator", "tools"
];
const TM_PAGE_ALIASES = {
  home: "explore",
  explore: "explore",
  map: "map",
  maps: "map",
  plan: "plan",
  "my-trips": "plan",
  expenses: "expenses",
  trips: "expenses",
  memories: "memories",
  journal: "memories",
  budget: "budget",
  packing: "budget",
  assistant: "assistant",
  planner: "assistant",
  settings: "assistant",
  translator: "translator",
  translate: "translator",
  tools: "tools",
  essentials: "tools"
};

let currentTravelMatePage = "explore";

function resolveTravelMatePage(raw = "") {
  const key = String(raw || "").replace(/^#/, "").trim().toLowerCase();
  if (key === "favourites" || key === "favorites") {
    savedOnlyFilter = true;
    return "explore";
  }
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
  const target = TM_VALID_PAGES.includes(pageName) ? pageName : resolveTravelMatePage(pageName);

  currentTravelMatePage = target;

  document.querySelectorAll("[data-tm-page]").forEach((el) => {
    el.classList.toggle("tm-page-hidden", el.dataset.tmPage !== target);
  });

  syncTravelMateNav();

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
  } else if (target === "explore") {
    setTimeout(updateDestShelfArrows, 60);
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
  const raw = window.location.hash.replace(/^#/, "").toLowerCase();
  const target = resolveTravelMatePage(raw);
  switchTravelMatePage(target, { updateHash: false });
  if (raw === "favourites" || raw === "favorites") {
    syncFavCounters();
    displayDestinations(destinations);
  }
});

// ------------------------------------------------------------
// Shelf Scroll Arrows (Desktop / Trackpad Convenience)
// ------------------------------------------------------------
function scrollDestShelf(direction) {
  const shelf = document.getElementById("destinationList");
  if (!shelf) return;
  shelf.scrollBy({ left: direction * 310, behavior: "smooth" });
}
window.scrollDestShelf = scrollDestShelf;

function scrollPackingShelf(direction) {
  const shelf = document.getElementById("packingList");
  if (!shelf) return;
  shelf.scrollBy({ left: direction * 300, behavior: "smooth" });
}
window.scrollPackingShelf = scrollPackingShelf;

function updateDestShelfArrows() {
  const shelf = document.getElementById("destinationList");
  const prev = document.getElementById("destPrevBtn");
  const next = document.getElementById("destNextBtn");
  if (!shelf || !prev || !next) return;
  prev.disabled = shelf.scrollLeft <= 4;
  next.disabled = shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 4;
}

if (destinationList) {
  destinationList.addEventListener("scroll", updateDestShelfArrows, { passive: true });
}
window.addEventListener("resize", updateDestShelfArrows, { passive: true });

// ------------------------------------------------------------
// Destination Photo Auto-Fetch + Offline Media Cache
// ------------------------------------------------------------
const LOCAL_PHOTO_MAP = {
  "burj khalifa": "./images/burj-khalifa.jpg",
  colosseum: "./images/colosseum.jpg",
  "eiffel tower": "./images/eiffel.jpg",
  eiffel: "./images/eiffel.jpg",
  kodaikanal: "./images/kodaikanal.jpg",
  "mysore palace": "./images/mysore-palace.jpg",
  ooty: "./images/ooty.jpg",
  "taj mahal": "./images/taj-mahal.jpg"
};

function getImageUrlCache() {
  try {
    return JSON.parse(localStorage.getItem("travelMateImageCache")) || {};
  } catch (_) {
    return {};
  }
}

function saveImageUrlCache(key, url) {
  try {
    const cache = getImageUrlCache();
    cache[key] = url;
    const keys = Object.keys(cache);
    if (keys.length > 180) delete cache[keys[0]];
    localStorage.setItem("travelMateImageCache", JSON.stringify(cache));
  } catch (_) {}
}

function getLocalPhotoFor(title) {
  const key = String(title || "").trim().toLowerCase();
  if (LOCAL_PHOTO_MAP[key]) return LOCAL_PHOTO_MAP[key];
  for (const [name, path] of Object.entries(LOCAL_PHOTO_MAP)) {
    if (key.includes(name)) return path;
  }
  return "";
}

async function fetchWikimediaPhotoUrl(query) {
  const key = String(query || "").trim().toLowerCase();
  if (!key) return null;

  const urlCache = getImageUrlCache();
  if (urlCache[key]) return { url: urlCache[key], status: "Cached" };
  if (!navigator.onLine) return null;
  if (photoFetchInFlight.has(key)) return photoFetchInFlight.get(key);

  const promise = (async () => {
    try {
      const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: query,
        gsrnamespace: "6",
        gsrlimit: "6",
        prop: "imageinfo",
        iiprop: "url|mime",
        iiurlwidth: "640",
        format: "json",
        origin: "*"
      });

      const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
      if (!response.ok) return null;

      const data = await response.json();
      const pages = Object.values(data.query?.pages || []);
      const valid = pages.find((p) => {
        const info = p.imageinfo?.[0];
        if (!info?.thumburl) return false;
        const mime = (info.mime || "").toLowerCase();
        return mime.includes("jpeg") || mime.includes("png") || mime.includes("webp");
      });

      const foundUrl = valid?.imageinfo?.[0]?.thumburl || null;
      if (foundUrl) {
        saveImageUrlCache(key, foundUrl);
        return { url: foundUrl, status: "Live" };
      }
      return null;
    } catch (_) {
      return null;
    } finally {
      photoFetchInFlight.delete(key);
    }
  })();

  photoFetchInFlight.set(key, promise);
  return promise;
}
window.tmFetchPlacePhoto = fetchWikimediaPhotoUrl;

// ------------------------------------------------------------
// Initial Destination Data & Cards
// ------------------------------------------------------------
const sampleDestinations = [
  {
    name: "Ooty",
    country: "India",
    description: "A scenic hill station known for tea gardens and cool climate.",
    entryFee: "Varies by attraction",
    bestTime: "October to June"
  },
  {
    name: "Taj Mahal",
    country: "India",
    description: "An iconic white marble monument in Agra.",
    entryFee: "Ticket required",
    bestTime: "October to March"
  },
  {
    name: "Eiffel Tower",
    country: "France",
    description: "A world-famous iron landmark in Paris.",
    entryFee: "Ticket required",
    bestTime: "April to June"
  },
  {
    name: "Tokyo Tower",
    country: "Japan",
    description: "A landmark observation tower in central Tokyo.",
    entryFee: "Ticket required",
    bestTime: "March to May"
  },
  {
    name: "Statue of Liberty",
    country: "USA",
    description: "A historic monument on Liberty Island in New York.",
    entryFee: "Ferry/ticket required",
    bestTime: "April to June"
  },
  {
    name: "Colosseum",
    country: "Italy",
    description: "An ancient Roman amphitheatre in the heart of Rome.",
    entryFee: "Ticket required",
    bestTime: "April to June"
  },
  {
    name: "Burj Khalifa",
    country: "UAE",
    description: "The world's tallest skyscraper in Dubai.",
    entryFee: "Ticket required",
    bestTime: "November to March"
  },
  {
    name: "Sydney Opera House",
    country: "Australia",
    description: "An iconic sail-shaped performing arts centre in Sydney.",
    entryFee: "Varies by tour/event",
    bestTime: "September to November"
  }
];

function applyDestinationPhotoToCard(mediaWrap, place) {
  const title = place.name || "Destination";
  const localSrc = getLocalPhotoFor(title);
  const fallback = makeMinimalOfflinePlaceholder(title);

  const img = document.createElement("img");
  img.className = "tm-card-photo";
  img.alt = title;
  img.loading = "lazy";
  img.decoding = "async";

  const badge = document.createElement("span");
  badge.className = "photo-source-badge";

  if (localSrc) {
    img.src = encodeURI(localSrc);
    badge.textContent = "Offline";
    badge.classList.add("is-local");
    img.onerror = () => {
      img.onerror = null;
      img.src = fallback;
      badge.textContent = "Offline";
    };
  } else {
    const query = `${title} ${place.country || ""}`.trim();
    const cachedUrl = getImageUrlCache()[query.toLowerCase()] || getImageUrlCache()[title.toLowerCase()];

    if (cachedUrl) {
      img.src = cachedUrl;
      badge.textContent = "Cached";
      badge.classList.add("is-cached");
      img.onerror = () => {
        img.onerror = null;
        img.src = fallback;
        badge.textContent = "Offline";
        badge.classList.remove("is-cached");
      };
    } else {
      img.src = fallback;
      badge.textContent = navigator.onLine ? "Loading…" : "Offline";

      if (navigator.onLine) {
        fetchWikimediaPhotoUrl(query).then((res) => {
          if (res?.url) {
            img.src = res.url;
            badge.textContent = res.status === "Cached" ? "Cached" : "Live";
            badge.classList.add("is-cached");
            img.onerror = () => {
              img.onerror = null;
              img.src = fallback;
              badge.textContent = "Offline";
              badge.classList.remove("is-cached");
            };
          } else {
            badge.textContent = "Offline";
          }
        });
      }
    }
  }

  mediaWrap.append(img, badge);
}

function displayDestinations(places) {
  if (!destinationList) return;
  destinationList.innerHTML = "";

  const base = Array.isArray(places) ? places : [];
  const list = savedOnlyFilter ? base.filter((p) => isPlaceFavourited(p.name)) : base;

  if (list.length === 0) {
    destinationList.innerHTML = savedOnlyFilter
      ? '<div class="empty-shelf-card"><p class="muted-copy">No saved favourites match yet. Tap the ♥ heart icon on any destination card to save it here.</p></div>'
      : '<div class="empty-shelf-card"><p class="muted-copy">No destinations found.</p></div>';
    updateDestShelfArrows();
    return;
  }

  list.forEach((place) => {
    const card = document.createElement("div");
    card.className = "destination-card";

    const mediaWrap = document.createElement("div");
    mediaWrap.className = "card-media-wrap";
    applyDestinationPhotoToCard(mediaWrap, place);

    const saved = isPlaceFavourited(place.name);
    const heartBtn = document.createElement("button");
    heartBtn.type = "button";
    heartBtn.className = "card-heart-btn" + (saved ? " is-saved" : "");
    heartBtn.setAttribute("aria-label", saved ? `Remove ${place.name} from favourites` : `Save ${place.name} to favourites`);
    heartBtn.setAttribute("aria-pressed", String(saved));
    heartBtn.textContent = saved ? "♥" : "♡";
    heartBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavourite(place.name);
    });
    mediaWrap.appendChild(heartBtn);

    const heading = document.createElement("h3");
    heading.textContent = sanitizeUiLabel(place.name, "Destination");

    const countryClean = sanitizeUiLabel(place.country, "");
    const loc = document.createElement("p");
    if (countryClean) {
      const strong = document.createElement("strong");
      strong.textContent = "Location: ";
      loc.append(strong, document.createTextNode(countryClean));
    }

    const desc = document.createElement("p");
    desc.textContent = sanitizeUiLabel(place.description, "Tap Details to explore.");

    const btnRow = document.createElement("div");
    btnRow.className = "card-btn-row";

    const detailsBtn = document.createElement("button");
    detailsBtn.type = "button";
    detailsBtn.textContent = "Details";
    detailsBtn.addEventListener("click", () => showDetails(place.name));

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.textContent = "Map";
    mapBtn.addEventListener("click", () => showOnMap(place.name));

    btnRow.append(detailsBtn, mapBtn);
    card.append(mediaWrap, heading);
    if (countryClean) card.appendChild(loc);
    card.append(desc, btnRow);
    destinationList.appendChild(card);
  });

  setTimeout(updateDestShelfArrows, 60);
}

function showDetails(name) {
  const place = destinations.find((item) => item.name === name);
  if (!place || !details) return;

  const saved = isPlaceFavourited(place.name);
  const entryText = sanitizeUiLabel(place.entryFee, "Check locally");
  const bestText = sanitizeUiLabel(place.bestTime, "Year-round");
  const countryText = sanitizeUiLabel(place.country, "Worldwide");

  details.innerHTML = `
    <div class="details-head-row">
      <div>
        <p class="panel-kicker">Destination Details</p>
        <h2>${escapeHtml(place.name)}</h2>
      </div>
      <button type="button" class="card-heart-btn inline-heart ${saved ? "is-saved" : ""}" id="detailsHeartBtn" aria-label="Toggle favourite" aria-pressed="${saved}">
        ${saved ? "♥" : "♡"}
      </button>
    </div>
    <p><strong>Location:</strong> ${escapeHtml(countryText)}</p>
    <p><strong>About:</strong> ${escapeHtml(sanitizeUiLabel(place.description, "Explore this destination and nearby attractions."))}</p>
    <p><strong>Entry Fee:</strong> ${escapeHtml(entryText)}</p>
    <p><strong>Best Time to Visit:</strong> ${escapeHtml(bestText)}</p>
    <div class="button-row">
      <button type="button" class="btn btn-primary" id="detailsMapBtn">View on Map</button>
      <button type="button" class="btn btn-secondary" id="detailsDirBtn">Directions</button>
    </div>
  `;

  details.querySelector("#detailsHeartBtn")?.addEventListener("click", () => {
    toggleFavourite(place.name);
    const nowSaved = isPlaceFavourited(place.name);
    const hb = details.querySelector("#detailsHeartBtn");
    if (hb) {
      hb.classList.toggle("is-saved", nowSaved);
      hb.setAttribute("aria-pressed", String(nowSaved));
      hb.textContent = nowSaved ? "♥" : "♡";
    }
  });
  details.querySelector("#detailsMapBtn")?.addEventListener("click", () => showOnMap(place.name));
  details.querySelector("#detailsDirBtn")?.addEventListener("click", () => startDirectionsTo(place.name));

  switchTravelMatePage("explore", { skipScroll: true });
  setTimeout(() => details.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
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
    if (details) details.innerHTML = "<p>Unable to load saved destinations.</p>";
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
// Favourites via Heart Toggle (no duplicate tab!)
// ------------------------------------------------------------
function toggleFavourite(placeName) {
  let favourites = getFavouritesList();
  const exists = favourites.some((n) => n.toLowerCase() === placeName.toLowerCase());

  if (exists) {
    favourites = favourites.filter((n) => n.toLowerCase() !== placeName.toLowerCase());
    localStorage.setItem("travelMateFavourites", JSON.stringify(favourites));
    window.showToast?.(`Removed ${placeName} from saved`);
  } else {
    favourites.push(placeName);
    localStorage.setItem("travelMateFavourites", JSON.stringify(favourites));
    window.showToast?.(`Saved ${placeName} ♥`);
  }

  syncFavCounters();
  updateBentoWidgets();
  if (searchInput) searchInput.dispatchEvent(new Event("input"));
  else displayDestinations(destinations);
}
window.toggleFavourite = toggleFavourite;

function addToFavourites(placeName) {
  if (!isPlaceFavourited(placeName)) toggleFavourite(placeName);
  else window.showToast?.(`${placeName} is already saved ♥`);
}
function removeFromFavourites(placeName) {
  if (isPlaceFavourited(placeName)) toggleFavourite(placeName);
}
function displayFavourites() {
  syncFavCounters();
}

// ------------------------------------------------------------
// Currency Converter (Tools tab)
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
    if (!Number.isFinite(fromRate) || fromRate <= 0 || !Number.isFinite(toRate) || toRate <= 0) {
      throw new Error("Selected currency is unavailable.");
    }

    const convertedAmount = (amount / fromRate) * toRate;
    const formatted = `${amount} ${from} = ${convertedAmount.toFixed(2)} ${to}`;

    resultElement.textContent = formatted;
    statusElement.textContent = usingOfflineRates
      ? `Offline cached rates (${savedData.updatedAt})`
      : `Live rates cached (${savedData.updatedAt})`;

    window.__tmLastConversion = {
      headline: formatted,
      sub: usingOfflineRates ? "Saved offline rate" : "Live rate cached"
    };
    updateBentoWidgets();
  } catch (error) {
    resultElement.textContent = error.message || "Couldn't convert currency right now.";
    statusElement.textContent = "Connect to the internet once to cache exchange rates.";
    console.error("Currency conversion error:", error);
  }
}
document.getElementById("convertBtn")?.addEventListener("click", convertCurrency);

// ------------------------------------------------------------
// Google Maps-Like Interactive Map, Custom Pins & Floating Card
// ------------------------------------------------------------
function makeCustomPin(color = "#1B4D38", pulse = false) {
  return L.divIcon({
    className: "tm-pin-wrapper",
    html: `<span class="tm-map-pin ${pulse ? "is-pulse" : ""}" style="--pin-color:${color}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12]
  });
}

function setMapStatusBanner(message, isOffline = false) {
  const banner = document.getElementById("mapStatusBanner");
  if (!banner) return;
  banner.textContent = message;
  banner.classList.toggle("is-offline", Boolean(isOffline));
}

function openMapPlaceCard({ name, badge = "Place", subtitle = "", lat, lon }) {
  const card = document.getElementById("mapPlaceCard");
  if (!card) return;

  const cleanName = sanitizeUiLabel(name, "Selected Place");
  document.getElementById("mapPlaceBadge").textContent = badge;
  document.getElementById("mapPlaceTitle").textContent = cleanName;

  let distNote = "";
  if (Number.isFinite(Number(window.currentLatitude)) && Number.isFinite(Number(lat))) {
    const km = calculateGPSDistance(window.currentLatitude, window.currentLongitude, Number(lat), Number(lon)) / 1000;
    if (km > 0.05) distNote = `${km.toFixed(1)} km away`;
  }
  const subParts = [sanitizeUiLabel(subtitle, ""), distNote].filter(Boolean);
  document.getElementById("mapPlaceSub").textContent = subParts.join(" · ") || "Tap Directions for a route";

  const dirBtn = document.getElementById("mapPlaceDirectionsBtn");
  const favBtn = document.getElementById("mapPlaceFavBtn");

  dirBtn.onclick = () => startDirectionsTo(cleanName);

  const syncCardFav = () => {
    const saved = isPlaceFavourited(cleanName);
    favBtn.textContent = saved ? "♥ Saved" : "♡ Save";
    favBtn.classList.toggle("is-saved-pill", saved);
  };
  syncCardFav();
  favBtn.onclick = () => {
    toggleFavourite(cleanName);
    syncCardFav();
  };

  card.classList.remove("tm-page-hidden");
}

function closeMapPlaceCard() {
  document.getElementById("mapPlaceCard")?.classList.add("tm-page-hidden");
}
window.closeMapPlaceCard = closeMapPlaceCard;

function startDirectionsTo(placeName) {
  const endEl = document.getElementById("endLocation");
  const navEl = document.getElementById("gpsNavDestination");
  if (endEl) endEl.value = placeName;
  if (navEl) navEl.value = placeName;

  switchTravelMatePage("map", { skipScroll: true });
  setTimeout(() => {
    if (window.currentLatitude !== undefined && navigator.onLine && gpsWatchId !== null) {
      getDirectionsFromGPS();
      document.getElementById("gpsNavResult")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      const startEl = document.getElementById("startLocation");
      if (startEl && !startEl.value.trim()) {
        startEl.value = window.currentLatitude !== undefined ? "My Location" : "Ooty";
      }
      calculateDistance();
      document.getElementById("distanceResult")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, 140);
}
window.startDirectionsTo = startDirectionsTo;

function recenterMapOnUser() {
  if (!map) return;
  if (Number.isFinite(Number(window.currentLatitude)) && Number.isFinite(Number(window.currentLongitude))) {
    map.flyTo([Number(window.currentLatitude), Number(window.currentLongitude)], 14, { duration: 0.7 });
  } else {
    getCurrentLocation();
  }
}
window.recenterMapOnUser = recenterMapOnUser;

function clearMapOverlays() {
  if (gpsRouteLine && map) {
    map.removeLayer(gpsRouteLine);
    gpsRouteLine = null;
  }
  searchMarkersGroup?.clearLayers();
  poiMarkersGroup?.clearLayers();
  closeMapPlaceCard();
  window.showToast?.("Route & temporary pins cleared");
}
window.clearMapOverlays = clearMapOverlays;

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
      setMapStatusBanner("Offline · Showing cached tiles only", true);
    }
  } else {
    if (osmBaseLayer && !map.hasLayer(osmBaseLayer)) {
      if (ootyOfflineLayer && map.hasLayer(ootyOfflineLayer)) map.removeLayer(ootyOfflineLayer);
      osmBaseLayer.addTo(map);
    }
    setMapStatusBanner(
      insideOoty ? "Online · Worldwide map (Ooty offline ready)" : "Online · Worldwide map",
      false
    );
  }
}

function restoreLastKnownGPS() {
  try {
    const saved = JSON.parse(localStorage.getItem("travelMateLastGPS"));
    if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) {
      window.currentLatitude = saved.lat;
      window.currentLongitude = saved.lon;
    }
  } catch (_) {}
}

function initializeTravelMap() {
  restoreLastKnownGPS();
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
    { name: "Ooty", coordinates: [11.4102, 76.6950], description: "Hill station in Tamil Nadu, India" },
    { name: "Taj Mahal", coordinates: [27.1751, 78.0421], description: "Iconic marble monument in Agra" },
    { name: "Eiffel Tower", coordinates: [48.8584, 2.2945], description: "Famous landmark in Paris" },
    { name: "Tokyo Tower", coordinates: [35.6586, 139.7454], description: "Observation tower in Tokyo" },
    { name: "Statue of Liberty", coordinates: [40.6892, -74.0445], description: "Historic monument in New York" },
    { name: "Colosseum", coordinates: [41.8902, 12.4922], description: "Ancient amphitheatre in Rome" },
    { name: "Burj Khalifa", coordinates: [25.1972, 55.2744], description: "Skyscraper in Dubai" },
    { name: "Sydney Opera House", coordinates: [-33.8568, 151.2153], description: "Performing arts centre in Sydney" }
  ];

  touristPlaces.forEach((place) => {
    const marker = L.marker(place.coordinates, { icon: makeCustomPin("#1B4D38") })
      .addTo(destinationMarkersGroup);
    marker.on("click", () => {
      openMapPlaceCard({
        name: place.name,
        badge: "Destination",
        subtitle: place.description,
        lat: place.coordinates[0],
        lon: place.coordinates[1]
      });
    });
    place.marker = marker;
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

async function resolvePlaceCoordinates(placeQuery) {
  const raw = String(placeQuery || "").trim();
  const norm = raw.toLowerCase().split(",")[0].trim();

  if (/^(my location|current location|gps)$/i.test(raw)) {
    restoreLastKnownGPS();
    if (Number.isFinite(Number(window.currentLatitude)) && Number.isFinite(Number(window.currentLongitude))) {
      return { lat: Number(window.currentLatitude), lon: Number(window.currentLongitude), label: "My Location", cached: true };
    }
    return null;
  }

  const tp = touristPlaces.find((p) => p.name.toLowerCase() === norm);
  if (tp) return { lat: tp.coordinates[0], lon: tp.coordinates[1], label: tp.name, cached: true };

  const localDest = destinations.find((d) => (d.name || "").toLowerCase().split(",")[0].trim() === norm);
  if (localDest?.coordinates?.length === 2 && Number.isFinite(Number(localDest.coordinates[0]))) {
    return { lat: Number(localDest.coordinates[0]), lon: Number(localDest.coordinates[1]), label: localDest.name, cached: true };
  }

  try {
    const visitedCache = JSON.parse(localStorage.getItem("travelMateVisitedCoords")) || {};
    if (visitedCache[norm]) {
      return { lat: visitedCache[norm][0], lon: visitedCache[norm][1], label: raw, cached: true };
    }
  } catch (_) {}

  if (!navigator.onLine) return null;

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(raw)}`
  );
  if (!response.ok) return null;
  const data = await response.json();
  if (!Array.isArray(data) || !data.length) return null;

  const lat = Number(data[0].lat);
  const lon = Number(data[0].lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  try {
    const visitedCache = JSON.parse(localStorage.getItem("travelMateVisitedCoords")) || {};
    visitedCache[norm] = [lat, lon];
    localStorage.setItem("travelMateVisitedCoords", JSON.stringify(visitedCache));
  } catch (_) {}

  return { lat, lon, label: data[0].display_name || raw, cached: false };
}

async function showOnMap(destinationName) {
  switchTravelMatePage("map", { skipScroll: true });
  setMapStatusBanner(`Locating "${destinationName}"...`, false);

  const coordsObj = await resolvePlaceCoordinates(destinationName);
  if (!coordsObj) {
    setMapStatusBanner(`Coordinates unavailable offline for "${destinationName}"`, true);
    window.showToast?.(`Could not locate ${destinationName} right now.`);
    return;
  }

  window.currentLatitude = coordsObj.lat;
  window.currentLongitude = coordsObj.lon;

  setTimeout(() => {
    if (!map) return;
    map.invalidateSize();
    updateMapCoverageBanner();
    map.flyTo([coordsObj.lat, coordsObj.lon], 13, { duration: 0.85 });

    searchMarkersGroup?.clearLayers();
    L.marker([coordsObj.lat, coordsObj.lon], { icon: makeCustomPin("#CA603D") })
      .addTo(searchMarkersGroup || map)
      .on("click", () => openMapPlaceCard({ name: destinationName, badge: "Location", lat: coordsObj.lat, lon: coordsObj.lon }));

    openMapPlaceCard({
      name: destinationName,
      badge: coordsObj.cached ? "Cached Place" : "Found",
      subtitle: coordsObj.label,
      lat: coordsObj.lat,
      lon: coordsObj.lon
    });

    document.getElementById("travelMap")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 130);
}

// ------------------------------------------------------------
// Overpass Helper with Timeout, Retries & Cache
// ------------------------------------------------------------
const OVERPASS_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter"
];

async function fetchOverpassWithRetry(query, externalSignal = null, timeoutMs = 11000) {
  for (const server of OVERPASS_SERVERS) {
    if (externalSignal?.aborted) throw new DOMException("Aborted", "AbortError");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onExtAbort = () => controller.abort();
    externalSignal?.addEventListener("abort", onExtAbort, { once: true });

    try {
      const response = await fetch(server, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: controller.signal
      });
      if (!response.ok) continue;
      const data = await response.json();
      if (data && Array.isArray(data.elements)) return data;
    } catch (_) {
      if (externalSignal?.aborted) throw new DOMException("Aborted", "AbortError");
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExtAbort);
    }
  }
  throw new Error("All map search servers are temporarily busy.");
}

function readJsonCache(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; }
  catch (_) { return {}; }
}

function writeJsonCache(key, mapKey, value, limit = 25) {
  try {
    const obj = readJsonCache(key);
    obj[mapKey] = { items: value, savedAt: Date.now() };
    const keys = Object.keys(obj);
    if (keys.length > limit) delete obj[keys[0]];
    localStorage.setItem(key, JSON.stringify(obj));
  } catch (_) {}
}

function setSourceBadge(id, label, state = "idle") {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = label;
  el.className = `source-badge is-${state}`;
}

function renderSkeletonCards(container, count = 4) {
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skel-bar skel-img"></div>
          <div class="skel-bar skel-title"></div>
          <div class="skel-bar skel-line"></div>
        </div>
      `
    )
    .join("");
}

// ------------------------------------------------------------
// Nearby Tourist Attractions (Reliable + Cached + Retries)
// ------------------------------------------------------------
function retryNearbyAttractions() {
  if (lastAttrCoords) {
    loadNearbyAttractions(lastAttrCoords[0], lastAttrCoords[1], lastAttrPlace, true);
  } else if (Number.isFinite(Number(window.currentLatitude))) {
    loadNearbyAttractions(window.currentLatitude, window.currentLongitude, "", true);
  } else {
    window.showToast?.("Search a location or activate GPS first!");
  }
}
window.retryNearbyAttractions = retryNearbyAttractions;

async function getAttractionImage(attractionName, contextPlace = "") {
  const res = await fetchWikimediaPhotoUrl(`${attractionName} ${contextPlace}`.trim());
  return res?.url || null;
}
window.getAttractionImage = getAttractionImage;

function renderAttractionCards(elements, contextPlace, container) {
  container.innerHTML = "";
  const list = elements.slice(0, 18);

  if (list.length === 0) {
    container.innerHTML = '<p class="muted-copy">No nearby attractions found within 5 km.</p>';
    return;
  }

  list.forEach((item) => {
    const title = sanitizePlaceTitle(item.tags || {}, "Local Attraction");
    const cat = sanitizeUiLabel(
      item.tags?.tourism || item.tags?.historic || item.tags?.leisure || item.tags?.natural || item.tags?.building,
      "Point of Interest"
    ).replace(/_/g, " ");
    const lat = item.lat ?? item.center?.lat;
    const lon = item.lon ?? item.center?.lon;

    const card = document.createElement("div");
    card.className = "attraction-card";

    const fallback = makeMinimalOfflinePlaceholder(title);
    const img = document.createElement("img");
    img.className = "attraction-image";
    img.alt = title;
    img.loading = "lazy";
    img.src = fallback;
    img.onerror = () => { img.onerror = null; img.src = fallback; };

    const cachedImg = getImageUrlCache()[`${title} ${contextPlace}`.trim().toLowerCase()];
    if (cachedImg) {
      img.src = cachedImg;
    } else if (navigator.onLine) {
      getAttractionImage(title, contextPlace).then((url) => {
        if (url) img.src = url;
      });
    }

    const heading = document.createElement("h3");
    heading.textContent = title;

    const catP = document.createElement("p");
    catP.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);

    const actions = document.createElement("div");
    actions.className = "card-btn-row";

    if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
      const mapBtn = document.createElement("button");
      mapBtn.type = "button";
      mapBtn.textContent = "View";
      mapBtn.addEventListener("click", () => {
        switchTravelMatePage("map", { skipScroll: true });
        setTimeout(() => {
          map?.invalidateSize();
          map?.flyTo([Number(lat), Number(lon)], 16);
          L.marker([Number(lat), Number(lon)], { icon: makeCustomPin("#E4A62C") })
            .addTo(poiMarkersGroup || map)
            .on("click", () => openMapPlaceCard({ name: title, badge: "Attraction", subtitle: cat, lat, lon }));
          openMapPlaceCard({ name: title, badge: "Attraction", subtitle: cat, lat, lon });
          document.getElementById("travelMap")?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 90);
      });

      const dirBtn = document.createElement("button");
      dirBtn.type = "button";
      dirBtn.textContent = "Directions";
      dirBtn.addEventListener("click", () => startDirectionsTo(title));

      actions.append(mapBtn, dirBtn);
    }

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.textContent = isPlaceFavourited(title) ? "♥" : "♡";
    favBtn.setAttribute("aria-label", `Save ${title}`);
    favBtn.addEventListener("click", () => {
      toggleFavourite(title);
      favBtn.textContent = isPlaceFavourited(title) ? "♥" : "♡";
    });
    actions.appendChild(favBtn);

    card.append(img, heading, catP, actions);
    container.appendChild(card);
  });
}

async function loadNearbyAttractions(latitude, longitude, contextPlace = "", forceFresh = false) {
  const container = document.getElementById("attractionsList");
  if (!container) return;

  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

  lastAttrCoords = [lat, lon];
  lastAttrPlace = contextPlace;
  const cacheKey = `${lat.toFixed(2)}|${lon.toFixed(2)}`;
  const cached = readJsonCache("travelMateAttrCache")[cacheKey];

  if (cached && !forceFresh) {
    renderAttractionCards(cached.items, contextPlace, container);
    setSourceBadge("attrStatusBadge", "Cached", "cached");
    if (!navigator.onLine) return;
  } else if (!navigator.onLine) {
    setSourceBadge("attrStatusBadge", "Offline", "offline");
    container.innerHTML = '<p class="muted-copy">Offline — no cached attractions saved for this area yet.</p>';
    return;
  } else {
    renderSkeletonCards(container, 4);
    setSourceBadge("attrStatusBadge", "Searching…", "loading");
  }

  const query = `
    [out:json][timeout:20];
    (
      nwr(around:5000,${lat},${lon})["name"]["tourism"~"attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium|botanical_garden"];
      nwr(around:5000,${lat},${lon})["name"]["historic"~"monument|memorial|castle|archaeological_site|ruins|fort|palace"];
      nwr(around:5000,${lat},${lon})["name"]["leisure"~"park|garden|nature_reserve"];
      nwr(around:5000,${lat},${lon})["name"]["natural"~"beach|peak|waterfall"];
    );
    out center tags 30;
  `;

  try {
    const data = await fetchOverpassWithRetry(query);
    writeJsonCache("travelMateAttrCache", cacheKey, data.elements || []);
    renderAttractionCards(data.elements || [], contextPlace, container);
    setSourceBadge("attrStatusBadge", "Live", "live");
  } catch (_) {
    if (cached) {
      setSourceBadge("attrStatusBadge", "Cached", "cached");
    } else {
      setSourceBadge("attrStatusBadge", "Unavailable", "offline");
      container.innerHTML = `
        <div class="empty-shelf-card">
          <p class="muted-copy">Nearby attractions servers are temporarily busy.</p>
          <button type="button" class="btn btn-ghost" onclick="retryNearbyAttractions()">Try Again</button>
        </div>
      `;
    }
  }
}

// ------------------------------------------------------------
// Nearby Facilities (Fast: Debounced + Abort Stale + Cached + Skeletons)
// ------------------------------------------------------------
function scheduleNearbyFacilities() {
  clearTimeout(facilitiesDebounceTimer);
  facilitiesDebounceTimer = setTimeout(() => {
    if (Number.isFinite(Number(window.currentLatitude)) && Number.isFinite(Number(window.currentLongitude))) {
      loadNearbyFacilities(window.currentLatitude, window.currentLongitude);
    }
  }, 260);
}
window.scheduleNearbyFacilities = scheduleNearbyFacilities;

const FACILITY_LABELS = {
  food: "Restaurant / Café",
  hotel: "Hotel / Stay",
  hospital: "Hospital / Clinic",
  pharmacy: "Pharmacy",
  atm: "ATM",
  transport: "Transit Station"
};

function renderFacilityCards(elements, type, container, originLat, originLon) {
  container.innerHTML = "";
  const list = elements.slice(0, 20);
  if (list.length === 0) {
    container.innerHTML = `<p class="muted-copy">No nearby ${escapeHtml(FACILITY_LABELS[type] || "places")} found within 5 km.</p>`;
    return;
  }

  const labelFallback = FACILITY_LABELS[type] || "Local Place";
  list.forEach((item) => {
    const lat = item.lat ?? item.center?.lat;
    const lon = item.lon ?? item.center?.lon;
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return;

    const name = sanitizePlaceTitle(item.tags || {}, labelFallback);
    const street = sanitizeUiLabel(item.tags?.["addr:street"] || item.tags?.["addr:suburb"], "");
    const distKm = (calculateGPSDistance(originLat, originLon, Number(lat), Number(lon)) / 1000).toFixed(1);

    const card = document.createElement("div");
    card.className = "facility-card";

    const heading = document.createElement("h3");
    heading.textContent = name;

    const meta = document.createElement("p");
    meta.textContent = [street || labelFallback, `${distKm} km away`].join(" · ");

    const actions = document.createElement("div");
    actions.className = "card-btn-row";

    const mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.textContent = "View on Map";
    mapBtn.addEventListener("click", () => {
      switchTravelMatePage("map", { skipScroll: true });
      setTimeout(() => {
        map?.invalidateSize();
        map?.flyTo([Number(lat), Number(lon)], 16);
        L.marker([Number(lat), Number(lon)], { icon: makeCustomPin("#179E5E") })
          .addTo(poiMarkersGroup || map)
          .on("click", () => openMapPlaceCard({ name, badge: labelFallback, subtitle: street, lat, lon }));
        openMapPlaceCard({ name, badge: labelFallback, subtitle: street, lat, lon });
        document.getElementById("travelMap")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 90);
    });

    const dirBtn = document.createElement("button");
    dirBtn.type = "button";
    dirBtn.textContent = "Directions";
    dirBtn.addEventListener("click", () => startDirectionsTo(name));

    actions.append(mapBtn, dirBtn);
    card.append(heading, meta, actions);
    container.appendChild(card);
  });
}

async function loadNearbyFacilities(latitude, longitude) {
  const list = document.getElementById("facilitiesList");
  const type = document.getElementById("facilityType")?.value || "food";
  if (!list) return;

  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    list.innerHTML = '<p class="muted-copy">Search a location or start GPS first to find nearby places.</p>';
    return;
  }

  const cacheKey = `${type}|${lat.toFixed(2)}|${lon.toFixed(2)}`;
  const cached = readJsonCache("travelMateFacCache")[cacheKey];

  if (cached) {
    renderFacilityCards(cached.items, type, list, lat, lon);
    setSourceBadge("facStatusBadge", "Cached", "cached");
    if (!navigator.onLine) return;
  } else if (!navigator.onLine) {
    setSourceBadge("facStatusBadge", "Offline", "offline");
    list.innerHTML = '<p class="muted-copy">Offline — no cached results saved for this facility type here.</p>';
    return;
  } else {
    renderSkeletonCards(list, 4);
    setSourceBadge("facStatusBadge", "Loading…", "loading");
  }

  if (facilitiesAbortController) facilitiesAbortController.abort();
  facilitiesAbortController = new AbortController();
  const signal = facilitiesAbortController.signal;

  const filters = {
    food: '["amenity"~"restaurant|cafe|fast_food"]',
    hotel: '["tourism"~"hotel|hostel|guest_house"]',
    hospital: '["amenity"~"hospital|clinic"]',
    pharmacy: '["amenity"="pharmacy"]',
    atm: '["amenity"="atm"]'
  };

  const clause =
    type === "transport"
      ? `
          node(around:4500,${lat},${lon})["railway"="station"];
          node(around:4500,${lat},${lon})["amenity"="bus_station"];
        `
      : `
          node(around:4500,${lat},${lon})${filters[type]};
          way(around:4500,${lat},${lon})${filters[type]};
        `;

  const query = `[out:json][timeout:18];(${clause});out center tags 25;`;

  try {
    const data = await fetchOverpassWithRetry(query, signal, 9000);
    if (signal.aborted) return;
    writeJsonCache("travelMateFacCache", cacheKey, data.elements || [], 40);
    renderFacilityCards(data.elements || [], type, list, lat, lon);
    setSourceBadge("facStatusBadge", "Live", "live");
  } catch (err) {
    if (err.name === "AbortError") return;
    if (cached) {
      setSourceBadge("facStatusBadge", "Cached", "cached");
    } else {
      setSourceBadge("facStatusBadge", "Unavailable", "offline");
      list.innerHTML = '<p class="muted-copy">Facility search timed out. Please try again in a moment.</p>';
    }
  }
}
window.loadNearbyFacilities = loadNearbyFacilities;

// ------------------------------------------------------------
// Worldwide Location Search
// ------------------------------------------------------------
async function searchLocation() {
  const searchText = document.getElementById("locationSearch")?.value.trim();
  if (!searchText) {
    window.showToast?.("Please enter a location!");
    return;
  }

  setMapStatusBanner(`Searching for "${searchText}"...`, false);
  const found = await resolvePlaceCoordinates(searchText);
  if (!found) {
    setMapStatusBanner(`Could not find "${searchText}"`, true);
    window.showToast?.("Location not found or offline.");
    return;
  }

  window.currentLatitude = found.lat;
  window.currentLongitude = found.lon;

  const cleanName = searchText.charAt(0).toUpperCase() + searchText.slice(1);
  if (!destinations.some((d) => (d.name || "").toLowerCase() === cleanName.toLowerCase())) {
    const newDest = {
      name: cleanName,
      country: sanitizeUiLabel(found.label, cleanName),
      description: "Saved from worldwide map search.",
      entryFee: "Varies",
      bestTime: "Year-round",
      coordinates: [found.lat, found.lon]
    };
    destinations.push(newDest);
    try { await saveDestinations([newDest]); } catch (_) {}
    displayDestinations(destinations);
    updateBentoWidgets();
  }

  switchTravelMatePage("map", { skipScroll: true });
  setTimeout(() => {
    map?.invalidateSize();
    searchMarkersGroup?.clearLayers();
    map?.flyTo([found.lat, found.lon], 12, { duration: 0.85 });
    updateMapCoverageBanner();

    L.marker([found.lat, found.lon], { icon: makeCustomPin("#CA603D") })
      .addTo(searchMarkersGroup || map)
      .on("click", () => openMapPlaceCard({ name: cleanName, badge: "Search Result", subtitle: found.label, lat: found.lat, lon: found.lon }));

    openMapPlaceCard({ name: cleanName, badge: found.cached ? "Cached" : "Found", subtitle: found.label, lat: found.lat, lon: found.lon });
  }, 90);

  loadNearbyAttractions(found.lat, found.lon, cleanName);
  loadNearbyFacilities(found.lat, found.lon);
}

document.getElementById("locationSearchBtn")?.addEventListener("click", searchLocation);
document.getElementById("locationSearch")?.addEventListener("keypress", (event) => {
  if (event.key === "Enter") searchLocation();
});

initializeTravelMap();

// ------------------------------------------------------------
// MODULE 1: Distance Calculator (Offline Haversine Fallback + Online OSRM)
// ------------------------------------------------------------
async function calculateDistance() {
  const start = document.getElementById("startLocation").value.trim();
  const end = document.getElementById("endLocation").value.trim();
  const result = document.getElementById("distanceResult");

  if (!start || !end) {
    result.innerHTML = "<p>Please enter both starting location and destination.</p>";
    return;
  }

  result.innerHTML = "<p>Calculating distance...</p>";

  const origin = await resolvePlaceCoordinates(start);
  const destination = await resolvePlaceCoordinates(end);

  if (!origin || !destination) {
    result.innerHTML = "<p>Could not find coordinates for one or both locations. Connect once to look them up.</p>";
    return;
  }

  if (navigator.onLine) {
    try {
      const routeResponse = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson`
      );
      if (routeResponse.ok) {
        const routeData = await routeResponse.json();
        if (routeData.routes?.length) {
          const route = routeData.routes[0];
          const distance = (route.distance / 1000).toFixed(2);
          const totalMinutes = Math.round(route.duration / 60);
          const hours = Math.floor(totalMinutes / 60);
          const minutes = totalMinutes % 60;

          if (map && route.geometry?.coordinates) {
            const coords = route.geometry.coordinates.map((pt) => [pt[1], pt[0]]);
            if (gpsRouteLine) map.removeLayer(gpsRouteLine);
            searchMarkersGroup?.clearLayers();

            gpsRouteLine = L.polyline(coords, { color: "#257BD1", weight: 5, opacity: 0.92 }).addTo(map);
            L.marker([origin.lat, origin.lon], { icon: makeCustomPin("#179E5E") }).addTo(searchMarkersGroup || map);
            L.marker([destination.lat, destination.lon], { icon: makeCustomPin("#CA603D") }).addTo(searchMarkersGroup || map);
            map.invalidateSize();
            map.fitBounds(gpsRouteLine.getBounds(), { padding: [36, 36] });
          }

          result.innerHTML = `
            <span class="source-badge is-live">Live Road Route</span>
            <h3 style="margin-top:0.35rem;">${distance} km</h3>
            <p>${escapeHtml(start)} → ${escapeHtml(end)}</p>
            <p>Est. driving time: <strong>${hours > 0 ? hours + "h " : ""}${minutes}m</strong></p>
          `;
          return;
        }
      }
    } catch (_) {}
  }

  // Offline Haversine fallback
  const straightKm = calculateGPSDistance(origin.lat, origin.lon, destination.lat, destination.lon) / 1000;
  const estDriveMin = Math.max(1, Math.round((straightKm * 1.25 / 45) * 60));
  const hrs = Math.floor(estDriveMin / 60);
  const mins = estDriveMin % 60;

  if (map) {
    if (gpsRouteLine) map.removeLayer(gpsRouteLine);
    searchMarkersGroup?.clearLayers();
    gpsRouteLine = L.polyline([[origin.lat, origin.lon], [destination.lat, destination.lon]], {
      color: "#CA603D",
      weight: 4,
      dashArray: "8 8"
    }).addTo(map);
    L.marker([origin.lat, origin.lon], { icon: makeCustomPin("#179E5E") }).addTo(searchMarkersGroup || map);
    L.marker([destination.lat, destination.lon], { icon: makeCustomPin("#CA603D") }).addTo(searchMarkersGroup || map);
    map.invalidateSize();
    map.fitBounds(gpsRouteLine.getBounds(), { padding: [36, 36] });
  }

  result.innerHTML = `
    <span class="source-badge is-cached">Offline Straight-Line Estimate</span>
    <h3 style="margin-top:0.35rem;">${straightKm.toFixed(1)} km (direct)</h3>
    <p>${escapeHtml(start)} → ${escapeHtml(end)}</p>
    <p>Rough drive estimate: <strong>${hrs > 0 ? hrs + "h " : ""}${mins}m</strong></p>
  `;
}

// ------------------------------------------------------------
// MODULE 2: Visual Live GPS & Turn-by-Turn Navigation Cards
// ------------------------------------------------------------
let gpsWatchId = null;
let currentLocationMarker = null;
let gpsRouteLine = null;
let navigationDestination = null;
let navigationLastPosition = null;
let navigationTravelledMeters = 0;
let navigationArrived = false;

function updateGpsChips({ state = "Not started", accuracy = "—", speed = "—" }) {
  const statusEl = document.getElementById("gpsStatus");
  const pill = document.getElementById("gpsLivePill");
  if (pill) {
    pill.textContent = state === "Active" ? "GPS Active" : state;
    pill.classList.toggle("is-gps-on", state === "Active");
  }
  if (statusEl) {
    statusEl.innerHTML = `
      <div class="gps-stat-chip"><span>Status</span><strong>${escapeHtml(state)}</strong></div>
      <div class="gps-stat-chip"><span>Accuracy</span><strong>${escapeHtml(accuracy)}</strong></div>
      <div class="gps-stat-chip"><span>Speed</span><strong>${escapeHtml(speed)}</strong></div>
    `;
  }
}

function getCurrentLocation() {
  if (!navigator.geolocation) {
    updateGpsChips({ state: "Unsupported" });
    return;
  }

  updateGpsChips({ state: "Locating…" });
  if (gpsWatchId !== null) navigator.geolocation.clearWatch(gpsWatchId);

  gpsWatchId = navigator.geolocation.watchPosition(
    (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      window.currentLatitude = lat;
      window.currentLongitude = lon;

      try {
        localStorage.setItem("travelMateLastGPS", JSON.stringify({ lat, lon, savedAt: Date.now() }));
      } catch (_) {}

      if (map) {
        if (currentLocationMarker) {
          currentLocationMarker.setLatLng([lat, lon]);
        } else {
          currentLocationMarker = L.marker([lat, lon], { icon: makeCustomPin("#257BD1", true) })
            .addTo(map)
            .on("click", () => openMapPlaceCard({ name: "Your Location", badge: "Live GPS", subtitle: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon }));
        }
        map.invalidateSize();
        map.setView([lat, lon], 15);
        updateMapCoverageBanner();
      }

      const acc = position.coords.accuracy ? `±${Math.round(position.coords.accuracy)} m` : "Good";
      const spd = position.coords.speed !== null ? `${(position.coords.speed * 3.6).toFixed(1)} km/h` : "0 km/h";
      updateGpsChips({ state: "Active", accuracy: acc, speed: spd });
      updateNavigationProgress(lat, lon);
    },
    (error) => {
      updateGpsChips({ state: "Issue" });
      window.showToast?.("Location issue: " + error.message);
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
  );
}

function stopGPSTracking() {
  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
  }
  updateGpsChips({ state: "Stopped" });
}

function maneuverArrow(type, modifier = "") {
  if (type === "arrive") return "⚑";
  if (type === "depart") return "▶";
  if (type === "roundabout" || type === "rotary") return "↻";
  if (type === "uturn") return "↶";
  if (modifier.includes("left")) return "↰";
  if (modifier.includes("right")) return "↱";
  return "↑";
}

async function getDirectionsFromGPS() {
  const result = document.getElementById("gpsNavResult") || document.getElementById("distanceResult");
  const destinationName = (
    document.getElementById("gpsNavDestination")?.value ||
    document.getElementById("endLocation")?.value ||
    ""
  ).trim();

  if (!destinationName) {
    result.innerHTML = "<p>Please enter your destination.</p>";
    return;
  }

  restoreLastKnownGPS();
  if (!Number.isFinite(Number(window.currentLatitude))) {
    result.innerHTML = "<p>Tap <strong>Start Live GPS</strong> first so we know your starting point.</p>";
    return;
  }

  result.innerHTML = "<p>Finding live navigation route...</p>";

  const dest = await resolvePlaceCoordinates(destinationName);
  if (!dest) {
    result.innerHTML = "<p>Could not find that destination right now.</p>";
    return;
  }

  const startLat = Number(window.currentLatitude);
  const startLon = Number(window.currentLongitude);

  if (!navigator.onLine) {
    const directKm = (calculateGPSDistance(startLat, startLon, dest.lat, dest.lon) / 1000).toFixed(1);
    result.innerHTML = `
      <span class="source-badge is-cached">Offline Direct Bearing</span>
      <h4 style="margin:0.35rem 0;">${directKm} km straight-line to ${escapeHtml(destinationName)}</h4>
      <p class="muted-copy">Turn-by-turn road instructions require internet connectivity.</p>
    `;
    return;
  }

  try {
    const routeResponse = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${dest.lon},${dest.lat}?overview=full&geometries=geojson&steps=true`
    );
    if (!routeResponse.ok) throw new Error("No route found between those stops.");

    const routeData = await routeResponse.json();
    if (!routeData.routes?.length) throw new Error("No route found between those stops.");

    const route = routeData.routes[0];
    navigationDestination = { lat: dest.lat, lon: dest.lon };
    navigationLastPosition = { lat: startLat, lon: startLon };
    navigationTravelledMeters = 0;
    navigationArrived = false;

    const coordinates = route.geometry.coordinates.map((pt) => [pt[1], pt[0]]);
    if (map) {
      if (gpsRouteLine) map.removeLayer(gpsRouteLine);
      gpsRouteLine = L.polyline(coordinates, { color: "#257BD1", weight: 6, opacity: 0.92 }).addTo(map);
      L.marker([dest.lat, dest.lon], { icon: makeCustomPin("#CA603D") }).addTo(searchMarkersGroup || map);
      map.invalidateSize();
      map.fitBounds(gpsRouteLine.getBounds(), { padding: [36, 36] });
    }

    const distance = (route.distance / 1000).toFixed(1);
    const minutes = Math.round(route.duration / 60);

    const stepCards = [];
    route.legs.forEach((leg) => {
      leg.steps.forEach((step) => {
        const m = step.maneuver;
        const icon = maneuverArrow(m.type, m.modifier || "");
        let label = "Continue";
        if (m.type === "depart") label = "Start journey";
        else if (m.type === "arrive") label = "Arrive at destination";
        else if (m.type === "turn") label = `Turn ${m.modifier || "ahead"}`;
        else if (m.type === "roundabout" || m.type === "rotary") label = "Take roundabout";
        else if (m.type === "uturn") label = "Make a U-turn";
        else if (m.type === "merge") label = `Merge ${m.modifier || ""}`.trim();
        else if (m.type === "fork") label = `Keep ${m.modifier || ""}`.trim();
        const road = step.name ? ` onto ${step.name}` : "";
        const distTxt = step.distance >= 1000 ? `${(step.distance / 1000).toFixed(1)} km` : `${Math.round(step.distance)} m`;
        stepCards.push(`
          <div class="nav-step-card">
            <span class="nav-step-icon" aria-hidden="true">${icon}</span>
            <div class="nav-step-text">
              <strong>${escapeHtml(label + road)}</strong>
              <small>${distTxt}</small>
            </div>
          </div>
        `);
      });
    });

    result.innerHTML = `
      <div class="nav-summary-bar">
        <div>
          <strong>${distance} km · ${minutes} min</strong>
          <small>Live route to ${escapeHtml(destinationName)}</small>
        </div>
        <span class="source-badge is-live">Active</span>
      </div>
      <div id="navigationProgress" class="nav-progress-strip">
        <span>Travelled: 0.00 km</span>
        <span>Remaining: ${distance} km</span>
      </div>
      <div class="nav-steps-list">${stepCards.join("")}</div>
    `;
  } catch (error) {
    result.innerHTML = `<p>${escapeHtml(error.message || "Unable to fetch directions.")}</p>`;
  }
}

function calculateGPSDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateNavigationProgress(lat, lon) {
  if (!navigationDestination || navigationArrived) return;
  if (navigationLastPosition) {
    navigationTravelledMeters += calculateGPSDistance(navigationLastPosition.lat, navigationLastPosition.lon, lat, lon);
  }
  navigationLastPosition = { lat, lon };
  const remaining = calculateGPSDistance(lat, lon, navigationDestination.lat, navigationDestination.lon);
  const box = document.getElementById("navigationProgress");
  if (box) {
    box.innerHTML = `
      <span>Travelled: ${(navigationTravelledMeters / 1000).toFixed(2)} km</span>
      <span>Remaining: ${(remaining / 1000).toFixed(2)} km</span>
    `;
  }
  if (remaining <= 50) {
    navigationArrived = true;
    window.showToast?.("You have reached your destination!");
  }
}

// ------------------------------------------------------------
// Weather (Tools tab)
// ------------------------------------------------------------
async function getWeather() {
  const location = document.getElementById("weatherLocation").value.trim();
  const result = document.getElementById("weatherResult");
  if (!location) {
    result.innerHTML = "<p>Please enter a destination.</p>";
    return;
  }

  result.innerHTML = "<p>Loading weather...</p>";

  try {
    const geoResponse = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`
    );
    if (!geoResponse.ok) throw new Error("Weather lookup failed.");
    const geoData = await geoResponse.json();
    if (!geoData.results?.length) {
      result.innerHTML = "<p>We couldn't find that place.</p>";
      return;
    }

    const place = geoData.results[0];
    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto`
    );
    if (!weatherResponse.ok) throw new Error("Weather data unavailable.");

    const w = (await weatherResponse.json()).current;
    result.innerHTML = `
      <h3>${escapeHtml(place.name)}, ${escapeHtml(place.country || "")}</h3>
      <h2>${escapeHtml(w.temperature_2m)}°C</h2>
      <p>Feels Like: ${escapeHtml(w.apparent_temperature)}°C · Humidity: ${escapeHtml(w.relative_humidity_2m)}%</p>
      <p>Wind: ${escapeHtml(w.wind_speed_10m)} km/h · Precipitation: ${escapeHtml(w.precipitation)} mm</p>
    `;

    window.__tmLastWeather = { temp: w.temperature_2m, place: `${place.name} · Feels ${w.apparent_temperature}°C` };
    localStorage.setItem("travelMateLastWeather", JSON.stringify(window.__tmLastWeather));
    updateBentoWidgets();
  } catch (_) {
    try {
      const cached = JSON.parse(localStorage.getItem("travelMateLastWeather"));
      if (cached) {
        result.innerHTML = `<span class="source-badge is-cached">Last Cached Weather</span><h2>${escapeHtml(cached.temp)}°C</h2><p>${escapeHtml(cached.place)}</p>`;
        return;
      }
    } catch (_) {}
    result.innerHTML = "<p>Unable to fetch weather. Check your internet connection.</p>";
  }
}

// ------------------------------------------------------------
// Dedicated Translator + Offline Phrasebook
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
  return String(text || "").toLowerCase().trim().replace(/[.!?,;:]+$/g, "").replace(/\s+/g, " ");
}

function lookupOfflineTranslation(text, fromLang, toLang) {
  const norm = normalizePhraseKey(text);
  if (!norm) return null;
  try {
    const cache = JSON.parse(localStorage.getItem("travelMateTranslations")) || {};
    const hit = cache[`${fromLang}|${toLang}|${norm}`];
    if (hit) return { text: hit, source: "Cached offline" };
  } catch (_) {}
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

function isBadTranslationOutput(src, out) {
  const s = String(src || "").trim();
  const o = String(out || "").trim();
  if (!o) return true;
  const lower = o.toLowerCase();
  return (
    lower.includes("mymemory warning") ||
    lower.includes("query length limit") ||
    lower.includes("invalid language pair") ||
    lower.includes("quota finished") ||
    (s.split(/\s+/).length >= 2 && /^[a-z]{1,2}$/i.test(o))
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
  const f = document.getElementById("sourceLanguage");
  const t = document.getElementById("targetLanguage");
  if (!f || !t) return;
  [f.value, t.value] = [t.value, f.value];
}
window.swapTranslationLanguages = swapTranslationLanguages;

function copyTranslationText() {
  const text = window.__tmLastTranslation;
  if (!text) return window.showToast?.("Nothing to copy yet.");
  navigator.clipboard?.writeText(text).then(() => window.showToast?.("Translation copied!"));
}
window.copyTranslationText = copyTranslationText;

function speakTranslationText() {
  const text = window.__tmLastTranslation;
  if (!text || !("speechSynthesis" in window)) return window.showToast?.("Translate something first.");
  const u = new SpeechSynthesisUtterance(text);
  u.lang = document.getElementById("targetLanguage")?.value || "en";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
window.speakTranslationText = speakTranslationText;

function clearTranslation() {
  const input = document.getElementById("translateInput");
  if (input) input.value = "";
  window.__tmLastTranslation = "";
  const res = document.getElementById("translationResult");
  if (res) res.innerHTML = '<p class="muted-copy">Your translation will appear here.</p>';
}
window.clearTranslation = clearTranslation;

async function translateText() {
  const text = (document.getElementById("translateInput")?.value || "").trim();
  const fromLang = document.getElementById("sourceLanguage")?.value || "en";
  const toLang = document.getElementById("targetLanguage")?.value || "ta";
  const result = document.getElementById("translationResult");
  if (!text) { result.innerHTML = "<p>Please enter text to translate.</p>"; return; }
  if (fromLang === toLang) { renderTranslationResult(text, "Same language selected", false); return; }

  const offlineHit = lookupOfflineTranslation(text, fromLang, toLang);
  if (!navigator.onLine) {
    if (offlineHit) renderTranslationResult(offlineHit.text, offlineHit.source, true);
    else result.innerHTML = "<p>You're offline and this phrase isn't cached yet. Try the Offline Phrasebook below.</p>";
    return;
  }

  result.innerHTML = "<p>Translating...</p>";
  try {
    const resp = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${fromLang}|${toLang}`);
    if (resp.status === 429) throw new Error("quota");
    if (!resp.ok) throw new Error("network");
    const data = await resp.json();
    let candidate = data?.responseData?.translatedText;

    if ((isBadTranslationOutput(text, candidate) || normalizePhraseKey(candidate) === normalizePhraseKey(text)) && Array.isArray(data?.matches)) {
      const better = data.matches.find((m) => m?.translation && !isBadTranslationOutput(text, m.translation) && normalizePhraseKey(m.translation) !== normalizePhraseKey(text));
      if (better) candidate = better.translation;
    }

    if (Number(data?.responseStatus) !== 200 || isBadTranslationOutput(text, candidate)) {
      if (offlineHit) return renderTranslationResult(offlineHit.text, `${offlineHit.source} (fallback)`, true);
      throw new Error("incomplete");
    }

    try {
      const cache = JSON.parse(localStorage.getItem("travelMateTranslations")) || {};
      cache[`${fromLang}|${toLang}|${normalizePhraseKey(text)}`] = candidate;
      localStorage.setItem("travelMateTranslations", JSON.stringify(cache));
    } catch (_) {}
    renderTranslationResult(candidate, "Live translation · Saved offline", false);
  } catch (err) {
    if (offlineHit) return renderTranslationResult(offlineHit.text, offlineHit.source, true);
    result.innerHTML = err.message === "quota"
      ? "<p>Translation limit reached for now. Please retry shortly.</p>"
      : "<p>Couldn't translate right now. Use the Offline Phrasebook below.</p>";
  }
}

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
      (p) => `
        <div class="phrase-card">
          <p><strong>English:</strong> ${escapeHtml(p.english)}</p>
          <p><strong>Tamil:</strong> ${escapeHtml(p.tamil)}</p>
          <p><strong>Hindi:</strong> ${escapeHtml(p.hindi)}</p>
        </div>
      `
    )
    .join("");
}

// ------------------------------------------------------------
// Trip Planner (Tab 3) & Travel History (Expenses Tab)
// ------------------------------------------------------------
function addTripDestination() {
  const input = document.getElementById("tripDestination");
  const dayInput = document.getElementById("tripDay");
  const placeName = input.value.trim();
  const day = Number(dayInput.value);

  if (!placeName) return window.showToast?.("Please enter a destination!");
  if (!Number.isInteger(day) || day < 1) return window.showToast?.("Please enter a valid day number!");

  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
  if (savedDates && day > savedDates.totalDays) {
    return window.showToast?.(`Your trip has only ${savedDates.totalDays} days.`);
  }

  let tripPlaces = (JSON.parse(localStorage.getItem("travelMateTrip")) || []).map((p) => (typeof p === "string" ? { name: p, day: 1 } : p));
  if (tripPlaces.some((p) => p.name.toLowerCase() === placeName.toLowerCase())) {
    return window.showToast?.("This stop is already in your trip!");
  }

  tripPlaces.push({ name: placeName, day });
  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));
  input.value = "";
  displayTripPlan();
  updateBentoWidgets();
  window.showToast?.(`${placeName} added to Day ${day}!`);
}

function displayTripPlan() {
  const tripList = document.getElementById("tripList");
  if (!tripList) return;
  let tripPlaces = (JSON.parse(localStorage.getItem("travelMateTrip")) || []).map((p) => (typeof p === "string" ? { name: p, day: 1 } : p));
  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));

  if (tripPlaces.length === 0) {
    tripList.innerHTML = '<p class="muted-copy">No destinations added to your trip yet.</p>';
    return;
  }

  tripList.innerHTML = "";
  const days = [...new Set(tripPlaces.map((p) => p.day))].sort((a, b) => a - b);
  days.forEach((day) => {
    const heading = document.createElement("h3");
    heading.textContent = "Day " + day;
    tripList.appendChild(heading);

    tripPlaces.forEach((place) => {
      if (place.day !== day) return;
      const card = document.createElement("div");
      card.className = "destination-card";
      const name = document.createElement("p");
      name.textContent = place.name;
      const row = document.createElement("div");
      row.className = "card-btn-row";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = "Edit Day";
      editBtn.onclick = () => editTripDay(place.name);
      const remBtn = document.createElement("button");
      remBtn.type = "button";
      remBtn.textContent = "Remove";
      remBtn.onclick = () => removeTripDestination(place.name);
      row.append(editBtn, remBtn);
      card.append(name, row);
      tripList.appendChild(card);
    });
  });
}

function removeTripDestination(placeName) {
  const next = (JSON.parse(localStorage.getItem("travelMateTrip")) || []).filter(
    (p) => (typeof p === "string" ? p : p.name) !== placeName
  );
  localStorage.setItem("travelMateTrip", JSON.stringify(next));
  displayTripPlan();
  updateBentoWidgets();
}

function editTripDay(placeName) {
  let tripPlaces = JSON.parse(localStorage.getItem("travelMateTrip")) || [];
  const found = tripPlaces.find((p) => (typeof p === "string" ? p : p.name) === placeName);
  if (!found) return;
  const val = prompt("Enter the new day number:", typeof found === "string" ? 1 : found.day);
  if (val === null) return;
  const day = Number(val);
  if (!Number.isInteger(day) || day < 1) return window.showToast?.("Enter a valid day number!");
  tripPlaces = tripPlaces.map((p) =>
    (typeof p === "string" ? p : p.name) === placeName ? { name: placeName, day } : typeof p === "string" ? { name: p, day: 1 } : p
  );
  localStorage.setItem("travelMateTrip", JSON.stringify(tripPlaces));
  displayTripPlan();
  updateBentoWidgets();
}

function calculateTripDuration() {
  const s = document.getElementById("tripStartDate")?.value;
  const e = document.getElementById("tripEndDate")?.value;
  const out = document.getElementById("tripDuration");
  if (!s || !e) return window.showToast?.("Please select both start and end dates!");
  const startDate = new Date(s + "T00:00:00");
  const endDate = new Date(e + "T00:00:00");
  if (endDate < startDate) {
    if (out) out.textContent = "Invalid trip dates.";
    return window.showToast?.("End date cannot be earlier than start date!");
  }
  const totalDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
  if (out) out.textContent = `Your trip duration is ${totalDays} days.`;
  localStorage.setItem("travelMateTripDates", JSON.stringify({ startDate: s, endDate: e, totalDays }));
  updateBentoWidgets();
}

function loadTripDates() {
  const saved = JSON.parse(localStorage.getItem("travelMateTripDates"));
  if (!saved) return;
  document.getElementById("tripStartDate").value = saved.startDate;
  document.getElementById("tripEndDate").value = saved.endDate;
  calculateTripDuration();
}

function completeCurrentTrip() {
  let tripPlaces = (JSON.parse(localStorage.getItem("travelMateTrip")) || []).map((p) => (typeof p === "string" ? { name: p, day: 1 } : p));
  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
  if (!tripPlaces.length) return window.showToast?.("Add stops before completing your trip!");
  if (!savedDates) return window.showToast?.("Select trip dates first!");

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
  window.showToast?.("Trip saved to Expenses → Travel History!");
}

function displayTravelHistory() {
  const list = document.getElementById("travelHistoryList");
  if (!list) return;
  const history = JSON.parse(localStorage.getItem("travelMateHistory")) || [];
  if (!history.length) {
    list.innerHTML = '<p class="muted-copy">No completed trips yet.</p>';
    return;
  }
  list.innerHTML = "";
  history.forEach((trip) => {
    const card = document.createElement("div");
    card.className = "history-card";
    card.innerHTML = `
      <h3>Completed Trip</h3>
      <p>${escapeHtml(trip.startDate)} → ${escapeHtml(trip.endDate)} (${trip.totalDays} days)</p>
      <ul>${(trip.destinations || []).map((p) => `<li>${escapeHtml(p.name)} — Day ${p.day}</li>`).join("")}</ul>
      <p>Saved on: ${escapeHtml(trip.completedOn)}</p>
    `;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Remove History";
    btn.onclick = () => removeTravelHistory(trip.id);
    card.appendChild(btn);
    list.appendChild(card);
  });
}

function removeTravelHistory(tripId) {
  const next = (JSON.parse(localStorage.getItem("travelMateHistory")) || []).filter((t) => t.id !== tripId);
  localStorage.setItem("travelMateHistory", JSON.stringify(next));
  displayTravelHistory();
}

// ------------------------------------------------------------
// Trip Budget Calculator (Tab 6)
// ------------------------------------------------------------
function calculateTripBudget() {
  const hotelCost = Number(document.getElementById("hotelCost").value);
  const hotelNights = Number(document.getElementById("hotelNights").value);
  const foodCost = Number(document.getElementById("foodCost").value);
  const transportCost = Number(document.getElementById("transportCost").value);
  const otherCost = Number(document.getElementById("otherCost").value);
  if ([hotelCost, hotelNights, foodCost, transportCost, otherCost].some((v) => !Number.isFinite(v) || v < 0)) {
    return window.showToast?.("Enter valid non-negative numbers!");
  }

  const savedDates = JSON.parse(localStorage.getItem("travelMateTripDates"));
  const tripDays = savedDates ? savedDates.totalDays : 1;
  const accommodation = hotelCost * hotelNights;
  const food = foodCost * tripDays;
  const total = accommodation + food + transportCost + otherCost;

  localStorage.setItem("travelMateBudget", JSON.stringify({ accommodation, food, transportation: transportCost, other: otherCost, total }));
  document.getElementById("budgetResult").innerHTML = `
    <h3>Estimated Trip Budget</h3>
    <p>Accommodation: ₹${accommodation.toFixed(2)} · Food: ₹${food.toFixed(2)}</p>
    <p>Transport: ₹${transportCost.toFixed(2)} · Other: ₹${otherCost.toFixed(2)}</p>
    <hr class="divider" />
    <h2>Total: ₹${total.toFixed(2)}</h2>
  `;
  updateBentoWidgets();
}

function loadTripBudget() {
  const b = JSON.parse(localStorage.getItem("travelMateBudget"));
  if (!b) return;
  document.getElementById("budgetResult").innerHTML = `
    <h3>Estimated Trip Budget</h3>
    <p>Accommodation: ₹${Number(b.accommodation || 0).toFixed(2)} · Food: ₹${Number(b.food || 0).toFixed(2)}</p>
    <p>Transport: ₹${Number(b.transportation || 0).toFixed(2)} · Other: ₹${Number(b.other || 0).toFixed(2)}</p>
    <hr class="divider" />
    <h2>Total: ₹${Number(b.total || 0).toFixed(2)}</h2>
  `;
}

// ------------------------------------------------------------
// Horizontal Packing Checklist Lanes (zero schema break!)
// ------------------------------------------------------------
function classifyPackingLane(itemName) {
  const t = String(itemName || "").toLowerCase();
  if (/id|passport|ticket|visa|card|cash|insurance|booking|document|confirm/.test(t)) return "Documents & Money";
  if (/cloth|shirt|pant|jacket|sweater|shoe|sandal|flip|sock|hat|sunglass|towel|raincoat|wear|dress|pair/.test(t)) return "Clothing & Wear";
  if (/charger|power bank|phone|cable|adapter|camera|earphone|headphone|laptop|battery/.test(t)) return "Tech & Chargers";
  if (/med|first-aid|sunscreen|lip balm|toiletries|brush|paste|soap|sanitizer|lotion|moisturizer/.test(t)) return "Health & Care";
  return "Essentials & Gear";
}

function addPackingItem() {
  const input = document.getElementById("packingItem");
  const itemName = input.value.trim();
  if (!itemName) return window.showToast?.("Enter a packing item!");

  const items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  if (items.some((i) => i.name.toLowerCase() === itemName.toLowerCase())) {
    return window.showToast?.("This item is already in your checklist!");
  }
  items.push({ name: itemName, packed: false });
  localStorage.setItem("travelMatePacking", JSON.stringify(items));
  input.value = "";
  displayPackingList();
  updateBentoWidgets();
}

function displayPackingList() {
  const container = document.getElementById("packingList");
  if (!container) return;

  const items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  container.innerHTML = "";

  if (items.length === 0) {
    container.innerHTML = '<div class="empty-shelf-card"><p class="muted-copy">Your packing checklist is empty. Try <strong>Smart Suggest</strong> or add an item above!</p></div>';
    updatePackingProgress(items);
    return;
  }

  const laneOrder = ["Documents & Money", "Clothing & Wear", "Tech & Chargers", "Health & Care", "Essentials & Gear"];
  const grouped = {};
  laneOrder.forEach((l) => (grouped[l] = []));
  items.forEach((item, index) => {
    const lane = classifyPackingLane(item.name);
    grouped[lane].push({ item, index });
  });

  laneOrder.forEach((laneName) => {
    const laneItems = grouped[laneName];
    if (laneItems.length === 0) return;

    const doneCount = laneItems.filter((x) => x.item.packed).length;
    const lane = document.createElement("div");
    lane.className = "packing-lane";

    const head = document.createElement("div");
    head.className = "packing-lane-head";
    head.innerHTML = `<strong>${escapeHtml(laneName)}</strong><span>${doneCount}/${laneItems.length}</span>`;
    lane.appendChild(head);

    laneItems.forEach(({ item, index }) => {
      const row = document.createElement("div");
      row.className = "packing-lane-item" + (item.packed ? " is-done" : "");

      const label = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = Boolean(item.packed);
      cb.addEventListener("change", () => togglePackingItem(index));

      const span = document.createElement("span");
      span.textContent = item.name;
      label.append(cb, span);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "lane-del-btn";
      del.setAttribute("aria-label", `Remove ${item.name}`);
      del.textContent = "×";
      del.addEventListener("click", () => removePackingItem(index));

      row.append(label, del);
      lane.appendChild(row);
    });

    container.appendChild(lane);
  });

  updatePackingProgress(items);
}

function togglePackingItem(index) {
  const items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  if (!items[index]) return;
  items[index].packed = !items[index].packed;
  localStorage.setItem("travelMatePacking", JSON.stringify(items));
  displayPackingList();
  updateBentoWidgets();
}

function removePackingItem(index) {
  const items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
  items.splice(index, 1);
  localStorage.setItem("travelMatePacking", JSON.stringify(items));
  displayPackingList();
  updateBentoWidgets();
}

function updatePackingProgress(items) {
  const total = items.length;
  const packed = items.filter((i) => i.packed).length;
  const pct = total === 0 ? 0 : Math.round((packed / total) * 100);
  const el = document.getElementById("packingProgress");
  if (el) el.textContent = `${packed}/${total} items packed (${pct}%)`;
}

// ------------------------------------------------------------
// Initial Boot
// ------------------------------------------------------------
try {
  const lastW = JSON.parse(localStorage.getItem("travelMateLastWeather"));
  if (lastW) window.__tmLastWeather = lastW;
} catch (_) {}

displayTravelPhrases();
loadTripDates();
loadTripBudget();
displayPackingList();
displayTravelHistory();
displayTripPlan();
syncFavCounters();
updateBentoWidgets();
switchTravelMatePage(resolveTravelMatePage(window.location.hash), { skipScroll: true, updateHash: false });

// ------------------------------------------------------------
// Guards: NaN Coordinates, Currency Check, Toast & Clean Copy
// ------------------------------------------------------------
(function guardLeafletLatLng() {
  if (!window.L || !L.latLng || L.latLng.__tmGuarded) return;
  const orig = L.latLng.bind(L);
  L.latLng = function (a, b, c) {
    const res = orig(a, b, c);
    if (res && (Number.isNaN(res.lat) || Number.isNaN(res.lng))) {
      throw new Error("TravelMate: skipped invalid NaN coordinates");
    }
    return res;
  };
  L.latLng.__tmGuarded = true;
})();

(function hardenCurrencyDisplay() {
  function check() {
    const resultEl = document.getElementById("conversionResult");
    const rateStatusEl = document.getElementById("rateStatus");
    const amount = Number(document.getElementById("amount")?.value || 0);
    const fromCurr = document.getElementById("fromCurrency")?.value;
    const toCurr = document.getElementById("toCurrency")?.value;
    if (!resultEl || !Number.isFinite(amount) || amount <= 0) return;
    if (fromCurr !== "EUR" || toCurr !== "INR") return;
    const parts = (resultEl.textContent || "").replace(/,/g, "").split("=");
    if (parts.length < 2) return;
    const match = parts[1].match(/(\d+(?:\.\d+)?)/);
    if (!match) return;
    const implied = Number(match[1]) / amount;
    if ((implied > 500 || implied < 20) && rateStatusEl && !rateStatusEl.dataset.tmRateWarned) {
      rateStatusEl.dataset.tmRateWarned = "1";
      rateStatusEl.textContent += ` · Check cached EUR→INR rate (implied ${implied.toFixed(1)}/EUR).`;
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    const el = document.getElementById("conversionResult");
    if (el) new MutationObserver(check).observe(el, { childList: true, characterData: true, subtree: true });
  });
})();

(function enableTravelMateToast() {
  if (window.showToast) return;
  let hideTimer = null;
  window.showToast = function showToast(message) {
    let el = document.getElementById("tmToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "tmToast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = String(message || "");
    el.classList.add("is-visible");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
  };
  const origAlert = window.alert ? window.alert.bind(window) : null;
  window.alert = (msg) => (document.body ? window.showToast(msg) : origAlert?.(msg));
})();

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
    [/\bunlisted\b/gi, ""],
    [/\boffline map\s+offline map\b/gi, "offline map"],
    [/\bSaved Places\s+Saved Places\b/gi, "Saved Places"]
  ];

  function scrubString(text) {
    let out = text;
    for (const [pattern, replacement] of REPLACEMENTS) out = out.replace(pattern, replacement);
    return out;
  }

  function scrubRoot(root = document.body) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const tag = node.parentElement?.tagName;
        if (!tag || ["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA"].includes(tag)) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    let current;
    while ((current = walker.nextNode())) {
      const updated = scrubString(current.nodeValue);
      if (updated !== current.nodeValue) current.nodeValue = updated;
    }
  }

  function init() {
    scrubRoot(document.body);
    if (document.body && window.MutationObserver) {
      let timer = null;
      new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(() => scrubRoot(document.body), 120);
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
// Ensure Popular Destinations & Packing arrows update + support click-drag scrolling
(function enhanceHorizontalShelves() {
  function enableDragScroll(el) {
    if (!el || el.dataset.tmDragReady) return;
    el.dataset.tmDragReady = "1";
    let isDown = false;
    let startX = 0;
    let startScrollLeft = 0;

    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, a, input, label, select")) return;
      isDown = true;
      startX = e.pageX;
      startScrollLeft = el.scrollLeft;
    });

    window.addEventListener("pointerup", () => {
      isDown = false;
    });

    el.addEventListener("pointermove", (e) => {
      if (!isDown) return;
      const walk = (e.pageX - startX) * 1.25;
      el.scrollLeft = startScrollLeft - walk;
    });
  }

  function refreshShelves() {
    const destShelf = document.getElementById("destinationList");
    const packShelf = document.getElementById("packingList");
    enableDragScroll(destShelf);
    enableDragScroll(packShelf);
    if (typeof updateDestShelfArrows === "function") updateDestShelfArrows();
  }

  window.addEventListener("load", () => setTimeout(refreshShelves, 200));
  document.addEventListener("DOMContentLoaded", () => {
    refreshShelves();
    const destShelf = document.getElementById("destinationList");
    if (destShelf && window.MutationObserver) {
      new MutationObserver(() => setTimeout(refreshShelves, 60))
        .observe(destShelf, { childList: true });
    }
  });
})();