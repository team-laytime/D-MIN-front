import { vesselGroups } from "../../utils/views/ScenarioInput.js";
import { Button, Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
function VesselCompare({
  pair,
  rawOf,
  etaOf,
  onClose,
  onClear
}) {
  const cx = useCssClassNames([styles]);
  const [a, b] = pair;
  const ga = vesselGroups(a, rawOf, etaOf),
    gb = vesselGroups(b, rawOf, etaOf);
  return <div className={cx("vd2 vc2")}>
      <header className={cx("vd2-head")}>
        <h3>두 척 비교</h3>
        <div className={cx("vc2-actions")}>
          <Button icon="cross" onClick={onClear}>선택 지우기</Button>
          <Button icon="arrow-left" onClick={onClose}>상세로</Button>
        </div>
      </header>
      <div className={cx("vd2-body")}>
        <table className={cx("vc2-table")}>
          <colgroup><col className={cx("vc2-k")} /><col /><col /></colgroup>
          <thead><tr><th /><th>{a.name}</th><th>{b.name}</th></tr></thead>
          {ga.map((g, gi) => <tbody key={g.title}>
              <tr className={cx("vc2-group")}><th colSpan={3}>{g.title}{g.lock && <Icon icon="lock" size={12} />}</th></tr>
              {g.rows.map(([k, va], ri) => {
            const vb = gb[gi].rows[ri][1];
            return <tr key={k} className={cx(va !== vb ? 'diff' : '')}><th>{k}</th><td>{va}</td><td>{vb}</td></tr>;
          })}
            </tbody>)}
        </table>
      </div>
    </div>;
}

/**
 * 계획 기간 풍속 선 그래프. 11-26 부두 묶음별 하역 중단 풍속(주황 점선)과 이안 기준 풍속(빨강 점선, 엔진 접안 불가 기준)을 함께 그린다.
 * 계획용으로 낮춘 기준(plan)이 있으면 그 띠도.
 */
export default withStyles(VesselCompare, [styles]);
