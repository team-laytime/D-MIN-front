import Panel from "../common/Panel.jsx";
import { STAGE_FLOW, STAGE, usd, timeText, ACTIONS } from "../../utils/demurrage.js";
import St from "../common/St.jsx";
import { Button, Alert, FormGroup, InputGroup } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function WorkflowPanelView({
  act,
  allowed,
  amount,
  amountOk,
  askFinish,
  at,
  blocked,
  busy,
  doVoid,
  err,
  fin,
  finish,
  formLabel,
  labelOf,
  live,
  money,
  note,
  open,
  run,
  setAct,
  setAmount,
  setAskFinish,
  setErr,
  setNote,
  setVoidNote,
  setVoiding,
  showFinish,
  stale,
  submit,
  voidNote,
  voided,
  voiding,
  w,
  warn,
  why
}) {
  const cx = useCssClassNames([styles]);
  return <Panel code="STAGE" title="처리 상태" desc="대조 결과와 따로, 담당자가 진행하는 단계입니다. 기록은 지우지 않고 쌓입니다">
      <div className={cx("dm-stage-row")}>
        <ol className={cx("dm-stage")} aria-label="처리 단계">
          {STAGE_FLOW.map((k, i) => <li key={k} className={cx(i < at ? 'done' : i === at ? 'on' : '')} aria-current={i === at ? 'step' : undefined}>{STAGE[k].label}</li>)}
        </ol>
        {w.stage === 'on_hold' && <St tone="bad">보류 중</St>}
        {money.map(([l, v]) => <span key={l} className={cx("tiny")}>{l} <b className={cx("num")}>{usd(v)}</b></span>)}
      </div>
      <div className={cx("dm-stage-acts")}>
        {showFinish && <Button size="small" intent="primary" icon="tick-circle" text={fin ? '다시 끝내기' : '검토 끝내기'} disabled={busy || blocked} title={blocked ? '대조를 막는 이유를 먼저 해결해 주세요' : '수정 이력으로 양식 기억을 갱신하고 검토를 마칩니다'} onClick={() => setAskFinish(true)} />}
        {allowed.map(([k, a]) => <Button key={k} size="small" intent={k === 'hold' ? 'none' : 'primary'} variant={k === 'hold' ? 'minimal' : act === k ? 'solid' : 'outlined'} text={a.label} disabled={busy || !!why(k)} title={why(k) ?? undefined} onClick={() => open(k)} />)}
        {allowed.some(([k]) => why(k)) && <span className={cx("faint tiny")}>{why('offer')}</span>}
        {fin && <span className={cx("tiny dm-stage-fin")}>검토 끝냄 <span className={cx("num")}>{timeText(fin.at).slice(5)}</span> · {fin.by} → 양식 {fin.form_id}{stale && <span className={cx("c-amber")}> · 끝낸 뒤 바뀐 것 있음</span>}</span>}
        {!act && err && <span className={cx("c-red tiny")}>{err}</span>}
      </div>
      <Alert isOpen={askFinish} intent="primary" icon="tick-circle" cancelButtonText="취소" confirmButtonText="검토 끝내기" canEscapeKeyCancel canOutsideClickCancel onConfirm={finish} onCancel={() => setAskFinish(false)}>
        <p>검토를 끝냅니다. 이 청구의 수정 이력 {run.edits_log.length}건으로 {formLabel} 기억을 갱신합니다{run.extract?.form?.id ? '' : '(새 양식 번호를 받습니다)'}. 다시 끝내면 앞 기록을 바꿔 넣습니다.</p>
      </Alert>
      {act && <form className={cx("dm-stage-form")} onSubmit={submit}>
          {ACTIONS[act].amount && <FormGroup label={`${ACTIONS[act].amount}(USD)`} labelFor="dm-wf-amount" inline>
              <InputGroup id="dm-wf-amount" className={cx("num")} value={amount} onChange={e => setAmount(e.target.value)} autoFocus inputMode="decimal" aria-describedby={warn ? 'dm-wf-warn' : undefined} />
            </FormGroup>}
          {warn && <span id="dm-wf-warn" className={cx(`tiny ${amountOk ? 'c-amber' : 'c-red'}`)} role="status">{warn}</span>}
          <FormGroup label={ACTIONS[act].note ? '사유' : '메모(선택)'} labelFor="dm-wf-note" inline>
            <InputGroup id="dm-wf-note" value={note} onChange={e => setNote(e.target.value)} placeholder={act === 'counter' ? '예) 선주 메일 회신' : ''} autoFocus={!ACTIONS[act].amount} />
          </FormGroup>
          <Button size="small" intent="primary" type="submit" text={`${ACTIONS[act].label} 기록`} loading={busy} disabled={ACTIONS[act].amount && !amountOk || ACTIONS[act].note && !note.trim()} />
          <Button size="small" variant="minimal" text="취소" onClick={() => setAct(null)} />
          {err && <span className={cx("c-red tiny")}>{err}</span>}
        </form>}
      {voiding && <form className={cx("dm-stage-form")} onSubmit={doVoid}>
          <span className={cx("tiny")}>「{labelOf(w.events[live])}」 기록을 취소합니다. 기록은 지우지 않고 취소 줄이 남습니다.</span>
          <FormGroup label="취소 사유" labelFor="dm-wf-void" inline>
            <InputGroup id="dm-wf-void" value={voidNote} onChange={e => setVoidNote(e.target.value)} placeholder="예) 합의액 잘못 입력" autoFocus />
          </FormGroup>
          <Button size="small" intent="danger" type="submit" text="기록 취소" loading={busy} disabled={!voidNote.trim()} />
          <Button size="small" variant="minimal" text="닫기" onClick={() => setVoiding(false)} />
          {err && <span className={cx("c-red tiny")}>{err}</span>}
        </form>}
      {w.events.length > 0 && <table className={cx("dt dm-stage-log")}>
          <colgroup><col className={cx("dm-c-at")} /><col className={cx("dm-c-by")} /><col className={cx("dm-c-act")} /><col /><col className={cx("dm-c-amt")} /><col className={cx("dm-c-fix")} /></colgroup>
          <thead><tr><th>일시</th><th>담당자</th><th>처리</th><th>메모</th><th className={cx("r")}>금액</th><th aria-label="정정" /></tr></thead>
          <tbody>{w.events.map((e, idx) => ({
          e,
          idx
        })).reverse().map(({
          e,
          idx
        }) => <tr key={idx} className={cx(voided.has(idx) ? 'dm-voided' : '')}>
              <td className={cx("num")}>{timeText(e.at).slice(5)}</td><td>{e.by}</td>
              <td>{labelOf(e)}{voided.has(idx) && <span className={cx("faint tiny")}> (취소됨)</span>}</td>
              <td className={cx("tiny")}>{e.action === 'void' ? `「${labelOf(w.events[e.ref])}」 취소 · ${e.note}` : e.note ?? ''}</td>
              <td className={cx("r num")}>{e.amount_cents != null ? usd(e.amount_cents) : '—'}</td>
              <td className={cx("dm-acts")}>{idx === live && !act && <Button size="small" variant="minimal" text="취소" title="이 기록을 취소하고 앞 단계로 되돌립니다" onClick={() => {
              setVoiding(true);
              setVoidNote('');
              setErr(null);
            }} disabled={busy} />}</td>
            </tr>)}</tbody>
        </table>}
    </Panel>;
}
export default withStyles(WorkflowPanelView, [styles]);
