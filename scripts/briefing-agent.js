// Review Agent: 계산이 끝난 후보와 근거·사례를 조회 도구로 살펴보고 스케줄러용 브리핑을 쓴다.
// 후보를 확정하거나 계산을 바꾸지 않는다. 출처 ID와 금액은 도구가 돌려준 값과 대조해 표시한다.
import { money } from '../src/lib/time.js'
import { planChange } from '../src/lib/planChange.js'
import { llmAvailable, runAgent } from './llm.js'
import { historyTool, riskFacts } from './strategy-agent.js'

const round = (value) => Math.round(value * 10) / 10
const AMOUNT = /-?\$[\d,]+\.\d{2}/g
const signedMoney = (cents) => `${cents < 0 ? '-' : '+'}${money(Math.abs(cents))}`

const INSTRUCTIONS = `당신은 접안계획 스케줄러에게 후보 A·B·C를 설명하는 검토 담당입니다.
- 도구로 후보 목록, 리스크, 후보 간 배치 차이, 유사 과거 사례, 확인 항목을 필요한 만큼 조회한 뒤 브리핑을 씁니다.
- 도구 응답에 없는 수치·사례·규칙은 쓰지 않습니다. 금액은 도구가 준 문자열을 그대로 옮깁니다.
- 어느 후보로 확정하라고 지시하지 않습니다. 비용과 위험의 교환 관계와 확인할 점을 설명하고, 확정은 스케줄러가 합니다.
- 과거 사례(case:)는 AI 모의 판단이며 실제 현장 결과가 아니라고 밝힙니다. 과거 판단 기록(memory:)은 사람이 확정한 판단과 그 뒤 실적 편차이며, 정답이 아니라 참고 근거로 씁니다.
- search_decision_history가 있으면 한 번 조회합니다. 이번 후보와 관련 있는 과거 실적 편차나 검토된 교훈이 있으면 points나 checks에 memory: id와 함께 적고, 없으면 없다고 unknowns에 적습니다.
- get_change_impact가 있으면 이미 통보한 확정안이 있다는 뜻입니다. 후보마다 다시 통보해야 하는 부담(점수, 다른 부두·순서 변경, 다시 보낼 곳)을 비용·위험과 함께 비교해 points에 change: id로 적습니다. 비용 차이가 작으면 재통보가 적은 후보가 운영에 유리하다는 점을 설명할 수 있지만, 선택은 스케줄러가 합니다.
- 한국어 존댓말로 씁니다. summary는 세 문장 이내, points는 다섯 개 이내입니다. points와 checks의 sources에는 근거로 쓴 도구 응답의 id만 넣습니다. 확인할 수 없는 내용은 unknowns에 적습니다.`

const ITEM = { type: 'object', additionalProperties: false, required: ['text', 'sources'],
  properties: { text: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } } } }
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'points', 'checks', 'unknowns'],
  properties: { summary: { type: 'string' }, points: { type: 'array', items: ITEM }, checks: { type: 'array', items: ITEM },
    unknowns: { type: 'array', items: { type: 'string' } } },
}

function caseFacts(search) {
  if (!search || search.status === 'unavailable') return { status: 'unavailable', cases: [] }
  return {
    status: search.status,
    cases: (search.matches ?? []).map(card => ({
      id: `case:${card.caseId}`, as_of: card.asOf.slice(0, 10), provenance: 'AI 모의 판단', decision: card.decision,
      selected_slot: card.selected?.slot ?? null, similarity: Math.round(card.score * 100) / 100, common: card.common,
      differences: card.differences.map(d => `${d.label}: 과거 ${d.precedent}${d.unit ?? ''} → 현재 ${d.current}${d.unit ?? ''}`),
      missing: card.missing ?? [], can_attach_to_decision: card.referenceAllowed ?? false,
    })),
  }
}

/** 후보 브리핑. 반환 status: done | unavailable | error */
export async function briefCandidates({ results, review, asOf, signal, history = null, notified = null, tankOf = () => null,
  agent = runAgent, available = llmAvailable() }) {
  if (!available) return { status: 'unavailable', reason: 'OPENAI_API_KEY가 없어 브리핑을 만들지 않았습니다.' }
  const hourOf = (ts) => (ts ? round((Date.parse(ts) - Date.parse(asOf)) / 36e5) : null)
  const bySlot = review.bySlot ?? {}
  const slots = review.bySlot ? Object.keys(bySlot) : results.map(r => r.slot)
  const source = (slot) => results.find(r => r.slot === (bySlot[slot]?.evidence.calculatedSlot ?? slot))
  const seen = new Set()
  const amounts = new Set()
  const note = (id) => { seen.add(id); return id }
  const cash = (text) => { amounts.add(text); return text }
  const totals = slots.map(slot => source(slot)?.response?.plan?.total_cents).filter(Number.isFinite)
  const lowest = totals.length ? Math.min(...totals) : null
  const slotArg = { type: 'object', additionalProperties: false, required: ['slot'], properties: { slot: { type: 'string', enum: slots } } }

  const tools = {
    list_candidates: {
      description: '표시 후보별 적용 전략과 이유, 엔진 상태, 예상 체선료, 최저안 대비 차액, 체선·탱크·마감 지표, 리스크 건수.',
      run: () => slots.map(slot => {
        const result = source(slot)
        const plan = result?.response?.plan
        if (!plan) return { id: note(`candidate:${slot}`), slot, available: false, status: result?.response?.status ?? null,
          reason: result?.reason === 'depends_on_a' ? '후보 A 미산출로 실행하지 않음' : '계획 미산출' }
        const late = plan.vessels.filter(v => v.demurrage_cents > 0)
        return {
          id: note(`candidate:${slot}`), slot, available: true, calculated_slot: result.slot,
          strategy: result.preset?.label ?? null, strategy_reason: result.preset?.why ?? result.preset?.desc ?? null,
          strategy_source: result.preset?.selection?.source ?? 'fixed',
          solver_status: result.response.status, proven_optimal: plan.proven,
          expected_demurrage: cash(money(plan.total_cents)),
          extra_vs_lowest: plan.total_cents === lowest ? '최저' : cash(signedMoney(plan.total_cents - lowest)),
          demurrage_vessels: late.length, demurrage_hours: round(late.reduce((sum, v) => sum + (v.demurrage_minutes ?? 0), 0) / 60),
          tank_violations: (plan.tank_violation ?? []).length,
          requirement_shortfall_t: (plan.requirements ?? []).reduce((sum, r) => sum + (r.short_t ?? 0), 0),
          risk_state: result.risk?.state ?? 'unavailable', risk_counts: result.risk?.data?.counts ?? null,
        }
      }),
    },
    get_candidate_risks: {
      description: '한 후보의 리스크 모델 판정 목록(종류·심각도·부두·탱크·시작/끝 시각(기준 시각부터 시간)·판정 수치).',
      parameters: slotArg,
      run: ({ slot }) => {
        const facts = riskFacts(slot, source(slot)?.risk, hourOf)
        for (const risk of facts.risks ?? []) note(risk.id)
        return facts
      },
    },
    compare_candidates: {
      description: '두 후보의 배치 차이: 선석이 바뀐 척수, 접안 시각이 30분 이상 바뀐 척수와 평균 이동 시간, 체선 척수·예상 체선료 차이.',
      parameters: { type: 'object', additionalProperties: false, required: ['a', 'b'],
        properties: { a: { type: 'string', enum: slots }, b: { type: 'string', enum: slots } } },
      run: ({ a, b }) => {
        const planA = source(a)?.response?.plan, planB = source(b)?.response?.plan
        if (!planA || !planB) return { error: '계획이 없는 후보입니다.' }
        const byId = new Map(planB.vessels.map(v => [v.vessel_id, v]))
        const pairs = planA.vessels.map(v => [v, byId.get(v.vessel_id)]).filter(([, w]) => w)
        const shifts = pairs.map(([v, w]) => Math.abs(Date.parse(w.etb) - Date.parse(v.etb)) / 6e4).filter(min => min >= 30)
        return {
          id: note(`compare:${a}-${b}`), vessels_compared: pairs.length,
          berth_changed: pairs.filter(([v, w]) => v.berth !== w.berth).length,
          etb_shifted: shifts.length, mean_shift_h: shifts.length ? round(shifts.reduce((s, m) => s + m, 0) / shifts.length / 60) : 0,
          demurrage_vessels_diff: planB.vessels.filter(v => v.demurrage_cents > 0).length - planA.vessels.filter(v => v.demurrage_cents > 0).length,
          expected_demurrage_diff: cash(signedMoney(planB.total_cents - planA.total_cents)),
        }
      },
    },
    get_precedents: {
      description: '이번 입력과 상황이 비슷한 과거 사례(AI 모의 판단). 후보가 미산출이면 보류·재계산 사례.',
      parameters: slotArg,
      run: ({ slot }) => {
        const facts = caseFacts(review.diagnostic?.search ?? bySlot[slot]?.search)
        for (const card of facts.cases) note(card.id)
        return facts
      },
    },
    get_checks: {
      description: '이번 조건에서 확정 전에 확인할 항목(코드가 리스크·제약에서 만든 문장).',
      parameters: slotArg,
      run: ({ slot }) => (review.diagnostic?.checks ?? bySlot[slot]?.evidence.checks ?? [])
        .map((text, i) => ({ id: note(`check:${slot}/${i + 1}`), text })),
    },
    ...historyTool(history, (records) => records.map(r => note(r.id))),
    ...(notified ? { get_change_impact: {
      description: `이미 통보한 확정 v${notified.planNo} 대비 각 후보의 변경 영향: 바뀐 배 수, 종류(다른 부두·같은 부두 다른 선석·순서·2시간 이상/1~2시간 이동·추가·제외), 24시간 안 여부, 가중치 합(점수), 다시 보낼 곳, 체선료 차이. 같은 선석에서 1시간 안 이동은 변경으로 세지 않습니다.`,
      run: () => slots.map(slot => {
        const plan = source(slot)?.response?.plan
        if (!plan) return { id: note(`change:${slot}`), slot, available: false }
        const minutes = (ts) => Math.round((Date.parse(ts) - Date.parse(asOf)) / 6e4)
        const change = planChange(notified.placements, plan.vessels.map(v => ({ vid: v.vessel_id, bid: v.berth, etb: minutes(v.etb), etu: minutes(v.etu), dem: v.demurrage_cents })), { tankOf })
        return {
          id: note(`change:${slot}`), slot, level: change.level, score: change.score, changed_vessels: change.changedVessels, counts: change.counts,
          resend: change.resend.map(r => r.label), demurrage_diff: cash(signedMoney(change.demurrageDiffCents)),
          top_changes: change.changes.slice(0, 5).map(c => ({ kinds: c.kinds, from_berth: c.from?.berth ?? null, to_berth: c.to?.berth ?? null,
            shift_h: c.shiftMin == null ? null : round(c.shiftMin / 60), within_24h: c.inWindow, weight: c.weight })),
        }
      }),
    } } : {}),
  }
  const verify = ({ text, sources }) => {
    const kept = sources.filter(id => seen.has(id))
    const unknownAmounts = (text.match(AMOUNT) ?? []).filter(amount => !amounts.has(amount) && !amounts.has(`+${amount}`))
    const issues = [...(kept.length ? [] : ['근거 ID 없음']), ...(unknownAmounts.length ? [`도구에 없는 금액 ${unknownAmounts.join(', ')}`] : [])]
    return { text, sources: kept, verified: !issues.length, issues }
  }
  try {
    const { output, calls, model, ms } = await agent({ instructions: INSTRUCTIONS, tools, schema: SCHEMA, maxTurns: 8, deadlineMs: 45_000, signal,
      task: `후보 ${slots.join('·')}에 대한 브리핑을 작성하십시오.${review.diagnostic ? ' 일부 후보가 미산출됐습니다.' : ''}` })
    const summaryAmounts = (output.summary.match(AMOUNT) ?? []).filter(amount => !amounts.has(amount) && !amounts.has(`+${amount}`))
    return {
      status: 'done', summary: output.summary, summaryIssues: summaryAmounts.length ? [`도구에 없는 금액 ${summaryAmounts.join(', ')}`] : [],
      points: output.points.map(verify), checks: output.checks.map(verify), unknowns: output.unknowns, model, ms, tools: calls,
    }
  } catch (e) {
    signal?.throwIfAborted()
    return { status: 'error', error: e.message }
  }
}
