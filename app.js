const DESTINATION_IMAGES = {
  ooty: "./images/ooty.jpg",
  ambur: "./images/ambur.jpg",
  coonoor: "./images/coonoor.jpg",
  erode: "./images/erode.jpg",
  "taj mahal": "./images/taj-mahal.jpg",
  "burj khalifa": "./images/burj-khalifa.jpg",
  colosseum: "./images/colosseum.jpg",
  "eiffel tower": "./images/eiffel-tower.jpg"
};

function getDestinationImage(placeName = "", category = "") {
  const key = String(placeName).trim().toLowerCase();
  if (DESTINATION_IMAGES[key]) return DESTINATION_IMAGES[key];

  const text = `${placeName} ${category}`.toLowerCase();
  if (text.includes("hill") || text.includes("mountain") || text.includes("nilgiri")) {
    return "./images/fallback-hills.jpg";
  }
  if (text.includes("beach") || text.includes("coast") || text.includes("island")) {
    return "./images/fallback-coast.jpg";
  }
  if (
    text.includes("heritage") ||
    text.includes("fort") ||
    text.includes("temple") ||
    text.includes("monument") ||
    text.includes("palace")
  ) {
    return "./images/fallback-heritage.jpg";
  }
  return "./images/fallback.jpg";
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeJsArg(value = "") {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, " ");
}

function handleCardImageError(imgEl, placeName = "") {
  if (!imgEl || imgEl.dataset.fallbackApplied === "1") return;

  if (!imgEl.src.endsWith("/images/fallback.jpg") && !imgEl.dataset.triedFallback) {
    imgEl.dataset.triedFallback = "1";
    imgEl.src = "./images/fallback.jpg";
    return;
  }

  imgEl.dataset.fallbackApplied = "1";
  const initials = String(placeName)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0] || "")
    .join("")
    .toUpperCase() || "TM";

  const fallbackBox = document.createElement("div");
  fallbackBox.className = "card-media card-media-fallback";
  fallbackBox.setAttribute("aria-hidden", "true");
  fallbackBox.textContent = initials;
  imgEl.replaceWith(fallbackBox);
}
let destinations = [];

// Connect HTML elements
const destinationList = document.getElementById("destinationList");
const searchInput = document.getElementById("searchInput");
const details = document.getElementById("details");

// Initial destination information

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


// Display destination cards

function displayDestinations(places) {
    destinationList.innerHTML = "";

    if (places.length === 0) {
        destinationList.innerHTML = "<p>No destinations found.</p>";
        return;
    }

    places.forEach(place => {
        const card = document.createElement("div");
        card.className = "destination-card";

        card.innerHTML = `
            <h3>${place.name}</h3>
            <p><strong>Location:</strong> ${place.country}</p>
            <p>${place.description}</p>
            <button onclick="showDetails('${place.name}')">
                View Details
            </button>
            <button onclick="showOnMap('${place.name}')">
                View on Map
            </button>
            <button onclick="addToFavourites('${place.name}')">
    ❤️ Add to Favourites
</button>
        `;

        destinationList.appendChild(card);
    });
}


// Display selected destination details
function showDetails(name) {
    const place = destinations.find(item => item.name === name);

    if (!place) return;

    details.innerHTML = `
        <h2>${place.name}</h2>
        <p><strong>Location:</strong> ${place.country}</p>
        <p><strong>About:</strong> ${place.description}</p>
        <p><strong>Entry Fee:</strong> ${place.entryFee}</p>
        <p><strong>Best Time to Visit:</strong> ${place.bestTime}</p>
    `;
}

// Search destinations
searchInput.addEventListener("input", function () {
    const searchText = searchInput.value.toLowerCase();

    const filteredPlaces = destinations.filter(place =>
        place.name.toLowerCase().includes(searchText) ||
        place.country.toLowerCase().includes(searchText)
    );

    displayDestinations(filteredPlaces);
});

// Load destinations from IndexedDB
async function startApp() {
    try {
        await openDatabase();

        let savedPlaces = await getDestinations();

        // Add sample data only when database is empty
        if (!savedPlaces || savedPlaces.length === 0) {
            await saveDestinations(sampleDestinations);
            savedPlaces = await getDestinations();
        }
        destinations = savedPlaces;

        displayDestinations(destinations);

        console.log("TravelMate is ready!");
        console.log("Destinations loaded from IndexedDB:", destinations);

    } catch (error) {
        console.error("Database error:", error);
        details.innerHTML = "<p>Unable to load saved destinations.</p>";
    }
}

// Start application
startApp();
// Register Service Worker
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js")
            .then(() => {
                console.log("Offline support activated!");
            })
            .catch(error => {
                console.error("Service Worker error:", error);
            });
    });
}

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

    try {
        let savedData;

        // Try getting the latest available rates online
        try {
            const response = await fetch(
                "https://open.er-api.com/v6/latest/INR"
            );

            if (!response.ok) {
                throw new Error("Network request failed");
            }

            const data = await response.json();

            if (data.result !== "success") {
                throw new Error("Exchange rate data unavailable");
            }

            savedData = {
                base: "INR",
                rates: data.rates,
                updatedAt: data.time_last_update_utc
            };

            await saveCurrencyRates(savedData);

        } catch (onlineError) {
            // If offline, use previously saved rates
            savedData = await getCurrencyRates("INR");
        }

        if (!savedData || !savedData.rates) {
            throw new Error("No saved exchange rates available.");
        }

        const fromRate = savedData.rates[from];
        const toRate = savedData.rates[to];

        if (!fromRate || !toRate) {
            throw new Error("Selected currency is unavailable.");
        }

        // Convert through Indian Rupees (INR)
        const convertedAmount = (amount / fromRate) * toRate;

        resultElement.textContent =
            `${amount} ${from} = ${convertedAmount.toFixed(2)} ${to}`;

        statusElement.textContent =
            `Rates last updated: ${savedData.updatedAt}`;

    } catch (error) {
        resultElement.textContent = error.message;
        statusElement.textContent = "Please connect to the internet to download rates for the first time.";
        console.error("Currency conversion error:", error);
    }
}

document.getElementById("convertBtn").addEventListener(
    "click",
    convertCurrency
);

// Initialize TravelMate Interactive Map

let activeDestinationMarker = null;
function initializeTravelMap() 
{
    // Create the map and set its initial view
    map = L.map("travelMap").setView([11.4102, 76.6950], 12);

    // Load offline Ooty PMTiles map
const offlineMapLayer = protomapsL.leafletLayer({
    url: "./ooty.pmtiles",
    flavor: "light",
    lang: "en"
});

offlineMapLayer.addTo(map);

    // Tourist destinations with coordinates
    touristPlaces = [
        {
            name: "Ooty",
            coordinates: [11.4102, 76.6950],
            description: "Beautiful hill station in Tamil Nadu."
        },
        {
            name: "Taj Mahal",
            coordinates: [27.1751, 78.0421],
            description: "Famous historical monument in Agra."
        },
        {
            name: "Eiffel Tower",
            coordinates: [48.8584, 2.2945],
            description: "Famous landmark in Paris."
        },
        {
            name: "Tokyo Tower",
            coordinates: [35.6586, 139.7454],
            description: "Popular observation tower in Tokyo."
        },
        {
            name: "Statue of Liberty",
            coordinates: [40.6892, -74.0445],
            description: "Famous monument in New York."
        },
        {
            name: "Colosseum",
            coordinates: [41.8902, 12.4922],
            description: "Ancient Roman amphitheatre in Rome."
        },
        {
            name: "Burj Khalifa",
            coordinates: [25.1972, 55.2744],
            description: "Famous skyscraper in Dubai."
        },
        {
            name: "Sydney Opera House",
            coordinates: [-33.8568, 151.2153],
            description: "Iconic performing arts centre in Sydney."
        }
    ];

    console.log("Tourist places loaded:", touristPlaces);

    // Add markers to the map
    touristPlaces.forEach(place => {

        const marker = L.marker(place.coordinates).addTo(map);

        marker.bindPopup(
            `<b>${place.name}</b><br>${place.description}`
        );

        place.marker = marker;

    });

}



function showOnMap(destinationName) {

    console.log("Requested destination:", destinationName);

    // Normalize names to avoid country-name mismatches
    const normalize = name =>
        name.toLowerCase().trim().split(",")[0].trim();

    // Search tourist map locations
    let place = touristPlaces.find(item =>
        normalize(item.name) === normalize(destinationName)
    );

    // If not found, search IndexedDB destinations
    if (!place && Array.isArray(destinations)) {
        place = destinations.find(item =>
            normalize(item.name) === normalize(destinationName)
        );
    }

    if (!place) {
        console.error("Destination not found:", destinationName);
        alert("Destination not found: " + destinationName);
        return;
    }

    if (!place.coordinates) {
        console.error("Missing coordinates:", place);
        alert("Coordinates missing for: " + destinationName);
console.log("Destination data:", place);
        return;
    }

    // Move map to destination
    map.flyTo(place.coordinates, 12);

   // Close the previously selected marker popup
if (activeDestinationMarker) {
    activeDestinationMarker.closePopup();
}

// Reuse the existing marker
if (!place.marker) {
    place.marker = L.marker(place.coordinates)
        .addTo(map)
        .bindPopup(`<b>${place.name}</b>`);
}

// Set this as the active marker
activeDestinationMarker = place.marker;

place.marker.openPopup();
    // Scroll to map
    document.getElementById("travelMap").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

async function getAttractionImage(attractionName) {

    const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: attractionName + " Ooty",
        gsrnamespace: "6",
        gsrlimit: "5",
        prop: "imageinfo",
        iiprop: "url",
        iiurlwidth: "600",
        format: "json",
        origin: "*"
    });

    try {
        const response = await fetch(
            `https://commons.wikimedia.org/w/api.php?${params}`
        );

        if (!response.ok) return null;

        const data = await response.json();

        const pages = Object.values(data.query?.pages || []);

        const image = pages.find(
            page => page.imageinfo?.[0]?.thumburl
        );

        return image?.imageinfo?.[0]?.thumburl || null;

    } catch (error) {
        console.log("Image search failed:", error);
        return null;
    }
}
window.getAttractionImage = getAttractionImage;
async function loadNearbyAttractions(latitude, longitude) {

    const attractionsList = document.getElementById("attractionsList");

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
        console.log("Trying attraction server:", server);

        const response = await fetch(server, {
            method: "POST",
            body: new URLSearchParams({ data: query })
        });

        if (!response.ok) {
            continue;
        }

        data = await response.json();
        break;

    } catch (error) {
        console.log("Server failed:", server);
    }
}

if (!data) {
    throw new Error("All attraction servers are unavailable");
}   
        attractionsList.innerHTML = "";

        const attractions = data.elements.slice(0, 25);

        if (attractions.length === 0) {
            attractionsList.textContent =
                "No nearby attractions found.";
            return;
        }

     
attractions.forEach(item => {

    const card = document.createElement("div");
    card.className = "attraction-card";
const image = document.createElement("img");

image.alt = item.tags.name || "Tourist attraction";
image.className = "attraction-image";
image.src = "https://placehold.co/600x400?text=Loading...";

getAttractionImage(item.tags.name).then(imageUrl => {
    if (imageUrl) {
        image.src = imageUrl;
    } else {
        image.src = "https://placehold.co/600x400?text=Image+Unavailable";
    }
});

card.appendChild(image);
    const name = document.createElement("h3");
    name.textContent = item.tags.name;

    const category = document.createElement("p");
    category.textContent =
        item.tags.tourism ||
        item.tags.historic ||
        item.tags.leisure ||
        item.tags.natural ||
        item.tags.building ||
        "Tourist attraction";

    card.appendChild(name);
    card.appendChild(category);

    // Get attraction coordinates
    const lat = item.lat ?? item.center?.lat;
    const lon = item.lon ?? item.center?.lon;

    if (lat != null && lon != null) {

        const button = document.createElement("button");
        button.textContent = "View on Map";

        button.addEventListener("click", () => {

            map.flyTo([lat, lon], 16);

            L.marker([lat, lon])
                .addTo(map)
                .bindPopup(item.tags.name)
                .openPopup();

            document.getElementById("travelMap")
                .scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
        });

        card.appendChild(button);
    }

    attractionsList.appendChild(card);
});
   

    } catch (error) {
        console.error("Attraction error:", error);
        attractionsList.textContent =
            "Unable to load attractions. Please try again later.";
    }
}

// Search for any location in the world
async function searchLocation() {

    const searchText = document
        .getElementById("locationSearch")
        .value.trim();

    if (!searchText) {
        alert("Please enter a location!");
        return;
    }

    try {
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(searchText)}&limit=5`
        );

        if (!response.ok) {
            throw new Error("Location search failed.");
        }

        const results = await response.json();

        if (results.length === 0) {
            alert("Location not found. Try another search!");
            return;
        }

        const place = results[0];
        console.log("SEARCHED PLACE:", JSON.stringify(place, null, 2));

console.log("DESTINATIONS:", JSON.stringify(destinations, null, 2));

        const latitude = Number(place.lat);
        const longitude = Number(place.lon);
// Create a destination from the worldwide search result

// Create destination cards from all search results
const newDestinations = [];

results.forEach(result => {

    const newDestination = {
        name: result.name || searchText,
        country: result.display_name,
        description: "Explore this location and discover its attractions.",
        entryFee: "Information not available",
        bestTime: "Information not available",
        coordinates: [
            Number(result.lat),
            Number(result.lon)
        ]
    };

    const alreadyExists = destinations.some(
        item => item.name.toLowerCase() ===
                newDestination.name.toLowerCase()
    );

    if (!alreadyExists) {
        destinations.push(newDestination);
        newDestinations.push(newDestination);
    }
});

// Save all newly found destinations
if (newDestinations.length > 0) {
    await saveDestinations(newDestinations);
}

displayDestinations(destinations);

console.log("New destinations added:", newDestinations);

        // Move the map to the searched location
        map.flyTo([latitude, longitude], 12);

// Save coordinates for Nearby Facilities
window.currentLatitude = latitude;
window.currentLongitude = longitude;
console.log("FACILITY COORDINATES:", window.currentLatitude, window.currentLongitude);

// Load nearby tourist attractions
loadNearbyAttractions(latitude, longitude);
        // Add a marker for the searched location
        L.marker([latitude, longitude])
            .addTo(map)
            .bindPopup(`<b>${place.display_name}</b>`)
            .openPopup();

        // Scroll to the map
        document.getElementById("travelMap").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

    } catch (error) {
        console.error("Location search error:", error);
        alert("Unable to search. Please check your internet connection.");
    }
}

// Search button event
document.getElementById("locationSearchBtn")
    .addEventListener("click", searchLocation);
document.getElementById("locationSearch")
    .addEventListener("keypress", function(event) {
        if (event.key === "Enter") {
            searchLocation();
        }
    });
initializeTravelMap();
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

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            result.innerHTML = "<p>Location not found!</p>";
            return;
        }

        const place = geoData.results[0];

        const weatherResponse = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto`
        );

        const weatherData = await weatherResponse.json();
        const weather = weatherData.current;

        result.innerHTML = `
            <h3>🌍 ${place.name}, ${place.country}</h3>
            <h2>🌡️ ${weather.temperature_2m}°C</h2>
            <p>Feels Like: ${weather.apparent_temperature}°C</p>
            <p>💧 Humidity: ${weather.relative_humidity_2m}%</p>
            <p>💨 Wind Speed: ${weather.wind_speed_10m} km/h</p>
            <p>🌧️ Precipitation: ${weather.precipitation} mm</p>
        `;

    } catch (error) {
        result.innerHTML = "<p>Unable to fetch weather. Check your internet connection.</p>";
        console.error(error);
    }
}
async function calculateDistance() {
    const start = document.getElementById("startLocation").value.trim();
    const end = document.getElementById("endLocation").value.trim();
    const result = document.getElementById("distanceResult");

    if (!start || !end) {
        result.innerHTML = "<p>Please enter both locations!</p>";
        return;
    }

    result.innerHTML = "<p>Calculating route...</p>";

    try {
        async function getCoordinates(place) {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(place)}`
            );

            const data = await response.json();

            if (!data.length) {
                throw new Error(place + " not found!");
            }

            return {
                lat: data[0].lat,
                lon: data[0].lon
            };
        }

        const origin = await getCoordinates(start);
        const destination = await getCoordinates(end);

        const routeResponse = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=false`
        );

        const routeData = await routeResponse.json();

        if (!routeData.routes || !routeData.routes.length) {
            throw new Error("Route not available!");
        }

        const route = routeData.routes[0]; 
        const distance = (route.distance / 1000).toFixed(2);
        const totalMinutes = Math.round(route.duration / 60);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        result.innerHTML = `
            <h3>🛣️ Route Details</h3>
            <p>📍 From: ${start}</p>
            <p>🏁 To: ${end}</p>
            <h2>📏 ${distance} km</h2>
            <p>⏱️ Estimated time: ${hours > 0 ? hours + " hours " : ""}${minutes} minutes</p>
            <p>🚗 Travel mode: Driving</p>
        `;

    } catch (error) {
        result.innerHTML = `<p>${error.message || "Unable to calculate route. Check your internet connection."}</p>`;
        console.error(error);
    }
}
async function translateText() {
    const text = document.getElementById("translateInput").value.trim();
    const language = document.getElementById("targetLanguage").value;
    const result = document.getElementById("translationResult");

    if (!text) {
        result.innerHTML = "<p>Please enter text to translate!</p>";
        return;
    }

    result.innerHTML = "<p>Translating...</p>";

    try {
        const response = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${language}`
        );

        const data = await response.json();

        if (!data.responseData || data.responseStatus !== 200) {
            throw new Error("Translation unavailable.");
        }

        result.innerHTML = `
            <h3>Translated Text</h3>
            <p>${data.responseData.translatedText}</p>
        `;
    } catch (error) {
        result.innerHTML = "<p>Translation failed. Check your internet connection.</p>";
        console.error(error);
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

    list.innerHTML = travelPhrases.map(phrase => `
        <div class="phrase-card">
            <p><strong>English:</strong> ${phrase.english}</p>
            <p><strong>Tamil:</strong> ${phrase.tamil}</p>
            <p><strong>Hindi:</strong> ${phrase.hindi}</p>
        </div>
    `).join("");
}

displayTravelPhrases();
loadTripDates(); 
loadTripBudget(); 
displayPackingList(); 
displayTravelHistory();
displayFavourites();
displayTripPlan();
async function loadNearbyFacilities(latitude, longitude) {

    const list = document.getElementById("facilitiesList");
    const type = document.getElementById("facilityType").value;

    if (!latitude || !longitude) {
        list.textContent = "Please search for a destination first!";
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

    const transportClause = type === "transport"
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
            } catch (error) {
                console.log("Facility server failed:", server);
            }
        }

        if (!data) {
            throw new Error("Facility servers are unavailable.");
        }

        list.innerHTML = "";

        const facilities = data.elements.slice(0, 20);

        if (facilities.length === 0) {
            list.textContent = "No nearby facilities found.";
            return;
        }

        facilities.forEach(item => {
            const name = item.tags.name || "Unnamed facility";
            const lat = item.lat ?? item.center?.lat;
            const lon = item.lon ?? item.center?.lon;

            if (lat == null || lon == null) return;

            const card = document.createElement("div");
            card.className = "facility-card";

            const heading = document.createElement("h3");
            heading.textContent = name;

            const button = document.createElement("button");
            button.textContent = "View on Map";

            button.type = "button";

button.onclick = () => {

    const travelMap = document.getElementById("travelMap");

    travelMap.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    setTimeout(() => {
        map.invalidateSize();

        map.flyTo([lat, lon], 16);

        L.marker([lat, lon])
            .addTo(map)
            .bindPopup(`<b>${name}</b>`)
            .openPopup();

    }, 500);
};

            card.appendChild(heading);
            card.appendChild(button);
            list.appendChild(card);
        });

    } catch (error) {
        list.textContent = "Unable to load facilities. Please try again later.";
        console.error(error);
    }
}
window.loadNearbyFacilities = loadNearbyFacilities;
function addToFavourites(placeName) {
    let favourites = JSON.parse(localStorage.getItem("travelMateFavourites")) || [];

    if (favourites.includes(placeName)) {
        alert("Already added to Favourites!");
        return;
    }

    favourites.push(placeName);

    localStorage.setItem(
        "travelMateFavourites",
        JSON.stringify(favourites)
    );

    displayFavourites();
    alert(placeName + " added to Favourites! ❤️");
}
function displayFavourites() {
    const favouritesList = document.getElementById("favouritesList");

    const favourites = JSON.parse(
        localStorage.getItem("travelMateFavourites")
    ) || [];

    if (favourites.length === 0) {
        favouritesList.innerHTML = "<p>No favourite destinations saved yet.</p>";
        return;
    }

    favouritesList.innerHTML = "";

    favourites.forEach(name => {
        const card = document.createElement("div");
        card.className = "destination-card";

        card.innerHTML = `
            <h3>${name}</h3>
            <button onclick="showDetails('${name}')">View Details</button>
            <button onclick="showOnMap('${name}')">View on Map</button>
            <button onclick="removeFromFavourites('${name}')">
    ❌ Remove
</button>
        `;

        favouritesList.appendChild(card);
    });
}
function removeFromFavourites(placeName) {
    let favourites = JSON.parse(
        localStorage.getItem("travelMateFavourites")
    ) || [];

    favourites = favourites.filter(name => name !== placeName);

    localStorage.setItem(
        "travelMateFavourites",
        JSON.stringify(favourites)
    );

    displayFavourites();
    alert(placeName + " removed from Favourites!");
}
// Add destination to Trip Planner

function addTripDestination() {
    const input = document.getElementById("tripDestination");
    const dayInput = document.getElementById("tripDay");

    const placeName = input.value.trim();
    const day = Number(dayInput.value);

    if (placeName === "") {
        alert("Please enter a destination!");
        return;
    }

    if (!Number.isInteger(day) || day < 1) {
        alert("Please enter a valid day number!");
        return;
    }

    const savedDates = JSON.parse(
        localStorage.getItem("travelMateTripDates")
    );

    if (savedDates && day > savedDates.totalDays) {
        alert(
            "Your trip has only " +
            savedDates.totalDays +
            " days. Please select a valid day!"
        );
        return;
    }

    let tripPlaces = JSON.parse(
        localStorage.getItem("travelMateTrip")
    ) || [];

    tripPlaces = tripPlaces.map(place =>
        typeof place === "string"
            ? { name: place, day: 1 }
            : place
    );

    if (tripPlaces.some(
        place => place.name.toLowerCase() === placeName.toLowerCase()
    )) {
        alert("This destination is already in your trip!");
        return;
    }

    tripPlaces.push({
        name: placeName,
        day: day
    });

    localStorage.setItem(
        "travelMateTrip",
        JSON.stringify(tripPlaces)
    );

    input.value = "";
    displayTripPlan();

    alert(placeName + " added to Day " + day + "!");
}

// Display day-wise trip plan
function displayTripPlan() {
    const tripList = document.getElementById("tripList");

    let tripPlaces = JSON.parse(
        localStorage.getItem("travelMateTrip")
    ) || [];

    tripPlaces = tripPlaces.map(place =>
        typeof place === "string"
            ? { name: place, day: 1 }
            : place
    );

    localStorage.setItem(
        "travelMateTrip",
        JSON.stringify(tripPlaces)
    );

    if (tripPlaces.length === 0) {
        tripList.innerHTML =
            "<p>No destinations added to your trip yet.</p>";
        return;
    }

    tripList.innerHTML = "";

    const days = [...new Set(
        tripPlaces.map(place => place.day)
    )].sort((a, b) => a - b);

    days.forEach(day => {
        const heading = document.createElement("h3");
        heading.textContent = "📅 Day " + day;
        tripList.appendChild(heading);

        tripPlaces.forEach(place => {
            if (place.day === day) {
                const card = document.createElement("div");
                card.className = "destination-card";

                const name = document.createElement("p");
                name.textContent = place.name;

                const editButton = document.createElement("button");
                editButton.textContent = "✏️ Edit Day";
                editButton.onclick = () => editTripDay(place.name);

                const removeButton = document.createElement("button");
                removeButton.textContent = "❌ Remove";
                removeButton.onclick = () =>
                    removeTripDestination(place.name);

                card.appendChild(name);
                card.appendChild(editButton);
                card.appendChild(removeButton);

                tripList.appendChild(card);
            }
        });
    });
}
// Remove destination
function removeTripDestination(placeName) {
    let tripPlaces = JSON.parse(
        localStorage.getItem("travelMateTrip")
    ) || [];

    tripPlaces = tripPlaces.filter(place =>
        (typeof place === "string" ? place : place.name) !== placeName
    );

    localStorage.setItem(
        "travelMateTrip",
        JSON.stringify(tripPlaces)
    );

    displayTripPlan();
}
function editTripDay(placeName) {
    let tripPlaces = JSON.parse(
        localStorage.getItem("travelMateTrip")
    ) || [];

    const place = tripPlaces.find(item =>
        typeof item === "string"
            ? item === placeName
            : item.name === placeName
    );

    if (!place) return;

    const currentDay =
        typeof place === "string" ? 1 : place.day;

    const newDay = prompt(
        "Enter the new day number:",
        currentDay
    );

    if (newDay === null) return;

    const day = Number(newDay);

    if (!Number.isInteger(day) || day < 1) {
        alert("Please enter a valid day number!");
        return;
    }

    tripPlaces = tripPlaces.map(item => {
        if (
            (typeof item === "string" ? item : item.name) === placeName
        ) {
            return { name: placeName, day: day };
        }

        return typeof item === "string"
            ? { name: item, day: 1 }
            : item;
    });

    localStorage.setItem(
        "travelMateTrip",
        JSON.stringify(tripPlaces)
    );

    displayTripPlan();
    alert("Trip day updated successfully!");
}// Remove destination

function calculateTripDuration() {
    const startInput = document.getElementById("tripStartDate");
    const endInput = document.getElementById("tripEndDate");
    const durationDisplay = document.getElementById("tripDuration");

    const startDateValue = startInput.value;
    const endDateValue = endInput.value;

    if (!startDateValue || !endDateValue) {
        alert("Please select both start and end dates!");
        return;
    }

    const startDate = new Date(startDateValue + "T00:00:00");
    const endDate = new Date(endDateValue + "T00:00:00");

    if (endDate < startDate) {
        alert("End date cannot be earlier than start date!");
        durationDisplay.textContent = "Invalid trip dates.";
        return;
    }

    const difference = endDate - startDate;
    const totalDays = Math.round(
        difference / (1000 * 60 * 60 * 24)
    ) + 1;

    durationDisplay.textContent =
        "Your trip duration is " + totalDays + " days.";

    localStorage.setItem(
        "travelMateTripDates",
        JSON.stringify({
            startDate: startDateValue,
            endDate: endDateValue,
            totalDays: totalDays
        })
    );
}

function loadTripDates() {
    const savedDates = JSON.parse(
        localStorage.getItem("travelMateTripDates")
    );

    if (!savedDates) {
        return;
    }

    document.getElementById("tripStartDate").value =
        savedDates.startDate;

    document.getElementById("tripEndDate").value =
        savedDates.endDate;

    calculateTripDuration();
}

function calculateTripBudget() {
    const hotelCost = Number(document.getElementById("hotelCost").value);
    const hotelNights = Number(document.getElementById("hotelNights").value);
    const foodCost = Number(document.getElementById("foodCost").value);
    const transportCost = Number(document.getElementById("transportCost").value);
    const otherCost = Number(document.getElementById("otherCost").value);

    const inputs = [
        hotelCost,
        hotelNights,
        foodCost,
        transportCost,
        otherCost
    ];

    if (inputs.some(value => !Number.isFinite(value) || value < 0)) {
        alert("Please enter valid non-negative values!");
        return;
    }

    const savedDates = JSON.parse(
        localStorage.getItem("travelMateTripDates")
    );

    const tripDays = savedDates ? savedDates.totalDays : 1;

    const accommodationTotal = hotelCost * hotelNights;
    const foodTotal = foodCost * tripDays;
    const totalBudget =
        accommodationTotal +
        foodTotal +
        transportCost +
        otherCost;

    const budget = {
        accommodation: accommodationTotal,
        food: foodTotal,
        transportation: transportCost,
        other: otherCost,
        total: totalBudget
    };

    localStorage.setItem(
        "travelMateBudget",
        JSON.stringify(budget)
    );

    document.getElementById("budgetResult").innerHTML = `
        <h3>📊 Your Estimated Trip Budget</h3>
        <p>Accommodation: ₹${accommodationTotal.toFixed(2)}</p>
        <p>Food: ₹${foodTotal.toFixed(2)}</p>
        <p>Transportation: ₹${transportCost.toFixed(2)}</p>
        <p>Other Expenses: ₹${otherCost.toFixed(2)}</p>
        <hr>
        <h2>Total Budget: ₹${totalBudget.toFixed(2)}</h2>
    `;
}

function loadTripBudget() {
    const savedBudget = JSON.parse(
        localStorage.getItem("travelMateBudget")
    );

    if (!savedBudget) {
        return;
    }

    document.getElementById("budgetResult").innerHTML = `
        <h3>📊 Your Estimated Trip Budget</h3>
        <p>Accommodation: ₹${savedBudget.accommodation.toFixed(2)}</p>
        <p>Food: ₹${savedBudget.food.toFixed(2)}</p>
        <p>Transportation: ₹${savedBudget.transportation.toFixed(2)}</p>
        <p>Other Expenses: ₹${savedBudget.other.toFixed(2)}</p>
        <hr>
        <h2>Total Budget: ₹${savedBudget.total.toFixed(2)}</h2>
    `;
}

function addPackingItem() {
    const input = document.getElementById("packingItem");
    const itemName = input.value.trim();

    if (itemName === "") {
        alert("Please enter a packing item!");
        return;
    }

    let items = JSON.parse(
        localStorage.getItem("travelMatePacking")
    ) || [];

    if (items.some(item =>
        item.name.toLowerCase() === itemName.toLowerCase()
    )) {
        alert("This item is already in your checklist!");
        return;
    }

    items.push({
        name: itemName,
        packed: false
    });

    localStorage.setItem(
        "travelMatePacking",
        JSON.stringify(items)
    );

    input.value = "";
    displayPackingList();
}

function displayPackingList() {
    const packingList = document.getElementById("packingList");

    let items = JSON.parse(
        localStorage.getItem("travelMatePacking")
    ) || [];

    packingList.innerHTML = "";

    if (items.length === 0) {
        packingList.innerHTML =
            "<p>Your packing checklist is empty.</p>";
    }

    items.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = "packing-item";

        const label = document.createElement("label");
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = item.packed;

        checkbox.addEventListener("change", () => {
            togglePackingItem(index);
        });

        const name = document.createElement("span");
        name.textContent = item.name;

        if (item.packed) {
            name.style.textDecoration = "line-through";
        }

        label.appendChild(checkbox);
        label.appendChild(name);

        const removeButton = document.createElement("button");
        removeButton.textContent = "Remove";
        removeButton.type = "button";

        removeButton.addEventListener("click", () => {
            removePackingItem(index);
        });

        card.appendChild(label);
        card.appendChild(removeButton);

        packingList.appendChild(card);
    });

    updatePackingProgress(items);
}

function togglePackingItem(index) {
    let items = JSON.parse(
        localStorage.getItem("travelMatePacking")
    ) || [];

    items[index].packed = !items[index].packed;

    localStorage.setItem(
        "travelMatePacking",
        JSON.stringify(items)
    );

    displayPackingList();
}

function removePackingItem(index) {
    let items = JSON.parse(
        localStorage.getItem("travelMatePacking")
    ) || [];

    items.splice(index, 1);

    localStorage.setItem(
        "travelMatePacking",
        JSON.stringify(items)
    );

    displayPackingList();
}

function updatePackingProgress(items) {
    const total = items.length;

    const packed = items.filter(
        item => item.packed
    ).length;

    const percentage = total === 0
        ? 0
        : Math.round((packed / total) * 100);

    document.getElementById("packingProgress").textContent =
        `${packed}/${total} items packed (${percentage}%)`;
}

function completeCurrentTrip() {
    let tripPlaces = JSON.parse(
        localStorage.getItem("travelMateTrip")
    ) || [];

    tripPlaces = tripPlaces.map(place =>
        typeof place === "string"
            ? { name: place, day: 1 }
            : place
    );

    const savedDates = JSON.parse(
        localStorage.getItem("travelMateTripDates")
    );

    if (tripPlaces.length === 0) {
        alert("Please add destinations before completing your trip!");
        return;
    }

    if (!savedDates) {
        alert("Please select your trip dates first!");
        return;
    }

    const history = JSON.parse(
        localStorage.getItem("travelMateHistory")
    ) || [];

    const completedTrip = {
        id: Date.now(),
        startDate: savedDates.startDate,
        endDate: savedDates.endDate,
        totalDays: savedDates.totalDays,
        destinations: tripPlaces,
        completedOn: new Date().toLocaleDateString()
    };

    history.push(completedTrip);

    localStorage.setItem(
        "travelMateHistory",
        JSON.stringify(history)
    );

    localStorage.removeItem("travelMateTrip");

    displayTripPlan();
    displayTravelHistory();

    alert("Your trip has been saved to Travel History!");
}

function displayTravelHistory() {
    const historyList = document.getElementById(
        "travelHistoryList"
    );

    const history = JSON.parse(
        localStorage.getItem("travelMateHistory")
    ) || [];

    historyList.innerHTML = "";

    if (history.length === 0) {
        historyList.innerHTML =
            "<p>No completed trips yet.</p>";
        return;
    }

    history.forEach(trip => {
        const card = document.createElement("div");
        card.className = "history-card";

        const heading = document.createElement("h3");
        heading.textContent = "✈️ Completed Trip";

        const dates = document.createElement("p");
        dates.textContent =
            "Travel Dates: " + trip.startDate +
            " to " + trip.endDate;

        const duration = document.createElement("p");
        duration.textContent =
            "Duration: " + trip.totalDays + " days";

        const destinationHeading = document.createElement("p");
        destinationHeading.textContent = "Destinations:";

        const destinationList = document.createElement("ul");

        trip.destinations.forEach(place => {
            const item = document.createElement("li");
            item.textContent =
                place.name + " - Day " + place.day;
            destinationList.appendChild(item);
        });

        const completedDate = document.createElement("p");
        completedDate.textContent =
            "Saved on: " + trip.completedOn;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "Remove History";

        removeButton.onclick = () => {
            removeTravelHistory(trip.id);
        };

        card.appendChild(heading);
        card.appendChild(dates);
        card.appendChild(duration);
        card.appendChild(destinationHeading);
        card.appendChild(destinationList);
        card.appendChild(completedDate);
        card.appendChild(removeButton);

        historyList.appendChild(card);
    });
}

function removeTravelHistory(tripId) {
    let history = JSON.parse(
        localStorage.getItem("travelMateHistory")
    ) || [];

    history = history.filter(
        trip => trip.id !== tripId
    );

    localStorage.setItem(
        "travelMateHistory",
        JSON.stringify(history)
    );

    displayTravelHistory();
}
// LIVE GPS TRACKING

let gpsWatchId = null;
let currentLocationMarker = null;

function getCurrentLocation() {
    const status = document.getElementById("gpsStatus");

    if (!navigator.geolocation) {
        status.textContent = "GPS is not supported by this browser.";
        return;
    }

     status.textContent = "Detecting your current location..."; 
     console.log("GPS button clicked");

    gpsWatchId = navigator.geolocation.watchPosition(
        function (position) {
            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;

            window.currentLatitude = latitude;
            window.currentLongitude = longitude; 
            console.log("GPS coordinates received:", latitude, longitude);

            if (currentLocationMarker) {
                currentLocationMarker.setLatLng([latitude, longitude]);
            } else {
                currentLocationMarker = L.marker([latitude, longitude])
                    .addTo(map)
                    .bindPopup("📍 Your Current Location");
            }

            map.setView([latitude, longitude], 16);

            const accuracy = position.coords.accuracy;
const speed = position.coords.speed;

status.innerHTML =
    "📍 GPS Active<br>" +
    "Latitude: " + latitude.toFixed(5) + "<br>" +
    "Longitude: " + longitude.toFixed(5) + "<br>" +
    "Accuracy: " + Math.round(accuracy) + " metres<br>" +
    "Speed: " + (speed !== null
        ? (speed * 3.6).toFixed(1) + " km/h"
        : "Not available");
        updateNavigationProgress(latitude, longitude);
        },
        function (error) {
            status.textContent = "GPS Error: " + error.message;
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

    document.getElementById("gpsStatus").textContent =
        "GPS tracking stopped.";
}
let gpsRouteLine = null; 
// LIVE NAVIGATION DATA
let navigationDestination = null;
let navigationLastPosition = null;
let navigationTravelledMeters = 0;
let navigationArrived = false;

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

        const data = await response.json();

        if (!data.length) {
            throw new Error("Destination not found!");
        }

        const destinationLat = Number(data[0].lat);
        const destinationLon = Number(data[0].lon);

        const startLat = window.currentLatitude;
        const startLon = window.currentLongitude;

        const routeResponse = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${destinationLon},${destinationLat}?overview=full&geometries=geojson&steps=true`
        );

        const routeData = await routeResponse.json();

        if (!routeData.routes || !routeData.routes.length) {
            throw new Error("Route not available!");
        }

        const route = routeData.routes[0]; 
         navigationDestination = {
    lat: destinationLat,
    lon: destinationLon
};

navigationLastPosition = {
    lat: startLat,
    lon: startLon
};

navigationTravelledMeters = 0;
navigationArrived = false;

        const coordinates = route.geometry.coordinates.map(point => [
            point[1], point[0]
        ]);

        if (gpsRouteLine) {
            map.removeLayer(gpsRouteLine);
        }

        gpsRouteLine = L.polyline(coordinates, {
            color: "blue",
            weight: 6
        }).addTo(map);

        map.fitBounds(gpsRouteLine.getBounds());

        const distance = (route.distance / 1000).toFixed(2);
        const minutes = Math.round(route.duration / 60);

        // Generate driving instructions
        const instructions = [];

        route.legs.forEach(leg => {
            leg.steps.forEach(step => {
                const maneuver = step.maneuver;
                const type = maneuver.type;
                const modifier = maneuver.modifier || "";

                let instruction = "Continue";

                if (type === "depart") {
                    instruction = "Start your journey";
                } else if (type === "arrive") {
                    instruction = "You have arrived at your destination";
                } else if (type === "turn") {
                    instruction = "Turn " + modifier;
                } else if (type === "new name") {
                    instruction = "Continue onto " + step.name;
                } else if (type === "roundabout" ||
                           type === "rotary") {
                    instruction = "Enter the roundabout";
                } else if (type === "merge") {
                    instruction = "Merge " + modifier;
                } else if (type === "fork") {
                    instruction = "Keep " + modifier;
                } else if (type === "end of road") {
                    instruction = "At the end of the road, turn " + modifier;
                } else if (type === "continue") {
                    instruction = "Continue " + modifier;
                } else if (type === "uturn") {
                    instruction = "Make a U-turn";
                }

                const roadName = step.name
                    ? " onto " + step.name
                    : "";

                instructions.push({
                    text: instruction + roadName,
                    distance: (step.distance / 1000).toFixed(2)
                });
            });
        });

        const instructionHTML = instructions.map((item, index) => `
            <li>
                <strong>Step ${index + 1}:</strong>
                ${item.text}
                <br>
                <small>${item.distance} km</small>
            </li>
        `).join("");

        result.innerHTML = `
            <h3>🛣️ GPS Route Details</h3> 
            <div id="navigationProgress">
    <p>📡 Waiting for live GPS updates...</p>
</div>
            <p>📍 From: Your Current Location</p>
            <p>🏁 To: ${destinationName}</p>
            <h2>📏 ${distance} km</h2>
            <p>⏱️ Estimated time: ${minutes} minutes</p>
            <p>🚗 Travel mode: Driving</p>

            <h3>🧭 Turn-by-Turn Instructions</h3>
            <ol class="gps-instructions">
    ${instructionHTML}
</ol>

            <p>✅ Route displayed on map!</p>
        `;

    } catch (error) {
        result.innerHTML = `<p>${error.message}</p>`;
        console.error("GPS Directions Error:", error);
    }
}

function calculateGPSDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000;

    const toRad = value => value * Math.PI / 180;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateNavigationProgress(latitude, longitude) {
    if (!navigationDestination || navigationArrived) {
        return;
    }

    if (navigationLastPosition) {
        navigationTravelledMeters += calculateGPSDistance(
            navigationLastPosition.lat,
            navigationLastPosition.lon,
            latitude,
            longitude
        );
    }

    navigationLastPosition = {
        lat: latitude,
        lon: longitude
    };

    const remainingMeters = calculateGPSDistance(
        latitude,
        longitude,
        navigationDestination.lat,
        navigationDestination.lon
    );

    const progressBox = document.getElementById("navigationProgress");

    if (progressBox) {
        progressBox.innerHTML = `
            <h3>🚗 Live Navigation Progress</h3>
            <p>📍 Distance travelled: 
                ${(navigationTravelledMeters / 1000).toFixed(2)} km
            </p>
            <p>🏁 Remaining straight-line distance:
                ${(remainingMeters / 1000).toFixed(2)} km
            </p>
            <p>📡 GPS tracking: Active</p>
        `;
    }

    if (remainingMeters <= 50 && !navigationArrived) {
        navigationArrived = true;

        if (progressBox) {
            progressBox.innerHTML +=
                "<h3>🎉 You have reached your destination!</h3>";
        }

        alert("🎉 You have reached your destination!");
    }
}
// Smoothly scroll to Destination Details when clicking "View Details"
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button, a");
  if (!btn) return;
  const label = (btn.textContent || "").trim().toLowerCase();
  if (label.includes("view details")) {
    const detailsSection = document.getElementById("details");
    if (detailsSection) {
      setTimeout(() => {
        detailsSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }
});
// Smoothly scroll to Favourites after clicking Add/Remove Favourites
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button, a");
  if (!btn) return;
  const label = (btn.textContent || "").trim().toLowerCase();
  const isFavAction =
    label.includes("add to favourite") ||
    label.includes("add to favorite") ||
    label.includes("remove from favourite") ||
    label.includes("remove from favorite");

  if (!isFavAction) return;

  const favSection =
    document.getElementById("favouritesList")?.closest(".panel, section") ||
    document.getElementById("favouritesList");

  if (favSection) {
    favSection.scrollMarginTop = "96px";
    setTimeout(() => {
      favSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 180);
  }
});
// TravelMate — Wire local images/*.jpg into Destination & Favourite cards with offline fallbacks
(function wireTravelMateCardPhotos() {
  const PHOTO_MAP = {
    "burj khalifa": "./images/burj-khalifa.jpg",
    "colosseum": "./images/colosseum.jpg",
    "eiffel tower": "./images/eiffel.jpg",
    "eiffel": "./images/eiffel.jpg",
    "kodaikanal": "./images/kodaikanal.jpg",
    "mysore palace": "./images/mysore-palace.jpg",
    "ooty": "./images/ooty.jpg",
    "taj mahal": "./images/taj mahal.jpg"
  };

  function makeOfflineFallback(label = "Destination") {
    const clean = String(label).replace(/[<>&"]/g, "").slice(0, 32);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" viewBox="0 0 640 380">
      <rect width="640" height="380" fill="#244C3B"/>
      <rect x="22" y="22" width="596" height="336" rx="14" fill="none" stroke="#DDD0BC" stroke-opacity="0.45"/>
      <text x="320" y="182" text-anchor="middle" fill="#F5F1E8" font-family="Georgia, serif" font-size="30">${clean}</text>
      <text x="320" y="220" text-anchor="middle" fill="#C58B62" font-family="sans-serif" font-size="13" letter-spacing="3">TRAVELMATE</text>
    </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function resolvePhotoSrc(title) {
    const key = String(title || "").trim().toLowerCase();
    if (PHOTO_MAP[key]) return encodeURI(PHOTO_MAP[key]);

    // Match partial names like "Ooty, Tamil Nadu" or "Taj Mahal, Agra"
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
      const fallback = makeOfflineFallback(title);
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
// Guard Leaflet against NaN coordinates during route/GPS lookups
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
      throw new Error("TravelMate: skipped invalid NaN LatLng");
    }
    return res;
  };
  L.latLng.__tmGuarded = true;
})();
// TravelMate — Guard translateText() responses & verify EUR -> INR formatting
(function hardenTranslationAndCurrency() {
  const OFFLINE_PHRASE_FALLBACKS = {
    "hello|ta": "வணக்கம் (Vanakkam)",
    "hello|hi": "नमस्ते (Namaste)",
    "thank you|ta": "நன்றி (Nandri)",
    "thank you|hi": "धन्यवाद (Dhanyavad)",
    "where is the station?|ta": "நிலையம் எங்கே இருக்கிறது?",
    "where is the station?|hi": "स्टेशन कहाँ है?",
    "how much is this?|ta": "இது எவ்வளவு?",
    "how much is this?|hi": "यह कितने का है?"
  };

  function isSuspiciousTranslation(sourceText, translatedText) {
    const src = String(sourceText || "").trim();
    const out = String(translatedText || "").trim();
    if (!out) return true;

    const lower = out.toLowerCase();
    if (
      lower.includes("mymemory warning") ||
      lower.includes("query length limit") ||
      lower.includes("invalid language pair") ||
      lower.includes("quota") ||
      lower === "ps"
    ) {
      return true;
    }

    // Catch short, single-token Latin gibberish when translating real phrases
    if (src.split(/\s+/).length >= 2 && /^[a-z]{1,3}$/i.test(out)) {
      return true;
    }

    return false;
  }

  // Wrap fetch only for MyMemory calls so maps, weather & rates stay untouched
  if (typeof window.fetch === "function" && !window.fetch.__tmTranslateWrapped) {
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      const url = typeof input === "string" ? input : input?.url || "";
      const response = await origFetch(input, init);

      if (!url.includes("api.mymemory.translated.net")) {
        return response;
      }

      try {
        const clone = response.clone();
        const data = await clone.json();
        const srcText = (document.getElementById("translateInput")?.value || "").trim();
        const targetLang = (document.getElementById("targetLanguage")?.value || "").trim().toLowerCase();
        const candidate = data?.responseData?.translatedText;

        if (isSuspiciousTranslation(srcText, candidate)) {
          const offlineKey = `${srcText.toLowerCase()}|${targetLang}`;
          const fallbackText =
            OFFLINE_PHRASE_FALLBACKS[offlineKey] ||
            "Translation service returned an incomplete response. Please try again or use the Offline Travel Phrasebook below.";

          const patched = {
            ...data,
            responseStatus: 200,
            responseData: {
              ...(data.responseData || {}),
              translatedText: fallbackText
            },
            __tmFallback: true
          };

          return new Response(JSON.stringify(patched), {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" }
          });
        }
      } catch (_) {
        // Let normal error handling proceed if JSON parsing fails
      }

      return response;
    };
    window.fetch.__tmTranslateWrapped = true;
  }

  // Double-check EUR -> INR formatting & catch scaled/corrupt cached rates
  function checkCurrencyDisplay() {
    const resultEl = document.getElementById("conversionResult");
    const rateStatusEl = document.getElementById("rateStatus");
    const amount = Number(document.getElementById("amount")?.value || 0);
    const fromCurr = document.getElementById("fromCurrency")?.value;
    const toCurr = document.getElementById("toCurrency")?.value;

    if (!resultEl || !amount || Number.isNaN(amount)) return;
    if (fromCurr !== "EUR" || toCurr !== "INR") return;

    const rawText = resultEl.textContent || "";
    const numericMatch = rawText.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
    if (!numericMatch) return;

    const shownInr = Number(numericMatch[1]);
    const impliedRate = shownInr / amount;

    // Sanity band for EUR -> INR (normal rates sit roughly around ~85–130 INR per EUR)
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
// TravelMate — Non-blocking in-page toast (replaces alert() popups)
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
    // Keep critical errors visible if needed, otherwise show a non-blocking toast
    if (/error|failed|invalid/i.test(text) && !document.body) {
      return origAlert && origAlert(text);
    }
    window.showToast(text);
  };
})();
// TravelMate — Keep visible UI text traveler-friendly (removes dev jargon)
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
    [/\bRoute not available\b/gi, "No route found between those stops"]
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
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
