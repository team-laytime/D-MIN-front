import { useEffect, useRef, useState } from "react";
import { finishReview, getDecisionMemo, getRun, ownerMailAmounts, requestDecisionMemo, restartNegotiationPrep, requestMailDraft, voidLast, workflowAction } from "../../api/demurrage.js";
import { ACTIONS, usd, lastLive, isReplyFromOffer, counterFromMail, nextCounterAmount, defaultReplyMail, replyToOpen, STAGE_FLOW, isDraftStale, mailDraftLabel, mailDraftRequest, shouldConfirmOverwrite, droppedNote, shouldPollPrep, PREP_POLL_MS, decisionChecks, decisionTimeline } from "../../utils/demurrage.js";
import { formNo } from "../../utils/contract.js";
import { choicesOf, clearReply, setChoices, useDemurrage } from "../../hooks/useDemurrage.js";
import NegotiationPrepPanel from "./NegotiationPrepPanel.jsx";
import WorkflowPanelView from "./WorkflowPanelView.jsx";
import { useApp } from "../../stores/AppProvider.jsx";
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
  const [noAmount, setNoAmount] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  // 협상 근거: 의견 보냄은 선주에게 보낼 메일(body null = 제안액으로 채운 기본 본문), 선주 회신 · 합의는 메일함에 받은 선주 메일 중 하나
  const [mail, setMail] = useState(null);
  const [replyMail, setReplyMail] = useState('');
  const [showMail, setShowMail] = useState(null);
  const [logOpen, setLogOpen] = useState(false);
  // AI 초안: 부르는 중 · 출처 표시(「AI 초안」 · 「규칙 초안(까닭)」)
  const [drafting, setDrafting] = useState(false);
  const [draftLabel, setDraftLabel] = useState(null);
  // 받은 AI 초안과 그때 제시액(바뀌면 본문의 제시액이 옛 값)
  const [drafted, setDrafted] = useState(null);
  const [instruction, setInstruction] = useState('');
  // 지급 결정 메모(합의 · 지급 창): 창을 열 때 한 번 묻는다. 다시 열거나 다른 청구로 바뀌면 순번이 올라 늦은 답은 버린다
  const [memo, setMemo] = useState(null);
  // 처리 기록의 합의 · 지급 줄에서 연 그때 메모(null이면 닫힘)
  const [savedMemo, setSavedMemo] = useState(null);
  const openSavedMemo = getDecisionMemo ? async seq => {
    try {
      setSavedMemo(await getDecisionMemo(run.claim_id, seq));
    } catch {
      setSavedMemo({ failed: true });
    }
  } : null;
  const memoAsk = useRef(0);
  useEffect(() => () => {
    memoAsk.current += 1;
    setInstruction(''); // 다른 청구로 바뀌면 앞 청구에서 쓴 요청은 버린다
  }, [run.claim_id]);
  const {
    serverAlerts
  } = useApp();
  const replyMails = serverAlerts.filter(a => a.action?.ownerMailId && isReplyFromOffer(a, w.events)).map(a => ({
    value: String(a.action.ownerMailId),
    label: `${a.at.slice(5, 16)} · ${a.from} · ${a.title.replace(/^\[선주 (청구|회신)\]\s*/, '')}`
  }));
  const claimed = run.reconcile.claimed?.amount_cents ?? run.extract?.claim_totals?.amount_cents ?? null;
  const suggest = {
    offer: scen?.amount_cents ?? w.offer_cents,
    // 역제안은 고른 회신 메일에서 읽어 채운다(아래). 청구액을 넣어 두면 그대로 저장되기 쉬워 비워 둔다
    counter: null,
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
  const formLabel = run.extract?.form?.id ? `양식 ${formNo(run.extract.form.id)}` : '새 양식';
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
  // cents: 협상 준비 제시안을 고른 경우 그 엔진 금액(시나리오가 다시 계산되기 전에 창이 열리므로)
  const open = (k, cents = suggest[k]) => {
    setAct(k);
    setNoAmount(false);
    setNote('');
    setErr(null);
    setAmount(cents != null ? (cents / 100).toFixed(2) : '');
    // 메일함 「선주 회신」에서 왔으면 그 메일이 먼저 골라져 있게(바꿀 수 있음)
    setReplyMail(['counter', 'agree'].includes(k) ? defaultReplyMail(serverAlerts, run.claim_id, w.events, k) : '');
    setDraftLabel(null);
    setDrafted(null);
    setInstruction('');
    askMemo(k);
    const c = run.owner_contact;
    setMail(k !== 'offer' ? null : {
      to: c?.address ?? '',
      subject: c?.subject ? `Re: ${c.subject}` : `${run.vessel} - demurrage claim ${run.claim_id}`,
      body: null
    });
  };
  // 메일함 「청구 … 열기 — 선주 회신으로 기록」에서 왔으면 회신 기록 칸을 그 메일로 바로 연다(금액 칸에 초점 → 화면이 그 칸으로 감)
  const { reply } = useDemurrage();
  const replyMailId = replyToOpen(reply, run.claim_id, w.stage);
  useEffect(() => {
    if (reply?.claimId !== run.claim_id) return;
    clearReply();
    if (!replyMailId) return;
    open('counter');
    setReplyMail(replyMailId);
  }, [reply, run.claim_id, replyMailId]); // eslint-disable-line react-hooks/exhaustive-deps
  // 역제안: 근거 메일을 고르면(바꾸면) 그 메일의 달러 금액을 읽는다. 하나면 칸을 채우고, 하나로 못 읽으면 앞 메일에서 채운 값을 비운다.
  // 직접 고친 값은 덮지 않는다(nextCounterAmount)
  const [mailAmounts, setMailAmounts] = useState(null);
  const filled = useRef('');
  const amountNow = useRef(amount);
  amountNow.current = amount;
  useEffect(() => {
    setMailAmounts(null);
    if (act !== 'counter' || !ownerMailAmounts) return;
    // 갱신 함수 안에서 filled를 바꾸면 StrictMode가 두 번 불러 답이 달라진다. 지금 칸 값(amountNow)으로 밖에서 정한다
    const refill = fill => {
      const next = nextCounterAmount(amountNow.current, filled.current, fill);
      if (next === amountNow.current) return;
      filled.current = next;
      setAmount(next);
    };
    if (!replyMail) {
      refill(null);
      return;
    }
    let live = true;
    // 원 청구액 · 우리가 앞서 제시한 금액은 선주 제안이 아니다(서버가 제안액을 못 골랐을 때 고를 금액에서 뺀다)
    const known = [claimed, ...w.events.filter(e => e.action === 'offer').map(e => e.amount_cents)].filter(c => c != null);
    ownerMailAmounts(Number(replyMail), run.claim_id).then(amounts => {
      if (!live) return;
      const read = counterFromMail(amounts, known);
      setMailAmounts(read);
      refill(read.fill);
    }, () => {
      if (!live) return;
      setMailAmounts(null);
      refill(null);
    });
    return () => { live = false; };
  }, [act, replyMail]);
  const askMemo = async k => {
    const ask = ++memoAsk.current;
    setMemo(null);
    if (!['agree', 'pay'].includes(k) || !requestDecisionMemo) return;
    setMemo({ loading: true });
    try {
      const r = await requestDecisionMemo(run.claim_id);
      if (memoAsk.current === ask) setMemo(r);
    } catch {
      // 메모가 없어도 창은 그대로 쓴다
      if (memoAsk.current === ask) setMemo({ failed: true });
    }
  };
  // 금액 입력: 쉼표 · 띄어쓰기는 빼고 읽는다(1,000 → 1000). 청구액보다 크거나 지급액이 합의액과 다르면 경고만(막지 않음)
  const parsed = amount.trim() === '' ? NaN : Number(amount.replace(/[,\s]/g, ''));
  const amountOk = act === 'counter' && noAmount || Number.isFinite(parsed) && parsed >= 0;
  const cents = amountOk && !noAmount ? Math.round(parsed * 100) : null;
  const bodyText = mail?.body ?? offerBody(run, claimed, cents, by);
  // 「AI 초안」: 창의 제시액 · 고른 시나리오로 서버가 본문을 만든다. 서버를 못 부르면 본문은 그대로 두고 오류만
  const draftMail = async () => {
    if (shouldConfirmOverwrite(mail?.body) && !window.confirm('지금 본문을 AI 초안으로 바꿀까요?')) return;
    setErr(null);
    setDrafting(true);
    const asked = cents;
    try {
      const r = await requestMailDraft(run.claim_id, mailDraftRequest(
        asked,
        // 시나리오 계산(scen)은 늦게 오거나 실패할 수 있어 지금 고른 조합을 저장소에서 바로 읽는다
        choicesOf(run.claim_id),
        instruction
      ));
      setMail(m => ({ ...m, body: r.body }));
      setDraftLabel(mailDraftLabel(r.source, r.reason));
      setDrafted(d => ({ cents: asked, body: r.body, n: (d?.n ?? 0) + 1, note: droppedNote(r.notes), notFound: r.asked === 'NOT_FOUND' }));
    } catch (x) {
      setErr(x.message);
    } finally {
      setDrafting(false);
    }
  };
  // 합의 · 지급 금액 확인은 메모의 확인 줄과 같은 규칙(첫 실패 줄을 경고로). 의견 보냄은 청구액만 본다
  const deciding = ['agree', 'pay'].includes(act);
  const checks = deciding ? decisionChecks(act, cents, w, claimed) : [];
  const failed = checks.find(c => !c.ok);
  const warn = !act || !ACTIONS[act].amount || noAmount || amount.trim() === '' ? null : !amountOk ? '숫자로 넣어 주세요(쉼표는 괜찮습니다)' : failed ? `${failed.text}. 맞는지 확인해 주세요` : act === 'offer' && claimed != null && cents > claimed ? `청구액 ${usd(claimed)}보다 큽니다. 맞는지 확인해 주세요` : null;
  // 협상 준비가 창을 연 뒤 끝나면(READY · 건너뜀) 메모를 다시 만든다(선주 새 주장 · 규칙 문단이 그 판정에서 나옴)
  const prepStatus = run.negotiation_prep?.status;
  const memoPrep = useRef(prepStatus);
  useEffect(() => {
    const before = memoPrep.current;
    memoPrep.current = prepStatus;
    if (before === 'PENDING' && prepStatus !== 'PENDING' && ['agree', 'pay'].includes(act)) askMemo(act);
  });
  const decisionMemo = deciding ? { timeline: decisionTimeline(w.events, claimed), memo, checks, prepPending: prepStatus === 'PENDING' } : null;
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
        amount_cents: ACTIONS[act].amount && !(act === 'counter' && noAmount) ? cents : undefined,
        note: note.trim() || undefined,
        mail: act === 'offer' ? {
          to: mail.to.trim(),
          subject: mail.subject.trim(),
          body: bodyText
        } : undefined,
        owner_mail_id: replyMail ? Number(replyMail) : undefined,
        // 의견 보냄에 그때 고른 쟁점 조합을 남긴다(선주 회신 뒤 협상 준비의 기준)
        choices: act === 'offer' ? choicesOf(run.claim_id) : undefined
      }, by));
      setAct(null);
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  // 협상 준비가 만드는 중이면 5초마다 다시 묻고 4분 뒤 멈춘다(서버가 뒤에서 만든다)
  const prep = run.negotiation_prep;
  const pollFrom = useRef({ key: null, at: 0 });
  const prepKey = prep?.status === 'PENDING' ? `${run.claim_id}:${prep.createdAt}` : null;
  if (prepKey && pollFrom.current.key !== prepKey) pollFrom.current = { key: prepKey, at: Date.now() };
  const [pollExpired, setPollExpired] = useState(false);
  useEffect(() => {
    if (!prepKey) return undefined;
    if (!shouldPollPrep(prep, pollFrom.current.at, Date.now())) {
      setPollExpired(true);
      return undefined;
    }
    setPollExpired(false);
    const timer = setTimeout(async () => {
      try {
        onDone(await getRun(run.claim_id));
      } catch {
        // 다음 기록 · 새로고침 때 다시 보인다
      }
    }, PREP_POLL_MS);
    return () => clearTimeout(timer);
  });
  // 오래 걸려 다시 읽기를 멈췄으면 「다시 확인」: 지금 한 번 읽고 4분 더 기다린다
  const recheckPrep = async () => {
    pollFrom.current = { key: prepKey, at: Date.now() };
    setPollExpired(false);
    try {
      onDone(await getRun(run.claim_id));
    } catch {
      // 다음 기록 · 새로고침 때 다시 보인다
    }
  };
  // 제시안 고르기: 시나리오를 그 조합으로 바꾸고(금액 · 메일 초안이 따라옴) 의견 메일 창을 연다
  const pickOption = option => {
    setChoices(run.claim_id, option.choices);
    open('offer', option.amountCents);
  };
  // 협상 준비 다시 시도: 다시 묻고 run을 새로 받아 「준비하는 중」(PENDING) → 위 폴링으로 이어진다
  const retryPrep = restartNegotiationPrep && (async () => {
    await restartNegotiationPrep(run.claim_id);
    onDone(await getRun(run.claim_id));
  });
  // 역제안 수락 안: 합의 창을 그 금액(선주 역제안액)으로 연다
  const acceptOption = option => open('agree', option.amountCents);
  const at = STAGE_FLOW.indexOf(w.stage === 'on_hold' ? w.before : w.stage);
  const money = [['제시액', w.offer_cents], ['선주 역제안액', w.counter_cents], ['합의액', w.agreed_cents], ['지급액', w.paid_cents]].filter(([, v]) => v != null);
  return <>
    <WorkflowPanelView savedMemo={savedMemo} openSavedMemo={openSavedMemo} closeSavedMemo={() => setSavedMemo(null)} act={act} allowed={allowed} amount={amount} amountOk={amountOk} noAmount={noAmount} setNoAmount={setNoAmount} askFinish={askFinish} at={at} blocked={blocked} busy={busy} doVoid={doVoid} err={err} fin={fin} finish={finish} formLabel={formLabel} labelOf={labelOf} live={live} money={money} note={note} open={open} run={run} setAct={setAct} setAmount={setAmount} setAskFinish={setAskFinish} setErr={setErr} setNote={setNote} setVoidNote={setVoidNote} setVoiding={setVoiding} showFinish={showFinish} mail={mail} setMail={setMail} bodyText={bodyText} draftMail={requestMailDraft ? draftMail : null} drafting={drafting} draftLabel={draftLabel} drafted={drafted} instruction={instruction} setInstruction={setInstruction} draftStale={act === 'offer' && isDraftStale(drafted, cents, mail?.body)} replyMail={replyMail} setReplyMail={setReplyMail} mailAmounts={act === 'counter' ? mailAmounts : null} replyMails={replyMails} showMail={showMail} setShowMail={setShowMail} logOpen={logOpen} setLogOpen={setLogOpen} stale={stale} submit={submit} voidNote={voidNote} voided={voided} voiding={voiding} w={w} warn={warn} why={why} decisionMemo={decisionMemo} />
    <NegotiationPrepPanel prep={prep} pollExpired={pollExpired} onPick={pickOption} onAccept={acceptOption} onRetry={retryPrep} onRecheck={recheckPrep} stage={w.stage} sentOfferCents={w.offer_cents} />
  </>;
}

// 의견 메일 기본 본문(선주 메일과 같은 영문). 금액이 비면 자리만 둔다
function offerBody(run, claimed, cents, by) {
  return `Dear Sirs,

Re: ${run.vessel} - demurrage claim ${run.claim_id}

Thank you for your demurrage claim${claimed != null ? ` of ${usd(claimed)}` : ''}.
We have checked it against the charter party and the statement of facts, and propose to settle at ${cents != null ? usd(cents) : 'USD ___'}.

Please let us know whether this is acceptable.

Best regards,
${by ?? ''}
Demurrage Settlement`;
}

// 받은 서류: 검토에 필요한 서류(청구서 · laytime 계산서 · SOF · NOR)가 다 왔는지. 빠진 것은 그 자리에서 올린다.
export default WorkflowPanel;
