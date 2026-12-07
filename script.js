(function () {
  "use strict";

  /* ---------- Elements ---------- */
  const $ = id => document.getElementById(id);
  const el = {
    timer: $("timer"), status: $("status"), statusText: $("statusText"),
    start: $("startBtn"), pause: $("pauseBtn"), lap: $("lapBtn"), reset: $("resetBtn"),
    list: $("lapList"), empty: $("emptyState"), cols: document.querySelector(".lap-cols"), lapCount: $("lapCount"),
    count: $("statCount"), fast: $("statFast"), slow: $("statSlow"), avg: $("statAvg")
  };

  /* ---------- State ---------- */
  let elapsedBefore = 0;   // ms accumulated before the current run
  let startedAt = 0;       // performance.now() when the current run began
  let running = false;
  let rafId = null;
  let laps = [];           // { total, time } in ms, oldest first

  const now = () => elapsedBefore + (running ? performance.now() - startedAt : 0);

  /* ---------- Formatting ---------- */
  const pad = n => String(n).padStart(2, "0");

  // HH:MM:SS:MS (hundredths)
  function formatFull(ms) {
    const cs = Math.floor(ms / 10);
    return [Math.floor(cs / 360000), Math.floor(cs / 6000) % 60, Math.floor(cs / 100) % 60, cs % 100].map(pad).join(":");
  }
  // Compact for laps: MM:SS:MS, with hours only when needed
  function formatShort(ms) {
    const f = formatFull(ms);
    return f.startsWith("00:") ? f.slice(3) : f;
  }
  const formatDiff = ms => (ms < 0 ? "-" : "+") + formatShort(Math.abs(ms));

  /* ---------- Display loop ---------- */
  function tick() {
    el.timer.textContent = formatFull(now());
    if (running) rafId = requestAnimationFrame(tick);
  }

  /* ---------- UI state ---------- */
  function setState(state, label) {
    el.status.dataset.state = state;
    el.statusText.textContent = label;
    const hasTime = now() > 0 || laps.length > 0;
    el.start.disabled = running;
    el.start.textContent = state === "paused" ? "Resume" : "Start";
    el.pause.disabled = !running;
    el.lap.disabled = !running;
    el.reset.disabled = !hasTime;
  }

  /* ---------- Controls ---------- */
  function start() {
    if (running) return;                 // never run two timers
    running = true;
    startedAt = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
    setState("running", "Running");
  }

  function pause() {
    if (!running) return;
    elapsedBefore = now();
    running = false;
    cancelAnimationFrame(rafId);
    tick();
    setState("paused", "Paused");
  }

  function reset() {
    if (laps.length && !confirm("Reset the stopwatch and clear all " + laps.length + " recorded laps?")) return;
    running = false;
    cancelAnimationFrame(rafId);
    elapsedBefore = 0;
    laps = [];
    tick();
    renderLaps();
    setState("ready", "Ready");
  }

  function lap() {
    if (!running) return;
    const total = now();
    const prevTotal = laps.length ? laps[laps.length - 1].total : 0;
    laps.push({ total, time: total - prevTotal });
    renderLaps(true);
  }

  /* ---------- Laps ---------- */
  function renderLaps(flashLatest) {
    const n = laps.length;
    const times = laps.map(l => l.time);
    const min = Math.min(...times), max = Math.max(...times);
    const marks = n > 1;   // fastest/slowest only meaningful with 2+ laps

    el.list.innerHTML = "";
    // Newest lap first
    for (let i = n - 1; i >= 0; i--) {
      const l = laps[i];
      const li = document.createElement("li");
      if (marks && l.time === min) li.classList.add("fastest");
      if (marks && l.time === max) li.classList.add("slowest");
      if (flashLatest && i === n - 1) li.classList.add("new");

      let diffText = "--", diffClass = "diff";
      if (i > 0) {
        const d = l.time - laps[i - 1].time;
        diffText = formatDiff(d);
        diffClass += d > 0 ? " up" : d < 0 ? " down" : "";
      }
      li.innerHTML = '<span class="num">' + pad(i + 1) + '</span><span class="time">' + formatShort(l.time) +
        '</span><span class="' + diffClass + '">' + diffText + '</span><span>' + formatShort(l.total) + "</span>";
      el.list.appendChild(li);
    }

    el.empty.hidden = n > 0;
    el.cols.hidden = n === 0;
    el.list.hidden = n === 0;
    el.lapCount.textContent = n + (n === 1 ? " lap" : " laps");
    el.count.textContent = n;
    el.fast.textContent = n ? formatShort(min) : "--";
    el.slow.textContent = n ? formatShort(max) : "--";
    el.avg.textContent = n ? formatShort(times.reduce((a, b) => a + b, 0) / n) : "--";
    el.reset.disabled = !(now() > 0 || n > 0);
  }

  /* ---------- Events ---------- */
  el.start.addEventListener("click", start);
  el.pause.addEventListener("click", pause);
  el.lap.addEventListener("click", lap);
  el.reset.addEventListener("click", reset);

  document.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.closest("button") && e.code === "Space") return; // let a focused button handle Space itself
    const key = e.key.toLowerCase();
    if (e.code === "Space") { e.preventDefault(); running ? pause() : start(); }
    else if (key === "l") lap();
    else if (key === "r" && !el.reset.disabled) reset();
  });

  $("year").textContent = new Date().getFullYear();
  renderLaps();
  setState("ready", "Ready");
})();
