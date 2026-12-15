// 深浅色切换：与博客共用 VitePress 的偏好键，两边切换结果一致。
(() => {
  const KEY = "vitepress-theme-appearance";
  const button = document.querySelector(".theme");
  if (!button) return;
  const sync = () => {
    const dark = document.documentElement.classList.contains("dark");
    button.setAttribute("aria-pressed", String(dark));
    button.title = dark ? "切换到浅色" : "切换到深色";
  };
  button.addEventListener("click", () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem(KEY, dark ? "dark" : "light"); } catch { /* 只在本页生效 */ }
    sync();
  });
  sync();
})();
