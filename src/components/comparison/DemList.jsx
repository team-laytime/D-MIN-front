import ownedStyles from "./comparison.module.css";
import Panel from "../common/Panel.jsx";
import { money, fmt } from "../../utils/time.js";
import { hm } from "../../utils/views/PlanGantt.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function DemList({
  title,
  items,
  focusVid,
  onPick
}) {
  const cx = useCssClassNames([ownedStyles]);
  const sum = items.reduce((s, x) => s + x.cents, 0);
  return <Panel code="DEMURRAGE" title={title} desc={`${items.length}척 · ${money(sum)}`} pad={false}>
      {items.length === 0 ? <p className={cx("cmp-none")}>체선이 생기는 선박이 없습니다.</p> : <div className={cx("cmp-scroll short")}>
          <table className={cx("dt cmp-dem")}>
            <tbody>{items.map(x => <tr key={x.vid} className={cx(`click ${focusVid === x.vid ? 'on' : ''}`)} onClick={() => onPick(x.vid)}>
                <td><span className={cx("strong")}>{x.name}</span><span className={cx("tiny muted")}>{x.berth} · {fmt(x.etb)} 접안</span></td>
                <td className={cx("r num")}><span className={cx("c-red")}>{money(x.cents)}</span>{x.min ? <span className={cx("tiny muted")}>{hm(x.min)}</span> : null}</td>
              </tr>)}</tbody>
          </table>
        </div>}
    </Panel>;
}
export default withStyles(DemList, [ownedStyles]);
