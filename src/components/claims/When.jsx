import { timeText } from "../../utils/demurrage.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
/** 시각 칸: KST, 항구가 다른 시간대면 아래에 현지 시각 */
function When({
  iso,
  tz
}) {
  const cx = useCssClassNames([styles]);
  return <div className={cx("dm-when")}><div className={cx("num")}>{timeText(iso).slice(5)}</div>{tz !== 'Asia/Seoul' && <div className={cx("faint tiny")}>현지 <span className={cx("num")}>{timeText(iso, tz).slice(5)}</span></div>}</div>;
}
export default withStyles(When, [styles]);
