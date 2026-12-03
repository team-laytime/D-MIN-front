// 12-03 후보 비교 보고서(AGENT-01). 서버가 에이전트 글의 숫자를 계산 결과와 대조해 맞으면 AI 보고서(AGENT), 아니면 규칙 보고서(RULE)를 준다.
//   글 속 숫자는 서버가 fact의 서식 값으로 채운 것이다. 화면은 근거 fact(이름 · 값 · 출처)를 칩으로 붙이기만 한다.
//   상태는 실행(RUN-02)의 agentReport로 따라간다(app.jsx가 SSE로 받음). 상태가 바뀌면 본문을 다시 읽는다.
import { useEffect, useState } from 'react'
import { Callout, Spinner } from '@blueprintjs/core'
import { errorText } from '../lib/api.js'
import { loadAgentReport, toAgentReport } from '../lib/agent.js'
import { Panel } from '../ui/kit.jsx'
import './similar.css'

/** 근거 fact 칩. 마우스를 올리면 fact id와 출처 */
function Facts({ facts }) {
  if (!facts?.length) return null
  return <p className="ab-sources">{facts.map((f) => (
    <span key={f.id} className="chip" title={`${f.id} · ${f.source}`}>{f.label}{f.display ? ` ${f.display}` : ''}</span>
  ))}</p>
}

function Item({ head, text, facts, children }) {
  return <li className="sc-case">
    <p>{head}{head && ' '}{text}</p>
    <Facts facts={facts} />
    {children}
  </li>
}

/** 쓰는 중이면 이 간격으로 본문을 다시 본다(실행 SSE가 끊겼을 때도 끝을 알도록) */
const RECHECK_MS = 10000

export default function AgentReport({ runId, status, stale }) {
  const [state, setState] = useState({ runId: null, data: null, error: null })
  const statusKey = `${runId}:${status?.status ?? ''}:${status?.finishedAt ?? ''}`
  useEffect(() => {
    if (!runId) return
    const ctl = new AbortController()
    let timer
    const load = () => loadAgentReport(runId, ctl.signal)
      .then((res) => {
        if (ctl.signal.aborted) return
        const data = toAgentReport(res)
        setState({ runId, data, error: null })
        if (!data.finished) timer = setTimeout(load, RECHECK_MS)
      })
      .catch((e) => { if (!ctl.signal.aborted) setState({ runId, data: null, error: errorText(e) }) })
    load()
    return () => { ctl.abort(); clearTimeout(timer) }
  }, [runId, statusKey])

  if (!runId) return null
  // 다른 실행의 본문은 보이지 않는다(다시 계산한 뒤 새 실행 본문을 받기 전)
  const { data, error } = state.runId === runId ? state : { data: null, error: null }
  const title = '후보 비교 보고서'
  if (error) {
    return <Callout intent="warning" icon="warning-sign" title={`${title}를 불러오지 못했습니다`}><p className="small">{error}</p></Callout>
  }
  if (!data) return <Panel code="AI-BRIEF" title={title} pad className="sc"><p className="sc-message" role="status"><Spinner size={14} /> 보고서를 불러오는 중입니다.</p></Panel>
  if (!data.finished) {
    return <Panel code="AI-BRIEF" title={title} pad className="sc">
      <p className="sc-message" role="status"><Spinner size={14} /> AI가 계산 결과 · 리스크 · 유사 사례를 조회해 보고서를 쓰고 있습니다. 후보 비교와 확정은 기다리지 않고 할 수 있습니다.</p>
    </Panel>
  }
  const r = data.report
  const rule = data.source === 'RULE'
  const simulated = r?.precedents.some((p) => p.simulated)
  return (
    <Panel code="AI-BRIEF" title={title} pad className="sc"
      actions={<span className="ab-labels">
        {rule && <span className="chip amber">규칙 보고서</span>}
        {data.labels.map((label) => <span key={label} className={`chip ${label === 'AI 작성' ? 'violet' : ''}`}>{label}</span>)}
      </span>}>
      {stale && <p className="small c-amber">계획 조건이 바뀌기 전 후보의 보고서입니다.</p>}
      <p className="sc-sub">
        {rule ? `에이전트 대신 서버 규칙으로 쓴 보고서입니다${data.fallbackText ? ` (${data.fallbackText})` : ''}.`
          : 'AI가 계산 결과 · 리스크 · 유사 사례를 조회해 쓴 설명입니다. 글 속 숫자는 서버가 계산 결과와 대조했습니다.'}
        {' 계산과 확정에는 쓰이지 않습니다.'}
        {data.model && ` 모델 ${data.model.name} · 에이전트 ${data.model.version} · 도구 ${data.toolCalls}회`}
      </p>
      {!r ? <p className="sc-message">보고서를 만들지 못했습니다{data.fallbackText ? `: ${data.fallbackText}` : '.'}</p> : <>
        {r.summary && <><p>{r.summary.text}</p><Facts facts={r.summary.facts} /></>}
        {r.candidates.length > 0 && <ul className="sc-list">{r.candidates.map((c) => (
          <Item key={c.key} head={<b>후보 {c.key}</b>} text={c.headline?.text} facts={c.headline?.facts}>
            {c.points.length > 0 && <ul className="ab-points">{c.points.map((p, i) => <li key={i}>{p.text}<Facts facts={p.facts} /></li>)}</ul>}
          </Item>
        ))}</ul>}
        {r.risks.length > 0 && <>
          <p className="sc-label">리스크</p>
          <ul className="sc-list">{r.risks.map((x, i) => <Item key={`${x.key}:${x.id}:${i}`} head={x.key && <span className="chip">후보 {x.key}</span>} text={x.text} facts={x.facts} />)}</ul>
        </>}
        {r.precedents.length > 0 && <>
          <p className="sc-label">유사 사례</p>
          <ul className="sc-list">{r.precedents.map((x, i) => <Item key={`${x.id}:${i}`} head={x.simulated && <span className="chip amber">모의 사례</span>} text={x.text} facts={x.facts} />)}</ul>
          {simulated && <p className="sc-footnote">모의 사례는 실적을 바탕으로 한 AI 모의 판단이며 현장의 실제 선택이나 정산 결과가 아닙니다.</p>}
        </>}
        {r.checks.length > 0 && <>
          <p className="sc-label">확정 전에 확인할 점</p>
          <ul className="sc-list">{r.checks.map((x, i) => <Item key={i} text={x.text} facts={x.facts} />)}</ul>
        </>}
      </>}
    </Panel>
  )
}
