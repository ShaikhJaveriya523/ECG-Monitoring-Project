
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
    leadsOff: true,
    message: "Waiting for ESP32"
};

// Configure the ESP32 serial connection
const port = new SerialPort({
    path: "COM3",
    baudRate: 115200,
    autoOpen: false
});

const parser = port.pipe(new ReadlineParser({ delimiter: "\r\n" }));

port.on("open", () => {
    latestECG.message = "ESP32 connected; waiting for readings";
    console.log("ESP32 connected on COM3");
});

port.on("error", (error) => {
    latestECG.connected = false;
    latestECG.message = "Serial connection error: " + error.message;
    console.log(latestECG.message);
});

port.on("close", () => {
    latestECG.connected = false;
    latestECG.value = null;
    latestECG.message = "ESP32 disconnected";
    console.log(latestECG.message);
});

// Read each line sent by the ESP32
parser.on("data", (line) => {
    const value = Number(line.trim());

    if (!Number.isInteger(value) || value < 0 || value > 4095) {
        return;
    }

    latestECG.connected = true;

    if (value === 0) {
        latestECG.value = null;
        latestECG.leadsOff = true;
        latestECG.message = "Leads disconnected or no valid reading";
        return;
    }

    latestECG.value = value;
    latestECG.leadsOff = false;
    latestECG.message = "Receiving ECG readings";
});

// API to check backend status
app.get("/api/status", (req, res) => {
    res.json({
        backend: "running",
        deviceConnected: latestECG.connected,
        leadsOff: latestECG.leadsOff,
        message: latestECG.message
    });
});


/* API to get ECG data */
app.get("/api/ecg", (req, res) => {
    if (req.query.demo === "true") {
        return res.json({
            value: Math.floor(1500 + Math.random() * 1000),
            connected: false,
            leadsOff: false,
            simulated: true,
            message: "Demo ECG data — not from the sensor"
        });
    }

    res.json(latestECG);
});
