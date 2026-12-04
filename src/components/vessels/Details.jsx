import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./vessels.module.css";
function Details({
  rows
}) {
  const cx = useCssClassNames([styles]);
  return <table className={cx("vessel-drawer-kv")}>
      <tbody>{rows.filter(Boolean).map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
    </table>;
}
export default withStyles(Details, [styles]);
