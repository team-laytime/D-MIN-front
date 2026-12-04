// Runs against SERVE_ONLY synthetic preview; never points at /api on a real server.
import assert from 'node:assert/strict'
import { browser } from '../design-qa/browser.mjs'
const origin = process.argv[2] || 'http://127.0.0.1:5181'
const b = await browser({ freezeTime: false })
try {
 const blockedTiles = ['https://tile.openstreetmap.org/*']
 await b.send('Network.enable'); await b.send('Network.setBlockedURLs', { urls: blockedTiles })
 await b.send('Network.setCookie', { name: 'perf-mode', value: 'restored', url: origin })
 await b.navigate(origin); await b.waitFor('!!document.querySelector(".home-map-vessel")')
 await b.waitFor('!!document.querySelector(".home-gantt .pg-bar")')
 await b.send('Network.setBlockedURLs', { urls: [...blockedTiles, `${origin}/assets/*.js`] })
 await b.evaluate('document.querySelector(".home-gantt .pg-bar").click()')
 await b.waitFor('!!document.querySelector(".vessel-drawer-root")')
 await b.send('Network.setBlockedURLs', { urls: blockedTiles })
 await b.click('닫기', 'document.querySelector(".vessel-drawer")')
 console.log('PASS: a Home schedule bar opens its vessel card without a separate drawer chunk')

 await b.send('Fetch.enable', { patterns: [{ urlPattern: '*ScenarioInputPage-*.js', requestStage: 'Request' }] })
 const failed = b.once('Fetch.requestPaused')
 await b.evaluate("[...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes('계획 조건')).click()")
 const request = await failed
 await b.send('Fetch.failRequest', { requestId: request.requestId, errorReason: 'Failed' })
 await b.waitFor("document.body.textContent.includes('화면을 표시하지 못했습니다')")
 assert.ok(await b.evaluate('!!document.querySelector(".rail")'), 'navigation must survive a failed chunk')
 await b.send('Fetch.disable')
 await b.click('다시 시도')
 // Native ESM can cache a failed fetch; keep a named, explicit reload escape hatch.
 await b.waitFor("document.body.textContent.includes('페이지 새로고침') || !!document.querySelector('.plan-input input[type=datetime-local]')")
 await b.reload()
 await b.waitFor('!!document.querySelector(".home-map-vessel")')
 await b.evaluate("[...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes('계획 조건')).click()")
 await b.waitFor('!!document.querySelector(".plan-input input[type=datetime-local]")')
 assert.ok(await b.evaluate("document.querySelector('.scen-trigger').textContent.includes('2025/11/09')"))
 console.log('PASS: failed screen chunk is isolated; explicit reload restores input and authenticated session')
 // Exercise navigation prefetch through the same synthetic React events as pointer/focus.
 await b.evaluate("[...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes('운영 현황')).click()")
 await b.waitFor('!!document.querySelector(".home-map-vessel")')
 await b.evaluate("[...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes('후보 비교·확정')).dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))")
 await b.waitFor("performance.getEntriesByType('resource').some(x=>/ComparePage-.*\\.js$/.test(x.name))")
 await b.evaluate("[...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes('후보 비교·확정')).click()")
 await b.waitFor('document.querySelectorAll(".cmp-report .cmp-money").length===3')
 console.log('PASS: intent preload completes before navigation and candidates remain available')
 // Latest main clears old candidates on recalc. An API failure must show a recoverable error.
 const nav = label => b.evaluate(`[...document.querySelectorAll('.rail-item')].find(x=>x.textContent.includes(${JSON.stringify(label)})).click()`)
 await nav('계획 조건');await b.waitFor('!!document.querySelector("input[type=datetime-local]")')
 await b.input('input[type=datetime-local]','2025-11-09T06:00')
 await b.send('Fetch.enable',{patterns:[{urlPattern:'*/runs/1/candidates',requestStage:'Request'}]})
 const unavailable = b.once('Fetch.requestPaused')
 await b.click('다시 계산')
 const apiRequest=await unavailable
 await b.send('Fetch.fulfillRequest',{requestId:apiRequest.requestId,responseCode:503,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify({detail:'fixture temporary candidate failure'})).toString('base64')})
 await nav('후보 비교·확정')
 await b.waitFor("document.querySelector('.rail-item[aria-current=page]')?.textContent.includes('후보 비교') && document.body.textContent.includes('fixture temporary candidate failure')")
 assert.equal(await b.evaluate('document.querySelectorAll(".cmp-report .cmp-money").length'),0)
 await b.send('Fetch.disable')
 await nav('계획 조건');await b.waitFor('!!document.querySelector("input[type=datetime-local]")')
 await b.click('다시 계산')
 await nav('후보 비교·확정')
 await b.waitFor('document.querySelectorAll(".cmp-report .cmp-money").length===3 && !document.querySelector(".cmp-stale") && !document.querySelector(".cmp-status")')
 assert.equal(await b.evaluate("document.body.textContent.includes('fixture temporary candidate failure')"),false)
 console.log('PASS: candidate API 503 shows recoverable error after clearing old candidates per main; recalculation restores results')

} catch(error) {console.error(await b.evaluate('document.body.innerText'));console.error(b.errors);throw error} finally { await b.close() }
