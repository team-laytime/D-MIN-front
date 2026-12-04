import ownedStyles from "../reports/reports.module.css";
import { money, fmt, fmtDur } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
/** 체선 선박 브리핑: 합계 한 줄 + 표 */
function Dem({
  plan
}) {
  const cx = useCssClassNames([ownedStyles]);
  const dem = plan.placements.filter(p => p.dem > 0).sort((a, b) => b.dem - a.dem);
  return <div className={cx("mlb-dem")}>
      <p className={cx("mlb-dem-sum")}>예상 체선료 합계 <b>{money(plan.total)}</b>, 체선 선박 <b>{dem.length}척</b></p>
      {dem.length > 0 && <table className={cx("mlb-table")}>
          <thead><tr><th>선박</th><th>선석</th><th>접안</th><th className={cx("r")}>체선 시간</th><th className={cx("r")}>예상 체선료</th></tr></thead>
          <tbody>{dem.map(p => <tr key={p.vid}><td><b>{p.name}</b></td><td>{p.berth}</td><td className={cx("num")}>{fmt(p.etb)}</td><td className={cx("r num")}>{p.demMin != null ? fmtDur(p.demMin) : '-'}</td><td className={cx("r num")}>{money(p.dem)}</td></tr>)}</tbody>
        </table>}
    </div>;
}
export default withStyles(Dem, [ownedStyles]);
