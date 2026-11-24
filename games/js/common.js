function qs(selector, parent = document) {
  return parent.querySelector(selector);
}
function qsa(selector, parent = document) {
  return [...parent.querySelectorAll(selector)];
}
function rand(max) {
  return Math.floor(Math.random() * max);
}
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function announce(message) {
  const status = qs("#status");
  if (status) status.textContent = message;
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function tween(duration, draw) {
  if (reducedMotion.matches || document.hidden) {
    draw(1);
    return () => {};
  }
  let frame;
  const start = performance.now();
  function update(now) {
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    draw(t);
    if (t < 1 && !document.hidden) frame = requestAnimationFrame(update);
  }
  update(start);
  return () => cancelAnimationFrame(frame);
}

function handlesShortcut(event) {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.target.closest?.("select, input, textarea")
  )
    return false;
  return !(
    ["Enter", " "].includes(event.key) &&
    event.target.closest?.("a, button, summary")
  );
}

function readNumber(key) {
  try {
    return Math.max(0, Number(localStorage.getItem(key)) || 0);
  } catch {
    return 0;
  }
}

function writeNumber(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* 当前局仍可正常计分。 */
  }
}
