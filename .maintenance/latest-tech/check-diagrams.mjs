import { homedir } from 'node:os'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs`)
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'chrome' })
const folder = '/tmp/blog-latest-tech-shots'
mkdirSync(folder, { recursive: true })
try {
  for (const name of ['harness2-loop', 'deepinfer-path', 'harness2-loop-mobile', 'deepinfer-path-mobile']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto('http://127.0.0.1:5196/blog/latest-tech/' + name + '.svg')
    await page.locator('svg').waitFor()
    const result = await page.evaluate(() => {
      const svg = document.querySelector('svg'), view = svg.viewBox.baseVal
      const text = [...svg.querySelectorAll('text')].map(node => {
        const b = node.getBBox()
        return { value: node.textContent, x: b.x, y: b.y, width: b.width, height: b.height }
      })
      const out = text.filter(b => b.x < -1 || b.y < -1 || b.x + b.width > view.width + 1 || b.y + b.height > view.height + 1)
      const overlaps = []
      for (let i = 0; i < text.length; i++) for (let j = i + 1; j < text.length; j++) {
        const a = text[i], b = text[j]
        if (a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y) overlaps.push([a.value, b.value])
      }
      return { out, overlaps }
    })
    assert.deepEqual(result, { out: [], overlaps: [] }, name + ': ' + JSON.stringify(result))
    await page.locator('svg').screenshot({ path: folder + '/' + name + '.png' })
    await page.close()
    console.log(name + ': 文字边界与文字碰撞通过')
  }
} finally { await browser.close() }
