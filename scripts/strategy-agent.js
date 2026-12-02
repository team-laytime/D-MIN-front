// Strategy Agent: A 결과를 조회 도구로 살펴보고 B 전략 ID 하나를 고른다.
// 파라미터는 presets.js가 만들고, 키가 없거나 시간 초과·검증 실패면 규칙(chooseB)으로 돌아간다.
// 외부로 보내는 값은 등급·여유량·시점·비용 같은 요약 지표뿐이다. 선박명·호출부호·계약 요율·리스크 문구는 보내지 않는다.
import { money } from '../src/lib/time.js'
import { SIGMA_MS, TANK_HORIZON_H, bOptions } from '../src/lib/presets.js'
import { llmAvailable, runAgent } from './llm.js'

const round = (value) => Math.round(value * 10) / 10
const STRATEGIES = ['SAFE_INVENTORY', 'CONSERVATIVE_WIND', 'HALF_BUFFER']

/** 리스크 판정 숫자만 남긴다. 선박 ID 같은 문자열은 대문자 코드(SHORT, OVER 등)만 통과시킨다. */
export function numericEvidence(value) {
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'string') return /^[A-Z_]{1,24}$/.test(value) ? value : undefined
  if (Array.isArray(value)) {
    const kept = value.map(numericEvidence).filter(item => item !== undefined)
    return kept.length ? kept : undefined
  }
  if (value && typeof value === 'object') {
    const kept = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, numericEvidence(item)]).filter(([, item]) => item !== undefined))
    return Object.keys(kept).length ? kept : undefined
  }
  return undefined
}

export function riskFacts(slot, risk, hourOf) {
  if (risk?.state !== 'done') return { state: risk?.state ?? 'unavailable' }
  return {
    state: 'done', counts: risk.data.counts,
    risks: risk.data.risks.map(r => ({
      id: `risk:${slot}/${r.id}`, kind: r.kind, severity: r.severity, berth: r.berth ?? null, tank: r.tank ?? null,
      start_h: hourOf(r.start), end_h: hourOf(r.end), evidence: numericEvidence(r.evidence) ?? {},
    })),
  }
}

/** 과거 판단 기록 검색 도구. history가 없으면 도구를 넣지 않는다. remember는 돌려준 기록 ID를 근거 목록에 남긴다. */
export function historyTool(history, remember) {
  if (!history) return {}
  return { search_decision_history: {
    description: '사람이 확정한 과거 판단과 그 뒤 실적 편차, 검토된 교훈. 현재와 상황이 비슷하고 현재 기준 시각 이전에 실적까지 확인된 기록만 돌려줍니다.',
    run: async () => { const result = await history(); remember(result.records); return result },
  } }
}

const INSTRUCTIONS = `당신은 원유·석유제품 부두의 접안계획 후보 B안의 전략을 고르는 담당입니다.
- 후보 A(기본 파라미터)는 이미 계산됐습니다. 도구로 A의 탱크 재고, 풍속 예보, 리스크와 요약을 확인하고 B 전략 하나를 고릅니다.
- SAFE_INVENTORY: 탱크 안전 범위를 20~80%에서 25~75%로 좁힙니다. CONSERVATIVE_WIND: 하역 중단 풍속을 예보 오차 2σ만큼 낮춥니다. HALF_BUFFER: 배별 작업 여유를 절반만 둡니다(배별 버퍼 정보가 있어야 함).
- search_decision_history가 있으면 사람이 확정한 과거 판단과 그 뒤 실적 편차를 볼 수 있습니다. 정답이 아니라 참고 근거이며, 상황 차이를 함께 따집니다. 과거 기록을 판단이나 불확실성에 반영했다면 그 memory: id를 evidence_ids에 넣습니다.
- B는 A와 다른 위험을 줄이는 대안입니다. 체선료 최소화는 엔진이 합니다. 규칙 기본안과 다르게 고를 때는 도구에서 확인한 구체적 근거가 있어야 합니다.
- evidence_ids에는 도구 응답에 나온 id(또는 rule:baseline)만 넣습니다. reason은 한국어 존댓말 두 문장 이내로, 도구에서 확인한 수치만 쓰고 전략은 ID 대신 이름(안전재고 강화, 보수적 풍속 기준, 도착·작업 지연 대비 절반)으로 부릅니다.`

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['strategy', 'reason', 'evidence_ids', 'uncertainties'],
  properties: {
    strategy: { type: 'string', enum: STRATEGIES }, reason: { type: 'string' },
    evidence_ids: { type: 'array', items: { type: 'string' } }, uncertainties: { type: 'array', items: { type: 'string' } },
  },
}

/** B 프리셋을 고른다. 반환값은 엔진 요청에 쓰는 프리셋이며 selection에 선택 경위를 남긴다. */
export async function selectBStrategy({ snapshot, responseA, riskA, signal, history = null, agent = runAgent, available = llmAvailable() }) {
  const startMs = Date.parse(snapshot.start)
  const toMinutes = (ts) => Math.round((Date.parse(ts) - startMs) / 60000)
  const hourOf = (ts) => (ts ? round(toMinutes(ts) / 60) : null)
  const end = (snapshot.params?.horizon?.days ?? 3) * 1440
  const wind = (snapshot.weather ?? []).map(w => ({ t: toMinutes(w.time), ms: w.wind_ms }))
  const { rule, options, grades, tank, wind: windGrade } = bOptions({ window: { start: 0, end }, params: snapshot.params ?? {}, wind }, responseA, toMinutes)
  const buffers = snapshot.vessels.some(v => v.arrival_buffer_h != null && Object.keys(v.work_buffer_h ?? {}).length)
  const pick = (strategy, selection) => ({
    ...options[strategy], ...(selection.source === 'agent' ? { why: selection.agent.reason } : {}),
    selection: { strategy, rule: { strategy: rule, why: options[rule].why }, ...selection },
  })
  if (!available) return pick(rule, { source: 'rule', agent: null, fallback: 'OPENAI_API_KEY가 없어 규칙으로 골랐습니다.' })

  const seen = new Set(['rule:baseline'])
  const record = (items) => { for (const item of items) seen.add(item.id); return items }
  const horizon = Math.min(end, TANK_HORIZON_H * 60)
  const tools = {
    get_tank_risk_details: {
      description: `후보 A 계획의 탱크 묶음별 재고율(기준 시각부터 ${TANK_HORIZON_H}시간). 마지노선은 20/80%입니다.`,
      run: () => record((responseA.tanks ?? []).map(t => {
        const points = (t.levels_t ?? []).map((level, i) => ({ h: (toMinutes(t.start) + i * t.step_min) / 60, pct: level / t.capacity_t * 100 }))
          .filter(p => p.h * 60 <= horizon)
        const low = points.reduce((a, b) => (b.pct < a.pct ? b : a), points[0])
        const high = points.reduce((a, b) => (b.pct > a.pct ? b : a), points[0])
        const outside = (test) => round(points.filter(test).length * t.step_min / 60)
        return {
          id: `tank:${t.tank}`, tank: t.tank, start_pct: round(points[0]?.pct ?? NaN),
          min_pct: round(low?.pct ?? NaN), min_at_h: round(low?.h ?? NaN), max_pct: round(high?.pct ?? NaN), max_at_h: round(high?.h ?? NaN),
          margin_to_20_pp: round((low?.pct ?? NaN) - 20), margin_to_80_pp: round(80 - (high?.pct ?? NaN)),
          hours_outside_25_75: outside(p => p.pct < 25 || p.pct > 75), hours_outside_20_80: outside(p => p.pct < 20 || p.pct > 80),
        }
      })),
    },
    get_wind_risk_details: {
      description: `계획 기간 시간대별 예보 풍속과 부두 묶음별 하역 중단 기준. 예보 오차 σ = ${SIGMA_MS}m/s.`,
      run: () => {
        const inWindow = wind.filter(w => w.t >= 0 && w.t <= end && w.ms != null)
        const top = inWindow.reduce((a, b) => (b.ms > a.ms ? b : a), inWindow[0])
        return record(Object.entries(windGrade.th).map(([group, [stop]]) => ({
          id: `wind:${group}`, group, stop_ms: stop, forecast_max_ms: top?.ms ?? null, forecast_max_at_h: top ? round(top.t / 60) : null,
          margin_ms: top ? round(stop - top.ms) : null,
          hours_at_or_above_stop: inWindow.filter(w => w.ms >= stop).length,
          hours_within_2_sigma: inWindow.filter(w => w.ms >= stop - 2 * SIGMA_MS).length,
        })))
      },
    },
    get_a_plan_risks: {
      description: '후보 A에 대한 리스크 모델 판정(종류·심각도·부두·탱크·시점·판정 수치).',
      run: () => {
        const facts = riskFacts('A', riskA, hourOf)
        record(facts.risks ?? [])
        return facts
      },
    },
    get_a_plan_summary: {
      description: '후보 A의 엔진 상태, 예상 체선료, 체선 척수, 탱크 위반, 출하 마감 부족량.',
      run: () => {
        const plan = responseA.plan
        const late = plan.vessels.filter(v => v.demurrage_cents > 0)
        seen.add('summary:A')
        return {
          id: 'summary:A', status: responseA.status, proven: plan.proven, expected_demurrage: money(plan.total_cents),
          demurrage_vessels: late.length, demurrage_hours: round(late.reduce((sum, v) => sum + (v.demurrage_minutes ?? 0), 0) / 60),
          tank_violations: (plan.tank_violation ?? []).length,
          requirement_shortfall_t: (plan.requirements ?? []).reduce((sum, r) => sum + (r.short_t ?? 0), 0),
          vessel_buffers_available: buffers,
        }
      },
    },
    ...historyTool(history, record),
  }
  const task = `규칙 기본안(id rule:baseline): ${rule}. 탱크 등급 ${grades.tank}/3 (${tank.text}), 풍속 등급 ${grades.wind}/3 (${windGrade.text}).
배별 버퍼 정보: ${buffers ? '있음' : '없음 — HALF_BUFFER를 고를 수 없음'}.
도구로 필요한 정보를 확인한 뒤 B 전략을 고르십시오.`
  try {
    const { output, calls, model, ms } = await agent({ instructions: INSTRUCTIONS, task, tools, schema: SCHEMA, maxTurns: 6, deadlineMs: 30_000, signal })
    const evidenceIds = output.evidence_ids.filter(id => seen.has(id))
    const info = { strategy: output.strategy, reason: output.reason, evidenceIds, uncertainties: output.uncertainties, model, ms, tools: calls }
    const invalid = !STRATEGIES.includes(output.strategy) ? '허용되지 않은 전략입니다.'
      : output.strategy === 'HALF_BUFFER' && !buffers ? '배별 버퍼가 없어 지연 대비 절반을 쓸 수 없습니다.'
        : !evidenceIds.length ? '도구에서 확인한 근거 ID가 없습니다.' : null
    if (invalid) return pick(rule, { source: 'rule', agent: info, fallback: `Agent 판단을 쓰지 않았습니다: ${invalid}` })
    return pick(output.strategy, { source: 'agent', agent: info, fallback: null })
  } catch (e) {
    signal?.throwIfAborted()
    return pick(rule, { source: 'rule', agent: null, fallback: `Agent 오류로 규칙을 썼습니다: ${e.message}` })
  }
}
