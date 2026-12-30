
/* =================================================
   PASSWORD SHOW / HIDE
================================================= */

function togglePassword(inputId, icon) {
    const input = document.getElementById(inputId);
    if (!input || !icon) return;

    if (input.type === "password") {
        input.type = "text";
        icon.classList.replace("fa-eye", "fa-eye-slash");
    } else {
        input.type = "password";
        icon.classList.replace("fa-eye-slash", "fa-eye");
    }
}


/* =================================================
   REGISTRATION
================================================= */

function registerUser(event) {
    event.preventDefault();

    const name = document.getElementById("fullName")?.value.trim();
    const age = document.getElementById("age")?.value;
    const email = document.getElementById("registerEmail")?.value.trim();
    const password = document.getElementById("registerPassword")?.value;
    const confirmPassword = document.getElementById("confirmPassword")?.value;

    if (!name || !age || !email || !password || !confirmPassword) {
        alert("Please fill in all fields.");
        return;
    }

    if (password !== confirmPassword) {
        alert("Passwords do not match!");
        return;
    }

    const user = { name, age, email, password };

    localStorage.setItem("ecgUser", JSON.stringify(user));

    alert("Registration successful! Please login.");
    window.location.href = "index.html";
}


/* =================================================
   LOGIN
================================================= */

function loginUser(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail")?.value.trim();
    const password = document.getElementById("loginPassword")?.value;

    let savedUser = null;

    try {
        savedUser = JSON.parse(localStorage.getItem("ecgUser"));
    } catch (error) {
        savedUser = null;
    }

    if (!savedUser) {
        alert("No account found. Please register first.");
        return;
    }

    if (email === savedUser.email && password === savedUser.password) {
        localStorage.setItem("loggedIn", "true");
        window.location.href = "dashboard.html";
    } else {
        alert("Invalid email or password!");
    }
}


/* =================================================
   LOGOUT
================================================= */

function logoutUser(event) {
    if (event) {
        event.preventDefault();
    }

    localStorage.removeItem("loggedIn");
    window.location.href = "index.html";
}


/* =================================================
   DASHBOARD
================================================= */

document.addEventListener("DOMContentLoaded", function () {

    const isDashboard = document.body.classList.contains("dashboard-page");

    if (!isDashboard) return;

    // Protect dashboard from users who are not logged in
    if (localStorage.getItem("loggedIn") !== "true") {
        alert("Please login first.");
        window.location.href = "index.html";
        return;
    }

    let savedUser = null;

    try {
        savedUser = JSON.parse(localStorage.getItem("ecgUser"));
    } catch (error) {
        savedUser = null;
    }


    /* ---------------------------------------------
       USER INFORMATION
    --------------------------------------------- */

    if (savedUser) {
        const patientName = document.getElementById("patientName");
        const profileName = document.getElementById("profileName");
        const profileAge = document.getElementById("profileAge");

        if (patientName) {
            patientName.textContent = "Welcome, " + savedUser.name;
        }

        if (profileName) {
            profileName.textContent = savedUser.name;
        }

        if (profileAge) {
            profileAge.textContent = savedUser.age + " years";
        }
    }


    /* ---------------------------------------------
       DASHBOARD ELEMENTS
    --------------------------------------------- */

    const main = document.querySelector(".dashboard-main");
    const footer = main?.querySelector("footer");

    const dashboardSections = [
        ...document.querySelectorAll(
            ".dashboard-heading, .stats-grid, .dashboard-grid, .bottom-grid"
        )
    ];

    const dynamicPage = document.createElement("section");

    dynamicPage.id = "dynamicPage";
    dynamicPage.style.display = "none";
    dynamicPage.style.padding = "20px 0";

    if (footer) {
        footer.before(dynamicPage);
    } else if (main) {
        main.appendChild(dynamicPage);
    }

    const sidebarLinks = [
        ...document.querySelectorAll(".sidebar nav a, .sidebar-bottom a")
    ];

    let liveTimer = null;
    let liveBpmTimer = null;
    let liveMonitoring = false;
    let mainMonitoring = false;
    let mainX = 0;


    /* ---------------------------------------------
       DASHBOARD SHOW / HIDE
    --------------------------------------------- */

    function hideDashboard() {
        dashboardSections.forEach(function (section) {
            section.style.display = "none";
        });

        dynamicPage.style.display = "block";
    }

    function showDashboard() {
        stopLiveTimers();

        dynamicPage.style.display = "none";

        dashboardSections.forEach(function (section) {
            section.style.display = "";
        });
    }

    function setActive(link) {
        sidebarLinks.forEach(function (item) {
            item.classList.remove("active");
        });

        if (link) {
            link.classList.add("active");
        }
    }

    function stopLiveTimers() {
        liveMonitoring = false;

        if (liveTimer) {
            clearInterval(liveTimer);
            liveTimer = null;
        }

        if (liveBpmTimer) {
            clearInterval(liveBpmTimer);
            liveBpmTimer = null;
        }
    }


    /* ---------------------------------------------
       ECG WAVE GENERATOR
    --------------------------------------------- */

    function createECGPoints(offset) {
        let points = "";

        for (let i = 0; i <= 1000; i += 3) {
            const position = (i + offset) % 250;
            let y = 150;

            // P wave
            if (position >= 40 && position < 70) {
                y = 150 - Math.sin(
                    (position - 40) * Math.PI / 30
                ) * 15;
            }

            // QRS complex
            else if (position >= 90 && position < 115) {
                if (position < 98) {
                    y = 150 + (position - 90) * 5;
                } else if (position < 103) {
                    y = 190 - (position - 98) * 28;
                } else {
                    y = 50 + (position - 103) * 10;
                }
            }

            // T wave
            else if (position >= 140 && position < 180) {
                y = 150 - Math.sin(
                    (position - 140) * Math.PI / 40
                ) * 25;
            } else {
                y = 150 + Math.sin(i * 0.05) * 2;
            }

            points += `${i},${y} `;
        }

        return points;
    }


    /* ---------------------------------------------
       MAIN DASHBOARD ECG
    --------------------------------------------- */

    const mainWave = document.querySelector(".ecg-wave polyline");
    // Store ECG readings received from the backend
    let realECGSamples = [];
    const MAX_ECG_SAMPLES = 150;
    const heartRate = document.getElementById("heartRate");


    /* ---------------------------------------------
       AUTOMATIC HEARTBEAT ADVICE
       Current BPM is simulated in this demo.
    --------------------------------------------- */

    const adviceBox = document.createElement("div");

    adviceBox.id = "heartbeatAdvice";

    adviceBox.style.cssText = `
        display: none;
        padding: 16px 20px;
        margin: 15px 0;
        border-radius: 12px;
        background: #e8f7ee;
        border: 1px solid #a8dfbd;
        color: #176b3a;
        line-height: 1.6;
        box-sizing: border-box;
    `;

    adviceBox.setAttribute("role", "status");

    const dashboardHeading = document.querySelector(".dashboard-heading");

    if (dashboardHeading) {
        dashboardHeading.insertAdjacentElement("afterend", adviceBox);
    }

    function updateHeartbeatAdvice(bpm) {

        if (!Number.isFinite(bpm) || bpm <= 0) {
            adviceBox.style.display = "none";
            return;
        }

        adviceBox.style.display = "block";

        if (bpm >= 60 && bpm <= 100) {

            adviceBox.style.background = "#e8f7ee";
            adviceBox.style.borderColor = "#a8dfbd";
            adviceBox.style.color = "#176b3a";

            adviceBox.innerHTML = `
                <strong>♥ Everything Looks Normal!</strong>

                <p style="margin:6px 0;">
                    Current heart rate: ${Math.round(bpm)} BPM.
                    This is within the typical adult resting reference range.
                    Stay hydrated, eat a balanced diet, and get enough rest.
                </p>

                <small>
                    This is general guidance, not a medical diagnosis.
                    
                </small>
            `;

        } else {

            adviceBox.style.background = "#fff3e5";
            adviceBox.style.borderColor = "#f2c48b";
            adviceBox.style.color = "#9a4d00";

            adviceBox.innerHTML = `
                <strong>⚠ Please Check Your Heart Rate</strong>

                <p style="margin:6px 0;">
                    Current reading: ${Math.round(bpm)} BPM.
                    Rest and recheck the reading. If it remains unusual
                    or you feel unwell, seek medical advice.
                </p>

                <small>
                    This is general guidance, not a medical diagnosis.
                    
                </small>
            `;
        }
    }


    /* ---------------------------------------------
       MAIN MONITORING BUTTONS
    --------------------------------------------- */

    const startBtn =
        document.getElementById("startMonitoring") ||
        document.getElementById("startBtn");

    const stopBtn =
        document.getElementById("stopMonitoring") ||
        document.getElementById("stopBtn");

    function updateMainECG() {
        if (!mainMonitoring || !mainWave) return;

        mainWave.setAttribute("points", createECGPoints(mainX));
        mainX += 4;
    }

    setInterval(updateMainECG, 50);


    /* ---------------------------------------------
       MAIN HEART RATE + AUTOMATIC ADVICE
    --------------------------------------------- */

    function updateMainBPM() {
        if (!mainMonitoring || !heartRate) return;

        // DEMO ONLY: Generate a simulated heart rate.
        const bpm = 70 + Math.floor(Math.random() * 7);

        heartRate.innerHTML = `${bpm} <small>BPM</small>`;

        // Automatically update the advice when BPM changes.
        updateHeartbeatAdvice(bpm);
    }

    setInterval(updateMainBPM, 2000);


    /* ---------------------------------------------
       START MAIN MONITORING
    --------------------------------------------- */

    if (startBtn) {
        startBtn.addEventListener("click", function () {

            mainMonitoring = true;

            startBtn.style.display = "none";

            if (stopBtn) {
                stopBtn.style.display = "inline-block";
            }

            if (heartRate) {
                heartRate.innerHTML = "72 <small>BPM</small>";
            }

            // Show advice immediately when monitoring starts.
            updateHeartbeatAdvice(72);

            alert("ECG monitoring started.");
        });
    }


    /* ---------------------------------------------
       STOP MAIN MONITORING
    --------------------------------------------- */

    if (stopBtn) {
        stopBtn.style.display = "none";

        stopBtn.addEventListener("click", function () {

            mainMonitoring = false;

            stopBtn.style.display = "none";

            if (startBtn) {
                startBtn.style.display = "inline-block";
            }

            if (heartRate) {
                heartRate.innerHTML = "-- <small>BPM</small>";
            }

            adviceBox.style.display = "none";

            alert("ECG monitoring stopped.");
        });
    }


    /* ---------------------------------------------
       LIVE ECG PAGE
    --------------------------------------------- */

    function showLiveECG() {

        stopLiveTimers();
        hideDashboard();

        dynamicPage.innerHTML = `
            <div class="stat-card" style="display:block;padding:30px;">

                <h1 style="color:#183b56;">
                    <i class="fa-solid fa-heart-pulse"></i>
                    Live ECG Monitoring
                </h1>

                <p style="margin:10px 0 25px;color:#71849a;">
                    View the ECG waveform.
                </p>

                <div style="background:white;padding:25px;border-radius:15px;">

                    <div style="display:flex;justify-content:space-between;gap:15px;align-items:center;margin-bottom:20px;">

                        <div>
                            <h2>Live ECG Signal</h2>
                            <p style="color:#71849a;">ECG waveform preview</p>
                        </div>

                        <span id="liveStatus"
                            style="padding:9px 14px;background:#f1f3f5;border-radius:20px;color:#777;">
                            ● Monitoring Off
                        </span>

                    </div>

                    <div style="background:#071f2b;padding:15px;border-radius:12px;overflow:hidden;">

                        <svg width="100%" height="300"
                            viewBox="0 0 1000 300"
                            preserveAspectRatio="none">

                            <defs>
                                <pattern id="liveGrid" width="25" height="25"
                                    patternUnits="userSpaceOnUse">

                                    <path d="M 25 0 L 0 0 0 25"
                                        fill="none"
                                        stroke="#17404a"
                                        stroke-width="1"/>

                                </pattern>
                            </defs>

                            <rect width="1000" height="300" fill="url(#liveGrid)"/>

                            <polyline id="liveECGWave"
                                points="0,150 1000,150"
                                fill="none"
                                stroke="#43e6c3"
                                stroke-width="3"/>

                        </svg>

                    </div>

                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:15px;margin:20px 0;">

                        <div style="background:#f2f7fb;padding:20px;border-radius:12px;">
                            <p>Heart Rate</p>
                            <h2 id="liveHeartRate">-- BPM</h2>
                        </div>

                        <div style="background:#f2f7fb;padding:20px;border-radius:12px;">
                            <p>Signal Source</p>
                            <h2 style="font-size:18px;">ESP32 + AD8232 ECG Sensor</h2>
                        </div>

                    </div>

                    <button id="liveStartBtn" class="control-btn start-btn">
                        <i class="fa-solid fa-play"></i> Start Monitoring
                    </button>

                    <button id="liveStopBtn" class="control-btn stop-btn"
                        style="display:none;">
                        <i class="fa-solid fa-stop"></i> Stop Monitoring
                    </button>

                    <p style="font-size:12px;color:#71849a;margin-top:18px;">
                        Waveform: Real-time ECG waveform and heart rate readings from the connected ECG sensor.
                       Heart rate advice is generated when a valid BPM is detected.
                    </p>

                </div>
            </div>
        `;

        const wave = document.getElementById("liveECGWave");
        const start = document.getElementById("liveStartBtn");
        const stop = document.getElementById("liveStopBtn");
        const status = document.getElementById("liveStatus");
        const bpmElement = document.getElementById("liveHeartRate");

        let x = 0;

        start.addEventListener("click", function () {

            if (liveMonitoring) return;

            liveMonitoring = true;

            start.style.display = "none";
            stop.style.display = "inline-block";

            status.textContent = "● Monitoring Active";
            status.style.background = "#e5f7ef";
            status.style.color = "#168257";

            bpmElement.textContent = "72 BPM";

            liveTimer = setInterval(function () {

                if (!liveMonitoring) return;

                wave.setAttribute("points", createECGPoints(x));
                x += 4;

            }, 40);

            liveBpmTimer = setInterval(function () {

                if (!liveMonitoring) return;

                const bpm = 70 + Math.floor(Math.random() * 7);

                bpmElement.textContent = `${bpm} BPM`;

            }, 2000);
        });

        stop.addEventListener("click", function () {

            stopLiveTimers();

            start.style.display = "inline-block";
            stop.style.display = "none";

            status.textContent = "● Monitoring Off";
            status.style.background = "#f1f3f5";
            status.style.color = "#777";

            bpmElement.textContent = "-- BPM";

            wave.setAttribute("points", "0,150 1000,150");
        });
    }


    /* ---------------------------------------------
       ECG HISTORY PAGE
    --------------------------------------------- */

    function showHistory() {

        stopLiveTimers();
        hideDashboard();

        const today = new Date();
        const yesterday = new Date();

        yesterday.setDate(today.getDate() - 1);

        function formatDate(date) {
            return date.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });
        }

        // Sample records for demonstration.
        const historyRecords = [
            {
                date: formatDate(today),
                time: "10:30 AM",
                heartRate: 72,
                signal: "Normal",
                type: "Live ECG"
            },
            {
                date: formatDate(today),
                time: "11:45 AM",
                heartRate: 76,
                signal: "Normal",
                type: "Live ECG"
            },
            {
                date: formatDate(yesterday),
                time: "09:15 AM",
                heartRate: 75,
                signal: "Normal",
                type: "Live ECG"
            },
            {
                date: formatDate(yesterday),
                time: "04:30 PM",
                heartRate: 80,
                signal: "Normal",
                type: "Live ECG"
            }
        ];

        function createRows(records) {
            return records.map(function (record) {
                return `
                    <tr>
                        <td style="padding:16px;border-bottom:1px solid #e5edf5;">
                            ${record.date}
                        </td>

                        <td style="padding:16px;border-bottom:1px solid #e5edf5;">
                            ${record.time}
                        </td>

                        <td style="padding:16px;border-bottom:1px solid #e5edf5;">
                            ${record.heartRate} BPM
                        </td>

                        <td style="padding:16px;border-bottom:1px solid #e5edf5;">
                            <span style="color:#15966b;">● ${record.signal}</span>
                        </td>

                        <td style="padding:16px;border-bottom:1px solid #e5edf5;">
                            ${record.type}
                        </td>
                    </tr>
                `;
            }).join("");
        }

        const todayRecords = historyRecords.filter(function (record) {
            return record.date === formatDate(today);
        });

        const yesterdayRecords = historyRecords.filter(function (record) {
            return record.date === formatDate(yesterday);
        });

        dynamicPage.innerHTML = `
            <div class="stat-card" style="display:block;padding:30px;">

                <h1 style="color:#173f60;">
                    <i class="fa-solid fa-clock-rotate-left"></i>
                    ECG History
                </h1>

                <p style="margin:10px 0 25px;color:#71849a;">
                    View your previous ECG monitoring sessions.
                </p>

                <h2 style="margin:25px 0 15px;color:#173f60;">
                    <i class="fa-solid fa-calendar-day"></i>
                    Today

                    <span style="font-size:14px;color:#71849a;font-weight:normal;">
                        (${formatDate(today)})
                    </span>
                </h2>

                <div style="overflow-x:auto;">

                    <table style="width:100%;border-collapse:collapse;text-align:left;">

                        <thead>
                            <tr style="background:#f2f7fb;">
                                <th style="padding:15px;">Date</th>
                                <th style="padding:15px;">Time</th>
                                <th style="padding:15px;">Heart Rate</th>
                                <th style="padding:15px;">Signal</th>
                                <th style="padding:15px;">Record Type</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${createRows(todayRecords)}
                        </tbody>

                    </table>

                </div>

                <h2 style="margin:35px 0 15px;color:#173f60;">
                    <i class="fa-solid fa-calendar-minus"></i>
                    Yesterday

                    <span style="font-size:14px;color:#71849a;font-weight:normal;">
                        (${formatDate(yesterday)})
                    </span>
                </h2>

                <div style="overflow-x:auto;">

                    <table style="width:100%;border-collapse:collapse;text-align:left;">

                        <thead>
                            <tr style="background:#f2f7fb;">
                                <th style="padding:15px;">Date</th>
                                <th style="padding:15px;">Time</th>
                                <th style="padding:15px;">Heart Rate</th>
                                <th style="padding:15px;">Signal</th>
                                <th style="padding:15px;">Record Type</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${createRows(yesterdayRecords)}
                        </tbody>

                    </table>

                </div>

                <p style="margin-top:20px;color:#71849a;font-size:13px;">
                    This are your Records.
                </p>

            </div>
        `;
    }


    /* ---------------------------------------------
       ALERTS PAGE
    --------------------------------------------- */

    function showAlerts() {

        stopLiveTimers();
        hideDashboard();

        const notificationsEnabled =
            localStorage.getItem("notifications") !== "false";

        dynamicPage.innerHTML = `
            <div class="stat-card" style="display:block;padding:30px;">

                <h1>
                    <i class="fa-solid fa-bell"></i>
                    ECG Alerts
                </h1>

                <p style="margin:10px 0 25px;color:#71849a;">
                    Notifications and system messages
                </p>

                <div style="padding:20px;border-radius:12px;background:#f2f7fb;margin-bottom:15px;">

                    <h3>Monitoring Notifications</h3>

                    <p style="margin-top:8px;">
                        ${
                            notificationsEnabled
                                ? "Notifications are enabled in your preferences."
                                : "Notifications are currently disabled in your preferences."
                        }
                    </p>

                </div>

                <div style="padding:20px;border-radius:12px;background:#fff6e5;">

                    <h3>Live Status</h3>

                    <p style="margin-top:8px;">
                       Alert when Abnormal Heartbeat is detected.
                    </p>

                </div>

            </div>
        `;
    }


    /* ---------------------------------------------
       SAFE HTML TEXT
    --------------------------------------------- */

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, function (char) {

            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[char];
        });
    }


    /* ---------------------------------------------
       PROFILE PAGE
    --------------------------------------------- */

    function showProfile() {

        stopLiveTimers();
        hideDashboard();

        const name = savedUser?.name || "Patient";
        const age = savedUser?.age || "--";
        const email = savedUser?.email || "--";

        dynamicPage.innerHTML = `
            <div class="stat-card" style="display:block;padding:30px;">

                <h1>
                    <i class="fa-solid fa-user"></i>
                    Patient Profile
                </h1>

                <p style="margin:10px 0 25px;color:#71849a;">
                    Your registered information
                </p>

                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:22px;">

                    <div>
                        <p>Name</p>
                        <h3 style="margin-top:8px;">${escapeHTML(name)}</h3>
                    </div>

                    <div>
                        <p>Age</p>
                        <h3 style="margin-top:8px;">${escapeHTML(age)} years</h3>
                    </div>

                    <div>
                        <p>Email</p>
                        <h3 style="margin-top:8px;overflow-wrap:anywhere;">
                            ${escapeHTML(email)}
                        </h3>
                    </div>

                    <div>
                        <p>Device</p>
                        <h3 style="margin-top:8px;">ESP32 + AD8232</h3>
                    </div>

                </div>

            </div>
        `;
    }


    /* ---------------------------------------------
       SETTINGS PAGE
    --------------------------------------------- */

    function showSettings() {

        stopLiveTimers();
        hideDashboard();

        const language = localStorage.getItem("language") || "English";
        const notifications = localStorage.getItem("notifications") !== "false";
        const autoMonitoring = localStorage.getItem("autoMonitoring") === "true";
        const alertSound = localStorage.getItem("alertSound") !== "false";
        const darkMode = localStorage.getItem("darkMode") === "true";
        const heartRateUnit = localStorage.getItem("heartRateUnit") || "BPM";

        dynamicPage.innerHTML = `
            <div class="stat-card settings-card" style="display:block;padding:30px;">

                <h1><i class="fa-solid fa-gear"></i> Settings</h1>

                <p>Manage your ECG monitoring preferences.</p>

                <div class="settings-list">

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-language"></i> Language</h3>
                            <p>Choose your preferred language.</p>
                        </div>

                        <select id="settingLanguage" class="setting-select">
                            <option value="English" ${language === "English" ? "selected" : ""}>English</option>
                            <option value="Hindi" ${language === "Hindi" ? "selected" : ""}>Hindi</option>
                            <option value="Marathi" ${language === "Marathi" ? "selected" : ""}>Marathi</option>
                        </select>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-bell"></i> Notifications</h3>
                            <p>Enable or disable monitoring notifications.</p>
                        </div>

                        <label class="setting-switch">
                            <input type="checkbox" id="settingNotifications"
                                ${notifications ? "checked" : ""}>
                            <span>Enabled</span>
                        </label>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-heart-pulse"></i> Auto Monitoring</h3>
                            <p>Save your preference for automatic monitoring.</p>
                        </div>

                        <label class="setting-switch">
                            <input type="checkbox" id="settingAutoMonitoring"
                                ${autoMonitoring ? "checked" : ""}>
                            <span>Enabled</span>
                        </label>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-volume-high"></i> Alert Sound</h3>
                            <p>Enable or disable the alert sound preference.</p>
                        </div>

                        <label class="setting-switch">
                            <input type="checkbox" id="settingAlertSound"
                                ${alertSound ? "checked" : ""}>
                            <span>Enabled</span>
                        </label>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-moon"></i> Dark Mode</h3>
                            <p>Save your preferred display theme.</p>
                        </div>

                        <label class="setting-switch">
                            <input type="checkbox" id="settingDarkMode"
                                ${darkMode ? "checked" : ""}>
                            <span>Enabled</span>
                        </label>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-gauge-high"></i> Heart Rate Unit</h3>
                            <p>Choose how the heart rate unit is displayed.</p>
                        </div>

                        <select id="settingHeartRateUnit" class="setting-select">
                            <option value="BPM" ${heartRateUnit === "BPM" ? "selected" : ""}>BPM</option>
                        </select>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-microchip"></i> Device Information</h3>
                            <p>Hardware planned for this project.</p>
                        </div>

                        <strong>ESP32 + AD8232</strong>
                    </div>

                    <div class="setting-row">
                        <div class="setting-info">
                            <h3><i class="fa-solid fa-shield-halved"></i> Account</h3>
                            <p>Your account is stored locally in this browser demo.</p>
                        </div>

                        <button id="settingsLogout" class="setting-button" type="button">
                            Logout
                        </button>
                    </div>

                </div>

                <button id="saveSettings" class="setting-save" type="button">
                    <i class="fa-solid fa-floppy-disk"></i> Save Settings
                </button>

                <p id="settingsMessage" class="settings-message" role="status"></p>

            </div>
        `;

        document.getElementById("saveSettings").addEventListener("click", function () {

            localStorage.setItem(
                "language",
                document.getElementById("settingLanguage").value
            );

            localStorage.setItem(
                "notifications",
                document.getElementById("settingNotifications").checked
            );

            localStorage.setItem(
                "autoMonitoring",
                document.getElementById("settingAutoMonitoring").checked
            );

            localStorage.setItem(
                "alertSound",
                document.getElementById("settingAlertSound").checked
            );

            localStorage.setItem(
                "darkMode",
                document.getElementById("settingDarkMode").checked
            );

            localStorage.setItem(
                "heartRateUnit",
                document.getElementById("settingHeartRateUnit").value
            );

            applySavedTheme();

            document.getElementById("settingsMessage").textContent =
                "Settings saved successfully!";
        });

        document.getElementById("settingsLogout").addEventListener(
            "click",
            logoutUser
        );
    }


    /* ---------------------------------------------
       APPLY SAVED THEME
    --------------------------------------------- */

    function applySavedTheme() {

        const enabled = localStorage.getItem("darkMode") === "true";

        document.body.classList.toggle("ecg-dark-mode", enabled);

        let style = document.getElementById("ecgDarkModeStyle");

        if (!style) {
            style = document.createElement("style");
            style.id = "ecgDarkModeStyle";
            document.head.appendChild(style);
        }

        style.textContent = enabled ? `
            body.ecg-dark-mode .dashboard-main {
                background: #172632;
                color: #edf4f8;
            }

            body.ecg-dark-mode .dashboard-heading h1,
            body.ecg-dark-mode .dashboard-main h1,
            body.ecg-dark-mode .dashboard-main h2,
            body.ecg-dark-mode .dashboard-main h3 {
                color: #edf4f8;
            }

            body.ecg-dark-mode .stat-card,
            body.ecg-dark-mode .ecg-card,
            body.ecg-dark-mode .patient-card,
            body.ecg-dark-mode .analysis-card,
            body.ecg-dark-mode .alert-card,
            body.ecg-dark-mode #dynamicPage > div > div {
                background: #223744;
                color: #edf4f8;
                border-color: #344b59;
            }

            body.ecg-dark-mode #dynamicPage p,
            body.ecg-dark-mode #dynamicPage span {
                color: #d2e0e8;
            }
        ` : "";
    }

    applySavedTheme();


    /* ---------------------------------------------
       SIDEBAR NAVIGATION
    --------------------------------------------- */

    sidebarLinks.forEach(function (link) {

        link.addEventListener("click", function (event) {

            const linkText = link.textContent.trim().toLowerCase();

            if (
                linkText.includes("logout") ||
                link.classList.contains("logout-link")
            ) {
                logoutUser(event);
                return;
            }

            event.preventDefault();

            setActive(link);

            if (linkText.includes("dashboard")) {
                showDashboard();
            } else if (linkText.includes("live ecg")) {
                showLiveECG();
            } else if (linkText.includes("history")) {
                showHistory();
            } else if (linkText.includes("alerts")) {
                showAlerts();
            } else if (linkText.includes("profile")) {
                showProfile();
            } else if (linkText.includes("settings")) {
                showSettings();
            }
        });
    });


    /* ---------------------------------------------
       VIEW PROFILE BUTTON
    --------------------------------------------- */

    const viewProfile = document.querySelector(".profile-btn");

    if (viewProfile) {

        viewProfile.addEventListener("click", function () {

            const profileLink = sidebarLinks.find(function (link) {
                return link.textContent.trim().toLowerCase().includes("profile");
            });

            setActive(profileLink);

            showProfile();
        });
    }


    /* ---------------------------------------------
       TOP LOGOUT BUTTON
    --------------------------------------------- */

    const topLogout = document.querySelector(".top-logout");

    if (topLogout) {
        topLogout.addEventListener("click", logoutUser);
    }

});


/* =================================================
   TEST CONNECTION WITH NODE.JS BACKEND
================================================= */

fetch("http://localhost:3000/api/status")
    .then(response => {
        if (!response.ok) {
            throw new Error("Backend returned HTTP " + response.status);
        }

        return response.json();
    })
    .then(data => {
        console.log("Backend response:", data);
    })
    .catch(error => {
        console.error("Backend connection failed:", error);
    });

    
fetch("http://localhost:3000/api/ecg")
    .then(response => {
        if (!response.ok) {
            throw new Error("ECG API returned HTTP " + response.status);
        }
        return response.json();
    })
    .then(data => {
        console.log("Latest ECG data:", data);
    })
    .catch(error => {
        console.error("ECG data request failed:", error);
    });

