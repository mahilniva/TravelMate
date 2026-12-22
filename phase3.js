(function initTravelMatePhase3() {
  let photosCache = [];
  let journalCache = [];
  let tripsCache = [];
  let editingJournalId = null;
  let activeSubTab = "photos";

  let visitedMap = null;
  let visitedMarkersGroup = null;
  let visitedResizeObserver = null;

  const KNOWN_COORDS = {
    ooty: [11.4102, 76.6950],
    kodaikanal: [10.2381, 77.4892],
    "mysore palace": [12.3052, 76.6552],
    "taj mahal": [27.1751, 78.0421],
    "eiffel tower": [48.8584, 2.2945],
    colosseum: [41.8902, 12.4922],
    "burj khalifa": [25.1972, 55.2744],
    "tokyo tower": [35.6586, 139.7454],
    "statue of liberty": [40.6892, -74.0445],
    "sydney opera house": [-33.8568, 151.2153]
  };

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

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function getTripTitle(tripId) {
    if (!tripId) return "";
    return tripsCache.find((t) => t.id === tripId)?.title || "";
  }

  // ------------------------------------------------------------
  // Sub-Tab Switcher inside Plan Trip
  // ------------------------------------------------------------
  function switchSubTab(tabName) {
    const allowed = ["photos", "journal", "scrapbook", "map"];
    activeSubTab = allowed.includes(tabName) ? tabName : "photos";

    document.querySelectorAll("#p3SubNav [data-p3-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.p3Tab === activeSubTab);
    });

    document.querySelectorAll("[data-p3-pane]").forEach((pane) => {
      pane.classList.toggle("tm-page-hidden", pane.dataset.p3Pane !== activeSubTab);
    });

    if (activeSubTab === "scrapbook") {
      renderScrapbookTimeline();
    } else if (activeSubTab === "map") {
      setTimeout(ensureAndRenderVisitedMap, 90);
    }
  }

  // ------------------------------------------------------------
  // Shared Data Loading & Stats Bar
  // ------------------------------------------------------------
  async function loadAllPhase3Data() {
    try {
      await openDatabase();
      const [trips, photos, journal] = await Promise.all([
        getAllRecords("trips"),
        getAllRecords("photos"),
        getAllRecords("journalEntries")
      ]);
      tripsCache = (trips || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      photosCache = (photos || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      journalCache = (journal || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch (err) {
      console.error("Phase 3 load error:", err);
    }

    populateTripSelects();
    populateJournalPhotoSelect();
    updateStatsBar();
    renderPhotosGrid();
    renderJournalList();
    renderScrapbookTimeline();
    if (visitedMap) renderVisitedPins();
  }

  function populateTripSelects() {
    const ids = [
      { id: "p3PhotoTrip", first: "No specific trip" },
      { id: "p3PhotoFilterTrip", first: "All Trips" },
      { id: "p3JournalTrip", first: "No specific trip" },
      { id: "p3JournalFilterTrip", first: "All Trips" },
      { id: "p3ScrapbookFilterTrip", first: "All Trips & History" }
    ];

    ids.forEach(({ id, first }) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = `<option value="">${first}</option>`;
      tripsCache.forEach((trip) => {
        const opt = document.createElement("option");
        opt.value = trip.id;
        opt.textContent = trip.title;
        sel.appendChild(opt);
      });
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    });
  }

  function populateJournalPhotoSelect() {
    const sel = document.getElementById("p3JournalPhoto");
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">No photo attached</option>';
    photosCache.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.caption ? `${p.caption} (${p.date || "no date"})` : `Photo (${p.date || p.id})`;
      sel.appendChild(opt);
    });
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  async function updateStatsBar() {
    const pEl = document.getElementById("p3StatPhotos");
    const jEl = document.getElementById("p3StatJournal");
    const tEl = document.getElementById("p3StatTrips");
    const sEl = document.getElementById("p3StorageInfo");

    let historyCount = 0;
    try {
      historyCount = (JSON.parse(localStorage.getItem("travelMateHistory")) || []).length;
    } catch (_) {}

    if (pEl) pEl.textContent = String(photosCache.length);
    if (jEl) jEl.textContent = String(journalCache.length);
    if (tEl) tEl.textContent = String(tripsCache.length + historyCount);

    if (sEl && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        const usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(1);
        const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
        sEl.textContent = `Offline storage: ${usedMb} MB used${quotaMb > 0 ? ` / ${quotaMb} MB` : ""}`;
      } catch (_) {
        sEl.textContent = "Stored locally on this device";
      }
    }
  }

  // ------------------------------------------------------------
  // 1. Photo Memories (Client-side Compression + Lightbox)
  // ------------------------------------------------------------
  function compressImageFile(file, maxWidth = 1000, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image file"));
        img.onload = () => {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadPhotos() {
    const fileInput = document.getElementById("p3PhotoFiles");
    const caption = (document.getElementById("p3PhotoCaption")?.value || "").trim();
    const location = (document.getElementById("p3PhotoLocation")?.value || "").trim();
    const date = document.getElementById("p3PhotoDate")?.value || todayIso();
    const tripId = document.getElementById("p3PhotoTrip")?.value || "";

    const files = Array.from(fileInput?.files || []);
    if (files.length === 0) {
      toast("Please choose one or more photos first!");
      return;
    }

    let savedCount = 0;
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const dataUrl = await compressImageFile(file);
        const record = {
          id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          dataUrl,
          caption: caption || file.name.replace(/\.[^.]+$/, ""),
          location,
          date,
          tripId,
          isCover: photosCache.length === 0 && savedCount === 0,
          createdAt: Date.now() + savedCount
        };
        await saveRecord("photos", record);
        photosCache.unshift(record);
        savedCount += 1;
      } catch (err) {
        console.error("Photo save error:", err);
        if (String(err?.name || err).toLowerCase().includes("quota")) {
          toast("Storage quota reached! Delete older photos to free space.");
          break;
        }
      }
    }

    if (fileInput) fileInput.value = "";
    const capEl = document.getElementById("p3PhotoCaption");
    if (capEl) capEl.value = "";

    populateJournalPhotoSelect();
    updateStatsBar();
    renderPhotosGrid();
    renderScrapbookTimeline();
    toast(savedCount > 0 ? `Saved ${savedCount} photo${savedCount === 1 ? "" : "s"} offline!` : "No valid images could be saved.");
  }

  async function setPhotoAsCover(photoId) {
    const target = photosCache.find((p) => p.id === photoId);
    if (!target) return;

    for (const p of photosCache) {
      const sameGroup = (p.tripId || "") === (target.tripId || "");
      if (sameGroup && p.isCover !== (p.id === photoId)) {
        p.isCover = p.id === photoId;
        await saveRecord("photos", p);
      }
    }
    target.isCover = true;
    await saveRecord("photos", target);
    renderPhotosGrid();
    renderScrapbookTimeline();
    toast("Cover photo updated!");
  }

  async function editPhotoCaption(photoId) {
    const target = photosCache.find((p) => p.id === photoId);
    if (!target) return;
    const nextCaption = prompt("Edit photo caption:", target.caption || "");
    if (nextCaption === null) return;
    const nextLoc = prompt("Edit location tag:", target.location || "");
    target.caption = nextCaption.trim();
    if (nextLoc !== null) target.location = nextLoc.trim();
    await saveRecord("photos", target);
    populateJournalPhotoSelect();
    renderPhotosGrid();
    renderScrapbookTimeline();
    toast("Photo details updated!");
  }

  async function deletePhoto(photoId) {
    await deleteRecord("photos", photoId);
    photosCache = photosCache.filter((p) => p.id !== photoId);
    populateJournalPhotoSelect();
    updateStatsBar();
    renderPhotosGrid();
    renderScrapbookTimeline();
    toast("Photo removed");
  }

  function openLightbox(photo) {
    const modal = document.getElementById("p3Lightbox");
    const img = document.getElementById("p3LightboxImg");
    const meta = document.getElementById("p3LightboxMeta");
    if (!modal || !img || !meta) return;

    img.src = photo.dataUrl;
    img.alt = photo.caption || "Travel memory";
    const tripTitle = getTripTitle(photo.tripId);
    meta.innerHTML = `
      <strong>${safeHtml(photo.caption || "Travel Memory")}</strong>
      <span>${safeHtml(photo.date || "")}${photo.location ? ` · ${safeHtml(photo.location)}` : ""}${tripTitle ? ` · ${safeHtml(tripTitle)}` : ""}</span>
    `;
    modal.classList.remove("tm-page-hidden");
  }

  function closeLightbox() {
    const modal = document.getElementById("p3Lightbox");
    if (modal) modal.classList.add("tm-page-hidden");
  }

  function renderPhotosGrid() {
    const grid = document.getElementById("p3PhotosGrid");
    if (!grid) return;

    const filterTrip = document.getElementById("p3PhotoFilterTrip")?.value || "";
    const list = filterTrip ? photosCache.filter((p) => p.tripId === filterTrip) : photosCache;

    if (list.length === 0) {
      grid.innerHTML = '<p class="muted-copy">No photos saved yet. Upload memories above to store them offline!</p>';
      return;
    }

    grid.innerHTML = "";
    list.forEach((photo) => {
      const card = document.createElement("div");
      card.className = "p3-photo-card" + (photo.isCover ? " is-cover" : "");

      const img = document.createElement("img");
      img.src = photo.dataUrl;
      img.alt = photo.caption || "Travel photo";
      img.loading = "lazy";
      img.addEventListener("click", () => openLightbox(photo));

      const body = document.createElement("div");
      body.className = "p3-photo-body";
      const tripTitle = getTripTitle(photo.tripId);
      body.innerHTML = `
        ${photo.isCover ? '<span class="p3-cover-badge">Cover Photo</span>' : ""}
        <strong>${safeHtml(photo.caption || "Untitled Memory")}</strong>
        <span class="p3-meta-line">${safeHtml(photo.date || "")}${photo.location ? ` · ${safeHtml(photo.location)}` : ""}${tripTitle ? ` · ${safeHtml(tripTitle)}` : ""}</span>
      `;

      const actions = document.createElement("div");
      actions.className = "p2-card-actions";

      const coverBtn = document.createElement("button");
      coverBtn.type = "button";
      coverBtn.textContent = photo.isCover ? "Cover" : "Set Cover";
      coverBtn.addEventListener("click", () => setPhotoAsCover(photo.id));

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => editPhotoCaption(photo.id));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deletePhoto(photo.id));

      actions.append(coverBtn, editBtn, delBtn);
      body.appendChild(actions);
      card.append(img, body);
      grid.appendChild(card);
    });
  }

  // ------------------------------------------------------------
  // 2. Personal Travel Journal
  // ------------------------------------------------------------
  function resetJournalForm() {
    editingJournalId = null;
    ["p3JournalTitle", "p3JournalLocation", "p3JournalBody"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const dateEl = document.getElementById("p3JournalDate");
    if (dateEl) dateEl.value = todayIso();
    const rateEl = document.getElementById("p3JournalRating");
    if (rateEl) rateEl.value = "5";
    const tripEl = document.getElementById("p3JournalTrip");
    if (tripEl) tripEl.value = "";
    const photoEl = document.getElementById("p3JournalPhoto");
    if (photoEl) photoEl.value = "";

    const saveBtn = document.getElementById("p3SaveJournalBtn");
    const cancelBtn = document.getElementById("p3CancelJournalBtn");
    if (saveBtn) saveBtn.textContent = "Save Entry";
    if (cancelBtn) cancelBtn.classList.add("tm-page-hidden");
  }

  function startEditJournal(entry) {
    editingJournalId = entry.id;
    document.getElementById("p3JournalTitle").value = entry.title || "";
    document.getElementById("p3JournalDate").value = entry.date || todayIso();
    document.getElementById("p3JournalLocation").value = entry.location || "";
    document.getElementById("p3JournalRating").value = String(entry.rating || 5);
    document.getElementById("p3JournalTrip").value = entry.tripId || "";
    document.getElementById("p3JournalPhoto").value = entry.photoId || "";
    document.getElementById("p3JournalBody").value = entry.body || "";

    const saveBtn = document.getElementById("p3SaveJournalBtn");
    const cancelBtn = document.getElementById("p3CancelJournalBtn");
    if (saveBtn) saveBtn.textContent = "Update Entry";
    if (cancelBtn) cancelBtn.classList.remove("tm-page-hidden");

    document.getElementById("p3JournalTitle").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function saveJournalEntry() {
    const title = document.getElementById("p3JournalTitle").value.trim();
    const date = document.getElementById("p3JournalDate").value || todayIso();
    const location = document.getElementById("p3JournalLocation").value.trim();
    const rating = Math.min(5, Math.max(1, Number(document.getElementById("p3JournalRating").value || 5)));
    const tripId = document.getElementById("p3JournalTrip").value || "";
    const photoId = document.getElementById("p3JournalPhoto").value || "";
    const body = document.getElementById("p3JournalBody").value.trim();

    if (!title || !body) {
      toast("Please add both a title and diary entry!");
      return;
    }

    const existing = editingJournalId ? journalCache.find((e) => e.id === editingJournalId) : null;
    const record = {
      id: editingJournalId || `jrnl_${Date.now()}`,
      title,
      date,
      location,
      rating,
      tripId,
      photoId,
      body,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now()
    };

    await saveRecord("journalEntries", record);
    const idx = journalCache.findIndex((e) => e.id === record.id);
    if (idx >= 0) journalCache[idx] = record;
    else journalCache.unshift(record);

    resetJournalForm();
    updateStatsBar();
    renderJournalList();
    renderScrapbookTimeline();
    toast(existing ? "Journal entry updated!" : "Journal entry saved offline!");
  }

  async function deleteJournalEntry(id) {
    await deleteRecord("journalEntries", id);
    journalCache = journalCache.filter((e) => e.id !== id);
    if (editingJournalId === id) resetJournalForm();
    updateStatsBar();
    renderJournalList();
    renderScrapbookTimeline();
    toast("Journal entry deleted");
  }

  function renderJournalList() {
    const listEl = document.getElementById("p3JournalList");
    if (!listEl) return;

    const query = (document.getElementById("p3JournalSearch")?.value || "").trim().toLowerCase();
    const filterTrip = document.getElementById("p3JournalFilterTrip")?.value || "";

    const filtered = journalCache.filter((entry) => {
      const matchTrip = !filterTrip || entry.tripId === filterTrip;
      const matchQuery =
        !query ||
        (entry.title || "").toLowerCase().includes(query) ||
        (entry.location || "").toLowerCase().includes(query) ||
        (entry.body || "").toLowerCase().includes(query);
      return matchTrip && matchQuery;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<p class="muted-copy">No journal entries match yet. Write your first memory above!</p>';
      return;
    }

    listEl.innerHTML = "";
    filtered.forEach((entry) => {
      const card = document.createElement("div");
      card.className = "p3-journal-card";

      const attachedPhoto = entry.photoId
        ? photosCache.find((p) => p.id === entry.photoId)
        : null;
      const tripTitle = getTripTitle(entry.tripId);
      const stars = "★".repeat(entry.rating || 5) + "☆".repeat(5 - (entry.rating || 5));

      card.innerHTML = `
        <div class="p2-trip-head">
          <div>
            <h4>${safeHtml(entry.title)}</h4>
            <span class="p3-meta-line">${safeHtml(entry.date || "")}${entry.location ? ` · ${safeHtml(entry.location)}` : ""}${tripTitle ? ` · ${safeHtml(tripTitle)}` : ""}</span>
          </div>
          <span class="p3-stars" aria-label="${entry.rating || 5} out of 5 stars">${stars}</span>
        </div>
        ${attachedPhoto ? `<img class="p3-journal-thumb" src="${attachedPhoto.dataUrl}" alt="${safeHtml(attachedPhoto.caption || entry.title)}" />` : ""}
        <p class="p3-journal-body">${safeHtml(entry.body)}</p>
      `;

      const actions = document.createElement("div");
      actions.className = "p2-card-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEditJournal(entry));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteJournalEntry(entry.id));

      actions.append(editBtn, delBtn);
      card.appendChild(actions);
      listEl.appendChild(card);
    });
  }

  // ------------------------------------------------------------
  // 3. Digital Scrapbook, Journey Timeline, PDF Export & Share
  // ------------------------------------------------------------
  function getTimelineItems(filterTrip = "") {
    const events = [];

    photosCache
      .filter((p) => !filterTrip || p.tripId === filterTrip)
      .forEach((p) => {
        events.push({
          type: "photo",
          date: p.date || "",
          sortTs: p.createdAt || 0,
          data: p
        });
      });

    journalCache
      .filter((j) => !filterTrip || j.tripId === filterTrip)
      .forEach((j) => {
        events.push({
          type: "journal",
          date: j.date || "",
          sortTs: j.createdAt || 0,
          data: j
        });
      });

    if (!filterTrip) {
      try {
        const history = JSON.parse(localStorage.getItem("travelMateHistory")) || [];
        history.forEach((h) => {
          events.push({
            type: "trip",
            date: h.endDate || h.startDate || "",
            sortTs: h.id || 0,
            data: h
          });
        });
      } catch (_) {}
    }

    events.sort((a, b) => {
      if (b.date !== a.date) return (b.date || "").localeCompare(a.date || "");
      return b.sortTs - a.sortTs;
    });

    return events;
  }

  function renderScrapbookTimeline() {
    const container = document.getElementById("p3ScrapbookView");
    if (!container) return;

    const filterTrip = document.getElementById("p3ScrapbookFilterTrip")?.value || "";
    const events = getTimelineItems(filterTrip);

    if (events.length === 0) {
      container.innerHTML = '<p class="muted-copy">Your scrapbook timeline is empty. Add photos, write a journal entry, or complete a trip to see it come alive!</p>';
      return;
    }

    const coverPhoto =
      photosCache.find((p) => (!filterTrip || p.tripId === filterTrip) && p.isCover) ||
      photosCache.find((p) => !filterTrip || p.tripId === filterTrip);

    const headerTitle = filterTrip
      ? getTripTitle(filterTrip) || "Trip Scrapbook"
      : "My Travel Scrapbook";

    const coverHtml = `
      <div class="p3-scrapbook-cover ${coverPhoto ? "has-img" : ""}" ${coverPhoto ? `style="background-image:linear-gradient(to top, rgba(14,26,20,0.86), rgba(14,26,20,0.28)), url('${coverPhoto.dataUrl}')"` : ""}>
        <span class="p3-cover-kicker">DIGITAL SCRAPBOOK</span>
        <h3>${safeHtml(headerTitle)}</h3>
        <p>${events.filter((e) => e.type === "photo").length} photos · ${events.filter((e) => e.type === "journal").length} journal notes</p>
      </div>
    `;

    const itemsHtml = events
      .map((ev) => {
        if (ev.type === "photo") {
          const p = ev.data;
          return `
            <div class="p3-timeline-item">
              <div class="p3-tl-dot is-photo"></div>
              <div class="p3-tl-card">
                <span class="p3-tl-date">${safeHtml(ev.date || "Undated")} · Photo</span>
                <img src="${p.dataUrl}" alt="${safeHtml(p.caption || "Photo")}" class="p3-tl-img" />
                <strong>${safeHtml(p.caption || "Travel Memory")}</strong>
                ${p.location ? `<span class="p3-meta-line">${safeHtml(p.location)}</span>` : ""}
              </div>
            </div>
          `;
        }
        if (ev.type === "journal") {
          const j = ev.data;
          return `
            <div class="p3-timeline-item">
              <div class="p3-tl-dot is-journal"></div>
              <div class="p3-tl-card">
                <span class="p3-tl-date">${safeHtml(ev.date || "Undated")} · Journal · ${"★".repeat(j.rating || 5)}</span>
                <strong>${safeHtml(j.title)}</strong>
                ${j.location ? `<span class="p3-meta-line">${safeHtml(j.location)}</span>` : ""}
                <p>${safeHtml(j.body)}</p>
              </div>
            </div>
          `;
        }
        const h = ev.data;
        const stops = (h.destinations || []).map((d) => d.name).join(", ");
        return `
          <div class="p3-timeline-item">
            <div class="p3-tl-dot is-trip"></div>
            <div class="p3-tl-card">
              <span class="p3-tl-date">${safeHtml(h.startDate)} → ${safeHtml(h.endDate)} · Completed Trip</span>
              <strong>${h.totalDays}-Day Journey</strong>
              <p>${safeHtml(stops || "Saved trip")}</p>
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `${coverHtml}<div class="p3-timeline">${itemsHtml}</div>`;
  }

  function exportScrapbookPdf() {
    const filterTrip = document.getElementById("p3ScrapbookFilterTrip")?.value || "";
    const events = getTimelineItems(filterTrip);
    if (events.length === 0) return toast("Add photos or journal entries before exporting!");

    const win = window.open("", "_blank", "width=920,height=720");
    if (!win) {
      toast("Pop-up blocked! Allow pop-ups to print/save your PDF album.");
      return;
    }

    const title = filterTrip ? getTripTitle(filterTrip) : "TravelMate Scrapbook";
    const cardsHtml = events
      .map((ev) => {
        if (ev.type === "photo") {
          const p = ev.data;
          return `<div class="card"><img src="${p.dataUrl}" alt="" /><h3>${safeHtml(p.caption || "Memory")}</h3><p class="meta">${safeHtml(p.date || "")} ${p.location ? "· " + safeHtml(p.location) : ""}</p></div>`;
        }
        if (ev.type === "journal") {
          const j = ev.data;
          return `<div class="card"><h3>${safeHtml(j.title)} (${"★".repeat(j.rating || 5)})</h3><p class="meta">${safeHtml(j.date || "")} ${j.location ? "· " + safeHtml(j.location) : ""}</p><p>${safeHtml(j.body)}</p></div>`;
        }
        const h = ev.data;
        return `<div class="card"><h3>Completed Trip (${h.totalDays} days)</h3><p class="meta">${safeHtml(h.startDate)} to ${safeHtml(h.endDate)}</p><p>${safeHtml((h.destinations || []).map((d) => d.name).join(", "))}</p></div>`;
      })
      .join("");

    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${safeHtml(title)}</title>
  <style>
    body { font-family: Georgia, serif; color: #1B211E; margin: 28px; background: #fff; }
    h1 { color: #1B4D38; margin-bottom: 4px; }
    .sub { font-family: sans-serif; color: #5B645E; font-size: 13px; margin-bottom: 24px; }
    .card { border: 1px solid #ddd; border-radius: 12px; padding: 14px; margin-bottom: 16px; page-break-inside: avoid; }
    .card img { width: 100%; max-height: 360px; object-fit: cover; border-radius: 8px; margin-bottom: 10px; }
    .card h3 { margin: 0 0 4px; }
    .meta { font-family: sans-serif; font-size: 12px; color: #666; margin: 0 0 8px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()" style="padding:8px 16px;margin-bottom:16px;cursor:pointer;">Save as PDF / Print</button>
  <h1>${safeHtml(title)}</h1>
  <p class="sub">Created with TravelMate – Offline Tourist Guide · ${new Date().toLocaleDateString()}</p>
  ${cardsHtml}
</body>
</html>`);
    win.document.close();
    setTimeout(() => win.print(), 400);
  }

  async function shareScrapbookSummary() {
    const filterTrip = document.getElementById("p3ScrapbookFilterTrip")?.value || "";
    const title = filterTrip ? getTripTitle(filterTrip) : "My TravelMate Memories";
    const text = `${title}\n${photosCache.length} photos · ${journalCache.length} journal entries · ${tripsCache.length} saved trips\nCreated with TravelMate.`;

    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch (_) {}
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      toast("Scrapbook summary copied to clipboard!");
    } else {
      toast(text);
    }
  }

  // ------------------------------------------------------------
  // 4. My Travel Map (Visited Destinations Global Map)
  // ------------------------------------------------------------
  function getVisitedPlaceNames() {
    const names = new Set();

    try {
      const history = JSON.parse(localStorage.getItem("travelMateHistory")) || [];
      history.forEach((h) => (h.destinations || []).forEach((d) => d.name && names.add(d.name.trim())));
    } catch (_) {}

    tripsCache
      .filter((t) => t.status === "Completed")
      .forEach((t) => {
        (t.destinations || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((n) => names.add(n));
      });

    photosCache.forEach((p) => { if (p.location) names.add(p.location.trim()); });
    journalCache.forEach((j) => { if (j.location) names.add(j.location.trim()); });

    try {
      const favs = JSON.parse(localStorage.getItem("travelMateFavourites")) || [];
      favs.forEach((f) => f && names.add(f.trim()));
    } catch (_) {}

    return [...names];
  }

  function getCachedCoords() {
    try { return JSON.parse(localStorage.getItem("travelMateVisitedCoords")) || {}; }
    catch (_) { return {}; }
  }

  function saveCachedCoords(mapObj) {
    try { localStorage.setItem("travelMateVisitedCoords", JSON.stringify(mapObj)); }
    catch (_) {}
  }

  async function resolveCoordsForPlace(name) {
    const key = name.toLowerCase().trim().split(",")[0].trim();
    if (KNOWN_COORDS[key]) return KNOWN_COORDS[key];

    if (typeof destinations !== "undefined" && Array.isArray(destinations)) {
      const match = destinations.find(
        (d) => (d.name || "").toLowerCase().trim().split(",")[0].trim() === key
      );
      if (match?.coordinates?.length === 2 && Number.isFinite(Number(match.coordinates[0]))) {
        return [Number(match.coordinates[0]), Number(match.coordinates[1])];
      }
    }

    const cache = getCachedCoords();
    if (cache[key]) return cache[key];

    if (!navigator.onLine) return null;

    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(name)}`
      );
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data?.[0]) {
        const coords = [Number(data[0].lat), Number(data[0].lon)];
        if (Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
          cache[key] = coords;
          saveCachedCoords(cache);
          return coords;
        }
      }
    } catch (_) {}
    return null;
  }

  function ensureAndRenderVisitedMap() {
    const el = document.getElementById("p3VisitedMap");
    if (!el || !window.L) return;

    if (!visitedMap) {
      visitedMap = L.map("p3VisitedMap", { center: [20, 0], zoom: 2 });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        crossOrigin: true,
        className: "osm-world-tiles",
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(visitedMap);
      visitedMarkersGroup = L.layerGroup().addTo(visitedMap);

      if (window.ResizeObserver) {
        visitedResizeObserver = new ResizeObserver(() => {
          if (visitedMap && el.offsetWidth > 0 && el.offsetHeight > 0) {
            visitedMap.invalidateSize();
          }
        });
        visitedResizeObserver.observe(el);
      }
    }

    visitedMap.invalidateSize();
    renderVisitedPins();
  }

  async function renderVisitedPins() {
    if (!visitedMap || !visitedMarkersGroup) return;
    visitedMarkersGroup.clearLayers();

    const names = getVisitedPlaceNames();
    const countEl = document.getElementById("p3VisitedCount");
    const statusEl = document.getElementById("p3VisitedStatus");

    if (names.length === 0) {
      if (countEl) countEl.textContent = "0 Visited Pins";
      if (statusEl) statusEl.textContent = "Tag locations in photos, journal entries, completed trips, or favourites to pin them here.";
      return;
    }

    if (statusEl) statusEl.textContent = `Plotting ${names.length} place${names.length === 1 ? "" : "s"}...`;

    const bounds = [];
    for (const name of names.slice(0, 25)) {
      const coords = await resolveCoordsForPlace(name);
      if (!coords) continue;
      L.marker(coords)
        .addTo(visitedMarkersGroup)
        .bindPopup(`<b>${safeHtml(name)}</b><br>Visited / Saved Place`);
      bounds.push(coords);
    }

    if (countEl) countEl.textContent = `${bounds.length} Visited Pin${bounds.length === 1 ? "" : "s"}`;
    if (bounds.length > 0) {
      visitedMap.fitBounds(bounds, { padding: [32, 32], maxZoom: 12 });
      if (statusEl) statusEl.textContent = `Showing ${bounds.length} pinned place${bounds.length === 1 ? "" : "s"} across your journeys.`;
    } else if (statusEl) {
      statusEl.textContent = navigator.onLine
        ? "Could not resolve coordinates for saved places yet."
        : "Offline · Previously cached places will appear here.";
    }
  }

  // Expose public handlers
  window.p3SwitchSubTab = switchSubTab;
  window.p3UploadPhotos = uploadPhotos;
  window.p3RenderPhotos = renderPhotosGrid;
  window.p3CloseLightbox = closeLightbox;
  window.p3SaveJournal = saveJournalEntry;
  window.p3ResetJournal = resetJournalForm;
  window.p3RenderJournal = renderJournalList;
  window.p3RenderScrapbook = renderScrapbookTimeline;
  window.p3ExportScrapbookPdf = exportScrapbookPdf;
  window.p3ShareScrapbook = shareScrapbookSummary;
  window.p3RefreshAll = loadAllPhase3Data;

  function bootPhase3() {
    const pDate = document.getElementById("p3PhotoDate");
    const jDate = document.getElementById("p3JournalDate");
    if (pDate && !pDate.value) pDate.value = todayIso();
    if (jDate && !jDate.value) jDate.value = todayIso();

    loadAllPhase3Data();

   // Refresh data & visited map whenever user opens Memories tab
    document.addEventListener("click", (e) => {
      if (e.target.closest('[data-tm-tab="memories"]')) {
        setTimeout(() => {
          loadAllPhase3Data();
          if (activeSubTab === "map") ensureAndRenderVisitedMap();
        }, 120);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPhase3);
  } else {
    bootPhase3();
  }
})();