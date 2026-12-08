import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareRiskSummary, readPreviewSummaries, readServerSummaries, riskSummaryFingerprint, compactSourceSummary } from '../../utils/riskSummaryPreview.js';

function context() {
  const candidate = { id: 'A' };
  return { runId: 71, sourceType: 'SYNTHETIC',
    scen: { request: { start: '2025-11-09T09:00:00+09:00' }, vessels: [{ id: 'ship-1', name: '비공개 선박' }] },
    candidates: [candidate], risks: { A: { subject: candidate, state: 'done', data: {
      counts: { HIGH: 1, MEDIUM: 0, LOW: 1 }, notes: ['하역 속도 근거 미평가'], risks: [
        { id: 'raw-risk-1', kind: 'LAYTIME', severity: 'HIGH', vessel_ids: ['ship-1'], evidence: { slack_h: 1.17 } },
        { id: 'raw-risk-2', kind: 'WEATHER', severity: 'LOW', vessel_ids: ['ship-1'], berth: '3', evidence: { margin_ms: 2, max_wind_ms: 12, stop_ms: 14 } },
      ],
    } } } };
}

test('전체 리스크·수치를 전달하고 실제 선박명과 원본 리스크 ID를 익명화한다', () => {
  const prepared = prepareRiskSummary(context());
  const text = JSON.stringify(prepared.request);
  assert.equal(prepared.request.candidates[0].risks.length, 2);
  assert.match(text, /1.17/);
  assert.doesNotMatch(text, /비공개 선박|ship-1|raw-risk/);
  assert.deepEqual(prepared.bindings, { 'entity:vessel-0': '비공개 선박' });
});

test('이전 후보의 리스크와 계산 중인 응답은 요약 입력으로 사용하지 않는다', () => {
  const args = context(); args.risks.A.subject = {};
  assert.equal(prepareRiskSummary(args), null);
  const pending = context(); pending.risks.A.state = 'running';
  assert.equal(prepareRiskSummary(pending), null);
});

test('전체 건수 불일치와 불완전한 지연 조건을 임의로 보완하지 않는다', () => {
  const args = context(); args.risks.A.data.counts.LOW = 3;
  assert.throws(() => prepareRiskSummary(args));
  const delay = context(); Object.assign(delay.risks.A.data.risks[0], { kind: 'DELAY', title: '' });
  assert.throws(() => prepareRiskSummary(delay));
});

test('확인 상태는 입력 해시를 바꾸지 않고 실제 수치 변경은 반영한다', async () => {
  const args = context(); const before = prepareRiskSummary(args);
  args.risks.A.data.risks[0].checked = { by: 'test' };
  assert.equal(prepareRiskSummary(args).source, before.source);
  args.risks.A.data.risks[0].evidence.slack_h = 2.33;
  assert.notEqual(await riskSummaryFingerprint(prepareRiskSummary(args).source), await riskSummaryFingerprint(before.source));
});

test('현재 실행의 검증된 요약만 실제 이름으로 표시하고 모르는 참조를 거부한다', () => {
  const prepared = prepareRiskSummary(context());
  const response = { local_preview: true, run_id: 71, candidates: [{ slot: 'A', status: 'DONE', source: 'AI', total: 2,
    summary_template: '{{entity:vessel-0}}의 체선 여유는 1.17시간입니다.' }] };
  assert.deepEqual(readPreviewSummaries(response, prepared.request, prepared.bindings), { A: { text: '비공개 선박의 체선 여유는 1.17시간입니다.' } });
  assert.deepEqual(readPreviewSummaries({ ...response, run_id: 72 }, prepared.request, prepared.bindings), {});
  response.candidates[0].summary_template = '{{entity:unknown}}';
  assert.deepEqual(readPreviewSummaries(response, prepared.request, prepared.bindings), {});
  response.candidates[0].summary_template = '가'.repeat(301);
  assert.deepEqual(readPreviewSummaries(response, prepared.request, prepared.bindings), {});
  response.candidates[0].summary_template = '가'.repeat(300);
  assert.equal(readPreviewSummaries(response, prepared.request, prepared.bindings).A.text.length, 300);
  response.candidates[0].summary_template = '{{entity:vessel-0}}';
  assert.deepEqual(readPreviewSummaries(response, prepared.request, { 'entity:vessel-0': '가'.repeat(301) }), {});
});

test('소제목은 본문과 분리해 읽고 본문 내용은 유지한다', () => {
  const prepared = prepareRiskSummary(context());
  const response = { local_preview: true, run_id: 71, candidates: [{ slot: 'A', status: 'DONE', source: 'AI', total: 2,
    heading: '추가 지연 시 체선 우려', summary_template: '{{entity:vessel-0}}의 체선 여유는 1.17시간입니다.' }] };
  assert.deepEqual(readPreviewSummaries(response, prepared.request, prepared.bindings).A,
    { heading: '추가 지연 시 체선 우려', text: '비공개 선박의 체선 여유는 1.17시간입니다.' });
  response.candidates[0].heading = '[허용하지 않은 표제]';
  assert.deepEqual(readPreviewSummaries(response, prepared.request, prepared.bindings).A,
    { text: '비공개 선박의 체선 여유는 1.17시간입니다.' });
});

test('데이터 기반 대체 요약도 300자를 넘지 않고 임의로 문장을 자르지 않는다', () => {
  const args = context();
  const text = compactSourceSummary(args.risks.A.data, () => '긴선박명'.repeat(100));
  assert.ok(Array.from(text).length <= 300);
  assert.ok(text.endsWith('합니다.'));
  assert.doesNotMatch(text, /\.\.\.|…/);
});

test('실제 선박명을 채운 뒤 조사를 맞추고 소유격·서술어는 그대로 둔다', () => {
  const prepared = prepareRiskSummary(context());
  const response = { local_preview: true, run_id: 71, candidates: [{ slot: 'A', status: 'DONE', source: 'AI', total: 2,
    summary_template: '{{entity:vessel-0}}는 지연에 취약합니다. {{entity:vessel-0}}의 재고입니다.' }] };
  assert.equal(readPreviewSummaries(response, prepared.request, prepared.bindings).A.text,
    '비공개 선박은 지연에 취약합니다. 비공개 선박의 재고입니다.');
  response.candidates[0].summary_template = '{{entity:vessel-0}}은 지연에 취약합니다.';
  assert.equal(readPreviewSummaries(response, prepared.request, { 'entity:vessel-0': '바다' }).A.text,
    '바다는 지연에 취약합니다.');
});

test('보조 체선 수치는 전체 입력에 남기되 본문 필수 수치로 강제하지 않는다', () => {
  const args = context();
  const risk = { ...args.risks.A.data.risks[0], id: 'context-risk', severity: 'MEDIUM', evidence: { slack_h: 3.43 } };
  args.risks.A.data.risks.push(risk);
  args.risks.A.data.counts.MEDIUM = 1;
  const risks = prepareRiskSummary(args).request.candidates[0].risks;
  assert.ok(risks.find(risk => risk.severity === 'HIGH').facts.find(fact => fact.key === 'slack').required);
  const contextFact = risks.find(risk => risk.severity === 'MEDIUM').facts.find(fact => fact.key === 'slack');
  assert.match(contextFact.value, /3.43/);
  assert.equal(contextFact.required, false);
});

test('서버 위험 요약: 이름을 채우고, 요약 중 · 실패를 후보별로, 꺼 둔 기능은 조용히', () => {
  const nameOf = id => ({ V1: '한유 프론티어', V2: '오션 스타' })[id] ?? id;
  const response = { status: 'PENDING', candidates: [
    { slot: 'A', status: 'READY', source: 'AI', heading: '체선 여유 부족', summaryTemplate: '{{entity:vessel-0}}는 체선까지 여유가 짧습니다.', vesselRefs: { 'entity:vessel-0': 'V1' }, total: 2 },
    { slot: 'B', status: 'READY', source: 'AI', heading: '기상 제약', summaryTemplate: '{{entity:vessel-1}}는 바람에 취약합니다.', vesselRefs: { 'entity:vessel-1': 'V2' }, total: 5 },
    { slot: 'C', status: 'PENDING', vesselRefs: {}, total: null },
  ] };
  const read = readServerSummaries(response, { A: 2, B: 3, C: 4 }, nameOf);
  assert.equal(read.active, true);
  assert.deepEqual(read.summaries, { A: { text: '한유 프론티어는 체선까지 여유가 짧습니다.', heading: '체선 여유 부족' } });
  assert.deepEqual(read.failedSlots, ['B']);
  assert.deepEqual(read.pendingSlots, ['C']);

  // 아직 리스크 평가 전인 후보(totals에 없음)는 건너뛴다
  assert.deepEqual(readServerSummaries(response, { A: 2 }, nameOf).pendingSlots, []);

  const tooLong = { status: 'DONE', candidates: [{ slot: 'A', status: 'READY', source: 'NONE', fallback: 'SUMMARY_TOO_LONG', vesselRefs: {}, total: null }] };
  assert.deepEqual(readServerSummaries(tooLong, { A: 3 }, nameOf).failedSlots, ['A']);

  const disabled = { status: 'DONE', candidates: ['A', 'B'].map(slot => ({ slot, status: 'READY', source: 'NONE', fallback: 'RISK_SUMMARY_DISABLED', vesselRefs: {} })) };
  assert.deepEqual(readServerSummaries(disabled, { A: 2, B: 3 }, nameOf), { active: false, summaries: {}, pendingSlots: [], failedSlots: [] });
  assert.deepEqual(readServerSummaries({ status: 'NONE', candidates: [] }, { A: 1 }, nameOf), { active: false, summaries: {}, pendingSlots: [], failedSlots: [] });

  const rule = { status: 'DONE', candidates: [{ slot: 'A', status: 'READY', source: 'RULE', summaryTemplate: '이번 평가에서 확인된 리스크는 없습니다.', vesselRefs: {}, total: 0 }] };
  assert.deepEqual(readServerSummaries(rule, { A: 0 }, nameOf).summaries, { A: { text: '이번 평가에서 확인된 리스크는 없습니다.' } });
});
