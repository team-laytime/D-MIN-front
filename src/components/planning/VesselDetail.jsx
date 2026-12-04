import { Button, Icon } from "@blueprintjs/core";
import { vesselGroups } from "../../utils/views/ScenarioInput.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
function VesselDetail({
  v,
  rawOf,
  etaOf,
  picked,
  onPick
}) {
  const cx = useCssClassNames([styles]);
  return <div className={cx("vd2")}>
      <header className={cx("vd2-head")}>
        <h3>{v.name}</h3>
        <Button className={cx("vd2-pick")} icon={picked ? 'tick' : 'add'} active={picked} onClick={onPick}>{picked ? '비교에 넣음' : '비교에 넣기'}</Button>
      </header>
      <div className={cx("vd2-body")}>
        {vesselGroups(v, rawOf, etaOf).map(g => <table key={g.title} className={cx(`vd2-grid ${g.lock ? 'locked' : ''}`)}>
            <caption>{g.title}{g.lock && <Icon icon="lock" size={12} />}</caption>
            <tbody>
              {g.rows.map(([k, val, note]) => <tr key={k}><th>{k}</th><td>{val}{note && <small>{note}</small>}</td></tr>)}
            </tbody>
          </table>)}
      </div>
    </div>;
}
export default withStyles(VesselDetail, [styles]);
