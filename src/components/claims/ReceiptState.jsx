import ClaimRej from "./primitives/ClaimRej.jsx";
import styled from "@emotion/styled";
import St from "../common/St.jsx";
import { RECEIPT_ERROR, DOC_KIND } from "../../utils/demurrage.js";
import { Button } from "@blueprintjs/core";
import { AI_WAIT } from "../../utils/aiWriting.js";
function ReceiptState({
  r,
  onOpen
}) {
  if (r.status === 'extracting') return <ClaimRej className={"dm-rej"}><St tone="live">판독 중</St><span className={"faint tiny"}>{AI_WAIT.read}</span></ClaimRej>;
  if (r.status === 'error') return <ClaimRej className={"dm-rej"}><St tone="bad">{RECEIPT_ERROR[r.error] ?? r.error}</St>{r.kind && <span className={"faint tiny"}>{DOC_KIND[r.kind]}(으)로 판독</span>}</ClaimRej>;
  return <ClaimRej className={"dm-rej"}>
      <St tone="ok">{r.result === 'new' ? '신규 등록' : `${DOC_KIND[r.kind]}에 첨부`}</St>
      <ClaimLink size="small" variant="minimal" className={"dm-link"} text={r.claimId} onClick={() => onOpen(r.claimId)} />
    </ClaimRej>;
}

// 열 제목을 눌러 정렬: 기본은 처리 우선순위(진행 중 → 보류 → 완료, 최근 접수 순). 같은 열을 다시 누르면 반대로, 세 번째에 기본으로
export default ReceiptState;
const ClaimLink = styled(Button)`
  margin-left: -6px;
  font-family: var(--mono);
`;
