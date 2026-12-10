// 12-04 서버 LLM 에이전트 두 가지(D-MIN-agent ↔ D-MIN-server). 화면은 서버 `/api`만 부르고 에이전트를 직접 부르지 않는다.
//   - B 전략 판단: 서버가 후보 B를 만들 때 쓴다(CAND-01 preset.selection). 화면에는 따로 보이지 않는다.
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

