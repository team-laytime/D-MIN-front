// Run against a production build started by startup.mjs in SERVE_ONLY mode.
import assert from 'node:assert/strict'
import { browser } from '../design-qa/browser.mjs'

const origin = new URL(process.argv[2] || 'http://127.0.0.1:5181').origin
const html = await (await fetch(origin)).text()
const b = await browser({ freezeTime: false })
const barSelector = '.home-gantt .pg-bar'
const requestedDrawer = "performance.getEntriesByType('resource').some(r => /\\/assets\\/VesselDrawer-[^/]+\\.js$/.test(new URL(r.name).pathname))"
const clickBar = async () => {
  const point = await b.evaluate(`(() => {
    const bar = document.querySelector('${barSelector}')
    bar.scrollIntoView({ block: 'center' })
    const rect = bar.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })()`)
  for (const type of ['mousePressed', 'mouseReleased']) {
    await b.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
  }
}

try {
  await b.viewport(1440, 900)
  await b.send('Network.enable')
  await b.send('Network.setBlockedURLs', { urls: ['https://tile.openstreetmap.org/*'] })
  await b.send('Network.setCookie', { name: 'perf-mode', value: 'restored', url: origin })
  await b.navigate(origin)
  await b.waitFor(`!!document.querySelector('${barSelector}')`)
  assert.equal(await b.evaluate(requestedDrawer), false, 'The card must only load on click')

  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/assets/VesselDrawer-*.js', requestStage: 'Request' }] })
  const requested = b.once('Fetch.requestPaused')
  await clickBar()
  const { requestId } = await requested
  await b.waitFor("document.body.textContent.includes('선박 카드를 불러오고 있습니다')")
  await b.send('Fetch.fulfillRequest', {
    requestId,
    responseCode: 200,
    responseHeaders: [{ name: 'Content-Type', value: 'text/html' }],
    body: Buffer.from(html).toString('base64')
  })
  await b.waitFor("document.querySelector('[role=alert]')?.textContent.includes('선박 카드를 불러오지 못했습니다')")
  assert.ok(await b.evaluate("!!document.querySelector('.rail')"), 'The schedule navigation must remain available')

  await b.send('Fetch.disable')
  const reloaded = b.once('Page.loadEventFired')
  await b.evaluate("[...document.querySelectorAll('[role=alert] button')].find(x => x.textContent.includes('페이지 새로고침')).click()")
  await reloaded
  await b.waitFor(`!!document.querySelector('${barSelector}')`)
  assert.equal(await b.evaluate(requestedDrawer), false, 'A refreshed tab must still wait for the click')
  await clickBar()
  await b.waitFor('!!document.querySelector(".vessel-drawer-root")')
  assert.equal(await b.evaluate(requestedDrawer), true)
  console.log('PASS: first-click loading, recovery from an HTML module response, and reopening the card after refresh')
} finally {
  await b.close()
}
