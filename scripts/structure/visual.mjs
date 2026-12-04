import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const repo = resolve(import.meta.dirname, '../..');
const [baselineDist, candidateDist = join(repo, 'dist'), output = '/tmp/dmin-component-style-qa'] = process.argv.slice(2);
if (!baselineDist) throw new Error('Usage: node scripts/structure/visual.mjs BASELINE_DIST [CANDIDATE_DIST] [OUTPUT]');
const {
  browser
} = await import(pathToFileURL(join(repo, 'scripts/design-qa/browser.mjs')));
const {
  response
} = await import(pathToFileURL(join(repo, 'scripts/performance/fixture.mjs')));
const out = resolve(output);
const viewport = [Number(process.env.WIDTH || 1440), Number(process.env.HEIGHT || 1000)];
const theme = process.env.THEME || 'light';
await mkdir(out, {
  recursive: true
});
async function server(dist) {
  const s = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.slice(4),
        cookie = req.headers.cookie ?? '',
        role = cookie.match(/perf-role=(\w+)/)?.[1] ?? 'SCHEDULER',
        anon = !cookie.includes('perf-mode=restored') && p === '/auth/me';
      try {
        if (p.endsWith('/live')) {
          res.writeHead(204);
          res.end();
          return;
        }
        if (p.endsWith('/events')) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream'
          });
          res.end(`event: run\ndata: ${JSON.stringify(response('/runs/1', 'GET'))}\n\n`);
          return;
        }
        const data = anon ? {
          detail: '로그인 전'
        } : response(p, req.method);
        if (p === '/auth/me' || p === '/auth/login') data.role = role;
        res.writeHead(anon ? 401 : 200, {
          'Content-Type': 'application/json',
          'Set-Cookie': 'XSRF-TOKEN=synthetic-only; Path=/'
        });
        res.end(JSON.stringify(data));
      } catch (e) {
        res.writeHead(404);
        res.end(JSON.stringify({
          detail: e.message
        }));
      }
      return;
    }
    try {
      const p = resolve(dist, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname));
      if (!p.startsWith(dist + '/')) throw Error();
      const data = await readFile(p);
      res.setHeader('Content-Type', {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.json': 'application/json',
        '.woff2': 'font/woff2',
        '.woff': 'font/woff',
        '.png': 'image/png',
        '.pdf': 'application/pdf'
      }[extname(p)] ?? 'application/octet-stream');
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  return {
    s,
    origin: `http://127.0.0.1:${s.address().port}`
  };
}
const records = {};
for (const [label, dist] of [['before', resolve(baselineDist)], ['after', resolve(candidateDist)]]) {
  const {
    s,
    origin
  } = await server(dist);
  const shots = {};
  async function capture(b, key) {
    await b.evaluate('document.fonts.ready');
    await b.waitFor('!document.querySelector(".bp6-skeleton")');
    await b.evaluate('document.querySelectorAll("*").forEach(e=>e.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations===Infinity).forEach(a=>{a.pause();a.currentTime=0}))');
    await b.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    await b.screenshot(join(out, `${label}-${key}.png`));
    shots[key] = await b.evaluate(`(()=>{const props=['display','position','color','backgroundColor','fontSize','fontFamily','fontWeight','lineHeight','borderTopWidth','borderTopColor','borderRadius','paddingTop','paddingRight','paddingBottom','paddingLeft','gap','overflow','boxShadow'];return [...document.querySelectorAll('#root *, .bp6-portal *')].filter(e=>!['STYLE','SCRIPT','svg','path','g','rect','circle','line','polygon','polyline','defs','marker','stop'].includes(e.tagName)&&e.getBoundingClientRect().width&&e.getBoundingClientRect().height).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{tag:e.tagName,cls:[...e.classList].filter(c=>!c.startsWith('_')&&!c.startsWith('css-')).join(' '),rect:[r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100),style:props.map(p=>s[p])}})})()`);
    console.log(label, key, shots[key].length);
  }
  async function session(role, run) {
    const b = await browser();
    try {
      await b.viewport(...viewport);
      await b.send('Network.enable');
      await b.send('Network.setBlockedURLs', {
        urls: ['https://tile.openstreetmap.org/*']
      });
      if (role) for (const [name, value] of [['perf-mode', 'restored'], ['perf-role', role]]) await b.send('Network.setCookie', {
        name,
        value,
        url: origin
      });
      await b.navigate(`${origin}/?theme=${theme}`);
      await run(b);
      const errors = b.errors.filter(e => typeof e === 'string');
      if (errors.length) throw Error(errors.join('\n'));
    } finally {
      await b.close();
    }
  }
  const nav = (b, label) => b.evaluate(`[...document.querySelectorAll('.rail-item')].find(e=>e.textContent.includes(${JSON.stringify(label)})).click()`);
  try {
    await session(null, async b => {
      await b.waitFor('!!document.querySelector("#login-id") && !document.querySelector(".login-signup-btn").disabled');
      await capture(b, 'login');
      await b.click('회원가입');
      await b.waitFor('!!document.querySelector(".login-signup-form")');
      await capture(b, 'signup');
    });
    await session('SCHEDULER', async b => {
      await b.waitFor('!!document.querySelector(".home-map-vessel")');
      await capture(b, 'home');
      await b.click('표');
      await capture(b, 'home-table');
      await nav(b, '계획 조건');
      await b.waitFor('!!document.querySelector(".plan-input")');
      await capture(b, 'input');
      await nav(b, '후보 비교·확정');
      await b.waitFor('document.querySelectorAll(".cmp-report .cmp-money").length===3');
      await capture(b, 'compare');
      await b.evaluate('document.querySelectorAll(".cmp-report thead .cmp-col")[1].click()');
      await capture(b, 'candidate-b');
    });
    await session('CONTRACT', async b => {
      await b.waitFor('!!document.querySelector(".ct-docs tbody tr")');
      await capture(b, 'contracts');
      await nav(b, '추출값 검토');
      await b.waitFor('!!document.querySelector(".ct-page")');
      await capture(b, 'terms');
    });
    await session('PAYER', async b => {
      await b.waitFor('!!document.querySelector(".dm-board tbody tr")');
      await capture(b, 'claims-dashboard');
      await nav(b, '청구 목록');
      await b.waitFor('!!document.querySelector(".dm-claims tbody tr.click")');
      await capture(b, 'claims');
      await b.evaluate('document.querySelector(".dm-claims tbody tr.click").click()');
      await b.waitFor('!!document.querySelector(".dm-page") && !document.querySelector(".dm-claims")');
      await capture(b, 'claim-review');
    });
    await session('ADMIN', async b => {
      await b.waitFor('!!document.querySelector(".am-layout")');
      await capture(b, 'admin');
    });
    await session('VIEWER', async b => {
      await b.waitFor('document.querySelector(".rail-item[aria-current=page]")?.textContent.includes("확정 접안 일정")');
      await capture(b, 'viewer');
    });
    records[label] = shots;
  } finally {
    s.closeAllConnections();
    await new Promise(r => s.close(r));
  }
}
await writeFile(join(out, 'snapshots.json'), JSON.stringify(records));
const diff = [];
for (const key of Object.keys(records.before)) {
  const a = records.before[key],
    b = records.after[key],
    changes = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) changes.push({
    index: i,
    before: a[i],
    after: b[i]
  });
  diff.push({
    screen: key,
    before: a.length,
    after: b.length,
    differences: changes.length,
    changes: changes.slice(0, 8)
  });
}
await writeFile(join(out, 'comparison.json'), JSON.stringify(diff, null, 2));
console.log(JSON.stringify(diff.map(({
  changes,
  ...r
}) => r)));
if (diff.some(row => row.differences)) process.exitCode = 1;
