import DataTable from "../common/DataTable.jsx";
import ComparisonScroll from "./primitives/ComparisonScroll.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { money, fmt } from "../../utils/time.js";
import { hm } from "../../utils/views/PlanGantt.js";
/** 체선 발생 선박 줄들(큰 순으로 받은 그대로). 누르면 onPick(vid) */
export function DemItems({
  items,
  focusVid,
  onPick
}) {
  if (items.length === 0) return <ComparisonNoneP className={"cmp-none"}>체선이 생기는 선박이 없습니다.</ComparisonNoneP>;
  return <ComparisonScroll className={"cmp-scroll short"}>
      <ComparisonDem className={"dt cmp-dem"}>
        <tbody>{items.map(x => <tr key={x.vid} className={`click ${focusVid === x.vid ? 'on' : ''}`} onClick={() => onPick(x.vid)}>
            <td><span className={"strong"}>{x.name}</span><span className={"tiny muted"}>{x.berth} · {fmt(x.etb)} 접안</span></td>
            <td className={"r num"}><span className={"c-red"}>{money(x.cents)}</span>{x.min ? <span className={"tiny muted"}>{hm(x.min)}</span> : null}</td>
          </tr>)}</tbody>
      </ComparisonDem>
    </ComparisonScroll>;
}
function DemList({
  title,
  items,
  focusVid,
  onPick
}) {
  const sum = items.reduce((s, x) => s + x.cents, 0);
  return <Panel code="DEMURRAGE" title={title} desc={`${items.length}척 · ${money(sum)}`} pad={false}>
      <DemItems items={items} focusVid={focusVid} onPick={onPick} />
    </Panel>;
}
export default DemList;
const ComparisonNoneP = styled.p`
  padding: 8px 12px;
  font-size: calc(11.5px * var(--fs));
  color: var(--fg-2);
  border-top: 1px solid var(--line);
`;
const ComparisonDem = styled(DataTable)`
  width: 100%;

  & td {
    padding: 6px 10px;
    height: auto;
    vertical-align: top;
  }
  & td > span {
    display: block;
  }
  & td:last-child {
    white-space: nowrap;
    width: 1%;
  }
`;
