// 체선료 지불 담당: 청구 한 건 검토 · 협상. 요약 + 볼 것 · 청구 줄 · 고친 기록 · 시나리오 · 의견서.
// 데이터는 가짜 API 층(lib/demurrageApi.js)만 부른다. 고치기는 서버가 원래 추출 + 고치기 목록 전체로 다시 계산한 결과를 받아 그대로 그린다(화면은 누적 상태를 들고 있지 않음).
// 원문 인용(quote)은 이 화면에만 보인다. 로그 · 분석 도구로 보내지 않는다.
// 계약 조건은 계약 담당 화면 저장소에서 선박명으로 읽는다(목업 연결 — 서버가 붙으면 run에 서버가 넣어 준다).
import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, HTMLSelect, InputGroup, NonIdealState, SegmentedControl, Spinner } from '@blueprintjs/core'
import { Marked } from 'marked'
import { useApp } from '../state/app.jsx'
import { applyEdits, chooseForm, finishReview, getItems, getRun, listClaims, listReceipts, listScenarios, receive, runScenario, saveScenario } from '../lib/demurrageApi.js'
import { DOC_KIND, EDIT_ERROR, FINDING, RECEIPT_ERROR, REQUIRED_DOCS, ITEM_KIND, NEGO, PERCENTS, RATE_FACTORS, RATIOS, STATUS, FORM_KIND, hoursText, isFormMemory, isGuess, lineId, negoKey, reasonText, timeText, usd } from '../lib/demurrage.js'
import { choicesOf, pickClaim, setChoices, useDemurrage } from '../state/useDemurrage.js'
import { contractTermsOf, useContract } from '../state/useContract.js'
import { fmtValue } from '../lib/contract.js'
import { Panel, Screen, Stats, St } from '../ui/kit.jsx'
import './demurrage.css'

// 의견서 마크다운: 섞여 온 HTML은 실행하지 않고 글자로, 링크 · 그림은 글자만
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const md = new Marked({ renderer: { html: ({ text }) => esc(text), link({ tokens }) { return this.parser.parseInline(tokens) }, image: ({ text }) => esc(text) } })

const FIELD = {
  start: '시작', end: '끝', hours: '시간(h)', counted_ratio: '산입 비율', rate_factor: '요율 배수', hours_counted: '산입 시간(h)', description: '설명', percent: '공제 %', kind: '종류',
  laytime_start: '기산 시각', laytime_end: '끝 시각', used_h: '사용 시간(h)', allowance_h: '허용 시간(h)', over_h: '체선 시간(h)', billed_h: '청구 시간(h)', rate_per_day_cents: '체선료율(USD/일)', amount_cents: '청구액(USD)',
}
const TYPE = { start: 'time', end: 'time', laytime_start: 'time', laytime_end: 'time', counted_ratio: 'ratio', rate_factor: 'rate', percent: 'percent', kind: 'kind', description: 'text', rate_per_day_cents: 'usd', amount_cents: 'usd' }
const OPTIONS = { ratio: RATIOS.map((v) => [String(v), String(v)]), rate: RATE_FACTORS.map((v) => [String(v), `×${v}`]), percent: PERCENTS.map((v) => [String(v), `${v}%`]), kind: [['deduction', '공제'], ['addition', '가산']] }
const OP = { set_line: '줄 고침', add_line: '줄 추가', delete_line: '줄 삭제', set_total: '합계 고침', confirm: '확인함', set_item: '공제 줄 고침', add_item: '공제 줄 추가', delete_item: '공제 줄 삭제', set_gross: '총 기간 고침' }
const SOURCE = { rule: '규칙', llm: 'AI', human: '사람', merged: '규칙 + AI', form: '양식 기억' }
const sourceText = (s) => (s ? SOURCE[s] ?? (s.startsWith('human') ? '사람' : s) : '—')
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
    if (!run) return undefined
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
      <HTMLSelect size="small" value={pick ?? ''} onChange={(e) => pickClaim(e.target.value || null)} aria-label="청구 고르기"
        options={[...(pick ? [] : [{ value: '', label: '청구 고르기' }]), ...claims.map((c) => ({ value: c.claim_id, label: `${c.claim_id} · ${c.vessel}` }))]} />
      <Button size="small" icon="arrow-left" text="청구 목록" onClick={() => go('claims')} />
    </>
  )

  let body
  if (!pick) body = <NonIdealState icon="search-text" title="검토할 청구를 고르세요" description="청구 목록에서 행을 누르거나 위에서 고릅니다." action={<Button intent="primary" text="청구 목록으로" onClick={() => go('claims')} />} />
  else if (res.loading) body = <div className="dm-state"><Spinner size={24} /><span className="faint">청구를 불러오는 중</span></div>
  else if (res.error) body = <Callout intent="danger" icon="error" title="청구를 불러오지 못함">{res.error} <Button size="small" text="다시 불러오기" onClick={() => setRetry((n) => n + 1)} /></Callout>
  else {
    const ex = run.extract
    const tz = ex?.port_tz ?? 'Asia/Seoul'
    const views = [
      { value: 'items', label: `볼 것 ${items.length}` },
      { value: 'lines', label: ex?.deduction_form ? '총 기간 · 공제 줄' : '청구 줄' },
      { value: 'edits', label: `고친 기록 ${run.edits_log.length}` },
      { value: 'scenario', label: '시나리오' },
      { value: 'opinion', label: '의견서' },
    ]
    body = (
      <div className="dm-page">
        <Summary run={run} scen={scen} />
        <FormBar run={run} by={role.name} onDone={async (next) => { setRes({ data: next }); setItems(await getItems(pick)); setFocus(null); setRejected([]) }} />
        <div className="dm-two">
          <DocsPanel run={run} receipts={receipts.filter((r) => r.claimId === run.claim_id)} by={role.name} />
          <ContractPanel run={run} />
        </div>
        <div className="dm-views"><SegmentedControl size="small" value={view} onValueChange={setView} options={views} /></div>
        {rejected.length > 0 && (view === 'lines' || view === 'items') && (
          <Callout intent="warning" icon="warning-sign" title={`고치기 ${rejected.length}건이 거절되었습니다`} className="dm-callout">
            <ul className="dm-list">{rejected.map((r, i) => <li key={i}>{OP[r.op] ?? r.op} {r.id ?? r.to?.id ?? ''} {FIELD[r.field] ?? ''}: {EDIT_ERROR[r.error] ?? r.error}</li>)}</ul>
            <Button size="small" variant="minimal" text="고친 기록 보기" onClick={() => setView('edits')} />
          </Callout>
        )}
        {view === 'items' && (
          <div className="dm-split">
            <ItemsPanel items={targets} focus={focus} onPick={openItem} onFocus={setFocus} />
            <SourcePanel run={run} focus={focus} />
          </div>
        )}
        {view === 'lines' && !ex && <NonIdealState icon="document" title="추출 결과가 없습니다" description="대조 전에 막혀 청구서를 읽지 않았습니다. 막힌 이유를 먼저 해결하세요." />}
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
          <Panel code="OPINION" title="의견서 미리보기" desc="선주에게 보낼 의견(서버가 만든 opinion_md). 고친 값은 서버가 다시 만들면 반영됩니다" pad>
            {/* 마크다운은 html · 링크 · 그림을 글자로 바꿔 렌더한다(위 md) */}
            <div className="dm-md" dangerouslySetInnerHTML={{ __html: md.parse(run.opinion_md || '_의견서가 없습니다._', { async: false }) }} />
          </Panel>
        )}
      </div>
    )
  }

  return (
    <Screen tab="claim" title="청구 검토" desc="선주 청구를 우리 계산(SOF · 용선계약)과 대조하고 예상 지급액을 정합니다. SYNTHETIC" actions={picker}>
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
      <Panel code="CLAIM" title={`${run.claim_id} · ${run.vessel}`} desc={[run.owner, `${run.extract?.port ?? '항구 미상'} (${tz})`, `받음 ${timeText(run.received_at)}`].filter(Boolean).join(' · ')}
        actions={<><span className="chip">SYNTHETIC</span><St tone={STATUS[rc.status].tone}>{rc.status} · {STATUS[rc.status].label}</St></>}>
        {blocked && (
          <Callout intent="danger" icon="error" title="대조할 수 없습니다 — 금액 칸을 비웠습니다" className="dm-callout">
            {run.pipeline.blockers.length > 0
              ? <ul className="dm-list">{run.pipeline.blockers.map((b) => <li key={b}>{reasonText(b)}</li>)}</ul>
              : <p className="tiny">막는 이유는 풀렸습니다. 목업은 다시 대조하지 않아 금액이 비어 있습니다(서버가 붙으면 다시 돌리기가 대조합니다).</p>}
            {guesses > 0 && <p className="tiny">모델이 근거 없이 채운 값이 {guesses}줄 있습니다. 청구 줄에서 그 줄의 「값 확인」이나 「값 고치기」로만 풀립니다 — 설명만 고치거나 문서 단위로 확인해서는 풀리지 않습니다.</p>}
          </Callout>
        )}
        <Stats className="dm-sum" items={[
          { label: '선주 청구액', value: blank(usd(c.amount_cents)), sub: blocked ? '대조 막힘' : `사용 ${hoursText(c.used_h)} · 체선 ${hoursText(c.over_h)}` },
          { label: '우리 재계산', value: blank(usd(r.amount_cents)), sub: blocked ? '대조 막힘' : `사용 ${hoursText(r.used_h)} · 체선 ${hoursText(r.over_h)}`, tone: 'accent' },
          { label: '지금 고른 시나리오', value: blank(scen ? usd(scen.amount_cents) : '…'), sub: blocked ? '대조 막힘' : `양보 ${scen?.choices.concede.length ?? 0} · 감액 주장 ${scen?.choices.claim_nego.length ?? 0}`, tone: 'green' },
          { label: '차이(청구 − 재계산)', value: blank(usd(rc.total_diff_cents)), sub: blocked ? '대조 막힘' : `쟁점 ${(rc.findings ?? []).length}건` },
          { label: '허용 시간 만료', value: blank(timeText(r.laytime_expiry).slice(5)), sub: blocked ? '대조 막힘' : tz !== 'Asia/Seoul' ? `KST · 현지 ${timeText(r.laytime_expiry, tz).slice(5)}` : 'KST' },
        ]} />
      </Panel>
    </>
  )
}

// 양식: 엔진이 문서 내용(발행 회사 줄 · 표 머리 · 합계 라벨)으로 맞춘 양식. 검토 시작 전에 확인하고, 틀리면 다른 양식 · 새 양식으로 다시 추출한다.
// 검토를 끝내면 서버가 그 고친 기록으로 양식 기억을 배운다(record_review). 화면에는 form_id · 점수 · 문서 수만 — 지문은 서버 안에만.
const NEW = 'new' // 엔진 form_memory.NEW_FORM: 맞추지 않고 양식 기억 없이 다시 추출
function FormBar({ run, by, onDone }) {
  const [ask, setAsk] = useState(null) // { kind: 'form', to } | { kind: 'finish' }
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const f = run.extract?.form
  if (!f) return null
  const chosen = f.score == null // 사람이 고른 양식(엔진은 고른 경우 score null, 후보는 그대로 준다)
  const fin = run.finished
  const docs = f.id ? (run.form_docs?.[f.id] ?? 0) - (fin?.form_id === f.id ? 1 : 0) : 0 // 지난 문서: 이 청구를 끝냈으면 그 1건은 뺀다
  const used = Object.entries(f.memory_used.reduce((m, [k]) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {}))
  const stale = fin && (fin.stale || fin.edits !== run.edits_log.length)
  const blocked = run.pipeline.blockers.length > 0
  const label = (id) => (id && id !== NEW ? `양식 ${id}` : '새 양식')
  const go = async () => {
    const a = ask
    setAsk(null); setBusy(true); setErr(null)
    try {
      if (a.kind === 'form') onDone((await chooseForm(run.claim_id, a.to)).run)
      else { await finishReview(run.claim_id, by); onDone(await getRun(run.claim_id)) }
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const pickForm = (v) => {
    const to = v
    if (to === (f.id ?? NEW)) return
    if (run.edits_log.length) setAsk({ kind: 'form', to }); else { setAsk(null); setBusy(true); chooseForm(run.claim_id, to).then((r) => onDone(r.run)).finally(() => setBusy(false)) }
  }
  return (
    <div className="dm-form">
      <span className="dm-form-main">
        <St tone={f.id ? 'ok' : 'warn'}>{label(f.id)}</St>
        <span className="tiny">
          {f.id ? (chosen ? '직접 고른 양식' : <>지난 문서 <span className="num">{docs}</span>건과 같은 양식 · 일치 <span className="num">{f.score.toFixed(2)}</span></>)
            : chosen ? '직접 고름 — 양식 기억 없이 읽음' : '처음 보는 양식 — 양식 기억 없이 읽음'}
          {used.length > 0 && <span className="c-amber"> · 양식 기억 사용: {used.map(([k, n]) => `${FORM_KIND[k] ?? k} ${n}곳`).join(', ')}</span>}
        </span>
        <HTMLSelect size="small" value={f.id ?? NEW} disabled={busy} onChange={(e) => pickForm(e.target.value)} aria-label="양식 바꾸기"
          options={[...f.candidates.map(([id, sc]) => ({ value: id, label: `${id} · 일치 ${sc.toFixed(2)}` })),
            ...(f.id && !f.candidates.some(([id]) => id === f.id) ? [{ value: f.id, label: f.id }] : []), { value: NEW, label: '새 양식' }]} />
        {busy && <span className="faint tiny"><Spinner size={12} /> 처리 중</span>}
      </span>
      <span className="dm-form-end">
        {fin && <span className="tiny">검토 끝냄 <span className="num">{timeText(fin.at).slice(5)}</span> · {fin.by} → 양식 {fin.form_id}{stale && <span className="c-amber"> · 끝낸 뒤 바뀐 것 있음</span>}</span>}
        {(!fin || stale) && <Button size="small" intent="primary" icon="tick-circle" text={fin ? '다시 끝내기' : '검토 끝내기'} disabled={busy || blocked}
          title={blocked ? '막는 이유를 먼저 푸세요' : '고친 기록으로 이 양식의 기억을 갱신합니다'} onClick={() => setAsk({ kind: 'finish' })} />}
      </span>
      {err && <span className="c-red tiny">{err}</span>}
      <Alert isOpen={!!ask} intent={ask?.kind === 'form' ? 'warning' : 'primary'} icon={ask?.kind === 'form' ? 'warning-sign' : 'tick-circle'} cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel
        confirmButtonText={ask?.kind === 'form' ? '버리고 다시 추출' : '검토 끝내기'} onConfirm={go} onCancel={() => setAsk(null)}>
        {ask?.kind === 'form'
          ? <p>{label(ask.to)}(으)로 다시 추출합니다. 양식이 바뀌면 줄 id가 달라져 지금까지 고친 기록 {run.edits_log.length}건은 버려집니다.</p>
          : <p>검토를 끝냅니다. 이 청구의 고친 기록 {run.edits_log.length}건으로 {label(f.id)} 기억을 갱신합니다{f.id ? '' : '(새 양식 번호를 받습니다)'}. 다시 끝내면 앞 기록을 바꿔 넣습니다.</p>}
      </Alert>
    </div>
  )
}

// 받은 서류: 검토에 필요한 서류(청구서 · laytime 계산서 · SOF · NOR)가 다 왔는지. 빠진 것은 그 자리에서 올린다.
function DocsPanel({ run, receipts, by }) {
  const kinds = [...REQUIRED_DOCS, ...Object.keys(DOC_KIND).filter((k) => !REQUIRED_DOCS.includes(k) && run.documents.some((d) => d.kind === k))]
  const missing = REQUIRED_DOCS.filter((k) => !run.documents.some((d) => d.kind === k))
  const upload = (kind, list) => list.length && receive([...list].map((f) => ({ name: f.name, size: f.size })), by, { claimId: run.claim_id, kind })
  const errors = receipts.filter((r) => r.status === 'error')
  return (
    <Panel code="DOCS" title="받은 서류" desc={missing.length ? `${missing.map((k) => DOC_KIND[k]).join(' · ')}이(가) 없어 대조가 막힐 수 있습니다` : '검토에 필요한 서류를 갖췄습니다'}>
      <ul className="dm-docs">
        {kinds.map((k) => {
          const got = run.documents.filter((d) => d.kind === k)
          const busy = receipts.some((r) => r.status === 'extracting' && r.kind === k)
          return (
            <li key={k}>
              <St tone={got.length ? 'ok' : busy ? 'live' : 'bad'}>{DOC_KIND[k]}</St>
              <span className="dm-doc-main">
                {got.length ? got.map((d) => <span key={d.name} className="tiny"><span className="dm-name-in">{d.name}</span> <span className="faint">· {d.by ?? '—'} · <span className="num">{timeText(d.at).slice(5)}</span></span></span>)
                  : <span className={`tiny ${busy ? '' : 'c-red'}`}>{busy ? '추출 중' : '아직 받지 못함'}</span>}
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
  ['demurrage_rate_per_day', '체선료율', 'rate'], ['nor_notice_h', 'NOR 후 기산', 'h'], ['bad_weather_half', '악천후 절반 산입', 'bool'],
  ['anchorage_to_berth_counts', '정박지 → 선석 이동 산입', 'bool'], ['berth_shift_counts', '선석 이동(Shifting) 산입', 'bool'], ['laytime_end_rule', '정박시간 종료'],
]
const cpText = (v, f) => (v == null ? '—' : f === 'h' ? `${v} h` : f === 'bool' ? (v ? '예' : '아니오') : f === 'rate' ? `${usd(Math.round(v * 100))} /일` : String(v))
function ContractPanel({ run }) {
  const link = contractTermsOf(useContract(), run.vessel)
  const cp = run.cp_terms
  const claimRate = run.extract?.claim_totals?.rate_per_day_cents
  const linkLine = link
    ? <>계약 담당 화면 C/P <span className="num">{link.cps.join(' · ')}</span> · {link.left ? <span className="c-amber">검토 남음 {link.left}칸</span> : '검토 끝'}</>
    : '계약 담당 화면에는 이 배의 C/P가 아직 없습니다.'
  return (
    <Panel code="C/P" title="계약 조건" desc="이 청구 계산에 쓴 용선계약 조건">
      {!cp ? <p className="dm-pad tiny"><St tone="warn">계약 조건 없음</St> 서버에 이 청구와 짝지은 용선계약 조건이 없습니다.</p> : (
        <table className="dt dm-terms">
          <tbody>{CP.filter(([k]) => cp[k] != null).map(([k, label, f]) => {
            const differ = k === 'demurrage_rate_per_day' && claimRate != null && Math.round(cp[k] * 100) !== claimRate
            return (
              <tr key={k}>
                <td className="tiny">{label}</td>
                <td>{cpText(cp[k], f)}{differ && <span className="c-amber tiny"> · 청구서 {usd(claimRate)} /일과 다름</span>}</td>
              </tr>
            )
          })}</tbody>
        </table>
      )}
      <p className="dm-pad faint tiny">{linkLine}</p>
    </Panel>
  )
}

function ItemsPanel({ items, focus, onPick, onFocus }) {
  return (
    <Panel code="ITEMS" title="볼 것" desc="중요한 순서 그대로. 누르면 해당 줄로 갑니다">
      {!items.length ? <NonIdealState icon="tick-circle" title="볼 것이 없습니다" description="모든 줄을 확인했고 쟁점도 없습니다." />
        : (
          <ul className="dm-items">
            {items.map((it, i) => (
              <li key={i}>
                <button type="button" className={`dm-item ${focus === it ? 'on' : ''} ${isGuess(it.reason) ? 'guess' : ''}`} onClick={() => onPick(it)} onFocus={() => onFocus(it)}>
                  <span className={`chip ${it.kind === 'blocker' ? 'red' : it.kind === 'finding' ? 'accent' : 'amber'}`}>{ITEM_KIND[it.kind]}</span>
                  <span className="dm-item-main">
                    <span>{reasonText(it.reason)}</span>
                    <span className="faint tiny">{[it.id && `줄 ${it.id}`, it.page && `${it.page}쪽`, it.hours != null && hoursText(it.hours)].filter(Boolean).join(' · ')}</span>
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
    <Panel code="SOURCE" title="원문 위치" className="dm-source">
      {!focus ? <p className="faint dm-pad">볼 것이나 줄을 누르면 원문 위치가 여기 나옵니다.</p>
        : !src?.quote ? <p className="faint dm-pad">{focus.reason ? `${reasonText(focus.reason)} — ` : ''}원문에서 가리킬 자리가 없습니다.</p>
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
              {src.review?.some(isGuess) && <p className="c-red tiny">모델 추정 — 확인 필요: 이 원문에는 산입 비율 · 산입 시간 근거가 없습니다. 원본을 보고 청구 줄에서 「값 확인」이나 「값 고치기」를 하세요.</p>}
              <p className="faint tiny">원문 인용은 권한 있는 이 화면에만 보이고, 로그 · 분석 도구로 보내지 않습니다.</p>
            </div>
          )}
    </Panel>
  )
}

function Checks({ checks }) {
  const C = [['lines_ok', '줄 산식'], ['continuity_ok', '시각 이어짐'], ['required_ok', '필수 칸'], ['totals_ok', '합계']]
  return <span className="dm-checks">{C.map(([k, l]) => <St key={k} tone={checks[k] ? 'ok' : 'warn'}>{l}</St>)}</span>
}

function Rv({ row }) {
  if (row.confirmed) return <span className="c-green tiny">확인함</span>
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
      {del && <p>{del.label}을(를) 삭제합니다. 원래 추출은 그대로 남고, 삭제도 고친 기록에 남습니다.</p>}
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
    <Panel code="LINES" title="청구 줄" desc={`시각 KST${tz !== 'Asia/Seoul' ? `, 아래 줄 현지(${tz})` : ''}`}
      actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="줄 추가" onClick={() => ed.edit({ title: '줄 추가', add: true, fields: ['start', 'end', 'counted_ratio', 'rate_factor', 'description'], values: { counted_ratio: 1, rate_factor: 1 }, make: adds('add_line', nextId(ex.claim_lines, 'h')) })} /></>}>
      <table className="dt dm-lines">
        <thead><tr><th>#</th><th>시작</th><th>끝</th><th className="r">시간</th><th className="r">산입</th><th className="r">요율</th><th className="r">산입 시간</th><th>설명</th><th>출처</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
        <tbody>
          {!ex.claim_lines.length && <tr><td colSpan={11} className="faint">청구 줄이 없습니다. 줄을 추가하세요.</td></tr>}
          {ex.claim_lines.map((l) => {
            const g = (l.review ?? []).filter(isGuess)
            const guessed = (k) => g.some((r) => r.startsWith(k)) && <span className="chip red dm-chip" title="모델 추정 — 확인 필요">추정</span>
            return (
            <tr key={l.id} id={`dm-row-${l.id}`} className={`click ${focusId === l.id ? 'on' : ''} ${g.length ? 'dm-guess' : ''}`} onClick={() => onFocus(l)}>
              <td className="num">{l.line_no}<div className="faint tiny">{l.id}</div></td>
              <td><When iso={l.start} tz={tz} /></td>
              <td><When iso={l.end} tz={tz} /></td>
              <td className={`r num ${l.arith_mismatch ? 'c-amber' : ''}`}>{hoursText(l.hours)}</td>
              <td className="r num">{l.counted_ratio ?? '—'} {guessed('ratio')}</td>
              <td className="r num">×{l.rate_factor ?? 1}</td>
              <td className="r num">{hoursText(l.hours_counted)} {guessed('counted')}</td>
              <td>{l.description} {edited.has(l.id) && <span className="chip accent dm-chip">고침</span>}</td>
              <td className="tiny">{sourceText(l.source ?? (l.review?.includes('from llm') ? 'llm' : l.review?.some(isFormMemory) ? 'form' : ex.source))}</td>
              <td><Rv row={l} /></td>
              <td className="dm-acts" onClick={(e) => e.stopPropagation()}>
                <div className="dm-act-stack">
                  <span>
                    <Button size="small" variant="minimal" icon="edit" aria-label={`줄 ${l.line_no} 고치기`} title="고치기" onClick={() => ed.edit({ title: `줄 ${l.line_no} 고치기`, fields: LINE_EDIT, values: l, make: sets('set_line', l.id) })} />
                    <Button size="small" variant="minimal" icon="trash" aria-label={`줄 ${l.line_no} 삭제`} title="삭제" onClick={() => ed.remove({ label: `줄 ${l.line_no}`, edit: { op: 'delete_line', id: l.id } })} />
                  </span>
                  {g.length > 0 ? <>
                    <Button size="small" intent="danger" variant="outlined" icon="tick" text="값 확인" title="모델 값을 원본과 대조해 그대로 둡니다(이 줄 확인)" onClick={() => apply([{ op: 'confirm', id: l.id }])} />
                    <Button size="small" intent="danger" variant="minimal" icon="edit" text="값 고치기" title="산입 비율 · 산입 시간을 넣습니다" onClick={() => ed.edit({ title: `줄 ${l.line_no} 산입 값 고치기`, fields: ['counted_ratio', 'hours_counted'], values: l, make: sets('set_line', l.id) })} />
                  </> : l.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인함" onClick={() => apply([{ op: 'confirm', id: l.id }])} />}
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
      <Panel code="DEDUCT" title="총 기간 + 공제 · 가산 줄" desc={`공제형 청구서는 이 표를 고칩니다 · 시각 KST${tz !== 'Asia/Seoul' ? `, 아래 줄 현지` : ''}`}
        actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="줄 추가" onClick={() => ed.edit({ title: '공제 · 가산 줄 추가', add: true, fields: ['kind', 'start', 'end', 'percent', 'rate_factor', 'description'], values: { kind: 'deduction', percent: 100, rate_factor: 1 }, make: (c, r) => adds('add_item', nextId(d.items, c.find((x) => x.field === 'kind')?.to === 'addition' ? 'a' : 'd'))(c, r) })} /></>}>
        <table className="dt dm-lines">
          <thead><tr><th>구분</th><th>시작</th><th>끝</th><th className="r">시간</th><th className="r">%</th><th className="r">요율</th><th>사유</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
          <tbody>
            <tr id="dm-row-gross" className={`click dm-gross ${focusId === 'gross' ? 'on' : ''}`} onClick={() => onFocus({ id: 'gross' })}>
              <td>총 기간 {edited.has('gross') && <span className="chip accent dm-chip">고침</span>}</td>
              <td><When iso={g.start} tz={tz} /></td><td><When iso={g.end} tz={tz} /></td>
              <td className="r num">{hoursText(g.hours)}</td><td className="r faint">—</td><td className="r faint">—</td><td className="faint">—</td><td><Rv row={g} /></td>
              <td className="dm-acts" onClick={(e) => e.stopPropagation()}>
                <Button size="small" variant="minimal" icon="edit" aria-label="총 기간 고치기" title="고치기" onClick={() => ed.edit({ title: '총 기간 고치기', fields: ['start', 'end', 'hours'], values: g, make: sets('set_gross') })} />
                {g.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인함" onClick={() => apply([{ op: 'confirm', id: 'gross' }])} />}
              </td>
            </tr>
            {d.items.map((it) => (
              <tr key={it.id} id={`dm-row-${it.id}`} className={`click ${focusId === it.id ? 'on' : ''}`} onClick={() => onFocus(it)}>
                <td>{it.kind === 'deduction' ? '공제' : '가산'} <span className="faint tiny num">{it.id}</span> {edited.has(it.id) && <span className="chip accent dm-chip">고침</span>}</td>
                <td><When iso={it.start} tz={tz} /></td><td><When iso={it.end} tz={tz} /></td>
                <td className="r num">{hoursText(it.hours)}</td><td className="r num">{it.percent}%</td><td className="r num">×{it.rate_factor}</td>
                <td>{it.description}</td><td><Rv row={it} /></td>
                <td className="dm-acts" onClick={(e) => e.stopPropagation()}>
                  <Button size="small" variant="minimal" icon="edit" aria-label={`${it.id} 고치기`} title="고치기" onClick={() => ed.edit({ title: `${it.id} 고치기`, fields: ITEM_EDIT, values: it, make: sets('set_item', it.id) })} />
                  {it.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인함" onClick={() => apply([{ op: 'confirm', id: it.id }])} />}
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${it.id} 삭제`} title="삭제" onClick={() => ed.remove({ label: `${it.id} ${it.description}`, edit: { op: 'delete_item', id: it.id } })} />
                </td>
              </tr>
            ))}
            <tr className="dm-net"><td colSpan={3}>순 사용 시간</td><td className="r num">{hoursText(d.net_hours)}</td><td colSpan={5} className="faint tiny">총 기간에서 공제 구간을 뺌(겹치는 구간은 가장 큰 %만) + 가산</td></tr>
          </tbody>
        </table>
        {ed.ui}
      </Panel>
      <Panel code="DERIVED" title="계산된 기간 줄" desc="읽기 전용 — 위 표에서 고치면 다시 계산됩니다">
        <table className="dt dm-lines dm-derived">
          <thead><tr><th>#</th><th>시작</th><th>끝</th><th className="r">시간</th><th className="r">산입 시간</th><th>설명</th><th>나온 곳</th></tr></thead>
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
    <Panel code="TOTALS" title="청구서 합계 칸" desc={`청구서에 적힌 값 · 산식 ${t.arith_mismatch ? '안 맞음' : '맞음'}`}>
      <table className="dt dm-totals">
        <tbody>
          {TOTALS.map((k) => (
            <tr key={k}>
              <td className="faint">{FIELD[k]}</td>
              <td className="num">{valText(k, t[k], tz)} {changed.has(k) && <span className="chip accent dm-chip">고침</span>}{byLlm.has(k) && !changed.has(k) && <span className="chip amber dm-chip" title="AI가 채운 칸 — 원문 확인">AI</span>}{byForm.has(k) && !changed.has(k) && <span className="chip amber dm-chip" title="양식 기억으로 읽은 칸 — 확인">양식 기억</span>}</td>
              <td className="dm-acts"><Button size="small" variant="minimal" icon="edit" aria-label={`${FIELD[k]} 고치기`} title="고치기" onClick={() => ed.edit({ title: `${FIELD[k]} 고치기`, fields: [k], values: t, make: (c, r) => c.map((x) => withReason({ op: 'set_total', field: x.field, from: x.from, to: x.to }, r)) })} /></td>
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
        <DialogFooter actions={<><Button text="취소" onClick={onClose} /><Button type="submit" intent="primary" text={spec.add ? '추가' : '고치기'} loading={busy} /></>}>
          <span className="faint tiny">원래 추출은 덮어쓰지 않고 고친 기록으로 남깁니다</span>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

function EditsPanel({ log, tz }) {
  return (
    <Panel code="EDITS" title="고친 기록" desc="원래 추출은 덮어쓰지 않습니다. 서버가 원래 추출과 이 목록 전체를 저장하고, 고칠 때마다 원래 추출에 처음부터 다시 적용해 지금 값을 만듭니다">
      {!log.length ? <NonIdealState icon="history" title="아직 고친 것이 없습니다" description="청구 줄에서 고치기 · 확인함 · 줄 추가를 하면 여기 남습니다." />
        : (
          <table className="dt dm-edits">
            <thead><tr><th>때</th><th>누가</th><th>무엇을</th><th>이전 값</th><th>바꾼 값</th><th>결과</th><th>사유</th></tr></thead>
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
        { label: '이 조합으로 낼 금액', value: usd(scen.amount_cents), sub: `선주 청구 ${usd(scen.claimed_cents)} · 재계산 ${usd(scen.recalculated_cents)}`, tone: 'accent' },
        { label: '다툼 없는 몫', value: usd(scen.undisputed_cents), sub: '먼저 지급할 수 있음', tone: 'green' },
        { label: '노출(exposure)', value: usd(scen.exposure_cents), sub: '지급 기준 아님 — 선주가 나중에 늘릴 수 있는 몫', tone: 'red' },
      ]} />
      <div className="dm-two">
        <Panel code="FINDINGS" title="쟁점" desc="선주 계산이 틀린 곳. 기본은 모두 다툽니다">
          {!rc.findings?.length ? <p className="faint dm-pad">쟁점이 없습니다.</p> : (
            <ul className="dm-choices">{rc.findings.map((f) => {
              const conceded = choices.concede.includes(f.type)
              return (
                <li key={f.type}>
                  <div className="dm-choice-main">
                    <b>{FINDING[f.type] ?? f.type}</b>
                    <span className="faint tiny">{f.line_nos.length ? `줄 ${f.line_nos.join(', ')} · ` : ''}{f.hours_diff ? `${hoursText(f.hours_diff)} · ` : ''}<span className="num">{usd(f.amount_impact_cents)}</span></span>
                    {f.note && <span className="tiny">{f.note}</span>}
                    {f.depends_on && <span className="c-amber tiny">조건: {f.depends_on}</span>}
                  </div>
                  <SegmentedControl size="small" value={conceded ? 'concede' : 'dispute'} onValueChange={(v) => toggle(f.type, 'concede', v === 'concede')}
                    options={[{ value: 'dispute', label: '다툰다' }, { value: 'concede', label: '양보한다' }]} />
                </li>
              )
            })}</ul>
          )}
        </Panel>
        <Panel code="NEGO" title="감액 후보" desc="협상으로 주장할 수 있는 몫. 기본은 주장하지 않습니다">
          {!negos.length ? <p className="faint dm-pad">감액 후보가 없습니다.</p> : (
            <ul className="dm-choices">{negos.map((p) => {
              const key = negoKey(p)
              const on = choices.claim_nego.includes(key)
              return (
                <li key={key}>
                  <div className="dm-choice-main">
                    <b>{NEGO[p.kind] ?? p.kind} <span className={`chip ${p.strength === '강' ? 'green' : 'amber'}`}>근거 {p.strength}</span></b>
                    <span className="faint tiny num">{timeText(p.start).slice(5)} ~ {timeText(p.end).slice(11)} · {hoursText(p.hours)}{p.reduce_cents ? ` · −${usd(p.reduce_cents)}` : ''}</span>
                    <span className="tiny">{p.reason} · 지금 계산: {p.in_default}</span>
                    <span className="tiny faint">{p.basis}</span>
                    {p.quote && <span className="tiny faint">“{p.quote}” (SOF)</span>}
                  </div>
                  {live.has(key)
                    ? <SegmentedControl size="small" value={on ? 'claim' : 'skip'} onValueChange={(v) => toggle(key, 'claim_nego', v === 'claim')}
                      options={[{ value: 'skip', label: '안 한다' }, { value: 'claim', label: '주장한다' }]} />
                    : <span className="faint tiny">이미 뺀 구간</span>}
                </li>
              )
            })}</ul>
          )}
        </Panel>
      </div>
      <div className="dm-two">
        <Panel code="PER-ITEM" title="하나만 바꿨을 때 영향" desc="기준(모두 다툼 · 감액 주장 안 함)에서 하나만 바꾼 값. 서로 합하지 않습니다">
          <table className="dt"><tbody>{scen.per_item.map((p) => {
            const nego = p.key.includes('#') // 쟁점은 양보하면 늘고, 감액 후보는 주장하면 준다
            return <tr key={p.key}><td>{label(p.key)} <span className="faint tiny">{nego ? '주장하면' : '양보하면'}</span></td><td className={`r num ${nego ? 'c-green' : 'c-red'}`}>{nego ? '−' : '+'}{usd(p.amount_impact_cents_alone)}</td></tr>
          })}</tbody></table>
          {!scen.per_item.length && <p className="faint dm-pad">바꿀 항목이 없습니다.</p>}
        </Panel>
        <Panel code="NOTES" title="알아 둘 것">
          {scen.notes.length ? <ul className="dm-list dm-pad">{scen.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p className="faint dm-pad">없습니다.</p>}
        </Panel>
      </div>
      <Panel code="SAVED" title="저장한 조합" desc="이름을 붙여 저장하고 비교합니다(시연판은 메모리에만, 새로고침하면 사라짐)"
        actions={<form className="dm-save" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save() }}>
          <InputGroup size="small" value={name} onChange={(e) => setName(e.target.value)} placeholder="조합 이름 (예: 이동만 양보)" aria-label="조합 이름" />
          <Button size="small" type="submit" icon="floppy-disk" text="지금 조합 저장" disabled={!name.trim()} />
        </form>}>
        {!saved.length ? <p className="faint dm-pad">저장한 조합이 없습니다.</p> : (
          <table className="dt">
            <thead><tr><th>이름</th><th>양보</th><th>감액 주장</th><th className="r">낼 금액</th><th className="r">다툼 없는 몫</th><th className="r">노출</th><th aria-label="동작" /></tr></thead>
            <tbody>{saved.map((s, i) => (
              <tr key={s.name}>
                <td>{s.name}<div className="faint tiny">{s.by} · {timeText(s.at).slice(5)}</div></td>
                <td className="tiny">{s.choices.concede.map(label).join(', ') || '—'}</td>
                <td className="tiny">{s.choices.claim_nego.map(label).join(', ') || '—'}</td>
                <td className="r num">{usd(cmp[i]?.amount_cents)}</td>
                <td className="r num">{usd(cmp[i]?.undisputed_cents)}</td>
                <td className="r num c-red">{usd(cmp[i]?.exposure_cents)}</td>
                <td className="dm-acts">
                  <Button size="small" variant="minimal" text="불러오기" onClick={() => setChoices(pick, s.choices)} />
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${s.name} 지우기`} onClick={async () => setSaved(await saveScenario(pick, s.name, null, by))} />
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
    </div>
  )
}
