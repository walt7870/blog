// 一次入场，指针重新进入标题区时再播放。
const marquee = document.querySelector("#marquee");
const pen = marquee.getContext("2d");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
function paint(t) {
  pen.clearRect(0, 0, 500, 170);
  const icons = ["三", "●", "◆", "東"];
  for (let i = 0; i < icons.length; i++) {
    const p = Math.min(1, Math.max(0, t * 1.4 - i * 0.12));
    const hop = Math.sin(Math.PI * p) * 38;
    pen.save();
    pen.translate(73 + i * 103, 95 + (i % 2 ? -9 : 6) - hop);
    pen.rotate((i % 2 ? 0.13 : -0.15) + (1 - p) * 0.6);
    pen.fillStyle = "#301c50";
    pen.beginPath();
    pen.roundRect(-34, -42, 68, 91, 7);
    pen.fill();
    pen.fillStyle = ["#f3cc78", "#fee5cf", "#9fdbc0", "#f9cfda"][i];
    pen.beginPath();
    pen.roundRect(-34, -47, 68, 88, 7);
    pen.fill();
    pen.fillStyle = ["#a23e32", "#305f9b", "#267b60", "#74354e"][i];
    pen.font = "bold 39px serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(icons[i], 0, -3);
    pen.restore();
  }
}
function play() {
  cancelAnimationFrame(frame);
  if (motion.matches || document.hidden) {
    paint(1);
    return;
  }
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - start) / 780);
    paint(t);
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
document.querySelector(".home-header").addEventListener("pointerenter", play);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelAnimationFrame(frame);
    paint(1);
  }
});
motion.addEventListener("change", play);
play();

// 弹弹擂台：手机上直接进手机房间（开房的人自己也能上场），电脑上进大屏页面
if (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600) {
  document.querySelector('a.game-card[href="party.html"]')?.setAttribute("href", "pad.html");
}
