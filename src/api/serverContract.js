// 계약 문서 등록 · 추출값 검토의 서버 호출(D-MIN-server CONTRACT-01~11). useContract.js가 VITE_CLAIM_CONTRACT_API=server일 때 부른다.
// 서버는 파서 출력(GET /contract/docs/{docId})과 거래 묶음(GET /contract/deals: 파서 출력 + 엔진 reconcile + 검토 기록)을 그대로 준다.
// 화면 모델(contract.js dealRows)은 목업과 같은 꼴을 읽으므로, 여기서는 등록 목록 · 검토 기록만 목업 꼴로 바꾼다.
import { api, del, get, post, put } from './client.js'
import { KIND, bodyOf } from '../utils/contract.js'
import { kstText } from './planning.js'

const docPath = (docId) => `/contract/docs/${encodeURIComponent(docId)}`
// 원본 쪽 그림이 있는 형태(글자층 PDF는 래퍼가 pdftoppm으로, 스캔본은 OCR 쪽 그림으로 그린다). 텍스트 문서는 쪽 그림이 없다
const PAGED = new Set(['pdf', 'scan'])
// 화면이 한 행으로 합쳐 보이는 기상 조건(contract.js pick)은 파서 칸 weather_rule로 기록한다
const SERVER_FIELD = { weather: 'weather_rule' }
const SCREEN_FIELD = { weather_rule: 'weather', bad_weather_half: 'weather' }
// 검토가 끝난 거래에서 서버가 잠그는 칸(CpTerms.isTermsField): 청구 엔진 칸 + 그 칸을 채우는 weather_rule · laytime_total_h
const TERMS_FIELDS = new Set(['cp_form', 'laytime_terms', 'laytime_load_h', 'laytime_discharge_h', 'demurrage_rate_per_day', 'currency', 'nor_notice_h',
  'anchorage_to_berth_counts', 'berth_shift_counts', 'bad_weather_half', 'half_rate_events', 'laytime_end_rule', 'laycan_from', 'laycan_to',
  'load_laydays_from', 'discharge_laydays_from', 'weather_rule', 'laytime_total_h'])
/** 화면 칸이 청구 계산 칸인가(거래가 잠기면 못 고침). */
export const isTermsField = (key) => TERMS_FIELDS.has(SERVER_FIELD[key] ?? key)

/** GET /contract/docs 한 건 → 목업 등록 꼴. 서버는 등록 시각을 주지 않는다. */
export const toReg = (d) => ({ no: d.no, docId: d.docId, kind: d.kind, form: d.form, name: d.name, by: d.by, at: kstText(d.at), status: d.status, error: d.error })

/** 거래의 검토 기록(문서 · 칸별 마지막 기록) → 목업 reviews { '<거래 키>:<칸>': { by, at, value?, from? } }. _form은 forms로 따로. */
export function reviewsOf(deals) {
  const out = {}
  for (const deal of deals) {
    const byId = Object.fromEntries(deal.documents.map((d) => [d.doc_id, d]))
    const key = dealKey(deal)
    for (const rv of deal.reviews ?? []) {
      if (rv.field === '_form') continue
      const field = SCREEN_FIELD[rv.field] ?? rv.field
      const from = rv.pickedFromDocId ? KIND[byId[rv.pickedFromDocId]?.kind] : null
      out[`${key}:${field}`] = { by: rv.by, at: kstText(rv.at), ...(rv.action === 'set' ? { value: rv.new } : {}), ...(from ? { from } : {}) }
    }
  }
  return out
}
/** 양식 고르기 기록(_form) → 목업 forms { docId: { choice, by, at } } */
export function formsOf(deals) {
  const out = {}
  for (const deal of deals) for (const rv of deal.reviews ?? []) if (rv.field === '_form') out[rv.docId] = { choice: rv.new, by: rv.by, at: kstText(rv.at) }
  return out
}
/** 화면의 거래 키: 목업처럼 엔진 거래 묶음의 첫 문서(대표 C/P). */
export const dealKey = (deal) => deal.reconcile?.documents?.[0] ?? deal.documents[0]?.doc_id

/**
 * 화면 검토 한 건(dealViews의 view · 칸 · 고친 값 · 고른 문서 종류) → POST /contract/reviews 행.
 * 기록할 문서: 확인할 문서(check) → 값의 출처 → 그 칸이 있는 이 거래의 첫 문서. 양식 기본값 확인은 note form_default(서버가 대표 C/P에 남김).
 */
export function toReviewRow(view, key, value, from) {
  const row = view.rows.find((r) => r.key === key)
  const field = SERVER_FIELD[key] ?? key
  const picked = from ? row?.sources.find((s) => KIND[s.kind] === from) : null
  const docId = row?.check?.doc_id ?? row?.src?.doc_id ?? view.docs.find((d) => field in bodyOf(d))?.doc_id ?? view.docs[0]?.doc_id
  const formDefault = row?.reason === 'scan' || row?.status === 'default'
  return { docId, field, action: value === undefined ? 'confirm' : 'set', old: row?.value ?? null, new: value === undefined ? null : value,
    note: formDefault && value === undefined ? 'form_default' : null, pickedFromDocId: picked?.doc_id ?? null }
}

/** 등록 목록 · 거래 · 파서 출력 · 텍스트 원본 · 양식 번호를 한 번에. 거래 묶기(래퍼 /deals/reconcile)가 안 되면 등록 목록만이라도 보인다. */
export async function load(texts = {}) {
  const regs = (await get('/contract/docs')).map(toReg)
  let deals = []
  let error = null
  if (regs.some((r) => r.status === 'done' && !r.error)) {
    try { deals = (await get('/contract/deals')).deals } catch (e) { error = e }
  }
  const docs = Object.fromEntries(deals.flatMap((d) => d.documents).map((o) => [o.doc_id, o]))
  for (const r of regs) if (r.status === 'done' && r.docId && !docs[r.docId]) docs[r.docId] = await get(docPath(r.docId)).catch(() => null)
  // 텍스트 원본(붙여 넣기 · txt)은 「원본 보기」에서 근거 문장을 칠하려고 글자로 받아 둔다(한 번만)
  const out = { ...texts }
  for (const r of regs) {
    if (!r.docId || !docs[r.docId] || !['paste', 'txt'].includes(r.form) || out[r.docId] != null) continue
    out[r.docId] = await api(`${docPath(r.docId)}/file`, { raw: true }).then((res) => res.text()).catch(() => null)
  }
  const forms = await get('/contract/forms').catch(() => [])
  return { regs, deals, docs, texts: out, formList: Array.isArray(forms) ? forms : [], error }
}

export const registerFiles = (files) => {
  const fd = new FormData()
  files.forEach((f) => fd.append('files', f, f.name))
  return post('/contract/docs', fd, { idempotencyKey: true })
}
export const registerText = (text) => post('/contract/docs/paste', { text }, { idempotencyKey: true })
export const removeDoc = (no) => del(`/contract/docs/${no}`)
export const recordReviews = (reviews) => post('/contract/reviews', { reviews }, { idempotencyKey: true })
export const chooseForm = (docId, choice) => post(`${docPath(docId)}/form`, { choice })
/** 거래 잠그기(locked true) · 다시 열기(false, 사유 필수). 응답은 거래의 lock {locked, complete, by, at, note}. */
export const changeLock = (dealId, locked, note = null) => put(`/contract/deals/${dealId}/lock`, { locked, note: note?.trim() || null })

/** 쪽 수 · 쪽 그림 주소 · 원본(목업 pageCount · pageImage · docFile과 같은 꼴). reg = 그 문서의 등록 건. */
export const pagesOf = (doc, reg) => (doc && PAGED.has(reg?.form) ? doc.layout?.pages ?? 0 : 0)
export const pageUrl = (docId, page) => `/api${docPath(docId)}/pages/${page}`
export function fileOf(doc, reg, text) {
  const pages = pagesOf(doc, reg)
  if (pages) return { pages }
  if (text != null) return { text }
  // shortcut: docx · eml 원본은 브라우저가 바로 보이지 못해(내려받기) 「원본 보기」를 끈다. 근거 문장은 행마다 그대로 보인다
  return null
}
