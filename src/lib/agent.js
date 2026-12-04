// 12-03 에이전트 통합(D-MIN-agent ↔ D-MIN-server): 화면은 서버 `/api`만 부른다. 에이전트를 직접 부르지 않는다.
//   - 후보 비교 보고서: GET /runs/{id}/agent-report (AGENT-01). 상태는 실행(RUN-02)의 agentReport로 따라간다.
//     본문 글의 자리표는 서버가 facts의 display로 채워 준다(화면에서 숫자를 다시 만들지 않음). 에이전트가 못 쓰면 서버 규칙 보고서(source RULE).
//   - B 전략 판단: 후보 B의 preset.selection(에이전트 통합 계약 §3). 에이전트가 고른 안 · 규칙 기본안 · 폴백 사유.
// 서버 규칙: D-MIN-server docs/integration/agent-api.md · docs/onboarding/domains-decision-ops.md.
import { get } from './api.js'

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
/** 서버 B 전략(BStrategy) → 안(PresetVariant). D-MIN-server choice.BStrategy와 같은 짝 */
export const B_STRATEGY_VARIANT = { SAFE_INVENTORY: 'TANK', CONSERVATIVE_WIND: 'WIND', HALF_BUFFER: 'BUFFER_HALF' }
const strategyLabel = (s) => (B_STRATEGY_VARIANT[s] ? variantLabel(B_STRATEGY_VARIANT[s]) : s ?? '-')
const attemptLabel = (a) => (a?.variant ? variantLabel(a.variant) : strategyLabel(a?.strategy))

/** B 점검 항목 코드 → 화면 글(서버 BCheck). 모르는 코드는 코드 그대로 */
export const B_ISSUE_TEXT = { NO_PLAN: '계획 못 찾음', SAME_AS_A: 'A와 같은 계획', TANK_NOT_IMPROVED: '탱크 여유 개선 없음' }
const issuesText = (issues) => (issues ?? []).map((c) => B_ISSUE_TEXT[c] ?? c).join(' · ')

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

/**
 * B 다시 고르기(preset.selection.attempts · finalAttempt) → 한 줄 글. 시도가 하나뿐이면 null.
 * 통과한 시도를 채택했으면 「다시 계산 1회: 안전재고 강화 → 탱크 여유 개선 없음 → 보수적 풍속 기준 채택」,
 * 모두 점검에 걸렸으면 시도마다 걸린 항목을 적고 「모두 점검에 걸려 걸린 항목이 가장 적은 ○○ 채택」.
 */
export function attemptsText(selection) {
  const attempts = selection?.attempts ?? []
  if (attempts.length < 2) return null
  const at = Number.isInteger(selection.finalAttempt) && attempts[selection.finalAttempt] ? selection.finalAttempt : attempts.length - 1
  const final = attempts[at]
  const head = `다시 계산 ${attempts.length - 1}회: `
  const step = (a) => { const why = issuesText(a.issues); return why ? `${attemptLabel(a)} → ${why}` : attemptLabel(a) }
  if (!final.issues?.length) return `${head}${[...attempts.slice(0, at).map(step), `${attemptLabel(final)} 채택`].join(' → ')}`
  return `${head}${attempts.map(step).join(' → ')} · 모두 점검에 걸려 걸린 항목이 가장 적은 ${attemptLabel(final)} 채택`
}

/** 에이전트 근거 id(계약 §2 rule · a_summary · tank:* · wind:* · tried:*) → 짧은 이름 */
export function evidenceLabel(id) {
  if (id === 'rule') return '규칙 기본안'
  if (id === 'a_summary') return '후보 A 요약'
  const at = id.indexOf(':')
  const [kind, rest] = at < 0 ? [id, ''] : [id.slice(0, at), id.slice(at + 1)]
  if (kind === 'tank') return `탱크 ${rest}`
  if (kind === 'wind') return `풍속 ${rest}`
  if (kind === 'tried') return `앞선 시도 ${strategyLabel(rest)}`
  return id
}
