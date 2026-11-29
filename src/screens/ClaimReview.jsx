// 체선료 지불 담당: 청구 한 건 검토 · 협상. 요약 + 볼 것 · 청구 줄 · 고친 기록 · 시나리오 · 의견서.
// 데이터는 가짜 API 층(lib/demurrageApi.js)만 부른다. 고치기는 서버가 원래 추출 + 고치기 목록 전체로 다시 계산한 결과를 받아 그대로 그린다(화면은 누적 상태를 들고 있지 않음).
// 원문 인용(quote)은 이 화면에만 보인다. 로그 · 분석 도구로 보내지 않는다.
// 계약 조건은 계약 담당 화면 저장소에서 선박명으로 읽는다(목업 연결 — 서버가 붙으면 run에 서버가 넣어 준다).
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Alert, Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, HTMLSelect, Icon, InputGroup, NonIdealState, SegmentedControl, Spinner } from '@blueprintjs/core'
import { Marked } from 'marked'
import { useApp } from '../state/app.jsx'
import { applyEdits, chooseForm, finishReview, getItems, getRun, listClaims, listReceipts, listScenarios, receive, runScenario, saveScenario, voidLast, workflowAction } from '../lib/demurrageApi.js'
import { ACTIONS, DOC_KIND, STAGE, STAGE_FLOW, EDIT_ERROR, FINDING, RECEIPT_ERROR, REQUIRED_DOCS, ITEM_KIND, NEGO, PERCENTS, RATE_FACTORS, RATIOS, STATUS, FORM_KIND, hoursText, isFormMemory, lastLive, isGuess, lineId, NEGO_REASON, negoKey, reasonText, timeText, usd } from '../lib/demurrage.js'
import { choicesOf, pickClaim, setChoices, useDemurrage } from '../state/useDemurrage.js'
import { contractTermsOf, useContract } from '../state/useContract.js'
import { fmtValue } from '../lib/contract.js'
import { Panel, Screen, Stats, St } from '../ui/kit.jsx'
import './demurrage.css'

// 의견서 마크다운: 섞여 온 HTML은 실행하지 않고 글자로, 링크 · 그림은 글자만
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const md = new Marked({ renderer: { html: ({ text }) => esc(text), link({ tokens }) { return this.parser.parseInline(tokens) }, image: ({ text }) => esc(text) } })

const FIELD = {
  start: '시작', end: '종료', hours: '시간(h)', counted_ratio: '산입 비율', rate_factor: '요율 적용 비율', hours_counted: '산입 시간(h)', description: '설명', percent: '공제 %', kind: '종류',
  laytime_start: '기산 시각', laytime_end: '종료 시각', used_h: '사용 시간(h)', allowance_h: '허용 시간(h)', over_h: '체선 시간(h)', billed_h: '청구 시간(h)', rate_per_day_cents: '체선료율(USD/일)', amount_cents: '청구액(USD)',
}
const TYPE = { start: 'time', end: 'time', laytime_start: 'time', laytime_end: 'time', counted_ratio: 'ratio', rate_factor: 'rate', percent: 'percent', kind: 'kind', description: 'text', rate_per_day_cents: 'usd', amount_cents: 'usd' }
const OPTIONS = { ratio: RATIOS.map((v) => [String(v), `${v * 100}%`]), rate: RATE_FACTORS.map((v) => [String(v), `${v * 100}%`]), percent: PERCENTS.map((v) => [String(v), `${v}%`]), kind: [['deduction', '공제'], ['addition', '가산']] }
const OP = { set_line: '행 수정', add_line: '행 추가', delete_line: '행 삭제', set_total: '합계 수정', confirm: '확인', set_item: '공제 행 수정', add_item: '공제 행 추가', delete_item: '공제 행 삭제', set_gross: '총 기간 수정' }
const SOURCE = { rule: '자동', llm: 'AI', human: '직접 입력', merged: '자동 + AI', form: '양식 기억' } // 표 칸이 좁아 짧게(자동 판독 · AI 판독)
const sourceText = (s) => (s ? SOURCE[s] ?? (s.startsWith('human') ? '직접 입력' : s) : '—')
const LINE_EDIT = ['start', 'end', 'hours', 'counted_ratio', 'rate_factor', 'hours_counted', 'description']
const ITEM_EDIT = ['kind', 'start', 'end', 'hours', 'percent', 'rate_factor', 'description']
const TOTALS = ['laytime_start', 'laytime_end', 'used_h', 'allowance_h', 'over_h', 'billed_h', 'rate_per_day_cents', 'amount_cents']

const toForm = (type, v, tz) => (v == null ? '' : type === 'time' ? timeText(v, tz) : type === 'usd' ? (v / 100).toFixed(2) : String(v))
function fromForm(type, s) {
  if (type === 'time' || type === 'text' || type === 'kind') return s
  if (s.trim() === '') return NaN // 빈 칸은 서버가 bad value로 거절
  return type === 'usd' ? Math.round(Number(s) * 100) : Number(s)
}
function valText(field, v, tz) {
  if (v == null || v === '') return '—'
  if ((field === 'counted_ratio' || field === 'rate_factor') && typeof v === 'number') return `${v * 100}%`
  if (Array.isArray(v)) return v.length ? v.map(reasonText).join(', ') : '—'
  if (typeof v === 'object') return [v.description, v.start && `${timeText(v.start, tz)}~`, v.hours != null && hoursText(v.hours)].filter(Boolean).join(' ')
  // 사람이 넣은 시각은 넣은 글자 그대로(틀린 형식도 브라우저가 멋대로 읽지 않게)
  if (TYPE[field] === 'time') return /\+09:00$/.test(v) ? timeText(v) : `${v} (입력)`
  if (TYPE[field] === 'usd') return usd(v)
  return String(v)
}

/** 시각 칸: KST, 항구가 다른 시간대면 아래에 현지 시각 */
function When({ iso, tz }) {
  return <div className="dm-when"><div className="num">{timeText(iso).slice(5)}</div>{tz !== 'Asia/Seoul' && <div className="faint tiny">현지 <span className="num">{timeText(iso, tz).slice(5)}</span></div>}</div>
}

export default function ClaimReview() {
  const { role, go } = useApp()
  const { pick, rev, tick } = useDemurrage()
  const [receipts, setReceipts] = useState([])
  const [claims, setClaims] = useState(null)
  const [res, setRes] = useState({ loading: true })
  const [items, setItems] = useState([])
  const [view, setView] = useState('items')
  const [focus, setFocus] = useState(null)
  const [rejected, setRejected] = useState([])
  const [scen, setScen] = useState(null)
  const [retry, setRetry] = useState(0)
  const choices = choicesOf(pick)

  useEffect(() => { listClaims().then(setClaims, () => setClaims([])) }, [rev])
  useEffect(() => {
    if (!pick) return undefined
    let live = true
    setRes({ loading: true }); setItems([]); setFocus(null); setRejected([]); setScen(null)
    Promise.all([getRun(pick), getItems(pick)]).then(([data, it]) => { if (live) { setRes({ data }); setItems(it) } }, (e) => live && setRes({ error: e.message }))
    listReceipts().then((r) => live && setReceipts(r))
    return () => { live = false }
  }, [pick, rev, retry])
  // 가짜 서버가 바뀌면(서류 「추출 중」이 끝남 등) 보던 자리를 지킨 채 조용히 다시 불러온다
  useEffect(() => {
    if (!tick) return undefined
    let live = true
    listClaims().then((c) => live && setClaims(c))
    listReceipts().then((r) => live && setReceipts(r))
    if (pick) Promise.all([getRun(pick), getItems(pick)]).then(([data, it]) => { if (live) { setRes((r) => (r.data ? { data } : r)); setItems(it) } }, () => {})
    return () => { live = false }
  }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = res.data
  useEffect(() => {
    if (!run || run.archived || run.claim_id !== pick) return undefined // 청구를 바꾼 직후엔 아직 앞 청구의 run이라 건너뜀
    let live = true
    runScenario(pick, choices).then((s) => live && setScen(s))
    return () => { live = false }
  }, [run, pick, choices])
  // 볼 것에서 줄로 옮겨 가면 그 줄이 보이게
  useEffect(() => { if (focus?.id && view === 'lines') document.getElementById(`dm-row-${focus.id}`)?.scrollIntoView({ block: 'center' }) }, [focus, view])

  // 볼 것마다 원문 자리: 서버 items는 쟁점에 줄이 없어 reconcile.findings의 line_nos로 찾는다
  const targets = useMemo(() => {
    const lines = run?.extract?.claim_lines ?? []
    return items.map((it) => {
      // 근거 없는 모델 값 막기(서버 항목엔 id가 없다) → 그 줄로 이어서 거기서 확인 · 고치기
      const nc = it.kind === 'blocker' && /^not confirmed: line (\d+): /.exec(it.reason)
      if (nc) { const l = lines.find((x) => x.line_no === Number(nc[1])); return l ? { ...it, id: l.id, page: l.page, quote: l.quote } : it }
      if (it.kind !== 'finding' || it.id) return it
      const no = (run.reconcile.findings ?? []).find((f) => f.type === it.reason)?.line_nos?.[0]
      const l = lines.find((x) => x.line_no === no)
      return l ? { ...it, id: lineId(l), page: l.page, quote: l.quote } : it
    })
  }, [items, run])
  const edited = useMemo(() => new Set((run?.edits_log ?? []).filter((e) => e.applied && e.op !== 'confirm').map((e) => (e.op === 'set_gross' ? 'gross' : e.to?.id && e.op.startsWith('add') ? e.to.id : e.id))), [run])

  const apply = async (edits) => {
    if (!edits.length) return
    const { run: next, results } = await applyEdits(pick, edits, role.name)
    setRes({ data: next })
    setItems(await getItems(pick))
    setRejected(results.filter((r) => !r.applied))
  }
  const openItem = (it) => {
    setFocus(it)
    const ex = run.extract
    const rows = !ex ? [] : ex.deduction_form ? ['gross', ...ex.deduction_form.items.map((i) => i.id), ...ex.claim_lines.map((l) => l.id)] : ex.claim_lines.map((l) => l.id)
    if (it.id && rows.includes(it.id)) setView('lines')
  }

  const picker = claims?.length > 0 && (
    <>
      <HTMLSelect size="small" value={pick ?? ''} onChange={(e) => pickClaim(e.target.value || null)} aria-label="청구 선택" className="dm-picker">
        {!pick && <option value="">청구 선택</option>}
        {/* 목록과 같은 순서(진행 중 → 보류 → 완료)를 묶음으로 */}
        {[['진행 중', (c) => !['on_hold', 'paid'].includes(c.stage)], ['보류', (c) => c.stage === 'on_hold'], ['완료', (c) => c.stage === 'paid']].map(([g, ok]) => {
          const xs = claims.filter(ok)
          return xs.length > 0 && <optgroup key={g} label={`${g} ${xs.length}건`}>{xs.map((c) => <option key={c.claim_id} value={c.claim_id}>{`${c.claim_id} · ${c.vessel} · ${STAGE[c.stage].label}`}</option>)}</optgroup>
        })}
      </HTMLSelect>
      <Button size="small" icon="arrow-left" text="청구 목록" onClick={() => go('claims')} />
    </>
  )

  let body
  if (!pick) body = <NonIdealState icon="search-text" title="검토할 청구를 선택하세요" description="청구 목록에서 행을 누르거나 위에서 선택합니다." action={<Button intent="primary" text="청구 목록으로" onClick={() => go('claims')} />} />
  else if (res.loading) body = <div className="dm-state"><Spinner size={24} /><span className="faint">청구를 불러오는 중</span></div>
  else if (res.error) body = <Callout intent="danger" icon="error" title="청구를 불러오지 못했습니다">{res.error} <Button size="small" text="다시 불러오기" onClick={() => setRetry((n) => n + 1)} /></Callout>
  else if (run.archived) body = <ArchivedView run={run} />
  else {
    const ex = run.extract
    const tz = ex?.port_tz ?? 'Asia/Seoul'
    const views = [
      { value: 'items', label: `검토 항목 ${items.length}` },
      { value: 'lines', label: ex?.deduction_form ? '총 기간 · 공제 내역' : '청구 내역' },
      { value: 'edits', label: `수정 이력 ${run.edits_log.length}` },
      { value: 'scenario', label: '시나리오' },
      { value: 'opinion', label: '의견서' },
    ]
    body = (
      <div className="dm-page">
        <Summary run={run} scen={scen} />
        <WorkflowPanel run={run} scen={scen} by={role.name} onDone={(next) => setRes({ data: next })} />
        <Background key={run.claim_id} run={run} receipts={receipts.filter((r) => r.claimId === run.claim_id)} by={role.name}
          onFormDone={async (next) => { setRes({ data: next }); setItems(await getItems(pick)); setFocus(null); setRejected([]) }} />
        <div className="dm-views"><SegmentedControl size="small" value={view} onValueChange={setView} options={views} /></div>
        {rejected.length > 0 && (view === 'lines' || view === 'items') && (
          <Callout intent="warning" icon="warning-sign" title={`수정 ${rejected.length}건이 거절되었습니다`} className="dm-callout">
            <ul className="dm-list">{rejected.map((r, i) => <li key={i}>{OP[r.op] ?? r.op} {r.id ?? r.to?.id ?? ''} {FIELD[r.field] ?? ''}: {EDIT_ERROR[r.error] ?? r.error}</li>)}</ul>
            <Button size="small" variant="minimal" text="수정 이력 보기" onClick={() => setView('edits')} />
          </Callout>
        )}
        {view === 'items' && (
          <div className="dm-split">
            <ItemsPanel items={targets} focus={focus} onPick={openItem} onFocus={setFocus} />
            <SourcePanel run={run} focus={focus} />
          </div>
        )}
        {view === 'lines' && !ex && <NonIdealState icon="document" title="판독 결과가 없습니다" description="대조 전에 막혀 청구서를 판독하지 않았습니다. 막힌 이유를 먼저 해결해 주세요." />}
        {view === 'lines' && ex && (
          <>
            <div className="dm-split">
              <div className="dm-col">
                {ex.deduction_form
                  ? <DeductionPanel run={run} edited={edited} focusId={focus?.id} onFocus={(r) => setFocus({ id: r.id })} apply={apply} />
                  : <LinesPanel run={run} edited={edited} focusId={focus?.id} onFocus={(r) => setFocus({ id: r.id })} apply={apply} />}
              </div>
              <SourcePanel run={run} focus={focus} />
            </div>
            <TotalsPanel ex={ex} tz={tz} edited={run.edits_log} apply={apply} />
          </>
        )}
        {view === 'edits' && <EditsPanel log={run.edits_log} tz={tz} />}
        {view === 'scenario' && <ScenarioPanel run={run} scen={scen} pick={pick} choices={choices} by={role.name} rev={rev} />}
        {view === 'opinion' && (
          <Panel code="OPINION" title="의견서 미리보기" desc="선주에게 보낼 의견서 초안입니다. 수정한 값은 서버가 다시 계산하면 반영됩니다" pad>
            {/* 마크다운은 html · 링크 · 그림을 글자로 바꿔 렌더한다(위 md) */}
            <div className="dm-md" dangerouslySetInnerHTML={{ __html: md.parse(run.opinion_md || '_의견서가 없습니다._', { async: false }) }} />
          </Panel>
        )}
      </div>
    )
  }

  return (
    <Screen tab="claim" title="청구 검토" desc="선주 청구를 우리 계산(SOF · 용선계약)과 대조하고 예상 지급액을 정합니다. 시연용 합성 청구입니다." actions={picker}>
      {body}
    </Screen>
  )
}

function Summary({ run, scen }) {
  const rc = run.reconcile
  // 대조 불가 결과에는 claimed · recalculated · findings 칸이 없다
  const c = rc.claimed ?? {}
  const r = rc.recalculated ?? {}
  const tz = run.extract?.port_tz ?? 'Asia/Seoul'
  const blocked = run.pipeline.blockers.length > 0 || rc.status === 'ERROR'
  const guesses = run.pipeline.blockers.filter((b) => b.startsWith('not confirmed: ')).length
  const blank = (v) => (blocked ? '—' : v)
  return (
    <>
      <Panel code="CLAIM" title={`${run.claim_id} · ${run.vessel}`} desc={[run.owner, `${run.extract?.port ?? '항구 미상'} (${tz})`, `접수 ${timeText(run.received_at)}`,
        !blocked && r.laytime_expiry && `허용 시간 만료 ${timeText(r.laytime_expiry).slice(5)} KST${tz !== 'Asia/Seoul' ? `(현지 ${timeText(r.laytime_expiry, tz).slice(5)})` : ''}`].filter(Boolean).join(' · ')}
        actions={<><span className="chip">SYNTHETIC</span><span title={rc.status}><St tone={STATUS[rc.status].tone}>{STATUS[rc.status].label}</St></span></>}>
        {blocked && (
          <Callout intent="danger" icon="error" title="대조할 수 없어 금액을 표시하지 않습니다" className="dm-callout">
            {run.pipeline.blockers.length > 0
              ? <ul className="dm-list">{run.pipeline.blockers.map((b) => <li key={b}>{reasonText(b)}</li>)}</ul>
              : <p className="tiny">대조를 막는 이유는 해결됐습니다. 시연용 화면은 다시 대조하지 않아 금액이 비어 있습니다(서버가 연결되면 다시 계산할 때 대조합니다).</p>}
            {guesses > 0 && <p className="tiny">모델이 근거 없이 채운 값이 {guesses}건 있습니다. 청구 내역에서 그 행의 「값 확인」이나 「값 수정」으로만 풀립니다. 설명만 수정하거나 문서 단위로 확인해서는 풀리지 않습니다.</p>}
          </Callout>
        )}
        <Stats className="dm-sum" items={[
          { label: '선주 청구액', value: blank(usd(c.amount_cents)), sub: blocked ? '대조 불가' : `사용 ${hoursText(c.used_h)} · 체선 ${hoursText(c.over_h)}` },
          { label: '재계산 금액', value: blank(usd(r.amount_cents)), sub: blocked ? '대조 불가' : `사용 ${hoursText(r.used_h)} · 체선 ${hoursText(r.over_h)}`, tone: 'accent' },
          { label: '선택한 시나리오', value: blank(scen ? usd(scen.amount_cents) : '…'), sub: blocked ? '대조 불가' : `수용 ${scen?.choices.concede.length ?? 0} · 감액 주장 ${scen?.choices.claim_nego.length ?? 0}`, tone: 'green' },
          { label: '차액(청구 − 재계산)', value: blank(usd(rc.total_diff_cents)), sub: blocked ? '대조 불가' : `쟁점 ${(rc.findings ?? []).length}건` },
        ]} />
      </Panel>
    </>
  )
}

// 양식: 엔진이 문서 내용(발행 회사 줄 · 표 머리 · 합계 라벨)으로 맞춘 양식. 검토 시작 전에 확인하고, 틀리면 다른 양식 · 새 양식으로 다시 추출한다.
// 검토를 끝내면 서버가 그 고친 기록으로 양식 기억을 배운다(record_review). 화면에는 form_id · 점수 · 문서 수만 — 지문은 서버 안에만.
const NEW = 'new' // 엔진 form_memory.NEW_FORM: 맞추지 않고 양식 기억 없이 다시 추출
function FormBar({ run, by, onDone }) {
  const [ask, setAsk] = useState(null) // { to }: 양식을 바꾸기 전 확인
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const f = run.extract?.form
  if (!f) return null
  const chosen = f.score == null // 사람이 고른 양식(엔진은 고른 경우 score null, 후보는 그대로 준다)
  const fin = run.finished
  const docs = f.id ? (run.form_docs?.[f.id] ?? 0) - (fin?.form_id === f.id ? 1 : 0) : 0 // 지난 문서: 이 청구를 끝냈으면 그 1건은 뺀다
  const used = Object.entries(f.memory_used.reduce((m, [k]) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {}))
  const label = (id) => (id && id !== NEW ? `양식 ${id}` : '새 양식')
  const go = async () => {
    const a = ask
    setAsk(null); setBusy(true); setErr(null)
    try { onDone((await chooseForm(run.claim_id, a.to)).run) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const pickForm = (v) => {
    const to = v
    if (to === (f.id ?? NEW)) return
    if (run.edits_log.length) setAsk({ to }); else { setAsk(null); setBusy(true); chooseForm(run.claim_id, to).then((r) => onDone(r.run)).finally(() => setBusy(false)) }
  }
  return (
    <div className="dm-form">
      <span className="dm-form-main">
        <St tone={f.id ? 'ok' : 'warn'}>{label(f.id)}</St>
        <span className="tiny">
          {f.id ? (chosen ? '직접 선택한 양식' : <>지난 문서 <span className="num">{docs}</span>건과 같은 양식 · 일치 <span className="num">{f.score.toFixed(2)}</span></>)
            : chosen ? '직접 선택 — 양식 기억 없이 판독' : '처음 보는 양식 — 양식 기억 없이 판독'}
          {used.length > 0 && <span className="c-amber"> · 양식 기억 사용: {used.map(([k, n]) => `${FORM_KIND[k] ?? k} ${n}곳`).join(', ')}</span>}
        </span>
        <HTMLSelect size="small" value={f.id ?? NEW} disabled={busy} onChange={(e) => pickForm(e.target.value)} aria-label="양식 바꾸기"
          options={[...f.candidates.map(([id, sc]) => ({ value: id, label: `${id} · 일치 ${sc.toFixed(2)}` })),
            ...(f.id && !f.candidates.some(([id]) => id === f.id) ? [{ value: f.id, label: f.id }] : []), { value: NEW, label: '새 양식' }]} />
        {busy && <span className="faint tiny"><Spinner size={12} /> 처리 중</span>}
      </span>
      {err && <span className="c-red tiny">{err}</span>}
      <Alert isOpen={!!ask} intent="warning" icon="warning-sign" cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel
        confirmButtonText="삭제하고 다시 판독" onConfirm={go} onCancel={() => setAsk(null)}>
        {ask && <p>{label(ask.to)}(으)로 다시 판독합니다. 양식이 바뀌면 행 번호가 달라져 지금까지의 수정 이력 {run.edits_log.length}건은 삭제됩니다.</p>}
      </Alert>
    </div>
  )
}

// 서류 · 양식 · 계약 조건: 검토의 배경 정보라 한 줄 요약으로 접어 두고 누르면 펼친다(빠진 서류나 계약 조건이 없으면 처음부터 펼침)
function Background({ run, receipts, by, onFormDone }) {
  const missing = REQUIRED_DOCS.filter((k) => !run.documents.some((d) => d.kind === k))
  const [open, setOpen] = useState(missing.length > 0 || !run.cp_terms)
  const f = run.extract?.form
  const cp = run.cp_terms
  const parts = [
    missing.length ? <span className="c-red">{missing.map((k) => DOC_KIND[k]).join(' · ')} 미접수</span> : <span className="c-green">서류 완비</span>,
    f && <span>{f.id ? `양식 ${f.id}` : '새 양식'}</span>,
    cp ? <span>{cp.cp_form ?? 'C/P'} · 체선료율 <span className="num">{cpText(cp.demurrage_rate_per_day, 'rate')}</span></span> : <span className="c-amber">계약 조건 없음</span>,
  ].filter(Boolean)
  return (
    <div className="dm-bg">
      <button type="button" className="dm-bg-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Icon icon={open ? 'chevron-down' : 'chevron-right'} size={14} />
        <b>서류 · 양식 · 계약 조건</b>
        <span className="dm-bg-sum tiny">{parts.map((x, i) => <Fragment key={i}>{i > 0 && <span className="faint"> · </span>}{x}</Fragment>)}</span>
        <span className="faint tiny dm-bg-toggle">{open ? '접기' : '자세히'}</span>
      </button>
      {open && (
        <div className="dm-bg-body">
          <FormBar run={run} by={by} onDone={onFormDone} />
          <div className="dm-two">
            <DocsPanel run={run} receipts={receipts} by={by} />
            <ContractPanel run={run} />
          </div>
        </div>
      )}
    </div>
  )
}

// 지난 청구(완료 · 보류 · 오래된 협상): 목업에는 요약만 있어 읽기 전용으로 금액 · 쟁점 · 처리 기록을 보인다
const PAST_ACTION = { receive: '접수', hold: '보류', agree: '합의', pay: '지급 기록' }
function ArchivedView({ run }) {
  const saved = run.agreed_cents != null ? run.claimed_cents - run.agreed_cents : null
  return (
    <div className="dm-page">
      <Panel code="CLAIM" title={`${run.claim_id} · ${run.vessel ?? '선박 미상'}`} desc={[run.owner, run.port, `접수 ${timeText(run.received_at)}`].filter(Boolean).join(' · ')}
        actions={<><span className="chip">SYNTHETIC</span><St tone={STAGE[run.stage].tone}>{STAGE[run.stage].label}</St></>}>
        <Callout icon="archive" className="dm-callout">지난 청구는 요약만 볼 수 있습니다. 시연용 목업에는 이 청구의 청구 내역 · 시나리오 · 의견서 원본이 없습니다(서버가 연결되면 보관된 검토 결과를 엽니다).</Callout>
        <Stats className="dm-sum" items={[
          { label: '선주 청구액', value: usd(run.claimed_cents), sub: STATUS[run.status]?.label ?? '' },
          { label: '재계산 금액', value: usd(run.recalculated_cents), sub: `차액 ${usd(run.claimed_cents - run.recalculated_cents)}` },
          { label: '합의액', value: usd(run.agreed_cents), sub: run.agreed_at ? `합의일 ${timeText(run.agreed_at).slice(0, 10)}` : '합의 전', tone: 'accent' },
          { label: '협상 절감액', value: usd(saved), sub: saved != null && run.claimed_cents ? `청구액 대비 ${Math.round((saved / run.claimed_cents) * 1000) / 10}%` : '합의 전', tone: 'green' },
          { label: '지급액', value: usd(run.paid_cents), sub: run.paid_at ? `지급일 ${timeText(run.paid_at).slice(0, 10)}` : '지급 전' },
        ]} />
      </Panel>
      <div className="dm-two">
        <Panel code="FINDINGS" title="쟁점" desc="대조에서 찾은 선주 계산과 다른 곳">
          {!run.issues?.length ? <p className="faint dm-pad">쟁점이 없습니다.</p> : <ul className="dm-list dm-pad">{run.issues.map((k) => <li key={k}>{FINDING[k] ?? k}</li>)}</ul>}
        </Panel>
        <Panel code="STAGE" title="처리 기록">
          <table className="dt dm-stage-log">
            <colgroup><col className="dm-c-at" /><col className="dm-c-act" /><col /><col className="dm-c-amt" /></colgroup>
            <thead><tr><th>일시</th><th>처리</th><th>메모</th><th className="r">금액</th></tr></thead>
            <tbody>{[...run.events].reverse().map((e, i) => (
              <tr key={i}><td className="num">{timeText(e.at).slice(0, 10)}</td><td>{PAST_ACTION[e.action] ?? e.action}</td><td className="tiny">{e.note ?? ''}</td><td className="r num">{e.amount_cents != null ? usd(e.amount_cents) : '—'}</td></tr>
            ))}</tbody>
          </table>
        </Panel>
      </div>
    </div>
  )
}

// 처리 상태: 접수 → 검토 중 → 협상 중 → 합의 → 지급 완료(+ 보류). 대조 결과와 따로 사람이 진행하는 단계이고, 기록은 덧붙이기만 한다(서버 저장).
// 「선주에게 의견 보냄」은 검토를 끝낸 뒤(양식 줄의 「검토 끝내기」)에만. 금액 기본값: 제안 = 선택한 시나리오 예상 지급액, 역제안 = 청구액, 합의 = 마지막 역제안 · 제안, 지급 = 합의액.
function WorkflowPanel({ run, scen, by, onDone }) {
  const w = run.workflow
  const [act, setAct] = useState(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const claimed = run.reconcile.claimed?.amount_cents ?? run.extract?.claim_totals?.amount_cents ?? null
  const suggest = { offer: scen?.amount_cents ?? w.offer_cents, counter: w.counter_cents ?? claimed, agree: w.counter_cents ?? w.offer_cents, pay: w.agreed_cents }
  // 검토 끝내기(= 양식 기억 기록 record_review)도 여기서: 검토 중이거나, 끝낸 뒤 수정 · 양식이 바뀌었을 때
  const fin = run.finished
  const stale = fin && (fin.stale || fin.edits !== run.edits_log.length)
  const reviewDone = fin && !stale
  const blocked = run.pipeline.blockers.length > 0 || !run.extract
  const showFinish = run.extract && ((w.stage === 'reviewing' && !reviewDone) || stale)
  const [askFinish, setAskFinish] = useState(false)
  const formLabel = run.extract?.form?.id ? `양식 ${run.extract.form.id}` : '새 양식'
  const finish = async () => {
    setAskFinish(false); setBusy(true); setErr(null)
    try { await finishReview(run.claim_id, by); onDone(await getRun(run.claim_id)) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const why = (k) => (k === 'offer' && w.stage === 'reviewing' && !reviewDone ? '먼저 「검토 끝내기」를 해 주세요' : null)
  const allowed = Object.entries(ACTIONS).filter(([, a]) => a.from.includes(w.stage))
  const open = (k) => { setAct(k); setNote(''); setErr(null); setAmount(suggest[k] != null ? (suggest[k] / 100).toFixed(2) : '') }
  // 금액 입력: 쉼표 · 띄어쓰기는 빼고 읽는다(1,000 → 1000). 청구액보다 크거나 지급액이 합의액과 다르면 경고만(막지 않음)
  const parsed = amount.trim() === '' ? NaN : Number(amount.replace(/[,\s]/g, ''))
  const amountOk = Number.isFinite(parsed) && parsed >= 0
  const cents = amountOk ? Math.round(parsed * 100) : null
  const warn = !act || !ACTIONS[act].amount || amount.trim() === '' ? null
    : !amountOk ? '숫자로 넣어 주세요(쉼표는 괜찮습니다)'
      : act === 'pay' && w.agreed_cents != null && cents !== w.agreed_cents ? `합의액 ${usd(w.agreed_cents)}과 다릅니다. 맞는지 확인해 주세요`
        : ['offer', 'agree', 'pay'].includes(act) && claimed != null && cents > claimed ? `청구액 ${usd(claimed)}보다 큽니다. 맞는지 확인해 주세요` : null
  // 기록 정정: 마지막 기록을 지우지 않고 「기록 취소」 줄을 덧붙인다(사유 필수)
  const live = lastLive(w.events)
  const [voiding, setVoiding] = useState(false)
  const [voidNote, setVoidNote] = useState('')
  const doVoid = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try { onDone(await voidLast(run.claim_id, voidNote, by)); setVoiding(false); setVoidNote('') } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const voided = new Set(w.events.filter((e) => e.action === 'void').map((e) => e.ref))
  const labelOf = (e) => ACTIONS[e.action]?.label ?? (e.action === 'void' ? '기록 취소' : e.action)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      onDone(await workflowAction(run.claim_id, act, { amount_cents: ACTIONS[act].amount ? cents : undefined, note: note.trim() || undefined }, by))
      setAct(null)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const at = STAGE_FLOW.indexOf(w.stage === 'on_hold' ? w.before : w.stage)
  const money = [['우리 제안액', w.offer_cents], ['선주 역제안액', w.counter_cents], ['합의액', w.agreed_cents], ['지급액', w.paid_cents]].filter(([, v]) => v != null)
  return (
    <Panel code="STAGE" title="처리 상태" desc="대조 결과와 따로, 담당자가 진행하는 단계입니다. 기록은 지우지 않고 쌓입니다">
      <div className="dm-stage-row">
        <ol className="dm-stage" aria-label="처리 단계">
          {STAGE_FLOW.map((k, i) => <li key={k} className={i < at ? 'done' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{STAGE[k].label}</li>)}
        </ol>
        {w.stage === 'on_hold' && <St tone="bad">보류 중</St>}
        {money.map(([l, v]) => <span key={l} className="tiny">{l} <b className="num">{usd(v)}</b></span>)}
      </div>
      <div className="dm-stage-acts">
        {showFinish && <Button size="small" intent="primary" icon="tick-circle" text={fin ? '다시 끝내기' : '검토 끝내기'} disabled={busy || blocked}
          title={blocked ? '대조를 막는 이유를 먼저 해결해 주세요' : '수정 이력으로 양식 기억을 갱신하고 검토를 마칩니다'} onClick={() => setAskFinish(true)} />}
        {allowed.map(([k, a]) => <Button key={k} size="small" intent={k === 'hold' ? 'none' : 'primary'} variant={k === 'hold' ? 'minimal' : act === k ? 'solid' : 'outlined'}
          text={a.label} disabled={busy || !!why(k)} title={why(k) ?? undefined} onClick={() => open(k)} />)}
        {allowed.some(([k]) => why(k)) && <span className="faint tiny">{why('offer')}</span>}
        {fin && <span className="tiny dm-stage-fin">검토 끝냄 <span className="num">{timeText(fin.at).slice(5)}</span> · {fin.by} → 양식 {fin.form_id}{stale && <span className="c-amber"> · 끝낸 뒤 바뀐 것 있음</span>}</span>}
        {!act && err && <span className="c-red tiny">{err}</span>}
      </div>
      <Alert isOpen={askFinish} intent="primary" icon="tick-circle" cancelButtonText="취소" confirmButtonText="검토 끝내기" canEscapeKeyCancel canOutsideClickCancel onConfirm={finish} onCancel={() => setAskFinish(false)}>
        <p>검토를 끝냅니다. 이 청구의 수정 이력 {run.edits_log.length}건으로 {formLabel} 기억을 갱신합니다{run.extract?.form?.id ? '' : '(새 양식 번호를 받습니다)'}. 다시 끝내면 앞 기록을 바꿔 넣습니다.</p>
      </Alert>
      {act && (
        <form className="dm-stage-form" onSubmit={submit}>
          {ACTIONS[act].amount && (
            <FormGroup label={`${ACTIONS[act].amount}(USD)`} labelFor="dm-wf-amount" inline>
              <InputGroup id="dm-wf-amount" className="num" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus inputMode="decimal" aria-describedby={warn ? 'dm-wf-warn' : undefined} />
            </FormGroup>
          )}
          {warn && <span id="dm-wf-warn" className={`tiny ${amountOk ? 'c-amber' : 'c-red'}`} role="status">{warn}</span>}
          <FormGroup label={ACTIONS[act].note ? '사유' : '메모(선택)'} labelFor="dm-wf-note" inline>
            <InputGroup id="dm-wf-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={act === 'counter' ? '예) 선주 메일 회신' : ''} autoFocus={!ACTIONS[act].amount} />
          </FormGroup>
          <Button size="small" intent="primary" type="submit" text={`${ACTIONS[act].label} 기록`} loading={busy}
            disabled={(ACTIONS[act].amount && !amountOk) || (ACTIONS[act].note && !note.trim())} />
          <Button size="small" variant="minimal" text="취소" onClick={() => setAct(null)} />
          {err && <span className="c-red tiny">{err}</span>}
        </form>
      )}
      {voiding && (
        <form className="dm-stage-form" onSubmit={doVoid}>
          <span className="tiny">「{labelOf(w.events[live])}」 기록을 취소합니다. 기록은 지우지 않고 취소 줄이 남습니다.</span>
          <FormGroup label="취소 사유" labelFor="dm-wf-void" inline>
            <InputGroup id="dm-wf-void" value={voidNote} onChange={(e) => setVoidNote(e.target.value)} placeholder="예) 합의액 잘못 입력" autoFocus />
          </FormGroup>
          <Button size="small" intent="danger" type="submit" text="기록 취소" loading={busy} disabled={!voidNote.trim()} />
          <Button size="small" variant="minimal" text="닫기" onClick={() => setVoiding(false)} />
          {err && <span className="c-red tiny">{err}</span>}
        </form>
      )}
      {w.events.length > 0 && (
        <table className="dt dm-stage-log">
          <colgroup><col className="dm-c-at" /><col className="dm-c-by" /><col className="dm-c-act" /><col /><col className="dm-c-amt" /><col className="dm-c-fix" /></colgroup>
          <thead><tr><th>일시</th><th>담당자</th><th>처리</th><th>메모</th><th className="r">금액</th><th aria-label="정정" /></tr></thead>
          <tbody>{w.events.map((e, idx) => ({ e, idx })).reverse().map(({ e, idx }) => (
            <tr key={idx} className={voided.has(idx) ? 'dm-voided' : ''}>
              <td className="num">{timeText(e.at).slice(5)}</td><td>{e.by}</td>
              <td>{labelOf(e)}{voided.has(idx) && <span className="faint tiny"> (취소됨)</span>}</td>
              <td className="tiny">{e.action === 'void' ? `「${labelOf(w.events[e.ref])}」 취소 · ${e.note}` : e.note ?? ''}</td>
              <td className="r num">{e.amount_cents != null ? usd(e.amount_cents) : '—'}</td>
              <td className="dm-acts">{idx === live && !act && <Button size="small" variant="minimal" text="취소" title="이 기록을 취소하고 앞 단계로 되돌립니다" onClick={() => { setVoiding(true); setVoidNote(''); setErr(null) }} disabled={busy} />}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </Panel>
  )
}

// 받은 서류: 검토에 필요한 서류(청구서 · laytime 계산서 · SOF · NOR)가 다 왔는지. 빠진 것은 그 자리에서 올린다.
function DocsPanel({ run, receipts, by }) {
  const kinds = [...REQUIRED_DOCS, ...Object.keys(DOC_KIND).filter((k) => !REQUIRED_DOCS.includes(k) && run.documents.some((d) => d.kind === k))]
  const missing = REQUIRED_DOCS.filter((k) => !run.documents.some((d) => d.kind === k))
  const upload = (kind, list) => list.length && receive([...list].map((f) => ({ name: f.name, size: f.size })), by, { claimId: run.claim_id, kind })
  const errors = receipts.filter((r) => r.status === 'error')
  return (
    <Panel code="DOCS" title="구비 서류" desc={missing.length ? `${missing.map((k) => DOC_KIND[k]).join(' · ')}이(가) 없어 대조하지 못할 수 있습니다` : '검토에 필요한 서류가 모두 있습니다'}>
      <ul className="dm-docs">
        {kinds.map((k) => {
          const got = run.documents.filter((d) => d.kind === k)
          const busy = receipts.some((r) => r.status === 'extracting' && r.kind === k)
          return (
            <li key={k}>
              <St tone={got.length ? 'ok' : busy ? 'live' : 'bad'}>{DOC_KIND[k]}</St>
              <span className="dm-doc-main">
                {got.length ? got.map((d) => <span key={d.name} className="tiny"><span className="dm-name-in">{d.name}</span> <span className="faint">· {d.by ?? '—'} · <span className="num">{timeText(d.at).slice(5)}</span></span></span>)
                  : <span className={`tiny ${busy ? '' : 'c-red'}`}>{busy ? '판독 중' : '미접수'}</span>}
              </span>
              {!got.length && !busy && (
                <label className="dm-up bp6-button bp6-small">
                  <input type="file" accept=".pdf,.eml,.txt" className="dm-file" aria-label={`${DOC_KIND[k]} 올리기`} onChange={(e) => { upload(k, e.target.files); e.target.value = '' }} />
                  올리기
                </label>
              )}
            </li>
          )
        })}
      </ul>
      {errors.length > 0 && <p className="dm-pad c-red tiny">{errors.map((r) => `${r.name}: ${RECEIPT_ERROR[r.error] ?? r.error}`).join(' · ')}</p>}
    </Panel>
  )
}

// 계약 조건: 이 청구를 계산할 때 서버가 쓴 용선계약 조건(run.cp_terms). 계약 담당 화면에 같은 배의 C/P가 있으면 그 상태도 함께(목업 연결).
const CP = [
  ['cp_form', 'C/P 양식'], ['laytime_terms', '정박시간 조건'], ['laytime_load_h', '선적 허용시간', 'h'], ['laytime_discharge_h', '양하 허용시간', 'h'],
  ['demurrage_rate_per_day', '체선료율', 'rate'], ['nor_notice_h', 'NOR 통지 후 기산', 'h'], ['bad_weather_half', '악천후 절반 산입', 'bool'],
  ['anchorage_to_berth_counts', '정박지 → 선석 이동 산입', 'bool'], ['berth_shift_counts', '선석 이동(Shifting) 산입', 'bool'], ['laytime_end_rule', '정박시간 종료'],
]
const CP_CODE = { HOSES_OFF: '호스 분리 시' } // 엔진 코드값 → 화면 문구
const cpText = (v, f) => (v == null ? '—' : f === 'h' ? `${v} h` : f === 'bool' ? (v ? '예' : '아니오') : f === 'rate' ? `${usd(Math.round(v * 100))} /일` : CP_CODE[v] ?? String(v))
function ContractPanel({ run }) {
  const link = contractTermsOf(useContract(), run.vessel)
  const cp = run.cp_terms
  const claimRate = run.extract?.claim_totals?.rate_per_day_cents
  const linkLine = link
    ? <>계약 담당 화면 C/P <span className="num">{link.cps.join(' · ')}</span> · {link.left ? <span className="c-amber">검토 남은 항목 {link.left}개</span> : '검토 완료'}</>
    : '계약 담당 화면에는 이 배의 C/P가 아직 없습니다.'
  return (
    <Panel code="C/P" title="계약 조건" desc="이 청구 계산에 쓴 용선계약 조건">
      {!cp ? <p className="dm-pad tiny"><St tone="warn">계약 조건 없음</St> 이 청구와 연결된 용선계약 조건이 없습니다.</p> : (
        <dl className="dm-terms-grid">{CP.filter(([k]) => cp[k] != null).map(([k, label, f]) => {
          const differ = k === 'demurrage_rate_per_day' && claimRate != null && Math.round(cp[k] * 100) !== claimRate
          return (
            <div key={k}>
              <dt className="faint tiny">{label}</dt>
              <dd>{cpText(cp[k], f)}{differ && <span className="c-amber tiny"> · 청구서 {usd(claimRate)} /일과 다름</span>}</dd>
            </div>
          )
        })}</dl>
      )}
      <p className="dm-pad faint tiny">{linkLine}</p>
    </Panel>
  )
}

function ItemsPanel({ items, focus, onPick, onFocus }) {
  return (
    <Panel code="ITEMS" title="검토 항목" desc="중요한 순서입니다. 누르면 해당 행으로 이동합니다">
      {!items.length ? <NonIdealState icon="tick-circle" title="검토할 항목이 없습니다" description="모든 행을 확인했고 쟁점도 없습니다." />
        : (
          <ul className="dm-items">
            {items.map((it, i) => (
              <li key={i}>
                <button type="button" className={`dm-item ${focus === it ? 'on' : ''} ${isGuess(it.reason) ? 'guess' : ''}`} onClick={() => onPick(it)} onFocus={() => onFocus(it)}>
                  <span className={`chip ${it.kind === 'blocker' ? 'red' : it.kind === 'finding' ? 'accent' : 'amber'}`}>{ITEM_KIND[it.kind]}</span>
                  <span className="dm-item-main">
                    <span>{reasonText(it.reason)}</span>
                    <span className="faint tiny">{[it.id && `행 ${it.id}`, it.page && `${it.page}쪽`, it.hours != null && hoursText(it.hours)].filter(Boolean).join(' · ')}</span>
                  </span>
                  {it.amount_impact_cents != null && <span className="num c-accent">{usd(it.amount_impact_cents)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
    </Panel>
  )
}

// 원문 위치: 목업은 문서 미리보기 자리 + 인용 글. 진짜 서버가 붙으면 쪽 이미지를 받아 그린다.
function SourcePanel({ run, focus }) {
  const ex = run.extract
  const ded = ex?.deduction_form
  const row = !focus?.id || !ex ? null
    : ded && focus.id === 'gross' ? ded.gross
      : (ded?.items.find((i) => i.id === focus.id) ?? ex.claim_lines.find((l) => l.id === focus.id))
  const src = row ?? focus
  const file = run.documents.find((d) => d.kind === 'invoice')?.name ?? '청구서'
  return (
    <Panel code="SOURCE" title="원문 근거" className="dm-source">
      {!focus ? <p className="faint dm-pad">검토 항목이나 행을 누르면 원문 근거가 여기에 표시됩니다.</p>
        : !src?.quote ? <p className="faint dm-pad">{focus.reason ? `${reasonText(focus.reason)} — ` : ''}원문에서 표시할 위치가 없습니다.</p>
          : (
            <div className="dm-pad dm-src">
              <div className="dm-src-head"><b className="num">{file}</b><span>{src.page}쪽</span>{focus.reason && <span className="c-amber">{reasonText(focus.reason)}</span>}</div>
              <div className="dm-doc" aria-label="문서 미리보기 자리">
                <div className="dm-doc-mark">SYNTHETIC 문서 미리보기 · {src.page}쪽</div>
                <div className="dm-doc-bar" /><div className="dm-doc-bar short" />
                <div className="dm-doc-hit">{src.quote}</div>
                <div className="dm-doc-bar" /><div className="dm-doc-bar" /><div className="dm-doc-bar short" />
              </div>
              <blockquote className="dm-quote">{src.quote}</blockquote>
              {src.review?.some(isGuess) && <p className="c-red tiny">모델 추정 — 확인 필요: 이 원문에는 산입 비율 · 산입 시간 근거가 없습니다. 원본을 보고 청구 내역에서 「값 확인」이나 「값 수정」을 해 주세요.</p>}
              <p className="faint tiny">원문 인용은 권한 있는 이 화면에만 보이고, 로그 · 분석 도구로 보내지 않습니다.</p>
            </div>
          )}
    </Panel>
  )
}

function Checks({ checks }) {
  const C = [['lines_ok', '행 계산'], ['continuity_ok', '시간 연속'], ['required_ok', '필수 항목'], ['totals_ok', '합계 일치']]
  return <span className="dm-checks">{C.map(([k, l]) => <St key={k} tone={checks[k] ? 'ok' : 'warn'}>{l}</St>)}</span>
}

function Rv({ row }) {
  if (row.confirmed) return <span className="c-green tiny">확인 완료</span>
  if (!row.review?.length) return <span className="faint">—</span>
  return <span className="dm-rv">{row.review.map((x) => <span key={x} className="c-amber tiny">{reasonText(x)}</span>)}</span>
}

function useEditor(apply, tz) {
  const [spec, setSpec] = useState(null)
  const [del, setDel] = useState(null)
  const dialog = spec && <EditDialog spec={spec} tz={tz} onClose={() => setSpec(null)} onSubmit={async (changed, reason) => { await apply(spec.make(changed, reason)); setSpec(null) }} />
  const alert = (
    <Alert isOpen={!!del} intent="danger" icon="trash" confirmButtonText="삭제" cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel
      onConfirm={() => { apply([del.edit]); setDel(null) }} onCancel={() => setDel(null)}>
      {del && <p>{del.label}을(를) 삭제합니다. 원래 판독 결과는 그대로 남고, 삭제도 수정 이력에 남습니다.</p>}
    </Alert>
  )
  return { edit: setSpec, remove: setDel, ui: <>{dialog}{alert}</> }
}
const withReason = (e, reason) => (reason ? { ...e, reason } : e)
const sets = (op, id) => (changed, reason) => changed.map((c) => withReason({ op, ...(id ? { id } : {}), field: c.field, from: c.from, to: c.to }, reason))
const adds = (op, id) => (changed, reason) => [withReason({ op, to: { id, ...Object.fromEntries(changed.map((c) => [c.field, c.to])) } }, reason)]
const nextId = (rows, p) => `${p}${Math.max(0, ...rows.filter((r) => r.id.startsWith(p)).map((r) => Number(r.id.slice(p.length)) || 0)) + 1}`

function LinesPanel({ run, edited, focusId, onFocus, apply }) {
  const ex = run.extract
  const tz = ex.port_tz
  const ed = useEditor(apply, tz)
  return (
    <Panel code="LINES" title="청구 내역" desc={`시각은 KST${tz !== 'Asia/Seoul' ? `, 아래는 현지 시각(${tz})` : ''}`}
      actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="행 추가" onClick={() => ed.edit({ title: '행 추가', add: true, fields: ['start', 'end', 'counted_ratio', 'rate_factor', 'description'], values: { counted_ratio: 1, rate_factor: 1 }, make: adds('add_line', nextId(ex.claim_lines, 'h')) })} /></>}>
      <table className="dt dm-lines">
        <thead><tr><th>#</th><th>시작</th><th>끝</th><th className="r">시간</th><th className="r">산입</th><th className="r">요율</th><th className="r">산입 시간</th><th>설명</th><th>출처</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
        <tbody>
          {!ex.claim_lines.length && <tr><td colSpan={11} className="faint">청구 내역이 없습니다. 행을 추가해 주세요.</td></tr>}
          {ex.claim_lines.map((l) => {
            const g = (l.review ?? []).filter(isGuess)
            const guessed = (k) => g.some((r) => r.startsWith(k)) && <span className="chip red dm-chip" title="모델 추정 — 확인 필요">추정</span>
            return (
            <tr key={l.id} id={`dm-row-${l.id}`} className={`click ${focusId === l.id ? 'on' : ''} ${g.length ? 'dm-guess' : ''}`} onClick={() => onFocus(l)}>
              <td className="num">{l.line_no}<div className="faint tiny">{l.id}</div></td>
              <td><When iso={l.start} tz={tz} /></td>
              <td><When iso={l.end} tz={tz} /></td>
              <td className={`r num ${l.arith_mismatch ? 'c-amber' : ''}`}>{hoursText(l.hours)}</td>
              <td className="r num">{l.counted_ratio == null ? '—' : `${l.counted_ratio * 100}%`} {guessed('ratio')}</td>
              <td className="r num">{(l.rate_factor ?? 1) * 100}%</td>
              <td className="r num">{hoursText(l.hours_counted)} {guessed('counted')}</td>
              <td>{l.description} {edited.has(l.id) && <span className="chip accent dm-chip">수정됨</span>}</td>
              <td className="tiny dm-nowrap">{sourceText(l.source ?? (l.review?.includes('from llm') ? 'llm' : l.review?.some(isFormMemory) ? 'form' : ex.source))}</td>
              <td><Rv row={l} /></td>
              <td className="dm-acts" onClick={(e) => e.stopPropagation()}>
                <div className="dm-act-stack">
                  <span>
                    <Button size="small" variant="minimal" icon="edit" aria-label={`${l.line_no}행 수정`} title="수정" onClick={() => ed.edit({ title: `${l.line_no}행 수정`, fields: LINE_EDIT, values: l, make: sets('set_line', l.id) })} />
                    <Button size="small" variant="minimal" icon="trash" aria-label={`${l.line_no}행 삭제`} title="삭제" onClick={() => ed.remove({ label: `${l.line_no}행`, edit: { op: 'delete_line', id: l.id } })} />
                  </span>
                  {g.length > 0 ? <>
                    <Button size="small" intent="danger" variant="outlined" icon="tick" text="값 확인" title="모델 값을 원본과 대조해 그대로 둡니다(이 행 확인)" onClick={() => apply([{ op: 'confirm', id: l.id }])} />
                    <Button size="small" intent="danger" variant="minimal" icon="edit" text="값 수정" title="산입 비율 · 산입 시간을 넣습니다" onClick={() => ed.edit({ title: `${l.line_no}행 산입 값 수정`, fields: ['counted_ratio', 'hours_counted'], values: l, make: sets('set_line', l.id) })} />
                  </> : l.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{ op: 'confirm', id: l.id }])} />}
                </div>
              </td>
            </tr>
            )
          })}
        </tbody>
      </table>
      {ed.ui}
    </Panel>
  )
}

function DeductionPanel({ run, edited, focusId, onFocus, apply }) {
  const ex = run.extract
  const d = ex.deduction_form
  const tz = ex.port_tz
  const ed = useEditor(apply, tz)
  const g = d.gross
  return (
    <>
      <Panel code="DEDUCT" title="총 기간 + 공제 · 가산 내역" desc={`공제형 청구서는 이 표를 수정합니다 · 시각은 KST${tz !== 'Asia/Seoul' ? `, 아래는 현지 시각` : ''}`}
        actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="행 추가" onClick={() => ed.edit({ title: '공제 · 가산 행 추가', add: true, fields: ['kind', 'start', 'end', 'percent', 'rate_factor', 'description'], values: { kind: 'deduction', percent: 100, rate_factor: 1 }, make: (c, r) => adds('add_item', nextId(d.items, c.find((x) => x.field === 'kind')?.to === 'addition' ? 'a' : 'd'))(c, r) })} /></>}>
        <table className="dt dm-lines">
          <thead><tr><th>구분</th><th>시작</th><th>끝</th><th className="r">시간</th><th className="r">%</th><th className="r">요율</th><th>사유</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
          <tbody>
            <tr id="dm-row-gross" className={`click dm-gross ${focusId === 'gross' ? 'on' : ''}`} onClick={() => onFocus({ id: 'gross' })}>
              <td>총 기간 {edited.has('gross') && <span className="chip accent dm-chip">수정됨</span>}</td>
              <td><When iso={g.start} tz={tz} /></td><td><When iso={g.end} tz={tz} /></td>
              <td className="r num">{hoursText(g.hours)}</td><td className="r faint">—</td><td className="r faint">—</td><td className="faint">—</td><td><Rv row={g} /></td>
              <td className="dm-acts" onClick={(e) => e.stopPropagation()}>
                <Button size="small" variant="minimal" icon="edit" aria-label="총 기간 수정" title="수정" onClick={() => ed.edit({ title: '총 기간 수정', fields: ['start', 'end', 'hours'], values: g, make: sets('set_gross') })} />
                {g.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{ op: 'confirm', id: 'gross' }])} />}
              </td>
            </tr>
            {d.items.map((it) => (
              <tr key={it.id} id={`dm-row-${it.id}`} className={`click ${focusId === it.id ? 'on' : ''}`} onClick={() => onFocus(it)}>
                <td>{it.kind === 'deduction' ? '공제' : '가산'} <span className="faint tiny num">{it.id}</span> {edited.has(it.id) && <span className="chip accent dm-chip">수정됨</span>}</td>
                <td><When iso={it.start} tz={tz} /></td><td><When iso={it.end} tz={tz} /></td>
                <td className="r num">{hoursText(it.hours)}</td><td className="r num">{it.percent}%</td><td className="r num">{(it.rate_factor ?? 1) * 100}%</td>
                <td>{it.description}</td><td><Rv row={it} /></td>
                <td className="dm-acts" onClick={(e) => e.stopPropagation()}>
                  <Button size="small" variant="minimal" icon="edit" aria-label={`${it.id} 수정`} title="수정" onClick={() => ed.edit({ title: `${it.id} 수정`, fields: ITEM_EDIT, values: it, make: sets('set_item', it.id) })} />
                  {it.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{ op: 'confirm', id: it.id }])} />}
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${it.id} 삭제`} title="삭제" onClick={() => ed.remove({ label: `${it.id} ${it.description}`, edit: { op: 'delete_item', id: it.id } })} />
                </td>
              </tr>
            ))}
            <tr className="dm-net"><td colSpan={3}>순 사용 시간</td><td className="r num">{hoursText(d.net_hours)}</td><td colSpan={5} className="faint tiny">총 기간 − 공제 구간(겹치면 가장 큰 %만 적용) + 가산</td></tr>
          </tbody>
        </table>
        {ed.ui}
      </Panel>
      <Panel code="DERIVED" title="산출 내역" desc="읽기 전용입니다. 위 표를 수정하면 다시 계산됩니다">
        <table className="dt dm-lines dm-derived">
          <thead><tr><th>#</th><th>시작</th><th>끝</th><th className="r">시간</th><th className="r">산입 시간</th><th>설명</th><th>출처 항목</th></tr></thead>
          <tbody>{ex.claim_lines.map((l) => (
            <tr key={l.id} id={`dm-row-${l.id}`} className={`click ${focusId === l.id ? 'on' : ''}`} onClick={() => onFocus(l)}>
              <td className="num">{l.line_no}</td><td><When iso={l.start} tz={tz} /></td><td><When iso={l.end} tz={tz} /></td>
              <td className="r num">{hoursText(l.hours)}</td><td className="r num">{hoursText(l.hours_counted)}</td><td>{l.description}</td><td className="num tiny">{l.source_id}</td>
            </tr>
          ))}</tbody>
        </table>
      </Panel>
    </>
  )
}

function TotalsPanel({ ex, tz, edited, apply }) {
  const ed = useEditor(apply, tz)
  const t = ex.claim_totals
  const changed = new Set(edited.filter((e) => e.applied && e.op === 'set_total').map((e) => e.field))
  const byLlm = new Set((ex.review ?? []).filter((r) => r.startsWith('totals from llm: ')).map((r) => r.slice('totals from llm: '.length)))
  const byForm = new Set((ex.review ?? []).filter((r) => r.startsWith('from form memory: ')).map((r) => r.slice('from form memory: '.length)))
  return (
    <Panel code="TOTALS" title="청구서 합계 항목" desc={`청구서에 적힌 값 · 검산 ${t.arith_mismatch ? '불일치' : '일치'}`}>
      <table className="dt dm-totals">
        <tbody>
          {TOTALS.map((k) => (
            <tr key={k}>
              <td className="faint">{FIELD[k]}</td>
              <td className="num">{valText(k, t[k], tz)} {changed.has(k) && <span className="chip accent dm-chip">수정됨</span>}{byLlm.has(k) && !changed.has(k) && <span className="chip amber dm-chip" title="AI가 채운 칸 — 원문 확인">AI</span>}{byForm.has(k) && !changed.has(k) && <span className="chip amber dm-chip" title="양식 기억으로 읽은 칸 — 확인">양식 기억</span>}</td>
              <td className="dm-acts"><Button size="small" variant="minimal" icon="edit" aria-label={`${FIELD[k]} 수정`} title="수정" onClick={() => ed.edit({ title: `${FIELD[k]} 수정`, fields: [k], values: t, make: (c, r) => c.map((x) => withReason({ op: 'set_total', field: x.field, from: x.from, to: x.to }, r)) })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {ed.ui}
    </Panel>
  )
}

function EditDialog({ spec, tz, onClose, onSubmit }) {
  const init = (k) => toForm(TYPE[k], spec.values?.[k], tz)
  const [form, setForm] = useState(() => Object.fromEntries(spec.fields.map((k) => [k, init(k)])))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const changed = spec.fields.filter((k) => spec.add || form[k] !== init(k)).map((k) => ({ field: k, from: spec.values?.[k], to: fromForm(TYPE[k] ?? 'number', form[k]) }))
    if (!changed.length) { onClose(); return }
    setBusy(true)
    await onSubmit(changed, reason.trim())
  }
  return (
    <Dialog isOpen onClose={onClose} title={spec.title} className="dm-dialog">
      <form onSubmit={submit}>
        <DialogBody>
          {spec.fields.map((k, i) => {
            const opts = OPTIONS[TYPE[k]]
            const set = (v) => setForm((f) => ({ ...f, [k]: v }))
            return (
              <FormGroup key={k} label={FIELD[k]} labelFor={`dm-f-${k}`} helperText={TYPE[k] === 'time' ? `항구 현지 시각 YYYY-MM-DD HH:MM (${tz})` : undefined}>
                {opts
                  ? <HTMLSelect id={`dm-f-${k}`} fill value={form[k]} onChange={(e) => set(e.target.value)} options={opts.map(([value, label]) => ({ value, label }))} autoFocus={i === 0} />
                  : <InputGroup id={`dm-f-${k}`} value={form[k]} onChange={(e) => set(e.target.value)} className={TYPE[k] === 'text' ? '' : 'num'} autoFocus={i === 0} />}
              </FormGroup>
            )
          })}
          <FormGroup label="사유(선택)" labelFor="dm-f-reason"><InputGroup id="dm-f-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예) SOF 대조" /></FormGroup>
        </DialogBody>
        <DialogFooter actions={<><Button text="취소" onClick={onClose} /><Button type="submit" intent="primary" text={spec.add ? '추가' : '수정'} loading={busy} /></>}>
          <span className="faint tiny">원래 판독 결과는 덮어쓰지 않고 수정 이력으로 남깁니다</span>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

function EditsPanel({ log, tz }) {
  return (
    <Panel code="EDITS" title="수정 이력" desc="원래 판독 결과는 덮어쓰지 않습니다. 서버가 원래 결과와 이 이력 전체를 저장하고, 수정할 때마다 처음부터 다시 적용해 현재 값을 만듭니다">
      {!log.length ? <NonIdealState icon="history" title="수정 이력이 없습니다" description="청구 내역에서 수정 · 확인 · 행 추가를 하면 여기에 남습니다." />
        : (
          <table className="dt dm-edits">
            <thead><tr><th>일시</th><th>수정자</th><th>수정 항목</th><th>이전 값</th><th>새 값</th><th>결과</th><th>사유</th></tr></thead>
            <tbody>{[...log].reverse().map((e, i) => {
              const docConfirm = e.op === 'confirm' && !e.id // 문서 단위 확인: reason이 확인한 사유(서버 꼴)
              return (
              <tr key={i}>
                <td className="num">{timeText(e.at).slice(5)}</td>
                <td>{e.by ?? '—'}</td>
                <td>{OP[e.op] ?? e.op} <span className="num faint">{e.id ?? e.to?.id ?? ''}</span> {docConfirm ? reasonText(e.reason ?? '') : FIELD[e.field] ?? ''}</td>
                <td className="num">{e.op === 'delete_line' || e.op === 'delete_item' || e.op === 'confirm' || e.field ? valText(e.field, e.before, tz) : '—'}</td>
                <td className="num">{e.op.startsWith('add') ? valText(null, e.to, tz) : e.op.startsWith('delete') || e.op === 'confirm' ? '—' : valText(e.field, e.to, tz)}</td>
                <td>{e.applied ? <St tone="ok">적용</St> : <span className="dm-rej"><St tone="bad">거절</St><span className="tiny">{EDIT_ERROR[e.error] ?? e.error}</span></span>}</td>
                <td className="tiny">{docConfirm ? '' : e.reason ?? ''}</td>
              </tr>
              )
            })}</tbody>
          </table>
        )}
    </Panel>
  )
}

function ScenarioPanel({ run, scen, pick, choices, by, rev }) {
  const rc = run.reconcile
  const [name, setName] = useState('')
  const [saved, setSaved] = useState([])
  const [cmp, setCmp] = useState([])
  useEffect(() => { listScenarios(pick).then(setSaved) }, [pick, rev])
  useEffect(() => { let live = true; Promise.all(saved.map((s) => runScenario(pick, s.choices))).then((r) => live && setCmp(r)); return () => { live = false } }, [saved, pick, run])
  const toggle = (key, list, on) => setChoices(pick, { ...choices, [list]: on ? [...choices[list], key] : choices[list].filter((k) => k !== key) })
  const save = async () => { setSaved(await saveScenario(pick, name.trim(), choices, by)); setName('') }
  const negos = rc.nego_points ?? []
  const label = (key) => FINDING[key] ?? (() => { const p = negos.find((x) => negoKey(x) === key); return p ? `${NEGO[p.kind] ?? p.kind} (${key})` : key })()
  // 켜고 끌 수 있는 감액 후보 = 서버 scenario의 per_item에 있는 것(이미 뺀 구간은 빠진다)
  const live = new Set((scen?.per_item ?? []).map((p) => p.key))

  if (!scen) return <div className="dm-state"><Spinner size={20} /></div>
  if (scen.amount_cents == null) {
    return <Callout intent="danger" icon="error" title="시나리오를 계산할 수 없습니다"><ul className="dm-list">{scen.notes.map((n) => <li key={n}>{n}</li>)}</ul></Callout>
  }
  return (
    <div className="dm-col">
      <Stats className="dm-big" items={[
        { label: '예상 지급액', value: usd(scen.amount_cents), sub: `선주 청구 ${usd(scen.claimed_cents)} · 재계산 ${usd(scen.recalculated_cents)}`, tone: 'accent' },
        { label: '이견 없는 금액', value: usd(scen.undisputed_cents), sub: '선지급 가능', tone: 'green' },
        { label: '추가 청구 가능액', value: usd(scen.exposure_cents), sub: '지급 기준 아님. 선주가 나중에 늘려 청구할 수 있는 금액', tone: 'red' },
      ]} />
      <div className="dm-two">
        <div className="dm-col">
          <Panel code="FINDINGS" title="쟁점" desc="선주 계산과 다른 곳입니다. 기본은 모두 이의 제기입니다">
            {!rc.findings?.length ? <p className="faint dm-pad">쟁점이 없습니다.</p> : (
              <ul className="dm-choices">{rc.findings.map((f) => {
                const conceded = choices.concede.includes(f.type)
                return (
                  <li key={f.type}>
                    <div className="dm-choice-main">
                      <b>{FINDING[f.type] ?? f.type}</b>
                      <span className="faint tiny">{f.line_nos.length ? `${f.line_nos.join(', ')}행 · ` : ''}{f.hours_diff ? `${hoursText(f.hours_diff)} · ` : ''}<span className="num">{usd(f.amount_impact_cents)}</span></span>
                      {f.note && <span className="tiny">{f.note}</span>}
                      {f.depends_on && <span className="c-amber tiny">조건: {f.depends_on}</span>}
                    </div>
                    <SegmentedControl size="small" value={conceded ? 'concede' : 'dispute'} onValueChange={(v) => toggle(f.type, 'concede', v === 'concede')}
                      options={[{ value: 'dispute', label: '이의 제기' }, { value: 'concede', label: '수용' }]} />
                  </li>
                )
              })}</ul>
            )}
          </Panel>
          <Panel code="PER-ITEM" title="항목별 단독 영향" desc="기준(모두 이의 제기 · 감액 미주장)에서 한 항목만 바꾼 금액입니다. 서로 더하지 않습니다">
            <table className="dt"><tbody>{scen.per_item.map((p) => {
              const nego = p.key.includes('#') // 쟁점은 수용하면 늘고, 감액 요소는 주장하면 준다
              return <tr key={p.key}><td>{label(p.key)} <span className="faint tiny">{nego ? '주장 시' : '수용 시'}</span></td><td className={`r num ${nego ? 'c-green' : 'c-red'}`}>{nego ? '−' : '+'}{usd(p.amount_impact_cents_alone)}</td></tr>
            })}</tbody></table>
            {!scen.per_item.length && <p className="faint dm-pad">바꿀 항목이 없습니다.</p>}
          </Panel>
          <Panel code="NOTES" title="참고 사항">
            {scen.notes.length ? <ul className="dm-list dm-pad">{scen.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p className="faint dm-pad">없습니다.</p>}
          </Panel>
        </div>
        <div className="dm-col">
          <Panel code="NEGO" title="감액 요소" desc="협상에서 주장할 수 있는 감액입니다. 기본은 주장하지 않습니다">
            {!negos.length ? <p className="faint dm-pad">감액 요소가 없습니다.</p> : (
              <ul className="dm-choices">{negos.map((p) => {
                const key = negoKey(p)
                const on = choices.claim_nego.includes(key)
                return (
                  <li key={key}>
                    <div className="dm-choice-main">
                      <b>{NEGO[p.kind] ?? p.kind} <span className={`chip ${p.strength === '강' ? 'green' : 'amber'}`}>근거 {p.strength}</span></b>
                      <span className="faint tiny num">{timeText(p.start).slice(5)} ~ {timeText(p.end).slice(11)} · {hoursText(p.hours)}{p.reduce_cents ? ` · −${usd(p.reduce_cents)}` : ''}</span>
                      <span className="tiny">{NEGO_REASON[p.reason] ?? p.reason} · 현재 계산: {p.in_default}</span>
                      <span className="tiny faint">{p.basis}</span>
                      {p.quote && <span className="tiny faint">“{p.quote}” (SOF)</span>}
                    </div>
                    {live.has(key)
                      ? <SegmentedControl size="small" value={on ? 'claim' : 'skip'} onValueChange={(v) => toggle(key, 'claim_nego', v === 'claim')}
                        options={[{ value: 'skip', label: '미주장' }, { value: 'claim', label: '주장' }]} />
                      : <span className="faint tiny">이미 제외된 구간</span>}
                  </li>
                )
              })}</ul>
            )}
          </Panel>
        </div>
      </div>
      <Panel code="SAVED" title="저장한 시나리오" desc="이름을 붙여 저장하고 비교합니다. 시연용이라 새로고침하면 사라집니다"
        actions={<form className="dm-save" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save() }}>
          <InputGroup size="small" value={name} onChange={(e) => setName(e.target.value)} placeholder="시나리오 이름 (예: 이동만 수용)" aria-label="시나리오 이름" />
          <Button size="small" type="submit" icon="floppy-disk" text="현재 선택 저장" disabled={!name.trim()} />
        </form>}>
        {!saved.length ? <p className="faint dm-pad">저장한 시나리오가 없습니다.</p> : (
          <table className="dt">
            <thead><tr><th>이름</th><th>수용</th><th>감액 주장</th><th className="r">예상 지급액</th><th className="r">이견 없는 금액</th><th className="r">추가 청구 가능액</th><th aria-label="동작" /></tr></thead>
            <tbody>{saved.map((s, i) => (
              <tr key={s.name}>
                <td>{s.name}<div className="faint tiny">{s.by} · {timeText(s.at).slice(5)}</div></td>
                <td className="tiny">{s.choices.concede.map(label).join(', ') || '—'}</td>
                <td className="tiny">{s.choices.claim_nego.map(label).join(', ') || '—'}</td>
                <td className="r num">{usd(cmp[i]?.amount_cents)}</td>
                <td className="r num">{usd(cmp[i]?.undisputed_cents)}</td>
                <td className="r num c-red">{usd(cmp[i]?.exposure_cents)}</td>
                <td className="dm-acts">
                  <Button size="small" variant="minimal" text="적용" onClick={() => setChoices(pick, s.choices)} />
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${s.name} 삭제`} onClick={async () => setSaved(await saveScenario(pick, s.name, null, by))} />
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
    </div>
  )
}
