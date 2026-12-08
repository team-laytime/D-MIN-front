import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeRisks } from '../../utils/riskSummary.js';

const names = { a: '검증선 A', b: '검증선 B', c: '검증선 C' };
const name = id => names[id] ?? id;
const risk = (kind, severity, extra = {}) => ({ kind, severity, vessel_ids: ['a'], ...extra });

test('전체 목록에서 높음 지연을 먼저 설명하고 중간·낮음 반복 항목을 묶는다', () => {
  const data = { risks: [
    ...Array.from({ length: 13 }, () => risk('WEATHER', 'LOW', { evidence: { margin_ms: 2 } })),
    risk('WORK_GAP', 'MEDIUM', { berth: '3' }),
    risk('WORK_GAP', 'MEDIUM', { berth: '8' }),
    risk('LAYTIME', 'MEDIUM', { vessel_ids: ['c'], evidence: { slack_h: 4.13 } }),
    risk('DELAY', 'HIGH', { vessel_ids: ['a', 'b'], evidence: { condition: 'FIX', amount: 2.9, late_h: 12 } }),
  ], notes: ['하역 속도 근거는 미평가'] };
  const original = structuredClone(data);
  const summary = summarizeRisks(data, name);
  assert.equal(summary.total, 17);
  assert.deepEqual(summary.counts, { HIGH: 1, MEDIUM: 3, LOW: 13 });
  assert.ok(summary.text.startsWith('지연 시나리오에서는 검증선 A'));
  assert.match(summary.text, /검증선 B의 고정 접안이 2\.9시간 밀릴 수/);
  assert.match(summary.text, /3·8부두의 연속 접안 2건/);
  assert.match(summary.text, /검증선 C의 체선 여유 1건/);
  assert.match(summary.text, /낮음 등급은 기상 13건/);
  assert.deepEqual(summary.notes, data.notes);
  assert.deepEqual(data, original);
});

test('체선 요약은 원본 여유를 사용하며 시간당 비용을 확정 비용으로 바꾸지 않는다', () => {
  const summary = summarizeRisks({ risks: [risk('LAYTIME', 'HIGH', {
    evidence: { slack_h: 1.17 }, cost_per_hour: { amount: 945.83 },
  })] }, name);
  assert.match(summary.text, /검증선 A의 체선까지 남은 여유는 1\.17시간/);
  assert.doesNotMatch(summary.text, /945|발생했습니다|안전/);
});

test('기상 기준 근접과 초과를 구분하고 임의의 지연 수치를 만들지 않는다', () => {
  const text = value => summarizeRisks({ risks: [risk('WEATHER', 'HIGH', { evidence: { margin_ms: value } })] }, name).text;
  assert.match(text(2), /기준까지 2m\/s의 여유/);
  assert.doesNotMatch(text(2), /넘습니다|중단됐/);
  assert.match(text(-1), /기준을 1m\/s 넘습니다/);
  const missing = summarizeRisks({ risks: [risk('DELAY', 'HIGH', { evidence: { condition: 'FIX' } })] }, name).text;
  assert.doesNotMatch(missing, /undefined|NaN|시간/);
  assert.match(missing, /지연 시나리오/);
});

test('높음 항목이 많아도 나머지 높음 등급과 전체 개수를 빠뜨리지 않는다', () => {
  const summary = summarizeRisks({ risks: [
    risk('LAYTIME', 'HIGH', { evidence: { slack_h: 1 } }),
    risk('TANK', 'HIGH', { tank: '검증 탱크' }),
    risk('DELAY', 'HIGH'),
    risk('BERTH_FIT', 'HIGH'),
  ] }, name);
  assert.equal(summary.counts.HIGH, 4);
  assert.equal(summary.total, 4);
  assert.match(summary.text, /추가 높음 등급/);
  assert.match(summary.text, /부두 한도 1건/);
});

test('낮음만 있거나 빈 목록이어도 평가 범위와 개수를 유지한다', () => {
  const low = summarizeRisks({ risks: [risk('RATE_BASIS', 'LOW')], notes: ['평가 범위 제한'] }, name);
  assert.match(low.text, /높음·중간 등급으로 분류된 리스크는 없습니다/);
  assert.match(low.text, /낮음 등급은 하역 속도 근거 1건/);
  assert.equal(low.total, 1);
  const empty = summarizeRisks({ risks: [], notes: ['하역 속도 근거는 미평가'] }, name);
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.notes, ['하역 속도 근거는 미평가']);
  // 팀 합의로 보지 않는 하역 속도 근거 리스크의 미평가 안내는 보이지 않는다(서버 ADR 0046)
  assert.deepEqual(summarizeRisks({ risks: [], notes: ['전처리 응답(rates)이 없어 RATE_BASIS를 보지 않았습니다', '예보가 없어 WEATHER를 보지 않았습니다'] }).notes,
    ['예보가 없어 WEATHER를 보지 않았습니다']);
  const unknown = summarizeRisks({ risks: [risk('NEW_KIND', 'NEW_LEVEL')] }, name);
  assert.match(unknown.text, /등급을 확인할 추가 리스크 1건/);
});

test('후보나 재계산 결과가 바뀌면 이전 요약을 재사용하지 않는다', () => {
  const a = summarizeRisks({ risks: [risk('LAYTIME', 'HIGH', { evidence: { slack_h: 1.17 } })] }, name);
  const b = summarizeRisks({ risks: [risk('LAYTIME', 'HIGH', { vessel_ids: ['b'], evidence: { slack_h: 3.5 } })] }, name);
  assert.match(a.text, /검증선 A.*1\.17시간/);
  assert.match(b.text, /검증선 B.*3\.5시간/);
  assert.doesNotMatch(b.text, /검증선 A|1\.17/);
});
