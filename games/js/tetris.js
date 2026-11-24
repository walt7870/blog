const BW = 10,
  BH = 20,
  S = 30;
const SHAPES = [
  [[1, 1, 1, 1]],
  [
    [1, 1],
    [1, 1],
  ],
  [
    [0, 1, 0],
    [1, 1, 1],
  ],
  [
    [1, 0, 0],
    [1, 1, 1],
  ],
  [
    [0, 0, 1],
    [1, 1, 1],
  ],
  [
    [0, 1, 1],
    [1, 1, 0],
  ],
  [
    [1, 1, 0],
    [0, 1, 1],
  ],
];

const COLORS = [
  "#64cdc2",
  "#ffc969",
  "#b79ae1",
  "#749ded",
  "#f79e68",
  "#9ec665",
  "#f4798c",
];
const canvas = qs("#board"),
  ctx = canvas.getContext("2d");
const preview = qs("#next").getContext("2d");
let board,
  piece,
  nextPiece,
  bag,
  timer,
  stopFlash = () => {};
let score, level, lines, state;
const emptyRow = () => Array(BW).fill(null);

function makePiece() {
  if (!bag.length) bag = shuffle(SHAPES.map((_, index) => index));
  const id = bag.pop();
  return {
    shape: SHAPES[id],
    color: COLORS[id],
    x: Math.floor((BW - SHAPES[id][0].length) / 2),
    y: 0,
  };
}
function eachCell(block, fn) {
  block.shape.forEach((row, dy) =>
    row.forEach((filled, dx) => {
      if (filled) fn(block.x + dx, block.y + dy);
    }),
  );
}
function fits(block, dx, dy) {
  return block.shape.every((row, r) =>
    row.every((filled, c) => {
      if (!filled) return true;
      const x = block.x + c + dx,
        y = block.y + r + dy;
      return x >= 0 && x < BW && y >= 0 && y < BH && !board[y][x];
    }),
  );
}
function drawCell(context, x, y, color) {
  const left = x * S + 1,
    top = y * S + 1;
  context.fillStyle = color;
  context.fillRect(left, top, S - 2, S - 2);
  context.fillStyle = "#ffffff70";
  context.fillRect(left + 2, top + 2, S - 6, 3);
  context.fillStyle = "#100c3540";
  context.fillRect(left + 2, top + S - 6, S - 6, 3);
}
function render() {
  ctx.fillStyle = "#221d35";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#373045";
  for (let y = 1; y < BH; y++)
    for (let x = 1; x < BW; x++) ctx.fillRect(x * S - 1, y * S - 1, 2, 2);
  for (let y = 0; y < BH; y++)
    for (let x = 0; x < BW; x++)
      if (board[y][x]) drawCell(ctx, x, y, board[y][x]);
  if (piece) {
    let offset = 0;
    while (fits(piece, 0, offset + 1)) offset++;
    ctx.strokeStyle = piece.color;
    ctx.lineWidth = 2;
    eachCell(piece, (x, y) =>
      ctx.strokeRect(x * S + 4, (y + offset) * S + 4, S - 8, S - 8),
    );
    eachCell(piece, (x, y) => drawCell(ctx, x, y, piece.color));
  }
  preview.clearRect(0, 0, 120, 120);
  eachCell(
    {
      ...nextPiece,
      x: (4 - nextPiece.shape[0].length) / 2,
      y: (4 - nextPiece.shape.length) / 2,
    },
    (x, y) => drawCell(preview, x, y, nextPiece.color),
  );
  qs("#score").textContent = score;
  qs("#level").textContent = level;
  qs("#lines").textContent = lines;
}
function controls() {
  const labels = {
    ready: "开始游戏",
    playing: "暂停",
    paused: "继续",
    over: "再来一局",
  };
  qs("#play").textContent = labels[state];
  for (const id of ["leftBtn", "rightBtn", "rotateBtn", "downBtn", "dropBtn"])
    qs("#" + id).disabled = state !== "playing";
}
function restartTimer() {
  clearInterval(timer);
  if (state === "playing")
    timer = setInterval(tick, Math.max(130, 720 - (level - 1) * 45));
}
function reset() {
  clearInterval(timer);
  stopFlash();
  bag = [];
  board = Array.from({ length: BH }, emptyRow);
  score = lines = 0;
  level = 1;
  state = "ready";
  piece = makePiece();
  nextPiece = makePiece();
  controls();
  render();
  announce("准备就绪");
}
function play() {
  if (state === "over") reset();
  state = state === "playing" ? "paused" : "playing";
  if (state === "playing") canvas.focus({ preventScroll: true });
  controls();
  restartTimer();
  announce(state === "playing" ? "游戏进行中" : "已暂停");
}
function lock() {
  eachCell(piece, (x, y) => {
    board[y][x] = piece.color;
  });
  const cleared = board.flatMap((row, y) => (row.every(Boolean) ? [y] : []));
  if (cleared.length) {
    board = [
      ...Array.from({ length: cleared.length }, emptyRow),
      ...board.filter((row) => !row.every(Boolean)),
    ];
    score += cleared.length * 100 * level;
    lines += cleared.length;
    level = 1 + Math.floor(lines / 10);
    restartTimer();
    announce("消除 " + cleared.length + " 行");
  }
  piece = nextPiece;
  nextPiece = makePiece();
  if (!fits(piece, 0, 0)) {
    state = "over";
    piece = null;
    restartTimer();
    controls();
    announce("堆到顶了，本局 " + score + " 分");
  }
  stopFlash();
  stopFlash = tween(cleared.length ? 250 : 100, (t) => {
    render();
    ctx.fillStyle = "rgba(255,239,184," + (1 - t) * 0.88 + ")";
    for (const row of cleared) ctx.fillRect(0, row * S, BW * S, S);
  });
}
function tick() {
  if (state === "playing") {
    if (fits(piece, 0, 1)) {
      piece.y++;
      render();
    } else lock();
  }
}
function move(dx, dy = 0) {
  if (state !== "playing") return;
  if (fits(piece, dx, dy)) {
    piece.x += dx;
    piece.y += dy;
    score += dy;
    render();
  } else if (dy) lock();
}
function rotate() {
  if (state !== "playing") return;
  const shape = piece.shape[0].map((_, i) =>
    piece.shape.map((row) => row[i]).reverse(),
  );
  for (const dx of [0, -1, 1, -2, 2])
    if (fits({ ...piece, shape }, dx, 0)) {
      piece.shape = shape;
      piece.x += dx;
      render();
      break;
    }
}
function hardDrop() {
  if (state !== "playing") return;
  while (fits(piece, 0, 1)) {
    piece.y++;
    score += 2;
  }
  lock();
}
qs("#play").onclick = play;
qs("#resetBtn").onclick = reset;
qs("#leftBtn").onclick = () => move(-1);
qs("#rightBtn").onclick = () => move(1);
qs("#downBtn").onclick = () => move(0, 1);
qs("#rotateBtn").onclick = rotate;
qs("#dropBtn").onclick = hardDrop;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") play();
});
document.addEventListener("keydown", (e) => {
  if (!handlesShortcut(e)) return;
  const map = {
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
    ArrowDown: () => move(0, 1),
    ArrowUp: rotate,
    a: () => move(-1),
    d: () => move(1),
    s: () => move(0, 1),
    w: rotate,
    " ": rotate,
    Enter: () => (state === "playing" ? hardDrop() : play()),
    p: play,
    r: reset,
  };
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (map[key]) {
    e.preventDefault();
    if (
      !e.repeat ||
      ["a", "d", "s", "ArrowLeft", "ArrowRight", "ArrowDown"].includes(key)
    )
      map[key]();
  }
});
reset();
