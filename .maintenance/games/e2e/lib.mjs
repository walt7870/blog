// 弹弹擂台端到端检查的公共工具。用法见 README.md。
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

async function loadPlaywright() {
  if (process.env.PLAYWRIGHT_MODULE) return import(process.env.PLAYWRIGHT_MODULE);
  try { return await import('playwright'); } catch { /* 再试 npx 缓存 */ }
  const npx = join(homedir(), '.npm/_npx');
  for (const d of existsSync(npx) ? readdirSync(npx) : []) {
    const p = join(npx, d, 'node_modules/playwright/index.mjs');
    if (existsSync(p)) return import(p);
  }
  throw new Error('找不到 playwright，设置 PLAYWRIGHT_MODULE 指向它的 index.mjs');
}
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = join(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(base)) return undefined;
  const shell = readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop();
  return shell ? join(base, shell, 'chrome-headless-shell-mac-arm64/chrome-headless-shell') : undefined;
}

export const BASE = process.env.BASE || 'http://127.0.0.1:18962/blog/games/';
export const OUT = process.env.OUT || '/tmp/party-e2e/';
mkdirSync(OUT, { recursive: true });

export async function launch(opts = {}) {
  const { chromium } = await loadPlaywright();
  const executablePath = findChrome();
  return chromium.launch({ ...(executablePath ? { executablePath } : {}), ...opts });
}
export const errors = [];
export function watch(page, tag) {
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|Failed to load resource/.test(m.text())) errors.push(`${tag} console: ${m.text()}`);
  });
}
export async function phone(browser, tag, size = { width: 390, height: 844 }, extra = {}) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 2, ...extra });
  const page = await ctx.newPage();
  watch(page, tag);
  return page;
}
export async function touch(page) {
  const cdp = await page.context().newCDPSession(page);
  return (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
}
export function check(label, ok, detail = '') {
  console.log(`${ok ? '通过' : '失败'}  ${label}${detail ? '  ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
// 把页面上显示的“域名/路径”变成可访问的完整地址
export function absolutize(shown) {
  const proto = BASE.startsWith('https') ? 'https://' : 'http://';
  return /^https?:/.test(shown) ? shown : proto + shown;
}
