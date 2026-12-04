import ownedStyles from "../reports/reports.module.css";
import { MARK, groupOf, rowsOf } from "../../utils/views/MailBody.js";
import RiskTable from "./RiskTable.jsx";
import Gantt from "./Gantt.jsx";
import Tanks from "./Tanks.jsx";
import Dem from "./Dem.jsx";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function MailBody({
  text,
  plan
}) {
  const cx = useCssClassNames([ownedStyles]);
  const out = [];
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    if (m.index > last) {
      const t = text.slice(last, m.index).replace(/^\n+/, '').replace(/\n+$/, '');
      if (t) out.push(<pre key={`t${last}`} className={cx("ml-preview")}>{t}</pre>);
    }
    const g = groupOf(m[2]);
    const k = `b${m.index}`;
    out.push(m[1] === '표' ? <RiskTable key={k} plan={plan} g={g} /> : m[1] === '간트' ? <Gantt key={k} rows={rowsOf(plan, m[2])} /> : m[1] === '입출항' ? <RiskTable key={k} plan={plan} g={g} port /> : m[1] === '탱크' ? <Tanks key={k} plan={plan} tank={g?.tank} /> : <Dem key={k} plan={plan} />);
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    const t = text.slice(last).replace(/^\n+/, '');
    if (t) out.push(<pre key={`t${last}`} className={cx("ml-preview")}>{t}</pre>);
  }
  return <div className={cx("mlb")}>{out}</div>;
}
export default withStyles(MailBody, [ownedStyles]);
