import { homedir } from 'node:os'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? `${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs`)
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const base = process.env.FOUNDATIONS_URL || 'http://127.0.0.1:5194/blog/'
const dir = new URL('./evidence/teaching-figures/', import.meta.url)
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
const checks = [], errors = []
try {
  for (const width of [1440, 390]) for (const dark of [false, true]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: dark ? 'dark' : 'light' })
    const requests = []
    page.on('request', request => requests.push(request.url()))
    page.on('pageerror', error => errors.push(error.message))
    for (const [name, selector] of [['04-linear-prediction', '.prediction-lab'], ['06-loss-and-objective', '.square-lab'], ['07-gradient-and-learning-rate', '.single-step']]) {
      await page.goto(`${base}docs/ai/foundations/${name}.html`)
      await page.waitForFunction(() => Boolean(document.querySelector('#app')?.__vue_app__))
      const lab = page.locator(selector)
      await lab.scrollIntoViewIfNeeded()
      assert.equal(await lab.isVisible(), true)
      const size = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, scroll: document.documentElement.scrollWidth }))
      assert.equal(size.width, width)
      assert.ok(size.scroll <= width, `${name}: ${JSON.stringify(size)}`)
      if (selector === '.prediction-lab') {
        await lab.getByLabel('重量系数 w').fill('2')
        await lab.getByLabel('固定费用 b').fill('1')
        assert.match(await lab.innerText(), /2 × 2 \+ 1 = 5 元/)
        assert.match(await lab.innerText(), /残差 0 元/)
        await lab.getByRole('button', { name: '复位预测参数' }).click()
        assert.match(await lab.innerText(), /残差 -5 元/)
      } else if (selector === '.square-lab') {
        const input = lab.getByRole('slider', { name: '残差', exact: true })
        for (const [value, expected] of [['-2', '4 ÷ 2 = 2'], ['2', '4 ÷ 2 = 2'], ['4', '16 ÷ 2 = 8'], ['0', '0 ÷ 2 = 0']]) {
          await input.fill(value)
          const result = await lab.innerText()
          assert.ok(result.includes(expected), result)
        }
        await input.fill('-2')
        await input.focus()
        await input.press('ArrowRight')
        assert.match(await lab.innerText(), /残差 -1/)
        await input.fill('-2')
      } else {
        await lab.getByRole('button', { name: '执行一次更新' }).click()
        assert.match(await lab.innerText(), /2 → 0.72/)
        await lab.getByLabel('学习率').selectOption('1')
        await lab.getByRole('button', { name: '执行一次更新' }).click()
        assert.match(await lab.innerText(), /2 → 18/)
        await lab.getByRole('button', { name: '回到起点' }).click()
        assert.match(await lab.innerText(), /当前梯度为 −4/)
      }
      await lab.screenshot({ path: new URL(`${name}-${width}-${dark ? 'dark' : 'light'}.png`, dir).pathname })
      checks.push({ name, ...size, dark })
    }
    assert.equal(requests.some(url => /three\.|\.mp4(?:\?|$)/.test(url)), false, '初始阅读加载了三维引擎或视频')
    await page.close()
  }
  const searchPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await searchPage.goto(`${base}docs/ai/foundations/06-loss-and-objective.html`)
  await searchPage.getByRole('button', { name: '搜索文档' }).click()
  await searchPage.getByRole('searchbox', { name: '搜索关键词' }).fill('平方损失')
  const searchResult = searchPage.getByRole('option').filter({ hasText: '怎样衡量预测好坏' }).first()
  await searchResult.waitFor({ state: 'visible', timeout: 15000 })
  await searchResult.click()
  await searchPage.waitForURL('**/06-loss-and-objective.html**')
  assert.equal(await searchPage.locator('.square-lab').count(), 1)
  await searchPage.close()
  assert.deepEqual(errors, [])
  writeFileSync(new URL('results.json', dir), JSON.stringify({ checks, errors }, null, 2) + '\n')
  console.log(JSON.stringify({ layouts: checks.length, operations: '预测、残差平方及单步更新通过', errors }))
} finally { await browser.close() }
