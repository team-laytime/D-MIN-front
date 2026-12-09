import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSummaryTemplate, readServerSummaries, compactSourceSummary } from '../../utils/riskSummaryPreview.js';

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

test('데이터 기반 대체 요약도 300자를 넘지 않고 임의로 문장을 자르지 않는다', () => {
  const args = context();
  const text = compactSourceSummary(args.risks.A.data, () => '긴선박명'.repeat(100));
  assert.ok(Array.from(text).length <= 300);
  assert.ok(text.endsWith('합니다.'));
  assert.doesNotMatch(text, /\.\.\.|…/);
});

test('실제 선박명을 채운 뒤 조사를 맞추고 소유격·서술어는 그대로 둔다', () => {
  assert.equal(fillSummaryTemplate('{{entity:vessel-0}}는 지연에 취약합니다. {{entity:vessel-0}}의 재고입니다.', { 'entity:vessel-0': '비공개 선박' }),
    '비공개 선박은 지연에 취약합니다. 비공개 선박의 재고입니다.');
  assert.equal(fillSummaryTemplate('{{entity:vessel-0}}은 지연에 취약합니다.', { 'entity:vessel-0': '바다' }), '바다는 지연에 취약합니다.');
  assert.equal(fillSummaryTemplate('{{entity:vessel-9}} 확인', { 'entity:vessel-0': '바다' }), null);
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
