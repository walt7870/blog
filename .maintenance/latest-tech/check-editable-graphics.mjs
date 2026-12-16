// 「让模型输出可编辑的图形」系列的导航、响应图源与中文搜索检查。
// 先 npm run docs:build，再 npx vitepress preview --port 5197，然后 node 本文件。
import { homedir } from 'node:os'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs`)
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const base = process.env.BASE ?? 'http://127.0.0.1:5197/blog/'
const shots = process.env.SHOTS ?? '/tmp/blog-editable-graphics'
mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })

async function pictureSource(page, file) {
  const stem = file.replace('-mobile', '').replace('.svg', '')
  const img = page.locator(`picture:has(img[src*="${stem}.svg"]) img`).first()
  await img.waitFor({ state: 'attached' })
  await img.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(500)
  await page.waitForFunction(f => [...document.querySelectorAll('picture img')].some(i => i.currentSrc.includes(f)), file)
  const info = await img.evaluate(el => ({ src: el.currentSrc, width: el.naturalWidth }))
  assert.ok(info.width > 0, file + ' 未加载')
  return { img, info }
}

try {
  for (const width of [1440, 390]) {
    const mobile = width === 390
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => r.status() >= 400 && !r.url().endsWith('/favicon.png') && errors.push(`${r.status()} ${r.url()}`))

    await page.goto(base + 'docs/latest-tech/')
    await page.getByRole('link', { name: '让模型输出可编辑的图形' }).first().click()
    await page.waitForURL('**/latest-tech/editable-graphics/')
    await page.waitForLoadState('networkidle')
    const overview = await pictureSource(page, mobile ? 'code-as-graphics-mobile.svg' : 'code-as-graphics.svg')
    await overview.img.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await overview.img.screenshot({ path: `${shots}/overview-${width}.png` })

    await page.locator('.vp-doc').getByRole('link', { name: /01\. Forma/ }).click()
    await page.waitForURL('**/editable-graphics/01-forma.html')
    await page.waitForLoadState('networkidle')
    const forma = await pictureSource(page, mobile ? 'forma-eval-loop-mobile.svg' : 'forma-eval-loop.svg')
    await forma.img.screenshot({ path: `${shots}/forma-${width}.png` })

    await page.locator('.vp-doc').getByRole('link', { name: /02\. Unlimited SVG/ }).click()
    await page.waitForURL('**/editable-graphics/02-unlimited-svg.html')
    await page.waitForLoadState('networkidle')
    const usvg = await pictureSource(page, mobile ? 'trace-vs-redraw-mobile.svg' : 'trace-vs-redraw.svg')
    await usvg.img.screenshot({ path: `${shots}/usvg-${width}.png` })

    // 正文里的位图全部加载成功
    const broken = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll('.vp-doc img')]
      for (const i of imgs) { i.loading = 'eager'; if (!i.complete) await new Promise(r => { i.onload = i.onerror = r }) }
      return imgs.filter(i => !i.naturalWidth).map(i => i.src)
    })
    assert.deepEqual(broken, [])

    if (!mobile) {
      for (const [query, title, url] of [
        ['矢量图', '02. Unlimited SVG', '02-unlimited-svg.html'],
        ['Forma', '01. Forma', '01-forma.html'],
      ]) {
        await page.goto(base + 'docs/latest-tech/')
        await page.getByRole('button', { name: '搜索文档' }).click()
        await page.getByRole('searchbox', { name: '搜索关键词' }).fill(query)
        const option = page.getByRole('option').filter({ hasText: title, has: page.locator(`a[href*="${url}"]`) }).first()
        await option.waitFor({ state: 'visible', timeout: 15000 })
        await option.click()
        await page.waitForURL('**/editable-graphics/' + url + '**')
      }
    }
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ width, overview: overview.info.src, forma: forma.info.src, usvg: usvg.info.src, errors }))
    await page.close()
  }
} finally { await browser.close() }
