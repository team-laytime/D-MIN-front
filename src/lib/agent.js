// 12-03 에이전트 통합(D-MIN-agent ↔ D-MIN-server): 화면은 서버 `/api`만 부른다. 에이전트를 직접 부르지 않는다.
//   - 후보 비교 보고서: GET /runs/{id}/agent-report (AGENT-01). 상태는 실행(RUN-02)의 agentReport로 따라간다.
//     본문 글의 자리표는 서버가 facts의 display로 채워 준다(화면에서 숫자를 다시 만들지 않음). 에이전트가 못 쓰면 서버 규칙 보고서(source RULE).
//   - B 전략 판단: 후보 B의 preset.selection(에이전트 통합 계약 §3). 에이전트가 고른 안 · 규칙 기본안 · 폴백 사유.
//   - 판단 피드백: 확정(decision)마다 실적과 비교한 편차 + Feedback Agent 분석 + 스케줄러 검토(계약 §4.3).
//     검토 완료(REVIEWED)한 피드백만 다음 실행의 에이전트가 참고한다(계약 §5, 서버가 고름).
// 서버 규칙: D-MIN-server docs/integration/agent-api.md · docs/onboarding/domains-decision-ops.md.
import { ApiError, get, listAll, post } from './api.js'

// ── 후보 비교 보고서 (AGENT-01) ────────────────────────────────────────
/** 보고서 작업이 끝난 상태. PENDING · RUNNING은 아직 쓰는 중 */
export const REPORT_FINISHED = ['DONE', 'FALLBACK', 'FAILED']
/** 실행(RUN-02)의 agentReport가 끝났나. 칸이 없으면(예전 서버) 끝난 것으로 본다 */
export const reportFinished = (status) => !status || status.finished === true || REPORT_FINISHED.includes(status.status)

export const loadAgentReport = (runId, signal) => get(`/runs/${runId}/agent-report`, { signal })

/** 폴백 사유 코드 → 화면 글(보고서 · B 전략 판단 공통). 모르는 코드는 코드 그대로 */
export const FALLBACK_TEXT = {
  AGENT_DISABLED: 'Agent 기능이 꺼져 있거나 실데이터라 보내지 않음',
  REAL_BLOCKED: '실데이터라 Agent에 보내지 않음',
  VALIDATION_FAILED: 'Agent 글의 숫자가 계산 결과와 맞지 않음',
  AGENT_UNAVAILABLE: 'Agent에 연결하지 못함',
  AGENT_FAILED: 'Agent 작업이 실패함',
  AGENT_TIMEOUT: 'Agent 응답이 제한 시간을 넘김',
  NOT_ALLOWED: 'Agent가 고를 수 없는 안을 고름',
  UNKNOWN_EVIDENCE: 'Agent 근거가 보낸 입력과 맞지 않음',
  NO_A_PLAN: '후보 A 계획이 없어 Agent를 부르지 않음',
}
export const fallbackText = (code) => (code ? FALLBACK_TEXT[code] ?? code : null)

/** 출처 칸(source.toolCallId) → 짧은 이름. input은 서버가 보낸 입력 */
export const sourceText = (source) => (!source?.toolCallId ? '출처 없음'
  : source.toolCallId === 'input' ? `서버 입력 ${source.pointer ?? ''}`.trim() : `도구 ${source.toolCallId} ${source.pointer ?? ''}`.trim())

/**
 * AGENT-01 응답 → 화면 모델. 글마다 근거 fact(이름 · 서버가 서식을 붙인 값 · 출처)를 붙인다.
 * 보고서가 없으면(쓰는 중 · 실패) report는 null이다.
 */
export function toAgentReport(res) {
  if (!res) return null
  const facts = Object.fromEntries((res.report?.facts ?? []).map((f) => [f.id, f]))
  const chips = (ids) => (ids ?? []).map((id) => {
    const f = facts[id]
    return f ? { id, label: f.label, display: f.display ?? String(f.value ?? ''), unit: f.unit, source: sourceText(f.source) } : { id, label: id, display: '', unit: null, source: '근거 없음' }
  })
  const text = (t) => (t?.text ? { text: t.text, facts: chips(t.factIds) } : null)
  const r = res.report
  return {
    runId: res.runId, status: res.status, source: res.source, fallback: res.fallbackReason ?? null, fallbackText: fallbackText(res.fallbackReason),
    finished: REPORT_FINISHED.includes(res.status), finishedAt: res.finishedAt ?? null,
    model: res.model ? { name: res.model.model, version: res.model.agentVersion } : null, toolCalls: res.toolCallCount ?? 0,
    labels: res.labels ?? [],
    report: r ? {
      summary: text(r.summary),
      candidates: (r.candidates ?? []).map((c) => ({ key: c.key, headline: text(c.headline), points: (c.points ?? []).map(text).filter(Boolean) })),
      risks: (r.risks ?? []).map((x) => ({ id: x.riskId, key: x.candidateKey, text: x.text, facts: chips(x.factIds) })),
      precedents: (r.precedents ?? []).map((x) => ({ id: x.caseId, simulated: Boolean(x.simulated), text: x.text, facts: chips(x.factIds) })),
      checks: (r.checks ?? []).map(text).filter(Boolean),
    } : null,
  }
}

// ── B 전략 판단 (CAND-01 preset.selection) ──────────────────────────────
/** 서버 B 안(PresetVariant) 이름. D-MIN-server planinput.PresetVariant와 같은 글 */
export const B_VARIANT_LABEL = { TANK: '안전재고 강화', WIND: '보수적 풍속 기준', BUFFER_HALF: '도착 · 작업 지연 대비 절반' }
const variantLabel = (v) => B_VARIANT_LABEL[v] ?? v ?? '-'

/** 「Agent가 ○○ 선택 (규칙 기본안: △△)」 또는 「규칙 기본안 △△ · 폴백 사유」 */
export function selectionText(selection) {
  if (!selection) return null
  const rule = selection.rule?.variant
  if (selection.source === 'AGENT' && selection.agent) {
    const chosen = selection.agent.variant
    return `Agent가 ${variantLabel(chosen)} 선택${chosen === rule ? ' (규칙 기본안과 같음)' : ` (규칙 기본안: ${variantLabel(rule)})`}`
  }
  const why = fallbackText(selection.fallback)
  return `규칙 기본안 ${variantLabel(rule)}${why ? ` · ${why}` : ''}`
}

/** 에이전트 근거 id(계약 §2 rule · a_summary · tank:* · wind:* · memory:*) → 짧은 이름 */
export function evidenceLabel(id) {
  if (id === 'rule') return '규칙 기본안'
  if (id === 'a_summary') return '후보 A 요약'
  const at = id.indexOf(':')
  const [kind, rest] = at < 0 ? [id, ''] : [id.slice(0, at), id.slice(at + 1)]
  if (kind === 'tank') return `탱크 ${rest}`
  if (kind === 'wind') return `풍속 ${rest}`
  if (kind === 'memory') return `과거 판단 #${rest}`
  return id
}

// ── 판단 피드백 (계약 §4.3) ─────────────────────────────────────────────
/** 확정의 피드백. 아직 없으면 null */
export async function getFeedback(decisionId, signal) {
  try {
    return await get(`/decisions/${decisionId}/feedback`, { signal })
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}
/** 실적과 비교(편차 + 에이전트 분석). 이미 있으면 서버가 다시 계산하지 않고 그대로 준다. requestKey는 누를 때마다 하나 */
export const requestFeedback = (decisionId, requestKey) => post(`/decisions/${decisionId}/feedback`, undefined, { idempotencyKey: requestKey ?? true })
/** 검토: REVIEWED(다음 판단에 참고) · REJECTED. verifiedLessons는 확인한 교훈의 순번 */
export const reviewFeedback = (decisionId, { status, note, verifiedLessons }) => post(`/decisions/${decisionId}/feedback/review`, reviewBody({ status, note, verifiedLessons }))
export const reviewBody = ({ status, note, verifiedLessons }) => ({
  status, note: note?.trim() ? note.trim() : null, verifiedLessons: status === 'REVIEWED' ? [...new Set(verifiedLessons ?? [])].sort((a, b) => a - b) : [],
})
/** 검토 대기 피드백 목록(최신순) */
export const loadPendingFeedback = (signal) => listAll('/decision-feedback', { query: { status: 'PENDING_REVIEW' }, max: 200, signal })
/** 확정 이력(DECISION-02)에서 확정(SELECT)만. 취소된 확정도 실적 비교는 할 수 있어 남긴다 */
export async function loadConfirmedDecisions(signal) {
  const items = await listAll('/decisions', { max: 200, signal })
  return items.filter((d) => d.action === 'SELECT')
}

export const FEEDBACK_STATUS = { PENDING_REVIEW: ['검토 대기', 'amber'], REVIEWED: ['검토 완료', 'green'], REJECTED: ['반려', ''] }
export const CAUSE_KIND = { CONFIRMED: ['확인된 사실', 'green'], INFERRED: ['추정', 'amber'], UNKNOWN: ['미확인', ''] }
/** 원인을 종류(확인된 사실 → 추정 → 미확인) 순으로 묶는다. 모르는 종류는 미확인, 빈 묶음은 뺀다 */
export const causesByKind = (causes) => Object.keys(CAUSE_KIND)
  .map((kind) => ({ kind, items: (causes ?? []).filter((c) => (CAUSE_KIND[c.kind] ? c.kind : 'UNKNOWN') === kind) }))
  .filter((g) => g.items.length)
/** 검토한 사람: 이름 글 또는 {id, name} */
export const reviewerName = (r) => (r == null ? '-' : typeof r === 'string' ? r : r.name ?? (r.id != null ? `#${r.id}` : '-'))
/** 실적이 아직 없어 비교할 수 없음(409 ERR_ACTUALS_NOT_AVAILABLE) */
export const actualsMissing = (e) => e instanceof ApiError && e.status === 409 && /ACTUALS_NOT_AVAILABLE$/.test(e.code ?? '')

/** 분 → 부호 있는 시간 글('+1.5시간', '−0.3시간', '0.0시간') */
export const signedHours = (min) => (min == null ? '-' : `${min > 0 ? '+' : min < 0 ? '−' : ''}${(Math.abs(min) / 60).toFixed(1)}시간`)
/** 분 → 시간 글(부호 없음) */
export const absHours = (min) => (min == null ? '-' : `${(Math.abs(min) / 60).toFixed(1)}시간`)

/** 편차 배 목록을 접안 시각 차이가 큰 순으로(같으면 선박 id 순). 표에 보일 n척 */
export const topDeviations = (vessels, n = 10) => [...(vessels ?? [])]
  .sort((a, b) => Math.abs(b.etbDiffMin ?? 0) - Math.abs(a.etbDiffMin ?? 0) || String(a.vesselId).localeCompare(String(b.vesselId)))
  .slice(0, n)
