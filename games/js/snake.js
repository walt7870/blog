const SIZE = 20;
const CELL = 30;
const FOODS = {
  normal: { icon: "🍎", name: "苹果" },
  speed: { icon: "⚡", name: "加速" },
  slow: { icon: "🐢", name: "减速" },
  lucky: { icon: "🎁", name: "奖励" },
  invincible: { icon: "🛡️", name: "无敌" },
  shrink: { icon: "☠️", name: "缩短" },
};
let snake,
  direction,
  nextDirection,
  food,
  foodKind,
  timer = null;
let baseSpeed = 280,
  currentSpeed = 280,
  score = 0,
  paused = false,
  playing = false,
  effect = null;
let best = readNumber("webgames_snake_best");
const canvas = qs("#snakeCanvas");
const ctx = canvas.getContext("2d");
function speedName() {
  return currentSpeed <= 150
    ? "极速"
    : currentSpeed <= 220
      ? "快速"
      : currentSpeed <= 300
        ? "中速"
        : "慢速";
}
function pickFood() {
  const free = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (!snake.some((part) => part.x === x && part.y === y))
        free.push({ x, y });
  food = free.length ? free[rand(free.length)] : null;
  const kinds = Object.keys(FOODS).slice(1);
  foodKind = Math.random() < 0.55 ? "normal" : kinds[rand(kinds.length)];
}
function resetState() {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
    { x: 7, y: 10 },
  ];
  direction = nextDirection = "right";
  score = 0;
  paused = false;
  effect = null;
  currentSpeed = baseSpeed;
  pickFood();
  draw();
  announce("准备就绪");
}

let stopMotion = () => {};
let pauseTime = 0;
const vectors = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };

function draw(previous = snake, progress = 1) {
  ctx.fillStyle = "#d8ecc7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < SIZE; y++)
    for (let x = y % 2; x < SIZE; x += 2) {
      ctx.fillStyle = "#cfe6bf";
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  const [vx, vy] = vectors[direction];
  for (let i = snake.length - 1; i >= 0; i--) {
    const point = snake[i];
    const old = previous[i] || point;
    const near = Math.abs(old.x - point.x) + Math.abs(old.y - point.y) <= 1;
    const x =
      (near ? old.x + (point.x - old.x) * progress : point.x) * CELL + CELL / 2;
    const y =
      (near ? old.y + (point.y - old.y) * progress : point.y) * CELL + CELL / 2;
    ctx.fillStyle =
      effect?.kind === "invincible"
        ? "#cd9126"
        : i === 0
          ? "#185449"
          : i % 2
            ? "#338264"
            : "#44946e";
    ctx.beginPath();
    ctx.roundRect(x - 14, y - 14, 28, 28, i === 0 ? 10 : 8);
    ctx.fill();
    if (i === 0) {
      for (const side of [-1, 1]) {
        const ex = x + vx * 6 + vy * 7 * side,
          ey = y + vy * 6 - vx * 7 * side;
        ctx.fillStyle = "#ffffe8";
        ctx.beginPath();
        ctx.arc(ex, ey, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#173831";
        ctx.beginPath();
        ctx.arc(ex + vx, ey + vy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (food) {
    ctx.font = "25px Apple Color Emoji, Segoe UI Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      FOODS[foodKind].icon,
      (food.x + 0.5) * CELL,
      (food.y + 0.5) * CELL,
    );
  }
  qs("#score").textContent = score;
  qs("#best").textContent = best;
  qs("#buff").textContent = effect
    ? effect.icon + " " + effect.name
    : food
      ? "下一口 · " + FOODS[foodKind].name
      : "棋盘已填满";
}
function controls() {
  qs("#speed").disabled = playing;
  qs("#boostBtn").disabled = !playing || paused;
  for (const button of qsa("[data-dir]")) button.disabled = !playing || paused;
}
function startLoop() {
  clearInterval(timer);
  timer = setInterval(step, currentSpeed);
}
function applyEffect(kind) {
  const now = Date.now();
  effect = {
    kind,
    icon: FOODS[kind].icon,
    name: FOODS[kind].name,
    end: now + (kind === "invincible" ? 4000 : 5000),
  };
  currentSpeed =
    kind === "speed"
      ? Math.round(baseSpeed * 0.5)
      : kind === "slow"
        ? Math.round(baseSpeed * 1.45)
        : baseSpeed;
  startLoop();
}
function eat() {
  let points = 10;
  if (foodKind === "speed") {
    applyEffect("speed");
    points = 20;
  }
  if (foodKind === "slow") applyEffect("slow");
  if (foodKind === "lucky") points = 30 + rand(51);
  if (foodKind === "invincible") {
    applyEffect("invincible");
    points = 15;
  }
  if (foodKind === "shrink") {
    if (snake.length > 4) snake.splice(-2);
    points = 5;
  }
  if (effect?.kind === "speed" && foodKind === "normal") points *= 2;
  score += points;
  if (score > best) {
    best = score;
    writeNumber("webgames_snake_best", best);
  }
  pickFood();
}
function finish(message) {
  clearInterval(timer);
  timer = null;
  playing = false;
  controls();
  announce(`${message} 本局 ${score} 分。点击“再来一局”继续。`);
  qs("#play").textContent = "再来一局";
}
function step() {
  if (!playing || paused) return;
  const previous = snake.slice();
  direction = nextDirection;
  const head = { ...snake[0] };
  if (direction === "up") head.y--;
  if (direction === "down") head.y++;
  if (direction === "left") head.x--;
  if (direction === "right") head.x++;
  if (effect?.end && Date.now() >= effect.end) {
    effect = null;
    currentSpeed = baseSpeed;
    startLoop();
  }
  if (effect?.kind === "invincible") {
    head.x = (head.x + SIZE) % SIZE;
    head.y = (head.y + SIZE) % SIZE;
  } else if (head.x < 0 || head.x >= SIZE || head.y < 0 || head.y >= SIZE)
    return finish("撞到边界。");
  if (
    effect?.kind !== "invincible" &&
    snake.slice(0, -1).some((part) => part.x === head.x && part.y === head.y)
  )
    return finish("撞到自己。");
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) eat();
  else snake.pop();
  stopMotion();
  stopMotion = tween(Math.min(currentSpeed, 180), (t) => draw(previous, t));
  if (!food) finish("棋盘已填满！");
}
function changeDirection(next) {
  const opposite = { up: "down", down: "up", left: "right", right: "left" };
  if (opposite[next] !== direction) nextDirection = next;
}
function startGame() {
  stopMotion();
  playing = true;
  controls();
  qs("#play").textContent = "暂停";
  resetState();
  controls();
  announce(`游戏进行中 · ${speedName()}`);
  startLoop();
  canvas.focus({ preventScroll: true });
}
function resetGame() {
  clearInterval(timer);
  timer = null;
  playing = false;
  stopMotion();
  controls();
  qs("#play").textContent = "开始游戏";
  resetState();
}

function pause() {
  paused = !paused;
  if (paused) {
    clearInterval(timer);
    stopMotion();
    draw();
    pauseTime = Date.now();
  } else {
    if (effect) effect.end += Date.now() - pauseTime;
    startLoop();
    canvas.focus({ preventScroll: true });
  }
  controls();
  qs("#play").textContent = paused ? "继续" : "暂停";
  announce(paused ? "已暂停" : "游戏进行中");
}
qsa("[data-dir]").forEach(
  (button) => (button.onclick = () => changeDirection(button.dataset.dir)),
);
qs("#speed").onchange = (event) => {
  baseSpeed = Number(event.target.value);
  resetGame();
};
qs("#play").onclick = () => (playing ? pause() : startGame());
qs("#boostBtn").onclick = step;
qs("#resetBtn").onclick = resetGame;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing && !paused) pause();
});
document.addEventListener("keydown", (e) => {
  if (!handlesShortcut(e)) return;
  const keys = {
    arrowup: "up",
    arrowdown: "down",
    arrowleft: "left",
    arrowright: "right",
    w: "up",
    s: "down",
    a: "left",
    d: "right",
  };
  const key = e.key.toLowerCase();
  if (keys[key] && playing && !paused) {
    e.preventDefault();
    changeDirection(keys[key]);
  } else if (key === " " && playing) {
    e.preventDefault();
    step();
  } else if (key === "enter" && !playing) {
    e.preventDefault();
    startGame();
  } else if (key === "p" && playing && !e.repeat) pause();
  else if (key === "r" && !e.repeat) resetGame();
});
let swipe;
canvas.onpointerdown = (e) => {
  swipe = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointercancel = () => {
  swipe = null;
};
canvas.onpointerup = (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe[0],
    dy = e.clientY - swipe[1];
  swipe = null;
  if (playing && !paused && Math.max(Math.abs(dx), Math.abs(dy)) > 12)
    changeDirection(
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up",
    );
};
resetGame();
