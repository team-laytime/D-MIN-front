import { useState } from "react";
import { Button } from "@blueprintjs/core";
import ClaimPad from "./primitives/ClaimPad.jsx";
import styled from "@emotion/styled";
import { contractTermsOf, useContract } from "../../hooks/useContract.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { CP, cpText } from "../../utils/views/ClaimReview.js";
import { timeText, usd } from "../../utils/demurrage.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
// 서버는 run에 계약 담당 쪽 상태(contract_link)를 넣어 준다(지불 담당은 계약 문서 API 권한이 없어 직접 읽지 않는다).
// 목업은 같은 화면 메모리의 계약 저장소를 읽는다. CLAIM_CONTRACT_SERVER는 빌드 상수라 훅 순서가 바뀌지 않는다
const useContractLink = CLAIM_CONTRACT_SERVER ? run => run.contract_link : run => contractTermsOf(useContract(), run.vessel);
function ContractPanel({
  run
}) {
  const link = useContractLink(run);
  const [showBefore, setShowBefore] = useState(false);
  const cp = run.cp_terms;
  // 계약 값이 바뀌어 서버가 계약 조건을 바꿔 다시 계산한 청구(서버 ADR 0036 §4.6, serverClaim.toRun)
  const change = run.cp_terms_change;
  const nowCents = run.reconcile?.recalculated?.amount_cents;
  const claimRate = run.extract?.claim_totals?.rate_per_day_cents;
  const linkLine = link ? <>계약 담당 화면 C/P <span className={"num"}>{link.cps.join(' · ')}</span> · {link.left ? <span className={"c-amber"}>검토 남은 항목 {link.left}개</span> : '검토 완료'}</> : '계약 담당 화면에는 이 배의 C/P가 아직 없습니다.';
  return <Panel code="C/P" title="계약 조건" desc="이 청구 계산에 쓴 용선계약 조건">
      {!cp ? <ClaimPad className={"dm-pad tiny"}><St tone="warn">계약 조건 없음</St> 이 청구와 연결된 용선계약 조건이 없습니다.</ClaimPad> : <ClaimTermsGrid className={"dm-terms-grid"}>{CP.filter(([k]) => cp[k] != null).map(([k, label, f]) => {
        const differ = k === 'demurrage_rate_per_day' && claimRate != null && Math.round(cp[k] * 100) !== claimRate;
        return <div key={k}>
              <dt className={"faint tiny"}>{label}</dt>
              <dd>{cpText(cp[k], f)}{differ && <span className={"c-amber tiny"}> · 청구서 {usd(claimRate)} /일과 다름</span>}</dd>
            </div>;
      })}</ClaimTermsGrid>}
      {change && <ClaimChange className={"dm-pad tiny"}>
          <St tone="live">바뀐 계약 값으로 다시 계산함</St> 계약 담당이 계약 조건을 고쳐 {timeText(change.at)}에 새 값으로 다시 계산했습니다.{' '}
          <Button size="small" variant="minimal" text={showBefore ? '변경 전 값 숨기기' : '변경 전 값 보기'} aria-expanded={showBefore} onClick={() => setShowBefore(v => !v)} />
          {showBefore && <ClaimTermsGrid className={"dm-terms-grid"}>
              {change.changed.map(({
            key,
            before,
            after
          }) => {
            const [, label = key, f] = CP.find(([k]) => k === key) ?? [];
            return <div key={key}><dt className={"faint tiny"}>{label}</dt><dd>{cpText(before, f)} → {cpText(after, f)}</dd></div>;
          })}
              {change.previous_recalculated_cents != null && <div><dt className={"faint tiny"}>재계산액</dt><dd>{usd(change.previous_recalculated_cents)} → {nowCents != null ? usd(nowCents) : '—'}</dd></div>}
            </ClaimTermsGrid>}
        </ClaimChange>}
      {run.cp_terms_stale && <ClaimPad className={"dm-pad tiny"}><St tone="warn">계약 값 바뀜</St> 계약 담당 쪽 계약 조건이 이 계산에 쓴 값과 다릅니다. 합의 · 지급 뒤이거나 계약 검토 중이라 계산은 그대로 둡니다.</ClaimPad>}
      <ClaimPad className={"dm-pad faint tiny"}>{linkLine}</ClaimPad>
    </Panel>;
}
export default ContractPanel;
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
