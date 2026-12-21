let db;

function openDatabase() {
  if (db && db.version === 3) {
    return Promise.resolve(db);
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open("TravelMateDB", 3);

    request.onupgradeneeded = function (event) {
      const database = event.target.result;
      db = database;

      // Existing v2 stores (preserved untouched)
      if (!database.objectStoreNames.contains("destinations")) {
        database.createObjectStore("destinations", { keyPath: "name" });
      }

      if (!database.objectStoreNames.contains("currencyRates")) {
        database.createObjectStore("currencyRates", { keyPath: "base" });
      }

      // New v3 stores for Phase 2 & Phase 3
      if (!database.objectStoreNames.contains("trips")) {
        database.createObjectStore("trips", { keyPath: "id" });
      }

      if (!database.objectStoreNames.contains("expenses")) {
        const expenseStore = database.createObjectStore("expenses", { keyPath: "id" });
        expenseStore.createIndex("tripId", "tripId", { unique: false });
      }

      if (!database.objectStoreNames.contains("journalEntries")) {
        const journalStore = database.createObjectStore("journalEntries", { keyPath: "id" });
        journalStore.createIndex("tripId", "tripId", { unique: false });
      }

      if (!database.objectStoreNames.contains("photos")) {
        const photoStore = database.createObjectStore("photos", { keyPath: "id" });
        photoStore.createIndex("tripId", "tripId", { unique: false });
      }
    };

    request.onsuccess = function (event) {
      db = event.target.result;
      console.log("TravelMateDB v3 connected!");
      resolve(db);
    };

    request.onerror = function (event) {
      console.error("IndexedDB open error:", event.target.error);
      reject("Database connection failed!");
    };
  });
}

async function ensureDatabase() {
  if (!db) await openDatabase();
  return db;
}

// Existing v2 helper functions (signatures preserved)
async function saveDestinations(places) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["destinations"], "readwrite");
    const store = transaction.objectStore("destinations");
    places.forEach((place) => store.put(place));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject("Unable to save destinations!");
  });
}

async function getDestinations() {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["destinations"], "readonly");
    const store = transaction.objectStore("destinations");
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject("Unable to retrieve destinations!");
  });
}

async function saveCurrencyRates(rateData) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["currencyRates"], "readwrite");
    const store = transaction.objectStore("currencyRates");
    store.put(rateData);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject("Unable to save currency rates!");
  });
}

async function getCurrencyRates(base) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["currencyRates"], "readonly");
    const store = transaction.objectStore("currencyRates");
    const request = store.get(base);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject("Unable to retrieve currency rates!");
  });
}

// New generic v3 CRUD helpers (reused by Phase 2 & Phase 3)
async function saveRecord(storeName, record) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readwrite");
    transaction.objectStore(storeName).put(record);
    transaction.oncomplete = () => resolve(record);
    transaction.onerror = () => reject(`Unable to save record in ${storeName}`);
  });
}

async function getAllRecords(storeName) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readonly");
    const request = transaction.objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(`Unable to read ${storeName}`);
  });
}

async function deleteRecord(storeName, id) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readwrite");
    transaction.objectStore(storeName).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(`Unable to delete record from ${storeName}`);
  });
}

async function getRecordsByIndex(storeName, indexName, value) {
  await ensureDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readonly");
    const index = transaction.objectStore(storeName).index(indexName);
    const request = index.getAll(value);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(`Unable to query ${storeName} by ${indexName}`);
  });
}