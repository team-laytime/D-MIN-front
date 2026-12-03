// 12-03 확정 판단의 계획 대비 실적 · Feedback Agent 분석 · 스케줄러 검토(서버 decision_feedback, 에이전트 통합 계약 §4.3).
//   「실적과 비교」를 누르면 서버가 확정 계획과 실제 접안 기록의 편차를 계산하고 에이전트에게 원인 분석을 맡긴다(분석이 실패해도 편차는 저장).
//   검토 완료(REVIEWED)한 피드백과 확인 표시한 교훈만 다음 계산의 에이전트가 참고한다(실적 확인 시각 이후 기준 시각부터).
import { useCallback, useEffect, useState } from 'react'
import { Button, Callout, Checkbox, Spinner, TextArea } from '@blueprintjs/core'
import { errorText } from '../lib/api.js'
import { CAUSE_KIND, FEEDBACK_STATUS, absHours, actualsMissing, causesByKind, fallbackText, getFeedback, requestFeedback, reviewFeedback, reviewerName, signedHours, topDeviations } from '../lib/agent.js'
import { kstText } from '../lib/serverPlan.js'
import { logActivity } from '../lib/workspace.js'
import { Panel } from '../ui/kit.jsx'
import './similar.css'

const TOP = 10

function Summary({ s }) {
  if (!s) return null
  return <>
    <p><b>맞춘 선박</b> <span className="num">{s.matched ?? '-'}/{s.planned ?? '-'}</span>척 · <b>선석 변경</b> <span className="num">{s.berthChanged ?? 0}</span>척 ·
      <b> 접안 시각 차이</b> 평균 <span className="num">{absHours(s.etbMeanAbsMin)}</span>, 상위 10% <span className="num">{absHours(s.etbP90AbsMin)}</span></p>
    <p><b>2시간 이상</b> 늦은 접안 <span className="num">{s.etbLate2h ?? 0}</span>척 · 이른 접안 <span className="num">{s.etbEarly2h ?? 0}</span>척 · 체류 2시간 이상 늘어남 <span className="num">{s.stayLonger2h ?? 0}</span>척</p>
    <p className="small"><b>접안 차이 나누기</b> 도착(NOR · 실제 도착 대 계획 ETA) 평균 <span className="num">{signedHours(s.arrivalMeanMin)}</span> · 대기 평균 <span className="num">{signedHours(s.waitMeanMin)}</span></p>
  </>
}

function Vessels({ vessels }) {
  const [all, setAll] = useState(false)
  const rows = all ? topDeviations(vessels, Infinity) : topDeviations(vessels, TOP)
  if (!rows.length) return null
  return <div className="sc-table-scroll">
    <table className="dt sc-table">
      <caption>접안 시각 차이가 큰 선박{!all && vessels.length > TOP ? ` (${TOP}척 / 전체 ${vessels.length}척)` : ''}</caption>
      <thead><tr><th>선박</th><th>선석 (계획 → 실제)</th><th className="r">접안</th><th className="r">도착</th><th className="r">대기</th><th className="r">체류</th></tr></thead>
      <tbody>{rows.map((v) => {
        const moved = v.actualBerth != null && v.plannedBerth !== v.actualBerth
        return <tr key={v.vesselId}>
          <td className="strong" title={v.vesselId}>{v.name ?? v.vesselId}</td>
          <td className={moved ? 'c-amber' : ''}>{v.plannedBerth ?? '-'} → {v.actualBerth ?? '-'}</td>
          <td className="num r">{signedHours(v.etbDiffMin)}</td><td className="num r">{signedHours(v.arrivalDiffMin)}</td>
          <td className="num r">{signedHours(v.waitDiffMin)}</td><td className="num r">{signedHours(v.stayDiffMin)}</td>
        </tr>
      })}</tbody>
    </table>
    {vessels.length > TOP && <Button size="small" variant="minimal" onClick={() => setAll((x) => !x)}>{all ? `${TOP}척만 보기` : `전체 ${vessels.length}척 보기`}</Button>}
  </div>
}

/** 원인(종류별) · 교훈(확인 체크) · 불확실성 */
function Analysis({ fb, verified, setVerified, canReview }) {
  const a = fb.analysis
  if (!a) {
    return <p className="sc-message">원인 분석이 없습니다{fb.analysisError ? `: ${fallbackText(fb.analysisError)}` : '.'} 편차는 그대로 검토할 수 있습니다.</p>
  }
  return <>
    <p className="sc-sub">Feedback Agent 분석{a.model ? ` · 모델 ${a.model}` : ''}. 사실 · 추정을 나눠 썼고, 검토 전에는 다음 판단에 쓰이지 않습니다.</p>
    {causesByKind(a.causes).map((g) => <div key={g.kind}>
      <p className="sc-label"><span className={`chip ${CAUSE_KIND[g.kind][1]}`}>{CAUSE_KIND[g.kind][0]}</span> {g.items.length}건</p>
      <ul className="sc-list">{g.items.map((c, i) => <li key={i} className="sc-case"><p>{c.text}</p></li>)}</ul>
    </div>)}
    {a.lessons?.length > 0 && <>
      <p className="sc-label">다음 판단에서 확인할 점 {canReview && <span className="small muted">(맞는 교훈만 체크하면 그것만 에이전트가 참고합니다)</span>}</p>
      <ul className="sc-list">{a.lessons.map((l, i) => <li key={i} className="sc-case fb-lesson">
        <Checkbox checked={verified.includes(i)} disabled={!canReview} label={l.text}
          onChange={(e) => { const on = e.currentTarget.checked; setVerified((v) => (on ? [...v, i] : v.filter((x) => x !== i))) }} />
      </li>)}</ul>
    </>}
    {a.uncertainty && <p className="sc-footnote">불확실성: {a.uncertainty}</p>}
  </>
}

/**
 * decisionId: 서버 확정 id(DECISION-01 응답 id · 확정 일정 decisionId). onChanged(feedback): 비교 · 검토 뒤(목록 새로 고침)
 */
export default function PlanFeedback({ decisionId, isScheduler, onChanged }) {
  const [state, setState] = useState({ id: null, status: 'loading', fb: null, error: '' })
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const [verified, setVerified] = useState([])
  const show = useCallback((fb) => {
    setState({ id: decisionId, status: 'ready', fb, error: '' })
    setVerified((fb?.analysis?.lessons ?? []).flatMap((l, i) => (l.verified ? [i] : [])))
    setNote(fb?.review?.note ?? '')
  }, [decisionId])
  useEffect(() => {
    const ctl = new AbortController()
    setState({ id: decisionId, status: 'loading', fb: null, error: '' })
    getFeedback(decisionId, ctl.signal).then(show)
      .catch((e) => { if (!ctl.signal.aborted) setState({ id: decisionId, status: 'error', fb: null, error: errorText(e) }) })
    return () => ctl.abort()
  }, [decisionId, show])

  const act = async (label, fn, done) => {
    setBusy(label)
    try {
      const fb = await fn()
      show(fb)
      done?.(fb)
      onChanged?.(fb)
    } catch (e) {
      setState((s) => ({ ...s, error: actualsMissing(e) ? '아직 실적(실제 접안 · 이안 기록)이 없어 비교할 수 없습니다. 확정한 배가 모두 이안한 뒤에 다시 비교하십시오.' : errorText(e) }))
    } finally { setBusy('') }
  }
  const compare = () => act('feedback', () => requestFeedback(decisionId, crypto.randomUUID()),
    () => logActivity('피드백', '실적과 비교', `확정 #${decisionId}`))
  const review = (status) => act(status, () => reviewFeedback(decisionId, { status, note, verifiedLessons: verified }),
    () => logActivity('피드백', status === 'REVIEWED' ? '피드백 검토 완료' : '피드백 반려', `확정 #${decisionId}`, note.trim()))

  const { status, fb, error } = state.id === decisionId ? state : { status: 'loading', fb: null, error: '' }
  const canReview = isScheduler && fb?.status === 'PENDING_REVIEW'
  const [statusText, statusTone] = FEEDBACK_STATUS[fb?.status] ?? [fb?.status, '']
  return (
    <Panel code="PLAN-ACTUAL" title={`계획 대비 실적 · 피드백 (확정 #${decisionId})`} pad className="sc"
      actions={<>
        {fb && <span className={`chip ${statusTone}`}>{statusText}</span>}
        {isScheduler && status === 'ready' && !fb && <Button size="small" intent="primary" icon="comparison" loading={busy === 'feedback'} disabled={Boolean(busy)} onClick={compare}>실적과 비교</Button>}
      </>}>
      {status === 'loading' && <p className="sc-message" role="status"><Spinner size={14} /> 피드백을 불러오는 중입니다.</p>}
      {status === 'error' && <Callout intent="warning" title="피드백을 불러오지 못했습니다"><p className="small">{error}</p></Callout>}
      {status === 'ready' && !fb && <p className="sc-message">아직 실적과 비교하지 않았습니다. 「실적과 비교」를 누르면 확정 계획과 실제 접안 · 이안 기록의 차이를 계산하고 AI가 원인을 분석합니다(1분 정도).</p>}
      {busy === 'feedback' && <p className="sc-message" role="status"><Spinner size={14} /> 실적과 비교하고 원인을 분석하는 중입니다.</p>}
      {fb && <>
        <p className="sc-footnote">기준 시각 {kstText(fb.asOf) || '-'} · 후보 {fb.selectedSlot ?? '-'} · 실행 {fb.runId ?? '-'} · 실적 확인 시각 {kstText(fb.observableBy) || '-'}</p>
        <Summary s={fb.deviations?.summary} />
        <Vessels vessels={fb.deviations?.vessels ?? []} />
        <Analysis fb={fb} verified={verified} setVerified={setVerified} canReview={canReview} />
        {fb.status !== 'PENDING_REVIEW' && fb.review
          ? <p className="sc-footnote"><b>{statusText}</b> · {reviewerName(fb.review.reviewer)} · {kstText(fb.review.reviewedAt) || '-'}{fb.review.note ? ` · ${fb.review.note}` : ''}
            {fb.status === 'REVIEWED' && ' · 실적 확인 시각 이후 기준 시각의 계산부터 에이전트가 참고합니다.'}</p>
          : canReview && <div className="risk-reason-field">
            <label htmlFor={`feedback-note-${decisionId}`}>검토 의견 (선택)</label>
            <TextArea id={`feedback-note-${decisionId}`} fill rows={2} value={note} onChange={(e) => setNote(e.currentTarget.value)} placeholder="분석에서 맞는 점과 틀린 점" />
            <div className="risk-buttons">
              <Button size="small" intent="primary" loading={busy === 'REVIEWED'} disabled={Boolean(busy)} onClick={() => review('REVIEWED')}>검토 완료 (에이전트가 참고)</Button>
              <Button size="small" loading={busy === 'REJECTED'} disabled={Boolean(busy)} onClick={() => review('REJECTED')}>반려</Button>
            </div>
          </div>}
      </>}
      {error && status === 'ready' && <p className="small c-red" role="alert">{error}</p>}
    </Panel>
  )
}
