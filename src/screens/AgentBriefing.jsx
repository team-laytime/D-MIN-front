// Review Agent가 쓴 후보 브리핑. 출처 ID와 금액은 서버가 도구 응답과 대조해 verified·issues로 알려 준다.
import { Callout } from '@blueprintjs/core'
import { Panel } from '../ui/kit.jsx'
import './similar.css'

const sourceLabel = (id) => {
  const [kind, rest] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
  if (kind === 'candidate') return `후보 ${rest}`
  if (kind === 'risk') return `리스크 ${rest.replace('/', ' ')}`
  if (kind === 'compare') return `${rest.replace('-', '↔')} 비교`
  if (kind === 'case') return `사례 ${rest}`
  if (kind === 'check') return `확인 ${rest.replace('/', ' ')}`
  if (kind === 'memory') return `과거 판단 ${rest.slice(0, 8)}`
  if (kind === 'change') return `후보 ${rest} 재통보 영향`
  return id
}

function Item({ item }) {
  return <li className="sc-case">
    <p>{item.text}</p>
    <p className="ab-sources">{item.sources.map((id) => <span key={id} className="chip">{sourceLabel(id)}</span>)}
      {!item.verified && <span className="chip amber">확인 필요: {item.issues.join(' · ')}</span>}</p>
  </li>
}

export default function AgentBriefing({ briefing }) {
  if (!briefing) return null
  if (briefing.status !== 'done') {
    return <Callout intent="none" icon="info-sign" title="AI 후보 브리핑">
      <p className="small">{briefing.reason ?? `브리핑을 만들지 못했습니다. ${briefing.error}`}</p>
    </Callout>
  }
  const { summary, summaryIssues, points, checks, unknowns, model, ms, tools } = briefing
  return (
    <Panel code="AI-BRIEF" title="AI 후보 브리핑" pad className="sc">
      <p className="sc-sub">AI가 계산 결과, 리스크와 유사 사례를 조회해 쓴 설명입니다. 계산과 확정에는 쓰이지 않습니다.
        {` 모델 ${model} · ${(ms / 1000).toFixed(1)}초 · 도구 ${tools.length}회`}</p>
      <p>{summary}</p>
      {summaryIssues.length > 0 && <p><span className="chip amber">확인 필요: {summaryIssues.join(' · ')}</span></p>}
      {points.length > 0 && <ul className="sc-list">{points.map((item, i) => <Item key={i} item={item} />)}</ul>}
      {checks.length > 0 && <>
        <p className="sc-label">확정 전에 확인할 점</p>
        <ul className="sc-list">{checks.map((item, i) => <Item key={i} item={item} />)}</ul>
      </>}
      {unknowns.length > 0 && <p className="sc-footnote">확인하지 못한 내용: {unknowns.join(' · ')}</p>}
    </Panel>
  )
}
