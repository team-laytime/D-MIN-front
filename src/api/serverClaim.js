// 체선료 청구 검토의 서버 호출(D-MIN-server CLAIM-01~20). demurrageApi.js가 VITE_CLAIM_CONTRACT_API=server일 때 이 함수들을 부른다.
// 서버 봉투 칸은 camelCase, 엔진 run은 snake_case 그대로다(서버 ADR 0030). 화면은 목업 꼴(run 한 덩어리, snake_case, 시각은 +09:00)을
// 읽으므로 여기서 맞춘다. 함수 이름 · 인자 · 반환 꼴은 demurrageApi.js의 목업과 같다.
import { ApiError, del, get, post, put } from './client.js'
import { byPriority } from '../utils/demurrage.js'

const POLL_MS = 3000
const FORM_WAIT_MS = 15 * 60e3
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
// 선박명을 아직 못 읽은 청구(인보이스에 배 이름이 없음): 목업은 늘 선박명이 있어 화면이 그대로 글자로 넣는다
const NO_VESSEL = '선박 미상'

/** 서버 시각(ISO, 오프셋 아무거나) → 목업과 같은 한국 시각 'YYYY-MM-DDTHH:MM:SS+09:00'. */
export const toKst = (iso) => (iso ? `${new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 19)}+09:00` : null)

// 처리 기록: 서버 ref는 취소한 기록의 seq, 목업 · workflowOf · lastLive는 배열 순번이다.
function toEvents(events = []) {
  return events.map((e) => ({
    action: e.action, at: toKst(e.at), by: e.by,
    ...(e.amountCents != null ? { amount_cents: e.amountCents } : {}),
    ...(e.note ? { note: e.note } : {}),
    ...(e.ref != null ? { ref: events.findIndex((x) => x.seq === e.ref) } : {}),
    ...(e.mail ? { mail: e.mail } : {}),
    ...(e.ownerMail ? { owner_mail: toOwnerMail(e.ownerMail) } : {}),
  }))
}

// 협상 근거로 붙인 받은 선주 메일. 첨부는 원본 주소(CLAIM-MAIL-03)로 연다
function toOwnerMail(m) {
  return {
    id: m.id, from: m.senderName, from_addr: m.senderAddress, subject: m.subject, body: m.body ?? '', at: toKst(m.receivedAt),
    files: (m.fileNames ?? []).map((name, i) => ({ name, url: `/api/claims/mails/${m.id}/files/${i}` })),
  }
}

// 계약 값이 바뀌어 서버가 계약 조건을 바꿔 다시 계산한 짝(서버 ADR 0036 §4.6): 바뀐 칸만 전 → 지금. laytime_basis_note는 엔진이 읽지 않는 기록 칸이라 뺀다.
function toTermsChange(change, now) {
  if (!change) return null
  const before = change.previousCpTerms ?? {}
  const after = now ?? {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => k !== 'laytime_basis_note')
  return {
    at: toKst(change.at),
    previous_recalculated_cents: change.previousRecalculatedCents ?? null,
    changed: keys.filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
      .map((k) => ({ key: k, before: before[k] ?? null, after: after[k] ?? null })),
  }
}

/** GET /claims/{id}/run 봉투 → 목업 Run 꼴. run이 없으면(추출 전 · 지난 청구) 읽기 전용 요약(archived)으로. */
export function toRun(env) {
  const w = env.workflow ?? {}
  const events = toEvents(w.events)
  const base = {
    claim_id: env.claimId, synthetic: env.sourceType === 'SYNTHETIC', vessel: env.vessel ?? NO_VESSEL, owner: env.owner,
    received_at: toKst(env.receivedAt), sof_ref: env.sofRef, processing: env.processing ?? null,
  }
  if (!env.run) {
    return { ...base, archived: true, stage: w.stage ?? null, status: null, port: null, claimed_cents: null, recalculated_cents: null,
      issues: [], agreed_cents: w.agreedCents ?? null, agreed_at: toKst(w.agreedAt), paid_cents: w.paidCents ?? null, paid_at: toKst(w.paidAt), events }
  }
  // 서버는 계약 검토가 끝난 조건만 엔진에 넘긴다(서버 ADR 0036 §4.5). 검토 중이라 막힌 것은 엔진 「CP not found」와 구분해 보인다.
  const underReview = env.contractLink?.state === 'review'
  const blockers = (env.run.pipeline?.blockers ?? []).map((b) => (underReview && b === 'CP not found' ? 'CP under review' : b))
  return {
    ...env.run, ...base,
    ...(env.run.pipeline ? { pipeline: { ...env.run.pipeline, blockers } } : {}),
    documents: (env.documents ?? []).map((d) => ({ kind: d.kind, name: d.name, at: toKst(d.at), by: d.by })),
    finished: env.finished ? { at: toKst(env.finished.at), by: env.finished.by, form_id: env.finished.formId, edits: env.finished.edits, stale: env.finished.stale } : null,
    workflow: { stage: w.stage, before: w.before ?? null, offer_cents: w.offerCents ?? null, counter_cents: w.counterCents ?? null,
      agreed_cents: w.agreedCents ?? null, agreed_at: toKst(w.agreedAt), paid_cents: w.paidCents ?? null, paid_at: toKst(w.paidAt), events },
    form_docs: env.formDocs ?? {},
    // 이 청구를 보낸 선주 메일의 보낸 사람(의견 메일 받는 사람 기본값). 메일로 받은 청구가 아니면 null
    owner_contact: env.ownerContact ?? null,
    // AI 브리핑(서버 칸 camelCase 그대로, BriefingPanel이 읽음). 옛 청구 · 서버가 아직 안 주면 null
    briefing: env.briefing ?? null,
    // 협상 준비(마지막 살아 있는 선주 회신의 것, NegotiationPrepPanel이 읽음). 없으면 null
    negotiation_prep: env.negotiationPrep ?? null,
    edits_log: env.run.edits_log ?? [],
    cp_terms: env.cpTerms ?? env.run.cp_terms ?? null,
    cp_terms_stale: Boolean(env.cpTermsStale),
    cp_terms_stale_changes: env.cpTermsStaleChanges ?? [],
    cp_terms_change: toTermsChange(env.cpTermsChange, env.cpTerms),
    // 계약 조건마다 계약서 근거(문서 번호 · 쪽 · 원문 문장 · 쪽 비율 박스). 키는 cp_terms와 같다
    cp_evidence: env.cpEvidence ?? {},
    // 청구 검토의 「계약 조건」 줄: 계약 담당 화면 상태(목업 contractTermsOf의 cps · left와 같은 뜻)
    contract_link: env.contractLink ? { cps: env.contractLink.cpDocIds, left: env.contractLink.reviewLeft, state: env.contractLink.state } : null,
    // 지금 짝(CLAIM-19): MATCHED 자동 · MANUAL 직접 · UNMATCHED 없음
    pairing: env.pairing ? { status: env.pairing.status, sof_id: env.pairing.sofDocumentId ?? null, deal_id: env.pairing.contractDealId ?? null,
      by: env.pairing.decidedBy ?? null, at: toKst(env.pairing.at) } : null,
  }
}

/** 원본 파일 · 쪽 그림 주소. 청구서 · SOF는 kind(invoice | sof), 계약서는 청구 쪽 cp-docs의 문서 번호(CD-…) */
const claimPath = (id) => `/api/claims/${encodeURIComponent(id)}`
export const claimDoc = (id, kind) => ({ file: `${claimPath(id)}/documents/${kind}/file`, page: (n) => `${claimPath(id)}/pages/${n}?kind=${kind}` })
export const cpDoc = (id, docId) => ({ file: `${claimPath(id)}/cp-docs/${encodeURIComponent(docId)}/file`, page: (n) => `${claimPath(id)}/cp-docs/${encodeURIComponent(docId)}/pages/${n}` })

/** GET /claims 한 줄 → 목업 listClaims 줄. */
export const toClaimRow = (c) => ({
  claim_id: c.claimId, synthetic: c.sourceType === 'SYNTHETIC', vessel: c.vessel ?? NO_VESSEL, owner: c.owner, port: c.port, port_tz: c.portTz,
  received_at: toKst(c.receivedAt), sof_ref: c.sofRef, stage: c.stage, status: c.status, claimed_cents: c.claimedCents,
  recalculated_cents: c.recalculatedCents, diff_cents: c.diffCents, items: c.items, docs_missing: c.docsMissing ?? [],
  processing: c.processing ?? null, archived: c.archived,
})

/** GET /dashboard/claims 한 줄 → 목업 dashboardRows 줄. */
export const toDashboardRow = (r) => ({
  claim_id: r.claimId, synthetic: r.sourceType === 'SYNTHETIC', vessel: r.vessel ?? NO_VESSEL, owner: r.owner, port: r.port, received_at: toKst(r.receivedAt),
  claimed_cents: r.claimedCents, recalculated_cents: r.recalculatedCents, issues: r.issues ?? [], stage: r.stage,
  agreed_cents: r.agreedCents, agreed_at: toKst(r.agreedAt), paid_cents: r.paidCents, paid_at: toKst(r.paidAt),
})

/** 접수 기록 → 목업 receipt 꼴(칸 이름은 이미 같고 시각만). */
export const toReceipt = (r) => ({ ...r, at: toKst(r.at) })

// 바뀜 알림: 「추출 중」 접수나 다시 추출 중인 청구가 있는 동안 3초마다 화면에 알린다(화면은 조용히 다시 불러온다).
// shortcut: 폴링이다. 서버에 접수 SSE가 생기면 그것으로 바꾼다.
const listeners = new Set()
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const notify = () => listeners.forEach((l) => l())
let watching = false
const SETTLE_MS = 120_000
// 판독이 끝나도 선주 · 청구액은 그 뒤 첫 계산(브리핑)이 채운다. 청구액이 빈 청구가 있으면 최대 2분 더 본다(계산이 실패한 청구로 끝없이 돌지 않게)
export const keepWatching = (receipts, claims, elapsedMs) =>
  receipts.some((r) => r.status === 'extracting') || claims.some((c) => c.processing) || (elapsedMs <= SETTLE_MS && claims.some((c) => c.claimedCents == null))
async function watch() {
  if (watching) return
  watching = true
  const started = Date.now()
  try {
    for (;;) {
      await sleep(POLL_MS)
      const [receipts, claims] = await Promise.all([get('/claims/receipts'), get('/claims')])
      notify()
      if (!keepWatching(receipts, claims, Date.now() - started)) break
    }
  } catch {
    // 서버가 잠깐 안 되면 멈춘다. 다음 목록 조회가 다시 시작한다.
  } finally {
    watching = false
  }
}

export async function listClaims() {
  const rows = await get('/claims')
  if (rows.some((c) => c.processing)) watch()
  return rows.map(toClaimRow).sort(byPriority)
}
export const getRun = async (id) => toRun(await get(`/claims/${encodeURIComponent(id)}/run`))
export async function getItems(id) {
  try {
    return await get(`/claims/${encodeURIComponent(id)}/items`)
  } catch (e) {
    // run이 없는 청구(추출 전 · 지난 청구)는 볼 것이 없다
    if (e instanceof ApiError && (e.status === 404 || e.status === 409)) return []
    throw e
  }
}
export const getEdits = (id) => get(`/claims/${encodeURIComponent(id)}/edits`)
export async function applyEdits(id, edits) {
  const res = await post(`/claims/${encodeURIComponent(id)}/edits`, { edits }, { idempotencyKey: true })
  return { run: toRun(res.run), results: res.results }
}
// 다시 추출(202)이 끝날 때까지 run을 다시 읽는다(목업처럼 끝난 run을 돌려준다).
async function untilExtracted(id) {
  const end = Date.now() + FORM_WAIT_MS
  for (;;) {
    await sleep(POLL_MS)
    const run = await getRun(id)
    if (!run.processing) return run
    if (Date.now() > end) throw new Error('다시 추출이 끝나지 않았습니다. 잠시 뒤 다시 열어 주세요.')
  }
}
/** 양식을 바꿔 다시 추출(202). */
export async function chooseForm(id, formId) {
  const res = await post(`/claims/${encodeURIComponent(id)}/form`, { formId: formId ?? null })
  return { run: await untilExtracted(id), dropped: res.droppedEdits }
}
/** 지금 짝과 후보(CLAIM-19 GET): {current, sofCandidates, contractCandidates}. */
export const getPairing = (id) => get(`/claims/${encodeURIComponent(id)}/pairing`)
/** 짝 바꾸기(CLAIM-19 PUT). SOF를 바꾸면 다시 추출(202)이 끝난 run, 계약 거래만 바꾸면 바로 다시 계산한 run. */
export async function choosePairing(id, { sofDocumentId = null, contractDealId = null }) {
  const res = await put(`/claims/${encodeURIComponent(id)}/pairing`, { sofDocumentId, contractDealId })
  const out = sofDocumentId == null ? { run: toRun(res) } : { run: await untilExtracted(id), dropped: res.droppedEdits }
  notify()
  return out
}
/** AI 브리핑을 지금 C/P로 다시 정리(202). 결과는 run.briefing(PENDING → READY)으로 본다. */
export async function restartBriefing(id) {
  await post(`/claims/${encodeURIComponent(id)}/briefing`)
  notify()
}
/** 협상 준비 「다시 시도」: 마지막 선주 회신의 준비가 AI 실패일 때 다시 묻는다(202, 결과는 run의 negotiation_prep) */
export async function restartNegotiationPrep(id) {
  await post(`/claims/${encodeURIComponent(id)}/negotiation-prep`)
}
/** 짝지은 계약 거래의 지금 값으로 다시 계산(CLAIM-20). 의견을 보낸 뒤에는 사유가 필요하다. */
export async function refreshTerms(id, note) {
  const run = toRun(await post(`/claims/${encodeURIComponent(id)}/cp-terms/refresh`, { note: note?.trim() || null }))
  notify()
  return run
}
export async function finishReview(id) {
  const res = await post(`/claims/${encodeURIComponent(id)}/finish`)
  notify()
  return { form_id: res.formId, docs: res.docs }
}
// 금액 없는 선주 회신(counter)은 amountCents 키 자체를 뺀다
export const workflowBody = (action, { amount_cents, note, mail, owner_mail_id, choices } = {}) =>
  ({ action, ...(amount_cents != null && { amountCents: amount_cents }), note: note ?? null, mail: mail ?? null, ownerMailId: owner_mail_id ?? null, choices: choices ?? null })
export async function workflowAction(id, action, opts) {
  const body = workflowBody(action, opts)
  const run = toRun(await post(`/claims/${encodeURIComponent(id)}/workflow`, body, { idempotencyKey: true }))
  notify()
  return run
}
export async function voidLast(id, note) {
  const run = toRun(await post(`/claims/${encodeURIComponent(id)}/workflow/void`, { note }, { idempotencyKey: true }))
  notify()
  return run
}
export const dashboardRows = async () => (await get('/dashboard/claims')).map(toDashboardRow)
export const formStats = () => get('/claims/forms/stats')
/** CLAIM-21. 선주 SOF와 우리 SOF(부두 하역팀 기록)를 대조하고 우리 SOF로 한 번 더 계산한 금액 */
export const compareSof = (id) => get(`/claims/${encodeURIComponent(id)}/our-sof`)
/** 「선주에게 의견 메일 보내기」 AI 초안: 서버가 숫자 · 표를 규칙으로, 설명 문단을 AI로 채운 본문 {body, source, reason, notes} */
export const requestMailDraft = (id, body) => post(`/claims/${encodeURIComponent(id)}/mail-draft`, body)
/** 합의 · 지급 창의 지급 결정 메모: AI 한 문단(실패하면 규칙 문단) + 남은 위험 {paragraph, source, reason, risks[{kind, text}], createdAt}. 단계마다 한 번 만들어 남김 */
export const requestDecisionMemo = (id) => post(`/claims/${encodeURIComponent(id)}/decision-memo`)
/** 처리 기록의 합의 · 지급 줄(seq)에서 그때 본 메모(그 기록 앞에 만든 마지막 메모). 없으면 404 */
export const getDecisionMemo = (id, seq) => get(`/claims/${encodeURIComponent(id)}/decision-memo?before=${seq}`)
export async function runScenario(id, choices) {
  const res = await post(`/claims/${encodeURIComponent(id)}/scenarios`, { choices })
  return { ...res, choices: res.choices ?? choices }
}
export const listScenarios = (id) => get(`/claims/${encodeURIComponent(id)}/scenarios/saved`)
export function saveScenario(id, name, choices) {
  const path = `/claims/${encodeURIComponent(id)}/scenarios/saved/${encodeURIComponent(name)}`
  return choices ? put(path, { choices }) : del(path)
}

/**
 * 받기: items는 File(이름 · 크기 · 내용)이나 { text }(붙여 넣은 메일). target = { claimId, kind }면 그 청구에 서류 한 건씩 올린다.
 * 서버는 받은 즉시 접수(202)를 돌려주고 종류 판정 · 추출은 뒤에서 한다 → 끝날 때까지 바뀜 알림.
 */
export async function receive(items, _by, target = null) {
  const files = items.filter((i) => i instanceof Blob)
  const texts = items.filter((i) => !(i instanceof Blob) && i.text != null)
  const made = []
  if (target) {
    for (const f of files) {
      const fd = new FormData()
      fd.append('file', f, f.name)
      fd.append('kind', target.kind)
      made.push((await post(`/claims/${encodeURIComponent(target.claimId)}/documents`, fd, { idempotencyKey: true })).receipt)
    }
  } else if (files.length) {
    const fd = new FormData()
    files.forEach((f) => fd.append('files', f, f.name))
    made.push(...await post('/claims/receive', fd, { idempotencyKey: true }))
  }
  for (const t of texts) made.push(...await post('/claims/receive', { text: t.text }, { idempotencyKey: true }))
  notify()
  watch()
  return made.map(toReceipt)
}
/** 선주 청구 메일(CLAIM-MAIL-01): 시연용으로 지불 담당 메일함에 선주 메일을 넣는다. fields = { senderName, senderAddress, subject, body } */
export function sendOwnerMail(fields, files) {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => v && fd.append(k, v))
  files.forEach((f) => fd.append('files', f, f.name))
  return post('/claims/mails', fd)
}
/** CLAIM-MAIL-02: 메일의 첨부(없으면 본문)를 청구 접수로 넘긴다. 접수 목록 · 청구 목록이 끝날 때까지 바뀜 알림 */
export async function takeOwnerMail(mailId) {
  const made = await post(`/claims/mails/${mailId}/receive`, undefined, { idempotencyKey: true })
  notify()
  watch()
  return made.map(toReceipt)
}
/** 선주 메일 처리 상태 { taken, repliedClaimNo } — 메일함 「처리함」 표시 */
export const ownerMailState = (mailId) => get(`/claims/mails/${mailId}`)
/** 회신 메일(본문 + 글 첨부)에 나온 달러 금액(센트)과 서버가 고른 선주 제안액(없거나 옛 서버면 null) — 역제안 칸 채우기 */
export async function ownerMailAmounts(mailId, claimId) {
  // claimId(청구 번호)를 넘기면 서버가 원 청구액 · 우리 제시액을 빼고 고른다(회신 기록 전이라 메일이 아직 청구에 안 묶임)
  const r = await get(`/claims/mails/${mailId}/amounts${claimId ? `?claimId=${encodeURIComponent(claimId)}` : ''}`)
  return { usdCents: r.usdCents, proposedCents: r.proposedCents ?? null }
}
export async function listReceipts() {
  const rows = await get('/claims/receipts')
  if (rows.some((r) => r.status === 'extracting')) watch()
  return rows.map(toReceipt)
}
export async function removeReceipt(no) {
  await del(`/claims/receipts/${no}`)
  notify()
  return null
}
