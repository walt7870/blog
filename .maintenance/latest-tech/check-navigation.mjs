import { homedir } from 'node:os'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs`)
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto('http://127.0.0.1:5196/blog/docs/latest-tech/')
    await page.getByRole('link', { name: 'Harness²：怎样改进智能体的工作方式' }).click()
    await page.waitForURL('**/latest-tech/harness2.html')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(700)
    const img = page.locator('picture img')
    await img.scrollIntoViewIfNeeded()
    await page.waitForFunction((file) => document.querySelector('picture img')?.currentSrc.includes(file), width === 390 ? 'harness2-loop-mobile.svg' : 'harness2-loop.svg')
    const harness = await img.evaluate(el => ({ src: el.currentSrc, width: el.naturalWidth }))
    assert.ok(harness.src.includes(width === 390 ? 'harness2-loop-mobile.svg' : 'harness2-loop.svg'))
    assert.ok(harness.width > 0)
    await img.screenshot({ path: '/tmp/blog-latest-tech-final/harness-image-' + width + '.png' })
    await page.getByRole('link', { name: 'DeepInfer', exact: true }).last().click()
    await page.waitForURL('**/latest-tech/deepinfer.html')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(700)
    await img.scrollIntoViewIfNeeded()
    await page.waitForFunction((file) => document.querySelector('picture img')?.currentSrc.includes(file), width === 390 ? 'deepinfer-path-mobile.svg' : 'deepinfer-path.svg')
    const deep = await img.evaluate(el => ({ src: el.currentSrc, width: el.naturalWidth }))
    assert.ok(deep.src.includes(width === 390 ? 'deepinfer-path-mobile.svg' : 'deepinfer-path.svg'))
    assert.ok(deep.width > 0)
    await img.screenshot({ path: '/tmp/blog-latest-tech-final/deepinfer-image-' + width + '.png' })
    if (width === 1440) {
      await page.getByRole('button', { name: '搜索文档' }).click()
      await page.getByRole('searchbox', { name: '搜索关键词' }).fill('Harness²')
      const result = page.getByRole('option').filter({ hasText: 'Harness²：怎样改进智能体的工作方式' }).first()
      await result.waitFor({ state: 'visible', timeout: 15000 })
      await result.click()
      await page.waitForURL('**/latest-tech/harness2.html**')
    }
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ width, harness, deep, errors }))
    await page.close()
  }
} finally { await browser.close() }
