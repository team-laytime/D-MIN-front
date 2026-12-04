import St from "../common/St.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function Checks({
  checks
}) {
  const cx = useCssClassNames([styles]);
  const C = [['lines_ok', '행 계산'], ['continuity_ok', '시간 연속'], ['required_ok', '필수 항목'], ['totals_ok', '합계 일치']];
  return <span className={cx("dm-checks")}>{C.map(([k, l]) => <St key={k} tone={checks[k] ? 'ok' : 'warn'}>{l}</St>)}</span>;
}
export default withStyles(Checks, [styles]);
