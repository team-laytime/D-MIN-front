import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import { demCents } from "../../utils/views/Timeline.js";
import { money } from "../../utils/time.js";
function OrderCompare({
  sims,
  scen,
  focusId,
  onPick
}) {
  const piers = [...new Map(scen.berths.map(b => [b.pier, b.pierName])).entries()];
  const pierOf = Object.fromEntries(scen.berths.map(b => [b.id, b.pier]));
  const cols = sims;
  const cell = (col, pier) => {
    const ps = col.placements.filter(p => pierOf[p.bid] === pier);
    return {
      n: ps.length,
      cents: ps.reduce((s, p) => s + demCents(p), 0)
    };
  };
  return <ComparisonPier className={"dt cmp-pier"}>
      <thead><tr><th>부두</th>{cols.map(c => <th key={c.id} className={`r ${c.id === focusId ? 'on' : ''}`}>
        {onPick && c.id !== 'BASE' ? <VesselNameButton type="button" className={"cmp-name"} onClick={() => onPick(c.id)}>{c.label}</VesselNameButton> : c.label}
      </th>)}</tr></thead>
      <tbody>{piers.map(([pier, name]) => <tr key={pier}><td>{name}</td>{cols.map(c => {
          const x = cell(c, pier);
          return <td key={c.id} className={`r num ${c.id === focusId ? 'on' : ''}`}>{x.n}척 <span className={x.cents ? 'c-red' : 'faint'}>{x.cents ? money(x.cents) : '-'}</span></td>;
        })}</tr>)}</tbody>
    </ComparisonPier>;
}
export default OrderCompare;
const ComparisonPier = styled(DataTable)`
  & td {
    height: 28px;
    font-size: calc(11.5px * var(--fs));
    white-space: nowrap;
  }
  & th {
    height: 28px;
    font-size: calc(11.5px * var(--fs));
    white-space: nowrap;
  }
  & td.on {
    background: var(--accent-wash);
  }
  & th.on {
    background: var(--accent-wash);
  }
`;
const VesselNameButton = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  text-align: left;

  &:hover {
    color: var(--accent);
    text-decoration: underline;
  }
`;
