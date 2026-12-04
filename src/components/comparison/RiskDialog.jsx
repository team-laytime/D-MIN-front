import ownedStyles from "./comparison.module.css";
import { sortRisks, SEV, riskLabel, KIND } from "../../utils/risk.js";
import { Dialog, SegmentedControl } from "@blueprintjs/core";
import { fmt, toMin } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function RiskDialog({
  sim,
  rk,
  tab,
  setTab,
  vname,
  onClose,
  onPick
}) {
  const cx = useCssClassNames([ownedStyles]);
  const data = rk?.data;
  const list = data ? sortRisks(data.risks) : [];
  const shown = tab === 'ALL' ? list : list.filter(r => r.severity === tab);
  return <Dialog isOpen={Boolean(sim && data)} onClose={onClose} title={sim ? `${sim.label} 리스크 · 전체 ${list.length}건` : ''} className={cx("cmp-risk-dialog")}>
      {data && <>
        <div className={cx("cmp-rd-tabs")}>
          <SegmentedControl size="small" value={tab} onValueChange={setTab} options={[{
          value: 'ALL',
          label: `전체 ${list.length}`
        }, {
          value: 'HIGH',
          label: `높음 ${data.counts.HIGH}`
        }, {
          value: 'MEDIUM',
          label: `중간 ${data.counts.MEDIUM}`
        }, {
          value: 'LOW',
          label: `낮음 ${data.counts.LOW}`
        }]} />
        </div>
        <ul className={cx("cmp-rd-list")}>{shown.map(r => <li key={r.id} title={r.title} className={cx("click")} onClick={() => onPick(r)}>
            <span className={cx(`sev ${SEV[r.severity].tone}`)}>{SEV[r.severity].text}</span>
            <span className={cx("cmp-rd-body")}>{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></span>
          </li>)}</ul>
        {data.notes?.length > 0 && <p className={cx("cmp-rd-note")}>{data.notes.join(' · ')}</p>}
      </>}
    </Dialog>;
}
export default withStyles(RiskDialog, [ownedStyles]);
