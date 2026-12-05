// 계약 서버 응답 → 화면이 읽는 목업 꼴(등록 · 검토 기록 · 원본), 화면 검토 → 서버 검토 행. 서버와 붙인 흐름은 로컬 통합 환경에서 본다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dealRows } from '../../utils/contract.js'
import { dealKey, fileOf, formsOf, isTermsField, pagesOf, reviewsOf, toReg, toReviewRow } from '../../api/serverContract.js'

const cp = { doc_id: 'CD-000001', kind: 'cp', cp: { demurrage_rate_per_day: { value: 34000 }, weather_rule: { value: 'HALF' } }, layout: { pages: 9 } }
const sc = { doc_id: 'CD-000002', kind: 'sales', sales: { incoterm: { value: 'FOB' }, demurrage_rate_per_day: { value: 35000 } }, layout: { pages: 2 } }
const deal = { dealId: 1, documents: [cp, sc], reconcile: { documents: ['CD-000001', 'CD-000002'] }, reviews: [
  { docId: 'CD-000001', field: 'demurrage_rate_per_day', action: 'set', old: 34000, new: 35000, by: '계약 담당', at: '2025-11-08T06:20:00Z', pickedFromDocId: 'CD-000002' },
  { docId: 'CD-000001', field: 'weather_rule', action: 'confirm', old: 'HALF', new: null, by: '계약 담당', at: '2025-11-08T15:25:00+09:00' },
  { docId: 'CD-000001', field: '_form', action: 'set', new: 'F3', by: '계약 담당', at: '2025-11-08T06:30:00Z' },
] }

test('등록 한 건: 서버 칸 그대로, 등록 시각은 화면 꼴(KST YYYY-MM-DD HH:MM)', () => {
  assert.deepEqual(toReg({ no: 3, docId: 'CD-000003', kind: 'recap', form: 'paste', name: 'Fixture recap', at: '2025-11-07T05:20:00Z', by: 'C', status: 'done', error: null }),
    { no: 3, docId: 'CD-000003', kind: 'recap', form: 'paste', name: 'Fixture recap', by: 'C', at: '2025-11-07 14:20', status: 'done', error: null })
})

test('검토 기록 → 거래 키:칸. 고른 문서는 종류 이름, weather_rule은 화면의 기상 행, _form은 양식 고르기', () => {
  assert.equal(dealKey(deal), 'CD-000001')
  const rv = reviewsOf([deal])
  assert.deepEqual(rv['CD-000001:demurrage_rate_per_day'], { by: '계약 담당', at: '2025-11-08 15:20', value: 35000, from: '매매계약서' })
  assert.deepEqual(rv['CD-000001:weather'], { by: '계약 담당', at: '2025-11-08 15:25' })
  assert.equal(rv['CD-000001:_form'], undefined)
  assert.deepEqual(formsOf([deal]), { 'CD-000001': { choice: 'F3', by: '계약 담당', at: '2025-11-08 15:30' } })
})

test('화면 검토 → 서버 행: 확인할 문서 · 출처 · 그 칸이 있는 문서 순으로 고르고, 양식 기본값 확인은 form_default', () => {
  const view = { docs: [cp, sc], rows: [
    { key: 'demurrage_rate_per_day', value: 34000, status: 'review', reason: 'diff', src: { doc_id: 'CD-000001' }, sources: [{ doc_id: 'CD-000001', kind: 'cp' }, { doc_id: 'CD-000002', kind: 'sales' }] },
    { key: 'weather', value: 'HALF', status: 'review', reason: 'llm', src: { doc_id: 'CD-000001' }, sources: [] },
    { key: 'half_rate_events', value: ['화재'], status: 'review', reason: 'scan', src: { clause: 'ASBATANKVOY 2025 Part II 8' }, check: { doc_id: 'CD-000001' }, sources: [] },
    { key: 'incoterm', value: null, status: 'empty', reason: null, src: null, sources: [] },
  ] }
  assert.deepEqual(toReviewRow(view, 'demurrage_rate_per_day', 35000, '매매계약서'),
    { docId: 'CD-000001', field: 'demurrage_rate_per_day', action: 'set', old: 34000, new: 35000, note: null, pickedFromDocId: 'CD-000002' })
  assert.deepEqual(toReviewRow(view, 'weather'), { docId: 'CD-000001', field: 'weather_rule', action: 'confirm', old: 'HALF', new: null, note: null, pickedFromDocId: null })
  assert.equal(toReviewRow(view, 'half_rate_events').note, 'form_default')
  assert.equal(toReviewRow(view, 'incoterm', 'CIF').docId, 'CD-000002')
})

test('원본: PDF · 스캔은 쪽 그림, 텍스트는 글자, docx · eml은 원본 보기 없음', () => {
  assert.equal(pagesOf(cp, { form: 'pdf' }), 9)
  assert.equal(pagesOf(cp, { form: 'paste' }), 0)
  assert.deepEqual(fileOf(cp, { form: 'scan' }, null), { pages: 9 })
  assert.deepEqual(fileOf(cp, { form: 'txt' }, 'recap 본문'), { text: 'recap 본문' })
  assert.equal(fileOf(cp, { form: 'eml' }, null), null)
})

// GET /contract/deals 한 건 꼴(documents = 파서 출력, reconcile = 엔진 거래). 파서 출력은 목업 합성 자료(같은 파서 꼴)를 쓴다
const fixture = (name) => JSON.parse(readFileSync(new URL(`../../mock/contract/${name}.json`, import.meta.url), 'utf8'))
const serverDeal = (cpId, scId) => {
  const reconcile = fixture('deals').find((d) => d.documents.includes(cpId))
  return { dealId: 9, documents: [fixture(scId), fixture(cpId)], reconcile, reviews: [] }
}

test('서버 거래 → 화면 행: LLM · OCR 판독 값은 검토 필수(이유 칩)이고, 값마다 원문 쪽 · 문장이 붙는다', () => {
  const llmDeal = serverDeal('SYN-CP-303', 'SYN-SC-303')
  assert.equal(dealKey(llmDeal), 'SYN-CP-303')
  const llm = dealRows(llmDeal.documents, llmDeal.reconcile).find((r) => r.key === 'nor_notice_h')
  assert.equal(llm.status, 'review')
  assert.equal(llm.reason, 'llm')
  assert.equal(llm.src.doc_id, 'SYN-CP-303')
  assert.ok(llm.src.page && llm.src.quote)
  const ocrDeal = serverDeal('SYN-CP-304', 'SYN-SC-302')
  const ocr = dealRows(ocrDeal.documents, ocrDeal.reconcile).find((r) => r.key === 'laytime_total_h')
  assert.equal(ocr.status, 'review')
  assert.equal(ocr.reason, 'ocr')
  assert.ok(ocr.src.page && ocr.src.ev.boxes.length)
})

test('잠기는 칸: 서버가 청구 계산에 쓰는 칸만(화면의 기상 행은 weather_rule), 선주 · 용선자 같은 칸은 잠그지 않음', () => {
  for (const key of ['demurrage_rate_per_day', 'laytime_total_h', 'nor_notice_h', 'weather', 'laycan_from', 'half_rate_events']) assert.equal(isTermsField(key), true, key)
  for (const key of ['owner', 'charterer', 'dwt', 'load_laydays_to', 'laytime_exclusions']) assert.equal(isTermsField(key), false, key)
})
