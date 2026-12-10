// 청구 서버 응답(camelCase 봉투 + snake_case 엔진 run) → 화면이 읽는 목업 꼴. 서버와 붙인 흐름은 로컬 통합 환경에서 본다(README 「로컬에서 돌려 보기」).
import test from 'node:test'
import assert from 'node:assert/strict'
import { workflowBody, claimDoc, cpDoc, toClaimRow, toDashboardRow, toKst, toReceipt, toRun } from '../../api/serverClaim.js'
import { reasonText } from '../../utils/demurrage.js'

const envelope = (over = {}) => ({
  claimId: 'CLM-2026-0001', sourceType: 'SYNTHETIC', vessel: 'SYN TEST', owner: 'SYN OWNER', receivedAt: '2026-12-04T03:00:00Z', sofRef: null,
  processing: null, documents: [{ id: 7, kind: 'invoice', name: '청구서.pdf', at: '2026-12-04T03:00:00Z', by: '지불 담당', channel: 'paste' }],
  pairing: { status: 'UNMATCHED' }, cpTerms: { demurrage_rate_per_day: 34000 }, cpTermsStale: true,
  contractLink: { dealId: 3, cpDocIds: ['CD-000001'], state: 'review', reviewLeft: 2 },
  workflow: { stage: 'negotiating', before: null, offerCents: 100, counterCents: null, agreedCents: null, agreedAt: null, paidCents: null, paidAt: null,
    events: [{ seq: 1, action: 'start', at: '2026-12-04T04:00:00Z', by: 'A' }, { seq: 2, action: 'offer', at: '2026-12-04T05:00:00Z', by: 'A', amountCents: 100 },
      { seq: 3, action: 'void', at: '2026-12-04T06:00:00Z', by: 'A', note: '잘못 넣음', ref: 2 }] },
  finished: { at: '2026-12-04T07:00:00Z', by: 'A', formId: 'F0002', edits: 3, stale: false }, formDocs: { F0002: 4 },
  run: { claim_id: 'CLM-2026-0001', extract: { claim_lines: [] }, reconcile: { status: 'OK' }, pipeline: { blockers: [] }, edits_log: [{ op: 'confirm' }] },
  ...over,
})

test('서버 시각은 목업처럼 한국 시각 +09:00 글자로', () => {
  assert.equal(toKst('2026-12-04T15:30:00Z'), '2026-12-05T00:30:00+09:00')
  assert.equal(toKst('2026-12-05T00:30:00.123+09:00'), '2026-12-05T00:30:00+09:00')
  assert.equal(toKst(null), null)
})

test('검토 봉투 → 엔진 run에 봉투 칸을 snake_case로 얹는다', () => {
  const run = toRun(envelope())
  assert.equal(run.claim_id, 'CLM-2026-0001')
  assert.deepEqual(run.reconcile, { status: 'OK' })
  assert.equal(run.synthetic, true)
  assert.equal(run.received_at, '2026-12-04T12:00:00+09:00')
  assert.deepEqual(run.documents, [{ kind: 'invoice', name: '청구서.pdf', at: '2026-12-04T12:00:00+09:00', by: '지불 담당' }])
  assert.deepEqual(run.finished, { at: '2026-12-04T16:00:00+09:00', by: 'A', form_id: 'F0002', edits: 3, stale: false })
  assert.equal(run.workflow.stage, 'negotiating')
  assert.equal(run.workflow.offer_cents, 100)
  assert.deepEqual(run.form_docs, { F0002: 4 })
  assert.deepEqual(run.edits_log, [{ op: 'confirm' }])
  assert.deepEqual(run.cp_terms, { demurrage_rate_per_day: 34000 })
  assert.equal(run.cp_terms_stale, true)
  assert.deepEqual(run.contract_link, { cps: ['CD-000001'], left: 2, state: 'review' })
})

test('계약 값이 바뀌어 서버가 다시 계산한 청구: 바꾼 시각 · 바뀐 칸(전 → 지금) · 전 재계산액', () => {
  const run = toRun(envelope({
    cpTerms: { demurrage_rate_per_day: 35000, laytime_load_h: 40, bad_weather_half: true },
    cpTermsChange: { at: '2026-12-04T08:00:00Z', previousCpTerms: { demurrage_rate_per_day: 34000, laytime_load_h: 40, nor_notice_h: 6 }, previousRecalculatedCents: 4000000 },
  }))
  assert.deepEqual(run.cp_terms_change, {
    at: '2026-12-04T17:00:00+09:00',
    previous_recalculated_cents: 4000000,
    changed: [
      { key: 'demurrage_rate_per_day', before: 34000, after: 35000 },
      { key: 'nor_notice_h', before: 6, after: null },
      { key: 'bad_weather_half', before: null, after: true },
    ],
  })
  assert.equal(toRun(envelope()).cp_terms_change, null)
  assert.deepEqual(toRun(envelope({ cpTermsChange: { at: '2026-12-04T08:00:00Z', previousCpTerms: null, previousRecalculatedCents: null } })).cp_terms_change.changed,
    [{ key: 'demurrage_rate_per_day', before: null, after: 34000 }])
})

test('AI 브리핑은 서버 칸 그대로 넘기고, 없으면 null', () => {
  const briefing = { status: 'READY', source: 'RULE', mailSummary: [], keyIssues: [{ id: 'i1', title: 'NOR', strength: '강', hours: 6, amountCents: 750000 }], investigation: null }
  assert.deepEqual(toRun(envelope({ briefing })).briefing, briefing)
  assert.equal(toRun(envelope()).briefing, null)
})

test('처리 기록의 취소 ref는 서버 seq → 화면 배열 순번', () => {
  const { events } = toRun(envelope()).workflow
  assert.deepEqual(events.map((e) => e.action), ['start', 'offer', 'void'])
  assert.equal(events[1].amount_cents, 100)
  assert.equal(events[2].ref, 1)
  assert.equal(events[2].note, '잘못 넣음')
})

test('run이 없으면(추출 전 · 지난 청구) 읽기 전용 요약', () => {
  const run = toRun(envelope({ run: null, processing: 'EXTRACTING' }))
  assert.equal(run.archived, true)
  assert.equal(run.processing, 'EXTRACTING')
  assert.equal(run.stage, 'negotiating')
  assert.equal(run.events.length, 3)
})

test('목록 · 현황 · 접수 줄', () => {
  const row = toClaimRow({ claimId: 'C1', sourceType: 'REAL', vessel: 'V', owner: 'O', port: 'KRUSN', portTz: 'Asia/Seoul', receivedAt: '2026-12-04T03:00:00Z',
    sofRef: 'S1', stage: 'reviewing', status: 'DIFF', claimedCents: 10, recalculatedCents: 8, diffCents: 2, items: 3, docsMissing: ['sof'], processing: null, archived: false })
  assert.deepEqual([row.claim_id, row.synthetic, row.port_tz, row.diff_cents, row.docs_missing[0], row.received_at],
    ['C1', false, 'Asia/Seoul', 2, 'sof', '2026-12-04T12:00:00+09:00'])
  const dash = toDashboardRow({ claimId: 'C1', sourceType: 'SYNTHETIC', agreedCents: 5, agreedAt: '2026-12-04T03:00:00Z', issues: null })
  assert.deepEqual([dash.agreed_cents, dash.agreed_at, dash.issues], [5, '2026-12-04T12:00:00+09:00', []])
  assert.equal(toReceipt({ no: 1, claimId: 'C1', at: '2026-12-04T03:00:00Z' }).at, '2026-12-04T12:00:00+09:00')
})

test('계약 검토가 남은 거래와 짝지은 청구는 「CP not found」 대신 계약 검토 중으로 보인다', () => {
  const blocked = (state) => toRun(envelope({
    cpTerms: null, contractLink: { dealId: 3, cpDocIds: ['CD-000001'], state, reviewLeft: 2 },
    run: { claim_id: 'CLM-2026-0001', extract: null, reconcile: null, pipeline: { blockers: ['CP not found'] }, edits_log: [] },
  })).pipeline.blockers
  assert.deepEqual(blocked('review'), ['CP under review'])
  assert.deepEqual(blocked('missing'), ['CP not found'])
  assert.equal(reasonText('CP under review'), '계약 검토가 끝나지 않아 대조할 수 없음')
})

test('지금 짝(CLAIM-19)을 run.pairing으로, 바꾸기 요청은 바뀐 칸만', async () => {
  const run = toRun(envelope({ pairing: { status: 'MANUAL', sofDocumentId: 7, contractDealId: 3, decidedBy: '지불 담당', at: '2026-12-04T03:00:00Z' } }))
  assert.deepEqual(run.pairing, { status: 'MANUAL', sof_id: 7, deal_id: 3, by: '지불 담당', at: '2026-12-04T12:00:00+09:00' })
  const { pairingRequest, pairReasonText } = await import('../../utils/views/ClaimReview.js')
  const cur = { sofDocumentId: 7, contractDealId: 3 }
  assert.equal(pairingRequest(cur, { sof: 7, deal: 3 }), null)
  assert.deepEqual(pairingRequest(cur, { sof: 7, deal: 4 }), { sofDocumentId: null, contractDealId: 4 })
  assert.deepEqual(pairingRequest(cur, { sof: 8, deal: 3 }), { sofDocumentId: 8, contractDealId: null })
  assert.deepEqual(pairingRequest(null, { sof: null, deal: 4 }), { sofDocumentId: null, contractDealId: 4 })
  assert.equal(pairReasonText({ reasons: ['cp terms refreshed', 'new reason'] }), '지금 계약 값으로 다시 계산함 · new reason')
})

test('바뀐 계약 값은 칸 이름 대신 화면 이름 · 읽는 값으로 보인다(cpField · cpText)', async () => {
  const { cpField, cpText } = await import('../../utils/views/ClaimReview.js')
  const [, label, f] = cpField('demurrage_rate_per_day')
  assert.equal(label, '체선료율')
  assert.equal(cpText(62000, f), 'USD 62,000.00 /일')
  const [, weather, wf] = cpField('bad_weather_counted')
  assert.equal(weather, '기상 대기 산입 비율')
  assert.equal(cpText(0.5, wf), '50%')
  assert.equal(cpText('NONE', cpField('weather_rule')[2]), '기상 산입 안 함')
})

test('toRun: 협상 근거 메일(보낸 메일 · 받은 선주 메일)과 의견 메일 받는 사람 기본값', () => {
  const run = toRun(envelope({
    ownerContact: { name: 'SYN Owner', address: 'claims@owner.example', subject: '체선료 청구' },
    workflow: { stage: 'negotiating', events: [
      { seq: 0, action: 'offer', at: '2026-12-04T05:00:00Z', by: 'A', amountCents: 100, mail: { to: 'claims@owner.example', subject: 'Re: 체선료 청구', body: '제안' } },
      { seq: 1, action: 'counter', at: '2026-12-04T06:00:00Z', by: 'A', amountCents: 300,
        ownerMail: { id: 9, senderName: 'SYN Owner', senderAddress: null, subject: 'Re: 의견', body: null, receivedAt: '2026-12-04T05:30:00Z', fileNames: ['회신.pdf'] } }] },
  }))
  assert.equal(run.owner_contact.address, 'claims@owner.example')
  assert.deepEqual(run.workflow.events[0].mail, { to: 'claims@owner.example', subject: 'Re: 체선료 청구', body: '제안' })
  assert.equal(run.workflow.events[0].owner_mail, undefined)
  const got = run.workflow.events[1].owner_mail
  assert.equal(got.body, '')
  assert.deepEqual(got.files, [{ name: '회신.pdf', url: '/api/claims/mails/9/files/0' }])
  assert.equal(toRun(envelope()).owner_contact, null)
})

test('toRun: 계약 조건마다 계약서 근거(cpEvidence)를 cp_evidence로, 없으면 빈 객체', () => {
  const ev = { demurrage_rate_per_day: { docId: 'CD-000001', page: 3, section: 'part1', quote: 'Demurrage USD 22,000 per day', boxes: [[0.1, 0.2, 0.5, 0.22]] } }
  assert.deepEqual(toRun(envelope({ cpEvidence: ev })).cp_evidence, ev)
  assert.deepEqual(toRun(envelope()).cp_evidence, {})
})

test('원본 파일 · 쪽 그림 주소: 청구서 · SOF는 kind, 계약서는 청구 쪽 cp-docs', () => {
  const inv = claimDoc('CLM 1', 'invoice')
  assert.equal(inv.file, '/api/claims/CLM%201/documents/invoice/file')
  assert.equal(inv.page(2), '/api/claims/CLM%201/pages/2?kind=invoice')
  const cp = cpDoc('CLM-1', 'CD-000001')
  assert.equal(cp.file, '/api/claims/CLM-1/cp-docs/CD-000001/file')
  assert.equal(cp.page(3), '/api/claims/CLM-1/cp-docs/CD-000001/pages/3')
})

// 합의 · 지급 뒤 계약 값이 바뀐 청구: 서버가 준 바뀐 칸(화면 이름 · 값 글자)을 그대로, 없으면 빈 목록.
test('계약 값이 바뀐 칸을 그대로 넘긴다', () => {
  const changes = [{ label: '체선료율', before: 'USD 70,000.00 /일', after: 'USD 72,000.00 /일' }];
  assert.deepEqual(toRun(envelope({ cpTermsStale: true, cpTermsStaleChanges: changes })).cp_terms_stale_changes, changes);
  assert.deepEqual(toRun(envelope()).cp_terms_stale_changes, []);
});

test('금액 없는 회신: 요청 본문에 amountCents 키가 없다', () => {
  const b = workflowBody('counter', { owner_mail_id: 7 });
  assert.equal('amountCents' in b, false);
  assert.equal(b.ownerMailId, 7);
  assert.equal(workflowBody('counter', { amount_cents: 0 }).amountCents, 0);
});
