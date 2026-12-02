// 확정 계획 대비 실적 편차와 Feedback Agent 분석. 사람이 검토(reviewed)한 피드백만 다음 최적화의 에이전트가 참고한다.
import { useCallback, useEffect, useState } from 'react'
import { Button, Callout, Spinner, TextArea } from '@blueprintjs/core'
import { getDecisionRecord, requestFeedback, reviewFeedback, saveDecisionRecord } from '../lib/decisionMemory.js'
import { Panel } from '../ui/kit.jsx'
import './similar.css'

const KIND = { fact: ['확인된 사실', 'green'], estimate: ['추정', 'amber'], unknown: ['미확인', ''] }
const REVIEW = { reviewed: '검토 완료', rejected: '반려' }
const hours = (min) => (min == null ? '-' : `${min > 0 ? '+' : min < 0 ? '−' : ''}${(Math.abs(min) / 60).toFixed(1)}시간`)
const when = (iso) => iso?.slice(0, 16).replace('T', ' ')

function Analysis({ analysis }) {
  if (analysis.status !== 'done') return <p className="sc-message">{analysis.reason ?? `분석을 만들지 못했습니다. ${analysis.error}`}</p>
  const item = (entry, i, kind) => <li className="sc-case" key={i}>
    <p>{kind && <span className={`chip ${KIND[kind][1]}`}>{KIND[kind][0]}</span>} {entry.text}</p>
    <p className="ab-sources">{entry.sources.map((id) => <span key={id} className="chip">{id}</span>)}
      {!entry.verified && <span className="chip amber">확인 필요: {entry.issues.join(' · ')}</span>}</p>
  </li>
  return <>
    <p className="sc-sub">Feedback Agent 분석 · 모델 {analysis.model} · {(analysis.ms / 1000).toFixed(1)}초 · 도구 {analysis.tools.length}회</p>
    <p>{analysis.summary}</p>
    <ul className="sc-list">{analysis.findings.map((f, i) => item(f, i, f.kind))}</ul>
    {analysis.lessons.length > 0 && <>
      <p className="sc-label">다음 판단에서 확인할 점</p>
      <ul className="sc-list">{analysis.lessons.map((l, i) => item(l, i))}</ul>
    </>}
  </>
}

export default function PlanFeedback({ decision, vname, isScheduler, who }) {
  const [state, setState] = useState({ status: 'loading', record: null, error: '' })
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const load = useCallback(async () => {
    try { setState({ status: 'ready', record: await getDecisionRecord(decision.id), error: '' }) }
    catch (e) { setState({ status: e.status === 404 ? 'missing' : 'offline', record: null, error: e.message }) }
  }, [decision.id])
  useEffect(() => {
    // 확정할 때 저장을 보냈지만 실패했을 수 있으므로 없으면 한 번 더 보낸다.
    saveDecisionRecord(decision).catch(() => {}).finally(load)
  }, [decision, load])
  const act = async (label, fn) => {
    setBusy(label)
    try { setState({ status: 'ready', record: await fn(), error: '' }) }
    catch (e) { setState((s) => ({ ...s, error: e.message })) }
    finally { setBusy('') }
  }

  const { record, status, error } = state
  const feedback = record?.feedback
  const deviations = feedback?.deviations
  const reviewed = feedback?.review
  const top = deviations ? deviations.rows.filter((r) => r.status === 'matched')
    .sort((a, b) => Math.abs(b.etbDiffMin) - Math.abs(a.etbDiffMin)).slice(0, 8) : []
  const s = deviations?.summary
  return (
    <Panel code="PLAN-ACTUAL" title="계획 대비 실적 · 피드백" pad className="sc"
      actions={isScheduler && record && !reviewed?.status && <Button size="small" icon="refresh" loading={busy === 'feedback'} disabled={Boolean(busy)}
        onClick={() => act('feedback', () => requestFeedback(decision.id))}>{feedback ? '다시 비교' : '실적과 비교'}</Button>}>
      {status === 'loading' && <p className="sc-message"><Spinner size={14} /> 판단 기록을 불러오는 중입니다.</p>}
      {status === 'offline' && <Callout intent="warning" title="판단 기록 서버에 연결되지 않았습니다">
        <p className="small">이 브라우저에는 기록이 남아 있습니다. 서버가 연결되면 다시 열어 주십시오.</p>
        <Button size="small" onClick={load}>다시 연결</Button>
      </Callout>}
      {status === 'missing' && <Callout intent="warning" title="서버에 저장되지 않은 판단 기록입니다">
        {isScheduler && <Button size="small" loading={busy === 'save'} onClick={() => act('save', async () => { await saveDecisionRecord(decision); return getDecisionRecord(decision.id) })}>서버에 저장</Button>}
      </Callout>}
      {record && !feedback && <p className="sc-message">실적(실제 접안·이안 기록)이 확보되면 「실적과 비교」로 계획과의 차이와 원인 분석을 만듭니다.</p>}
      {busy === 'feedback' && <p className="sc-message" role="status"><Spinner size={14} /> 실적과 비교하고 원인을 분석하는 중입니다.</p>}
      {deviations && <>
        <p className="sc-footnote">{deviations.caveat} 실적 확인 시각 {when(deviations.observableBy) ?? '-'} (UTC)</p>
        <p><b>맞춘 선박</b> {s.matched}/{s.planned}척{s.missing ? ` (실적 없음 ${s.missing}척)` : ''} · <b>선석 변경</b> {s.berthChanged}척 ·
          <b> 접안 시각 차이</b> 평균 {hours(s.etbMeanAbsMin).replace('+', '')}, 상위 10% {hours(s.etbP90AbsMin).replace('+', '')} ·
          <b> 2시간 이상</b> 늦음 {s.etbLate}척, 이름 {s.etbEarly}척 · <b>체류 시간</b> 평균 {hours(s.stayMeanDiffMin)}</p>
        {s.split > 0 && <p className="small"><b>늦게 접안한 이유</b> 늦게 도착(NOR 기준) {s.lateByArrival}척, 도착 뒤 더 대기 {s.lateByWaiting}척
          · 도착 차이 평균 {hours(s.arrivalMeanDiffMin)}, 대기 차이 평균 {hours(s.waitMeanDiffMin)} ({s.split}척 기준)</p>}
        {top.length > 0 && <div className="sc-table-scroll"><table className="dt sc-table">
          <caption>접안 시각 차이가 큰 선박</caption>
          <thead><tr><th>별칭</th><th>선박</th><th>선석 (계획 → 실제)</th><th>접안</th><th>도착</th><th>대기</th><th>이안</th><th>체류</th></tr></thead>
          <tbody>{top.map((r) => <tr key={r.vid}>
            <td>{r.alias}</td><td>{vname(r.vid)}</td>
            <td className={r.berthChanged ? 'c-amber' : ''}>{r.plan.berth} → {r.actual.berth}</td>
            <td className="num">{hours(r.etbDiffMin)}</td><td className="num">{hours(r.arrivalDiffMin)}</td><td className="num">{hours(r.waitDiffMin)}</td>
            <td className="num">{hours(r.etuDiffMin)}</td><td className="num">{hours(r.stayDiffMin)}</td>
          </tr>)}</tbody>
        </table></div>}
        <Analysis analysis={feedback.analysis} />
        {reviewed?.status
          ? <p className="sc-footnote"><b>{REVIEW[reviewed.status]}</b> · {reviewed.who} · {when(reviewed.at)}{reviewed.note ? ` · ${reviewed.note}` : ''}
            {reviewed.status === 'reviewed' && ' · 실적 확인 시각 이후 기준 시각의 최적화부터 에이전트가 참고합니다.'}</p>
          : isScheduler && <div className="risk-reason-field">
            <label htmlFor="feedback-note">검토 의견 (선택)</label>
            <TextArea id="feedback-note" fill rows={2} value={note} onChange={(e) => setNote(e.currentTarget.value)} placeholder="분석에서 맞는 점과 틀린 점" />
            <div className="risk-buttons">
              <Button size="small" intent="primary" disabled={Boolean(busy)} onClick={() => act('review', () => reviewFeedback(decision.id, { status: 'reviewed', who, note: note.trim() }))}>검토 완료 (에이전트가 참고)</Button>
              <Button size="small" disabled={Boolean(busy)} onClick={() => act('review', () => reviewFeedback(decision.id, { status: 'rejected', who, note: note.trim() }))}>반려</Button>
            </div>
          </div>}
      </>}
      {error && status === 'ready' && <p className="small c-red" role="alert">{error}</p>}
    </Panel>
  )
}
