import EnvTable from "./primitives/EnvTable.jsx";
import EnvCount from "./primitives/EnvCount.jsx";
import TpHead from "./primitives/TpHead.jsx";
import Tp from "./primitives/Tp.jsx";
import BtNone from "./primitives/BtNone.jsx";
import { fmt } from "../../utils/time.js";
/** 기준 시각에 이미 접안해 작업 중인 배: 예상 이안 시각부터 그 선석에 계획 대상 배가 들어갈 수 있다 */
function Occupied({
  list,
  berthById
}) {
  return <Tp className={"tp env-box"}>
      <TpHead className={"tp-head"}><h3>현재 접안 중인 배</h3><EnvCount className={"env-count"}>{list.length}척</EnvCount></TpHead>
      {list.length === 0 ? <BtNone className={"bt-none"}>없음</BtNone> : <EnvTable className={"env-table"}>
          <thead><tr><th>선석</th><th>선박</th><th>화물</th><th className={"r"}>예상 이안 시각</th></tr></thead>
          <tbody>
            {list.map(o => <tr key={`${o.bid}-${o.etb}`}>
                <th>{berthById[o.bid]?.label ?? o.bid}</th>
                <td>{o.name}</td>
                <td>{o.product} {o.dir}</td>
                <td className={"r num"}>{fmt(o.etu)}</td>
              </tr>)}
          </tbody>
        </EnvTable>}
    </Tp>;
}

/** 야간 도선 제한: 규칙(엔진 파라미터)과 이번 계획에서 대상인 배 */
export default Occupied;
