import { useEffect, useId, useState } from 'react'
import { Button, Checkbox } from '@blueprintjs/core'
import { checksForConstraint, searchPrecedents } from '../lib/precedent.js'
import { precedentConfirmation, precedentQuery, situationQuery } from '../lib/precedentComparison.js'
import { candidateCosts, finite } from '../lib/precedentSituation.js'
import { KIND, SEV } from '../lib/risk.js'
import { money } from '../lib/time.js'
import { Panel } from '../ui/kit.jsx'
import './similar.css'

const DECISION = { select: '모의 선택', hold: '보류', recalculate: '재계산' }
const EMPTY_TEXT = {
  action_unconfirmed: '현재 계획에서 이 조치를 적용할 수 있는지 확인하면 사례를 볼 수 있습니다.',
  no_match: '비교할 수 있는 과거 상황이 없습니다. 현재 조건과 리스크를 직접 확인하십시오.',
  missing_query_context: '검색에 필요한 상황 정보가 부족합니다.',
  situation_index_required: '전체 상황 비교용 사례 데이터가 필요합니다. 개별 조건 검색은 사용할 수 있습니다.',
}
const describeValue = (value, unit) => typeof value === 'number' ? `${value.toLocaleString('ko-KR')}${unit ?? ''}` : value
const extraCost = (row) => row.extraCents == null ? '비교 제외'
  : row.extraCents === 0 ? '최저'
    : `+${money(row.extraCents)}${row.extraPct == null ? ' (비율 산출 불가)' : ` (+${row.extraPct}%)`}`

export function PrecedentCandidates({ candidates, selectedSlot, selectedLabel = '선택', caption }) {
  const rows = candidateCosts(candidates)
  if (!rows.length) return <p>후보 비교 정보 미기록</p>
  return <div className="sc-candidates">
    <div className="sc-table-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table className="dt sc-table">
        <caption>{caption}</caption>
        <thead><tr><th>후보·조건</th><th>예상 체선료</th><th>최저안 대비</th><th>리스크</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.slot} className={row.slot === selectedSlot ? 'sc-selected' : ''}>
          <th scope="row"><b>{row.slot} {row.slot === selectedSlot && <span className="chip">{selectedLabel}</span>}</b>
            <span className="sc-preset">{row.presetLabel ?? row.preset ?? '조건 미기록'}</span>
            {row.appliedPreset && row.appliedPreset !== row.preset && <small>실제 적용: {row.appliedPreset}</small>}
            {row.calculatedSlot && row.calculatedSlot !== row.slot && <small>산출 {row.calculatedSlot}안의 배치</small>}
          </th>
          <td className="num">{finite(row.expectedDemurrageCents) ? money(row.expectedDemurrageCents) : '미산출'}
            {!row.eligible && <small>{row.available ? '제약 미충족 · 비교 제외' : row.status ?? '미산출'}</small>}</td>
          <td className="num">{extraCost(row)}</td>
          <td>{row.riskState !== 'done' ? '미확인' : <>
            <span>{['HIGH', 'MEDIUM', 'LOW'].map((level) => `${SEV[level].text} ${(row.risks ?? []).filter((r) => r.severity === level).length}`).join(' · ')}</span>
            <details><summary>종류·근거</summary><ul className="sc-risk-evidence">{(row.risks ?? []).length
              ? row.risks.map((risk, index) => <li key={index}>{KIND[risk.kind] ?? risk.kind} · {SEV[risk.severity]?.text ?? risk.severity} — {risk.title}</li>)
              : <li>모델이 반환한 리스크 없음</li>}</ul></details>
          </>}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="sc-footnote">표시된 비교 가능 후보 중 최저 기준 · USD · 리스크 건수만으로 안전성을 보장하지 않습니다.</p>
  </div>
}

export default function SimilarCases({ context, reference, onReference, blocked, review }) {
  const reviewedContext = review ? { ...context, situation: review.situation } : context
  const reviewed = context.diagnosisOnly ? review?.diagnostic : review?.bySlot?.[context.selectedSlot]
  const selectId = useId()
  const [resource, setResource] = useState({ status: 'loading', index: null })
  const [choice, setChoice] = useState('')
  const [diagnosis, setDiagnosis] = useState(false)
  const [confirmedOption, setConfirmedOption] = useState(null)
  const option = reviewedContext.options.find((entry) => entry.id === choice)
  const whole = option === undefined
  const intent = diagnosis ? 'diagnosis' : option?.intent
  const confirmation = option ? precedentConfirmation(reviewedContext, option, intent)
    : onReference && !reviewedContext.diagnosisOnly ? '현재 조치의 적용 조건과 변경 권한을 확인했습니다' : null
  const confirmationKey = option?.id ?? 'situation'
  const confirmed = confirmation != null && confirmedOption === confirmationKey
  const runSearch = whole ? reviewed?.search : null
  const loadIndex = !blocked && !runSearch && resource.index === null
  useEffect(() => {
    if (!loadIndex) return
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}data/precedent-index.json`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('사례 데이터 없음')
        const index = await response.json()
        if (![1, 2].includes(index.formatVersion) || !Array.isArray(index.cases)) throw new Error('사례 데이터 형식 오류')
        if (!controller.signal.aborted) setResource({ status: 'ready', index })
      })
      .catch(() => { if (!controller.signal.aborted) setResource({ status: 'unavailable', index: null }) })
    return () => controller.abort()
  }, [loadIndex])

  const currentChecks = blocked ? [] : whole ? reviewed?.checks ?? reviewed?.evidence?.checks ?? [] : checksForConstraint(option.constraint)
  const query = whole ? situationQuery(reviewedContext, confirmed) : precedentQuery(reviewedContext, option, intent, confirmed)
  const result = blocked ? null : runSearch ?? (resource.index ? searchPrecedents(resource.index, query) : null)
  const matches = result?.matches ?? []
  const showRecommendation = !blocked && whole && !context.diagnosisOnly && Boolean(onReference)
  const recommendation = showRecommendation ? review?.recommendation : null
  const recommended = recommendation?.status === 'done' ? context.candidates.find((c) => c.slot === recommendation.slot) : null
  const sourceCase = recommended && review.bySlot?.[recommended.slot]?.search?.matches?.find((card) => card.caseId === recommendation.caseId)
  const unavailable = result?.status === 'unavailable' || (!result && resource.status === 'unavailable')
  const message = blocked ? '후보를 다시 계산한 뒤 사례를 비교할 수 있습니다.'
    : unavailable ? '이 환경에서 사례 데이터가 준비되지 않았습니다.'
      : result ? EMPTY_TEXT[result.status] : '사례를 불러오는 중입니다.'

  return (
    <Panel code="PRECEDENT" title="유사 과거 사례" pad className="sc">
      <p className="sc-sub">비슷한 상황을 찾고 당시 후보와 선택을 비교합니다. 실적 기반 AI 모의 판단이며 현장 선택·정산 결과는 아닙니다.</p>
      {!blocked && runSearch?.status === 'matched' && <p className="sc-footnote">이번 최적화의 고정 입력으로 찾은 사례입니다.</p>}
      {!blocked && <div className="sc-now">
        <label className="sc-label" htmlFor={selectId}>찾을 상황</label>
        <div className="bp6-html-select"><select id={selectId} value={option?.id ?? ''} onChange={(event) => {
          setChoice(event.target.value); setDiagnosis(false); setConfirmedOption(null); onReference?.(null)
        }}>
          <option value="">전체 상황으로 찾기</option>
          {context.options.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select></div>
        <p className="sc-footnote">선박·입항 집중도, 시작 재고, 설비·고정·출하 조건을 비교합니다. 비용과 당시 선택은 검색 순위에 사용하지 않습니다.</p>
        {option?.intent === 'selection' && <Checkbox checked={diagnosis}
          onChange={(event) => { setDiagnosis(event.target.checked); setConfirmedOption(null); onReference?.(null) }}>보류·재계산 근거 보기</Checkbox>}
        {confirmation && <Checkbox checked={confirmed}
          onChange={(event) => { setConfirmedOption(event.target.checked ? confirmationKey : null); onReference?.(null) }}>{confirmation}</Checkbox>}
        {context.candidates?.length > 0 && <details><summary>현재 후보 A·B·C 비교</summary>
          <PrecedentCandidates candidates={context.candidates} selectedSlot={context.selectedSlot} selectedLabel="검토 중" caption="현재 후보" />
        </details>}
      </div>}
      {recommended && sourceCase ? <div className="sc-current-checks" role="status">
        <p><b>LLM 참고 추천: 후보 {recommended.slot}</b> ({recommended.presetLabel}, 예상 체선료 {money(recommended.expectedDemurrageCents)})</p>
        <p><b>LLM 판단:</b> {recommendation.reason}</p>
        {recommendation.tradeoff && <p>
          후보 {recommendation.tradeoff.cheapestSlot}(최저 비교 가능안)보다 {money(recommendation.tradeoff.extraCents)} 더 듭니다.
          {' '}{KIND[recommendation.tradeoff.kind] ?? recommendation.tradeoff.kind} {SEV[recommendation.tradeoff.severity]?.text} 리스크는 {recommendation.tradeoff.before}건에서 {recommendation.tradeoff.after}건으로 줄었습니다.
        </p>}
        <p className="sc-footnote">근거: {sourceCase.asOf.slice(0, 10)} {sourceCase.title} (당시 모의 선택: {sourceCase.selected.slot}안). 최종 결정은 스케줄러가 합니다.</p>
      </div> : recommendation?.status === 'abstained' &&
        <p className="sc-footnote" role="status">추천 보류: {recommendation.reason}</p>}
      {currentChecks.length > 0 && <p className="sc-current-checks"><b>이번 확인</b> {currentChecks.join(' ')}</p>}
      {message && <p className="sc-message" role="status">{message}</p>}
      {matches.length > 0 && (
        <ul className="sc-list">
          {matches.map((card) => {
            const attached = reference?.caseId === card.caseId
            const actionChecks = card.currentChecks.filter((check) => !currentChecks.includes(check))
            const selected = candidateCosts(card.candidates).find((row) => row.slot === card.selected?.slot)
            const allowed = !whole || (!query.diagnosisOnly && card.intent === 'selection'
              && card.requires.every((capability) => query.capabilities[capability] === true))
            return (
              <li className="sc-case" key={card.caseId}>
                <b className="sc-title"><span className="num">{card.asOf.slice(0, 10)}</span> {card.title}</b>
                <p><b>상황의 공통점</b> {card.common.join(', ')}</p>
                <p><b>현재와 차이</b> {card.differences.length ? card.differences.map((diff) => (
                  `${diff.label} ${describeValue(diff.precedent, diff.unit)} → 현재 ${describeValue(diff.current, diff.unit)}`
                )).join(', ') : '비교 항목의 수치가 같습니다.'}</p>
                {card.missing?.length > 0 && <p className="sc-footnote">비교하지 못한 항목: {card.missing.join(' · ')}</p>}
                {card.candidates && <>
                  <PrecedentCandidates candidates={card.candidates} selectedSlot={card.selected?.slot} caption="당시 후보" />
                  {!card.candidateSetComplete && <p>일부 후보 미산출 — 세 안의 선택 비교가 아닌 보류·재계산 참고 사례입니다.</p>}
                </>}
                <p><b>당시 판단</b> {DECISION[card.decision]}{card.selected ? ` ${card.selected.slot}안 (${money(card.selected.expected_demurrage_cents)})` : ''} {card.reasoning}</p>
                {selected && <p><b>선택에 든 추가 비용</b> {extraCost(selected)}</p>}
                <p><b>비용·리스크 판단</b> {card.tradeoff}</p>
                {card.recheck && <p><b>재검토 조건</b> {card.recheck}</p>}
                {actionChecks.length > 0 && <p><b>이번 확인</b> {actionChecks.join(' ')}</p>}
                {onReference && <div>
                  {whole && !allowed && <p className="sc-footnote">{card.intent === 'diagnosis'
                    ? '보류·재계산 참고용이며 현재 후보의 선택 근거로 붙이지 않습니다.'
                    : '이 조치의 현재 적용 가능 여부와 권한을 확인해야 판단 기록에 붙일 수 있습니다.'}</p>}
                  <Button size="small" active={attached} disabled={!attached && !allowed} onClick={() => onReference(attached ? null : {
                    caseId: card.caseId, caseGroupId: card.caseGroupId, title: card.title, asOf: card.asOf, provenance: card.provenance,
                    historicalSelection: card.selected ?? null, sourceEvidence: card.evidence,
                    historicalCandidates: card.candidates ?? [], currentCandidates: candidateCosts(context.candidates),
                    historicalSituation: card.situation ?? null, currentSituation: reviewedContext.situation,
                    tradeoff: card.tradeoff, decision: card.decision, comparisonConstraint: option?.constraint ?? null,
                    retrieval: whole ? 'situation' : 'constraint', capabilities: query.capabilities,
                    currentRiskId: option?.risk?.id ?? null, currentRiskSlot: option?.risk ? option.id.split(':')[0] : null,
                    common: card.common, differences: card.differences, missing: card.missing ?? [], currentChecks: card.currentChecks,
                  })}>{attached ? '참고 취소' : '판단 기록에 참고'}</Button>
                </div>}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
