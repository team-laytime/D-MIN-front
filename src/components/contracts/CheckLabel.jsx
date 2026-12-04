import { checkText } from "../../utils/views/ContractTerms.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function CheckLabel({
  c
}) {
  const cx = useCssClassNames([styles]);
  return <span className={cx("num")}>{checkText(c)}</span>;
}
export default withStyles(CheckLabel, [styles]);
