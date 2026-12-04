// Synthetic previews only; the role cookie is interpreted by the fixture HTTP server.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { browser } from '../design-qa/browser.mjs'
const origin = process.argv[2] || 'http://127.0.0.1:5182'
const output = process.argv[3] || '/tmp/dmin-role-check'
await mkdir(output, { recursive: true })
const results = []
for (const role of ['CONTRACT','PAYER','VIEWER','ADMIN']) {
 const b = await browser()
 try {
  await b.viewport(1440,1000); await b.send('Network.enable')
  await b.send('Network.setBlockedURLs', { urls: ['https://tile.openstreetmap.org/*'] })
  for (const [name,value] of [['perf-mode','restored'],['perf-role',role]]) await b.send('Network.setCookie',{name,value,url:origin})
  await b.navigate(origin)
  const nav = label => b.evaluate(`[...document.querySelectorAll('.rail-item')].find(x=>x.textContent.includes(${JSON.stringify(label)})).click()`)
  const item = {role,checks:[]}
  if (role==='CONTRACT') {
   await b.waitFor('document.querySelectorAll(".ct-docs tbody tr").length>0')
   const rows = await b.evaluate('document.querySelectorAll(".ct-docs tbody tr").length')
   await b.screenshot(`${output}/contract.png`)
   await b.input('textarea.ct-paste','성능 검증용 문서\nfixture text')
   await b.click('붙여 넣은 메일 등록')
   await b.waitFor(`document.querySelectorAll('.ct-docs tbody tr').length===${rows+1}`)
   await b.evaluate("document.querySelector('.who').click()")
   await b.waitFor("[...document.querySelectorAll('.bp6-menu-item')].some(x=>x.textContent.includes('시연 초기화'))")
   await b.evaluate("[...document.querySelectorAll('.bp6-menu-item')].find(x=>x.textContent.includes('시연 초기화')).click()")
   await nav('문서 등록')
   await b.waitFor(`document.querySelectorAll('.ct-docs tbody tr').length===${rows}`)
   await nav('추출값 검토');await b.waitFor('!!document.querySelector(".ct-page")')
   item.checks.push('document registration and synchronous demo reset','terms navigation','original icon-loader fallback')
  } else if(role==='PAYER') {
   await b.waitFor('!!document.querySelector(".dm-board tbody tr")');await b.screenshot(`${output}/payer.png`)
   await nav('청구 목록');await b.waitFor('document.querySelectorAll(".dm-claims tbody tr.click").length>0')
   const firstId=await b.evaluate("document.querySelector('.dm-claims tbody tr.click').textContent")
   await b.evaluate("document.querySelector('.dm-claims tbody tr.click').click()")
   await b.waitFor('!!document.querySelector(".dm-page") && !document.querySelector(".dm-claims")')
   item.checks.push('dashboard','claim list','claim review');item.firstClaim=firstId
  } else if(role==='VIEWER') {
   await b.waitFor("document.querySelector('.rail-item[aria-current=page]')?.textContent.includes('확정 접안 일정')")
   assert.equal(await b.evaluate("[...document.querySelectorAll('.rail-item')].some(x=>x.textContent.includes('후보 비교'))"),false)
   item.checks.push('viewer home and scheduler menu exclusion')
  } else {
   await b.waitFor("!!document.querySelector('.am-layout') || document.body.textContent.includes('가입 신청')")
   assert.equal(await b.evaluate("!!document.querySelector('.rail')"),false)
   item.checks.push('admin-only home')
  }
  assert.deepEqual(b.errors.filter(e=>typeof e==='string'),[])
  results.push(item);console.log(JSON.stringify(item))
 } catch(e) { console.error(await b.evaluate('document.body.innerText'));console.error(b.errors);throw e } finally {await b.close()}
}
await writeFile(`${output}/results.json`,JSON.stringify(results,null,2))
