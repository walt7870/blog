const levels = [
  [4, 5, 2],
  [5, 5, 2],
  [5, 6, 3],
  [6, 6, 3],
];
const numbers = [..."一二三四五六七八九"];
const faces = [
  ...["万", "筒", "条"].flatMap((suit, i) =>
    numbers.map((number, n) => ({
      suit,
      tone: ["wan", "circle", "bamboo"][i],
      rank: n + 1,
      name: number + suit,
      glyph: number,
    })),
  ),
  ...[..."東南西北中發白"].map((glyph, n) => ({
    suit: n < 4 ? "风" : "箭",
    tone: "honor",
    rank: n + 1,
    name: ["东风", "南风", "西风", "北风", "红中", "发财", "白板"][n],
    glyph,
  })),
];
const table = qs("#board"),
  selector = qs("#difficulty");
let stacks, tray, state, elapsed, timer;

function artwork(face) {
  if (face.tone === "circle" || face.tone === "bamboo") {
    const columns = face.rank <= 3 ? 1 : face.rank <= 6 ? 2 : 3;
    return (
      '<span class="pips ' +
      face.tone +
      '" style="--cols:' +
      columns +
      '">' +
      "<i></i>".repeat(face.rank) +
      "</span>"
    );
  }
  return (
    '<span class="ideograph">' +
    face.glyph +
    "</span>" +
    (face.tone === "wan" ? "<small>萬</small>" : "")
  );
}
function tileMarkup(face) {
  return (
    '<span class="face face-' + face.tone + '">' + artwork(face) + "</span>"
  );
}
function format(sec) {
  return (
    String(Math.floor(sec / 60)).padStart(2, "0") +
    ":" +
    String(sec % 60).padStart(2, "0")
  );
}

function deal() {
  clearInterval(timer);
  elapsed = 0;
  state = "ready";
  tray = [];
  const [rows, cols, depth] = levels[selector.selectedIndex];
  const total = Math.floor((rows * cols * depth) / 3) * 3;
  const deck = shuffle([...faces]);
  // 每种花色先取一组，再按难度补齐。反向叠入三张一组的取牌序列。
  const anchors = ["万", "筒", "条", "风"].map((suit) =>
    deck.find((f) => f.suit === suit),
  );
  const types = shuffle(
    anchors.concat(
      deck.filter((f) => !anchors.includes(f)).slice(0, total / 3 - 4),
    ),
  );
  stacks = Array.from({ length: rows * cols }, () => []);
  const positions = shuffle(
    Array.from({ length: total }, (_, i) => i % stacks.length),
  );
  positions.forEach((pos, i) =>
    stacks[pos].push(types[Math.floor(i / 3) % types.length]),
  );
  table.style.setProperty("--cols", cols);
  table.replaceChildren(
    ...stacks.map((_, i) => {
      const button = document.createElement("button");
      button.className = "mahjong-tile";
      button.onclick = () => take(i);
      return button;
    }),
  );
  announce("点选顶牌入槽");
  render();
}
function render() {
  stacks.forEach((stack, i) => {
    const button = table.children[i],
      face = stack.at(-1);
    button.disabled = !face || state === "over";
    button.classList.toggle("empty", !face);
    button.dataset.depth = stack.length;
    if (!face) {
      button.replaceChildren();
      return;
    }
    button.innerHTML = tileMarkup(face);
    button.setAttribute(
      "aria-label",
      face.name + "，余 " + stack.length + " 张",
    );
  });
  qs("#slots").innerHTML = Array.from({ length: 7 }, (_, i) =>
    tray[i]
      ? '<span class="slot" aria-label="' +
        tray[i].name +
        '">' +
        tileMarkup(tray[i]) +
        "</span>"
      : '<span class="slot empty"></span>',
  ).join("");
  qs("#slotCount").textContent = tray.length + " / 7";
  qs("#remain").textContent = stacks.reduce((n, s) => n + s.length, 0);
  qs("#time").textContent = format(elapsed);
  qs("#play").hidden = state === "playing";
  qs("#play").textContent = state === "over" ? "再来一局" : "开始游戏";
  qs("#shuffleBtn").disabled = state !== "playing";
}
function start() {
  if (state === "over") deal();
  if (state !== "ready") return;
  state = "playing";
  announce("牌局进行中");
  timer = setInterval(() => {
    if (!document.hidden) qs("#time").textContent = format(++elapsed);
  }, 1000);
  render();
}
function take(i) {
  if (state === "ready") start();
  if (state !== "playing" || !stacks[i].length) return;
  const from = table.children[i].getBoundingClientRect();
  const face = stacks[i].pop();
  tray.push(face);
  const cleared = tray.filter((f) => f === face).length === 3;
  if (cleared) tray = tray.filter((f) => f !== face);
  const won = stacks.every((stack) => !stack.length) && !tray.length;
  if (won || tray.length === 7) {
    state = "over";
    clearInterval(timer);
  }
  render();
  const slots = qs("#slots");
  if (!reducedMotion.matches) {
    if (cleared)
      slots.animate([{ transform: "scale(1.05)" }, { transform: "scale(1)" }], {
        duration: 210,
      });
    else {
      const tile = slots.children[tray.length - 1],
        to = tile.getBoundingClientRect();
      tile.animate(
        [
          {
            transform:
              "translate(" +
              (from.x - to.x) +
              "px," +
              (from.y - to.y) +
              "px) scale(1.1)",
          },
          { transform: "none" },
        ],
        { duration: 210, easing: "ease-out" },
      );
    }
  }
  announce(
    won
      ? "清盘成功 · " + format(elapsed)
      : state === "over"
        ? "暂存槽已满"
        : cleared
          ? "消除三张" + face.name
          : "已取" + face.name,
  );
}
function shuffleRemaining() {
  if (state !== "playing") return;
  const values = shuffle(stacks.flat());
  stacks = stacks.map((stack) => stack.map(() => values.pop()));
  render();
  announce("剩余牌已重排");
}
qs("#play").onclick = start;
qs("#resetBtn").onclick = deal;
selector.onchange = deal;
qs("#shuffleBtn").onclick = shuffleRemaining;
deal();
