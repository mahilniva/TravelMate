# 🌍 TravelMate – Offline Tourist Guide

**Your travel companion, even offline.**

TravelMate is a web-based tourist guide designed to help users explore destinations around the world, discover nearby facilities, plan trips, and access saved travel information. It combines location services, interactive maps, and travel-planning tools with offline data storage so essential features remain available even with limited or no internet connectivity.

## 🧭 6-Page Navigation

1. **Explore** – Editorial hero, worldwide destination search, horizontal destination cards, and Destination Details.
2. **Map & GPS** – Interactive Leaflet map with Ooty offline vector map (`ooty.pmtiles`), live GPS tracking, driving directions, nearby attractions, and nearby facilities.
3. **Plan Trip** – Trip date duration calculator, day-wise itinerary planner, and completed travel history.
4. **Budget & Pack** – Trip budget calculator and packing checklist with live progress bar.
5. **Favourites** – Saved favourite destinations with quick links to details and the map.
6. **Tools** – Destination weather, currency converter (with cached rates), language translator, and offline travel phrasebook.

## ✨ Features

### 🌎 Destination Exploration
- Search for tourist destinations worldwide.
- View curated destination details with automatic smooth scrolling.
- Discover nearby tourist attractions with dynamic destination image lookup and built-in offline SVG fallbacks.
- Offline-cached destination photographs (`images/`).
- Save searched destinations locally using IndexedDB (`TravelMateDB` v2).

### 🗺️ Maps, GPS & Navigation
- Interactive maps using Leaflet.js and Protomaps Leaflet.
- Offline vector map support via `ooty.pmtiles` with HTTP byte-range (`206`) caching.
- Live GPS location detection and tracking.
- Driving directions with route distance, estimated travel time, turn-by-turn instructions, and coordinate safety guards.
- Live navigation progress (straight-line remaining distance).

### 📍 Nearby Facilities
- Find nearby restaurants, hotels, hospitals, pharmacies, ATMs, and bus/railway stations.
- View selected facilities directly on the map.

### 💱 Currency Converter
- Convert between INR, USD, EUR, GBP, and JPY.
- Saves exchange rates in IndexedDB for offline reuse.
- Sanity check for `EUR → INR` displayed conversion formatting.

### 🌤️ Weather, Translator & Phrasebook
- Live weather lookups via Open-Meteo.
- Live translation via MyMemory (Tamil, Hindi, Malayalam, Telugu, Kannada, French, Spanish) with response validation and offline phrase fallbacks.
- Built-in offline English, Tamil, and Hindi travel phrasebook.

### ❤️ Favourites, Trip Planner, Budget, Packing & History
- Non-blocking in-page toast notifications.
- Favourites, trip plans, budget (`travelMateBudget`), packing list, and travel history stored in Local Storage.

## 💾 Offline Support

- **Service Worker (`travelmate-v5` & `travelmate-map-tiles-v2`)** caches core app files, destination photos, CDN assets (Leaflet, Protomaps, Google Fonts), OpenStreetMap tiles visited online, and the local `ooty.pmtiles` archive.
- **IndexedDB (`TravelMateDB` v2)** stores destinations and currency rates.
- **Local Storage** saves favourites, trip plans, trip dates, budgets, packing checklists, and travel history.
- **Offline Travel Phrasebook** works without internet once cached.

**Features that require an internet connection:**
- Searching for new destinations via Nominatim.
- Loading fresh online map tiles outside cached areas / Ooty bounds.
- Discovering nearby attractions and facilities (Overpass API).
- Fetching live weather (Open-Meteo).
- Calculating new routes and GPS directions (OSRM).
- Live language translation (MyMemory).
- Fetching updated exchange rates.

## 🛠️ Technologies Used

- **Frontend:** HTML5, CSS3 ("Earthy Luxury" palette), JavaScript
- **Maps & Location:** Leaflet.js, Protomaps Leaflet, PMTiles (`ooty.pmtiles`), OpenStreetMap, Browser Geolocation API, Nominatim, Overpass API, OSRM
- **External APIs:** Open-Meteo, ExchangeRate API, MyMemory Translation API, Wikimedia Commons API
- **Offline Technologies:** Service Worker, Cache Storage, IndexedDB (`TravelMateDB` v2), Local Storage
- **Tools:** VS Code, Live Server, Git, GitHub, GitHub Pages

## 🚀 Live Demo

https://mahilniva.github.io/TravelMate/

## 💻 Run Locally

1. Clone this repository:

```bash
git clone https://github.com/mahilniva/TravelMate.git
cd TravelMate
```

2. Open the folder in **Visual Studio Code**.
3. Start the **Live Server** extension (`http://127.0.0.1:5500/`).

> **Important:** Always run TravelMate through **Live Server** or **GitHub Pages** instead of opening `index.html` via `file://`, so the Service Worker and `ooty.pmtiles` byte-range requests work properly.

## 📁 Project Structure

```text
offlinetouristguide/
├── index.html          # 6-page layout & TravelMate editorial copy
├── style.css           # Earthy Luxury styling, pill nav, cards & toast styles
├── app.js              # Core logic, tab router, offline guards & copy scrubber
├── database.js         # IndexedDB operations (TravelMateDB v2)
├── sw.js               # Service worker (travelmate-v5, travelmate-map-tiles-v2)
├── ooty.pmtiles        # Offline Ooty vector map archive (~1.7 MB)
├── images/             # Hero banner & cached destination photographs
│                       # (Note: taj mahal.jpg uses encodeURI; rename to taj-mahal.jpg later)
└── README.md           # Project documentation