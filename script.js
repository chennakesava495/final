document.addEventListener("DOMContentLoaded", () => {

  /* ================= CONFIG ================= */
  const API_URL = "http://18.18.48.19:3000/api/shipments";

  /* ================= DOM ELEMENTS ================= */

  const sid = document.getElementById("sid");
  const status = document.getElementById("status");
  const loc = document.getElementById("loc");

  const total = document.getElementById("total");
  const transit = document.getElementById("transit");
  const completed = document.getElementById("completed");

  const temp2 = document.getElementById("temp2");
  const hum2 = document.getElementById("hum2");
  const press2 = document.getElementById("press2");
  const fire2 = document.getElementById("fire2");
  const gas2 = document.getElementById("gas2");
  const vib2 = document.getElementById("vib2");

  const alerts = document.getElementById("alerts");
  const alertTable = document.getElementById("alertTable");

  const mapFrame = document.getElementById("mapFrame");
  const shipmentList = document.getElementById("shipmentList");

  const thTemp = document.getElementById("thTemp");
  const thHum = document.getElementById("thHum");
  const thPressure = document.getElementById("thPressure");
  const thGas = document.getElementById("thGas");
  const thVib = document.getElementById("thVib");

  /* ================= STATE ================= */

  let lastLat = null;
  let lastLon = null;
  let lastGeoTime = 0;
  let lastLocationText = "--";

  let alertState = {
    temp: false,
    hum: false,
    pressure: false,
    fire: false,
    vibration: false,
    gas: false
  };

  let alertTimers = {
    temp: null,
    hum: null,
    pressure: null,
    fire: null,
    vibration: null,
    gas: null
  };

  /* ================= FETCH DATA ================= */

  async function fetchLiveData() {
    try {
      const res = await fetch(API_URL);
      const d = await res.json();
      if (!d || !d.id) return;

      updateSensorValues(d);
      analyzeAlerts(d);

      if (validGPS(d.lat, d.lon)) {
        updateMap(d.lat, d.lon);
        await updateLocationText(d.lat, d.lon);
      }

      updateShipmentSummary(d);

    } catch (e) {
      console.error("Fetch error:", e);
    }
  }

  /* ================= UI ================= */

  function updateSensorValues(d) {
    temp2.innerText = d.temp ?? "--";
    hum2.innerText = d.hum ?? "--";
    press2.innerText = d.pressure ?? d.press ?? "--";
    fire2.innerText = d.fire ?? "--";
    gas2.innerText = (d.gas !== undefined) ? d.gas + " %" : "--";
    vib2.innerText = d.vibration ?? "--";
  }

  function updateShipmentSummary(d) {
    sid.innerText = d.id ?? "--";
    status.innerText = d.status ?? "Unknown";
    loc.innerText = lastLocationText;

    total.innerText = 1;
    transit.innerText = d.status === "In Transit" ? 1 : 0;
    completed.innerText = d.status === "Completed" ? 1 : 0;

    shipmentList.innerHTML = `
      <div class="shipment-item">
        <b>${d.id}</b><br>
        ${lastLocationText}<br>
        Status: <b>${d.status}</b>
      </div>`;
  }

  /* ================= ALERT TABLE ================= */

  function addAlertRow(d, reason) {
    if (!alertTable) return;

    if (
      alertTable.children.length === 1 &&
      alertTable.children[0].children.length === 1
    ) {
      alertTable.innerHTML = "";
    }

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${new Date().toLocaleTimeString()}</td>
      <td>${d.id ?? "--"}</td>
      <td>${d.temp ?? "--"}</td>
      <td>${d.hum ?? "--"}</td>
      <td>${d.pressure ?? d.press ?? "--"}</td>
      <td>${d.fire ?? "--"}</td>
      <td>${d.gas ?? "--"}</td>
      <td>${d.vibration ?? "--"}</td>
      <td>${d.status ?? "--"}</td>
      <td style="color:red;font-weight:bold;">${reason}</td>
    `;

    alertTable.prepend(row);

    while (alertTable.rows.length > 5) {
      alertTable.deleteRow(alertTable.rows.length - 1);
    }
  }

  /* ================= ALERT LOGIC ================= */

  function analyzeAlerts(d) {
    const t = {
      temp: Number(thTemp.value),
      hum: Number(thHum.value),
      pressure: Number(thPressure.value),
      gas: Number(thGas.value),
      vibration: thVib.value
    };

    check(d.temp > t.temp, "temp", "High Temperature", d);
    check(d.hum > t.hum, "hum", "High Humidity", d);
    check((d.pressure ?? d.press) < t.pressure, "pressure", "Low Pressure", d);
    check(d.fire === "Yes", "fire", "Fire Detected", d);
    check(d.vibration === t.vibration, "vibration", "High Vibration", d);
    check(d.gas > t.gas, "gas", "Gas Detected", d);

    alerts.innerText = Object.values(alertState).filter(Boolean).length;
  }

  function check(cond, key, msg, d) {
    if (cond && !alertState[key]) {
      alertState[key] = true;
      addAlertRow(d, msg);

      alertTimers[key] = setInterval(
        () => addAlertRow(d, msg),
        10000
      );
    }

    if (!cond && alertState[key]) {
      clearInterval(alertTimers[key]);
      alertTimers[key] = null;
      alertState[key] = false;
    }
  }

  /* ================= MAP ================= */

  function updateMap(lat, lon) {
    if (lastLat && Math.abs(lat - lastLat) < 0.00005) return;
    lastLat = lat;
    lastLon = lon;

    mapFrame.src =
      `https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.002},${lat - 0.002},${lon + 0.002},${lat + 0.002}&marker=${lat},${lon}`;
  }

  async function updateLocationText(lat, lon) {
    if (Date.now() - lastGeoTime < 10000) return;
    lastGeoTime = Date.now();

    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
        { headers: { "User-Agent": "SmartLogistics" } }
      );
      const j = await r.json();
      lastLocationText =
        j.address?.city ||
        j.address?.town ||
        j.address?.village ||
        j.address?.state ||
        "Unknown";
    } catch {
      lastLocationText = "Unknown";
    }

    loc.innerText = lastLocationText;
  }

  function validGPS(lat, lon) {
    return typeof lat === "number" && typeof lon === "number" &&
           lat !== 0 && lon !== 0;
  }

  /* ================= START ================= */

  fetchLiveData();
  setInterval(fetchLiveData, 2000);

  /* ================= GRAPH ================= */

  let graphChart = null;
  let graphTimer = null;

  function openGraph(sensor) {
    if (graphTimer) clearInterval(graphTimer);

    document.getElementById("dashboardPage").style.display = "none";
    document.getElementById("graphPage").style.display = "block";

    drawGraph(sensor);
  }

  window.backToDashboard = function () {
    document.getElementById("graphPage").style.display = "none";
    document.getElementById("dashboardPage").style.display = "block";
    if (graphTimer) clearInterval(graphTimer);
  };

  function getSensorValue(d, sensor) {
    if (sensor === "pressure") return Number(d.pressure ?? d.press);
    if (sensor === "fire") return d.fire === "Yes" ? 1 : 0;
    if (sensor === "vibration") return d.vibration === "High" ? 1 : 0;
    return Number(d[sensor]);
  }

  function drawGraph(sensor) {
    const canvas = document.getElementById("graphCanvas");
    const ctx = canvas.getContext("2d");

    if (graphChart) graphChart.destroy();

    graphChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: sensor.toUpperCase(),
          data: [],
          borderColor: "#2563eb",
          borderWidth: 2,
          tension: 0.3,
          fill: false
        }]
      },
      options: { responsive: false, animation: false }
    });

    fetchGraph(sensor);
    graphTimer = setInterval(() => fetchGraph(sensor), 2000);
  }

  async function fetchGraph(sensor) {
    const res = await fetch(API_URL);
    const d = await res.json();

    graphChart.data.labels.push(new Date().toLocaleTimeString());
    graphChart.data.datasets[0].data.push(getSensorValue(d, sensor));

    if (graphChart.data.labels.length > 20) {
      graphChart.data.labels.shift();
      graphChart.data.datasets[0].data.shift();
    }

    graphChart.update();
  }

  /* ================= SENSOR CLICK ================= */

  document.querySelector(".sensor-card.temp")
    ?.addEventListener("click", () => openGraph("temp"));

  document.querySelector(".sensor-card.hum")
    ?.addEventListener("click", () => openGraph("hum"));

  document.querySelector(".sensor-card.press")
    ?.addEventListener("click", () => openGraph("pressure"));

  document.querySelector(".sensor-card.fire")
    ?.addEventListener("click", () => openGraph("fire"));

  document.querySelector(".sensor-card.gas")
    ?.addEventListener("click", () => openGraph("gas"));

  document.querySelector(".sensor-card.vib")
    ?.addEventListener("click", () => openGraph("vibration"));

});
