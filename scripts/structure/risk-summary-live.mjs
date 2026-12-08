// Explicit local-only check. Calls the real model through the preview service; API usage occurs.
// Existing local scheduler credentials stay in memory and are never logged or written here.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { browser } from '../design-qa/browser.mjs';
const root = resolve(import.meta.dirname, '../../..');
const out = resolve(process.argv[2] ?? join(root, 'output/risk-summary-live'));
const credentials = JSON.parse(await readFile(join(root, 'D-MIN-infra/local/data/feb-2025/results/.scheduler-credentials.json'), 'utf8'));
await mkdir(out, { recursive: true });
const b = await browser({ freezeTime: false });
const checks = [];
const check = async (expression, message) => { assert.ok(await b.evaluate(expression), message); checks.push(message); };
const wait = async expression => {
  for (let i = 0; i < 65; i++) { if (await b.evaluate(expression)) return; await new Promise(done => setTimeout(done, 1000)); }
  throw Error('Timed out waiting for local AI summary');
};
try {
  await b.viewport(1440, 1100);
  await b.navigate('http://localhost:5175/');
  await b.waitFor('!!document.querySelector("#login-id")');
  await b.input('#login-id', credentials.loginId);
  await b.input('#login-pw', credentials.password);
  await b.evaluate('document.querySelector("form").requestSubmit()');
  await wait('!!document.querySelector(".scen-trigger")');
  const openCheckDate = async () => {
    await b.click('현재 시각 바꾸기');
    await b.input('input[aria-label="기준 날짜"]', '2025-02-24');
    await b.input('.scen-pop select', '06:00');
    await b.click('열기', "document.querySelector('.scen-pop')");
    await wait("document.querySelector('.scen-trigger')?.textContent.replaceAll('-', '/').includes('2025/02/24 06:00')");
  };
  await openCheckDate();
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/local-risk-summaries*', requestStage: 'Request' }] });
  const pausedSummary = b.once('Fetch.requestPaused');
  await b.evaluate("[...document.querySelectorAll('[aria-label=메뉴] button')].find(e => e.textContent.includes('후보 비교·확정')).click()");
  const paused = await pausedSummary;
  await wait("document.querySelectorAll('.cmp-risk-summary[aria-busy=true]').length === 3 && document.querySelectorAll('.cmp-risk-more').length === 3");
  await check("[...document.querySelectorAll('.cmp-risk-summary[aria-busy=true]')].every(e => e.querySelector('[role=status]')?.textContent === '진행 중') && !document.querySelector('.cmp-risk-summary [aria-live]') && !document.querySelector('.cmp-risk-heading')", 'Each candidate cell shows 진행 중 instead of temporary summary text');
  await b.screenshot(join(out, 'summary-loading.png'));
  await b.evaluate("document.querySelectorAll('.cmp-risk-more')[0].click()");
  await b.waitFor('!!document.querySelector(".cmp-risk-dialog")');
  await check("document.querySelectorAll('.cmp-rd-list li').length === 25", 'Full risk details stay available while the AI request is pending');
  await b.evaluate("document.querySelector('.cmp-risk-dialog .bp6-dialog-close-button').click()");
  await b.waitFor('!document.querySelector(".cmp-risk-dialog")');
  await b.send('Fetch.continueRequest', { requestId: paused.requestId });
  await b.send('Fetch.disable');
  await wait("document.querySelectorAll('.cmp-risk-summary[data-summary-source=AI]').length === 3 && !document.querySelector('.cmp-risk-summary[aria-busy=true]')");
  await check("document.querySelectorAll('.cmp-risk-row > th').length === 1 && document.querySelector('.cmp-risk-row > th').textContent === 'AI 리스크 요약' && [...document.querySelectorAll('.cmp-risk-heading')].every(e => /^\\[[^\\[\\]]+\\]$/.test(e.textContent) && !e.textContent.includes('AI 리스크 요약'))", 'One row label and bracketed candidate-specific headings replace repeated AI headers');
  const summaries = await b.evaluate("[...document.querySelectorAll('.cmp-risk-summary')].map(e => e.innerText)");
  await check("[...document.querySelectorAll('.cmp-risk-summary [aria-live]')].every(e => Array.from(e.textContent).length <= 300)", 'Every final displayed summary stays within 300 characters including spaces');
  await check("[...document.querySelectorAll('.cmp-risk-summary [aria-live]')].every(e => e.querySelectorAll('strong').length > 0 && [...e.querySelectorAll('strong')].every(part => part.textContent.length < e.textContent.length))", 'Key names and metrics remain bold after integrating latest main');
  await check("[...document.querySelectorAll('.cmp-risk-summary [aria-live]')].every(e => !/높음|중간|낮음|기상는|기상가|기상를/.test(e.textContent))", 'Summaries avoid grade listings and known malformed particles');
  await check("document.querySelectorAll('.cmp-risk-more')[0].textContent.includes('25건') && document.querySelectorAll('.cmp-risk-more')[1].textContent.includes('18건') && document.querySelectorAll('.cmp-risk-more')[2].textContent.includes('19건')", 'Existing engine totals stay 25/18/19');
  await check("[...document.querySelectorAll('.cmp-risk-summary')].every(e => !e.textContent.includes('{{') && !e.textContent.includes('저장된 요약'))", 'Resolved vessel names; no stored-summary label');
  await b.screenshot(join(out, 'actual-local-summary.png'));
  await b.evaluate("document.querySelectorAll('.cmp-risk-more')[0].click()");
  await b.waitFor('!!document.querySelector(".cmp-risk-dialog")');
  await check("document.querySelectorAll('.cmp-rd-list li').length === 25", 'Candidate A full details keep all 25 engine risks');
  await b.click('낮음 4', "document.querySelector('.cmp-rd-tabs')");
  await check("document.querySelectorAll('.cmp-rd-list li').length === 4", 'Severity filter stays functional');
  await b.evaluate("document.querySelector('.cmp-risk-dialog .bp6-dialog-close-button').click()");
  await b.waitFor('!document.querySelector(".cmp-risk-dialog")');
  await b.evaluate("document.querySelectorAll('.cmp-risk-more')[1].click()");
  await b.waitFor('!!document.querySelector(".cmp-risk-dialog")');
  await check("document.querySelectorAll('.cmp-rd-list li').length === 18", 'Candidate B opens all 18 risks and resets filter');
  await b.evaluate("document.querySelector('.cmp-rd-list li').click()");
  await b.waitFor("document.querySelector('.rc-head')?.textContent.includes('후보 B')");
  await check("document.querySelector('[data-tour=order] .panel-title').textContent.includes('후보 B')", 'Risk detail still opens matching candidate Gantt');
  await b.evaluate("[...document.querySelectorAll('[aria-label=메뉴] button')].find(e => e.textContent.trim() === '운영 현황').click()");
  await wait('!document.querySelector(".cmp-risk-row")');
  // 다른 메뉴에 갔다 와도 같은 실행이면 화면 메모리의 요약을 쓴다(모델을 다시 부르지 않음)
  const callsBefore = (await (await fetch('http://127.0.0.1:8004/health')).json()).model_calls;
  await b.evaluate("[...document.querySelectorAll('[aria-label=메뉴] button')].find(e => e.textContent.includes('후보 비교·확정')).click()");
  await wait("document.querySelectorAll('.cmp-risk-summary[data-summary-source=AI]').length === 3");
  await new Promise(done => setTimeout(done, 2000));
  assert.equal((await (await fetch('http://127.0.0.1:8004/health')).json()).model_calls, callsBefore, 'Revisiting reuses the in-memory summaries');
  checks.push('Revisiting the comparison reuses in-memory summaries without another model call');
  // 새로고침하면 메모리가 비어 다시 부른다: 그 요청을 실패시켜 데이터 기반 요약으로 남는지 본다
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/local-risk-summaries*', requestStage: 'Request' }] });
  const pausedFailure = b.once('Fetch.requestPaused');
  await b.navigate('http://localhost:5175/');
  await wait('!!document.querySelector(".scen-trigger")');
  await openCheckDate();
  await b.evaluate("[...document.querySelectorAll('[aria-label=메뉴] button')].find(e => e.textContent.includes('후보 비교·확정')).click()");
  const failedRequest = await pausedFailure;
  await wait('!!document.querySelector(".cmp-risk-summary[aria-busy=true]")');
  await b.send('Fetch.failRequest', { requestId: failedRequest.requestId, errorReason: 'Failed' });
  await b.send('Fetch.disable');
  await wait("!document.querySelector('.cmp-risk-summary[aria-busy=true]') && [...document.querySelectorAll('.cmp-risk-summary')].every(e => e.textContent.includes('AI 요약을 불러오지 못해'))");
  await check("document.querySelectorAll('.cmp-risk-summary[data-summary-source=RULE]').length === 3 && [...document.querySelectorAll('.cmp-risk-heading')].every(e => e.textContent === '[데이터 기반 요약]') && document.querySelectorAll('.cmp-risk-more').length === 3", 'Failed AI requests show clearly labelled data summaries and keep details available');
  await b.screenshot(join(out, 'summary-unavailable.png'));
  const runtimeErrors = b.errors.filter(error => typeof error === 'string');
  assert.deepEqual(runtimeErrors, []);
  const health = await (await fetch('http://127.0.0.1:8004/health')).json();
  assert.equal(health.reuse_enabled, false);
  await writeFile(join(out, 'live-screen-verification.json'), JSON.stringify({
    actual_model_called: true, existing_local_engine_data: true, server_code_changed: false,
    reuse_enabled: false, checks, summaries, runtimeErrors, model: health.model,
  }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, reuse_enabled: false, output: out }));
} catch (error) {
  await b.screenshot(join(out, 'live-screen-failure.png'));
  console.error(await b.evaluate("[...document.querySelectorAll('.cmp-risk-summary')].map(e => e.innerText)"));
  throw error;
} finally { await b.close(); }
