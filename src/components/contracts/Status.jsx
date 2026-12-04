import St from "../common/St.jsx";
import { ERROR, leftFor } from "../../hooks/useContract.js";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
// 예외 문서는 그 자리에서 정리한다: 삭제, 또는 삭제하고 다시 올리기(중복 등록은 삭제만). 동작 버튼은 정상 문서와 같은 마지막 칸에
function Status({
  r,
  view
}) {
  if (r.status === 'extracting') return <St tone="live">추출 중</St>;
  if (r.status === 'error' || r.error) {
    return <St tone="bad">{ERROR[r.error]}</St>;
  }
  const n = view ? leftFor(view, r.docId) : 0;
  return r.kind === 'recap' && view?.recapOnly ? <St tone="warn">서명된 C/P 없이 recap만 있음</St> : n ? <St tone="warn">검토 필수 {n}건</St> : <St tone="ok">추출 완료</St>;
}
export default withStyles(Status, [styles]);
