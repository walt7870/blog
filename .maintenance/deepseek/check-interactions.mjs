import { homedir } from 'node:os';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright').catch(() => import(homedir() + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'));
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.argv[2], out=process.argv[3]; fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});const results=[];
try {
for(const width of [1440,390]){
const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
const go=async route=>{await page.goto(base+route,{waitUntil:'networkidle'}); await page.waitForTimeout(400);};
await go('docs/ai/deepseek/');assert.equal(await page.evaluate(()=>innerWidth),width);
assert.equal(await page.evaluate(()=>innerHeight),900);
if(width===1440){await page.getByRole('button',{name:'AI 与音频'}).hover();await page.locator('.VPNav').getByRole('link',{name:/DeepSeek/}).click();await page.waitForURL(/docs\/ai\/deepseek\/$/);}
await page.locator('.vp-doc a[href*="01-evolution"]').first().click();await page.waitForURL(/01-evolution/);
await page.locator('.pager-link.next').click();await page.waitForURL(/02-mla/);
const img=page.locator('.vp-doc img.is-zoomable-doc-image').first();await img.click();await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});
await go('docs/ai/deepseek/10-deepinfer.html');const seq=page.locator('.sequence');
assert.equal(await seq.locator('.input-block').count(),2);
for(let i=0;i<3;i++) await seq.getByRole('button',{name:'下一步'}).click();
assert.equal(await seq.locator('.output-block').count(),2);assert.equal(await seq.locator('.cache-new').count(),1);assert(await seq.getByRole('button',{name:'下一步'}).isDisabled());
await seq.getByRole('button',{name:'较长输入'}).click();assert.equal(await seq.locator('.input-block').count(),4);assert.equal(await seq.locator('.output-block').count(),0);
await seq.getByRole('button',{name:'第一个输出',exact:true}).click();assert.equal(await seq.locator('.output-block').count(),1);
await seq.screenshot({path:out+'/deepinfer-'+width+'.png'});await seq.getByRole('button',{name:'重新演示'}).click();assert.equal(await seq.locator('.output-block').count(),0);
await go('docs/ai/deepseek/11-harness.html');const trace=page.locator('.dsh-trace');for(let i=0;i<4;i++)await trace.getByRole('button',{name:'下一步',exact:true}).click();assert.match(await trace.locator('h3').innerText(),/检查证据/);assert(await trace.getByRole('button',{name:'下一步',exact:true}).isDisabled());
await trace.screenshot({path:out+'/harness-'+width+'.png'});await trace.getByRole('button',{name:'重新查看'}).click();assert.match(await trace.locator('h3').innerText(),/定位失败/);
if(width===390){const scrolls=await page.locator('.dsh-figure-scroll,.trace-steps').evaluateAll(es=>es.map(e=>{e.scrollLeft=100;return {width:e.clientWidth,scrollWidth:e.scrollWidth,left:e.scrollLeft};}));assert(scrolls.every(s=>s.scrollWidth>s.width&&s.left>0));results.push({width,scrolls});}
for(const [old,target] of [['docs/ai/llm-architecture/15-deepseek.html#mla','17-deepseek.html#mla'],['docs/ai/coding-agent-series/deepseek-harness.html#abc','11-harness.html#abc'],['docs/latest-tech/deepinfer.html#abc','10-deepinfer.html#abc']]){await go(old);await page.waitForURL(u=>u.href.endsWith(target));}
await go('docs/ai/llm-architecture/17-deepseek.html');await page.locator('.vp-doc a[href*="deepseek/02-mla"]').first().click();await page.waitForURL(/deepseek\/02-mla/);
for(const q of ['潜向量','条件记忆','DeepInfer']){
await page.getByRole('button',{name:'搜索文档',exact:true}).click();await page.locator('input[aria-label="搜索关键词"]').fill(q);await page.waitForTimeout(500); const slug={'潜向量':'02-mla','条件记忆':'08-v4-memory','DeepInfer':'10-deepinfer'}[q]; const result=page.locator('#site-search-results a[href*="/docs/ai/deepseek/'+slug+'"]').first();await result.waitFor();const href=await result.getAttribute('href');await result.click();await page.waitForURL(u=>u.pathname===new URL(href,base).pathname);await page.getByRole('dialog',{name:'搜索文档',exact:true}).waitFor({state:'hidden'});results.push({width,q,href});}
if(width===390){await go('docs/ai/deepseek/12-inspection.html');const scrolls=await page.locator('.vp-doc table,.vp-doc pre').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth).map(e=>{e.scrollLeft=80;return {tag:e.tagName,left:e.scrollLeft};}));assert(scrolls.length&&scrolls.every(e=>e.left>0));results.push({width,codeAndTableScrolls:scrolls});}
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);await page.close();}
fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));console.log('交互全部通过',results);
}finally{await browser.close();}
