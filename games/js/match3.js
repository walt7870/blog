const SIZE = 8,
  TYPES = ["🍎", "🍋", "🍇", "🍊", "🍒", "🥝"];
const names = ["苹果", "柠檬", "葡萄", "橘子", "樱桃", "猕猴桃"];
const MULT = [1, 1.5, 2, 3, 5];
const symbols = { stripeH: "↔", stripeV: "↕", bomb: "✦", rainbow: "★" };
let board = [],
  selected = null,
  score = 0,
  level = 1,
  moves = 25,
  target = 2000,
  busy = false,
  nextId = 1;
let hintCells = [],
  swapped = false;
const tiles = [];
function cell(type, row, col) {
  return { id: nextId++, type, row, col, special: null };
}
function randType() {
  return TYPES[rand(TYPES.length)];
}
function build() {
  board = [];
  const [a, b] = shuffle([...TYPES]);
  const motifCol = rand(SIZE - 2);
  for (let r = 0; r < SIZE; r++) {
    const line = [];
    board.push(line);
    for (let c = 0; c < SIZE; c++) {
      const choices = TYPES.filter(
        (t) =>
          !(line[c - 1]?.type === t && line[c - 2]?.type === t) &&
          !(board[r - 1]?.[c].type === t && board[r - 2]?.[c].type === t),
      );
      // 在顶行预留 ABA，第二行的 A 与 B 交换便可三连。
      let type = choices[rand(choices.length)];
      if (r === 0 && c >= motifCol && c <= motifCol + 2)
        type = c === motifCol + 1 ? b : a;
      if (r === 0 && (c === motifCol - 1 || c === motifCol - 2) && type === a)
        type = choices.find((t) => t !== a);
      if (r === 1 && c === motifCol + 1) type = a;
      if (r === 1 && c === motifCol && type === a)
        type = choices.find((t) => t !== a);
      line.push(cell(type, r, c));
    }
  }
  selected = null;
  hintCells = [];
}
function render() {
  const over = score >= target || moves <= 0;
  board.flat().forEach((item, index) => {
    const button = tiles[index],
      special = symbols[item.special] || "";
    button.firstChild.textContent = item.type;
    button.lastChild.textContent = special;
    button.dataset.fruit = TYPES.indexOf(item.type);
    button.setAttribute(
      "aria-label",
      names[TYPES.indexOf(item.type)] +
        "，第" +
        (item.row + 1) +
        "行第" +
        (item.col + 1) +
        "格 " +
        special,
    );
    button.setAttribute("aria-pressed", String(selected === item));
    button.classList.toggle("selected", selected === item);
    button.classList.toggle("hinted", hintCells.includes(index));
  });
  qs("#score").textContent = score;
  qs("#level").textContent = level;
  qs("#moves").textContent = moves;
  qs("#target").textContent = target;
  qs("#goalText").textContent =
    score >= target
      ? "本关达成"
      : moves <= 0
        ? "步数用完，再试一次"
        : "还差 " + (target - score) + " 分";
  qs("#progress").value = Math.min(1, score / target);
  qs("#nextBtn").hidden = score < target;
  qs("#nextBtn").disabled = busy;
  qs("#restartBtn").disabled = busy;
  qs("#hintBtn").disabled = over || busy;
  qs("#shuffleBtn").disabled = over || busy || swapped;
}
function animateTile(row, col, frames, duration) {
  if (reducedMotion.matches || document.hidden) return;
  return tiles[row * SIZE + col]
    .animate(frames, { duration, easing: "ease-out" })
    .finished.catch(() => {});
}
function swap(a, b) {
  const t = board[a.row][a.col];
  board[a.row][a.col] = board[b.row][b.col];
  board[b.row][b.col] = t;
  board[a.row][a.col].row = a.row;
  board[a.row][a.col].col = a.col;
  board[b.row][b.col].row = b.row;
  board[b.row][b.col].col = b.col;
}
function adj(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}
function findMatches(src = board) {
  const groups = [];
  for (let r = 0; r < SIZE; r++) {
    let s = 0;
    for (let c = 1; c <= SIZE; c++) {
      const cur = c < SIZE ? src[r][c].type : null,
        pre = src[r][s].type;
      if (cur !== pre) {
        const len = c - s;
        if (len >= 3)
          groups.push({
            direction: "h",
            cells: Array.from({ length: len }, (_, i) => ({
              row: r,
              col: s + i,
            })),
          });
        s = c;
      }
    }
  }
  for (let c = 0; c < SIZE; c++) {
    let s = 0;
    for (let r = 1; r <= SIZE; r++) {
      const cur = r < SIZE ? src[r][c].type : null,
        pre = src[s][c].type;
      if (cur !== pre) {
        const len = r - s;
        if (len >= 3)
          groups.push({
            direction: "v",
            cells: Array.from({ length: len }, (_, i) => ({
              row: s + i,
              col: c,
            })),
          });
        s = r;
      }
    }
  }
  return groups;
}
function collectSpecialClear(base) {
  const q = [...base];
  while (q.length) {
    const k = q.pop(),
      [r, c] = k.split("-").map(Number),
      it = board[r]?.[c];
    if (!it) continue;
    if (it.special === "stripeH") {
      for (let x = 0; x < SIZE; x++) {
        const n = `${r}-${x}`;
        if (!base.has(n)) {
          base.add(n);
          q.push(n);
        }
      }
    } else if (it.special === "stripeV") {
      for (let y = 0; y < SIZE; y++) {
        const n = `${y}-${c}`;
        if (!base.has(n)) {
          base.add(n);
          q.push(n);
        }
      }
    } else if (it.special === "bomb") {
      for (let y = r - 1; y <= r + 1; y++)
        for (let x = c - 1; x <= c + 1; x++)
          if (y >= 0 && y < SIZE && x >= 0 && x < SIZE) {
            const n = `${y}-${x}`;
            if (!base.has(n)) {
              base.add(n);
              q.push(n);
            }
          }
    } else if (it.special === "rainbow") {
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          const n = `${y}-${x}`;
          if (!base.has(n)) {
            base.add(n);
            q.push(n);
          }
        }
    }
  }
}
function specialMap(groups, swapTarget) {
  const count = new Map(),
    map = new Map();
  groups.forEach((g) =>
    g.cells.forEach((c) => {
      const k = `${c.row}-${c.col}`;
      count.set(k, (count.get(k) || 0) + 1);
    }),
  );
  for (const [k, v] of count.entries()) if (v >= 2) map.set(k, "bomb");
  groups.forEach((g) => {
    if (g.cells.length >= 5) {
      const a =
        swapTarget &&
        g.cells.some(
          (c) => c.row === swapTarget.row && c.col === swapTarget.col,
        )
          ? `${swapTarget.row}-${swapTarget.col}`
          : `${g.cells[Math.floor(g.cells.length / 2)].row}-${g.cells[Math.floor(g.cells.length / 2)].col}`;
      map.set(a, "rainbow");
    } else if (g.cells.length === 4) {
      const a =
        swapTarget &&
        g.cells.some(
          (c) => c.row === swapTarget.row && c.col === swapTarget.col,
        )
          ? `${swapTarget.row}-${swapTarget.col}`
          : `${g.cells[1].row}-${g.cells[1].col}`;
      map.set(a, g.direction === "h" ? "stripeH" : "stripeV");
    }
  });
  return map;
}
function collapse() {
  for (let c = 0; c < SIZE; c++) {
    const col = [];
    for (let r = SIZE - 1; r >= 0; r--) if (board[r][c]) col.push(board[r][c]);
    while (col.length < SIZE) col.push(cell(randType(), -1, c));
    for (let r = SIZE - 1, i = 0; r >= 0; r--, i++) {
      const it = col[i];
      it.row = r;
      it.col = c;
      board[r][c] = it;
    }
  }
}

function findMove() {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ]) {
        const a = { row: r, col: c },
          b = { row: r + dr, col: c + dc };
        if (b.row >= SIZE || b.col >= SIZE) continue;
        swap(a, b);
        const valid = findMatches().length;
        swap(a, b);
        if (valid) return [r * SIZE + c, b.row * SIZE + b.col];
      }
    }
  return null;
}
async function resolve(swapTarget = null) {
  let combo = 0;
  while (true) {
    const groups = findMatches();
    if (!groups.length) break;
    combo++;

    const mul = MULT[Math.min(combo - 1, MULT.length - 1)];
    const clear = new Set();
    groups.forEach((g) =>
      g.cells.forEach((c) => clear.add(`${c.row}-${c.col}`)),
    );
    const map = specialMap(groups, swapTarget);
    collectSpecialClear(clear);
    map.forEach((_, k) => clear.delete(k));
    render();
    await Promise.all(
      [...clear].map((key) => {
        const [row, col] = key.split("-").map(Number);
        return animateTile(
          row,
          col,
          [{ scale: "1" }, { scale: "1.14" }, { scale: ".35", opacity: 0 }],
          180,
        );
      }),
    );
    const oldRows = new Map(board.flat().map((item) => [item.id, item.row]));
    let cnt = 0;
    clear.forEach((k) => {
      const [r, c] = k.split("-").map(Number);
      if (board[r][c]) {
        board[r][c] = null;
        cnt++;
      }
    });
    map.forEach((sp, k) => {
      const [r, c] = k.split("-").map(Number);
      const base = board[r][c];
      if (base) board[r][c] = { ...base, special: sp };
    });
    score += Math.round(cnt * 20 * mul);
    let bonus = 0;
    groups.forEach((g) => {
      if (g.cells.length === 4) bonus += 1;
      else if (g.cells.length >= 5) bonus += 2;
    });
    if (cnt >= 10) bonus += 1;
    if (bonus) {
      moves += bonus;
    }
    collapse();
    render();
    qs("#combo").textContent =
      (combo > 1 ? "连锁 × " + combo + " · " : "") +
      "消除 " +
      cnt +
      " 颗，+" +
      Math.round(cnt * 20 * mul) +
      " 分" +
      (bonus ? "，奖励 " + bonus + " 步" : "");
    await Promise.all(
      board.flat().map((item) => {
        const dropped = item.row - (oldRows.get(item.id) ?? -1);
        if (dropped <= 0) return;
        return animateTile(
          item.row,
          item.col,
          [
            {
              transform: "translateY(-" + Math.min(dropped, 4) * 100 + "%)",
              opacity: 0.4,
            },
            { transform: "none", opacity: 1 },
          ],
          160,
        );
      }),
    );
    swapTarget = null;
  }
}

async function tap(index) {
  if (busy || score >= target || moves <= 0) return;
  const item = board.flat()[index];
  hintCells = [];
  if (!selected || !adj(item, selected)) {
    selected = selected === item ? null : item;
    render();
    return;
  }
  const a = { row: selected.row, col: selected.col },
    b = { row: item.row, col: item.col };
  busy = true;
  selected = null;
  render();
  const dx = b.col - a.col,
    dy = b.row - a.row;
  const slide = (p, x, y) =>
    animateTile(
      p.row,
      p.col,
      [
        { transform: "none" },
        { transform: "translate(" + x * 103 + "%," + y * 103 + "%)" },
      ],
      120,
    );
  try {
    await Promise.all([slide(a, dx, dy), slide(b, -dx, -dy)]);
    swap(a, b);
    render();
    if (!findMatches().length) {
      await Promise.all([slide(a, dx, dy), slide(b, -dx, -dy)]);
      swap(a, b);
      qs("#combo").textContent = "这一步未成三连，余步保留。";
      return;
    }
    moves--;
    await resolve(b);
    if (score < target && moves > 0 && !findMove()) {
      build();
      qs("#combo").textContent = "没有可走步，已换新盘。";
    }
  } finally {
    busy = false;
    render();
  }
}
function restart() {
  if (busy) return;
  score = 0;
  moves = Math.max(15, 25 - (level - 1) * 2);
  target = 2000 + (level - 1) * 800;
  swapped = false;
  qs("#combo").textContent = "";
  build();
  render();
}
qs("#hintBtn").onclick = () => {
  hintCells = findMove() || [];
  selected = null;
  qs("#combo").textContent = "交换带虚线框的两个水果。";
  render();
};
qs("#shuffleBtn").onclick = () => {
  swapped = true;
  build();
  qs("#combo").textContent = "棋盘已更新，分数和余步保留。";
  render();
};
qs("#restartBtn").onclick = restart;
qs("#nextBtn").onclick = () => {
  if (!busy && score >= target) {
    level++;
    restart();
  }
};
for (let i = 0; i < SIZE * SIZE; i++) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tile8";
  button.innerHTML =
    '<span class="fruit"></span><small class="special-mark"></small>';
  button.onclick = () => tap(i);
  button.onkeydown = (e) => {
    const r = Math.floor(i / SIZE),
      c = i % SIZE,
      steps = {
        ArrowLeft: [r, c - 1],
        ArrowRight: [r, c + 1],
        ArrowUp: [r - 1, c],
        ArrowDown: [r + 1, c],
      };
    if (steps[e.key]) {
      e.preventDefault();
      const [y, x] = steps[e.key];
      if (y >= 0 && y < SIZE && x >= 0 && x < SIZE) tiles[y * SIZE + x].focus();
    }
  };
  tiles.push(button);
  qs("#board").appendChild(button);
}
restart();
