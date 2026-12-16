
let db;

function openDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open("TravelMateDB", 2);

       
request.onupgradeneeded = function (event) {
    db = event.target.result;

    // Store destination information
    if (!db.objectStoreNames.contains("destinations")) {
        db.createObjectStore("destinations", {
            keyPath: "name"
        });
    }

    // Store currency exchange rates
    if (!db.objectStoreNames.contains("currencyRates")) {
        db.createObjectStore("currencyRates", {
            keyPath: "base"
        });
    }
};


        request.onsuccess = function (event) {
            db = event.target.result;
            console.log("Database connected successfully!");
            resolve(db);
        };

        request.onerror = function () {
            reject("Database connection failed!");
        };
    });
}

function saveDestinations(places) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["destinations"], "readwrite"
        );

        const store = transaction.objectStore("destinations");

        places.forEach(place => {
            store.put(place);
        });

        transaction.oncomplete = function () {
            console.log("Destinations saved successfully!");
            resolve();
        };

        transaction.onerror = function () {
            reject("Unable to save destinations!");
        };
    });
}

function getDestinations() {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["destinations"], "readonly"
        );

        const store = transaction.objectStore("destinations");

        const request = store.getAll();

        request.onsuccess = function () {
            resolve(request.result);
        };

        request.onerror = function () {
            reject("Unable to retrieve destinations!");
        };
    });
}

function saveCurrencyRates(rateData) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["currencyRates"], "readwrite"
        );

        const store = transaction.objectStore("currencyRates");

        store.put(rateData);

        transaction.oncomplete = () => resolve();

        transaction.onerror = () => {
            reject("Unable to save currency rates!");
        };
    });
}

function getCurrencyRates(base) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["currencyRates"], "readonly"
        );

        const store = transaction.objectStore("currencyRates");

        const request = store.get(base);

        request.onsuccess = () => resolve(request.result);

        request.onerror = () => {
            reject("Unable to retrieve currency rates!");
        };
    });
}
