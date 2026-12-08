import Sev from "../precedents/primitives/Sev.jsx";
import styled from "@emotion/styled";
import { sortRisks, SEV, riskLabel, KIND, shownRiskNotes } from "../../utils/risk.js";
import { Dialog, SegmentedControl } from "@blueprintjs/core";
import { fmt, toMin } from "../../utils/time.js";
function RiskDialog({
  sim,
  rk,
  tab,
  setTab,
  vname,
  onClose,
  onPick
}) {
  const data = rk?.data;
  const list = data ? sortRisks(data.risks) : [];
  const shown = tab === 'ALL' ? list : list.filter(r => r.severity === tab);
  return <ComparisonRiskDialog isOpen={Boolean(sim && data)} onClose={onClose} shouldReturnFocusOnClose={false} title={sim ? `${sim.label} 리스크 · 전체 ${list.length}건` : ''} className={"cmp-risk-dialog"}>
      {data && <>
        <ComparisonRdTabs className={"cmp-rd-tabs"}>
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
        </ComparisonRdTabs>
        <ComparisonRdList className={"cmp-rd-list"}>{shown.map(r => <li key={r.id} title={r.title} className={"click"} onClick={() => onPick(r)}>
            <Sev className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</Sev>
            <ComparisonRdBody className={"cmp-rd-body"}>{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></ComparisonRdBody>
          </li>)}</ComparisonRdList>
        {shownRiskNotes(data.notes).length > 0 && <ComparisonRdNote className={"cmp-rd-note"}>{shownRiskNotes(data.notes).join(' · ')}</ComparisonRdNote>}
      </>}
    </ComparisonRiskDialog>;
}
export default RiskDialog;
const ComparisonRiskDialog = styled(Dialog)`
  &.bp6-dialog {
    width: min(760px, calc(100vw - 40px));
    padding-bottom: 0;
  }
`;
const ComparisonRdTabs = styled.div`
  padding: 10px 16px;
  border-bottom: 1px solid var(--line);
`;
const ComparisonRdList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 6px 8px;
  max-height: 60vh;
  overflow-y: auto;

  & li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 7px 8px;
    font-size: calc(12px * var(--fs));
  }
  & li.click {
    cursor: pointer;
  }
  & li.click:hover {
    background: var(--bg-4);
  }
`;
const ComparisonRdBody = styled.span`
  & small {
    display: block;
    margin-top: 2px;
    color: var(--fg-3);
    font-size: calc(11px * var(--fs));
  }
`;
const ComparisonRdNote = styled.p`
  margin: 0;
  padding: 8px 16px;
  border-top: 1px solid var(--line);
  color: var(--fg-3);
  font-size: calc(11px * var(--fs));
`;
