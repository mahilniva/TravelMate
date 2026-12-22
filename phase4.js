(function initTravelMatePhase4() {
  let deferredInstallPrompt = null;
  let activeSubTab = "safety";
  let clockTimer = null;

  const EMERGENCY_DIRECTORY = {
    IN: {
      name: "India",
      dialCode: "+91",
      embassyHint: "Contact local embassy/consulate in New Delhi or state capitals.",
      numbers: [
        { label: "National Emergency", code: "112" },
        { label: "Police", code: "100" },
        { label: "Ambulance", code: "108" },
        { label: "Fire", code: "101" },
        { label: "Women Helpline", code: "1091" },
        { label: "Tourist Helpline", code: "1363" }
      ]
    },
    US: {
      name: "USA / Canada",
      dialCode: "+1",
      embassyHint: "Check your home country embassy directory in Washington, D.C. or Ottawa.",
      numbers: [
        { label: "Police / Fire / Medical", code: "911" },
        { label: "Non-Emergency Police", code: "311" }
      ]
    },
    UK: {
      name: "United Kingdom",
      dialCode: "+44",
      embassyHint: "Embassies & high commissions are primarily located in London.",
      numbers: [
        { label: "Emergency", code: "999" },
        { label: "Alternate Emergency", code: "112" },
        { label: "Non-Emergency Health", code: "111" },
        { label: "Non-Emergency Police", code: "101" }
      ]
    },
    EU: {
      name: "Europe (France, Italy, Spain, etc.)",
      dialCode: "+33 / +39 / +34",
      embassyHint: "112 works free across all EU member states from any mobile.",
      numbers: [
        { label: "EU All-in-One Emergency", code: "112" },
        { label: "Medical (France)", code: "15" },
        { label: "Police (France)", code: "17" }
      ]
    },
    AE: {
      name: "UAE (Dubai / Abu Dhabi)",
      dialCode: "+971",
      embassyHint: "Diplomatic missions are located in Abu Dhabi and Dubai.",
      numbers: [
        { label: "Police", code: "999" },
        { label: "Ambulance", code: "998" },
        { label: "Fire", code: "997" }
      ]
    },
    JP: {
      name: "Japan",
      dialCode: "+81",
      embassyHint: "Most embassies are located in Tokyo.",
      numbers: [
        { label: "Police", code: "110" },
        { label: "Ambulance / Fire", code: "119" }
      ]
    },
    AU: {
      name: "Australia",
      dialCode: "+61",
      embassyHint: "Embassies are primarily in Canberra with consulates in major cities.",
      numbers: [
        { label: "Police / Fire / Medical", code: "000" },
        { label: "Mobile Emergency", code: "112" }
      ]
    }
  };

  const WORLD_ZONES = [
    { city: "India (IST)", tz: "Asia/Kolkata" },
    { city: "Dubai", tz: "Asia/Dubai" },
    { city: "Tokyo", tz: "Asia/Tokyo" },
    { city: "Sydney", tz: "Australia/Sydney" },
    { city: "Paris / Rome", tz: "Europe/Paris" },
    { city: "London", tz: "Europe/London" },
    { city: "New York", tz: "America/New_York" }
  ];

  function safeHtml(str) {
    return typeof escapeHtml === "function"
      ? escapeHtml(str)
      : String(str || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
  }

  function toast(msg) {
    if (typeof window.showToast === "function") window.showToast(msg);
    else window.alert(msg);
  }

  // ------------------------------------------------------------
  // Sub-Tab Switcher inside Tools
  // ------------------------------------------------------------
  function switchSubTab(name) {
    const allowed = ["safety", "utilities", "offline"];
    activeSubTab = allowed.includes(name) ? name : "safety";

    document.querySelectorAll("#p4SubNav [data-p4-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.p4Tab === activeSubTab);
    });

    document.querySelectorAll("[data-p4-pane]").forEach((pane) => {
      pane.classList.toggle("tm-page-hidden", pane.dataset.p4Pane !== activeSubTab);
    });

    if (activeSubTab === "offline") {
      refreshOfflineManager();
    } else if (activeSubTab === "utilities") {
      renderWorldClocks();
    }
  }

  // ------------------------------------------------------------
  // 1. Emergency & Travel Safety Hub
  // ------------------------------------------------------------
  function renderEmergencyNumbers() {
    const sel = document.getElementById("p4CountrySelect");
    const grid = document.getElementById("p4EmergencyGrid");
    if (!sel || !grid) return;

    const info = EMERGENCY_DIRECTORY[sel.value] || EMERGENCY_DIRECTORY.IN;
    const tiles = info.numbers
      .map(
        (n) => `
          <a class="p4-emg-tile" href="tel:${safeHtml(n.code)}">
            <span>${safeHtml(n.label)}</span>
            <strong>${safeHtml(n.code)}</strong>
          </a>
        `
      )
      .join("");

    grid.innerHTML = `
      <div class="p4-emg-meta">
        <span><strong>Country:</strong> ${safeHtml(info.name)}</span>
        <span><strong>Dialing Code:</strong> ${safeHtml(info.dialCode)}</span>
      </div>
      <div class="p4-emg-tiles">${tiles}</div>
      <p class="muted-copy" style="margin-top:0.55rem;">${safeHtml(info.embassyHint)}</p>
    `;
  }

  function findNearbySafety(facilityValue) {
    const sel = document.getElementById("facilityType");
    if (sel) sel.value = facilityValue;
    if (typeof window.switchTravelMatePage === "function") {
      window.switchTravelMatePage("map", { skipScroll: true });
    }
    setTimeout(() => {
      const target = document.getElementById("facilitiesList");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      if (typeof window.loadNearbyFacilities === "function") {
        window.loadNearbyFacilities(window.currentLatitude, window.currentLongitude);
      }
    }, 150);
  }

  // Personal Emergency Contacts
  function getContacts() {
    try { return JSON.parse(localStorage.getItem("travelMateEmergencyContacts")) || []; }
    catch (_) { return []; }
  }

  function saveContact() {
    const name = document.getElementById("p4ContactName")?.value.trim();
    const phone = document.getElementById("p4ContactPhone")?.value.trim();
    const rel = document.getElementById("p4ContactRel")?.value.trim() || "Emergency Contact";

    if (!name || !phone) {
      toast("Enter both name and phone number!");
      return;
    }

    const list = getContacts();
    list.push({ id: Date.now(), name, phone, rel });
    localStorage.setItem("travelMateEmergencyContacts", JSON.stringify(list));

    document.getElementById("p4ContactName").value = "";
    document.getElementById("p4ContactPhone").value = "";
    document.getElementById("p4ContactRel").value = "";
    renderContacts();
    toast("Emergency contact saved offline!");
  }

  function deleteContact(id) {
    const list = getContacts().filter((c) => c.id !== id);
    localStorage.setItem("travelMateEmergencyContacts", JSON.stringify(list));
    renderContacts();
    toast("Contact removed");
  }

  function renderContacts() {
    const listEl = document.getElementById("p4ContactsList");
    if (!listEl) return;

    const list = getContacts();
    if (list.length === 0) {
      listEl.innerHTML = '<p class="muted-copy">No personal emergency contacts saved yet.</p>';
      return;
    }

    listEl.innerHTML = "";
    list.forEach((c) => {
      const row = document.createElement("div");
      row.className = "p2-expense-row";
      row.innerHTML = `
        <div class="p2-expense-info">
          <strong>${safeHtml(c.name)}</strong>
          <span>${safeHtml(c.rel)} · <a href="tel:${safeHtml(c.phone)}">${safeHtml(c.phone)}</a></span>
        </div>
      `;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "p2-del-btn";
      btn.textContent = "Remove";
      btn.addEventListener("click", () => deleteContact(c.id));
      row.appendChild(btn);
      listEl.appendChild(row);
    });
  }

  // Consent-Gated Offline Medical Card
  function loadMedicalCard() {
    try {
      const saved = JSON.parse(localStorage.getItem("travelMateMedicalCard"));
      if (!saved) return;
      document.getElementById("p4MedConsent").checked = true;
      document.getElementById("p4MedBlood").value = saved.blood || "";
      document.getElementById("p4MedAllergies").value = saved.allergies || "";
      document.getElementById("p4MedInsurance").value = saved.insurance || "";
      document.getElementById("p4MedNotes").value = saved.notes || "";
    } catch (_) {}
  }

  function saveMedicalCard() {
    const consent = document.getElementById("p4MedConsent")?.checked;
    if (!consent) {
      toast("Please tick the consent box before storing medical details on this device.");
      return;
    }

    const card = {
      blood: document.getElementById("p4MedBlood")?.value.trim() || "",
      allergies: document.getElementById("p4MedAllergies")?.value.trim() || "",
      insurance: document.getElementById("p4MedInsurance")?.value.trim() || "",
      notes: document.getElementById("p4MedNotes")?.value.trim() || "",
      updatedAt: new Date().toLocaleDateString()
    };

    localStorage.setItem("travelMateMedicalCard", JSON.stringify(card));
    toast("Offline safety card saved on this device.");
  }

  function clearMedicalCard() {
    localStorage.removeItem("travelMateMedicalCard");
    document.getElementById("p4MedConsent").checked = false;
    ["p4MedBlood", "p4MedAllergies", "p4MedInsurance", "p4MedNotes"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    toast("Medical info cleared from this device.");
  }

  // Permission-Gated Location Share
  function shareLiveLocation() {
    const status = document.getElementById("p4ShareLocStatus");
    if (!navigator.geolocation) {
      if (status) status.textContent = "Location is not supported by this browser.";
      return;
    }

    if (status) status.textContent = "Requesting your current location...";

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lon = pos.coords.longitude.toFixed(5);
        const link = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
        const text = `My current location (${lat}, ${lon}): ${link}`;

        if (status) {
          status.innerHTML = `Location ready: <a href="${link}" target="_blank" rel="noopener">${lat}, ${lon}</a>`;
        }

        if (navigator.share) {
          try {
            await navigator.share({ title: "My Location – TravelMate", text });
            return;
          } catch (_) {}
        }

        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          toast("Location link copied to clipboard!");
        } else {
          toast("Location captured — copy the link above.");
        }
      },
      (err) => {
        if (status) status.textContent = "Location permission denied or unavailable: " + err.message;
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  // ------------------------------------------------------------
  // 2. Extra Utilities (Converters, World Clock, Sunrise/Sunset)
  // ------------------------------------------------------------
  function convertDistanceUnit() {
    const val = Number(document.getElementById("p4DistVal")?.value);
    const dir = document.getElementById("p4DistDir")?.value || "km-mi";
    const out = document.getElementById("p4DistOut");
    if (!out) return;
    if (!Number.isFinite(val)) {
      out.textContent = "Enter a valid number.";
      return;
    }
    if (dir === "km-mi") {
      out.textContent = `${val} km = ${(val * 0.621371).toFixed(2)} mi`;
    } else {
      out.textContent = `${val} mi = ${(val / 0.621371).toFixed(2)} km`;
    }
  }

  function convertTempUnit() {
    const val = Number(document.getElementById("p4TempVal")?.value);
    const dir = document.getElementById("p4TempDir")?.value || "c-f";
    const out = document.getElementById("p4TempOut");
    if (!out) return;
    if (!Number.isFinite(val)) {
      out.textContent = "Enter a valid temperature.";
      return;
    }
    if (dir === "c-f") {
      out.textContent = `${val}°C = ${((val * 9) / 5 + 32).toFixed(1)}°F`;
    } else {
      out.textContent = `${val}°F = ${(((val - 32) * 5) / 9).toFixed(1)}°C`;
    }
  }

  function renderWorldClocks() {
    const grid = document.getElementById("p4WorldClock");
    if (!grid) return;

    const now = new Date();
    grid.innerHTML = WORLD_ZONES.map((z) => {
      let timeStr = "--:--";
      let dateStr = "";
      try {
        timeStr = new Intl.DateTimeFormat("en-US", {
          timeZone: z.tz,
          hour: "2-digit",
          minute: "2-digit",
          hour12: true
        }).format(now);
        dateStr = new Intl.DateTimeFormat("en-US", {
          timeZone: z.tz,
          weekday: "short",
          month: "short",
          day: "numeric"
        }).format(now);
      } catch (_) {}
      return `
        <div class="p4-clock-tile">
          <span>${safeHtml(z.city)}</span>
          <strong>${safeHtml(timeStr)}</strong>
          <small>${safeHtml(dateStr)}</small>
        </div>
      `;
    }).join("");
  }

  function formatIsoTimeOnly(iso) {
    if (!iso || !iso.includes("T")) return iso || "--:--";
    return iso.split("T")[1].slice(0, 5);
  }

  function renderSavedSunInfo(data, isCached = false) {
    const res = document.getElementById("p4SunResult");
    if (!res || !data) return;
    const hrs = Math.floor((data.daylightSec || 0) / 3600);
    const mins = Math.round(((data.daylightSec || 0) % 3600) / 60);
    res.innerHTML = `
      <strong>${safeHtml(data.place)}</strong>${isCached ? ' <span class="translate-badge is-offline">Cached offline</span>' : ""}
      <div class="p4-sun-row">
        <span>Sunrise: <strong>${safeHtml(formatIsoTimeOnly(data.sunrise))}</strong></span>
        <span>Sunset: <strong>${safeHtml(formatIsoTimeOnly(data.sunset))}</strong></span>
        <span>Daylight: <strong>${hrs}h ${mins}m</strong></span>
      </div>
    `;
  }

  async function lookupSunriseSunset() {
    const placeName = document.getElementById("p4SunLocation")?.value.trim();
    const res = document.getElementById("p4SunResult");
    if (!placeName) {
      if (res) res.innerHTML = "<p>Enter a city or destination name.</p>";
      return;
    }

    if (!navigator.onLine) {
      try {
        const cached = JSON.parse(localStorage.getItem("travelMateLastSun"));
        if (cached) return renderSavedSunInfo(cached, true);
      } catch (_) {}
      if (res) res.innerHTML = "<p>You're offline. Connect once to fetch sunrise & sunset times.</p>";
      return;
    }

    if (res) res.innerHTML = "<p>Loading sun times...</p>";

    try {
      const geoResp = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(placeName)}&count=1&language=en&format=json`
      );
      if (!geoResp.ok) throw new Error("lookup failed");
      const geoData = await geoResp.json();
      const place = geoData.results?.[0];
      if (!place) throw new Error("not found");

      const sunResp = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=sunrise,sunset,daylight_duration&timezone=auto&forecast_days=1`
      );
      if (!sunResp.ok) throw new Error("sun failed");
      const sunData = await sunResp.json();

      const info = {
        place: `${place.name}${place.country ? ", " + place.country : ""}`,
        sunrise: sunData.daily?.sunrise?.[0],
        sunset: sunData.daily?.sunset?.[0],
        daylightSec: sunData.daily?.daylight_duration?.[0] || 0
      };
      localStorage.setItem("travelMateLastSun", JSON.stringify(info));
      renderSavedSunInfo(info, false);
    } catch (_) {
      if (res) res.innerHTML = "<p>Couldn't fetch sunrise & sunset right now.</p>";
    }
  }

  // ------------------------------------------------------------
  // 3. Offline Storage, Cache Manager & 1-Click PWA Icons
  // ------------------------------------------------------------
  async function refreshOfflineManager() {
    const bar = document.getElementById("p4StorageBar");
    const txt = document.getElementById("p4StorageText");
    const cacheEl = document.getElementById("p4CacheStats");
    const dbEl = document.getElementById("p4DbStats");

    if (navigator.storage?.estimate && txt) {
      try {
        const est = await navigator.storage.estimate();
        const usedMb = (est.usage || 0) / (1024 * 1024);
        const quotaMb = (est.quota || 0) / (1024 * 1024);
        const pct = quotaMb > 0 ? Math.min(100, Math.max(1, (usedMb / quotaMb) * 100)) : 0;
        txt.textContent = `${usedMb.toFixed(2)} MB used of ${quotaMb > 0 ? quotaMb.toFixed(0) + " MB" : "device quota"}`;
        if (bar) bar.style.width = `${pct.toFixed(1)}%`;
      } catch (_) {
        txt.textContent = "Storage estimate unavailable in this browser.";
      }
    }

    if ("caches" in window && cacheEl) {
      try {
        const names = await caches.keys();
        if (names.length === 0) {
          cacheEl.innerHTML = '<p class="muted-copy">No offline caches active yet.</p>';
        } else {
          const rows = [];
          for (const name of names) {
            const c = await caches.open(name);
            const keys = await c.keys();
            rows.push(`<div class="p4-stat-row"><span>${safeHtml(name)}</span><strong>${keys.length} items</strong></div>`);
          }
          cacheEl.innerHTML = rows.join("");
        }
      } catch (_) {
        cacheEl.innerHTML = '<p class="muted-copy">Could not inspect offline cache.</p>';
      }
    }

    if (dbEl && typeof getAllRecords === "function") {
      try {
        await openDatabase();
        const stores = ["destinations", "currencyRates", "trips", "expenses", "journalEntries", "photos"];
        const rows = [];
        for (const s of stores) {
          const items = await getAllRecords(s);
          rows.push(`<div class="p4-stat-row"><span>${safeHtml(s)}</span><strong>${items.length}</strong></div>`);
        }
        dbEl.innerHTML = rows.join("");
      } catch (_) {
        dbEl.innerHTML = '<p class="muted-copy">Could not read saved database counts.</p>';
      }
    }
  }

  async function clearOnlineMapTilesOnly() {
    if (!("caches" in window)) return toast("Cache API not supported here.");
    try {
      const cache = await caches.open("travelmate-map-tiles-v2");
      const keys = await cache.keys();
      let removed = 0;
      for (const req of keys) {
        if (req.url.includes("tile.openstreetmap.org")) {
          await cache.delete(req);
          removed += 1;
        }
      }
      await refreshOfflineManager();
      toast(`Cleared ${removed} visited map tiles (Ooty offline map preserved).`);
    } catch (_) {
      toast("Could not clear map tile cache.");
    }
  }

  function renderIconBlob(size) {
    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, "#256147");
      grad.addColorStop(1, "#112E22");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = "rgba(232, 213, 183, 0.45)";
      ctx.lineWidth = Math.max(4, size * 0.025);
      const pad = size * 0.08;
      ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

      ctx.fillStyle = "#F5F1E8";
      ctx.font = `bold ${Math.round(size * 0.36)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("TM", size / 2, size / 2 - size * 0.03);

      ctx.fillStyle = "#E4A62C";
      ctx.font = `bold ${Math.round(size * 0.075)}px sans-serif`;
      ctx.fillText("TRAVELMATE", size / 2, size * 0.72);

      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  async function downloadPwaIcons() {
    for (const size of [192, 512]) {
      const blob = await renderIconBlob(size);
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `icon-${size}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    toast("Downloaded icon-192.png & icon-512.png! Move them into an icons/ folder.");
  }

  // PWA Install Prompt Hook
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("p4InstallBtn");
    if (btn) btn.classList.remove("tm-page-hidden");
  });

  async function triggerPwaInstall() {
    if (!deferredInstallPrompt) {
      toast("Use your browser menu → 'Install app' or 'Add to Home Screen'.");
      return;
    }
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === "accepted") {
      document.getElementById("p4InstallBtn")?.classList.add("tm-page-hidden");
      toast("TravelMate installed!");
    }
  }

  // Expose handlers
  window.p4SwitchSubTab = switchSubTab;
  window.p4RenderEmergency = renderEmergencyNumbers;
  window.p4FindNearbySafety = findNearbySafety;
  window.p4SaveContact = saveContact;
  window.p4SaveMedical = saveMedicalCard;
  window.p4ClearMedical = clearMedicalCard;
  window.p4ShareLocation = shareLiveLocation;
  window.p4ConvertDist = convertDistanceUnit;
  window.p4ConvertTemp = convertTempUnit;
  window.p4LookupSun = lookupSunriseSunset;
  window.p4RefreshOffline = refreshOfflineManager;
  window.p4ClearMapTiles = clearOnlineMapTilesOnly;
  window.p4DownloadIcons = downloadPwaIcons;
  window.p4InstallApp = triggerPwaInstall;

  function bootPhase4() {
    renderEmergencyNumbers();
    renderContacts();
    loadMedicalCard();
    convertDistanceUnit();
    convertTempUnit();
    renderWorldClocks();
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = setInterval(() => {
      if (activeSubTab === "utilities") renderWorldClocks();
    }, 30000);

    try {
      const lastSun = JSON.parse(localStorage.getItem("travelMateLastSun"));
      if (lastSun) renderSavedSunInfo(lastSun, true);
    } catch (_) {}

    document.addEventListener("click", (e) => 
      if (e.target.closest('[data-tm-tab="assistant"]') && activeSubTab === "offline") {
      {
        setTimeout(refreshOfflineManager, 120);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPhase4);
  } else {
    bootPhase4();
  }
})();