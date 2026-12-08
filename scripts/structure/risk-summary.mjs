// Local synthetic preview + browser checks. Never contacts the application backend.
// Run after build: node scripts/structure/risk-summary.mjs [OUTPUT_DIRECTORY]
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { browser } from '../design-qa/browser.mjs';
import { at } from '../performance/fixture.mjs';
import { internalResponse } from './internal-fixture.mjs';

const repo = resolve(import.meta.dirname, '../..');
const dist = join(repo, 'dist');
const output = resolve(process.argv[2] ?? '/tmp/dmin-risk-summary');
await mkdir(output, { recursive: true });
const iso = h => new Date(Date.parse(at) + h * 3600e3).toISOString();
const ship = n => `TEST${n}-2025-001-1`;
const risk = (id, kind, severity, evidence = {}, vesselIds = [ship(0)], berth = '3') => ({
  id, kind, severity, evidence, vesselIds, berth, title: `합성 검증 ${kind}`,
  start: iso(0), end: iso(4), checkable: severity !== 'LOW',
});
const low = count => Array.from({ length: count }, (_, i) => risk(`low-${i}`, 'WEATHER', 'LOW', { margin_ms: 2, max_wind_ms: 12, stop_ms: 14 }));
const common = [risk('gap-3', 'WORK_GAP', 'MEDIUM', { ships: 4, switching_h: 1.5 }, [ship(0), ship(1), ship(2), ship(3)]),
  risk('gap-8', 'WORK_GAP', 'MEDIUM', { ships: 4, switching_h: 2.5 }, [ship(4), ship(5), ship(6), ship(7)], '8'),
  risk('laytime', 'LAYTIME', 'MEDIUM', { slack_h: 4.13 }, [ship(8)])];
const lists = {
  A: [risk('delay-a', 'DELAY', 'HIGH', { condition: 'FIX', late_h: 12, amount: 2.9 }, [ship(0), ship(1)]), ...common, ...low(13)],
  B: [risk('delay-b', 'DELAY', 'HIGH', { condition: 'FIX', late_h: 12, amount: 4.32 }, [ship(2), ship(1)]), ...common,
    risk('laytime-b', 'LAYTIME', 'MEDIUM', { slack_h: 3.5 }, [ship(9)]), ...low(15)],
  C: [risk('laytime-c', 'LAYTIME', 'HIGH', { slack_h: 1.17 }, [ship(9)]),
    risk('laytime-c2', 'LAYTIME', 'MEDIUM', { slack_h: 2.33 }, [ship(10)]),
    risk('laytime-c3', 'LAYTIME', 'MEDIUM', { slack_h: 4.12 }, [ship(11)]), ...low(14)],
};
let mode = 'normal';
const requests = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.slice(4);
      requests.push({ path: p, method: req.method });
      if (p.endsWith('/live')) { res.writeHead(204).end(); return; }
      if (p === '/auth/me' && !req.headers.cookie?.includes('perf-mode=restored')) {
        res.writeHead(401, { 'Content-Type': 'application/json' }).end('{}'); return;
      }
      let data;
      if (p === '/runs/queue') data = { items: [] };
      else if (p === '/runs/1/recommendation') data = { status: 'DONE', source: 'AI', recommendedSlot: 'C', confidence: 'MEDIUM',
        reason: '합성 검증: 작업 지연 여유를 고려합니다.', whenToChooseOther: [
          { slot: 'A', condition: '합성 검증: 도착 일정이 안정적일 때' }, { slot: 'B', condition: '합성 검증: 재고 여유를 우선할 때' },
        ] };
      else if (p === '/runs/1/risks') data = { candidates: Object.entries(lists).map(([key, normal]) => {
        const risks = mode === 'empty' ? [] : mode === 'low' ? low(2) : normal;
        return { key, status: mode === 'error' ? 'FAILED' : mode === 'pending' ? 'RUNNING' : 'DONE',
          error: '합성 검증: 리스크 계산 실패', risks,
          counts: Object.fromEntries(['HIGH', 'MEDIUM', 'LOW'].map(s => [s, risks.filter(r => r.severity === s).length])),
          notes: ['전처리 응답(rates)이 없어 RATE_BASIS를 보지 않았습니다'],
        };
      }) };
      else data = internalResponse(p, req.method, url, 'SCHEDULER');
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie':
        req.url.endsWith('/auth/login') ? ['perf-mode=restored; Path=/', 'XSRF-TOKEN=synthetic-only; Path=/'] : 'XSRF-TOKEN=synthetic-only; Path=/' }).end(JSON.stringify(data));
      return;
    }
    if (url.pathname === '/data/precedent-index.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"formatVersion":2,"cases":[]}'); return;
    }
    const path = resolve(dist, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname));
    if (!path.startsWith(dist + '/')) throw Error('Invalid path');
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2' };
    res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' }).end(await readFile(path));
  } catch { res.writeHead(404, { 'Content-Type': 'application/json' }).end('{}'); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const b = await browser();
const results = [];
const check = async (expression, label) => { assert.ok(await b.evaluate(expression), label); results.push(label); };
const compare = async () => {
  await b.waitFor('!!document.querySelector(".home-map-vessel")');
  await b.evaluate("[...document.querySelectorAll('[aria-label=메뉴] button')].find(el => el.textContent.includes('후보 비교·확정')).click()");
  await b.waitFor('!!document.querySelector(".cmp-risk-row")');
};
const open = async index => {
  await b.evaluate(`document.querySelectorAll('.cmp-risk-more')[${index}].click()`);
  await b.waitFor('!!document.querySelector(".cmp-risk-dialog")');
};
const close = async () => {
  await b.evaluate("document.querySelector('.cmp-risk-dialog .bp6-dialog-close-button').click()");
  await b.waitFor('!document.querySelector(".cmp-risk-dialog")');
};
try {
  await b.viewport(1440, 1000);
  await b.send('Network.enable');
  await b.send('Network.setBlockedURLs', { urls: ['https://tile.openstreetmap.org/*'] });
  await b.navigate(origin + '/?theme=light');
  await b.waitFor('!!document.querySelector("#login-id")');
  await b.input('#login-id', 'synthetic-scheduler');
  await b.input('#login-pw', 'synthetic-only');
  await b.evaluate('document.querySelector("form").requestSubmit()');
  await compare();
  await b.waitFor('document.querySelectorAll(".cmp-risk-summary").length === 3');
  await check("JSON.stringify([...document.querySelectorAll('.cmp-risk-more')].map(el => el.textContent)) === JSON.stringify(['전체 17건 자세히 보기','전체 20건 자세히 보기','전체 17건 자세히 보기'])", 'A/B/C total labels');
  await check("document.querySelectorAll('.cmp-risk-summary')[0].textContent.includes('2.9시간') && document.querySelectorAll('.cmp-risk-summary')[1].textContent.includes('4.32시간') && document.querySelectorAll('.cmp-risk-summary')[2].textContent.includes('1.17시간')", 'Candidate-specific facts');
  await check("[...document.querySelectorAll('.cmp-risk-summary [aria-live]')].every(el => [...el.querySelectorAll('strong')].some(strong => /시간/.test(strong.textContent)) && el.childNodes.length > el.querySelectorAll('strong').length)", 'Key times are bold while explanatory text stays normal');
  await check("!document.querySelector('.cmp-risk-summary').textContent.includes('RATE_BASIS') && !document.querySelector('.cmp-risk-summary').textContent.includes('하역 속도 근거')", 'Rate-basis note stays hidden (team decision, server ADR 0046)');
  await b.screenshot(join(output, 'comparison.png'));
  for (const [index, total] of [17, 20, 17].entries()) {
    await open(index);
    await check(`document.querySelectorAll('.cmp-rd-list li').length === ${total}`, `Candidate ${'ABC'[index]} opens every risk`);
    await close();
  }
  await open(1);
  await check("document.querySelector('[data-tour=order] .panel-title').textContent.includes('후보 A')", 'Opening B details preserves candidate A selection');
  await b.click('낮음 15', "document.querySelector('.cmp-rd-tabs')");
  await check("document.querySelectorAll('.cmp-rd-list li').length === 15", 'Low severity filter');
  await close();
  await open(1);
  await check("document.querySelectorAll('.cmp-rd-list li').length === 20", 'Reopening resets filter to all');
  await b.evaluate("document.querySelector('.cmp-rd-list li').click()");
  await b.waitFor("document.querySelector('.rc-head')?.textContent.includes('후보 B')");
  await check("document.querySelector('[data-tour=order] .panel-title').textContent.includes('후보 B') && !!document.querySelector('.pg-bar.focus')", 'Detail selection opens candidate B Gantt and risk context');
  await b.waitFor("document.querySelector('.cmp-report').textContent.includes('합성 검증: 작업 지연 여유를 고려합니다.')");
  await check("[...document.querySelectorAll('.cmp-report tbody tr')].some(row => row.querySelector('th')?.textContent === 'AI 의견' && row.textContent.includes('합성 검증: 도착 일정이 안정적일 때') && row.textContent.includes('합성 검증: 재고 여유를 우선할 때'))", 'Latest main AI opinion row and per-candidate content remain intact');
  await check("!!document.querySelector('.screen-actions button[title*=새로]')", 'Latest main fresh recalculation action remains available');
  await b.evaluate("document.querySelector('button[aria-label=\"계산 대기열 0건\"]').click()");
  await b.waitFor("document.body.textContent.includes('대기 중인 계산이 없습니다')");
  await check("document.body.textContent.includes('대기 중인 계산이 없습니다')", 'Latest main run queue opens normally');
  await b.evaluate("document.querySelector('button[aria-label=\"계산 대기열 0건\"]').click()");
  await b.evaluate("document.querySelectorAll('button[title=\"체선 발생 선박 보기\"]')[1].click()");
  await b.waitFor("document.querySelector('.bp6-dialog')?.textContent.includes('후보 B 체선 발생 선박')");
  await check("document.querySelector('.bp6-dialog').textContent.includes('후보 B 체선 발생 선박')", 'Latest main demurrage dialog opens the selected candidate');
  await b.evaluate("document.querySelector('.bp6-dialog-close-button').click()");
  await b.waitFor('!document.querySelector(".bp6-dialog")');
  await b.click('확정하기');
  await b.waitFor('!!document.querySelector(".risk-decision")');
  await check("document.querySelectorAll('.cmp-check').length === 5 && !!document.querySelector('.bp6-dialog .risk-decision')", 'Latest main confirmation dialog keeps the full checklist');
  await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await b.waitFor('!document.querySelector(".risk-decision")');
  for (const state of ['low', 'empty', 'error', 'pending']) {
    mode = state;
    await b.reload(); await compare();
    if (state === 'low' || state === 'empty') {
      await b.waitFor('document.querySelectorAll(".cmp-risk-summary").length === 3');
      await open(0);
      await check(`document.querySelectorAll('.cmp-rd-list li').length === ${state === 'low' ? 2 : 0}`, `${state} state keeps full detail access`);
      await close();
    } else {
      await check("!document.querySelector('.cmp-risk-summary')", `${state} state never shows old summary`);
      if (state === 'error') await check("document.querySelector('.cmp-risk-row').textContent.includes('리스크 계산 실패')", 'Existing error stays visible');
    }
  }
  mode = 'normal'; await b.reload(); await compare();
  await b.viewport(1180, 900);
  await b.waitFor('document.querySelectorAll(".cmp-risk-summary").length === 3');
  await check("[...document.querySelectorAll('.cmp-risk-summary')].every(el => el.scrollWidth <= el.clientWidth + 1)", 'Summaries fit narrower candidate cells');
  await b.screenshot(join(output, 'comparison-1180.png'));
  assert.deepEqual(b.errors.filter(e => typeof e === 'string'), []);
  const setupWrites = new Set(['POST /auth/login', 'PUT /plan-inputs/current']);
  assert.ok(requests.every(r => r.method === 'GET' || setupWrites.has(`${r.method} ${r.path}`)),
    JSON.stringify(requests.filter(r => r.method !== 'GET')));
  const report = { synthetic: true, backendContacted: false, results, runtimeErrors: [], requests };
  await writeFile(join(output, 'results.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: results.length, output, synthetic: true }));
} catch (error) {
  await b.screenshot(join(output, 'failure.png'));
  console.error(await b.evaluate('document.body.innerText'));
  throw error;
} finally {
  await b.close(); server.closeAllConnections(); await new Promise(done => server.close(done));
}
