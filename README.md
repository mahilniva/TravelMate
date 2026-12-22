# 🌍 TravelMate – Offline Tourist Guide

**Your travel companion, even offline.**

TravelMate is an offline-first Progressive Web Application (PWA) that combines worldwide destination discovery, interactive global & offline maps, GPS navigation, smart trip planning, expense tracking & bill splitting, photo memories, a personal travel journal, safety essentials, and travel utilities in a floating Bento dashboard with Light and Dark themes.

## 🚀 Live Demo

https://mahilniva.github.io/TravelMate/

## 🧭 6-Page Navigation

Responsive floating glass pill bar on desktop (`>1080px`) and floating frosted-glass bottom dock on tablet/mobile (`≤1080px`):

1. **Explore** – Floating hero, live 9-tile Bento dashboard, worldwide search, 9 category filter pills, Recently Viewed strip, horizontal destination cards, and enriched Destination Details.
2. **Map & GPS** – Worldwide OpenStreetMap layer + scoped Ooty offline vector map (`ooty.pmtiles`), layer switcher, auto-geocode fallback, live GPS tracking, driving route polylines, turn-by-turn directions, nearby attractions & facilities.
3. **Plan Trip** – Day-wise itinerary planner, Travel History, **Saved Trips Manager** (full CRUD, duplicate, status badges), **Photos & Memories** (compressed offline storage + lightbox), **Personal Travel Journal**, **Digital Scrapbook & Timeline** (PDF print/export + share), and **My Travel Map** (visited pins).
4. **Budget & Pack** – Trip budget calculator, packing checklist + progress bar, **Smart Packing Assistant** (climate/type presets + documents), **Expense Tracker** (Estimated vs. Actual, category bar chart, **Group Bill Splitter**, CSV export).
5. **Favourites** – Saved destinations, **Smart Travel Assistant** (rule-based day-wise itinerary generator), **Travel Statistics & Trip Cost Insights**, **8 Achievement Badges**, **Profile & Preferences**, and **Full JSON Backup / Restore**.
6. **Tools** – Live weather, currency converter (cached offline rates), upgraded translator (From/To swap, Copy/Speak/Clear, 22-phrase offline dictionary + cache), EN/TA/HI offline phrasebook, **Emergency & Travel Safety Hub** (consent-gated medical card, contacts, location share), **World Clock**, **Distance/Temp Converters**, **Sunrise/Sunset**, and **Offline Storage / PWA Manager**.

## 🎨 Design System

* **Style:** Compact Floating Apple-Style Bento UI with squircle cards, frosted glass navigation, tabular numerals, and non-blocking glass toast notifications.
* **Themes:** Persistent **Light & Dark themes** (`travelMateTheme`) with anti-flash `<head>` boot, themed Leaflet controls/popups, native Protomaps `light`/`dark` vector flavor, and high-contrast inputs/autofill.
* **Typography:** Playfair Display (headings) & DM Sans (body).

## 💾 Offline-First Architecture

| Storage Layer | What It Stores |
|---|---|
| **Service Worker (`travelmate-v13`)** | App shell (`index.html`, `style.css`, `app.js`, `phase2–5.js`, `database.js`, `manifest.json`), icons, destination photos, and static CDN assets (Leaflet, Protomaps, Google Fonts) |
| **Map Cache (`travelmate-map-tiles-v2`)** | `ooty.pmtiles` (~1.7 MB vector archive served via HTTP `206` byte-range requests) + visited OpenStreetMap tiles |
| **IndexedDB (`TravelMateDB` v3)** | 6 stores: `destinations`, `currencyRates`, `trips`, `expenses`, `journalEntries`, `photos` |
| **Local Storage** | Favourites, day-wise itinerary, dates, budget, packing, history, recent views, cached translations, emergency contacts, consent-gated medical card, profile, theme |

### Online vs. Offline Honesty
* **Works Offline:** App UI, Light/Dark themes, Bento dashboard, saved destinations & photos, `ooty.pmtiles` (Ooty bounds `11.30–11.55°N, 76.55–76.85°E`), cached map tiles, saved trips/expenses/bill splitter/CSV export, photo memories, journal, scrapbook/PDF print, phrasebook, 22-phrase offline dictionary + cached translations, cached currency rates, safety hub, world clock, unit converters, rule-based itinerary generator, stats, badges, and JSON backup/restore.
* **Requires Internet:** New destination searches/geocoding, fresh OSM tiles outside cached/Ooty bounds, live POIs/attractions/facilities (Overpass), live weather & sunrise/sunset (Open-Meteo), new driving routes (OSRM), live translation (MyMemory), and fresh exchange rates.

## 🛠️ Technologies Used

* **Frontend:** HTML5, CSS3, Vanilla JavaScript (modular `phase2.js` – `phase5.js`)
* **Maps & Navigation:** Leaflet.js, Protomaps Leaflet, PMTiles (`ooty.pmtiles`), OpenStreetMap, Nominatim, OSRM, Browser Geolocation API
* **APIs:** Overpass API (3 mirrors), Open-Meteo, ExchangeRate API, MyMemory Translation API, Wikimedia Commons API
* **Offline & PWA:** Service Worker, Cache API, IndexedDB v3, Local Storage, Web App Manifest (`manifest.json`), Canvas compression, Web Share & Web Speech APIs
* **Tools:** Visual Studio Code, Live Server, Git, GitHub, GitHub Pages

## 💻 Run Locally

```bash
git clone https://github.com/mahilniva/TravelMate.git
cd TravelMate
```

1. Open the folder in **Visual Studio Code**.
2. Start the **Live Server** extension (`http://127.0.0.1:5500/`).

> **Important:** Always run TravelMate via **Live Server** or **GitHub Pages**—not `file://`—so the Service Worker and `ooty.pmtiles` byte-range requests work properly.

## 📁 Project Structure

```text
offlinetouristguide/
├── index.html          # 6-page layout, Bento grid, mobile dock & module hubs
├── style.css           # Light/Dark tokens, Bento UI, dock & Phases 1–5 styles
├── app.js              # Core router, theme, global/Ooty map, GPS, translator & guards
├── database.js         # IndexedDB setup (TravelMateDB v3: 6 object stores)
├── phase2.js           # Categories, Recently Viewed, Trip CRUD, Smart Pack & Expenses
├── phase3.js           # Photo memories, Journal, Scrapbook/Timeline, PDF & Visited Map
├── phase4.js           # Safety Hub, World Clock, Converters, Sun Times & PWA Manager
├── phase5.js           # Smart Assistant, Stats, Cost Insights, Badges & JSON Backup
├── sw.js               # Service worker (travelmate-v13, travelmate-map-tiles-v2)
├── manifest.json       # Installable PWA web app manifest
├── ooty.pmtiles        # Offline Ooty vector map archive (~1.7 MB)
├── icons/              # PWA icons (icon-192.png, icon-512.png)
├── images/             # Hero & cached destination photographs
└── README.md           # Project documentation
```