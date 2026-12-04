import ownedStyles from "../reports/reports.module.css";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
const Empty = () => {
  const cx = useCssClassNames([ownedStyles]);
  return <p className={cx("mlb-empty")}>이번 계획에 배정된 선박이 없습니다.</p>;
};
export default withStyles(Empty, [ownedStyles]);
