const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// ==================== MIDDLEWARE ====================
app.use(cors()); // Enables cross-origin requests
app.use(express.json()); // Parses incoming JSON request bodies

// Automatically serve your frontend files (index.html, app.js, etc.) 
// This fixes the "Cannot GET /" error when visiting http://localhost:3000
app.use(express.static(path.join(__dirname, 'public')));

// ==================== DATABASE HELPERS ====================

/**
 * Reads application state from the local JSON file.
 * Creates a file with structural fallbacks if it does not exist.
 */
function createInitialData() {
    return {
        teams: {
            'AURA': { points: 0 },
            'HORIZON': { points: 0 },
            'ELEVAND': { points: 0 }
        },
        programs: [],
        registrationOpen: false,
        registrationEndTime: null,
        lastUpdated: Date.now()
    };
}

function normalizeData(dataObject) {
    if (!dataObject || typeof dataObject !== 'object' || Array.isArray(dataObject)) {
        return createInitialData();
    }

    return {
        ...createInitialData(),
        ...dataObject,
        teams: {
            ...createInitialData().teams,
            ...(dataObject.teams || {})
        },
        programs: Array.isArray(dataObject.programs) ? dataObject.programs : []
    };
}

function readDataFromFile() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            const initialStructure = createInitialData();
            fs.writeFileSync(DATA_FILE, JSON.stringify(initialStructure, null, 2));
            return initialStructure;
        }
        const rawData = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(rawData);
        const normalized = normalizeData(parsed);
        fs.writeFileSync(DATA_FILE, JSON.stringify(normalized, null, 2));
        return normalized;
    } catch (error) {
        console.error('Error reading data file database:', error);
        const initialStructure = createInitialData();
        fs.writeFileSync(DATA_FILE, JSON.stringify(initialStructure, null, 2));
        return initialStructure;
    }
}

/**
 * Writes the updated runtime application state securely back into data.json
 */
function writeDataToFile(data) {
    try {
        data.lastUpdated = Date.now();
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error("Error writing data to file database:", error);
        return false;
    }
}

// ==================== API ENDPOINTS ====================

/**
 * Fetch the current state of the database
 * GET http://localhost:3000/api/data
 */
app.get('/api/data', (req, res) => {
    const currentData = readDataFromFile();
    res.json(currentData);
});

/**
 * Save or completely override the state of the database
 * POST http://localhost:3000/api/data
 */
app.post('/api/data', (req, res) => {
    const newData = req.body;
    
    if (!newData || typeof newData !== 'object') {
        return res.status(400).json({ success: false, message: "Invalid payload data received" });
    }

    const success = writeDataToFile(newData);
    if (success) {
        res.json({ success: true, message: "Database file updated successfully", lastUpdated: newData.lastUpdated });
    } else {
        res.status(500).json({ success: false, message: "Internal Server Error: Failed to write data" });
    }
});

// ==================== START SERVER ====================
app.listen(PORT, () => {
    console.log(`===================================================`);
    console.log(`🚀 Artfest Full-Stack Server Now Running!`);
    console.log(`📱 Frontend Application: http://localhost:${PORT}`);
    console.log(`💾 JSON Database API:    http://localhost:${PORT}/api/data`);
    console.log(`===================================================`);
});