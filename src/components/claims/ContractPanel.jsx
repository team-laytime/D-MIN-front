import ClaimPad from "./primitives/ClaimPad.jsx";
import styled from "@emotion/styled";
import { contractTermsOf, useContract } from "../../hooks/useContract.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { CP, cpText } from "../../utils/views/ClaimReview.js";
import { usd } from "../../utils/demurrage.js";
function ContractPanel({
  run
}) {
  const link = contractTermsOf(useContract(), run.vessel);
  const cp = run.cp_terms;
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
      <ClaimPad className={"dm-pad faint tiny"}>{linkLine}</ClaimPad>
    </Panel>;
}
export default ContractPanel;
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
