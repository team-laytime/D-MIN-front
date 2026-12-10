import ClaimActs from "./primitives/ClaimActs.jsx";
import ClaimStageLog from "./primitives/ClaimStageLog.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { STAGE_FLOW, STAGE, usd, timeText, ACTIONS, logRows, eventAmountText } from "../../utils/demurrage.js";
import { formNo } from "../../utils/contract.js";
import St from "../common/St.jsx";
import { Button, Alert, Checkbox, Dialog, DialogBody, FormGroup, HTMLSelect, InputGroup } from "@blueprintjs/core";
import OfferMailDialog from "./OfferMailDialog.jsx";
import MailRecordDialog from "./MailRecordDialog.jsx";
import DecisionMemo from "./DecisionMemo.jsx";
function WorkflowPanelView({
  act,
  logOpen,
  setLogOpen,
  allowed,
  amount,
  amountOk,
  noAmount,
  setNoAmount,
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
  mail,
  setMail,
  bodyText,
  draftMail,
  drafting,
  draftLabel,
  drafted,
  instruction,
  setInstruction,
  draftStale,
  replyMail,
  setReplyMail,
  replyMails,
  mailAmounts,
  showMail,
  setShowMail,
  stale,
  submit,
  voidNote,
  voided,
  voiding,
  w,
  warn,
  why,
  decisionMemo,
  savedMemo,
  openSavedMemo,
  closeSavedMemo
}) {
  return <Panel code="STAGE" title="처리 상태" desc="이 청구를 어디까지 처리했는지 표시합니다. 아래 버튼으로 다음 단계로 넘기고, 넘긴 기록은 남습니다">
      <ClaimStageRow className={"dm-stage-row"}>
        <ClaimStage className={"dm-stage"} aria-label="처리 단계">
          {STAGE_FLOW.map((k, i) => <li key={k} className={i < at ? 'done' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{STAGE[k].label}</li>)}
        </ClaimStage>
        {w.stage === 'on_hold' && <St tone="bad">보류 중</St>}
        {money.map(([l, v]) => <span key={l} className={"tiny"}>{l} <b className={"num"}>{usd(v)}</b></span>)}
      </ClaimStageRow>
      <ClaimStageActs className={"dm-stage-acts"}>
        {showFinish && <Button size="small" intent="primary" icon="tick-circle" text={fin ? '다시 끝내기' : '검토 끝내기'} disabled={busy || blocked} title={blocked ? '대조를 막는 이유를 먼저 해결해 주세요' : '수정 이력으로 양식 기억을 갱신하고 검토를 마칩니다'} onClick={() => setAskFinish(true)} />}
        {allowed.map(([k, a]) => <Button key={k} size="small" intent={k === 'hold' ? 'none' : 'primary'} variant={k === 'hold' ? 'minimal' : act === k ? 'solid' : 'outlined'} text={a.label} disabled={busy || !!why(k)} title={why(k) ?? undefined} onClick={() => open(k)} />)}
        {allowed.some(([k]) => why(k)) && <span className={"faint tiny"}>{why('offer')}</span>}
        {fin && <ClaimStageFin className={"tiny dm-stage-fin"}>검토 끝냄 <span className={"num"}>{timeText(fin.at).slice(5)}</span> · {fin.by} → <span title={fin.form_id}>양식 {formNo(fin.form_id)}</span>{stale && <span className={"c-amber"}> · 끝낸 뒤 바뀐 것 있음</span>}</ClaimStageFin>}
        {!act && err && <span className={"c-red tiny"}>{err}</span>}
      </ClaimStageActs>
      <Alert isOpen={askFinish} intent="primary" icon="tick-circle" cancelButtonText="취소" confirmButtonText="검토 끝내기" canEscapeKeyCancel canOutsideClickCancel onConfirm={finish} onCancel={() => setAskFinish(false)}>
        <p>{run.extract?.form?.id ? `이 청구서는 전에 본 서식(${formLabel})입니다.` : '이 청구서는 처음 보는 서식입니다.'} 검토를 끝내면 이 서식{run.edits_log.length ? `과 검토하며 고친 내용 ${run.edits_log.length}건` : ''}을 기억해 두었다가, 같은 서식의 청구서가 다시 오면 더 정확하게 읽습니다.</p>
        <p className={"faint tiny"}>끝낸 뒤에 값을 더 고치면 「다시 끝내기」로 고친 내용을 다시 기억시킬 수 있습니다.</p>
      </Alert>
      {act === 'offer' && <OfferMailDialog amount={amount} setAmount={setAmount} amountOk={amountOk} warn={warn} mail={mail} setMail={setMail} bodyText={bodyText} draftMail={draftMail} drafting={drafting} draftLabel={draftLabel} draftToken={drafted?.n} draftNote={drafted?.note} notFound={drafted?.notFound} instruction={instruction} setInstruction={setInstruction} draftStale={draftStale} busy={busy} err={err} onSubmit={submit} onClose={() => setAct(null)} />}
      {act && act !== 'offer' && <ClaimStageForm className={"dm-stage-form"} onSubmit={submit}>
          {decisionMemo && <DecisionMemo {...decisionMemo} />}
          {act === 'counter' && <Checkbox label="금액 없는 회신" checked={noAmount} onChange={e => setNoAmount(e.target.checked)} />}
          {ACTIONS[act].amount && !noAmount && <FormGroup label={`${ACTIONS[act].amount}(USD)`} labelFor="dm-wf-amount" inline>
              <InputGroup id="dm-wf-amount" className={"num"} value={amount} onChange={e => setAmount(e.target.value)} autoFocus inputMode="decimal" aria-describedby={warn ? 'dm-wf-warn' : undefined} />
            </FormGroup>}
          {mailAmounts && !noAmount && <span className={"faint tiny"} role="status">{mailAmounts.hint}{mailAmounts.choices.map(c => <Button key={c} size="small" variant="minimal" className={"num"} text={usd(c)} onClick={() => setAmount((c / 100).toFixed(2))} />)}</span>}
          {warn && <span id="dm-wf-warn" className={`tiny ${amountOk ? 'c-amber' : 'c-red'}`} role="status">{warn}</span>}
          {['counter', 'agree'].includes(act) && (replyMails.length ? <FormGroup label="근거 메일" labelFor="dm-wf-mail" inline>
                <HTMLSelect id="dm-wf-mail" value={replyMail} onChange={e => setReplyMail(e.target.value)} options={[{
              value: '',
              label: '붙이지 않음'
            }, ...replyMails]} style={{
              maxWidth: 360
            }} />
              </FormGroup> : <span className={"faint tiny"}>선주 회신 메일은 메일함 「선주 메일 받기」로 넣으면 여기서 고를 수 있습니다</span>)}
          <FormGroup label={ACTIONS[act].note ? '사유' : '메모(선택)'} labelFor="dm-wf-note" inline>
            <InputGroup id="dm-wf-note" value={note} onChange={e => setNote(e.target.value)} placeholder={act === 'counter' ? '예) 선주 메일 회신' : ''} autoFocus={!ACTIONS[act].amount} />
          </FormGroup>
          <Button size="small" intent="primary" type="submit" text="저장" loading={busy} disabled={ACTIONS[act].amount && !amountOk || ACTIONS[act].note && !note.trim()} />
          <Button size="small" variant="minimal" text="취소" onClick={() => setAct(null)} />
          {err && <span className={"c-red tiny"}>{err}</span>}
        </ClaimStageForm>}
      {voiding && <ClaimStageForm className={"dm-stage-form"} onSubmit={doVoid}>
          <span className={"tiny"}>「{labelOf(w.events[live])}」 기록을 취소합니다. 기록은 지우지 않고 취소 줄이 남습니다.</span>
          <FormGroup label="취소 사유" labelFor="dm-wf-void" inline>
            <InputGroup id="dm-wf-void" value={voidNote} onChange={e => setVoidNote(e.target.value)} placeholder="예) 합의액 잘못 입력" autoFocus />
          </FormGroup>
          <Button size="small" intent="danger" type="submit" text="기록 취소" loading={busy} disabled={!voidNote.trim()} />
          <Button size="small" variant="minimal" text="닫기" onClick={() => setVoiding(false)} />
          {err && <span className={"c-red tiny"}>{err}</span>}
        </ClaimStageForm>}
      {w.events.length > 0 && <ClaimStageLog className={"dt dm-stage-log"}>
          <colgroup><col className={"dm-c-at"} /><col className={"dm-c-by"} /><col className={"dm-c-act"} /><col /><col className={"dm-c-amt"} /><col className={"dm-c-fix"} /></colgroup>
          <thead><tr><th>일시</th><th>담당자</th><th>처리</th><th>메모</th><th className={"r"}>금액</th><th aria-label="정정" /></tr></thead>
          <tbody>{logRows(w.events.map((e, idx) => ({
          e,
          idx
        })).reverse(), logOpen).shown.map(({
          e,
          idx
        }) => <tr key={idx} className={voided.has(idx) ? 'dm-voided' : ''}>
              <td className={"num"}>{timeText(e.at).slice(5)}</td><td>{e.by}</td>
              <td>{labelOf(e)}{voided.has(idx) && <span className={"faint tiny"}> (취소됨)</span>}</td>
              <td className={"tiny"}>{e.action === 'void' ? `「${labelOf(w.events[e.ref])}」 취소 · ${e.note}` : e.note ?? ''}
                {(e.mail || e.owner_mail) && <Button size="small" variant="minimal" icon="envelope" text={e.mail ? '보낸 메일' : '선주 메일'} onClick={() => setShowMail(e)} />}
                {openSavedMemo && ['agree', 'pay'].includes(e.action) && !voided.has(idx) && <Button size="small" variant="minimal" icon="document" text="결정 메모" onClick={() => openSavedMemo(idx)} />}</td>
              <td className={"r num"}>{eventAmountText(e)}</td>
              <ClaimActs className={"dm-acts"}>{idx === live && !act && <Button size="small" variant="minimal" text="취소" title="이 기록을 취소하고 앞 단계로 되돌립니다" onClick={() => {
              setVoiding(true);
              setVoidNote('');
              setErr(null);
            }} disabled={busy} />}</ClaimActs>
            </tr>)}</tbody>
        </ClaimStageLog>}
      {logRows(w.events, logOpen).hidden > 0 && <Button size="small" variant="minimal" icon="chevron-down" text={`앞 기록 ${logRows(w.events, logOpen).hidden}건 모두 보기`} onClick={() => setLogOpen(true)} />}
      {logOpen && logRows(w.events, false).hidden > 0 && <Button size="small" variant="minimal" icon="chevron-up" text="최근 기록만 보기" onClick={() => setLogOpen(false)} />}
      {savedMemo && <Dialog isOpen onClose={closeSavedMemo} title="그때 본 지급 결정 메모" icon="document">
          <DialogBody><DecisionMemo saved timeline={[]} checks={[]} memo={savedMemo} /></DialogBody>
        </Dialog>}
      {showMail && <MailRecordDialog event={showMail} onClose={() => setShowMail(null)} />}
    </Panel>;
}
export default WorkflowPanelView;
const ClaimStageRow = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 10px 12px 6px;
`;
const ClaimStage = styled.ol`
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    padding: 4px 12px;
    border: 1px solid var(--line);
    margin-right: -1px;
    font-size: 12px;
    color: var(--fg-3);
  }
  & li.done {
    color: var(--fg);
  }
  & li.done::before {
    content: '✓ ';
    color: var(--green, currentColor);
  }
  & li.on {
    background: var(--accent-wash);
    border-color: var(--accent);
    color: var(--fg);
    font-weight: 600;
    position: relative;
    z-index: 1;
  }
`;
const ClaimStageActs = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 0 12px 10px;
`;
const ClaimStageFin = styled.span`
  margin-left: auto;
`;
const ClaimStageForm = styled.form`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-top: 1px solid var(--line);

  & .bp6-form-group {
    margin: 0;
  }
`;
