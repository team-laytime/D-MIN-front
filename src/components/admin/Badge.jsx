import { STATUS } from "../../utils/views/Admin.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
const Badge = ({
  status
}) => {
  const cx = useCssClassNames([styles]);
  return <span className={cx(`am-state am-${status}`)}>{STATUS[status]}</span>;
};
export default withStyles(Badge, [styles]);
