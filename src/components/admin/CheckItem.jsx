import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
function CheckItem({
  label,
  checked,
  onChange
}) {
  const cx = useCssClassNames([styles]);
  return <label className={cx("am-check")}><span><input type="checkbox" checked={Boolean(checked)} onChange={e => onChange(e.target.checked)} />{label}</span><span className={cx(checked ? 'am-active' : 'am-unchecked')}>{checked ? '확인 완료' : '미확인'}</span></label>;
}
export default withStyles(CheckItem, [styles]);
