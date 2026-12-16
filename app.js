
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
        // Update database with the latest tourist destinations
await saveDestinations(sampleDestinations);

savedPlaces = await getDestinations();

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

function initializeTravelMap() {

    // Create the map and set its initial view
    map = L.map("travelMap").setView([20, 0], 2);

    // Load OpenStreetMap tiles
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(map);

    // Tourist destinations with coordinates
    
 touristPlaces = [
    {
        name: "Ooty, India",
        coordinates: [11.4102, 76.6950],
        description: "Beautiful hill station in Tamil Nadu."
    },
    {
        name: "Taj Mahal, India",
        coordinates: [27.1751, 78.0421],
        description: "Famous historical monument in Agra."
    },
    {
        name: "Eiffel Tower, France",
        coordinates: [48.8584, 2.2945],
        description: "Famous landmark in Paris."
    },
    {
        name: "Tokyo Tower, Japan",
        coordinates: [35.6586, 139.7454],
        description: "Popular observation tower in Tokyo."
    },
    {
        name: "Statue of Liberty, USA",
        coordinates: [40.6892, -74.0445],
        description: "Famous monument in New York."
    },
    {
        name: "Colosseum, Italy",
        coordinates: [41.8902, 12.4922],
        description: "Ancient Roman amphitheatre in Rome."
    },
    {
        name: "Burj Khalifa, UAE",
        coordinates: [25.1972, 55.2744],
        description: "Famous skyscraper in Dubai."
    },
    {
        name: "Sydney Opera House, Australia",
        coordinates: [-33.8568, 151.2153],
        description: "Iconic performing arts centre in Sydney."
    }
];
console.log("Tourist places loaded:", touristPlaces);
    // Add markers to the map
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

    // First, check the original map locations
    let place = touristPlaces.find(item =>
        item.name.toLowerCase() === destinationName.toLowerCase()
    );

    // If not found, check worldwide destinations
    if (!place) {
        place = destinations.find(item =>
            item.name.toLowerCase() === destinationName.toLowerCase()
        );
    }

    if (!place || !place.coordinates) {
        alert("Location coordinates not available!");
        return;
    }

    // Move map to the destination
    map.flyTo(place.coordinates, 12);

    // Add marker for the destination
    L.marker(place.coordinates)
        .addTo(map)
        .bindPopup(`<b>${place.name}</b>`)
        .openPopup();

    // Scroll to map
    document.getElementById("travelMap").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


let map;
let touristPlaces = [];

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
        const response = await fetch(
            "https://overpass-api.de/api/interpreter",
            {
                method: "POST",
                body: new URLSearchParams({ data: query })
            }
        );

        if (!response.ok) {
            throw new Error("Attraction search failed");
        }

        const data = await response.json();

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
