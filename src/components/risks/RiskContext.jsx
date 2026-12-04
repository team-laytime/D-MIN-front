import ownedStyles from "../timeline/gantt.module.css";
import TankChart from "./TankChart.jsx";
import WorkGapChart from "./WorkGapChart.jsx";
import LaytimeChart from "./LaytimeChart.jsx";
import { SEV, KIND, riskLabel } from "../../utils/risk.js";
import { fmt, toMin } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function RiskContext({
  risk,
  sim,
  scen,
  name,
  onClose
}) {
  const cx = useCssClassNames([ownedStyles]);
  const chart = risk.kind === 'TANK' ? <TankChart risk={risk} sim={sim} scen={scen} name={name} /> : risk.kind === 'WORK_GAP' ? <WorkGapChart risk={risk} sim={sim} scen={scen} name={name} /> : risk.kind === 'LAYTIME' ? <LaytimeChart risk={risk} sim={sim} name={name} /> : null;
  return <section className={cx("rc")}>
      <header className={cx("rc-head")}>
        <span className={cx(`sev ${SEV[risk.severity].tone}`)}>{SEV[risk.severity].text}</span>
        <b>{KIND[risk.kind] ?? risk.kind} 리스크 · {sim.label}</b>
        {onClose && <button type="button" className={cx("pg-close")} aria-label="닫기" onClick={onClose}>×</button>}
      </header>
      <p className={cx("rc-title")}>{riskLabel(risk, name)}</p>
      <p className={cx("rc-time")}>{fmt(toMin(risk.start))} ~ {fmt(toMin(risk.end))}</p>
      {chart ?? <p className={cx("rc-note")}>{risk.title}</p>}
    </section>;
}
export default withStyles(RiskContext, [ownedStyles]);
