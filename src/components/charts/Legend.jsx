import ownedStyles from "../claims/claims.module.css";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function Legend({
  items
}) {
  const cx = useCssClassNames([ownedStyles]);
  return <div className={cx("dm-legend")}>{items.map(s => <span key={s.label}><i style={{
        background: s.color
      }} className={cx(s.line ? 'line' : '')} />{s.label}</span>)}</div>;
}

/** 월별 선 그래프. series = [{ label, color, values: cents[] }] (같은 단위 · 축 하나) */
export default withStyles(Legend, [ownedStyles]);
