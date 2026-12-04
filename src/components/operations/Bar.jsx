import ownedStyles from "./operations.module.css";
import { H72 } from "../../utils/views/SchedulePanel.js";
import { fmt } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
/** 72시간 막대. g0 = 시간축 왼쪽 끝 */
function Bar({
  p,
  v,
  g0,
  t,
  label = true
}) {
  const cx = useCssClassNames([ownedStyles]);
  const left = Math.max(0, (p.etb - g0) / H72) * 100;
  const width = (Math.min(p.etu, g0 + H72) - Math.max(p.etb, g0)) / H72 * 100;
  const st = p.etu <= t ? 'done' : p.etb <= t ? 'on' : '';
  return <span className={cx(`home-sched-bar ${st}`)} style={{
    left: `${left}%`,
    width: `${width}%`
  }} title={`${v?.name ?? p.vid} ${fmt(p.etb)}~${fmt(p.etu)}`}>{label ? v?.name ?? p.vid : null}</span>;
}
export default withStyles(Bar, [ownedStyles]);
