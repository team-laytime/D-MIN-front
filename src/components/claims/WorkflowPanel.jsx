import { useState } from "react";
import { finishReview, getRun, voidLast, workflowAction } from "../../api/demurrage.js";
import { ACTIONS, usd, lastLive, STAGE_FLOW } from "../../utils/demurrage.js";
import WorkflowPanelView from "./WorkflowPanelView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
// 처리 상태: 접수 → 검토 중 → 협상 중 → 합의 → 지급 완료(+ 보류). 대조 결과와 따로 사람이 진행하는 단계이고, 기록은 덧붙이기만 한다(서버 저장).
// 「선주에게 의견 보냄」은 검토를 끝낸 뒤(양식 줄의 「검토 끝내기」)에만. 금액 기본값: 제안 = 선택한 시나리오 예상 지급액, 역제안 = 청구액, 합의 = 마지막 역제안 · 제안, 지급 = 합의액.
function WorkflowPanel({
  run,
  scen,
  by,
  onDone
}) {
  const w = run.workflow;
  const [act, setAct] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const claimed = run.reconcile.claimed?.amount_cents ?? run.extract?.claim_totals?.amount_cents ?? null;
  const suggest = {
    offer: scen?.amount_cents ?? w.offer_cents,
    counter: w.counter_cents ?? claimed,
    agree: w.counter_cents ?? w.offer_cents,
    pay: w.agreed_cents
  };
  // 검토 끝내기(= 양식 기억 기록 record_review)도 여기서: 검토 중이거나, 끝낸 뒤 수정 · 양식이 바뀌었을 때
  const fin = run.finished;
  const stale = fin && (fin.stale || fin.edits !== run.edits_log.length);
  const reviewDone = fin && !stale;
  const blocked = run.pipeline.blockers.length > 0 || !run.extract;
  const showFinish = run.extract && (w.stage === 'reviewing' && !reviewDone || stale);
  const [askFinish, setAskFinish] = useState(false);
  const formLabel = run.extract?.form?.id ? `양식 ${run.extract.form.id}` : '새 양식';
  const finish = async () => {
    setAskFinish(false);
    setBusy(true);
    setErr(null);
    try {
      await finishReview(run.claim_id, by);
      onDone(await getRun(run.claim_id));
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  const why = k => k === 'offer' && w.stage === 'reviewing' && !reviewDone ? '먼저 「검토 끝내기」를 해 주세요' : null;
  const allowed = Object.entries(ACTIONS).filter(([, a]) => a.from.includes(w.stage));
  const open = k => {
    setAct(k);
    setNote('');
    setErr(null);
    setAmount(suggest[k] != null ? (suggest[k] / 100).toFixed(2) : '');
  };
  // 금액 입력: 쉼표 · 띄어쓰기는 빼고 읽는다(1,000 → 1000). 청구액보다 크거나 지급액이 합의액과 다르면 경고만(막지 않음)
  const parsed = amount.trim() === '' ? NaN : Number(amount.replace(/[,\s]/g, ''));
  const amountOk = Number.isFinite(parsed) && parsed >= 0;
  const cents = amountOk ? Math.round(parsed * 100) : null;
  const warn = !act || !ACTIONS[act].amount || amount.trim() === '' ? null : !amountOk ? '숫자로 넣어 주세요(쉼표는 괜찮습니다)' : act === 'pay' && w.agreed_cents != null && cents !== w.agreed_cents ? `합의액 ${usd(w.agreed_cents)}과 다릅니다. 맞는지 확인해 주세요` : ['offer', 'agree', 'pay'].includes(act) && claimed != null && cents > claimed ? `청구액 ${usd(claimed)}보다 큽니다. 맞는지 확인해 주세요` : null;
  // 기록 정정: 마지막 기록을 지우지 않고 「기록 취소」 줄을 덧붙인다(사유 필수)
  const live = lastLive(w.events);
  const [voiding, setVoiding] = useState(false);
  const [voidNote, setVoidNote] = useState('');
  const doVoid = async e => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      onDone(await voidLast(run.claim_id, voidNote, by));
      setVoiding(false);
      setVoidNote('');
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  const voided = new Set(w.events.filter(e => e.action === 'void').map(e => e.ref));
  const labelOf = e => ACTIONS[e.action]?.label ?? (e.action === 'void' ? '기록 취소' : e.action);
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      onDone(await workflowAction(run.claim_id, act, {
        amount_cents: ACTIONS[act].amount ? cents : undefined,
        note: note.trim() || undefined
      }, by));
      setAct(null);
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  const at = STAGE_FLOW.indexOf(w.stage === 'on_hold' ? w.before : w.stage);
  const money = [['우리 제안액', w.offer_cents], ['선주 역제안액', w.counter_cents], ['합의액', w.agreed_cents], ['지급액', w.paid_cents]].filter(([, v]) => v != null);
  return <WorkflowPanelView act={act} allowed={allowed} amount={amount} amountOk={amountOk} askFinish={askFinish} at={at} blocked={blocked} busy={busy} doVoid={doVoid} err={err} fin={fin} finish={finish} formLabel={formLabel} labelOf={labelOf} live={live} money={money} note={note} open={open} run={run} setAct={setAct} setAmount={setAmount} setAskFinish={setAskFinish} setErr={setErr} setNote={setNote} setVoidNote={setVoidNote} setVoiding={setVoiding} showFinish={showFinish} stale={stale} submit={submit} voidNote={voidNote} voided={voided} voiding={voiding} w={w} warn={warn} why={why} />;
}

// 받은 서류: 검토에 필요한 서류(청구서 · laytime 계산서 · SOF · NOR)가 다 왔는지. 빠진 것은 그 자리에서 올린다.
export default withStyles(WorkflowPanel, [styles]);
