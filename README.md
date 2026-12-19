# 🌍 TravelMate – Offline Tourist Guide

**Your travel companion, even offline.**

TravelMate is a web-based tourist guide designed to help users explore destinations around the world, discover nearby facilities, plan trips and access saved travel information. It combines location services, interactive maps and travel-planning tools with offline data storage to provide a useful travel experience even when internet connectivity is unavailable.

## ✨ Features

### 🌎 Destination Exploration
- Search for tourist destinations worldwide.
- View destination details.
- Discover nearby tourist attractions.
- Display destinations on an interactive map.
- Save searched destination information using IndexedDB.

### 🗺️ Maps, GPS & Navigation
- Interactive maps using Leaflet.
- Detect the user's current location using GPS.
- Live GPS location tracking.
- Get driving directions from the current location.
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
- Use previously saved exchange rates when offline.

### 🌤️ Weather Information
- Search for weather information by location.
- View temperature, feels-like temperature, humidity, wind and precipitation.

### 🌐 Language Translator
- Translate travel-related text into supported languages.
- Supports Tamil, Hindi, Malayalam, Telugu, Kannada, French and Spanish.

### 🗣️ Offline Travel Phrasebook
- Access predefined useful travel phrases.
- Includes basic English, Tamil and Hindi phrases.
- Available offline when the application files are cached.

### ❤️ Favourites
- Add destinations to favourites.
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

## 💾 Offline Support

TravelMate is designed with offline functionality as a major objective.

- Service Workers cache the application files.
- IndexedDB stores destination information and currency rates.
- Local Storage saves favourites, trip plans, budgets, packing lists and travel history.
- Previously saved information can be accessed without an internet connection.
- The offline travel phrasebook works without live translation services.

**Features that currently require an internet connection:**
- Searching for new destinations.
- Loading fresh map tiles.
- Discovering nearby attractions and facilities.
- Fetching live weather information.
- Getting new GPS-based driving routes.
- Live language translation.
- Fetching updated currency exchange rates.

Offline map downloads and complete offline route calculation are planned future improvements.

## 🛠️ Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Maps & Location
- Leaflet.js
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
   git clone https://github.com/mahilniva/TravelMate.git
   ```

2. Open the project folder in Visual Studio Code.
3. Install or enable the Live Server extension.
4. Right-click `index.html`.
5. Select **Open with Live Server**.

## 📂 Project Structure

```text
TravelMate/
│
├── index.html       # Main application structure
├── style.css        # Application styling
├── app.js           # Application functionality
├── database.js      # IndexedDB operations
├── sw.js            # Service Worker and caching
└── README.md        # Project documentation
```

## 📌 Project Status

**Currently under development.**

The main destination exploration, GPS navigation, trip planning, budgeting, favourites, packing checklist, travel history and other travel-assistance features have been implemented.

Further development focuses on:

- Improving complete offline functionality.
- Implementing offline-compatible map support.
- Exploring offline route calculation.
- Developing an installable Progressive Web App (PWA).
- Improving GPS navigation and voice guidance.
- Enhancing the user interface and overall experience.
- Testing performance, reliability and offline behaviour.

## 👩‍💻 Developer

**Mahil Nivasini**

GitHub: https://github.com/mahilniva/TravelMate

---

*TravelMate – Explore more, travel smarter, even offline.*