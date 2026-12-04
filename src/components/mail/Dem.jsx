import MlbTable from "../reports/primitives/MlbTable.jsx";
import styled from "@emotion/styled";
import { money, fmt, fmtDur } from "../../utils/time.js";
/** 체선 선박 브리핑: 합계 한 줄 + 표 */
function Dem({
  plan
}) {
  const dem = plan.placements.filter(p => p.dem > 0).sort((a, b) => b.dem - a.dem);
  return <MlbDem className={"mlb-dem"}>
      <MlbDemSum className={"mlb-dem-sum"}>예상 체선료 합계 <b>{money(plan.total)}</b>, 체선 선박 <b>{dem.length}척</b></MlbDemSum>
      {dem.length > 0 && <MlbTable className={"mlb-table"}>
          <thead><tr><th>선박</th><th>선석</th><th>접안</th><th className={"r"}>체선 시간</th><th className={"r"}>예상 체선료</th></tr></thead>
          <tbody>{dem.map(p => <tr key={p.vid}><td><b>{p.name}</b></td><td>{p.berth}</td><td className={"num"}>{fmt(p.etb)}</td><td className={"r num"}>{p.demMin != null ? fmtDur(p.demMin) : '-'}</td><td className={"r num"}>{money(p.dem)}</td></tr>)}</tbody>
        </MlbTable>}
    </MlbDem>;
}
export default Dem;
const MlbDem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
const MlbDemSum = styled.p`
  margin: 0;
  font-size: calc(14px * var(--fs));
  color: var(--p-fg);

  & b {
    color: #b91c1c;
  }
`;
