(function initTravelMatePhase5() {
  let activeSubTab = "assistant";
  let lastGeneratedPlan = null;

  const DEST_HIGHLIGHTS = {
    ooty: {
      nature: ["Government Botanical Garden", "Ooty Lake Boating", "Doddabetta Peak", "Emerald Lake", "Pine Forest", "Pykara Falls"],
      heritage: ["Nilgiri Mountain Railway", "St. Stephen's Church", "Stone House", "Thread Garden", "Fernhills Palace view"],
      food: ["Homemade Chocolate Shops", "Charing Cross Markets", "Local Nilgiri Tea Tasting", "Tibetan Momos Street"],
      adventure: ["Doddabetta Ridge Walk", "Avalanche Lake Trail", "Pykara Boat Ride", "Coonoor Tea Estate Hike"]
    },
    "taj mahal": {
      nature: ["Mehtab Bagh Sunset View", "Taj Nature Walk", "Yamuna Riverbank Promenade"],
      heritage: ["Taj Mahal Sunrise Entry", "Agra Fort", "Fatehpur Sikri", "Itimad-ud-Daulah (Baby Taj)"],
      food: ["Sadar Bazaar Chaat", "Agra Petha Tasting", "Mughlai Dinner near Taj Ganj"],
      adventure: ["Old Agra Heritage Cycle Tour", "Sunrise Photography Walk"]
    },
    kodaikanal: {
      nature: ["Kodaikanal Lake", "Coaker's Walk", "Pillar Rocks", "Bryant Park", "Bear Shola Falls", "Silver Cascade"],
      heritage: ["Kurinji Andavar Temple", "La Saleth Church", "Shenbaganur Museum"],
      food: ["Hilltop Café Hopping", "Homemade Chocolates", "Local South Indian Tiffin"],
      adventure: ["Dolphin's Nose Trek", "Vattakanal Trail", "Pine Forest Walk"]
    },
    "eiffel tower": {
      nature: ["Champ de Mars Lawn", "Trocadéro Gardens", "Seine River Cruise"],
      heritage: ["Eiffel Tower Summit", "Louvre Museum", "Arc de Triomphe", "Notre-Dame Exterior"],
      food: ["Rue Cler Café Street", "Croissant & Bakery Stop", "Latin Quarter Bistro"],
      adventure: ["Paris Bike Tour", "Montmartre Staircase Walk"]
    },
    colosseum: {
      nature: ["Villa Borghese Gardens", "Orange Garden (Giardino degli Aranci)"],
      heritage: ["Colosseum Arena", "Roman Forum & Palatine Hill", "Pantheon", "Trevi Fountain"],
      food: ["Trastevere Gelato & Pasta", "Campo de' Fiori Market", "Espresso Bar Stop"],
      adventure: ["Ancient Rome Walking Loop", "Evening Piazza Stroll"]
    }
  };

  const BUDGET_DAILY_INR = {
    budget: { min: 1500, max: 2800, stay: "Hostel / homestay", food: "Local eateries & cafés" },
    moderate: { min: 3500, max: 6000, stay: "Mid-range hotel / boutique stay", food: "Mix of local & sit-down spots" },
    premium: { min: 8000, max: 14000, stay: "Resort / 4–5★ hotel", food: "Curated dining & signature cafés" }
  };

  const TM_LS_KEYS = [
    "travelMateFavourites",
    "travelMateTrip",
    "travelMateTripDates",
    "travelMateBudget",
    "travelMatePacking",
    "travelMateHistory",
    "travelMateRecent",
    "travelMateTranslations",
    "travelMateEmergencyContacts",
    "travelMateMedicalCard",
    "travelMateProfile",
    "travelMateTheme",
    "travelMateLastSun",
    "travelMateVisitedCoords"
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
  // Sub-Tab Switcher inside Favourites
  // ------------------------------------------------------------
  function switchSubTab(tab) {
    const allowed = ["assistant", "stats", "settings"];
    activeSubTab = allowed.includes(tab) ? tab : "assistant";

    document.querySelectorAll("#p5SubNav [data-p5-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.p5Tab === activeSubTab);
    });

    document.querySelectorAll("[data-p5-pane]").forEach((pane) => {
      pane.classList.toggle("tm-page-hidden", pane.dataset.p5Pane !== activeSubTab);
    });

    if (activeSubTab === "stats") {
      renderStatsAndInsights();
    } else if (activeSubTab === "settings") {
      loadProfileForm();
    }
  }

  // ------------------------------------------------------------
  // 1. Smart Travel Assistant (Rule-Based Itinerary Generator)
  // ------------------------------------------------------------
  function buildSlotPool(dest, interest) {
    const key = dest.toLowerCase().trim();
    const matched = DEST_HIGHLIGHTS[key];
    if (matched) {
      const primary = matched[interest] || matched.nature || [];
      const secondary = Object.values(matched).flat();
      return [...new Set([...primary, ...secondary])];
    }

    const genericByInterest = {
      nature: [`Scenic viewpoint around ${dest}`, `Botanical park or lake in ${dest}`, `Sunset walk near ${dest}`, `Nature trail or gardens`, `Local waterfront / ridge`],
      heritage: [`Old town walking tour of ${dest}`, `Top historical landmark`, `City museum or gallery`, `Local architecture square`, `Evening cultural spot`],
      food: [`Local breakfast spot in ${dest}`, `Central street market`, `Regional lunch specialty`, `Afternoon café & sweets`, `Popular night food lane`],
      adventure: [`Morning hike or bike loop near ${dest}`, `Panoramic ridge / tower`, `Local outdoor activity`, `Hidden neighborhood walk`, `Golden-hour photo route`]
    };
    const fallback = Object.values(genericByInterest).flat();
    return [...new Set([...(genericByInterest[interest] || genericByInterest.nature), ...fallback])];
  }

  function generateItinerary() {
    const dest = (document.getElementById("p5AstDest")?.value || "").trim();
    const days = Math.min(7, Math.max(1, Number(document.getElementById("p5AstDays")?.value || 3)));
    const budgetKey = document.getElementById("p5AstBudget")?.value || "moderate";
    const interest = document.getElementById("p5AstInterest")?.value || "nature";
    const out = document.getElementById("p5AstOutput");

    if (!dest) {
      toast("Enter a destination to generate an itinerary!");
      return;
    }

    const tier = BUDGET_DAILY_INR[budgetKey] || BUDGET_DAILY_INR.moderate;
    const pool = buildSlotPool(dest, interest);
    const totalMin = tier.min * days;
    const totalMax = tier.max * days;

    let idx = 0;
    const nextPlace = () => pool[idx++ % pool.length];

    const planDays = [];
    for (let d = 1; d <= days; d++) {
      planDays.push({
        day: d,
        morning: nextPlace(),
        afternoon: nextPlace(),
        evening: nextPlace()
      });
    }

    const tips = [
      `Start popular stops before 9:00 AM to avoid peak crowds.`,
      `Stay option: ${tier.stay}. Food option: ${tier.food}.`,
      `Save "${dest}" in Explore & download local emergency numbers before travel.`,
      `Carry a backup power bank, water bottle, and offline phrasebook.`
    ];

    lastGeneratedPlan = {
      destination: dest,
      days,
      budgetKey,
      estimatedMidBudget: Math.round((totalMin + totalMax) / 2),
      planDays,
      tips
    };

    const htmlDays = planDays
      .map(
        (d) => `
          <div class="p5-day-card">
            <strong>Day ${d.day}</strong>
            <ul>
              <li><span>Morning (2–3h):</span> ${safeHtml(d.morning)}</li>
              <li><span>Afternoon (2–3h):</span> ${safeHtml(d.afternoon)}</li>
              <li><span>Evening (1–2h):</span> ${safeHtml(d.evening)}</li>
            </ul>
          </div>
        `
      )
      .join("");

    if (out) {
      out.innerHTML = `
        <div class="p5-plan-header">
          <div>
            <span class="translate-badge">Rule-Based · Offline Plan</span>
            <h4>${safeHtml(dest)} — ${days}-Day ${safeHtml(interest.charAt(0).toUpperCase() + interest.slice(1))} Plan</h4>
            <p class="muted-copy">Est. budget range: ₹${totalMin.toLocaleString("en-IN")} – ₹${totalMax.toLocaleString("en-IN")} (${safeHtml(budgetKey)})</p>
          </div>
        </div>
        <div class="p5-days-grid">${htmlDays}</div>
        <div class="p4-tips-box">
          <strong>Smart Tips:</strong>
          <ul>${tips.map((t) => `<li>${safeHtml(t)}</li>`).join("")}</ul>
        </div>
      `;
    }

    document.getElementById("p5AstSaveBtn")?.classList.remove("tm-page-hidden");
    document.getElementById("p5AstShareBtn")?.classList.remove("tm-page-hidden");
    toast(`Generated ${days}-day plan for ${dest}!`);
  }

  async function saveGeneratedPlanAsTrip() {
    if (!lastGeneratedPlan) return toast("Generate an itinerary first!");

    const notesText = lastGeneratedPlan.planDays
      .map((d) => `Day ${d.day}: ${d.morning} | ${d.afternoon} | ${d.evening}`)
      .join("\n");

    const record = {
      id: `trip_${Date.now()}`,
      title: `${lastGeneratedPlan.destination} (${lastGeneratedPlan.days}D Plan)`,
      destinations: lastGeneratedPlan.destination,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      budget: lastGeneratedPlan.estimatedMidBudget,
      status: "Upcoming",
      companions: "",
      notes: notesText,
      createdAt: Date.now()
    };

    try {
      await saveRecord("trips", record);
      if (typeof window.p3RefreshAll === "function") window.p3RefreshAll();
      toast(`Saved "${record.title}" to Plan Trip! Refresh Saved Trips to edit.`);
    } catch (_) {
      toast("Could not save trip right now.");
    }
  }

  async function shareGeneratedPlan() {
    if (!lastGeneratedPlan) return toast("Generate an itinerary first!");
    const lines = [
      `${lastGeneratedPlan.destination} — ${lastGeneratedPlan.days}-Day Itinerary (TravelMate)`,
      `Estimated Budget: ~₹${lastGeneratedPlan.estimatedMidBudget.toLocaleString("en-IN")}`,
      "",
      ...lastGeneratedPlan.planDays.map(
        (d) => `Day ${d.day}:\n  • Morning: ${d.morning}\n  • Afternoon: ${d.afternoon}\n  • Evening: ${d.evening}`
      )
    ];
    const text = lines.join("\n");

    if (navigator.share) {
      try {
        await navigator.share({ title: `${lastGeneratedPlan.destination} Itinerary`, text });
        return;
      } catch (_) {}
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      toast("Itinerary copied to clipboard!");
    } else {
      toast("Sharing is not supported here.");
    }
  }

  // ------------------------------------------------------------
  // 2. Travel Statistics, Cost Insights & Achievement Badges
  // ------------------------------------------------------------
  async function renderStatsAndInsights() {
    const statsEl = document.getElementById("p5StatsGrid");
    const chartEl = document.getElementById("p5CostChart");
    const badgesEl = document.getElementById("p5BadgesGrid");
    if (!statsEl) return;

    let trips = [];
    let expenses = [];
    let photos = [];
    let journal = [];
    let dests = [];

    try {
      await openDatabase();
      [trips, expenses, photos, journal, dests] = await Promise.all([
        getAllRecords("trips"),
        getAllRecords("expenses"),
        getAllRecords("photos"),
        getAllRecords("journalEntries"),
        getAllRecords("destinations")
      ]);
    } catch (_) {}

    let history = [];
    let favs = [];
    let contacts = [];
    try { history = JSON.parse(localStorage.getItem("travelMateHistory")) || []; } catch (_) {}
    try { favs = JSON.parse(localStorage.getItem("travelMateFavourites")) || []; } catch (_) {}
    try { contacts = JSON.parse(localStorage.getItem("travelMateEmergencyContacts")) || []; } catch (_) {}

    const completedCount =
      trips.filter((t) => t.status === "Completed").length + history.length;
    const totalSpent = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const avgPerTrip = trips.length > 0 ? totalSpent / trips.length : totalSpent;

    const placeSet = new Set();
    favs.forEach((f) => placeSet.add(f.toLowerCase()));
    dests.forEach((d) => d.name && placeSet.add(d.name.toLowerCase()));
    history.forEach((h) => (h.destinations || []).forEach((d) => d.name && placeSet.add(d.name.toLowerCase())));

    const statCards = [
      { label: "Trips Created", value: trips.length + history.length },
      { label: "Completed Trips", value: completedCount },
      { label: "Places Explored", value: placeSet.size },
      { label: "Total Spent", value: `₹${totalSpent.toLocaleString("en-IN", { maximumFractionDigits: 0 })}` },
      { label: "Avg / Trip", value: `₹${Math.round(avgPerTrip).toLocaleString("en-IN")}` },
      { label: "Photos Saved", value: photos.length },
      { label: "Journal Notes", value: journal.length },
      { label: "Favourites", value: favs.length }
    ];

    statsEl.innerHTML = statCards
      .map(
        (s) => `
          <div class="p5-stat-tile">
            <span>${safeHtml(s.label)}</span>
            <strong>${safeHtml(String(s.value))}</strong>
          </div>
        `
      )
      .join("");

    // Cross-Trip Cost Insights chart (Estimated vs Actual)
    if (chartEl) {
      if (trips.length === 0) {
        chartEl.innerHTML = '<p class="muted-copy">Create trips and log expenses in Budget & Pack to compare trip costs here.</p>';
      } else {
        const rows = trips.map((t) => {
          const actual = expenses
            .filter((e) => e.tripId === t.id)
            .reduce((s, e) => s + Number(e.amount || 0), 0);
          return { title: t.title, est: Number(t.budget || 0), actual };
        });

        const maxAmt = Math.max(1, ...rows.flatMap((r) => [r.est, r.actual]));
        chartEl.innerHTML = rows
          .map((r) => {
            const estW = r.est > 0 ? Math.max(3, Math.round((r.est / maxAmt) * 100)) : 0;
            const actW = r.actual > 0 ? Math.max(3, Math.round((r.actual / maxAmt) * 100)) : 0;
            return `
              <div class="p5-cost-row">
                <div class="p5-cost-title">
                  <strong>${safeHtml(r.title)}</strong>
                  <span>Est ₹${r.est.toLocaleString("en-IN")} · Actual ₹${r.actual.toLocaleString("en-IN")}</span>
                </div>
                <div class="p5-cost-bars">
                  <div class="p5-cost-track"><span class="is-est" style="width:${estW}%"></span></div>
                  <div class="p5-cost-track"><span class="is-act" style="width:${actW}%"></span></div>
                </div>
              </div>
            `;
          })
          .join("") + '<div class="p5-legend"><span><i class="is-est"></i> Estimated</span><span><i class="is-act"></i> Actual</span></div>';
      }
    }

    // Achievement Badges
    if (badgesEl) {
      const badges = [
        { icon: "♥", title: "First Step", desc: "Save 1+ favourite", unlocked: favs.length >= 1 },
        { icon: "🗺", title: "Planner Pro", desc: "Create 1+ trip", unlocked: trips.length >= 1 },
        { icon: "📷", title: "Memory Keeper", desc: "Save 1+ photo", unlocked: photos.length >= 1 },
        { icon: "✎", title: "Dear Diary", desc: "Write 1+ journal note", unlocked: journal.length >= 1 },
        { icon: "₹", title: "Budget Tracker", desc: "Log 1+ expense", unlocked: expenses.length >= 1 },
        { icon: "★", title: "Globe Trotter", desc: "Explore 5+ places", unlocked: placeSet.size >= 5 },
        { icon: "✓", title: "Veteran Traveller", desc: "Complete 1+ trip", unlocked: completedCount >= 1 },
        { icon: "+", title: "Safety Ready", desc: "Save 1+ emergency contact", unlocked: contacts.length >= 1 }
      ];

      badgesEl.innerHTML = badges
        .map(
          (b) => `
            <div class="p5-badge-card ${b.unlocked ? "is-unlocked" : ""}">
              <span class="p5-badge-icon" aria-hidden="true">${b.icon}</span>
              <div>
                <strong>${safeHtml(b.title)}</strong>
                <small>${safeHtml(b.desc)}</small>
              </div>
            </div>
          `
        )
        .join("");
    }
  }

  // ------------------------------------------------------------
  // 3. Profile, Preferences & Full JSON Backup / Restore
  // ------------------------------------------------------------
  function loadProfileForm() {
    try {
      const prof = JSON.parse(localStorage.getItem("travelMateProfile")) || {};
      document.getElementById("p5ProfName").value = prof.name || "";
      document.getElementById("p5ProfHome").value = prof.homeCity || "";
      document.getElementById("p5ProfCurrency").value = prof.currency || "INR";
      document.getElementById("p5ProfLang").value = prof.language || "ta";
    } catch (_) {}
  }

  function saveProfile() {
    const profile = {
      name: document.getElementById("p5ProfName")?.value.trim() || "",
      homeCity: document.getElementById("p5ProfHome")?.value.trim() || "",
      currency: document.getElementById("p5ProfCurrency")?.value || "INR",
      language: document.getElementById("p5ProfLang")?.value || "ta"
    };
    localStorage.setItem("travelMateProfile", JSON.stringify(profile));

    // Apply default currency & translator target language immediately
    const toCurr = document.getElementById("toCurrency");
    if (toCurr && profile.currency) toCurr.value = profile.currency;
    const toLang = document.getElementById("targetLanguage");
    if (toLang && profile.language) toLang.value = profile.language;

    toast("Profile & preferences saved!");
  }

  async function exportFullBackup() {
    const includePhotos = Boolean(document.getElementById("p5BackupIncludePhotos")?.checked);
    const statusEl = document.getElementById("p5BackupStatus");
    if (statusEl) statusEl.textContent = "Preparing backup...";

    try {
      await openDatabase();
      const dbData = {
        destinations: await getAllRecords("destinations"),
        currencyRates: await getAllRecords("currencyRates"),
        trips: await getAllRecords("trips"),
        expenses: await getAllRecords("expenses"),
        journalEntries: await getAllRecords("journalEntries"),
        photos: includePhotos ? await getAllRecords("photos") : []
      };

      const lsData = {};
      TM_LS_KEYS.forEach((k) => {
        const val = localStorage.getItem(k);
        if (val !== null) lsData[k] = val;
      });

      const payload = {
        app: "TravelMate",
        schemaVersion: 3,
        exportedAt: new Date().toISOString(),
        includesPhotos: includePhotos,
        indexedDB: dbData,
        localStorage: lsData
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `travelmate-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      const kb = (blob.size / 1024).toFixed(1);
      if (statusEl) statusEl.textContent = `Backup exported (${kb} KB${includePhotos ? ", photos included" : ", photos excluded"}).`;
      toast("Full backup exported!");
    } catch (err) {
      console.error("Backup error:", err);
      if (statusEl) statusEl.textContent = "Failed to export backup.";
      toast("Could not create backup.");
    }
  }

  async function restoreFullBackup() {
    const fileInput = document.getElementById("p5RestoreFile");
    const statusEl = document.getElementById("p5BackupStatus");
    const file = fileInput?.files?.[0];
    if (!file) return toast("Select a TravelMate backup .json file first!");

    if (!confirm("Restore this backup? Matching local records will be merged/overwritten.")) {
      return;
    }

    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      if (payload?.app !== "TravelMate" || !payload.indexedDB || !payload.localStorage) {
        throw new Error("Invalid TravelMate backup file.");
      }

      await openDatabase();
      for (const store of ["destinations", "currencyRates", "trips", "expenses", "journalEntries", "photos"]) {
        const records = payload.indexedDB[store];
        if (!Array.isArray(records)) continue;
        for (const rec of records) {
          await saveRecord(store, rec);
        }
      }

      Object.entries(payload.localStorage).forEach(([k, v]) => {
        if (TM_LS_KEYS.includes(k) && typeof v === "string") {
          localStorage.setItem(k, v);
        }
      });

      if (statusEl) statusEl.textContent = "Backup restored! Reloading app...";
      toast("Backup restored! Reloading...");
      setTimeout(() => location.reload(), 1200);
    } catch (err) {
      console.error("Restore error:", err);
      if (statusEl) statusEl.textContent = "Restore failed: invalid or unreadable file.";
      toast("Invalid backup file.");
    }
  }

  function resetAllAppData() {
    if (!confirm("Erase ALL TravelMate local data (trips, expenses, photos, journal, favourites, settings)? This cannot be undone.")) {
      return;
    }

    TM_LS_KEYS.forEach((k) => localStorage.removeItem(k));
    try {
      indexedDB.deleteDatabase("TravelMateDB");
    } catch (_) {}

    toast("All local data cleared. Reloading...");
    setTimeout(() => location.reload(), 900);
  }

  // Expose handlers
  window.p5SwitchSubTab = switchSubTab;
  window.p5GenerateItinerary = generateItinerary;
  window.p5SaveAssistantTrip = saveGeneratedPlanAsTrip;
  window.p5ShareAssistantPlan = shareGeneratedPlan;
  window.p5RefreshStats = renderStatsAndInsights;
  window.p5SaveProfile = saveProfile;
  window.p5ExportBackup = exportFullBackup;
  window.p5RestoreBackup = restoreFullBackup;
  window.p5ResetAllData = resetAllAppData;

  function bootPhase5() {
    loadProfileForm();
    document.addEventListener("click", (e) => {
      if (e.target.closest('[data-tm-tab="favourites"]') && activeSubTab === "stats") {
        setTimeout(renderStatsAndInsights, 120);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPhase5);
  } else {
    bootPhase5();
  }
})();