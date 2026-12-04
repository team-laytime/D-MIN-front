import St from "../common/St.jsx";
import { RECEIPT_ERROR, DOC_KIND } from "../../utils/demurrage.js";
import { Button } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function ReceiptState({
  r,
  onOpen
}) {
  const cx = useCssClassNames([styles]);
  if (r.status === 'extracting') return <St tone="live">판독 중</St>;
  if (r.status === 'error') return <span className={cx("dm-rej")}><St tone="bad">{RECEIPT_ERROR[r.error] ?? r.error}</St>{r.kind && <span className={cx("faint tiny")}>{DOC_KIND[r.kind]}(으)로 판독</span>}</span>;
  return <span className={cx("dm-rej")}>
      <St tone="ok">{r.result === 'new' ? '신규 등록' : `${DOC_KIND[r.kind]}에 첨부`}</St>
      <Button size="small" variant="minimal" className={cx("dm-link")} text={r.claimId} onClick={() => onOpen(r.claimId)} />
    </span>;
}

// 열 제목을 눌러 정렬: 기본은 처리 우선순위(진행 중 → 보류 → 완료, 최근 접수 순). 같은 열을 다시 누르면 반대로, 세 번째에 기본으로
export default withStyles(ReceiptState, [styles]);
