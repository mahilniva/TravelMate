(function initTravelMatePhase2() {
  const CATEGORIES = [
    "All",
    "Mountains",
    "Historical",
    "Museums",
    "Beaches",
    "Waterfalls",
    "Religious",
    "Adventure",
    "Wildlife"
  ];

  const EXPENSE_CATEGORIES = [
    "Food",
    "Transport",
    "Accommodation",
    "Shopping",
    "Tickets",
    "Other"
  ];

  const TRIP_STATUSES = ["Upcoming", "Ongoing", "Completed", "Cancelled"];

  const CURATED_META = {
    ooty: { category: "Mountains", hours: "Most sights: 9:00 AM – 6:00 PM", duration: "2–3 days", budgetTier: "Moderate" },
    kodaikanal: { category: "Mountains", hours: "Most sights: 8:30 AM – 6:00 PM", duration: "2–3 days", budgetTier: "Moderate" },
    "taj mahal": { category: "Historical", hours: "Sunrise – Sunset (Closed Fridays)", duration: "3–4 hours", budgetTier: "Budget" },
    "mysore palace": { category: "Historical", hours: "10:00 AM – 5:30 PM", duration: "2–3 hours", budgetTier: "Budget" },
    "eiffel tower": { category: "Historical", hours: "9:00 AM – 11:45 PM", duration: "2–3 hours", budgetTier: "Premium" },
    colosseum: { category: "Historical", hours: "8:30 AM – 7:00 PM (Seasonal)", duration: "2–3 hours", budgetTier: "Moderate" },
    "burj khalifa": { category: "Museums", hours: "8:30 AM – 11:00 PM", duration: "2 hours", budgetTier: "Premium" },
    "tokyo tower": { category: "Museums", hours: "9:00 AM – 10:30 PM", duration: "1.5–2 hours", budgetTier: "Moderate" },
    "statue of liberty": { category: "Historical", hours: "9:00 AM – 5:00 PM", duration: "3–4 hours", budgetTier: "Moderate" },
    "sydney opera house": { category: "Museums", hours: "9:00 AM – 5:00 PM (Tours)", duration: "1.5–2 hours", budgetTier: "Moderate" }
  };

  let activeCategory = "All";
  let tripsCache = [];
  let expensesCache = [];
  let editingTripId = null;

  function safeHtml(str) {
    return typeof escapeHtml === "function"
      ? escapeHtml(str)
      : String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(msg) {
    if (typeof window.showToast === "function") window.showToast(msg);
    else window.alert(msg);
  }

  function inferCategory(place) {
    const key = String(place?.name || "").trim().toLowerCase();
    if (CURATED_META[key]) return CURATED_META[key].category;
    if (place?.category && CATEGORIES.includes(place.category)) return place.category;

    const text = `${place?.name || ""} ${place?.country || ""} ${place?.description || ""}`.toLowerCase();
    if (/hill|mountain|peak|valley|ooty|kodaikanal|manali|shimla|alps/.test(text)) return "Mountains";
    if (/beach|coast|island|bay|shore|goa|maldives/.test(text)) return "Beaches";
    if (/waterfall|falls|cascade/.test(text)) return "Waterfalls";
    if (/temple|church|cathedral|mosque|shrine|monastery|basilica/.test(text)) return "Religious";
    if (/park|wildlife|forest|sanctuary|zoo|nature|lake|botanical/.test(text)) return "Wildlife";
    if (/trek|camp|adventure|rafting|dive|ski/.test(text)) return "Adventure";
    if (/museum|gallery|opera|tower|science|art/.test(text)) return "Museums";
    return "Historical";
  }

  function getPlaceMeta(place) {
    const key = String(place?.name || "").trim().toLowerCase();
    const curated = CURATED_META[key];
    return {
      category: inferCategory(place),
      hours: curated?.hours || "Check local visiting hours",
      duration: curated?.duration || "Half day – 1 day",
      budgetTier: curated?.budgetTier || "Varies"
    };
  }

  // ------------------------------------------------------------
  // 1. Category Filter Pills + Recently Viewed (Explore Page)
  // ------------------------------------------------------------
  function renderCategoryBar() {
    const bar = document.getElementById("p2CategoryBar");
    if (!bar) return;

    bar.innerHTML = "";
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "p2-pill" + (cat === activeCategory ? " is-active" : "");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderCategoryBar();
        applyDestinationFilters();
      });
      bar.appendChild(btn);
    });
  }

  function applyDestinationFilters() {
    if (typeof destinations === "undefined" || typeof displayDestinations !== "function") return;
    const query = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();

    const filtered = destinations.filter((place) => {
      const matchesQuery =
        !query ||
        (place.name || "").toLowerCase().includes(query) ||
        (place.country || "").toLowerCase().includes(query);
      const matchesCat = activeCategory === "All" || inferCategory(place) === activeCategory;
      return matchesQuery && matchesCat;
    });

    displayDestinations(filtered);
  }

  function getRecentlyViewed() {
    try {
      return JSON.parse(localStorage.getItem("travelMateRecent")) || [];
    } catch (_) {
      return [];
    }
  }

  function recordRecentlyViewed(placeName) {
    if (!placeName) return;
    try {
      let list = getRecentlyViewed().filter((item) => item !== placeName);
      list.unshift(placeName);
      list = list.slice(0, 6);
      localStorage.setItem("travelMateRecent", JSON.stringify(list));
      renderRecentlyViewed();
    } catch (_) {}
  }

  function renderRecentlyViewed() {
    const wrap = document.getElementById("p2RecentWrap");
    const listEl = document.getElementById("p2RecentList");
    if (!wrap || !listEl) return;

    const recent = getRecentlyViewed();
    if (recent.length === 0) {
      wrap.classList.add("tm-page-hidden");
      return;
    }

    wrap.classList.remove("tm-page-hidden");
    listEl.innerHTML = "";
    recent.forEach((name) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "p2-recent-chip";
      chip.textContent = name;
      chip.addEventListener("click", () => {
        if (typeof showDetails === "function") showDetails(name);
      });
      listEl.appendChild(chip);
    });
  }

  // Safely enrich showDetails() to add category/hours/duration & track Recently Viewed
  function hookShowDetails() {
    if (typeof window.showDetails !== "function" || window.showDetails.__p2Wrapped) return;
    const origShowDetails = window.showDetails;

    const wrapped = function (name) {
      origShowDetails(name);
      recordRecentlyViewed(name);

      const detailsEl = document.getElementById("details");
      const place = Array.isArray(destinations)
        ? destinations.find((item) => item.name === name)
        : null;
      if (!detailsEl || !place || detailsEl.querySelector(".p2-detail-meta")) return;

      const meta = getPlaceMeta(place);
      const box = document.createElement("div");
      box.className = "p2-detail-meta";
      box.innerHTML = `
        <span class="p2-meta-tag">${safeHtml(meta.category)}</span>
        <span class="p2-meta-tag">Tier: ${safeHtml(meta.budgetTier)}</span>
        <p><strong>Typical Hours:</strong> ${safeHtml(meta.hours)}</p>
        <p><strong>Suggested Time:</strong> ${safeHtml(meta.duration)}</p>
      `;
      detailsEl.appendChild(box);
    };
    wrapped.__p2Wrapped = true;
    window.showDetails = wrapped;
  }

  // Re-apply category filter whenever user types in the Hero search bar
  function hookHeroSearch() {
    const searchEl = document.getElementById("searchInput");
    if (!searchEl || searchEl.dataset.p2Hooked) return;
    searchEl.dataset.p2Hooked = "1";
    searchEl.addEventListener("input", () => {
      setTimeout(applyDestinationFilters, 0);
    });
  }

  // ------------------------------------------------------------
  // 2. Smart Trip Manager — Full CRUD + Duplicate + Statuses
  // ------------------------------------------------------------
  async function loadTrips() {
    try {
      tripsCache = await getAllRecords("trips");
      tripsCache.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch (_) {
      tripsCache = [];
    }
    renderTripsManager();
    populateTripSelectors();
  }

  function statusClass(status) {
    const map = {
      Upcoming: "is-upcoming",
      Ongoing: "is-ongoing",
      Completed: "is-completed",
      Cancelled: "is-cancelled"
    };
    return map[status] || "is-upcoming";
  }

  function renderTripsManager() {
    const listEl = document.getElementById("p2TripsList");
    if (!listEl) return;

    if (tripsCache.length === 0) {
      listEl.innerHTML = '<p class="muted-copy">No saved trips yet. Create your first multi-destination trip above!</p>';
      return;
    }

    listEl.innerHTML = "";
    tripsCache.forEach((trip) => {
      const card = document.createElement("div");
      card.className = "p2-trip-card";

      const spent = expensesCache
        .filter((ex) => ex.tripId === trip.id)
        .reduce((sum, ex) => sum + Number(ex.amount || 0), 0);

      const header = document.createElement("div");
      header.className = "p2-trip-head";
      header.innerHTML = `
        <div>
          <h4>${safeHtml(trip.title)}</h4>
          <p class="muted-copy">${safeHtml(trip.destinations || "No destinations listed")}</p>
        </div>
        <span class="p2-status-badge ${statusClass(trip.status)}">${safeHtml(trip.status || "Upcoming")}</span>
      `;

      const info = document.createElement("div");
      info.className = "p2-trip-meta";
      info.innerHTML = `
        <span>Dates: ${safeHtml(trip.startDate || "TBD")} → ${safeHtml(trip.endDate || "TBD")}</span>
        <span>Budget: ₹${Number(trip.budget || 0).toLocaleString("en-IN")}</span>
        <span>Actual: ₹${spent.toLocaleString("en-IN")}</span>
        ${trip.companions ? `<span>With: ${safeHtml(trip.companions)}</span>` : ""}
      `;

      const notes = trip.notes ? document.createElement("p") : null;
      if (notes) {
        notes.className = "p2-trip-notes";
        notes.textContent = trip.notes;
      }

      const actions = document.createElement("div");
      actions.className = "p2-card-actions";

      const statusSelect = document.createElement("select");
      statusSelect.className = "p2-inline-select";
      statusSelect.setAttribute("aria-label", `Status for ${trip.title}`);
      TRIP_STATUSES.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s;
        if (s === trip.status) opt.selected = true;
        statusSelect.appendChild(opt);
      });
      statusSelect.addEventListener("change", async () => {
        trip.status = statusSelect.value;
        await saveRecord("trips", trip);
        renderTripsManager();
        toast(`"${trip.title}" marked ${trip.status}`);
      });

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEditTrip(trip));

      const dupBtn = document.createElement("button");
      dupBtn.type = "button";
      dupBtn.textContent = "Duplicate";
      dupBtn.addEventListener("click", () => duplicateTrip(trip));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => removeTrip(trip.id, trip.title));

      actions.append(statusSelect, editBtn, dupBtn, delBtn);
      card.append(header, info);
      if (notes) card.appendChild(notes);
      card.appendChild(actions);
      listEl.appendChild(card);
    });
  }

  function startEditTrip(trip) {
    editingTripId = trip.id;
    document.getElementById("p2TripTitle").value = trip.title || "";
    document.getElementById("p2TripDestinations").value = trip.destinations || "";
    document.getElementById("p2TripStart").value = trip.startDate || "";
    document.getElementById("p2TripEnd").value = trip.endDate || "";
    document.getElementById("p2TripBudget").value = trip.budget || "";
    document.getElementById("p2TripStatus").value = trip.status || "Upcoming";
    document.getElementById("p2TripCompanions").value = trip.companions || "";
    document.getElementById("p2TripNotes").value = trip.notes || "";

    const saveBtn = document.getElementById("p2SaveTripBtn");
    const cancelBtn = document.getElementById("p2CancelEditTripBtn");
    if (saveBtn) saveBtn.textContent = "Update Trip";
    if (cancelBtn) cancelBtn.classList.remove("tm-page-hidden");

    document.getElementById("p2TripTitle").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetTripForm() {
    editingTripId = null;
    ["p2TripTitle", "p2TripDestinations", "p2TripStart", "p2TripEnd", "p2TripBudget", "p2TripCompanions", "p2TripNotes"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const statusEl = document.getElementById("p2TripStatus");
    if (statusEl) statusEl.value = "Upcoming";

    const saveBtn = document.getElementById("p2SaveTripBtn");
    const cancelBtn = document.getElementById("p2CancelEditTripBtn");
    if (saveBtn) saveBtn.textContent = "Save Trip";
    if (cancelBtn) cancelBtn.classList.add("tm-page-hidden");
  }

  async function saveTripFromForm() {
    const title = document.getElementById("p2TripTitle").value.trim();
    const dests = document.getElementById("p2TripDestinations").value.trim();
    const startDate = document.getElementById("p2TripStart").value;
    const endDate = document.getElementById("p2TripEnd").value;
    const budget = Number(document.getElementById("p2TripBudget").value || 0);
    const status = document.getElementById("p2TripStatus").value || "Upcoming";
    const companions = document.getElementById("p2TripCompanions").value.trim();
    const notes = document.getElementById("p2TripNotes").value.trim();

    if (!title) {
      toast("Please enter a trip name!");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      toast("End date cannot be earlier than start date!");
      return;
    }
    if (!Number.isFinite(budget) || budget < 0) {
      toast("Please enter a valid non-negative budget!");
      return;
    }

    const record = {
      id: editingTripId || `trip_${Date.now()}`,
      title,
      destinations: dests,
      startDate,
      endDate,
      budget,
      status,
      companions,
      notes,
      createdAt: editingTripId
        ? tripsCache.find((t) => t.id === editingTripId)?.createdAt || Date.now()
        : Date.now()
    };

    await saveRecord("trips", record);
    const wasEdit = Boolean(editingTripId);
    resetTripForm();
    await loadTrips();
    renderExpenseSummaryAndChart();
    toast(wasEdit ? `Updated "${title}"` : `Saved trip "${title}"`);
  }

  async function duplicateTrip(trip) {
    const copy = {
      ...trip,
      id: `trip_${Date.now()}`,
      title: `${trip.title} (Copy)`,
      status: "Upcoming",
      createdAt: Date.now()
    };
    await saveRecord("trips", copy);
    await loadTrips();
    toast(`Duplicated "${trip.title}"`);
  }

  async function removeTrip(id, title) {
    await deleteRecord("trips", id);
    if (editingTripId === id) resetTripForm();
    await loadTrips();
    renderExpenseSummaryAndChart();
    toast(`Deleted "${title}"`);
  }

  function populateTripSelectors() {
    ["p2ExpenseTrip", "p2ExpenseFilterTrip"].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      const firstLabel = id === "p2ExpenseFilterTrip" ? "All Trips" : "General (No specific trip)";
      sel.innerHTML = `<option value="">${firstLabel}</option>`;
      tripsCache.forEach((trip) => {
        const opt = document.createElement("option");
        opt.value = trip.id;
        opt.textContent = trip.title;
        sel.appendChild(opt);
      });
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    });
  }

  // ------------------------------------------------------------
  // 3. Smart Packing Assistant (Merges into existing checklist!)
  // ------------------------------------------------------------
  function generateSmartPackingList() {
    const preset = document.getElementById("p2PackPreset")?.value || "general";
    const savedDates = (() => {
      try { return JSON.parse(localStorage.getItem("travelMateTripDates")); }
      catch (_) { return null; }
    })();
    const days = savedDates?.totalDays || 2;

    const base = [
      "Government ID / Passport",
      "Tickets & Booking Confirmations",
      "Phone Charger & Power Bank",
      "Water Bottle",
      "Basic First-Aid & Personal Meds",
      "Cash & Debit/Credit Cards",
      `${Math.max(2, Math.min(days, 7))}x Pairs of Clothes`
    ];

    const extraByPreset = {
      mountains: ["Warm Jacket / Sweater", "Comfortable Walking Shoes", "Raincoat / Umbrella", "Lip Balm & Moisturizer"],
      beaches: ["Sunscreen (SPF 50)", "Sunglasses & Hat", "Flip-Flops / Sandals", "Quick-Dry Towel"],
      city: ["Day Backpack", "Comfortable Sneakers", "Light Jacket", "Reusable Shopping Bag"],
      general: ["Toiletries Kit", "Light Umbrella", "Comfortable Shoes"]
    };

    const suggested = [...base, ...(extraByPreset[preset] || extraByPreset.general)];

    let items = [];
    try {
      items = JSON.parse(localStorage.getItem("travelMatePacking")) || [];
    } catch (_) {
      items = [];
    }

    let added = 0;
    suggested.forEach((name) => {
      if (!items.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
        items.push({ name, packed: false });
        added += 1;
      }
    });

    localStorage.setItem("travelMatePacking", JSON.stringify(items));
    if (typeof displayPackingList === "function") displayPackingList();
    if (typeof window.updateBentoWidgets === "function") window.updateBentoWidgets();

    toast(added > 0 ? `Added ${added} smart packing items!` : "All recommended items are already in your list!");
  }

  // ------------------------------------------------------------
  // 4. Actual Expense Tracker + Comparison Chart + Bill Splitter
  // ------------------------------------------------------------
  async function loadExpenses() {
    try {
      expensesCache = await getAllRecords("expenses");
      expensesCache.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch (_) {
      expensesCache = [];
    }
    renderExpensesList();
    renderExpenseSummaryAndChart();
    renderTripsManager();
  }

  function getFilteredExpenses() {
    const tripFilter = document.getElementById("p2ExpenseFilterTrip")?.value || "";
    return tripFilter
      ? expensesCache.filter((ex) => ex.tripId === tripFilter)
      : expensesCache;
  }

  async function addExpense() {
    const title = document.getElementById("p2ExpenseTitle").value.trim();
    const amount = Number(document.getElementById("p2ExpenseAmount").value);
    const category = document.getElementById("p2ExpenseCategory").value || "Other";
    const date = document.getElementById("p2ExpenseDate").value || new Date().toISOString().slice(0, 10);
    const paidBy = document.getElementById("p2ExpensePaidBy").value.trim() || "Me";
    const tripId = document.getElementById("p2ExpenseTrip").value || "";

    if (!title) return toast("Enter an expense description!");
    if (!Number.isFinite(amount) || amount <= 0) return toast("Enter a valid positive amount!");

    const record = {
      id: `exp_${Date.now()}`,
      title,
      amount,
      category,
      date,
      paidBy,
      tripId,
      createdAt: Date.now()
    };

    await saveRecord("expenses", record);
    document.getElementById("p2ExpenseTitle").value = "";
    document.getElementById("p2ExpenseAmount").value = "";
    await loadExpenses();
    toast(`Logged ₹${amount.toFixed(0)} for ${title}`);
  }

  async function deleteExpense(id) {
    await deleteRecord("expenses", id);
    await loadExpenses();
    toast("Expense removed");
  }

  function renderExpensesList() {
    const listEl = document.getElementById("p2ExpensesList");
    if (!listEl) return;

    const filtered = getFilteredExpenses();
    if (filtered.length === 0) {
      listEl.innerHTML = '<p class="muted-copy">No expenses logged yet.</p>';
      return;
    }

    listEl.innerHTML = "";
    filtered.forEach((ex) => {
      const row = document.createElement("div");
      row.className = "p2-expense-row";
      const tripTitle = ex.tripId
        ? tripsCache.find((t) => t.id === ex.tripId)?.title || ""
        : "";

      row.innerHTML = `
        <div class="p2-expense-info">
          <strong>${safeHtml(ex.title)}</strong>
          <span>${safeHtml(ex.category)} · ${safeHtml(ex.date)} · Paid by ${safeHtml(ex.paidBy)}${tripTitle ? ` · ${safeHtml(tripTitle)}` : ""}</span>
        </div>
        <div class="p2-expense-right">
          <strong class="p2-amount">₹${Number(ex.amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong>
        </div>
      `;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "p2-del-btn";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", () => deleteExpense(ex.id));

      row.querySelector(".p2-expense-right").appendChild(delBtn);
      listEl.appendChild(row);
    });
  }

  function renderExpenseSummaryAndChart() {
    const summaryEl = document.getElementById("p2ExpenseSummary");
    const chartEl = document.getElementById("p2ExpenseChart");
    const splitEl = document.getElementById("p2SplitResult");
    if (!summaryEl || !chartEl) return;

    const filtered = getFilteredExpenses();
    const tripFilter = document.getElementById("p2ExpenseFilterTrip")?.value || "";
    const actualTotal = filtered.reduce((s, ex) => s + Number(ex.amount || 0), 0);

    let estimatedBudget = 0;
    if (tripFilter) {
      estimatedBudget = Number(tripsCache.find((t) => t.id === tripFilter)?.budget || 0);
    } else {
      try {
        const savedBudget = JSON.parse(localStorage.getItem("travelMateBudget"));
        estimatedBudget = Number(savedBudget?.total || 0);
      } catch (_) {}
    }

    const diff = estimatedBudget - actualTotal;
    const pctUsed = estimatedBudget > 0 ? Math.min(100, Math.round((actualTotal / estimatedBudget) * 100)) : 0;

    summaryEl.innerHTML = `
      <div class="p2-stat-grid">
        <div class="p2-stat-card">
          <span>Actual Spent</span>
          <strong>₹${actualTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong>
        </div>
        <div class="p2-stat-card">
          <span>Estimated Budget</span>
          <strong>₹${estimatedBudget.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong>
        </div>
        <div class="p2-stat-card ${diff < 0 ? "is-over" : "is-under"}">
          <span>${diff < 0 ? "Over Budget" : "Remaining"}</span>
          <strong>₹${Math.abs(diff).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong>
        </div>
      </div>
      ${
        estimatedBudget > 0
          ? `<div class="p2-meter" title="${pctUsed}% of estimated budget used"><span class="${diff < 0 ? "is-over" : ""}" style="width:${pctUsed}%"></span></div>`
          : ""
      }
    `;

    // Category breakdown horizontal bars
    const totalsByCat = {};
    EXPENSE_CATEGORIES.forEach((c) => (totalsByCat[c] = 0));
    filtered.forEach((ex) => {
      const cat = EXPENSE_CATEGORIES.includes(ex.category) ? ex.category : "Other";
      totalsByCat[cat] += Number(ex.amount || 0);
    });

    const maxVal = Math.max(1, ...Object.values(totalsByCat));
    chartEl.innerHTML = EXPENSE_CATEGORIES.map((cat) => {
      const val = totalsByCat[cat];
      const width = val > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;
      return `
        <div class="p2-bar-row">
          <span class="p2-bar-label">${safeHtml(cat)}</span>
          <div class="p2-bar-track"><span style="width:${width}%"></span></div>
          <span class="p2-bar-val">₹${val.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</span>
        </div>
      `;
    }).join("");

    // Group bill splitter
    if (splitEl) renderBillSplit(filtered, splitEl);
  }

  function renderBillSplit(filtered, splitEl) {
    const manualInput = (document.getElementById("p2SplitPeople")?.value || "").trim();
    const paidMap = {};

    filtered.forEach((ex) => {
      const person = (ex.paidBy || "Me").trim();
      paidMap[person] = (paidMap[person] || 0) + Number(ex.amount || 0);
    });

    let people = manualInput
      ? manualInput.split(",").map((p) => p.trim()).filter(Boolean)
      : Object.keys(paidMap);

    people = [...new Set([...people, ...Object.keys(paidMap)])];

    if (filtered.length === 0 || people.length <= 1) {
      splitEl.innerHTML = '<p class="muted-copy">Log expenses paid by 2+ people (or enter names separated by commas) to split bills automatically.</p>';
      return;
    }

    const total = filtered.reduce((s, ex) => s + Number(ex.amount || 0), 0);
    const share = total / people.length;

    const debtors = [];
    const creditors = [];
    people.forEach((p) => {
      const bal = (paidMap[p] || 0) - share;
      if (bal < -0.5) debtors.push({ name: p, amt: -bal });
      else if (bal > 0.5) creditors.push({ name: p, amt: bal });
    });

    const settlements = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amt, creditors[j].amt);
      settlements.push(`<li><strong>${safeHtml(debtors[i].name)}</strong> pays <strong>${safeHtml(creditors[j].name)}</strong> ₹${pay.toFixed(2)}</li>`);
      debtors[i].amt -= pay;
      creditors[j].amt -= pay;
      if (debtors[i].amt <= 0.5) i++;
      if (creditors[j].amt <= 0.5) j++;
    }

    splitEl.innerHTML = `
      <p><strong>Per-person share (${people.length} people):</strong> ₹${share.toFixed(2)}</p>
      ${
        settlements.length
          ? `<ul class="p2-split-list">${settlements.join("")}</ul>`
          : '<p class="muted-copy">All settled up!</p>'
      }
    `;
  }

  function exportExpensesCsv() {
    const filtered = getFilteredExpenses();
    if (filtered.length === 0) return toast("No expenses to export yet!");

    const quote = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Date", "Title", "Category", "Amount (INR)", "Paid By", "Trip"].map(quote).join(",")
    ];

    filtered.forEach((ex) => {
      const tripName = ex.tripId
        ? tripsCache.find((t) => t.id === ex.tripId)?.title || ""
        : "General";
      rows.push([ex.date, ex.title, ex.category, Number(ex.amount).toFixed(2), ex.paidBy, tripName].map(quote).join(","));
    });

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `travelmate-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Expenses exported to CSV!");
  }

  // Expose button handlers
  window.p2SaveTrip = saveTripFromForm;
  window.p2ResetTripForm = resetTripForm;
  window.p2GenerateSmartPacking = generateSmartPackingList;
  window.p2AddExpense = addExpense;
  window.p2ExportExpensesCsv = exportExpensesCsv;
  window.p2RefreshExpenses = () => {
    renderExpensesList();
    renderExpenseSummaryAndChart();
  };

  async function bootPhase2() {
    renderCategoryBar();
    renderRecentlyViewed();
    hookShowDetails();
    hookHeroSearch();

    const dateInput = document.getElementById("p2ExpenseDate");
    if (dateInput && !dateInput.value) dateInput.value = new Date().toISOString().slice(0, 10);

    try {
      await openDatabase();
      await loadTrips();
      await loadExpenses();
    } catch (err) {
      console.error("Phase 2 DB init error:", err);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPhase2);
  } else {
    bootPhase2();
  }
})();