// node render_svg.mjs <out.png> <width> <height> <svg>  — rasterise an SVG in Chrome, stretched to the source image size
import { homedir } from 'node:os'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs`)
import { readFileSync } from 'node:fs'
const [out, w, h, svgPath] = process.argv.slice(2)
const svg = readFileSync(svgPath, 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: +w, height: +h } })
const url = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
await page.setContent(`<style>html,body{margin:0;background:#fff}img{display:block;width:${w}px;height:${h}px}</style><img src="${url}">`)
await page.locator('img').evaluate(img => img.decode())
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: +w, height: +h } })
await browser.close()
