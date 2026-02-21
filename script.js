// --- 1. DATA STORAGE ---
let sessions = {
    morning: { logs: [], metrics: {} },
    evening: { logs: [], metrics: {} }
};

let personalBias = 0; 

// --- 2. SETUP RECORDERS ---
function setupRecorder(sessionType) {
    const input = document.getElementById(sessionType + '-input');
    input.addEventListener('keydown', (e) => {
        sessions[sessionType].logs.push({ key: e.key, action: 'down', time: Date.now() });
    });
    input.addEventListener('keyup', (e) => {
        sessions[sessionType].logs.push({ key: e.key, action: 'up', time: Date.now() });
    });
}
setupRecorder('morning');
setupRecorder('evening');

// --- 3. FEATURE EXTRACTION ---
function calculateMetrics(logs) {
    let holdTimes = [];
    let flightTimes = [];
    let pressMap = {}; 

    logs.forEach((log, index) => {
        if (log.action === 'down') {
            pressMap[log.key] = log.time;
        } else if (log.action === 'up' && pressMap[log.key]) {
            let duration = log.time - pressMap[log.key];
            if (duration < 1000) holdTimes.push(duration);
            delete pressMap[log.key]; 
        }
        if (index > 0 && log.action === 'down' && logs[index-1].action === 'up') {
            let gap = log.time - logs[index-1].time;
            if (gap < 2000) flightTimes.push(gap); 
        }
    });

    let avgHold = holdTimes.length ? holdTimes.reduce((a,b)=>a+b)/holdTimes.length : 0;
    let avgFlight = flightTimes.length ? flightTimes.reduce((a,b)=>a+b)/flightTimes.length : 0;
    
    let mean = avgFlight;
    let variance = flightTimes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / flightTimes.length;
    let stdDev = Math.sqrt(variance);

    return { hold: avgHold, flight: avgFlight, chaos: stdDev };
}

// --- 4. THE AI BRAIN (SENSITIVITY BOOSTED) ---
function runAIModel(metrics, isMorning) {
    let hold_sec = metrics.hold / 1000;
    let flight_sec = metrics.flight / 1000;
    let chaos_sec = metrics.chaos / 1000;

    // SENSITIVITY MULTIPLIER: 6x
    // We boost the weights so that ~100ms delay triggers the alarm (instead of 500ms).
    const brain = {
        "w_hold": 12.9,     // (Was 2.15)
        "w_chaos": 2.7,     // (Was 0.45)
        "w_flight": 14.5    // (Was 2.42) - This is the main speed detector
    };

    let rawScore = 
        (brain.w_hold * hold_sec) + 
        (brain.w_chaos * chaos_sec) + 
        (brain.w_flight * flight_sec);

    if (isMorning) {
        // Force baseline to 20% (-1.386 logit)
        personalBias = -1.386 - rawScore;
        return 0.20; 
    } 
    else {
        let weightedSum = rawScore + personalBias;
        let probability = 1 / (1 + Math.exp(-weightedSum));
        return probability;
    }
}

// --- 5. UI CONTROLLER ---
function analyzeSession(type) {
    const logs = sessions[type].logs;
    if(logs.length < 15) { alert("Please type the full sentence!"); return; }

    const metrics = calculateMetrics(logs);
    sessions[type].metrics = metrics;

    let isMorning = (type === 'morning');
    let fatigueProb = runAIModel(metrics, isMorning);
    let percentage = Math.round(fatigueProb * 100);

    if (isMorning) {
        document.getElementById('morning-card').classList.add('disabled');
        document.getElementById('btn-morning').innerText = "System Calibrated to YOU ✓";
        document.getElementById('evening-card').classList.remove('disabled');
        document.getElementById('evening-input').disabled = false;
        document.getElementById('btn-evening').disabled = false;
        document.getElementById('eve-badge').innerText = "Ready";
        document.getElementById('eve-badge').style.background = "#d5f5e3";

        const stats = document.getElementById('morning-stats');
        stats.style.display = 'grid';
        stats.innerHTML = `
            <div class="stat-item"><div class="stat-val">${Math.round(metrics.hold)}ms</div><div class="stat-label">Hold</div></div>
            <div class="stat-item"><div class="stat-val">${Math.round(metrics.flight)}ms</div><div class="stat-label">Latency</div></div>
            <div class="stat-item"><div class="stat-val">20%</div><div class="stat-label">Base Set</div></div>
        `;
    } 
    else {
        let m = sessions.morning.metrics;
        let holdChange = (metrics.hold - m.hold) / m.hold;
        let flightChange = (metrics.flight - m.flight) / m.flight;
        
        // NOISE FILTER: 10%
        let isStable = (holdChange < 0.10 && flightChange < 0.10);

        let diagnosis = "";
        let className = "";
        
        if (isStable) {
            diagnosis = "✅ YOU ARE FRESH";
            className = "fresh";
            percentage = 20; 
        } 
        else if (fatigueProb > 0.50) {
            diagnosis = "⚠️ MENTAL FATIGUE DETECTED";
            className = "tired";
        } 
        else {
            diagnosis = "✅ FRESH (But slowing down)";
            className = "fresh";
        }

        let holdDiff = Math.round(metrics.hold - m.hold);
        let flightDiff = Math.round(metrics.flight - m.flight);
        let holdSign = holdDiff > 0 ? "+" : "";
        let flightSign = flightDiff > 0 ? "+" : "";

        const box = document.getElementById('result-display');
        box.style.display = 'block';
        box.className = 'result-box ' + className;
        box.innerHTML = `
            <h2>${diagnosis}</h2>
            <p>Fatigue Probability: <b>${percentage}%</b></p>
            <hr style="opacity:0.2; margin:15px 0;">
            <div style="font-size: 0.9rem; text-align: left;">
                <p><b>Cognitive Shifts:</b></p>
                <ul>
                    <li>Processing Speed: <b>${flightSign}${flightDiff}ms</b> (${Math.round(flightChange*100)}%)</li>
                    <li>Motor Lag: <b>${holdSign}${holdDiff}ms</b> (${Math.round(holdChange*100)}%)</li>
                </ul>
            </div>
        `;
    }
}