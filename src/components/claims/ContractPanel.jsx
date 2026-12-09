import { useState } from "react";
import { Button } from "@blueprintjs/core";
import ClaimPad from "./primitives/ClaimPad.jsx";
import styled from "@emotion/styled";
import { contractTermsOf, useContract } from "../../hooks/useContract.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { CP, cpField, cpText } from "../../utils/views/ClaimReview.js";
import { timeText, usd } from "../../utils/demurrage.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
import { PAIR_STATUS } from "../../utils/views/ClaimReview.js";
import PairingDialog from "./PairingDialog.jsx";
import RefreshTermsDialog from "./RefreshTermsDialog.jsx";
import OriginalViewer from "./OriginalViewer.jsx";
import SrcLabel from "../contracts/SrcLabel.jsx";
import Crop from "../contracts/Crop.jsx";
import Quote from "../contracts/Quote.jsx";
import { cpDoc } from "../../api/demurrage.js";
// 서버는 run에 계약 담당 쪽 상태(contract_link)를 넣어 준다(지불 담당은 계약 문서 API 권한이 없어 직접 읽지 않는다).
// 목업은 같은 화면 메모리의 계약 저장소를 읽는다. CLAIM_CONTRACT_SERVER는 빌드 상수라 훅 순서가 바뀌지 않는다
const useContractLink = CLAIM_CONTRACT_SERVER ? run => run.contract_link : run => contractTermsOf(useContract(), run.vessel);
function ContractPanel({
  run,
  onDone
}) {
  const link = useContractLink(run);
  const [showBefore, setShowBefore] = useState(false);
  const [dialog, setDialog] = useState(null); // 'pair' | 'refresh'
  const [look, setLook] = useState(null); // 「원본 보기」로 연 계약서 근거
  const [shown, setShown] = useState(() => new Set()); // 근거를 펼친 조건(처음엔 값만)
  const toggle = k => setShown(s => {
    const n = new Set(s);
    n.has(k) ? n.delete(k) : n.add(k);
    return n;
  });
  // 연결 바꾸기 · 다시 계산은 서버 모드에만 있다(CLAIM-19 · 20). 합의 · 지급 뒤에는 계약 조건을 바꾸지 않는다
  const canPair = CLAIM_CONTRACT_SERVER && Boolean(onDone);
  const frozen = ['agreed', 'paid'].includes(run.workflow?.stage);
  const [pairLabel, pairTone] = PAIR_STATUS[run.pairing?.status ?? 'UNMATCHED'] ?? [run.pairing?.status, 'idle'];
  const cp = run.cp_terms;
  // 계약 값이 바뀌어 서버가 계약 조건을 바꿔 다시 계산한 청구(서버 ADR 0036 §4.6, serverClaim.toRun)
  const change = run.cp_terms_change;
  const nowCents = run.reconcile?.recalculated?.amount_cents;
  const claimRate = run.extract?.claim_totals?.rate_per_day_cents;
  const linkLine = link ? <><span className={"num"}>{link.cps.join(' · ')}</span>{link.left ? <St tone="warn">계약 담당이 아직 {link.left}개 항목 검토 중</St> : <St tone="ok">계약 담당 검토 끝남</St>}</> : <span className={"faint"}>이 배의 용선계약서가 아직 없습니다</span>;
  return <Panel code="C/P" title="계약 조건" desc="재계산액을 계산할 때 쓴 용선계약 조건">
      {!cp ? <ClaimPad className={"dm-pad tiny"}><St tone="warn">계약 조건 없음</St> 이 청구와 연결된 용선계약 조건이 없습니다.{canPair && !run.pairing?.deal_id && ' 아래 「연결된 계약 · SOF 보기」에서 계약을 고르세요.'}</ClaimPad> : <ClaimTermsGrid className={"dm-terms-grid"}>{CP.filter(([k]) => cp[k] != null).map(([k, label, f]) => {
        const differ = k === 'demurrage_rate_per_day' && claimRate != null && Math.round(cp[k] * 100) !== claimRate;
        // 계약서 근거(계약 담당 화면의 근거와 같은 꼴): 문서 · 쪽, 원본에서 자른 근거 줄, 값을 칠한 원문 문장
        const ev = run.cp_evidence?.[k];
        const urls = ev && cpDoc(run.claim_id, ev.docId);
        const open = () => setLook(ev);
        const on = shown.has(k);
        // 누르면 근거가 펼쳐지고, 같은 자리 버튼을 한 번 더 누르면 원본
        return <div key={k}>
              <dt className={"faint tiny"}>{label}</dt>
              <dd>{cpText(cp[k], f)}{ev && (on && urls ? <Button size="small" variant="minimal" icon="document-open" text="원본 보기" onClick={open} /> : <Button size="small" variant="minimal" icon="chevron-down" text="근거 보기" aria-expanded={false} onClick={() => toggle(k)} />)}
                {differ && <ClaimNote className={"c-amber tiny"}>청구서는 {usd(claimRate)} /일 — 계약과 다름</ClaimNote>}
                {ev && on && <ClaimEv className={"tiny"}>
                    <ClaimEvHead><span className={"faint"}>근거 <SrcLabel s={{
                      kind: 'cp',
                      doc_id: ev.docId,
                      page: ev.page,
                      section: ev.section
                    }} /></span><Button size="small" variant="minimal" icon="chevron-up" text="접기" aria-expanded onClick={() => toggle(k)} /></ClaimEvHead>
                    {urls && <Crop s={{
                    page: ev.page,
                    ev
                  }} url={urls.page(ev.page)} small onOpen={open} />}
                    <Quote text={ev.quote} value={cp[k]} />
                  </ClaimEv>}
              </dd>
            </div>;
      })}</ClaimTermsGrid>}
      {change && <ClaimChange className={"dm-pad tiny"}>
          <St tone="live">바뀐 계약 값으로 다시 계산함</St> 계약 담당이 계약 조건을 고쳐 {timeText(change.at)}에 새 값으로 다시 계산했습니다.{' '}
          <ClaimChangeToggle size="small" variant="outlined" icon={showBefore ? 'chevron-up' : 'chevron-down'} text={showBefore ? '바뀐 값 접기' : '무엇이 바뀌었는지 보기'} aria-expanded={showBefore} onClick={() => setShowBefore(v => !v)} />
          {showBefore && <ClaimTermsGrid className={"dm-terms-grid"}>
              {change.changed.map(({
            key,
            before,
            after
          }) => {
            const [, label, f] = cpField(key);
            return <div key={key}><dt className={"faint tiny"}>{label}</dt><dd>{cpText(before, f)} → {cpText(after, f)}</dd></div>;
          })}
              {change.previous_recalculated_cents != null && <div><dt className={"faint tiny"}>재계산액</dt><dd>{usd(change.previous_recalculated_cents)} → {nowCents != null ? usd(nowCents) : '—'}</dd></div>}
            </ClaimTermsGrid>}
        </ClaimChange>}
      {run.cp_terms_stale && <ClaimPad className={"dm-pad tiny"}><St tone="warn">연결한 뒤 계약 값이 바뀜</St> {(run.cp_terms_stale_changes ?? []).map(c => `${c.label} ${c.before} → ${c.after}`).join(' · ') || '계약 담당 쪽 계약 조건이 이 계산에 쓴 값과 다릅니다'}. 합의 · 지급 뒤이거나 계약 검토 중이라 이 청구의 계산은 그대로 둡니다.
          {canPair && !frozen && <>{' '}<Button size="small" variant="minimal" icon="refresh" text="지금 계약 값으로 다시 계산" disabled={Boolean(run.processing)} onClick={() => setDialog('refresh')} /></>}</ClaimPad>}
      <ClaimLinks className={"tiny"}>
        <dt className={"faint"}>용선계약서</dt>
        <dd>{linkLine}</dd>
        {canPair && <>
          <dt className={"faint"}>계약 · SOF 연결</dt>
          <dd>
            <St tone={pairTone}>{pairLabel}</St>
            {run.pairing?.status === 'MANUAL' && run.pairing.by && <span className={"faint"}>{run.pairing.by} · {timeText(run.pairing.at)}</span>}
            <Button size="small" icon="link" text="연결된 계약 · SOF 보기" disabled={Boolean(run.processing)} onClick={() => setDialog('pair')} />
          </dd>
        </>}
      </ClaimLinks>
      {dialog === 'pair' && <PairingDialog run={run} frozen={frozen} onClose={() => setDialog(null)} onDone={onDone} />}
      {look && <OriginalViewer url={cpDoc(run.claim_id, look.docId).file} name={look.docId} title={`C/P ${look.docId} 원본`} page={look.page} quote={look.quote} pages={look.pages} pageUrl={cpDoc(run.claim_id, look.docId).page} boxes={look.boxes} onClose={() => setLook(null)} />}
      {dialog === 'refresh' && <RefreshTermsDialog run={run} onClose={() => setDialog(null)} onDone={onDone} />}
    </Panel>;
}
export default ContractPanel;
// 아래 두 줄(계약 담당 화면 · 계약 · SOF 연결)은 이름 칸을 맞춘 표로 둔다
const ClaimLinks = styled.dl`
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  gap: 8px 16px;
  margin: 0;
  padding: 10px 12px;

  & dt {
    margin: 0;
  }
  & dd {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    min-height: 24px;
    margin: 0;
  }
  & dd .bp6-button {
    margin-left: auto;
  }
`;
const ClaimEv = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
`;
const ClaimEvHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;
const ClaimNote = styled.span`
  display: block;
  margin-top: 2px;
`;
const ClaimChangeToggle = styled(Button)`
  margin-left: 4px;
  vertical-align: middle;
`;
const ClaimChange = styled.div`
  padding: 10px 12px;
`;
const ClaimTermsGrid = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;

  & > div {
    padding: 6px 12px;
    border-bottom: 1px solid var(--line);
  }
  & > div:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  & dt {
    margin: 0 0 2px;
  }
  & dd {
    margin: 0;
  }
  @media (max-width: 1100px) {
    & {
      grid-template-columns: 1fr;
    }
  }
`;
