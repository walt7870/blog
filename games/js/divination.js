const readings = [
  ["阴筊", "两凸朝上。给问题留一点时间。"],
  ["圣筊", "一平一凸。把心里想做的事往前推一步。"],
  ["笑筊", "两平朝上。试着把心里的问题问得更具体。"],
];
const canvas = qs("#cups"),
  ctx = canvas.getContext("2d");
let stopMotion = () => {},
  casting = false;

function wood(flat) {
  ctx.beginPath();
  ctx.moveTo(-82, 24);
  ctx.bezierCurveTo(-78, -67, 54, -81, 83, 12);
  ctx.bezierCurveTo(46, -17, -25, -6, -82, 24);
  ctx.closePath();
  const paint = ctx.createLinearGradient(0, -60, 4, 28);
  for (const [pos, color] of flat
    ? [
        [0, "#d17b55"],
        [0.84, "#b44f35"],
        [1, "#863a2c"],
      ]
    : [
        [0, "#8c3725"],
        [0.32, "#e59661"],
        [0.68, "#b65231"],
        [1, "#743320"],
      ])
    paint.addColorStop(pos, color);
  ctx.fillStyle = paint;
  ctx.fill();
  ctx.strokeStyle = "#793724";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = flat ? "#f8c29688" : "#f3c6a155";
  for (let i = -5; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(-82, i * 6);
    ctx.bezierCurveTo(-49, i * 7 - 30, 32, i * 3 - 49, 92, i * 5 - 15);
    ctx.stroke();
  }
  ctx.restore();
}
function draw(faces, t = 1) {
  ctx.clearRect(0, 0, 560, 330);
  faces.forEach((flat, i) => {
    const x = 168 + i * 219,
      y = i ? 198 : 173;
    const lift = Math.abs(Math.sin(t * Math.PI * 2.4)) * (1 - t) * 90;
    ctx.save();
    ctx.translate(x, y + 19);
    ctx.scale(1 - lift / 320, 0.23);
    ctx.fillStyle = "rgba(22,10,33,.2)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 80, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(x, y - lift);
    ctx.rotate((i ? 2.7 : -0.35) + (1 - t) * (i ? -3.4 : 4.5));
    ctx.scale(1, Math.max(0.18, Math.abs(Math.cos(t * Math.PI * 3))));
    wood(flat);
    ctx.restore();
  });
}
function reset() {
  stopMotion();
  casting = false;
  qs("#cast").disabled = false;
  qs("#resetBtn").disabled = true;
  qs("#cast").textContent = "投掷筊杯";
  canvas.setAttribute("aria-label", "两枚待投的筊杯");
  draw([true, false]);
  qs("#outcome").textContent = "心中默念一事";
  qs("#reading").textContent = "";
  announce("待投掷");
}
function cast() {
  if (casting) return;
  casting = true;
  qs("#cast").disabled = true;
  qs("#resetBtn").disabled = false;
  const faces = [rand(2), rand(2)],
    [title, reading] = readings[faces[0] + faces[1]];
  qs("#outcome").textContent = "投掷中";
  qs("#reading").textContent = "";
  announce("筊杯正在落下");
  stopMotion = tween(740, (t) => {
    draw(faces, t);
    if (t === 1) {
      casting = false;
      qs("#cast").disabled = false;
      qs("#cast").textContent = "再投一次";
      qs("#outcome").textContent = title;
      qs("#reading").textContent = reading;
      canvas.setAttribute(
        "aria-label",
        faces.map((f) => (f ? "平面朝上" : "凸面朝上")).join("、"),
      );
      announce(
        title +
          " · " +
          (faces[0] === faces[1]
            ? faces[0]
              ? "双平面"
              : "双凸面"
            : "一平一凸"),
      );
    }
  });
}
qs("#cast").onclick = cast;
qs("#resetBtn").onclick = () => {
  qs("#cast").textContent = "投掷筊杯";
  reset();
};
document.addEventListener("keydown", (e) => {
  if (handlesShortcut(e) && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    if (!e.repeat) cast();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && casting) reset();
});
reset();
