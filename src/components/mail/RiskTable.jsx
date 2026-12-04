import ownedStyles from "../reports/reports.module.css";
import { riskRows } from "../../utils/mailGroups.js";
import { fmt } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
/** 현재부터 24시간 안에 주의할 선박만: 선박, 선석, (도착), 접안, 이안, 주의 내용 */
function RiskTable({
  plan,
  g,
  port = false
}) {
  const cx = useCssClassNames([ownedStyles]);
  const rows = riskRows(plan, g);
  if (!rows.length) return <p className={cx("mlb-empty")}>앞으로 24시간 안에 주의할 선박이 없습니다.</p>;
  return <table className={cx("mlb-table mlb-risk")}>
      <thead><tr><th>선박, 선석</th>{port && <th>도착</th>}<th>접안</th><th>이안</th><th>주의</th></tr></thead>
      <tbody>{rows.map(({
        p,
        why
      }) => <tr key={p.vid}>
          <td className={cx("mlb-ship")}><b>{p.name}</b><span>{p.berth}</span></td>
          {port && <td className={cx("num")}>{fmt(p.eta)}</td>}
          <td className={cx("num")}>{fmt(p.etb)}</td><td className={cx("num")}>{fmt(p.etu)}</td>
          <td className={cx("mlb-why")}>{why.join(', ')}</td>
        </tr>)}</tbody>
    </table>;
}

/** 현재부터 24시간 선석별 간트. 막대 = 접안부터 이안까지(창 밖은 잘라서), 막대 글자 = 선박명, 빨간 막대 = 체선 */
export default withStyles(RiskTable, [ownedStyles]);
