// 12-03 판단 피드백: 확정한 판단을 실적과 비교하고 검토한다(서버 decision_feedback, 에이전트 통합 계약 §4.3).
//   왼쪽은 검토 대기 피드백과 서버 확정 이력(GET /decisions의 확정), 오른쪽은 고른 확정의 비교 · 분석 · 검토.
//   확정 화면의 「실적과 비교」로 오면 그 확정을 연다(app.jsx openFeedback).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Callout, Spinner } from '@blueprintjs/core'
import { errorText } from '../lib/api.js'
import { FEEDBACK_STATUS, loadConfirmedDecisions, loadPendingFeedback } from '../lib/agent.js'
import { kstText } from '../lib/serverPlan.js'
import { money } from '../lib/time.js'
import { activePlan, useWorkspace } from '../lib/workspace.js'
import { useApp } from '../state/app.jsx'
import { Panel, Screen } from '../ui/kit.jsx'
import PlanFeedback from './PlanFeedback.jsx'
import './similar.css'

export default function Feedback() {
  const { isScheduler, feedbackDecisionId, setFeedbackDecisionId } = useApp()
  useWorkspace()
  const [lists, setLists] = useState({ status: 'loading', decisions: [], pending: [], error: '' })
  const load = useCallback(async (signal) => {
    try {
      const [decisions, pending] = await Promise.all([loadConfirmedDecisions(signal), loadPendingFeedback(signal)])
      if (!signal?.aborted) setLists({ status: 'ready', decisions, pending, error: '' })
    } catch (e) {
      if (!signal?.aborted && e.name !== 'AbortError') setLists((l) => ({ ...l, status: 'error', error: errorText(e) }))
    }
  }, [])
  useEffect(() => {
    const ctl = new AbortController()
    load(ctl.signal)
    return () => ctl.abort()
  }, [load])

  const pendingIds = useMemo(() => new Set(lists.pending.map((f) => f.decisionId)), [lists.pending])
  // 처음 고를 확정: 확정 화면에서 넘어온 것 → 적용 중인 확정 → 검토 대기 첫 건 → 최근 확정
  const selected = feedbackDecisionId ?? activePlan()?.serverDecisionId ?? lists.pending[0]?.decisionId ?? lists.decisions[0]?.id ?? null
  const pick = (id) => setFeedbackDecisionId(id)

  return (
    <Screen tab="feedback" title="판단 피드백"
      desc="확정한 판단을 실제 접안 기록과 비교하고 원인 분석을 검토합니다. 검토 완료한 피드백만 다음 계산의 에이전트가 참고합니다."
      actions={<Button icon="refresh" onClick={() => load()} disabled={lists.status === 'loading'}>목록 새로 고침</Button>}>
      <div className="fb-grid">
        <div className="stack">
          <Panel code="FB-PENDING" title={`검토 대기 ${lists.pending.length}건`} className="sc" pad>
            {lists.status === 'loading' && <p className="sc-message" role="status"><Spinner size={14} /> 불러오는 중입니다.</p>}
            {lists.status === 'error' && <Callout intent="warning" title="목록을 불러오지 못했습니다"><p className="small">{lists.error}</p></Callout>}
            {lists.status === 'ready' && !lists.pending.length && <p className="sc-message">검토할 피드백이 없습니다.</p>}
            {lists.pending.length > 0 && <ul className="sc-list fb-list">{lists.pending.map((f) => (
              <li key={f.decisionId} className={f.decisionId === selected ? 'on' : ''}>
                <button type="button" onClick={() => pick(f.decisionId)}>
                  <b>확정 #{f.decisionId}</b> · 후보 {f.selectedSlot ?? '-'}
                  <small>기준 시각 {kstText(f.asOf) || '-'} · 실적 확인 {kstText(f.observableBy) || '-'}{f.analysisSource === 'NONE' ? ' · 분석 없음' : ''}</small>
                </button>
              </li>
            ))}</ul>}
          </Panel>
          <Panel code="DECISIONS" title="확정 이력" className="sc" pad>
            {lists.status === 'ready' && !lists.decisions.length && <p className="sc-message">서버에 확정한 판단이 없습니다. 후보 비교 · 확정에서 먼저 확정하십시오.</p>}
            {lists.decisions.length > 0 && <ul className="sc-list fb-list">{lists.decisions.map((d) => (
              <li key={d.id} className={d.id === selected ? 'on' : ''}>
                <button type="button" onClick={() => pick(d.id)}>
                  <b>v{d.planNo ?? '-'} · 후보 {d.candidateKey}</b>{d.presetLabel ? ` (${d.presetLabel})` : ''}
                  {pendingIds.has(d.id) && <span className={`chip ${FEEDBACK_STATUS.PENDING_REVIEW[1]}`}>{FEEDBACK_STATUS.PENDING_REVIEW[0]}</span>}
                  <small>#{d.id} · {kstText(d.at) || '-'} · {d.actor?.name ?? '-'}{d.totalDemurrageCents != null ? ` · ${money(d.totalDemurrageCents)}` : ''}</small>
                </button>
              </li>
            ))}</ul>}
          </Panel>
        </div>
        <div className="stack">
          {selected != null
            ? <PlanFeedback key={selected} decisionId={selected} isScheduler={isScheduler} onChanged={() => load()} />
            : lists.status === 'ready' && <Callout icon="info-sign">비교할 확정을 왼쪽에서 고르십시오.</Callout>}
        </div>
      </div>
    </Screen>
  )
}
