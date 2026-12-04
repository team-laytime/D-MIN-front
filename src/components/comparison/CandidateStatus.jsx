import ownedStyles from "./comparison.module.css";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function CandidateStatus({
  children
}) {
  const cx = useCssClassNames([ownedStyles]);
  return <span className={cx("chip blue cmp-status")} role="status">{children}</span>;
}
export default withStyles(CandidateStatus, [ownedStyles]);
