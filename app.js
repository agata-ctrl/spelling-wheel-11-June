const wheelSegments = [
  { label: "100", type: "points", value: 100, color: "#2878b9", weight: 1 },
  { label: "200", type: "points", value: 200, color: "#ffd44f", weight: 1 },
  { label: "BANKRUPT", type: "bankrupt", value: 0, color: "#172026", weight: 1 },
  { label: "150", type: "points", value: 150, color: "#55b867", weight: 1 },
  { label: "FREE LETTER", type: "free", value: 0, color: "#8d63c7", weight: 1 },
  { label: "300", type: "points", value: 300, color: "#ff6b5f", weight: 1 },
  { label: "LOSE TURN", type: "miss", value: 0, color: "#60717d", weight: 1 },
  { label: "250", type: "points", value: 250, color: "#00a798", weight: 1 },
  { label: "JACKPOT", type: "points", value: 500, color: "#f39c2f", weight: 0.85 },
  { label: "50", type: "points", value: 50, color: "#b7d96c", weight: 1 }
];

const state = {
  players: [],
  words: [],
  usedWords: [],
  currentWord: "",
  revealed: new Set(),
  usedLetters: new Set(),
  playerIndex: 0,
  round: 1,
  wordsPerRound: 3,
  wordsCompletedInRound: 0,
  wordSolved: false,
  spinValue: null,
  canGuess: false,
  wheelAngle: 0,
  spinning: false,
  pressStartedAt: 0
};

const els = {
  setupScreen: document.querySelector("#setupScreen"),
  gameScreen: document.querySelector("#gameScreen"),
  setupForm: document.querySelector("#setupForm"),
  player3Wrap: document.querySelector("#player3Wrap"),
  roundNumber: document.querySelector("#roundNumber"),
  turnTitle: document.querySelector("#turnTitle"),
  scoreboard: document.querySelector("#scoreboard"),
  wheelCanvas: document.querySelector("#wheelCanvas"),
  spinButton: document.querySelector("#spinButton"),
  wheelResult: document.querySelector("#wheelResult"),
  wheelPop: document.querySelector("#wheelPop"),
  bankruptBlast: document.querySelector("#bankruptBlast"),
  puzzleWord: document.querySelector("#puzzleWord"),
  letterInput: document.querySelector("#letterInput"),
  guessLetterButton: document.querySelector("#guessLetterButton"),
  solveInput: document.querySelector("#solveInput"),
  solveButton: document.querySelector("#solveButton"),
  usedLetters: document.querySelector("#usedLetters"),
  messageLog: document.querySelector("#messageLog"),
  newRoundButton: document.querySelector("#newRoundButton"),
  resetButton: document.querySelector("#resetButton")
};

const ctx = els.wheelCanvas.getContext("2d");
const alphabet = "abcdefghijklmnopqrstuvwxyz";
const jacobBankruptWeight = 0.6;
const pointerAngle = -Math.PI / 2;

function normalizeWord(word) {
  return word.trim().toLowerCase().replace(/[^a-z]/g, "");
}

function getPlayerCount() {
  return Number(document.querySelector("input[name='playerCount']:checked").value);
}

function currentPlayer() {
  return state.players[state.playerIndex];
}

function addRoundPoints(points) {
  currentPlayer().roundScore += points;
}

function drawWheel() {
  const canvas = els.wheelCanvas;
  const center = canvas.width / 2;
  const radius = center - 20;
  const layout = wheelLayout();

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const plateGradient = ctx.createRadialGradient(center, center, radius * 0.25, center, center, radius + 20);
  plateGradient.addColorStop(0, "#ffffff");
  plateGradient.addColorStop(0.72, "#f2f8f9");
  plateGradient.addColorStop(1, "#bfd1d5");
  ctx.beginPath();
  ctx.arc(center, center, radius + 18, 0, Math.PI * 2);
  ctx.fillStyle = plateGradient;
  ctx.fill();

  ctx.save();
  ctx.translate(center, center);
  ctx.rotate(state.wheelAngle);

  layout.forEach(({ segment, start, end }) => {
    const arc = end - start;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = segment.color;
    ctx.fill();

    const shine = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    shine.addColorStop(0, "rgba(255,255,255,0.42)");
    shine.addColorStop(0.55, "rgba(255,255,255,0.05)");
    shine.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = shine;
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.82)";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.save();
    const mid = start + arc / 2;
    const worldMid = normalizeAngle(state.wheelAngle + mid);
    ctx.rotate(mid);
    ctx.translate(radius * 0.6, 0);
    if (Math.cos(worldMid) < 0) ctx.rotate(Math.PI);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = segment.color === "#172026" || segment.color === "#60717d" ? "#fff" : "#172026";
    ctx.shadowColor = segment.color === "#172026" || segment.color === "#60717d" ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.48)";
    ctx.shadowBlur = 2;
    const lines = segmentLabelLines(segment.label);
    ctx.font = wheelLabelFont(segment.label, lines.length);
    lines.forEach((line, lineIndex) => {
      const offset = (lineIndex - (lines.length - 1) / 2) * 22;
      ctx.fillText(line, 0, offset, labelMaxWidth(segment.label, radius));
    });
    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#fffdf7";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius + 10, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#172026";
  ctx.stroke();

  const tickLayout = wheelLayout();
  tickLayout.forEach(({ start }) => {
    ctx.save();
    ctx.rotate(start);
    ctx.beginPath();
    ctx.moveTo(radius - 4, 0);
    ctx.lineTo(radius + 12, 0);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#fffdf7";
    ctx.stroke();
    ctx.restore();
  });

  ctx.restore();
}

function normalizeAngle(angle) {
  const full = Math.PI * 2;
  return ((angle % full) + full) % full;
}

function segmentLabelLines(label) {
  if (label === "JACKPOT") return ["JACK", "POT"];
  if (label.includes(" ")) return label.split(" ");
  return [label];
}

function wheelLabelFont(label, lineCount) {
  if (/^\d+$/.test(label)) return "900 38px Trebuchet MS";
  if (label === "BANKRUPT") return "900 20px Trebuchet MS";
  if (label.length > 6) return "900 23px Trebuchet MS";
  return lineCount > 1 ? "900 24px Trebuchet MS" : "900 28px Trebuchet MS";
}

function labelMaxWidth(label, radius) {
  if (label === "BANKRUPT") return radius * 0.56;
  return radius * 0.45;
}

function wheelLayout() {
  const full = Math.PI * 2;
  const weights = wheelWeights();
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = -Math.PI / 2;

  return wheelSegments.map((segment, index) => {
    const start = cursor;
    const end = start + full * (weights[index] / total);
    cursor = end;
    return { segment, start, end, weight: weights[index] };
  });
}

function wheelWeights() {
  return wheelSegments.map((segment) => {
    if (segment.type === "bankrupt" && state.playerIndex === 0) return jacobBankruptWeight;
    return segment.weight;
  });
}

function chooseWheelSegment() {
  const layout = wheelLayout();
  const totalWeight = layout.reduce((sum, item) => sum + item.weight, 0);
  let pick = Math.random() * totalWeight;

  for (const item of layout) {
    pick -= item.weight;
    if (pick <= 0) return item;
  }

  return layout[layout.length - 1];
}

function targetAngleForSegment(item, power) {
  const full = Math.PI * 2;
  const center = (item.start + item.end) / 2;
  const target = ((pointerAngle - center) % full + full) % full;
  const current = ((state.wheelAngle % full) + full) % full;
  const baseTurns = 3 + Math.floor(power * 6);
  const extraTurns = baseTurns + Math.floor(Math.random() * 2);
  return state.wheelAngle + ((target - current + full) % full) + full * extraTurns;
}

function canSpin() {
  return !state.spinning && !state.canGuess && !state.wordSolved && state.players.length > 0;
}

function beginSpinPress(event) {
  if (!canSpin()) return;
  event.preventDefault();
  state.pressStartedAt = performance.now();
  els.spinButton.classList.add("is-charging");
  els.spinButton.textContent = "Release";
  message("Hold a little longer for a stronger spin, then release.");
  if (event.pointerId !== undefined) els.spinButton.setPointerCapture(event.pointerId);
}

function finishSpinPress(event) {
  if (!state.pressStartedAt) return;
  if (event) event.preventDefault();
  const heldFor = performance.now() - state.pressStartedAt;
  const power = Math.max(0.15, Math.min(1, heldFor / 1600));
  state.pressStartedAt = 0;
  els.spinButton.classList.remove("is-charging");
  els.spinButton.textContent = "Hold to Spin";
  spinWheel(power);
}

function cancelSpinPress() {
  state.pressStartedAt = 0;
  els.spinButton.classList.remove("is-charging");
  els.spinButton.textContent = "Hold to Spin";
}

function spinWheel(power = 0.35) {
  if (!canSpin()) return;
  const target = chooseWheelSegment();
  const start = state.wheelAngle;
  const end = targetAngleForSegment(target, power);
  const duration = 2100 + power * 2300;
  const started = performance.now();
  state.spinning = true;
  els.spinButton.disabled = true;
  state.spinValue = null;
  setInputs(false);
  hideWheelPop();
  message(`${currentPlayer().name} spins...`);

  function animate(now) {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - progress, 5);
    state.wheelAngle = start + (end - start) * eased;
    drawWheel();

    if (progress < 1) {
      requestAnimationFrame(animate);
      return;
    }

    state.wheelAngle = end;
    state.spinning = false;
    drawWheel();
    applySegment(target.segment);
  }

  requestAnimationFrame(animate);
}

function applySegment(segment) {
  els.spinButton.disabled = false;
  els.wheelResult.textContent = `Wheel: ${segment.label}`;
  flashWheelResult(segment.label);

  if (segment.type === "bankrupt") {
    currentPlayer().roundScore = 0;
    triggerBankruptBlast();
    message(`${currentPlayer().name} landed on Bankrupt. Only this round's points go to zero.`);
    nextPlayer();
    renderAll();
    return;
  }

  if (segment.type === "miss") {
    message(`${currentPlayer().name} loses this turn. Next player.`);
    nextPlayer();
    renderAll();
    return;
  }

  if (segment.type === "free") {
    revealFreeLetter();
    message(`${currentPlayer().name} gets a free letter.`);
    renderAll();
    return;
  }

  state.spinValue = segment.value;
  state.canGuess = true;
  setInputs(true);
  message(`${currentPlayer().name}, guess a letter for ${segment.value} points each.`);
  els.letterInput.focus();
}

function flashWheelResult(label) {
  els.wheelPop.textContent = label;
  els.wheelPop.classList.remove("is-hidden");
  els.wheelPop.classList.add("is-visible");
  window.setTimeout(hideWheelPop, 1150);
}

function hideWheelPop() {
  els.wheelPop.classList.add("is-hidden");
  els.wheelPop.classList.remove("is-visible");
}

function triggerBankruptBlast() {
  els.bankruptBlast.classList.remove("is-hidden", "is-active");
  void els.bankruptBlast.offsetWidth;
  els.bankruptBlast.classList.add("is-active");
  window.setTimeout(() => {
    els.bankruptBlast.classList.add("is-hidden");
    els.bankruptBlast.classList.remove("is-active");
  }, 1850);
}

function revealFreeLetter() {
  const hiddenLetters = [...new Set(state.currentWord.split(""))].filter((letter) => !state.revealed.has(letter));
  if (hiddenLetters.length === 0) {
    finishRegularWord(currentPlayer(), true);
    return;
  }
  const letter = hiddenLetters[Math.floor(Math.random() * hiddenLetters.length)];
  state.revealed.add(letter);
  state.usedLetters.add(letter);
  addRoundPoints(75);
  if (isSolved()) finishRegularWord(currentPlayer(), true);
}

function guessLetter() {
  if (!state.canGuess || state.wordSolved) return;
  const letter = normalizeWord(els.letterInput.value);
  els.letterInput.value = "";

  if (!letter || letter.length !== 1 || !alphabet.includes(letter)) {
    message("Type one letter first.");
    return;
  }

  if (state.usedLetters.has(letter)) {
    message(`The letter ${letter.toUpperCase()} has already been used.`);
    return;
  }

  state.usedLetters.add(letter);
  const count = state.currentWord.split("").filter((char) => char === letter).length;

  if (count === 0) {
    state.canGuess = false;
    setInputs(false);
    message(`No ${letter.toUpperCase()} in this word. Next player.`);
    nextPlayer();
    renderAll();
    return;
  }

  state.revealed.add(letter);
  const points = count * (state.spinValue || 100);
  addRoundPoints(points);
  state.canGuess = false;
  setInputs(false);

  if (isSolved()) {
    finishRegularWord(currentPlayer(), true);
    return;
  }

  message(`${letter.toUpperCase()} appears ${count} time${count === 1 ? "" : "s"}. +${points} round points.`);
  renderAll();
}

function solveWord() {
  if (state.wordSolved) {
    message("This word is already solved. Tap Next Word.");
    return;
  }

  const attempt = normalizeWord(els.solveInput.value);
  els.solveInput.value = "";

  if (!attempt) {
    message("Type the whole word to solve it.");
    return;
  }

  if (attempt === state.currentWord) {
    state.currentWord.split("").forEach((letter) => state.revealed.add(letter));
    addRoundPoints(500);
    finishRegularWord(currentPlayer(), true);
    return;
  }

  message(`${currentPlayer().name} tried "${attempt}" but it was not right. Next player.`);
  state.canGuess = false;
  setInputs(false);
  nextPlayer();
  renderAll();
}

function finishRegularWord(player, solved) {
  if (state.wordSolved) return;
  state.currentWord.split("").forEach((letter) => state.revealed.add(letter));
  state.canGuess = false;
  state.wordSolved = true;
  state.wordsCompletedInRound += 1;
  setInputs(false);
  renderAll();

  if (state.wordsCompletedInRound >= state.wordsPerRound) {
    message(`${player.name} solved ${state.currentWord.toUpperCase()}. Round ${state.round} is complete. Scores move to Overall.`);
    window.setTimeout(commitRoundAndStartNext, 1400);
    return;
  }

  if (solved) {
    message(`${player.name} solved ${state.currentWord.toUpperCase()} and gets a 500 point solve reward. Tap Next Word.`);
  }
}

function isSolved() {
  return state.currentWord.split("").every((letter) => state.revealed.has(letter));
}

function nextPlayer() {
  state.playerIndex = (state.playerIndex + 1) % state.players.length;
  state.spinValue = null;
  drawWheel();
}

function nextWord() {
  if (state.words.length === 0 || state.spinning) return;

  if (state.currentWord && !state.wordSolved) {
    state.wordsCompletedInRound += 1;
  }

  if (state.wordsCompletedInRound >= state.wordsPerRound) {
    message(`Round ${state.round} is complete. Scores move to Overall.`);
    renderAll();
    window.setTimeout(commitRoundAndStartNext, 900);
    return;
  }

  state.currentWord = chooseNewWord();
  state.revealed = new Set();
  state.usedLetters = new Set();
  state.canGuess = false;
  state.wordSolved = false;
  state.spinValue = null;
  setInputs(false);
  els.solveInput.value = "";
  els.wheelResult.textContent = "Hold and release the wheel button to spin.";
  hideWheelPop();
  message(`Word ${state.wordsCompletedInRound + 1} of ${state.wordsPerRound}. ${currentPlayer().name} starts.`);
  renderAll();
}

function chooseNewWord() {
  if (state.usedWords.length >= state.words.length) state.usedWords = [];
  const available = state.words.filter((word) => !state.usedWords.includes(word) && word !== state.currentWord);
  const candidates = available.length > 0 ? available : state.words;
  const word = candidates[Math.floor(Math.random() * candidates.length)];
  state.usedWords.push(word);
  return word;
}

function commitRoundAndStartNext() {
  state.players.forEach((player) => {
    player.totalScore += player.roundScore;
    player.roundScore = 0;
  });
  state.round += 1;
  state.wordsCompletedInRound = 0;
  state.wordSolved = false;
  nextWord();
}

function keepFocusedControlVisible(event) {
  window.setTimeout(() => {
    event.target.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 260);
}

function renderAll() {
  drawWheel();
  renderScores();
  renderPuzzle();
  renderUsedLetters();
  const wordNumber = Math.min(state.wordsCompletedInRound + (state.wordSolved ? 0 : 1), state.wordsPerRound);
  els.roundNumber.textContent = `${state.round} - Word ${wordNumber} of ${state.wordsPerRound}`;
  els.turnTitle.textContent = `${currentPlayer().name}'s turn`;
  els.spinButton.disabled = state.spinning || state.canGuess || state.wordSolved;
  els.newRoundButton.disabled = state.spinning;
}

function renderScores() {
  els.scoreboard.innerHTML = "";
  state.players.forEach((player, index) => {
    const card = document.createElement("article");
    card.className = `score-card${index === state.playerIndex ? " is-active" : ""}`;
    card.innerHTML = `
      <div class="score-name">
        <span>${escapeHtml(player.name)}</span>
        <span>${index === state.playerIndex ? "Turn" : ""}</span>
      </div>
      <div class="score-value">${player.roundScore}</div>
      <div class="score-lines">
        <span>Round</span>
        <strong>Overall ${player.totalScore}</strong>
      </div>
    `;
    els.scoreboard.appendChild(card);
  });
}

function renderPuzzle() {
  els.puzzleWord.innerHTML = "";
  els.puzzleWord.style.setProperty("--letter-count", state.currentWord.length || 1);
  state.currentWord.split("").forEach((letter) => {
    const tile = document.createElement("span");
    tile.className = `tile${state.revealed.has(letter) ? "" : " is-hidden-letter"}`;
    tile.textContent = state.revealed.has(letter) ? letter : "?";
    els.puzzleWord.appendChild(tile);
  });
}

function renderUsedLetters() {
  els.usedLetters.innerHTML = "";
  [...state.usedLetters].sort().forEach((letter) => {
    const chip = document.createElement("span");
    chip.className = "used-chip";
    chip.textContent = letter;
    els.usedLetters.appendChild(chip);
  });
}

function message(text) {
  els.messageLog.textContent = text;
}

function setInputs(enabled) {
  els.letterInput.disabled = !enabled;
  els.guessLetterButton.disabled = !enabled;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function startGame(event) {
  event.preventDefault();
  const count = getPlayerCount();
  const names = [
    document.querySelector("#player1").value.trim() || "Player 1",
    document.querySelector("#player2").value.trim() || "Player 2",
    document.querySelector("#player3").value.trim() || "Player 3"
  ].slice(0, count);
  const words = document.querySelector("#wordInput").value
    .split(/\n|,/)
    .map(normalizeWord)
    .filter((word, index, list) => word.length > 1 && list.indexOf(word) === index);

  if (words.length === 0) {
    alert("Add at least one spelling word.");
    return;
  }

  state.players = names.map((name) => ({ name, roundScore: 0, totalScore: 0 }));
  state.words = words;
  state.usedWords = [];
  state.playerIndex = 0;
  state.round = 1;
  state.wordsCompletedInRound = 0;
  state.currentWord = "";
  state.wordSolved = false;
  state.canGuess = false;
  state.spinning = false;
  els.setupScreen.classList.add("is-hidden");
  els.gameScreen.classList.remove("is-hidden");
  nextWord();
}

function resetGame() {
  state.spinning = false;
  state.pressStartedAt = 0;
  cancelSpinPress();
  els.gameScreen.classList.add("is-hidden");
  els.setupScreen.classList.remove("is-hidden");
}

document.querySelectorAll("input[name='playerCount']").forEach((input) => {
  input.addEventListener("change", () => {
    els.player3Wrap.classList.toggle("is-hidden", getPlayerCount() !== 3);
  });
});

els.setupForm.addEventListener("submit", startGame);
els.spinButton.addEventListener("pointerdown", beginSpinPress);
els.spinButton.addEventListener("pointerup", finishSpinPress);
els.spinButton.addEventListener("pointerleave", (event) => {
  if (state.pressStartedAt && event.buttons === 0) finishSpinPress(event);
});
els.spinButton.addEventListener("pointercancel", cancelSpinPress);
els.spinButton.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && canSpin()) {
    event.preventDefault();
    spinWheel(0.45);
  }
});
els.guessLetterButton.addEventListener("click", guessLetter);
els.solveButton.addEventListener("click", solveWord);
els.newRoundButton.addEventListener("click", nextWord);
els.resetButton.addEventListener("click", resetGame);
els.letterInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") guessLetter();
});
els.solveInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") solveWord();
});

[els.letterInput, els.solveInput].forEach((input) => {
  input.setAttribute("autocomplete", "new-password");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("autocapitalize", "none");
  input.setAttribute("spellcheck", "false");
  input.addEventListener("focus", keepFocusedControlVisible);
});

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    const active = document.activeElement;
    if (active === els.letterInput || active === els.solveInput) {
      keepFocusedControlVisible({ target: active });
    }
  });
}

setInputs(false);
drawWheel();
