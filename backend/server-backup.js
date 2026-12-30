
const express = require("express");
const cors = require("cors");
const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");

const app = express();
const PORT = 3000;

// Allow the frontend website to request data
app.use(cors());
app.use(express.json());

let latestECG = {
    value: null,
    connected: false,
    message: "Waiting for ESP32"
};

// API to check backend status
app.get("/api/status", (req, res) => {
    res.json({
        backend: "running",
        deviceConnected: latestECG.connected,
        message: latestECG.message
    });
});

// API to get the latest ECG reading
app.get("/api/ecg", (req, res) => {
    res.json(latestECG);
});

// Start backend server
app.listen(PORT, () => {
    console.log(`ECG backend running at http://localhost:${PORT}`);
    console.log("Waiting to connect ESP32...");
});
