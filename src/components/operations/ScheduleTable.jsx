import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import { useMemo } from "react";
import { stateAt } from "../../utils/plan.js";
import { demCents } from "../../utils/views/Timeline.js";
import { fmt, fmtDur, money } from "../../utils/time.js";
import { PHASE_TEXT } from "../../utils/views/Home.js";
/** 부두별 접안 일정 표: 그래프와 같은 내용을 접안 순으로. 상태는 재생 중인 시각 기준. */
function ScheduleTable({
  plan,
  scen,
  t,
  bById,
  selected,
  onPick,
  showDem,
  berthIds
}) {
  const vById = useMemo(() => Object.fromEntries(scen.vessels.map(v => [v.id, v])), [scen]);
  const phase = useMemo(() => Object.fromEntries(stateAt(plan, scen, t).map(st => [st.v.id, st.phase])), [plan, scen, t]);
  const rows = useMemo(() => plan.placements.filter(p => !berthIds || berthIds.includes(p.bid)).sort((a, b) => a.etb - b.etb), [plan, berthIds]);
  return <HomeSchedTable className={"dt home-sched-table"}>
      <thead><tr>
        <th>선박</th><th>부두</th><th className={"r"}>도착</th><th className={"r"}>대기</th><th className={"r"}>접안</th><th className={"r"}>이안</th><th>현재 상태</th>{showDem && <th className={"r"}>체선료</th>}
      </tr></thead>
      <tbody>{rows.map(p => {
        const v = vById[p.vid];
        const eta = p.eta ?? v?.eta;
        const wait = eta != null ? Math.max(0, p.etb - eta) : 0;
        const ph = phase[p.vid] ?? 'coming';
        const cents = demCents(p);
        return <tr key={p.vid} className={`${selected === p.vid ? 'on' : ''} ph-${ph}`} onClick={() => onPick(p.vid)} tabIndex={0} onKeyDown={e => {
          if (e.key === 'Enter') onPick(p.vid);
        }}>
            <td><b>{v?.name ?? p.vid}</b> <span className={"faint small"}>{v?.product} {v?.dir}</span></td>
            <td>{bById[p.bid]?.label ?? p.bid}</td>
            <td className={"num r"}>{eta != null ? fmt(eta) : '-'}</td>
            <td className={`num r ${wait > 0 ? 'c-amber' : 'faint'}`}>{wait > 0 ? fmtDur(wait) : '없음'}</td>
            <td className={"num r"}>{fmt(p.etb)}</td>
            <td className={"num r"}>{fmt(p.etu)}</td>
            <td><HomePh className={`home-ph ph-${ph}`}>{PHASE_TEXT[ph]}</HomePh></td>
            {showDem && <td className={`num r ${cents > 0 ? 'c-red' : 'faint'}`}>{cents > 0 ? money(cents) : '-'}</td>}
          </tr>;
      })}</tbody>
    </HomeSchedTable>;
}
export default ScheduleTable;
const HomeSchedTable = styled(DataTable)`
  width: 100%;

  & thead th {
    position: sticky;
    top: 0;
    z-index: 2;
  }
  & td {
    height: 32px;
    padding: 0 10px;
    font-size: calc(12px * var(--fs));
    white-space: nowrap;
  }
  & th {
    height: 32px;
    padding: 0 10px;
    font-size: calc(12px * var(--fs));
    white-space: nowrap;
  }
  & th.r {
    text-align: right;
  }
  & td.r {
    text-align: right;
  }
  & tbody tr {
    cursor: pointer;
  }
  & tbody tr:hover {
    background: var(--bg-4);
  }
  & tbody tr.on {
    background: var(--accent-wash);
  }
  & tbody tr.ph-left {
    opacity: 0.55;
  }
`;
const HomePh = styled.span`
  display: inline-block;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: calc(11px * var(--fs));
  background: var(--bg-4);
  color: var(--fg-2);

  &.ph-waiting {
    background: var(--amber-wash);
    color: var(--amber);
  }
  &.ph-berthed {
    background: var(--green-wash);
    color: var(--green);
  }
`;
