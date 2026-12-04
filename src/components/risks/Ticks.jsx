import ownedStyles from "../timeline/gantt.module.css";
import { hourOf, fmt } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
const Ticks = ({
  ax,
  y1,
  y2
}) => {
  const cx = useCssClassNames([ownedStyles]);
  return ax.ticks.map(t => <g key={t}>
    <line x1={ax.x(t)} x2={ax.x(t)} y1={y1} y2={y2} className={cx(hourOf(t) === 0 ? 'rc-day' : 'rc-grid')} />
    <text x={ax.x(t) + 2} y={y2 + 11} className={cx("rc-tick")}>{hourOf(t) === 0 ? fmt(t).slice(0, 5) : String(hourOf(t)).padStart(2, '0')}</text>
  </g>);
};
export default withStyles(Ticks, [ownedStyles]);
