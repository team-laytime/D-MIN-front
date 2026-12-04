import { historyOf } from "../../stores/workspace.js";
import Panel from "../common/Panel.jsx";
import { Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./vessels.module.css";
/** 변경 이력: 이 선박의 입력(ETA, 고정)이 언제 누구에 의해 어떻게 바뀌었는지. */
function VesselHistory({
  scenarioId,
  vessel
}) {
  const cx = useCssClassNames([styles]);
  const list = [...historyOf(scenarioId, vessel.id)].reverse();
  const etaCount = list.filter(h => h.field === 'eta').length;
  return <Panel code="HISTORY" title="변경 이력">
      {list.length ? <ol className={cx("vessel-history")}>
          {list.map(h => <li key={h.id}>
              <div className={cx("vessel-notes-meta tiny")}><b>{h.label}</b><span className={cx("faint")}>{h.who}, <span className={cx("num")}>{h.at}</span></span></div>
              <p className={cx("small")}><span className={cx("muted")}>{h.from}</span> <Icon icon="arrow-right" size={11} className={cx("faint")} /> <span className={cx("c-blue strong")}>{h.to}</span></p>
            </li>)}
        </ol> : <p className={cx("small muted vessel-notes-empty")}>바뀐 입력이 없습니다.</p>}
    </Panel>;
}
export default withStyles(VesselHistory, [styles]);
