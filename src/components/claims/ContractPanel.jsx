import { contractTermsOf, useContract } from "../../hooks/useContract.js";
import Panel from "../common/Panel.jsx";
import St from "../common/St.jsx";
import { CP, cpText } from "../../utils/views/ClaimReview.js";
import { usd } from "../../utils/demurrage.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function ContractPanel({
  run
}) {
  const cx = useCssClassNames([styles]);
  const link = contractTermsOf(useContract(), run.vessel);
  const cp = run.cp_terms;
  const claimRate = run.extract?.claim_totals?.rate_per_day_cents;
  const linkLine = link ? <>계약 담당 화면 C/P <span className={cx("num")}>{link.cps.join(' · ')}</span> · {link.left ? <span className={cx("c-amber")}>검토 남은 항목 {link.left}개</span> : '검토 완료'}</> : '계약 담당 화면에는 이 배의 C/P가 아직 없습니다.';
  return <Panel code="C/P" title="계약 조건" desc="이 청구 계산에 쓴 용선계약 조건">
      {!cp ? <p className={cx("dm-pad tiny")}><St tone="warn">계약 조건 없음</St> 이 청구와 연결된 용선계약 조건이 없습니다.</p> : <dl className={cx("dm-terms-grid")}>{CP.filter(([k]) => cp[k] != null).map(([k, label, f]) => {
        const differ = k === 'demurrage_rate_per_day' && claimRate != null && Math.round(cp[k] * 100) !== claimRate;
        return <div key={k}>
              <dt className={cx("faint tiny")}>{label}</dt>
              <dd>{cpText(cp[k], f)}{differ && <span className={cx("c-amber tiny")}> · 청구서 {usd(claimRate)} /일과 다름</span>}</dd>
            </div>;
      })}</dl>}
      <p className={cx("dm-pad faint tiny")}>{linkLine}</p>
    </Panel>;
}
export default withStyles(ContractPanel, [styles]);
