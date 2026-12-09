// 청구 검토 「AI 브리핑」 글자: 상태 한 줄 · 조사 대상 이름 · 조사 못 한 까닭 · 출처 안내
import test from 'node:test'
import assert from 'node:assert/strict'
import { briefIssueGroups, briefIssueName, briefingLine, briefingPollMax, briefingWaiting, investigationNote, sourceNote, targetKind } from '../../utils/briefing.js'

test('READY가 아니면 상태 · 까닭을 한 줄로, READY면 null', () => {
  assert.equal(briefingLine({ status: 'READY', reason: null }), null)
  assert.equal(briefingLine({ status: 'PENDING', reason: null }), 'AI 브리핑을 만드는 중입니다')
  assert.equal(briefingLine({ status: 'SKIPPED', reason: 'REAL_BLOCKED' }), '실데이터라 AI 브리핑을 만들지 않았습니다')
  assert.equal(briefingLine({ status: 'SKIPPED', reason: 'AGENT_DISABLED' }), 'AI 브리핑이 꺼져 있습니다')
  assert.equal(briefingLine({ status: 'SKIPPED', reason: 'BRIEFING_DISABLED' }), 'AI 브리핑이 꺼져 있습니다')
  assert.equal(briefingLine({ status: 'SKIPPED', reason: 'NO_RUN' }), '계산 결과가 없어 브리핑을 만들지 못했습니다')
  assert.equal(briefingLine({ status: 'FAILED', reason: 'AGENT_TIMEOUT' }), 'AI 답이 늦어 브리핑을 만들지 못했습니다')
  assert.equal(briefingLine({ status: 'FAILED', reason: 'AGENT_UNAVAILABLE' }), 'AI에 연결하지 못해 브리핑을 만들지 못했습니다')
  assert.equal(briefingLine({ status: 'FAILED', reason: 'INVALID_ANSWER' }), 'AI 답을 쓸 수 없어 브리핑을 만들지 못했습니다')
  assert.equal(briefingLine({ status: 'FAILED', reason: null }), 'AI 브리핑을 만들지 못했습니다')
})

test('조사 대상 kind → 쉬운 이름, 모르는 UNEXPLAINED_*는 「설명 안 된 차이」', () => {
  assert.equal(targetKind('weather'), '기상 대기')
  assert.equal(targetKind('berth_wait'), '선석 대기')
  assert.equal(targetKind('UNEXPLAINED_END'), '설명 안 된 끝 시각 차이')
  assert.equal(targetKind('UNEXPLAINED_LINE'), '설명 안 된 청구 줄')
  assert.equal(targetKind('UNEXPLAINED_RATE'), '설명 안 된 차이')
  assert.equal(targetKind('tide'), 'tide')
})

test('조사 못 한 까닭 · 출처 안내', () => {
  assert.match(investigationNote('PORT_DATA_MISSING'), /항만 자료/)
  assert.equal(investigationNote('WRAPPER_UNAVAILABLE'), '차이 원인 조사 기능에 연결하지 못했습니다')
  assert.equal(investigationNote(null), null)
  assert.equal(investigationNote(null, []), '항만 자료로 확인할 구간(기상 · 야간 · 선석 대기 · 설명 안 된 차이)이 없어 조사하지 않았습니다')
  assert.equal(investigationNote(null, [{ id: 't1' }]), null)
  assert.match(investigationNote('PORT_DATA_MISSING', []), /항만 자료\(선석/)
  assert.match(sourceNote('AGENT'), /^AI 초안입니다/)
  assert.equal(sourceNote('RULE'), 'AI 문장 없이 계산 결과만 보여 줍니다.')
  assert.equal(sourceNote(null), null)
})

test('브리핑을 기다리는 중: 쓰는 중이거나, C/P는 붙었는데 아직 브리핑이 없을 때', () => {
  const linked = { pairing: { deal_id: 7 } }
  assert.equal(briefingWaiting({ ...linked, briefing: { status: 'PENDING' } }), true)
  assert.equal(briefingWaiting({ ...linked, briefing: null }), true)
  assert.equal(briefingWaiting({ ...linked, briefing: { status: 'READY' } }), false)
  assert.equal(briefingWaiting({ pairing: { deal_id: null }, briefing: null }), false)
  assert.equal(briefingWaiting({ pairing: null, briefing: null }), false)
  assert.equal(briefingWaiting({ ...linked, archived: true, briefing: null }), false)
  assert.equal(briefingWaiting(null), false)
})

test('다시 읽는 횟수(3초마다): 쓰는 중은 서버 제한보다 길게 4분, 시작 전은 30초까지만', () => {
  const linked = { pairing: { deal_id: 7 } }
  assert.equal(briefingPollMax({ ...linked, briefing: { status: 'PENDING' } }), 80)
  assert.equal(briefingPollMax({ ...linked, briefing: null }), 10)
  assert.equal(briefingPollMax({ ...linked, briefing: { status: 'READY' } }), 0)
})

test('브리핑 쟁점: 주장 중(대조 오류)과 감액 후보(협상 구간)를 나누고, 이름은 종류의 짧은 이름', () => {
  const issues = [
    { id: 'i1', source: 'finding', kind: 'AFTER_HOSE_OFF', title: '호스 분리 후 시간' },
    { id: 'n1', source: 'nego', kind: 'SHIFTING', start: '2026-03-07T06:50:00+09:00', title: '7조 정박지→선석 이동 — 체선료 중이라 셈(…) 미국 판례(Texaco v Sun Oil)는 …' },
    { id: 'n2', source: 'nego', title: '7조 정박지→선석 이동 — 체선료 중이라 셈' },
  ]
  const { claimed, candidates } = briefIssueGroups(issues)
  assert.deepEqual(claimed.map(k => k.id), ['i1'])
  assert.deepEqual(candidates.map(k => k.id), ['n1', 'n2'])
  assert.equal(briefIssueName(issues[0]), '호스 분리 뒤 산입')
  assert.equal(briefIssueName(issues[1]), '이동')
  assert.equal(briefIssueName(issues[2]), '7조 정박지→선석 이동')
})
