// 확정 계획과 실적(접안·이안 기록)의 편차. 항차 키(호출부호-입항연도-항차-접안순번)로 맞춘다.
// 과거 재생에서 실적은 데이터셋의 실제 접안 기록이며, 당시 스케줄러가 운영한 결과다(우리 확정안을 따른 결과가 아님).
//
// 접안 시각 차이는 도착 차이와 대기 차이로 정확히 나뉜다(NOR 제출 시각이 있을 때):
//   계획 접안 = 계획 ETA + 계획 대기, 실제 접안 = NOR 제출 + 실제 대기
//   접안 차이 = (NOR 제출 − 계획 ETA) + (실제 대기 − 계획 대기)
// 도착 차이가 크면 배가 늦게 온 것이고, 대기 차이가 크면 와서 선석을 기다린 것이다.
// 엔진의 선박 ID와 같은 규칙: 접안 순번이 없으면 호출부호-입항연도-항차.
export const vesselKey = (v) => [v.call_sign, v.entry_year, v.voyage, v.stay_seq].filter(part => part != null && part !== '').join('-')
const minutes = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 6e4)
/** 최근접 순위 백분위수: 값의 q 비율 이상이 이 값 이하이다. */
export function percentile(values, q) {
  if (!values.length) return null
  const sorted = [...values].sort((x, y) => x - y)
  return sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)]
}
// 확정 화면 모니터링의 「ETA ±2시간이면 다시 계산 권고」와 같은 기준
export const LARGE_SHIFT_MIN = 120

/**
 * decision: 판단 기록(asOf, selectedSlot, candidates[].placements의 분 단위 시각)
 * vessels: 실적이 있는 선박 목록(berthed, unberthed, actual_berth, nor_tender). 반환은 선박별 편차와 요약.
 */
export function comparePlanToActual(decision, vessels) {
  const selected = decision.candidates.find(c => c.slot === decision.selectedSlot)
  if (!selected) throw Error('확정한 후보의 스냅숏이 판단 기록에 없습니다.')
  const iso = (min) => new Date(Date.parse(decision.asOf) + min * 6e4).toISOString().replace('.000Z', 'Z')
  const byKey = new Map(vessels.map(v => [vesselKey(v), v]))
  const placements = [...selected.placements].sort((a, b) => a.etb - b.etb)
  const rows = placements.map((p, i) => {
    const plan = { berth: p.bid, eta: Number.isFinite(p.eta) ? iso(p.eta) : null, etb: iso(p.etb), etu: iso(p.etu), demurrageMin: p.dem?.excessMin ?? null }
    const v = byKey.get(p.vid)
    const base = { vid: p.vid, alias: `V${i + 1}`, plan }
    if (!v?.berthed || !v.unberthed || !v.actual_berth) return { ...base, status: 'missing', reason: v ? '접안·이안 기록 없음' : '실적에 같은 항차 없음' }
    if (Date.parse(v.berthed) < Date.parse(decision.asOf)) return { ...base, status: 'missing', reason: '기준 시각 이전 접안 기록' }
    const actual = { berth: v.actual_berth, nor: v.nor_tender ?? null, etb: v.berthed, etu: v.unberthed }
    const split = actual.nor && plan.eta
    return {
      ...base, status: 'matched', actual, berthChanged: actual.berth !== plan.berth,
      etbDiffMin: minutes(actual.etb, plan.etb), etuDiffMin: minutes(actual.etu, plan.etu),
      stayDiffMin: minutes(actual.etu, actual.etb) - minutes(plan.etu, plan.etb),
      arrivalDiffMin: split ? minutes(actual.nor, plan.eta) : null,
      waitDiffMin: split ? minutes(actual.etb, actual.nor) - minutes(plan.etb, plan.eta) : null,
    }
  })
  const matched = rows.filter(r => r.status === 'matched')
  const split = matched.filter(r => r.arrivalDiffMin != null)
  const abs = (key) => matched.map(r => Math.abs(r[key]))
  const mean = (values) => (values.length ? Math.round(values.reduce((s, x) => s + x, 0) / values.length) : null)
  const lastUnberth = matched.reduce((last, r) => (Date.parse(r.actual.etu) > Date.parse(last ?? 0) ? r.actual.etu : last), null)
  return {
    asOf: decision.asOf, selectedSlot: decision.selectedSlot, source: 'dataset_replay',
    caveat: '실적은 당시 스케줄러가 운영한 결과입니다. 이 확정안을 그대로 운영했을 때의 결과가 아닙니다.',
    observableBy: lastUnberth,
    summary: {
      planned: rows.length, matched: matched.length, missing: rows.length - matched.length,
      berthChanged: matched.filter(r => r.berthChanged).length,
      etbMeanAbsMin: mean(abs('etbDiffMin')), etbP90AbsMin: percentile(abs('etbDiffMin'), 0.9),
      etbLate: matched.filter(r => r.etbDiffMin >= LARGE_SHIFT_MIN).length, etbEarly: matched.filter(r => r.etbDiffMin <= -LARGE_SHIFT_MIN).length,
      stayMeanDiffMin: mean(matched.map(r => r.stayDiffMin)), stayLonger: matched.filter(r => r.stayDiffMin >= LARGE_SHIFT_MIN).length,
      // 2시간 이상 늦게 접안한 배를 원인 성분으로 나눈다(같은 배가 둘 다 해당할 수 있다)
      split: split.length,
      lateByArrival: split.filter(r => r.etbDiffMin >= LARGE_SHIFT_MIN && r.arrivalDiffMin >= LARGE_SHIFT_MIN).length,
      lateByWaiting: split.filter(r => r.etbDiffMin >= LARGE_SHIFT_MIN && r.waitDiffMin >= LARGE_SHIFT_MIN).length,
      arrivalMeanDiffMin: mean(split.map(r => r.arrivalDiffMin)), waitMeanDiffMin: mean(split.map(r => r.waitDiffMin)),
    },
    rows,
  }
}
