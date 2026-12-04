// node scripts/performance/summarize.mjs BEFORE_RESULTS AFTER_RESULTS
import { readFile } from 'node:fs/promises'
const median = values => [...values].sort((a,b)=>a-b)[Math.floor(values.length/2)]
const round = n => Math.round(n * 10) / 10
function summarize(data) {
 const metric = (mode, fn) => {
  const values = data.runs.filter(r=>r.mode===mode).map(fn)
  return { median: round(median(values)), min: round(Math.min(...values)), max: round(Math.max(...values)), samples: values.map(round) }
 }
 const find = (r, path) => r.resources.find(x=>x.name===path)
 const end = x => x.start+x.duration
 return {
  anonymousFirstUI: metric('anonymous', r=>r.marks.firstUI),
  anonymousLogin: metric('anonymous', r=>r.marks.login),
  sessionResponseToLogin: metric('anonymous', r=>r.marks.login-end(find(r,'/api/auth/me'))),
  restoredShell: metric('restored', r=>r.marks.homeShell),
  restoredMap: metric('restored', r=>r.marks.mapData),
  restoredGraph: metric('restored', r=>r.marks.scheduleData),
  restoredTable: metric('restored', r=>r.marks.tableData),
  restoredTableSwitch: metric('restored', r=>r.marks.tableData-r.marks.tableClick),
  restoredCandidates: metric('restored', r=>r.marks.candidates),
  sessionResponseToShell: metric('restored', r=>r.marks.homeShell-end(find(r,'/api/auth/me'))),
  payloadResponseToMap: metric('restored', r=>r.marks.mapData-end(find(r,'/api/plan-inputs/1/payload'))),
  loginSubmitToShell: metric('login', r=>r.marks.homeShell-r.marks.loginSubmit),
  loginSubmitToMap: metric('login', r=>r.marks.mapData-r.marks.loginSubmit),
  loginSubmitToTable: metric('login', r=>r.marks.tableData-r.marks.loginSubmit),
  tanks: metric('restored', r=> { const t=r.resources.filter(x=>/\/candidates\/[ABC]\/tanks/.test(x.name)); return Math.max(...t.map(end))-Math.min(...t.map(x=>x.start)) }),
  anonymousScriptMs: metric('anonymous', r=>r.execution.metrics.find(x=>x.name==='ScriptDuration').value*1000),
  initialJsDecoded: metric('anonymous', r=>r.resources.filter(x=>x.name.endsWith('.js')&&x.start<find(r,'/api/auth/me').start).reduce((s,x)=>s+x.decoded,0)),
  initialJsTransfer: metric('anonymous', r=>r.resources.filter(x=>x.name.endsWith('.js')&&x.start<find(r,'/api/auth/me').start).reduce((s,x)=>s+x.transfer,0)),
 }
}
const [beforePath,afterPath] = process.argv.slice(2)
const before = JSON.parse(await readFile(beforePath)), after = JSON.parse(await readFile(afterPath))
console.log(JSON.stringify({ unit:'milliseconds except initialJs byte metrics',conditions:after.conditions,before:summarize(before),after:summarize(after) },null,2))
