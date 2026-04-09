(() => {
  "use strict";

  const STORAGE_KEY = "reaction-rush-history-v1";
  const WAIT_MIN_MS = 1200;
  const WAIT_MAX_MS = 3200;
  const RESPONSE_TIMEOUT_MS = 2800;
  const MAX_HISTORY_ITEMS = 12;

  const startBtn = document.getElementById("start-btn");
  const resetHistoryBtn = document.getElementById("reset-history-btn");
  const trialCountSelect = document.getElementById("trial-count");
  const playfield = document.getElementById("playfield");
  const stimulus = document.getElementById("stimulus");
  const promptEl = document.getElementById("prompt");
  const feedbackEl = document.getElementById("feedback");
  const summaryEl = document.getElementById("summary");
  const trialResultsEl = document.getElementById("trial-results");
  const historyResultsEl = document.getElementById("history-results");
  const trialLabelEl = document.getElementById("trial-label");
  const stateLabelEl = document.getElementById("state-label");
  const progressFillEl = document.getElementById("progress-fill");

  let gameState = "idle";
  let totalTrials = 0;
  let currentTrial = 0;
  let reactionTimes = [];
  let falseStarts = 0;
  let trialRecords = [];
  let trialReadyAt = 0;
  let waitTimerId = null;
  let timeoutTimerId = null;
  let sessionInProgress = false;

  init();

  function init() {
    playfield.addEventListener("click", handlePlayerInput);
    playfield.addEventListener("touchstart", handlePlayerInput, { passive: true });
    playfield.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        handlePlayerInput();
      }
    });

    startBtn.addEventListener("click", beginSession);
    resetHistoryBtn.addEventListener("click", resetHistory);

    renderHistory();
    renderIdleState();
  }

  function beginSession() {
    if (sessionInProgress) return;

    totalTrials = Number.parseInt(trialCountSelect.value, 10);
    if (!Number.isFinite(totalTrials) || totalTrials <= 0) {
      totalTrials = 8;
    }

    sessionInProgress = true;
    currentTrial = 0;
    reactionTimes = [];
    falseStarts = 0;
    trialRecords = [];
    clearTimers();
    setFeedback("");
    trialResultsEl.innerHTML = "";
    summaryEl.textContent = "Session in progress...";
    startBtn.disabled = true;
    trialCountSelect.disabled = true;
    playfield.focus();

    updateProgress();
    nextTrial();
  }

  function nextTrial() {
    if (!sessionInProgress) return;
    if (currentTrial >= totalTrials) {
      finishSession();
      return;
    }

    currentTrial += 1;
    gameState = "waiting";
    stateLabelEl.textContent = "Get ready...";
    promptEl.textContent = "Wait for the circle. Don't tap early!";
    setFeedback("");
    hideStimulus();
    updateProgress();
    playfield.classList.add("waiting");
    playfield.classList.remove("active");

    const delay = randomInt(WAIT_MIN_MS, WAIT_MAX_MS);
    waitTimerId = window.setTimeout(() => {
      showStimulus();
      gameState = "active";
      trialReadyAt = performance.now();
      promptEl.textContent = "GO! Tap now!";
      stateLabelEl.textContent = "React!";
      playfield.classList.remove("waiting");
      playfield.classList.add("active");

      timeoutTimerId = window.setTimeout(() => {
        if (gameState === "active") {
          recordMiss();
          queueNextTrial();
        }
      }, RESPONSE_TIMEOUT_MS);
    }, delay);
  }

  function handlePlayerInput() {
    if (!sessionInProgress) return;

    if (gameState === "waiting") {
      falseStarts += 1;
      setFeedback("Too soon! Wait for the circle.", "bad");
      promptEl.textContent = "False start! Stay calm for the next one.";
      trialRecords.push({
        trial: currentTrial,
        status: "false-start",
        ms: null,
      });
      clearTimers();
      queueNextTrial();
      return;
    }

    if (gameState !== "active") {
      return;
    }

    clearTimeout(timeoutTimerId);
    timeoutTimerId = null;

    const reaction = Math.max(0, Math.round(performance.now() - trialReadyAt));
    reactionTimes.push(reaction);
    trialRecords.push({
      trial: currentTrial,
      status: "ok",
      ms: reaction,
    });

    hideStimulus();
    gameState = "transition";
    playfield.classList.remove("active");

    setFeedback(buildSpeedFeedback(reaction), "good");
    promptEl.textContent = `Nice! ${reaction} ms`;
    queueNextTrial();
  }

  function queueNextTrial() {
    window.setTimeout(nextTrial, 800);
  }

  function recordMiss() {
    hideStimulus();
    gameState = "transition";
    playfield.classList.remove("active");
    trialRecords.push({
      trial: currentTrial,
      status: "miss",
      ms: null,
    });
    setFeedback("Missed it! Try to tap faster next round.", "warn");
    promptEl.textContent = "No response registered.";
  }

  function finishSession() {
    sessionInProgress = false;
    gameState = "idle";
    clearTimers();
    hideStimulus();
    startBtn.disabled = false;
    trialCountSelect.disabled = false;
    playfield.classList.remove("active", "waiting");
    stateLabelEl.textContent = "Complete";
    promptEl.textContent = "Session complete. Review your results below.";

    const validCount = reactionTimes.length;
    const average = validCount > 0 ? Math.round(mean(reactionTimes)) : null;
    const best = validCount > 0 ? Math.min(...reactionTimes) : null;

    summaryEl.textContent =
      validCount > 0
        ? `Average: ${average} ms · Best: ${best} ms · False starts: ${falseStarts}`
        : `No valid taps recorded. False starts: ${falseStarts}`;

    renderTrialResults();
    storeSession({
      timestamp: new Date().toISOString(),
      totalTrials,
      validCount,
      averageMs: average,
      bestMs: best,
      falseStarts,
      trialRecords,
    });
    renderHistory();
  }

  function renderTrialResults() {
    trialResultsEl.innerHTML = "";
    for (const result of trialRecords) {
      const li = document.createElement("li");
      if (result.status === "ok") {
        li.textContent = `Trial ${result.trial}: ${result.ms} ms`;
      } else if (result.status === "false-start") {
        li.textContent = `Trial ${result.trial}: False start`;
      } else {
        li.textContent = `Trial ${result.trial}: Missed`;
      }
      trialResultsEl.appendChild(li);
    }
  }

  function renderHistory() {
    historyResultsEl.innerHTML = "";
    const history = readHistory();

    if (history.length === 0) {
      const li = document.createElement("li");
      li.textContent = "No local session history yet.";
      historyResultsEl.appendChild(li);
      return;
    }

    for (const session of history) {
      const li = document.createElement("li");
      const when = new Date(session.timestamp).toLocaleString();
      const avg =
        typeof session.averageMs === "number" ? `${session.averageMs} ms` : "n/a";
      const best = typeof session.bestMs === "number" ? `${session.bestMs} ms` : "n/a";
      li.textContent = `${when} — Avg ${avg}, Best ${best}, False starts ${session.falseStarts}`;
      historyResultsEl.appendChild(li);
    }
  }

  function renderIdleState() {
    trialLabelEl.textContent = "Trial 0 / 0";
    stateLabelEl.textContent = "Ready";
    promptEl.textContent = "Press start to begin your session.";
    setFeedback("");
    updateProgress();
  }

  function updateProgress() {
    trialLabelEl.textContent = `Trial ${Math.min(currentTrial, totalTrials)} / ${totalTrials}`;
    const completed = trialRecords.length;
    const ratio = totalTrials > 0 ? Math.min(1, completed / totalTrials) : 0;
    progressFillEl.style.width = `${Math.round(ratio * 100)}%`;
  }

  function showStimulus() {
    const bounds = playfield.getBoundingClientRect();
    const size = Math.max(70, Math.min(100, bounds.width * 0.18));
    const x = Math.max(8, Math.random() * (bounds.width - size - 16));
    const y = Math.max(8, Math.random() * (bounds.height - size - 16));
    stimulus.style.width = `${size}px`;
    stimulus.style.left = `${x}px`;
    stimulus.style.top = `${y}px`;
    stimulus.classList.add("visible");
  }

  function hideStimulus() {
    stimulus.classList.remove("visible");
  }

  function setFeedback(text, type = "") {
    feedbackEl.className = "feedback";
    if (type) {
      feedbackEl.classList.add(type);
    }
    feedbackEl.textContent = text;
  }

  function clearTimers() {
    if (waitTimerId) {
      clearTimeout(waitTimerId);
      waitTimerId = null;
    }
    if (timeoutTimerId) {
      clearTimeout(timeoutTimerId);
      timeoutTimerId = null;
    }
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function mean(values) {
    return values.reduce((acc, item) => acc + item, 0) / values.length;
  }

  function buildSpeedFeedback(ms) {
    if (ms < 220) return `Lightning fast! ${ms} ms`;
    if (ms < 300) return `Great reflexes! ${ms} ms`;
    if (ms < 380) return `Solid reaction! ${ms} ms`;
    return `Good effort! ${ms} ms`;
  }

  function storeSession(sessionSummary) {
    const history = readHistory();
    history.unshift(sessionSummary);
    const trimmed = history.slice(0, MAX_HISTORY_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  }

  function readHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function resetHistory() {
    localStorage.removeItem(STORAGE_KEY);
    renderHistory();
    setFeedback("Local history cleared.", "warn");
  }
})();
