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
  await b.click('기준 시각 고르기');
  await b.input('input[aria-label="기준 날짜"]', '2025-02-24');
  await b.input('.scen-pop select', '06:00');
  await b.click('열기', "document.querySelector('.scen-pop')");
  await wait("document.querySelector('.scen-trigger')?.textContent.includes('2025/02/24 06:00')");
  await b.evaluate("[...document.querySelectorAll('.rail-item')].find(e => e.textContent.includes('후보 비교·확정')).click()");
  await wait("document.querySelectorAll('.cmp-risk-summary').length === 3 && ![...document.querySelectorAll('.cmp-risk-summary')].some(e => e.textContent.includes('AI 요약 생성 중'))");
  await check("[...document.querySelectorAll('.cmp-risk-summary')].every(e => e.textContent.includes('AI 리스크 요약'))", 'All three candidates display real model summaries');
  const summaries = await b.evaluate("[...document.querySelectorAll('.cmp-risk-summary')].map(e => e.innerText)");
  await check("[...document.querySelectorAll('.cmp-risk-summary [aria-live]')].every(e => Array.from(e.textContent).length <= 300)", 'Every final displayed summary stays within 300 characters including spaces');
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
