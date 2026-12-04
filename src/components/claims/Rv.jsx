import { reasonText } from "../../utils/demurrage.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function Rv({
  row
}) {
  const cx = useCssClassNames([styles]);
  if (row.confirmed) return <span className={cx("c-green tiny")}>확인 완료</span>;
  if (!row.review?.length) return <span className={cx("faint")}>—</span>;
  return <span className={cx("dm-rv")}>{row.review.map(x => <span key={x} className={cx("c-amber tiny")}>{reasonText(x)}</span>)}</span>;
}
export default withStyles(Rv, [styles]);
