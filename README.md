# 🌍 TravelMate – Offline Tourist Guide

**Your travel companion, even offline.**

TravelMate is a web-based tourist guide designed to help users explore destinations around the world, discover nearby facilities, plan trips, and access saved travel information. It combines location services, interactive maps, and travel-planning tools with offline data storage to provide a smooth travel experience even when internet connectivity is unavailable.

## ✨ Features

### 🌎 Destination Exploration
- Search for tourist destinations worldwide.
- View curated destination details with automatic smooth scrolling.
- Discover nearby tourist attractions.
- Display destinations on an interactive map.
- Offline-cached destination photographs (`images/`) with automatic fallback graphics.
- Save searched destination information using IndexedDB.

### 🗺️ Maps, GPS & Navigation
- Interactive maps using Leaflet.
- Offline vector map support via PMTiles (`ooty.pmtiles` with byte-range caching).
- Detect the user's current location using GPS.
- Live GPS location tracking.
- Get driving directions from the current location with coordinate safety guards.
- View route distance and estimated travel time.
- Turn-by-turn route instructions.
- Live navigation progress tracking.

### 📍 Nearby Facilities
- Find nearby restaurants.
- Discover hotels.
- Locate hospitals and pharmacies.
- Find ATMs and transport facilities.
- View selected facilities on the map.

### 💱 Currency Converter
- Convert between different currencies.
- Save exchange-rate information for later use.
- Sanity checks for `EUR → INR` formatting and cached rates.
- Use previously saved exchange rates when offline.

### 🌤️ Weather Information
- Search for weather information by location.
- View temperature, feels-like temperature, humidity, wind, and precipitation.

### 🌐 Language Translator
- Translate travel-related text into supported languages.
- Supports Tamil, Hindi, Malayalam, Telugu, Kannada, French, and Spanish.
- Includes response validation and offline phrase fallbacks.

### 🗣️ Offline Travel Phrasebook
- Access predefined useful travel phrases.
- Includes basic English, Tamil, and Hindi phrases.
- Available offline when the application files are cached.

### ❤️ Favourites
- Add destinations to favourites with non-blocking toast notifications.
- Automatically scrolls to the saved favourites section when updated.
- View saved favourite destinations.
- Open favourite destinations on the map.
- Remove destinations from favourites.

### 🧳 Trip Planner
- Set trip start and end dates.
- Calculate trip duration.
- Add destinations to specific trip days.
- Edit or remove planned destinations.
- Save the trip plan locally.

### 💰 Trip Budget Calculator
- Calculate accommodation expenses.
- Estimate food expenses.
- Add transportation and other costs.
- Calculate the estimated total trip budget.

### 🎒 Packing Checklist
- Add packing items.
- Mark items as packed.
- Remove items from the checklist.
- Track packing progress.

### 📖 Travel History
- Save completed trips.
- View previous trip details.
- Remove saved travel history.

### 🎨 UI & Experience Polish
- Clean editorial palette (**Warm Ivory** & **Forest Green**).
- Horizontal scrolling for popular destination lists.
- Non-blocking in-page toast notifications instead of browser `alert()` popups.
- Traveler-friendly UI text scrubber that replaces technical jargon with clear wording.

## 💾 Offline Support

TravelMate is designed with offline functionality as a major objective.

- **Service Worker (`travelmate-v4` & `travelmate-map-tiles-v2`)** caches core app files, hero & destination photographs, and the local `ooty.pmtiles` map archive.
- **IndexedDB** stores destination information and currency rates.
- **Local Storage** saves favourites, trip plans, budgets, packing lists, and travel history.
- Previously saved information can be accessed without an internet connection.
- The offline travel phrasebook works without live translation services.

**Features that currently require an internet connection:**
- Searching for new destinations.
- Loading fresh online map tiles for uncached areas.
- Discovering nearby attractions and facilities.
- Fetching live weather information.
- Getting new GPS-based driving routes.
- Live language translation.
- Fetching updated currency exchange rates.

Downloadable destination packs and complete offline route calculation are planned future improvements.

## 🛠️ Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Maps & Location
- Leaflet.js
- PMTiles (offline vector map archive)
- OpenStreetMap
- Browser Geolocation API
- Nominatim API
- Overpass API
- OSRM Routing API

### External APIs
- Open-Meteo API
- ExchangeRate API
- MyMemory Translation API

### Offline Technologies
- IndexedDB
- Local Storage
- Service Workers
- Cache Storage

### Development Tools
- Visual Studio Code
- Git
- GitHub
- GitHub Pages

## 🚀 Live Demo

https://mahilniva.github.io/TravelMate/

## 💻 Run Locally

1. Clone this repository:

   ```bash
   git clone [https://github.com/mahilniva/TravelMate.git](https://github.com/mahilniva/TravelMate.git)
