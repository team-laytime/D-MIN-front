// Run against a production build started by startup.mjs in SERVE_ONLY mode.
import assert from 'node:assert/strict'
import { browser } from '../design-qa/browser.mjs'

const origin = new URL(process.argv[2] || 'http://127.0.0.1:5181').origin
const tiles = 'https://tile.openstreetmap.org/*'
const b = await browser({ freezeTime: false })
try {
  await b.viewport(1440, 900)
  await b.send('Network.enable')
  await b.send('Network.setBlockedURLs', { urls: [tiles] })
  await b.navigate(origin)
  await b.waitFor('!!document.querySelector("#login-id")')

  const requestedShell = "performance.getEntriesByType('resource').some(r => /\\/assets\\/Shell-[^/]+\\.js$/.test(new URL(r.name).pathname))"
  assert.equal(await b.evaluate(requestedShell), false, 'Login must open without loading the workspace')
  await b.input('#login-id', 'perf-scheduler')
  await b.input('#login-pw', 'synthetic-only')
  await b.evaluate('document.querySelector("form").requestSubmit()')
  await b.waitFor('!!document.querySelector(".home-gantt .pg-bar")')
  assert.equal(await b.evaluate(requestedShell), true, 'The authenticated workspace must already be loaded')

  await b.send('Network.setBlockedURLs', { urls: [tiles, `${origin}/assets/*.js`] })
  const point = await b.evaluate(`(() => {
    const bar = document.querySelector('.home-gantt .pg-bar')
    bar.scrollIntoView({ block: 'center' })
    const rect = bar.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })()`)
  for (const type of ['mousePressed', 'mouseReleased']) {
    await b.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
  }
  await b.waitFor('!!document.querySelector(".vessel-drawer-root")')
  await b.click('닫기', 'document.querySelector(".vessel-drawer")')
  console.log('PASS: the workspace loads after login and the schedule card opens without another JS request')
} finally {
  await b.close()
}
