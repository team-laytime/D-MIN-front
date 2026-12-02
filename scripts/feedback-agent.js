// Feedback Agent: 확정 계획과 실적 편차를 조회 도구로 살펴보고 원인을 확인된 사실·추정·미확인으로 나눈다.
// 편차 계산은 plan-actual.js가 한다. 사람이 쓴 판단 근거는 선박 식별자를 별칭(V1…)으로 바꾼 뒤에만 보낸다.
import { llmAvailable, runAgent } from './llm.js'
import { comparePlanToActual, vesselKey } from './plan-actual.js'
import { riskFacts } from './strategy-agent.js'

const hours = (min) => (min == null ? null : Math.round(min / 6) / 10)
const DEFAULT_STOP = { '#1~2·GAS': [18, 20], '#3~7': [14, 21] }

const INSTRUCTIONS = `당신은 확정된 접안계획과 실제 운영 기록의 차이를 분석하는 검토 담당입니다.
- 도구로 판단 기록, 편차 요약, 선박별 편차, 판단 당시 리스크, 사후 관측 풍속을 필요한 만큼 조회합니다.
- 실적은 당시 실제 스케줄러가 운영한 결과입니다. 이 확정안을 그대로 따른 결과가 아니므로, 편차를 확정안이나 판단한 사람의 잘못으로 단정하지 않습니다.
- findings의 kind: fact는 도구 응답 수치로 바로 확인되는 것, estimate는 근거가 있는 추정 원인, unknown은 자료가 없어 확인할 수 없는 것입니다.
- lessons는 다음 판단에서 확인할 조건을 씁니다. 정책을 바꾸라고 지시하지 않습니다.
- 한국어 존댓말로 씁니다. summary는 세 문장 이내, findings는 여섯 개 이내, lessons는 세 개 이내입니다. sources에는 도구 응답의 id만 넣습니다. 선박은 V1 같은 별칭으로만 부릅니다.`

const ITEM = { type: 'object', additionalProperties: false, required: ['text', 'sources'],
  properties: { text: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } } } }
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'findings', 'lessons'],
  properties: {
    summary: { type: 'string' },
    findings: { type: 'array', items: { ...ITEM, required: ['text', 'kind', 'sources'],
      properties: { ...ITEM.properties, kind: { type: 'string', enum: ['fact', 'estimate', 'unknown'] } } } },
    lessons: { type: 'array', items: ITEM },
  },
}

/** 사람이 쓴 문장에서 선박 ID·호출부호·선박명을 별칭으로 바꾼다. 긴 이름부터 바꿔 일부만 남지 않게 한다. */
export function maskText(text, rows, vesselsById, vesselRef) {
  if (!text) return text ?? ''
  const pairs = []
  for (const row of rows) {
    const vessel = vesselsById.get(row.vid)
    const ref = vessel ? vesselRef[vessel.call_sign] ?? {} : {}
    for (const name of [row.vid, vessel?.call_sign, vessel?.vessel_code, ref.nameKo, ref.nameEn]) {
      if (typeof name === 'string' && name.trim().length >= 2) pairs.push([name.trim(), row.alias])
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length)
  return pairs.reduce((out, [name, alias]) => out.split(name).join(alias), text)
}

/** 판단 기록 하나의 피드백 초안: 편차(코드 계산) + 분석(LLM, 실패해도 편차는 남는다). */
export async function buildFeedback({ record, request, vesselRef = {}, signal, agent = runAgent, available = llmAvailable() }) {
  const deviations = comparePlanToActual(record, request.vessels)
  const vesselsById = new Map(request.vessels.map(v => [vesselKey(v), v]))
  const masked = { reason: maskText(record.reason, deviations.rows, vesselsById, vesselRef), recheck: maskText(record.recheck, deviations.rows, vesselsById, vesselRef) }
  const base = { generatedAt: new Date().toISOString(), deviations, masked, review: null }
  if (!deviations.summary.matched) return { ...base, analysis: { status: 'unavailable', reason: '실적과 맞춘 선박이 없어 분석하지 않았습니다.' } }
  if (!available) return { ...base, analysis: { status: 'unavailable', reason: 'OPENAI_API_KEY가 없어 분석하지 않았습니다.' } }

  const hourOf = (ts) => (ts ? Math.round((Date.parse(ts) - Date.parse(record.asOf)) / 36e5 * 10) / 10 : null)
  const selected = record.candidates.find(c => c.slot === record.selectedSlot)
  const seen = new Set()
  const note = (id) => { seen.add(id); return id }
  const horizonEnd = Date.parse(record.asOf) + (record.planningDays ?? 3) * 864e5
  const tools = {
    get_decision: {
      description: '확정 판단: 선택 후보와 적용 조건, 판단 근거·재검토 조건(선박은 별칭), 확인한/확인하지 않은 리스크 수, 참고 사례, B 전략 선택 경위.',
      run: () => ({
        id: note('decision'), selected_slot: record.selectedSlot, alternative_slot: record.alternativeSlot ?? null,
        display_preset: selected.displayPreset, applied_preset: selected.appliedPreset,
        reason: masked.reason, recheck: masked.recheck,
        checked_risks: record.checkedRisks?.length ?? 0, unchecked_risks: record.uncheckedRisks?.length ?? 0,
        applied_changes: record.appliedChanges?.length ?? 0, skipped_changes: record.skippedChanges?.length ?? 0,
        reference_case: record.reference?.caseId ?? null,
        b_selection: record.agentEvidence?.selection ? { strategy: record.agentEvidence.selection.strategy, source: record.agentEvidence.selection.source } : null,
      }),
    },
    get_deviation_summary: {
      description: '계획 대비 실적 요약: 맞춘 척수, 선석 변경, 접안 시각 차이(평균·상위 10%), 2시간 이상 늦거나 이른 척수, 체류 시간 차이. 2시간 이상 늦은 배 중 늦게 도착한 배(lateByArrival)와 도착 뒤 더 기다린 배(lateByWaiting) 수.',
      run: () => ({ id: note('deviation:summary'), caveat: deviations.caveat, ...deviations.summary,
        etbMeanAbsH: hours(deviations.summary.etbMeanAbsMin), etbP90AbsH: hours(deviations.summary.etbP90AbsMin), stayMeanDiffH: hours(deviations.summary.stayMeanDiffMin),
        arrivalMeanDiffH: hours(deviations.summary.arrivalMeanDiffMin), waitMeanDiffH: hours(deviations.summary.waitMeanDiffMin) }),
    },
    list_vessel_deviations: {
      description: '선박별 편차(별칭): 계획·실제 선석, 접안·이안 시각 차이(시간, +는 늦음), 체류 시간 차이, 계획상 체선 시간, 기준 시각부터 계획 접안까지 시간. 접안 차이 = 도착 차이(NOR 제출 − 계획 ETA) + 대기 차이(실제 대기 − 계획 대기)이며 NOR이 없으면 null.',
      run: () => deviations.rows.map(r => ({
        id: note(`vessel:${r.alias}`), alias: r.alias, status: r.status, reason: r.reason ?? null,
        plan_berth: r.plan.berth, actual_berth: r.actual?.berth ?? null, berth_changed: r.berthChanged ?? null,
        plan_etb_h: hourOf(r.plan.etb), etb_diff_h: hours(r.etbDiffMin), etu_diff_h: hours(r.etuDiffMin),
        stay_diff_h: hours(r.stayDiffMin), arrival_diff_h: hours(r.arrivalDiffMin), wait_diff_h: hours(r.waitDiffMin),
        planned_demurrage_h: hours(r.plan.demurrageMin),
      })),
    },
    get_decision_risks: {
      description: '판단 당시 선택 후보에 대한 리스크 모델 판정(종류·심각도·부두·탱크·시점·판정 수치).',
      run: () => {
        const facts = riskFacts(record.selectedSlot, selected.riskState === 'done'
          ? { state: 'done', data: { risks: selected.risks, counts: Object.fromEntries(['HIGH', 'MEDIUM', 'LOW'].map(s => [s, selected.risks.filter(r => r.severity === s).length])) } }
          : { state: selected.riskState }, hourOf)
        for (const risk of facts.risks ?? []) note(risk.id)
        return facts
      },
    },
    get_observed_weather: {
      description: '계획 기간의 사후 관측 풍속(판단 당시에는 알 수 없던 값)과 하역 중단 기준. 24시간 구간별 최대 풍속과 기준 이상 시간 수.',
      run: () => {
        const stop = selected.parameters?.weather?.thresholds_ms ?? DEFAULT_STOP
        const points = (request.weather ?? []).filter(w => Date.parse(w.time) >= Date.parse(record.asOf) && Date.parse(w.time) < horizonEnd && w.wind_ms != null)
        const days = Array.from({ length: record.planningDays ?? 3 }, (_, day) => {
          const inDay = points.filter(w => Math.floor((Date.parse(w.time) - Date.parse(record.asOf)) / 864e5) === day)
          return { day: day + 1, max_wind_ms: inDay.length ? Math.max(...inDay.map(w => w.wind_ms)) : null,
            ...Object.fromEntries(Object.entries(stop).map(([group, [limit]]) => [`hours_at_or_above_${group}`, inDay.filter(w => w.wind_ms >= limit).length])) }
        })
        return { id: note('weather:observed'), observed: true, stop_ms: Object.fromEntries(Object.entries(stop).map(([g, [limit]]) => [g, limit])), days }
      },
    },
  }
  const verify = (item) => {
    const sources = item.sources.filter(id => seen.has(id))
    return { ...item, sources, verified: sources.length > 0, issues: sources.length ? [] : ['근거 ID 없음'] }
  }
  try {
    const { output, calls, model, ms } = await agent({ instructions: INSTRUCTIONS, tools, schema: SCHEMA, maxTurns: 8, deadlineMs: 60_000, signal,
      task: `계획 v${record.planNo}(후보 ${record.selectedSlot})과 실적의 차이를 분석하십시오.` })
    return { ...base, analysis: { status: 'done', summary: output.summary, findings: output.findings.map(verify), lessons: output.lessons.map(verify), model, ms, tools: calls } }
  } catch (e) {
    signal?.throwIfAborted()
    return { ...base, analysis: { status: 'error', error: e.message } }
  }
}
