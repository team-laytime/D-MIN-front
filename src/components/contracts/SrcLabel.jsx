import { KIND, SECTION } from "../../utils/contract.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function SrcLabel({
  s
}) {
  const cx = useCssClassNames([styles]);
  if (s.clause) return <>{s.clause}</>;
  return <>{KIND[s.kind]} <span className={cx("num")}>{s.doc_id}</span>{s.page ? ` · ${s.page}쪽` : ''}{SECTION[s.section] ? ` · ${SECTION[s.section]}` : ''}</>;
}

// 특약 범위: 특약 근거가 나온 첫 쪽부터 문서 끝까지(특약은 C/P 뒤에 붙는다).
// shortcut: 파서가 특약 구간의 쪽 범위를 내주지 않아 추정한다. 파서 출력에 범위가 생기면 그걸 쓴다.
// 파서가 layout.sections를 주면 그 범위(c.range · c.boxM)를 쓴다.
export default withStyles(SrcLabel, [styles]);
