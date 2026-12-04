// Usage: node scripts/performance/startup.mjs DIST OUTPUT [REPEATS=3]
// Serves a production build with isolated synthetic API responses. No real server writes.
// Interactive preview: SERVE_ONLY=1 PORT=5177 node scripts/performance/startup.mjs dist
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve, extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { browser } from '../design-qa/browser.mjs'
import { response, delay } from './fixture.mjs'
import { smoke } from './smoke.mjs'
import { interactions } from './interactions.mjs'
const [distArg = 'dist', output = '/tmp/dmin-perf', repeatArg = '3'] = process.argv.slice(2)
const dist = resolve(distArg), repeats = Number(repeatArg), resources = new Map(), runs = []
await mkdir(output, { recursive: true })
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), path = url.pathname
  if (path.startsWith('/api/')) {
    const p = path.slice(4)
    if (p === '/runs/1/live') { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); return }
    if (p === '/runs/1/events') { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); res.end(`event: run\ndata: ${JSON.stringify(response('/runs/1', 'GET'))}\n\n`); return }
    const anonymous = !req.headers.cookie?.includes('perf-mode=restored') && p === '/auth/me'
    try {
      const body = anonymous ? { detail: '로그인 전' } : response(p, req.method)
      const role = req.headers.cookie?.match(/(?:^|; )perf-role=(SCHEDULER|CONTRACT|PAYER|VIEWER|ADMIN)(?:;|$)/)?.[1]
      if (role && (p === '/auth/me' || p === '/auth/login') && !anonymous) body.role = role
      const cookies = ['XSRF-TOKEN=perf-only; Path=/']
      if (p === '/auth/login') cookies.push('perf-mode=restored; Path=/')
      if (p === '/auth/logout') cookies.push('perf-mode=anonymous; Path=/')
      setTimeout(() => { res.writeHead(anonymous ? 401 : 200, { 'Content-Type': 'application/json', 'Set-Cookie': cookies, 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)) }, delay(p))
    } catch (e) { res.writeHead(404); res.end(JSON.stringify({ detail: e.message })) }
    return
  }
  try {
    const file = resolve(dist, path === '/' ? 'index.html' : `.${decodeURIComponent(path)}`)
    if (!file.startsWith(`${dist}/`)) throw Error('Invalid path')
    if (!resources.has(file)) resources.set(file, gzipSync(await readFile(file)))
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' }[extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store' }); res.end(resources.get(file))
  } catch { res.writeHead(404); res.end() }
})
await new Promise(r => server.listen(Number(process.env.PORT || 0), '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
if (process.env.SERVE_ONLY === '1') {
 console.log(`Synthetic frontend preview: ${origin} (any login/password; Ctrl+C to stop)`)
 await new Promise(() => {})
}
const observer = `window.perfQA={marks:{},longTasks:[]};
new PerformanceObserver(l=>l.getEntries().forEach(e=>perfQA.longTasks.push({start:e.startTime,duration:e.duration}))).observe({type:'longtask',buffered:true});
function sample(){const m=perfQA.marks;const mark=(k,ok)=>{if(ok&&m[k]==null)m[k]=performance.now()};
mark('firstUI',document.querySelector('#root')?.textContent.trim().length>0);
mark('login',document.querySelector('#login-id'));mark('homeShell',document.querySelector('.home-console'));
mark('mapData',document.querySelector('.home-map-vessel'));
mark('scheduleData',document.querySelector('.home-gantt .pg-bar'));
mark('tableData',document.querySelector('.home-sched-table tbody tr'));
mark('candidates',document.querySelector('.cmp-report tbody')?.textContent.includes('$'));
requestAnimationFrame(sample)}requestAnimationFrame(sample);`
try {
 for (const mode of (process.env.MODES || 'anonymous,restored,login').split(',')) for (let n = 1; n <= repeats; n++) {
  const b = await browser({ freezeTime: false })
  try {
   await b.viewport(1440, 1000)
   await b.send('Performance.enable'); await b.send('Network.enable'); await b.send('Network.setCacheDisabled', { cacheDisabled: true })
   await b.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 200000, uploadThroughput: 100000 })
   await b.send('Emulation.setCPUThrottlingRate', { rate: 4 })
   await b.send('Network.setBlockedURLs', { urls: ['https://tile.openstreetmap.org/*'] })
   await b.send('Network.setCookie', { name: 'perf-mode', value: mode === 'restored' ? 'restored' : 'anonymous', url: origin })
   await b.send('Page.addScriptToEvaluateOnNewDocument', { source: observer })
   await b.send('Tracing.start', { categories: 'devtools.timeline,blink.user_timing,loading', transferMode: 'ReturnAsStream' })
   await b.navigate(origin)
   if (mode !== 'restored') await b.waitFor('!!document.querySelector("#login-id")')
   if (mode === 'login') {
    await b.input('#login-id', 'perf-scheduler'); await b.input('#login-pw', 'synthetic-only')
    await b.evaluate('perfQA.marks.loginSubmit=performance.now();document.querySelector("form").requestSubmit()')
   }
   if (mode !== 'anonymous') {
    await b.waitFor('!!document.querySelector(".home-map-vessel")')
    // Table is a user-selected view. Record its paint separately from the default graph.
    await b.evaluate('perfQA.marks.tableClick=performance.now()')
    await b.click('표'); await b.waitFor('!!document.querySelector(".home-sched-table tbody tr")')
    await b.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    await b.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('후보 비교·확정')).click()")
    await b.waitFor('!!document.querySelector(".cmp-report tbody") && document.querySelector(".cmp-report tbody").textContent.includes("$")')
   }
   await b.evaluate('new Promise(r=>setTimeout(r,150))')
   const data = await b.evaluate(`({marks:perfQA.marks,longTasks:perfQA.longTasks,paint:performance.getEntriesByType('paint').map(e=>({name:e.name,start:e.startTime})),resources:performance.getEntriesByType('resource').filter(e=>!e.name.includes('tile.openstreetmap')).map(e=>({name:e.name.replace(location.origin,''),start:e.startTime,ttfb:e.responseStart-e.requestStart,duration:e.duration,transfer:e.transferSize,decoded:e.decodedBodySize})),fontStatus:document.fonts.status,fontFaces:[...document.fonts].reduce((o,f)=>(o[f.status]=(o[f.status]||0)+1,o),{}),bodyFont:getComputedStyle(document.body).fontFamily})`)
   data.execution = await b.send('Performance.getMetrics')
   data.browser = await b.send('Browser.getVersion')
   const completed = b.once('Tracing.tracingComplete')
   await b.send('Tracing.end')
   const { stream } = await completed
   let trace = '', eof = false
   while (!eof) { const chunk = await b.send('IO.read', { handle: stream }); trace += chunk.data; eof = chunk.eof }
   await b.send('IO.close', { handle: stream })
   await writeFile(join(output, `${mode}-${n}.trace.json`), trace)
   data.mode = mode; data.iteration = n; data.errors = b.errors.filter(e=>typeof e === 'string')
   if (data.errors.length) throw Error(data.errors.join('\n'))
   if (process.env.SMOKE === '1' && mode !== 'anonymous' && n===1) data.smoke = await smoke(b, output, mode)
   if (process.env.INTERACTIONS === '1' && mode === 'restored') data.interactions = await interactions(b)
   runs.push(data); await writeFile(join(output, `${mode}-${n}.json`), JSON.stringify(data, null, 2))
   console.log(JSON.stringify({ mode, n, marks: data.marks, scriptMs: data.execution.metrics.find(m=>m.name==='ScriptDuration')?.value * 1000 }))
  } catch (e) { console.error(await b.evaluate('({text:document.body.innerText,errors:performance.getEntriesByType("resource").filter(x=>x.name.includes("/api/")).map(x=>x.name)})')); console.error(b.errors); await b.screenshot(join(output, 'failure.png')); throw e } finally { await b.close() }
 }
 await writeFile(join(output, 'results.json'), JSON.stringify({ conditions: { synthetic: true, viewport: '1440x1000', cpu: 4, latencyMs: 100, downloadBytesPerSecond: 200000, cache: 'disabled; new browser per sample', teamsDelayMs: 1200, authDelayMs: 300, apiDelayMs: 100, tankDelayMs: 250, tiles: 'blocked; measure overlays separately', browser: 'local Chrome headless', repeats }, runs }, null, 2))
} finally { server.closeAllConnections(); server.close() }
