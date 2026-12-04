// 12-04 서버 LLM 에이전트 두 가지(D-MIN-agent ↔ D-MIN-server). 화면은 서버 `/api`만 부르고 에이전트를 직접 부르지 않는다.
//   - B 전략 판단: 서버가 후보 B를 만들 때 쓴다(CAND-01 preset.selection). 화면에는 따로 보이지 않고, 근거 id 이름(evidenceLabel)만 같이 쓴다.
//   - 후보 추천: GET /runs/{id}/recommendation. 세 후보와 리스크 · 비슷한 과거 사례로 A · B · C 중 하나를 권한다(결정 보조, 확정은 스케줄러).
//     에이전트 글(reason · condition)에는 숫자가 없다. 숫자는 후보 비교 표에서 본다.
import { get } from '../api/client.js'

/** 폴백 사유 코드 → 화면 글(B 전략 판단 · 후보 추천 공통). 모르는 코드는 코드 그대로 */
export const FALLBACK_TEXT = {
  AGENT_DISABLED: 'Agent 기능이 꺼져 있음',
  RECOMMEND_DISABLED: 'AI 추천 기능이 꺼져 있음',
  REAL_BLOCKED: '실데이터라 Agent에 보내지 않음',
  NO_A_PLAN: '후보 A 계획이 없어 Agent를 부르지 않음',
  TOO_FEW_CANDIDATES: '계획이 있는 후보가 둘보다 적음',
  AGENT_UNAVAILABLE: 'Agent에 연결하지 못함',
  AGENT_TIMEOUT: 'Agent 응답이 제한 시간을 넘김',
  NOT_ALLOWED: 'Agent가 고를 수 없는 안을 고름',
  UNKNOWN_EVIDENCE: 'Agent 근거가 보낸 입력과 맞지 않음',
  INVALID_ANSWER: 'Agent 답이 서버 점검을 통과하지 못함',
}
export const fallbackText = (code) => (code ? FALLBACK_TEXT[code] ?? code : null)

// ── B 전략 판단 (CAND-01 preset.selection) ──────────────────────────────
/** 서버 B 안(PresetVariant) 이름. D-MIN-server planinput.PresetVariant와 같은 글 */
export const B_VARIANT_LABEL = { TANK: '안전재고 강화', WIND: '보수적 풍속 기준', BUFFER_HALF: '도착 · 작업 지연 대비 절반' }
const variantLabel = (v) => B_VARIANT_LABEL[v] ?? v ?? '-'
/** 서버 B 전략(BStrategy) → 안(PresetVariant). D-MIN-server와 같은 짝 */
export const B_STRATEGY_VARIANT = { SAFE_INVENTORY: 'TANK', CONSERVATIVE_WIND: 'WIND', HALF_BUFFER: 'BUFFER_HALF' }
const strategyLabel = (s) => (B_STRATEGY_VARIANT[s] ? variantLabel(B_STRATEGY_VARIANT[s]) : s ?? '-')

// ── 근거 id (두 에이전트 공통) ──────────────────────────────────────────
/** 과거 사례 칩 이름. 모의 사례(simulated)는 AI가 판단해 본 것이라 그렇게 드러낸다 */
export const precedentKind = (p) => (p?.simulated ? 'AI 모의 사례' : '과거 사례')
const caseOf = (id, precedents) => (precedents ?? []).find((p) => p.id === id || `case:${p.id}` === id)

/**
 * 에이전트 근거 id → 짧은 이름.
 *   B 전략: rule · a_summary · tank:<탱크> · wind:<부두 묶음> · risk:A/<riskId> · tried:<전략>
 *   후보 추천: cand:<자리> · risk:<자리>/<riskId> · case:<사례> · baseline
 * ctx.riskText(slot, riskId)가 리스크 한 줄을, ctx.precedents가 사례 제목을 준다(없으면 짧은 이름만).
 */
export function evidenceLabel(id, ctx = {}) {
  if (id === 'rule') return '규칙 기본안'
  if (id === 'a_summary') return '후보 A 요약'
  if (id === 'baseline') return '규칙 기준'
  const at = id.indexOf(':')
  const [kind, rest] = at < 0 ? [id, ''] : [id.slice(0, at), id.slice(at + 1)]
  if (kind === 'tank') return `탱크 ${rest}`
  if (kind === 'wind') return `풍속 ${rest}`
  if (kind === 'tried') return `앞선 시도 ${strategyLabel(rest)}`
  if (kind === 'cand') return `후보 ${rest}`
  if (kind === 'risk') {
    const cut = rest.indexOf('/')
    const slot = cut < 0 ? rest : rest.slice(0, cut)
    const text = cut < 0 ? null : ctx.riskText?.(slot, rest.slice(cut + 1))
    return text ? `후보 ${slot} 리스크 · ${text}` : `후보 ${slot} 리스크`
  }
  if (kind === 'case') {
    const p = caseOf(id, ctx.precedents)
    return p?.title ? `${precedentKind(p)} · ${p.title}` : precedentKind(p)
  }
  return id
}

// ── 후보 추천 (GET /runs/{id}/recommendation) ─────────────────────────────
export const loadRecommendation = (runId, signal) => get(`/runs/${runId}/recommendation`, { signal })

export const CONFIDENCE_TEXT = { HIGH: '높음', MEDIUM: '보통', LOW: '낮음' }
export const confidenceText = (c) => (c ? CONFIDENCE_TEXT[c] ?? c : null)

/** 「규칙 기준: 후보 A — 높음 리스크 없는 후보 중 체선료가 가장 낮음」 */
export const baselineText = (baseline) => (baseline?.slot
  ? `규칙 기준: 후보 ${baseline.slot}${baseline.rule ? ` — ${baseline.rule}` : ''}` : null)

/**
 * 추천 응답 → 화면 모델. 없으면(아직 안 받음) null.
 * status DONE = 추천 있음, NONE = 추천 없음(fallback 사유), PENDING = 실행이 아직 RECOMMEND 전.
 * 꺼 둔 기능(RECOMMEND_DISABLED)의 NONE은 보일 것이 없어 hidden이다.
 */
export function toRecommendation(res) {
  if (!res) return null
  const done = res.status === 'DONE' && Boolean(res.recommendedSlot)
  const baseline = res.baseline?.slot ? { slot: res.baseline.slot, rule: res.baseline.rule ?? '' } : null
  return {
    status: done ? 'DONE' : res.status === 'PENDING' ? 'PENDING' : 'NONE',
    source: res.source ?? null,
    // 서버가 같은 입력으로 전에 받은 추천을 다시 씀
    cached: res.cached === true,
    slot: done ? res.recommendedSlot : null,
    title: done ? `AI 추천: 후보 ${res.recommendedSlot}` : null,
    reason: res.reason ?? '',
    others: (res.whenToChooseOther ?? []).filter((o) => o?.slot && o?.condition).map((o) => ({ slot: o.slot, condition: o.condition })),
    evidenceIds: res.evidenceIds ?? [],
    confidence: res.confidence ?? null,
    confidenceText: confidenceText(res.confidence),
    baseline,
    baselineText: baselineText(baseline),
    // 규칙 기준과 다른 후보를 권했는지(에이전트가 그 까닭을 reason에 적는다)
    differs: done && baseline != null && baseline.slot !== res.recommendedSlot,
    precedents: (res.precedents ?? []).map((p) => ({ id: p.id, title: p.title ?? '', asOf: p.asOf ?? null, selectedSlot: p.selectedSlot ?? null, simulated: Boolean(p.simulated) })),
    fallback: res.fallback ?? null,
    fallbackText: fallbackText(res.fallback),
    hidden: !done && res.status !== 'PENDING' && res.fallback === 'RECOMMEND_DISABLED',
    model: res.model ?? null,
  }
}

/** 사례 칩 글: 「AI 모의 사례 · 2026-11-20 · 후보 B 선택 · 제목」 */
export function precedentText(p) {
  return [precedentKind(p), p.asOf ? String(p.asOf).slice(0, 10) : null, p.selectedSlot ? `후보 ${p.selectedSlot} 선택` : null, p.title || null]
    .filter(Boolean).join(' · ')
}
