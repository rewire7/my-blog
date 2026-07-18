(function () {
  function getStoredTheme() {
    try {
      return localStorage.getItem("theme");
    } catch (e) {
      return null;
    }
  }

  function preferredTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }

  applyTheme(getStoredTheme() || preferredTheme());

  var SIZE = 4;
  var BEST_KEY = "2048-best-score";
  var WIN_VALUE = 2048;

  var state = {
    board: [],
    score: 0,
    best: 0,
    over: false,
    won: false
  };

  var els = {};

  function loadBest() {
    try {
      var v = parseInt(localStorage.getItem(BEST_KEY), 10);
      return isNaN(v) ? 0 : v;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      localStorage.setItem(BEST_KEY, String(value));
    } catch (e) {}
  }

  function emptyBoard() {
    var board = [];
    for (var r = 0; r < SIZE; r++) {
      var row = [];
      for (var c = 0; c < SIZE; c++) row.push(0);
      board.push(row);
    }
    return board;
  }

  function emptyCells(board) {
    var cells = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] === 0) cells.push([r, c]);
      }
    }
    return cells;
  }

  function addRandomTile(board) {
    var cells = emptyCells(board);
    if (cells.length === 0) return null;
    var cell = cells[Math.floor(Math.random() * cells.length)];
    board[cell[0]][cell[1]] = Math.random() < 0.9 ? 2 : 4;
    return cell;
  }

  function slideRow(row) {
    var compact = row.filter(function (v) { return v !== 0; });
    var result = [];
    var gained = 0;
    var mergedIdx = [];
    var i = 0;
    while (i < compact.length) {
      if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
        var merged = compact[i] * 2;
        result.push(merged);
        gained += merged;
        mergedIdx.push(result.length - 1);
        i += 2;
      } else {
        result.push(compact[i]);
        i += 1;
      }
    }
    while (result.length < SIZE) result.push(0);
    return { row: result, gained: gained, mergedIdx: mergedIdx };
  }

  function lineCoords(dir) {
    var lines = [];
    for (var i = 0; i < SIZE; i++) {
      var line = [];
      for (var j = 0; j < SIZE; j++) {
        if (dir === "left") line.push([i, j]);
        else if (dir === "right") line.push([i, SIZE - 1 - j]);
        else if (dir === "up") line.push([j, i]);
        else line.push([SIZE - 1 - j, i]);
      }
      lines.push(line);
    }
    return lines;
  }

  function canMove(board) {
    if (emptyCells(board).length > 0) return true;
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var v = board[r][c];
        if (c + 1 < SIZE && board[r][c + 1] === v) return true;
        if (r + 1 < SIZE && board[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function move(dir) {
    if (state.over || els.overlay.classList.contains("show")) return;

    var moved = false;
    var gained = 0;
    var wonNow = false;
    var mergedCoords = {};
    var lines = lineCoords(dir);

    for (var i = 0; i < lines.length; i++) {
      var coords = lines[i];
      var values = coords.map(function (p) { return state.board[p[0]][p[1]]; });
      var res = slideRow(values);
      for (var j = 0; j < SIZE; j++) {
        if (state.board[coords[j][0]][coords[j][1]] !== res.row[j]) moved = true;
        state.board[coords[j][0]][coords[j][1]] = res.row[j];
      }
      gained += res.gained;
      res.mergedIdx.forEach(function (idx) {
        var p = coords[idx];
        mergedCoords[p[0] + "," + p[1]] = true;
        if (state.board[p[0]][p[1]] === WIN_VALUE && !state.won) wonNow = true;
      });
    }

    if (!moved) return;

    state.score += gained;
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }

    var newCell = addRandomTile(state.board);

    if (wonNow) state.won = true;
    if (!canMove(state.board)) state.over = true;

    render(newCell, mergedCoords);
    if (gained > 0) showScoreAdd(gained);

    if (wonNow) showOverlay("You Win!", true);
    else if (state.over) showOverlay("Game Over", false);
  }

  function render(newCell, mergedCoords) {
    els.tiles.innerHTML = "";
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var v = state.board[r][c];
        if (v === 0) continue;
        var tile = document.createElement("div");
        tile.className = "tile " + (v > WIN_VALUE ? "tile-super" : "tile-" + v);
        tile.style.gridRowStart = r + 1;
        tile.style.gridColumnStart = c + 1;
        tile.textContent = String(v);
        if (newCell && newCell[0] === r && newCell[1] === c) tile.classList.add("pop");
        if (mergedCoords && mergedCoords[r + "," + c]) tile.classList.add("merged");
        els.tiles.appendChild(tile);
      }
    }
    els.score.textContent = String(state.score);
    els.best.textContent = String(state.best);
  }

  function showScoreAdd(gained) {
    var span = document.createElement("span");
    span.className = "score-add mono";
    span.textContent = "+" + gained;
    els.scoreBox.appendChild(span);
    span.addEventListener("animationend", function () {
      span.remove();
    });
  }

  function showOverlay(message, canContinue) {
    els.overlayMessage.textContent = message;
    els.overlayContinue.style.display = canContinue ? "" : "none";
    els.overlay.classList.add("show");
  }

  function hideOverlay() {
    els.overlay.classList.remove("show");
  }

  function newGame() {
    state.board = emptyBoard();
    state.score = 0;
    state.over = false;
    state.won = false;
    addRandomTile(state.board);
    addRandomTile(state.board);
    hideOverlay();
    render(null, null);
  }

  function setupTheme() {
    var toggle = document.getElementById("theme-toggle");
    if (!toggle) return;

    function currentTheme() {
      return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    }

    function updateLabel() {
      var isDark = currentTheme() === "dark";
      toggle.textContent = isDark ? "☀️" : "🌙";
      toggle.setAttribute("aria-label", isDark ? "라이트 모드로 전환" : "다크 모드로 전환");
    }

    updateLabel();

    toggle.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
      updateLabel();
    });
  }

  function setupInput() {
    var keyMap = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      a: "left",
      d: "right",
      w: "up",
      s: "down",
      A: "left",
      D: "right",
      W: "up",
      S: "down"
    };

    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var dir = keyMap[e.key];
      if (!dir) return;
      e.preventDefault();
      move(dir);
    });

    var touchStart = null;

    els.board.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      touchStart = [e.touches[0].clientX, e.touches[0].clientY];
    }, { passive: true });

    els.board.addEventListener("touchend", function (e) {
      if (!touchStart) return;
      var dx = e.changedTouches[0].clientX - touchStart[0];
      var dy = e.changedTouches[0].clientY - touchStart[1];
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
      else move(dy > 0 ? "down" : "up");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    els.board = document.getElementById("board");
    els.tiles = document.getElementById("tiles");
    els.score = document.getElementById("score");
    els.best = document.getElementById("best");
    els.scoreBox = els.score.parentElement;
    els.overlay = document.getElementById("overlay");
    els.overlayMessage = document.getElementById("overlay-message");
    els.overlayContinue = document.getElementById("overlay-continue");

    state.best = loadBest();

    setupTheme();
    setupInput();

    document.getElementById("new-game").addEventListener("click", newGame);
    document.getElementById("overlay-restart").addEventListener("click", newGame);
    els.overlayContinue.addEventListener("click", hideOverlay);

    newGame();
  });
})();
